/**
 * D281: قالب «zubdat-real-scenes» في الإنتاج (D228؛ اختيار المالك ١ ديسمبر من ستوري بورد «زبدة-مشاهد-حقيقية»، D277):
 * لقطة لكل مشهد بالنموذج الذي اختاره المالك وحده — ١أ، ٢أ، ٣ج (المكتب من فوق)، ٤ج، ٥أ، ٦أ — ولا لقطة لنموذج لم يُختر.
 * «المكان والضوء» هو الأساس، و«مكتب القارئ» للحظات الكتاب والمثل. ولكل لقطة كلماتها: كل عنصر يظهر لحظة نطق كلمته
 * (القاعدة الثالثة، بالمطابقة بالبادئة بعد التطبيع: anchorAt)، ولا شخص ولا يد ولا هيئة مصلٍّ ولا ما ينوب عن نبي أو صحابي.
 *
 * بطاقة الحديث (٥ و٦): تظهر كاملة دفعة واحدة عند أول كلمة في جملة الحديث (`hadith.from`) وتبقى ساكنة حتى آخر المشهد،
 * والكاميرا والضوء يقفان معها (D214: السكون المقصود، ويُستثنى زمنها من نسبة الحركة في src/render/stillnessSpans.ts).
 *
 * المحتوى (كلمات العناصر ونصوصها وكلمة الفكرة وبطاقة الحديث) منفصل عن تصميم اللقطة: لكل لقطة محتواها الأصلي من لوحات 002
 * (REAL_SCENES)، ولكل حلقة محتواها المراجَع في الكود (`RS_CONTENT`، مثل minute001.ts)، يختاره المشهد بـ props.content.
 * فاللقطة المعتمدة نفسها تُستعمل بكلمات حلقة أخرى بلا تصميم جديد (D228)، وما لا كلمة له في المحتوى لا يظهر.
 *
 * والدقيقة التجريبية (D228: «دقيقة متحركة قبل الحلقة كاملة»؛ قرار المالك ١ ديسمبر): أول ستة مشاهد من **001** المعتمدة بنصها
 * حرفًا (minute001.ts)، وأي جملة فيها آية ﴿…﴾ تُترك من كلام الدقيقة (الآية تظهر مكتوبة، ولا تُرسل إلى الصوت أبدًا).
 * و`rsStoryboardPlan` نصوص لوحات 002 على لقطاتها (للاختبار وحده، لا ترسل ولا تدخل حلقة).
 * بيانات وحدها (بلا React): يقرؤها القالب والخطة والاختبار ومهمة التجربة وحساب السكون المقصود.
 */
import type { Plan, PlanScene } from "../../../plan/types";
import { normalizeArabic } from "../../../script/quranMeta";
import { REAL_EPISODE, REAL_EPISODE_TITLE, REAL_SCENES, REAL_VARIANT_AR, type RealVariant } from "./boards";
import { RS_MINUTE_001, RS_MINUTE_001_EPISODE, RS_MINUTE_001_TITLE, type RsMinuteScene } from "./minute001";

export const RS_TEMPLATE = "zubdat-real-scenes";

export type RsHadith = { from: string; head: string; text: string; ref: string };
export type RsShot = { id: string; scene: number; variant: RealVariant; cues: Record<string, string>; hadith?: RsHadith };
/** محتوى مشهد على لقطة: كلمة كل عنصر (cues)، ونص كل عنصر مكتوب (labels، كله منطوق في المشهد)، وكلمة الفكرة (الفسفوري) */
export type RsContent = { cues: Record<string, string>; labels: Record<string, string>; idea: string; hadith?: RsHadith };

