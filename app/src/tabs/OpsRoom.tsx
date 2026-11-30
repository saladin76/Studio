import { styleIds, styleNameAr, styleTemplate } from "../../../src/plan/styles";
import { SCENES, arabicCountAr, everyWeekday } from "../../../src/i18n/count";
import React, { useEffect, useMemo, useState } from "react";
import { api, type CalendarDay, type Idea, type OpsChannel, type Overview } from "../api";
import { arDigits, episodeTitle, num } from "../ui/format";
import { useScrollLock } from "../ui/scrollLock";
import { OwnerText } from "../ui/OwnerText";
import { NightlyPanel } from "./NightlyPanel";
import { LINE_STAGES, LONG_PER_MONTH, channelLongDays, lineStage, monthLongCount, planCalendar, readyToPublish, stageLabel, type CalChannel, type LineStage } from "../../../src/studio/opsPlan";

/**
 * «غرفة العمليات»: القنوات كلها في شاشة واحدة.
 * - الأسبوع: يوم الحلقة الطويلة لكل قناة، وما سينزل فيه، والشورتس في باقي الأيام.
 * - خط الإنتاج: كل حلقات القنوات حسب مرحلتها.
 * - بنك الأفكار: لكل قناة، وكل فكرة تتحول حلقة بضغطة.
 * - التنوّع (D267): بين السلاسل لا داخل السلسلة الواحدة؛ تنبيه إن جاءت حلقة من سلسلة أخرى بأسلوب الحلقة التي قبلها.
 * - D267: سعة الخطة ٢٠ حلقة طويلة في الشهر للقنوات معًا وشورتان يوميًا لكل قناة؛ لا يُقترح للنشر إلا الجاهز
 *   (Master معتمد وإذن النشر)، وحلقات المواسم في مواعيدها، والشورتس من المقطوع فعلًا؛ وخط الإنتاج بالمرحلة الحقيقية.
 */

export type OpsSection = "week" | "pipeline" | "ideas" | "night";

/** Focused subsections preserve the underlying calendar, pipeline and idea-bank components. */
export const OpsSectionNav: React.FC<{ active: OpsSection; onSelect: (section: OpsSection) => void }> = ({ active, onSelect }) => (
  <nav className="ops-section-nav" aria-label="أقسام غرفة العمليات">
    <button type="button" aria-controls="ops-week" aria-pressed={active === "week"} onClick={() => onSelect("week")}>الجدول الأسبوعي</button>
    <button type="button" aria-controls="ops-pipeline" aria-pressed={active === "pipeline"} onClick={() => onSelect("pipeline")}>خط الإنتاج</button>
    <button type="button" aria-controls="ops-ideas" aria-pressed={active === "ideas"} onClick={() => onSelect("ideas")}>بنك الأفكار</button>
    <button type="button" aria-controls="ops-night" aria-pressed={active === "night"} onClick={() => onSelect("night")}>الليل والأسبوع</button>
  </nav>
);

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const COLORS = ["#B5562E", "#2E6F8E", "#5B7F3A", "#7A4E9A", "#A07A1E"];
const styleKey = (s: string) => styleTemplate(s) ?? s;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** المرحلة الحقيقية (D267): من الخادم، وإلا تُحسب من الحقائق نفسها */
const stageOf = (e: Overview): LineStage => e.stage ?? lineStage({ id: e.id, published: Boolean(e.status.published?.date), scenes: e.scenes, voice: e.voice, production: e.production, script: e.script });
const tabFor = (st: LineStage): "script" | "episode" | "publish" => (st === "voice" || st === "scenes" ? "episode" : st === "final" || st === "publish" || st === "published" ? "publish" : "script");

/**
 * تنبيه التنوّع (D267، قرار المالك ٣٠ نوفمبر): المبدأ بين السلاسل لا داخل السلسلة الواحدة («البدايات» أسلوب واحد).
 * يُنبَّه وحده إن جاءت حلقة من سلسلة أخرى بأسلوب الحلقة التي قبلها في القناة.
 */
