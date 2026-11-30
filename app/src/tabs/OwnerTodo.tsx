import React, { useEffect, useMemo, useState } from "react";
import { api, type OpsChannel } from "../api";
import { OwnerText } from "../ui/OwnerText";
import { lineStage, ownerActions, readyToPublish, type ActionChannel, type OwnerAction, type OwnerTarget } from "../../../src/studio/opsPlan";

/**
 * «مطلوب منك» (D267، طلب المالك ٣٠ نوفمبر): أول ما يفتح الاستوديو. كل ما ينتظر المالك في القنوات الثلاث في قائمة واحدة
 * مرتبة بالأولوية (الأقرب إلى النشر أولًا: إذن النشر، ثم Master، ثم التجميع، ثم مراجعة المشاهد، ثم توليد الصوت الناقص،
 * ثم اعتماد التجهيز، ثم اعتماد السكريبت، ثم نماذج القوالب، ثم ملفات المحرر والمراجعة العلمية)، ولكل بند زر يفتح مكانه.
 * قراءة فقط: لا يعتمد شيئًا ولا يولّد شيئًا؛ القرار في مكانه نفسه.
 */
export const toActionChannels = (data: OpsChannel[]): ActionChannel[] => data.map((d) => ({
  id: d.channel.id, name: d.channel.name, templatesProposed: d.templatesProposed ?? [], editorBatchFiles: d.editorBatchFiles ?? [],
  episodes: d.episodes.filter((e) => e.id !== "000" && !e.trial).map((e) => ({
    id: e.id, title: e.title, published: Boolean(e.status.published?.date), scenes: e.scenes, voice: e.voice, production: e.production, script: e.script,
    stage: e.stage ?? lineStage({ id: e.id, published: Boolean(e.status.published?.date), scenes: e.scenes, voice: e.voice, production: e.production, script: e.script }),
    ...(e.season ? { season: e.season } : {}),
  })),
}));

const GROUPS: { max: number; label: string }[] = [
  { max: 2, label: "النشر" },
  { max: 4, label: "النسخة النهائية" },
  { max: 7, label: "المشاهد والصوت" },
  { max: 9, label: "الاعتمادات" },
  { max: 99, label: "ملفات ترسلها" },
];

export const OwnerTodo: React.FC<{ onGo: (target: OwnerTarget) => void; refreshKey?: number }> = ({ onGo, refreshKey }) => {
  const [data, setData] = useState<OpsChannel[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api.ops().then(setData, (e) => setErr((e as Error).message)); }, [refreshKey]);
  const actions = useMemo<OwnerAction[]>(() => (data ? ownerActions(toActionChannels(data)) : []), [data]);
  if (err) return <p className="warn" role="alert"><OwnerText text={err} /></p>;
  if (!data) return <p className="help">جارٍ جمع ما ينتظرك في القنوات الثلاث…</p>;
  const ready = data.reduce((n, d) => n + d.episodes.filter((e) => readyToPublish(e.production) && !e.status.published).length, 0);
  return (
    <div className="owner-todo">
      <div className="home-head">
        <div>
          <h1>مطلوب منك</h1>
          <p className="help">كل ما ينتظرك في القنوات الثلاث، الأقرب إلى النشر أولًا. الزر يفتح المكان نفسه، والقرار هناك.</p>
        </div>
        <div className="kpis">
          <div><b>{actions.length.toLocaleString("ar-EG")}</b><span>بند ينتظرك</span></div>
          <div><b>{ready.toLocaleString("ar-EG")}</b><span>جاهزة للنشر</span></div>
        </div>
      </div>
      {!actions.length ? <p className="help">لا شيء ينتظرك الآن.</p> : null}
      {GROUPS.map((g, i) => {
        const min = i ? GROUPS[i - 1]!.max : 0;
        const list = actions.filter((a) => a.priority > min && a.priority <= g.max);
        if (!list.length) return null;
        return (
          <section key={g.label} className="group owner-todo-group">
            <h3>{g.label} <span className="badge">{list.length.toLocaleString("ar-EG")}</span></h3>
            <ol className="owner-todo-list">
              {list.map((a, k) => (
                <li key={`${a.channel}/${a.episode ?? ""}/${a.priority}/${k}`} className="owner-todo-item" data-priority={a.priority}>
                  <div>
                    <b>{a.title}</b>
                    <p className="help"><OwnerText text={a.detail} /></p>
                  </div>
                  <button type="button" className="btn small" onClick={() => onGo(a.target)}>{a.button}</button>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
};
