import React, { useEffect, useState } from "react";
import { api } from "../api";
import { OwnerText } from "../ui/OwnerText";
import { approveAllConfirm, approveAllPlan, OWNER_APPROVED_STATUS, type Selections } from "./approveAllPlan";

/**
 * D228 «التصميم بالفهم والاختيار، لا بالنسخ» داخل «بانتظارك»: ستوري بورد أول ستة مشاهد لكل قالب أو شكل جديد،
 * ٢–٣ نماذج لكل مشهد (صورة ثابتة وسطر الحركة). لا يُبرمج ولا يُستعمل قالب قبل أن تختار نموذجه وتعتمده هنا؛
 * والبوابة في الرندر تمنع أي مشهد بقالب «مقترح».
 */
type Data = Awaited<ReturnType<typeof api.templateApprovals>>;
const ar = (n: number) => n.toLocaleString("ar-EG");
/** اختيارات المالك على هذه الصفحة (راحة لكل متصفح: تبقى بعد إعادة التحميل، ولا تعتمد شيئًا وحدها) */
const PICKS_KEY = "bal.awaiting.templatePicks";
const loadPicks = (): Selections => { try { return JSON.parse(localStorage.getItem(PICKS_KEY) ?? "{}") as Selections; } catch { return {}; } };
const savePicks = (p: Selections) => { try { localStorage.setItem(PICKS_KEY, JSON.stringify(p)); } catch { /* المتصفح يمنع التخزين: تبقى الاختيارات للجلسة */ } };