/** اللقطات التي اختارها المالك وحدها (١أ، ٢أ، ٣ج، ٤ج، ٥أ، ٦أ)، وكلمة كل عنصر فيها */
export const RS_SHOTS: RsShot[] = [
  { id: "s1-a", scene: 1, variant: "a", cues: { today: "اليوم", down: "اليوم", many: "مرات", stop: "توقفنا", q: "نتذكّر", idea: "الجواب" } },
  { id: "s2-a", scene: 2, variant: "a", cues: { s1: "الوضوء", basin: "الوضوء", s2: "التكبير", s3: "الاستفتاح", s4: "والاستعاذة", door: "باب", cross: "نعبر" } },
  { id: "s3-c", scene: 3, variant: "c", cues: { book: "كتاب", author: "للدكتور", three: "بثلاث", m1: "القراءة", m2: "الركوع", m3: "الرفع", said: "يقوله", ours: "نضيفه" } },
  { id: "s4-c", scene: 4, variant: "c", cues: { seal: "أكرمه", near: "فأدناه", speaks: "يخاطبه", turn: "يلتفت", right: "يمينًا", left: "ويسارًا", lost: "يفهم", q: "ماذا", focus: "مقامنا" } },
  {
    id: "s5-a", scene: 5, variant: "a", cues: { alone: "وحدك", care: "اعتنِ" },
    hadith: { from: "فقد", head: "قال النبي ﷺ", text: "لا صلاة لمن لم يقرأ بفاتحة الكتاب", ref: "البخاري ٧٥٦، ومسلم ٣٩٤" },
  },
  {
    id: "s6-a", scene: 6, variant: "a", cues: { why: "فلماذا", loop: "لتتكرر", ring: "لتتكرر", idea: "إنها", word: "حوار" },
    hadith: { from: "روى", head: "قال الله تعالى", text: "قسمت الصلاة بيني وبين عبدي نصفين، ولعبدي ما سأل", ref: "مسلم ٣٩٥" },
  },
];
export const RS_PICKS = RS_SHOTS.map((s) => `${s.scene}${REAL_VARIANT_AR[s.variant]}`);
export const rsShot = (id: string | undefined): RsShot => RS_SHOTS.find((s) => s.id === id) ?? RS_SHOTS[0]!;
export const rsShotVariantName = (s: Pick<RsShot, "scene" | "variant">) => `مشهد-${s.scene}-نموذج-${REAL_VARIANT_AR[s.variant]}`;
/** مفتاح مشهد الستوري بورد الذي تنفّذه اللقطة (حقل storyboard في templates/approvals.json) */
export const rsStoryboardKey = (s: Pick<RsShot, "scene">) => `storyboard:زبدة-مشاهد-حقيقية/مشهد-${s.scene}`;

/** محتوى اللقطة الأصلي من لوحات 002 (REAL_SCENES)؛ سؤال ٦أ بعلامته كما يُكتب */
const shotDefault = (s: RsShot): RsContent => {
  const r = REAL_SCENES[s.scene - 1]!;
  const labels = s.id === "s6-a" ? { ...r.labels, why: `${r.labels.why}؟` } : r.labels;
  return { cues: s.cues, labels, idea: r.idea, hadith: s.hadith };
};
/** محتوى الحلقات المراجَع في الكود، بمفتاح المشهد («001-1»…)؛ لكل مفتاح لقطته وحدها */
export const RS_CONTENT: Record<string, RsMinuteScene> = Object.fromEntries(RS_MINUTE_001.map((x) => [x.key, x]));
/** محتوى المشهد: محتوى الحلقة إن طابق لقطته، وإلا محتوى اللقطة الأصلي (لوحات 002) */
export const rsContent = (shotId: string | undefined, contentId?: string): RsContent => {
  const shot = rsShot(shotId);
  const c = contentId ? RS_CONTENT[contentId] : undefined;
  if (contentId && !c) throw new Error(`zubdat-real-scenes: لا محتوى «${contentId}» (المتاح: ${Object.keys(RS_CONTENT).join("، ")})`);
  if (c && c.shot !== shot.id) throw new Error(`zubdat-real-scenes: المحتوى «${contentId}» للقطة ${c.shot} لا ${shot.id}`);
  return c ?? shotDefault(shot);
};