export const varietyWarnings = (eps: Pick<Overview, "id" | "style" | "series">[]) => {
  const out = new Map<string, string>();
  const sorted = [...eps].filter((e) => e.style).sort((a, b) => a.id.localeCompare(b.id));
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1]!, b = sorted[i]!;
    if ((a.series || "general") === (b.series || "general")) continue;
    if (styleKey(a.style) === styleKey(b.style)) out.set(b.id, `نفس أسلوب الحلقة ${arDigits(a.id)} من سلسلة أخرى (${styleNameAr(b.style)}). التنوّع بين السلاسل: غيّر أسلوب إحداهما.`);
  }
  return out;
};

export const OpsRoom: React.FC<{
  onOpen: (channel: string, episode: string, tab: "script" | "episode" | "publish") => void;
  onStartIdea: (channel: string, idea: Idea, suggested: string) => void;
  refreshKey?: number;
}> = ({ onOpen, onStartIdea, refreshKey }) => {
  const [data, setData] = useState<OpsChannel[] | null>(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    api.ops().then(setData).catch((e) => setErr((e as Error).message));
  }, [tick, refreshKey]);

  const [section, setSection] = useState<OpsSection>("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [editDay, setEditDay] = useState<{ ch: string; date: string } | null>(null);
  const [editCh, setEditCh] = useState<string | null>(null);
  const week = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i + weekOffset * 7));
  }, [weekOffset]);
  const todayIso = iso(new Date());

  if (err) return <div className="render-box"><b>غرفة العمليات</b><span className="help"><OwnerText text={err} /></span></div>;
  if (!data) return <div className="render-box"><span className="help">جارٍ تجهيز غرفة العمليات…</span></div>;

  const color = (id: string) => COLORS[data.findIndex((d) => d.channel.id === id) % COLORS.length]!;
  const all = data.flatMap((d) => d.episodes.filter((e) => !e.trial).map((e) => ({ ch: d.channel, e, stage: stageOf(e) })));
  const warnings = new Map(data.flatMap((d) => [...varietyWarnings(d.episodes)].map(([id, w]) => [`${d.channel.id}/${id}`, w] as const)));

  // D267: خطة الأيام من الحقائق (الجاهز وحده، والمواسم، والشورتس المقطوعة)
  const calChannels: CalChannel[] = data.map((d) => ({
    id: d.channel.id, longDays: channelLongDays(d.channel.schedule), shortsPerDay: d.channel.schedule?.shortsPerDay ?? 2, calendar: d.calendar,
    // D265: حلقة التجارب (999) خارج الجدول
    episodes: d.episodes.filter((e) => !e.trial).map((e) => ({ id: e.id, title: e.title, ready: e.ready ?? readyToPublish(e.production), stage: stageOf(e),
      ...(e.status.published?.date ? { published: e.status.published.date } : {}), ...(e.status.scheduled ? { scheduled: e.status.scheduled } : {}),
      ...(e.season ? { season: e.season } : {}), shorts: e.package.available ?? [] })),
  }));
  const plan = planCalendar({ channels: calChannels, from: iso(week[0]!), to: iso(week[6]!), today: todayIso });
  const monthUsed = monthLongCount(calChannels, todayIso.slice(0, 7));
  const readyCount = all.filter((x) => (x.e.ready ?? readyToPublish(x.e.production)) && x.stage !== "published").length;
  const ideasCount = data.reduce((n, d) => n + d.ideas.length, 0);
  const shortsReady = data.reduce((n, d) => n + d.episodes.reduce((k, e) => k + (e.package.available?.length ?? 0), 0), 0);

  const setScheduled = async (ch: string, e: Overview, date: string | undefined) => {
    const status = { ...(await api.statusFor(ch, e.id)) };
    if (date) status.scheduled = date;
    else delete status.scheduled;
    await api.saveStatusFor(ch, e.id, status);
    setTick((t) => t + 1);
  };

  const saveIdeas = async (ch: string, ideas: Idea[]) => {
    setData((cur) => cur?.map((d) => (d.channel.id === ch ? { ...d, ideas } : d)) ?? cur);
    await api.saveIdeas(ch, ideas);
  };

  return (
    <div className="ops">
      <div className="home-head">
        <div>
          <h1>غرفة العمليات</h1>
          <p className="help">القنوات كلها في مكان واحد: الجدول، وخط الإنتاج بمرحلته الحقيقية، وبنك الأفكار. الخطة: {arDigits(String(LONG_PER_MONTH))} حلقة طويلة في الشهر للقنوات معًا، وشورتان يوميًا لكل قناة؛ ولا يُقترح للنشر إلا ما اعتمدتَ نسخته النهائية وأعطيت إذن نشره.</p>
        </div>
        <div className="kpis">
          <div><b>{num(monthUsed)} من {num(LONG_PER_MONTH)}</b><span>حلقات هذا الشهر</span></div>
          <div><b>{num(readyCount)}</b><span>جاهزة للنشر</span></div>
          <div><b>{num(shortsReady)}</b><span>شورت مقطوع لم يُنشر</span></div>
          <div><b>{num(all.length)}</b><span>{all.length === 2 ? "حلقتان" : all.length >= 3 && all.length <= 10 ? "حلقات" : "حلقة"} في الإنتاج</span></div>
          <div><b>{num(ideasCount)}</b><span>فكرة في البنك</span></div>
        </div>
      </div>

      <OpsSectionNav active={section} onSelect={setSection} />

      {/* الأسبوع */}
      <section id="ops-week" className="ops-sec" hidden={section !== "week"}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>{weekOffset === 0 ? "هذا الأسبوع" : weekOffset === 1 ? "الأسبوع القادم" : weekOffset === -1 ? "الأسبوع الماضي" : `أسبوع ${arDigits(`${week[0]!.getDate()}/${week[0]!.getMonth() + 1}`)}`}</h2>
          <span className="help">اضغط على أي يوم لتعدّله، أو على اسم القناة لتغيّر يومها وساعتها.</span>
          <span className="spacer" />
          <button className="btn small" onClick={() => setWeekOffset((w) => w - 1)}>→ السابق</button>
          {weekOffset !== 0 ? <button className="btn small" onClick={() => setWeekOffset(0)}>اليوم</button> : null}
          <button className="btn small" onClick={() => setWeekOffset((w) => w + 1)}>التالي ←</button>
        </div>
        <div className="ops-week" style={{ gridTemplateColumns: `140px repeat(7, minmax(0, 1fr))` }}>
          <div />
          {week.map((d, i) => (
            <div key={i} className={`ops-day ${iso(d) === todayIso ? "today" : ""}`}>
              <b>{iso(d) === todayIso ? "اليوم" : DAYS[d.getDay()]}</b>
              <span>{arDigits(`${d.getDate()}/${d.getMonth() + 1}`)}</span>
            </div>
          ))}
          {data.map((d) => {
            const sch = d.channel.schedule;
            const days = channelLongDays(sch);
            const title = (id: string) => { const e = d.episodes.find((x) => x.id === id); return `${arDigits(id)} — ${(e && (episodeTitle(e.title) || e.dir)) || ""}`; };
            return (
              <React.Fragment key={d.channel.id}>
                <button className="ops-ch" style={{ borderInlineStartColor: color(d.channel.id) }} onClick={() => setEditCh(d.channel.id)} title="تعديل أيام الحلقات والساعة">
                  <b>{d.channel.name}</b>
                  <span className="help">{days.length ? `حلقة ${days.map((x) => everyWeekday(DAYS[x]!)).join(" و")}${sch?.time ? ` — ${arDigits(sch.time)}` : ""}` : "بلا جدول"} ✎</span>
                </button>
                {week.map((day, i) => {
                  const date = iso(day);
                  const cal = d.calendar?.[date];
                  const cell = plan[d.channel.id]?.[date];
                  const open = () => setEditDay({ ch: d.channel.id, date });
                  const shortsLine = cell?.shorts.length ? cell.shorts.map((x) => `شورت ${arDigits(String(x.n))} من ${arDigits(x.ep)}`).join("، ") : "";
                  if (!cell || cell.off) {
                    return (
                      <button key={i} className="ops-cell off" onClick={open}>
                        <b>بلا نشر</b>
                        {cal?.note ? <small>{cal.note}</small> : null}
                      </button>
                    );
                  }
                  const long = cell.long;
                  const fixed = long && long.kind !== "suggested" ? d.episodes.find((e) => e.id === long.ep) : undefined;
                  const shortsSmall = shortsLine ? <small>+ {shortsLine}</small> : null;
                  if (fixed && long) {
                    const st = stageOf(fixed);
                    const ready = fixed.ready ?? readyToPublish(fixed.production);
                    return (
                      <div key={i} role="button" tabIndex={0} onClick={open} className={`ops-cell long ${st === "published" ? "done" : ready ? "ok" : "risk"}`} style={{ borderColor: color(d.channel.id) }}>
                        <button className="linkish" onClick={(e) => { e.stopPropagation(); onOpen(d.channel.id, fixed.id, tabFor(st)); }}>🎬 {title(fixed.id)}</button>
                        <small>{long.kind === "season" ? `${long.seasonName ?? "موسم"} — ` : ""}{st === "published" ? "منشورة" : ready ? "جاهزة للنشر" : `ليست جاهزة بعد (${stageLabel(st)})`}</small>
                        {shortsSmall}
                        {cal?.note ? <small className="ops-note">{cal.note}</small> : null}
                      </div>
                    );
                  }
                  if (long?.kind === "suggested") {
                    const next = d.episodes.find((e) => e.id === long.ep)!;
                    return (
                      <div key={i} role="button" tabIndex={0} onClick={open} className="ops-cell long suggest" style={{ borderColor: color(d.channel.id) }}>
                        <span>مقترح (جاهزة): {title(next.id)}</span>
                        <button className="btn small primary" onClick={(e) => { e.stopPropagation(); setScheduled(d.channel.id, next, date); }}>ثبّتها لهذا اليوم</button>
                        {shortsSmall}
                      </div>
                    );
                  }
                  if (cell.gap) {
                    const gap = cell.gap;
                    return (
                      <button key={i} className="ops-cell long empty" onClick={open}>
                        <b>{gap.reason === "month-full" ? "اكتملت سعة الشهر" : "لا حلقة جاهزة"}</b>
                        <small>{gap.reason === "month-full" ? `${arDigits(String(LONG_PER_MONTH))} حلقة للقنوات معًا هذا الشهر` : gap.nearest ? `الأقرب: ${title(gap.nearest.ep)} (${stageLabel(gap.nearest.stage)})` : `محتاج حلقة لـ${d.channel.name}`}</small>
                        {shortsSmall}
                      </button>
                    );
                  }
                  return (
                    <button key={i} className={`ops-cell short ${cal?.shorts ? "set" : ""}`} onClick={open}>
                      <span>{cell.shorts.length > 1 ? `${arDigits(String(cell.shorts.length))} شورتس` : "شورت"}</span>
                      <small>{shortsLine || "لا شورت مقطوع متاح"}</small>
                      {cal?.note ? <small className="ops-note">{cal.note}</small> : null}
                    </button>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </section>
      {editDay ? (
        <DayEditor
          ops={data.find((d) => d.channel.id === editDay.ch)!}
          date={editDay.date}
          auto={planCalendar({ channels: calChannels.map((c) => ({ ...c, calendar: {} })), from: editDay.date, to: editDay.date, today: todayIso })[editDay.ch]?.[editDay.date]?.shorts ?? []}
          onClose={() => setEditDay(null)}
          onSaved={() => {
            setEditDay(null);
            setTick((t) => t + 1);
          }}
        />
      ) : null}
      {editCh ? <ChannelScheduleEditor channel={editCh} name={data.find((d) => d.channel.id === editCh)?.channel.name ?? ""} onClose={() => setEditCh(null)} onSaved={() => { setEditCh(null); setTick((t) => t + 1); }} /> : null}

      {/* خط الإنتاج */}
      <section id="ops-pipeline" className="ops-sec" hidden={section !== "pipeline"}>
        <h2>خط الإنتاج</h2>
        <div className="ops-board">
          {LINE_STAGES.map((st) => {
            const items = all.filter((x) => x.stage === st.key);
            return (
              <div key={st.key} className="ops-col">
                <div className="ops-col-h"><b>{st.label}</b><span className="badge">{items.length}</span></div>
                {items.map(({ ch, e }) => {
                  const w = warnings.get(`${ch.id}/${e.id}`);
                  return (
                    <button key={`${ch.id}/${e.id}`} className="ops-card" style={{ borderInlineStartColor: color(ch.id) }} onClick={() => onOpen(ch.id, e.id, tabFor(st.key))}>
                      <span className="ops-card-ch" style={{ color: color(ch.id) }}>{ch.name} — {arDigits(e.id)}</span>
                      <b>{episodeTitle(e.title) || e.dir}</b>
                      <span className="ops-card-meta">
                        {e.style ? <span className="chip">{styleNameAr(e.style)}</span> : null}
                        {e.status.scheduled ? <span className="help">{e.status.scheduled}</span> : null}
                      </span>
                      {e.season ? <span className="chip">{e.season.name}: {arDigits(e.season.date)}</span> : null}
                      {e.rejected ? <span className="ops-warn" title="مقاطعها القديمة مؤرشفة ولا يُرندر بها جديد (D267)">⚠ أسلوب مرفوض: {e.rejected.styles.join("، ")}</span> : null}
                      {w ? <span className="ops-warn" title={w}>⚠ أسلوب مكرر بين سلسلتين</span> : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {warnings.size ? (
          <div className="ops-warnings">
            {[...warnings].map(([k, w]) => <div key={k}>⚠ <b>{data.find((d) => k.startsWith(`${d.channel.id}/`))?.channel.name} {arDigits(k.split("/")[1] ?? "")}</b>: {w}</div>)}
          </div>
        ) : null}
      </section>

      {/* الطابور الليلي والمراجعة الأسبوعية (D191) */}
      <section id="ops-night" className="ops-sec" hidden={section !== "night"}>
        {section === "night" ? <NightlyPanel /> : null}
      </section>

      {/* بنك الأفكار */}
      <section id="ops-ideas" className="ops-sec" hidden={section !== "ideas"}>
        <h2>بنك الأفكار</h2>
        <div className="ops-ideas">
          {data.map((d) => (
            <IdeasColumn
              key={d.channel.id}
              ops={d}
              color={color(d.channel.id)}
              lastStyle={[...d.episodes].sort((a, b) => b.id.localeCompare(a.id))[0]?.style ?? ""}
              onSave={(ideas) => saveIdeas(d.channel.id, ideas)}
              onStart={(idea) => onStartIdea(d.channel.id, idea, String(d.episodes.reduce((m, e) => Math.max(m, Number(e.id)), 0) + 1).padStart(3, "0"))}
            />
          ))}
        </div>
      </section>
    </div>
  );
};

/**
 * عدد شورتس حلقة (D152: بلا حد): ما في خطتها من مقاطع أو ما صُنع منها، أيهما أكثر. للتقويم وحده؛ لا يمنع شيئًا.
 */
export const episodeShortsCount = (e: Pick<Overview, "package">): number => Math.max(e.package.planned ?? 0, e.package.shorts);

const fmtDay = (date: string) => {
  const d = new Date(`${date}T00:00:00`);
  return `${DAYS[d.getDay()]} ${arDigits(`${d.getDate()}/${d.getMonth() + 1}`)}`;
};

/** أرقام شورتس حلقة في محدد اليوم: كل شورت فيها (بلا حد)، ورقم محفوظ أكبر منها يبقى ظاهرًا لا يُمحى */
const shortNumbers = (e: Pick<Overview, "package"> | undefined, current: number): number[] =>
  Array.from({ length: Math.max(1, e ? episodeShortsCount(e) : 0, current) }, (_, i) => i + 1);

/** تعديل يوم في تقويم قناة: الحلقة الطويلة، والشورتس، ويوم بلا نشر، وملاحظة. */
const DayEditor: React.FC<{ ops: OpsChannel; date: string; auto: { ep: string; n: number }[]; onClose: () => void; onSaved: () => void }> = ({ ops, date, auto, onClose, onSaved }) => {
  useScrollLock();
  const ch = ops.channel.id;
  const cal: CalendarDay = ops.calendar?.[date] ?? {};
  const current = ops.episodes.find((e) => e.status.scheduled === date);
  const publishedHere = ops.episodes.find((e) => e.status.published?.date === date);
  const [long, setLong] = useState(current?.id ?? "");
  const [custom, setCustom] = useState(Boolean(cal.shorts));
  const [shorts, setShorts] = useState<{ ep: string; n: number }[]>(cal.shorts ?? auto);
  const [off, setOff] = useState(Boolean(cal.off));
  const [note, setNote] = useState(cal.note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // D267: لا يُختار للنشر إلا الجاهز (Master معتمد وإذن النشر)، أو ما هو مجدول هنا أصلًا
  const longOptions = ops.episodes.filter((e) => !e.trial && !e.status.published && (e.status.scheduled === date || (!e.status.scheduled && (e.ready ?? readyToPublish(e.production)))));
  const eps = [...ops.episodes].sort((a, b) => a.id.localeCompare(b.id));

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      // الحلقة الطويلة: تُنقل من يومها السابق إلى هذا اليوم (أو يُلغى موعدها)
      if (current && current.id !== long) {
        const st = { ...(await api.statusFor(ch, current.id)) };
        delete st.scheduled;
        await api.saveStatusFor(ch, current.id, st);
      }
      if (long && long !== current?.id) {
        const st = { ...(await api.statusFor(ch, long)), scheduled: date };
        await api.saveStatusFor(ch, long, st);
      }
      const next = { ...(ops.calendar ?? {}) };
      const day: CalendarDay = {};
      if (off) day.off = true;
      if (custom && !off) day.shorts = shorts.filter((x) => x.ep && Number.isInteger(x.n) && x.n >= 1);
      if (note.trim()) day.note = note.trim();
      if (Object.keys(day).length) next[date] = day;
      else delete next[date];
      await api.saveCalendar(ch, next);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width: 560 }}>
        <div className="modal-head"><h3>{ops.channel.name} — {fmtDay(date)}</h3></div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label className="check"><input type="checkbox" checked={off} onChange={(e) => setOff(e.target.checked)} /><span>يوم بلا نشر في هذه القناة</span></label>

          {!off ? (
            <>
              <label className="field">
                <span>الحلقة الطويلة في هذا اليوم {publishedHere ? <small>(نُشرت فيه: {publishedHere.id})</small> : null}</span>
                <select value={long} onChange={(e) => setLong(e.target.value)}>
                  <option value="">بدون حلقة طويلة</option>
                  {longOptions.map((e) => <option key={e.id} value={e.id}>{arDigits(e.id)} — {episodeTitle(e.title) || e.dir}</option>)}
                </select>
                <span className="help">تقدر تنزّل حلقة طويلة في أي يوم، مش بس أيام القناة. القائمة فيها الجاهز للنشر بس (النسخة النهائية معتمدة وإذن النشر)؛ واختيار حلقة مجدولة في يوم تاني بينقلها لهنا.</span>
              </label>

              <div className="field">
                <span>الشورتس</span>
                <label className="check"><input type="checkbox" checked={!custom} onChange={(e) => { setCustom(!e.target.checked); if (e.target.checked) setShorts(auto); }} /><span>تلقائي{auto.length ? `: ${auto.map((x) => `شورت ${x.n} من ${x.ep}`).join("، ")}` : " (لا شورت متاح في هذا اليوم)"}</span></label>
                {custom ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {shorts.map((x, i) => (
                      <div key={i} style={{ display: "flex", gap: 6 }}>
                        <select value={x.ep} onChange={(e) => setShorts(shorts.map((y, k) => (k === i ? { ...y, ep: e.target.value } : y)))} style={{ flex: 1 }}>
                          {eps.map((e) => <option key={e.id} value={e.id}>{arDigits(e.id)} — {episodeTitle(e.title) || e.dir}</option>)}
                        </select>
                        <select value={x.n} onChange={(e) => setShorts(shorts.map((y, k) => (k === i ? { ...y, n: Number(e.target.value) } : y)))} style={{ width: 110 }}>
                          {shortNumbers(eps.find((e) => e.id === x.ep), x.n).map((n) => <option key={n} value={n}>شورت {arDigits(String(n))}</option>)}
                        </select>
                        <button className="btn ghost small" onClick={() => setShorts(shorts.filter((_, k) => k !== i))}>حذف</button>
                      </div>
                    ))}
                    <button className="btn small" style={{ alignSelf: "flex-start" }} disabled={!eps.length} onClick={() => setShorts([...shorts, { ep: shorts.at(-1)?.ep ?? eps.at(-1)?.id ?? "", n: (shorts.at(-1)?.n ?? 0) + 1 }])}>+ أضف شورت</button>
                    {!shorts.length ? <span className="help">بلا شورتس في هذا اليوم.</span> : null}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <label className="field"><span>ملاحظة</span><input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلًا: يوم عرفة، نشر مبكر، تعاون مع قناة…" /></label>
          {err ? <span className="help" style={{ color: "var(--err)" }}><OwnerText text={err} /></span> : null}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="btn" onClick={onClose}>إلغاء</button>
            <button className="btn primary" disabled={busy} onClick={save}>{busy ? "جارٍ الحفظ…" : "حفظ"}</button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** يوم الحلقة الطويلة وساعتها وعدد الشورتس اليومي لقناة. */
const ChannelScheduleEditor: React.FC<{ channel: string; name: string; onClose: () => void; onSaved: () => void }> = ({ channel, name, onClose, onSaved }) => {
  useScrollLock();
  const [c, setC] = useState<Awaited<ReturnType<typeof api.channelFor>> | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api.channelFor(channel).then(setC).catch((e) => setErr((e as Error).message));
  }, [channel]);
  const sch: { longDay: number; longDays?: number[]; time?: string; shortsPerDay?: number } = c?.schedule ?? { longDay: 6, time: "19:00", shortsPerDay: 2 };
  const set = (patch: Partial<typeof sch>) => c && setC({ ...c, schedule: { ...sch, ...patch } });
  const longDays = channelLongDays(sch);
  // D267: عدة أيام في الأسبوع؛ longDay يبقى أولها للتوافق
  const toggleDay = (i: number) => {
    const next = longDays.includes(i) ? longDays.filter((x) => x !== i) : [...longDays, i].sort();
    if (next.length) set({ longDays: next, longDay: next[0]! });
  };
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width: 460 }}>
        <div className="modal-head"><h3>جدول «{name}»</h3></div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {!c ? <span className="help">{err || "جارٍ التحميل…"}</span> : (
            <>
              <div className="field">
                <span>أيام الحلقة الطويلة</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {DAYS.map((d, i) => <label key={i} className="check"><input type="checkbox" checked={longDays.includes(i)} onChange={() => toggleDay(i)} /><span>{d}</span></label>)}
                </div>
                <span className="help">السعة {arDigits(String(LONG_PER_MONTH))} حلقة في الشهر للقنوات الثلاث معًا؛ يوم القناة يُقترح له الجاهز وحده.</span>
              </div>
              <label className="field"><span>ساعة النشر</span><input type="text" dir="ltr" value={sch.time ?? ""} onChange={(e) => set({ time: e.target.value })} placeholder="19:00" /></label>
              <label className="field"><span>شورتس في اليوم (من المقطوع فعلًا وغير المنشور)</span><input type="number" min={0} max={3} value={sch.shortsPerDay ?? 2} onChange={(e) => set({ shortsPerDay: Number(e.target.value) })} /></label>
              {err ? <span className="help" style={{ color: "var(--err)" }}><OwnerText text={err} /></span> : null}
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button className="btn" onClick={onClose}>إلغاء</button>
                <button className="btn primary" onClick={async () => { try { await api.saveChannelFor(channel, c); onSaved(); } catch (e) { setErr((e as Error).message); } }}>حفظ</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const STYLE_OPTIONS = styleIds;

const IdeasColumn: React.FC<{ ops: OpsChannel; color: string; lastStyle: string; onSave: (ideas: Idea[]) => void; onStart: (idea: Idea) => void }> = ({ ops, color, lastStyle, onSave, onStart }) => {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const domains = Object.entries(ops.channel.domains);
  const [domain, setDomain] = useState(domains[0]?.[0] ?? "");
  const add = () => {
    if (!title.trim()) return;
    onSave([{ id: `i${Date.now().toString(36)}`, title: title.trim(), note: note.trim() || undefined, domain, createdAt: new Date().toISOString() }, ...ops.ideas]);
    setTitle("");
    setNote("");
  };
  return (
    <div className="ops-ideas-col" style={{ borderTopColor: color }}>
      <div className="ops-col-h"><b>{ops.channel.name}</b><span className="badge">{ops.ideas.length}</span></div>
      <input type="text" placeholder="عنوان الفكرة أو سؤالها" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
      <textarea rows={2} placeholder="ملاحظة: الزاوية، المصدر، الأسلوب المقترح…" value={note} onChange={(e) => setNote(e.target.value)} />
      <div style={{ display: "flex", gap: 6 }}>
        <select value={domain} onChange={(e) => setDomain(e.target.value)} style={{ flex: 1 }}>
          {domains.map(([id, dm]) => <option key={id} value={id}>{dm.name}</option>)}
        </select>
        <button className="btn small primary" onClick={add} disabled={!title.trim()}>أضف</button>
      </div>
      {ops.ideas.map((idea) => (
        <div key={idea.id} className="ops-idea">
          <b>{idea.title}</b>
          {idea.note ? <span className="help">{idea.note}</span> : null}
          <div className="ops-idea-row">
            <select
              value={idea.style ?? ""}
              onChange={(e) => onSave(ops.ideas.map((x) => (x.id === idea.id ? { ...x, style: e.target.value || undefined } : x)))}
              title="الأسلوب الأساسي المقترح"
            >
              <option value="">الأسلوب: يُختار لاحقًا</option>
              {STYLE_OPTIONS.map((s) => <option key={s} value={s}>{styleNameAr(s)}{lastStyle && styleKey(lastStyle) === styleKey(s) ? " (نفس آخر حلقة)" : ""}</option>)}
            </select>
            <button className="btn small" onClick={() => onStart(idea)}>ابدأ حلقة</button>
            <button className="btn ghost small" onClick={() => window.confirm("حذف الفكرة؟") && onSave(ops.ideas.filter((x) => x.id !== idea.id))}>حذف</button>
          </div>
        </div>
      ))}
      {!ops.ideas.length ? <span className="help">لا أفكار بعد. أضف أول فكرة.</span> : null}
    </div>
  );
};