export const TemplateStoryboards: React.FC = () => {
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState("");
  const [picks, setPicks] = useState<Selections>(loadPicks);
  const [busy, setBusy] = useState(false);
  const load = () => api.templateApprovals().then(setData, (e) => setMsg((e as Error).message));
  const pick = (key: string, variant: string) => setPicks((p) => {
    const next = { ...p };
    if (next[key] === variant) delete next[key]; else next[key] = variant;
    savePicks(next);
    return next;
  });
  useEffect(() => { void load(); }, []);
  if (!data) return msg ? <p className="warn"><OwnerText text={msg} /></p> : null;
  const entries = Object.entries(data.templates);
  if (!data.storyboards.length && !entries.length) return null;
  const approve = async (key: string, variant: string) => {
    if (!window.confirm(`تعتمد النموذج «${variant}» للقالب «${data.templates[key]?.nameAr ?? key}»؟ بعده فقط يُبرمج القالب، ثم دقيقة متحركة قبل الحلقة كاملة.`)) return;
    try { await api.approveTemplate(key, variant); setMsg("اعتُمد النموذج"); void load(); } catch (e) { setMsg((e as Error).message); }
  };
  // «اعتمد كل اختياراتي»: ما اختاره المالك وحده، بالمسار نفسه لكل بند (approveTemplate)، بعد تأكيد يسرد كل بند
  const plan = approveAllPlan(data.templates, picks);
  const approveAll = async () => {
    if (!plan.length || busy || !window.confirm(approveAllConfirm(plan))) return;
    setBusy(true);
    const done: string[] = [], failed: string[] = [];
    for (const x of plan) {
      try { await api.approveTemplate(x.key, x.variant); done.push(x.key); } catch (e) { failed.push(`«${x.nameAr}»: ${(e as Error).message}`); }
    }
    setPicks((p) => { const next = { ...p }; for (const k of done) delete next[k]; savePicks(next); return next; });
    setMsg([`اعتُمد ${ar(done.length)} من ${ar(plan.length)}.`, ...failed].join(" "));
    setBusy(false);
    void load();
  };
  return (
    <section className="group awaiting-storyboards">
      <h3>قوالب جديدة بانتظار اختيارك (D228)</h3>
      <p className="help">التصاميم المرسلة إلهام لا نسخ. لكل قالب أو شكل جديد: أول ستة مشاهد، ولكل مشهد ٢–٣ نماذج. لا يُبرمج قالب ولا يُرندر مشهد به قبل اعتمادك.</p>
      <div className="awaiting-approve-all" role="region" aria-label="اعتماد الاختيارات">
        <button type="button" className="btn primary awaiting-approve-all-btn" disabled={!plan.length || busy} onClick={() => void approveAll()}>
          {busy ? "جارٍ الاعتماد…" : `اعتمد كل اختياراتي (${ar(plan.length)})`}
        </button>
        <span className="help">{plan.length ? plan.map((x) => `«${x.nameAr}» ← ${x.variant}`).join("، ") : "اختر نموذجًا بزر «اخترت هذا» تحت صورته، ثم اعتمد اختياراتك كلها مرة واحدة."}</span>
      </div>
      {entries.map(([key, t]) => (
        <p key={key} className={t.status === OWNER_APPROVED_STATUS ? "help" : "warn"}>
          <strong>{t.nameAr}</strong> <small>({key})</small>: {t.status}
          {t.approval ? ` — ${t.approval.by}، ${new Date(t.approval.at).toLocaleString("ar-EG")}، النموذج «${t.approval.variant}»` : ""}
        </p>
      ))}
      {data.storyboards.map((sb) => {
        // D281/D280 production shot keys point at «storyboard:<folder>/مشهد-N»; older keys at the folder itself
        const keys = entries.filter(([, t]) => t.storyboard === sb.folder || String(t.storyboard ?? "").startsWith(`storyboard:${sb.folder}/`));
        const scenes = [...new Set(sb.variants.map((v) => v.scene))].sort((a, b) => a - b);
        return (
          <article key={sb.folder} className="group">
            <h4>{sb.folder} <small>{ar(scenes.length)} مشاهد، {ar(sb.variants.length)} نموذج</small></h4>
            {sb.issues.map((x) => <p key={x} className="warn">{x}</p>)}
            {scenes.map((s) => (
              <div key={s}>
                <h5>المشهد {ar(s)}</h5>
                <div className="row awaiting-variants" style={{ flexWrap: "wrap", gap: 12 }}>
                  {sb.variants.filter((v) => v.scene === s).map((v) => (
                    <figure key={v.file} className="awaiting-variant" style={{ flex: "1 1 300px", maxWidth: 420, minWidth: 0, margin: 0 }}>
                      <img src={api.storyboardImageUrl(sb.folder, v.file)} alt={v.title ?? v.variant} style={{ width: "100%", borderRadius: 6 }} loading="lazy" />
                      <figcaption>
                        <strong>{v.variant}</strong>{v.title ? `، ${v.title}` : ""}
                        {v.motion && <p className="help">الحركة: {v.motion}</p>}
                        {v.why && <p className="help">{v.why}</p>}
                        {keys.filter(([, t]) => t.status !== OWNER_APPROVED_STATUS && (!t.variants?.length || t.variants.includes(v.variant))).map(([key, t]) => (
                          <div key={key} className="awaiting-variant-actions">
                            <button type="button" className={`btn awaiting-pick${picks[key] === v.variant ? " primary" : ""}`} aria-pressed={picks[key] === v.variant}
                              onClick={() => pick(key, v.variant)}>{picks[key] === v.variant ? `✓ اخترت هذا لـ«${t.nameAr}»` : `اخترت هذا لـ«${t.nameAr}»`}</button>
                            <button type="button" className="btn primary" onClick={() => void approve(key, v.variant)}>اعتمد هذا النموذج الآن</button>
                          </div>
                        ))}
                        {keys.filter(([, t]) => t.status === OWNER_APPROVED_STATUS && t.approval?.variant === v.variant).map(([key]) => (
                          <p key={key} className="help"><strong>✓ معتمد</strong></p>
                        ))}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ))}
          </article>
        );
      })}
      {msg && <small role="status"><OwnerText text={msg} /></small>}
    </section>
  );
};