const bare = (w: string) => normalizeArabic(w).replace(/[،,.:؛؟!«»"()﴿﴾]/g, "");
/**
 * مدى بطاقة الحديث في كلمات المشهد: [أول كلمة في جملة الحديث، آخر كلمة في المشهد]، أو null إن لم تُوجد كلمتها أو لا حديث في المحتوى.
 * يقرؤه القالب (السكون والبطاقة) وsrc/render/stillnessSpans.ts (استثناء زمن البطاقة من نسبة الحركة، D214).
 */
export const rsHadithRange = (shotId: string | undefined, words: readonly string[], contentId?: string): [number, number] | null => {
  const h = rsContent(shotId, contentId).hadith;
  if (!h || !words.length) return null;
  const p = bare(h.from);
  const i = words.findIndex((w) => bare(w).startsWith(p));
  return i < 0 ? null : [i, words.length - 1];
};

/** جمل المشهد كما في السكريبت (النقطة والسؤال حدّها) */
export const rsSentences = (text: string) => text.split(/(?<=[.؟!])\s+/).map((x) => x.trim()).filter(Boolean);
/** الآية لا تُرسل إلى الصوت أبدًا: جملتها تُترك من كلام الدقيقة (تظهر مكتوبة) */
export const isVerseSentence = (s: string) => /[﴿﴾]/.test(s);
/** مدة المشهد بلا صوت: ٢٫٣ كلمة في الثانية وذيل قصير (كالدقيقة السابقة) */
export const rsSilentSeconds = (narration: string) => Math.round((narration.split(/\s+/).filter(Boolean).length / 2.3 + 1.4) * 10) / 10;

const sceneOf = (id: string, shot: string, text: string, content?: string): PlanScene => {
  const narration = rsSentences(text).filter((x) => !isVerseSentence(x)).join(" ");
  return {
    id, template: RS_TEMPLATE, narration, line: 0, props: content ? { shot, content } : { shot }, durationSec: rsSilentSeconds(narration), sfx: [],
    overlays: { captions: true, watermark: false, motif: false, chapterLabel: false },
  };
};
/** مشهد الدقيقة التجريبية (001) بمحتواه */
export const rsMinuteScene = (s: RsMinuteScene, i: number): PlanScene => sceneOf(`c1-s${i + 1}`, s.shot, s.narration, s.key);

const planOf = (episode: string, title: string, scenes: PlanScene[], now: Date): Plan => ({
  version: 1, episode, title: `${title} — دقيقة تجريبية`, domain: "classics", themeId: "warm",
  channel: "zubdat-alkutub", lang: "ar", intro: false, updatedAt: now.toISOString(),
  overlays: { captions: true, motif: false, watermark: false, chapterLabel: false },
  chapters: [{ number: 1, title: "دقيقة تجريبية", scenes }],
});
/** خطة الدقيقة التجريبية من 001 المعتمدة (لا تُكتب في مجلد الحلقة ولا تدخل الحزمة ولا السجل) */
export const rsMinutePlan = (now = new Date("2026-12-01T00:00:00Z")): Plan =>
  planOf(RS_MINUTE_001_EPISODE, RS_MINUTE_001_TITLE, RS_MINUTE_001.map(rsMinuteScene), now);
export const rsMinuteSeconds = () => rsMinutePlan().chapters[0]!.scenes.reduce((n, s) => n + (s.durationSec ?? 0), 0);
/** نصوص لوحات 002 على لقطاتها بمحتواها الأصلي (للاختبار وحده: بطاقتا الحديث في ٥أ و٦أ؛ لا تُرسل) */
export const rsStoryboardPlan = (now = new Date("2026-12-01T00:00:00Z")): Plan =>
  planOf(REAL_EPISODE.slice(0, 3), REAL_EPISODE_TITLE, RS_SHOTS.map((s, i) => sceneOf(`c1-s${i + 1}`, s.id, REAL_SCENES[s.scene - 1]!.narration)), now);
