/**
 * D281: قالب «zubdat-real-scenes» في الإنتاج (D228؛ اختيار المالك ١ ديسمبر من ستوري بورد «زبدة-مشاهد-حقيقية»، D277):
 * لقطة لكل مشهد بالنموذج الذي اختاره المالك وحده — ١أ، ٢أ، ٣ج (المكتب من فوق)، ٤ج، ٥أ، ٦أ — ولا لقطة لنموذج لم يُختر.
 * «المكان والضوء» هو الأساس، و«مكتب القارئ» للحظات الكتاب والمثل. ولكل لقطة كلماتها: كل عنصر يظهر لحظة نطق كلمته
 * (القاعدة الثالثة، بالمطابقة بالبادئة بعد التطبيع: anchorAt)، ولا شخص ولا يد ولا هيئة مصلٍّ ولا ما ينوب عن نبي أو صحابي.
 *
 * بطاقة الحديث (٥ و٦): تظهر كاملة دفعة واحدة عند أول كلمة في جملة الحديث (`hadith.from`) وتبقى ساكنة حتى آخر المشهد،
 * والكاميرا والضوء يقفان معها (D214: السكون المقصود، ويُستثنى زمنها من نسبة الحركة في src/render/stillnessSpans.ts).
 *
 * والدقيقة التجريبية (D228: «دقيقة متحركة قبل الحلقة كاملة»): المشاهد الستة من 002 بنصها حرفًا من script.md
 * (REAL_SCENES)، وأي جملة فيها آية ﴿…﴾ تُترك من كلام الدقيقة (الآية تظهر مكتوبة، ولا تُرسل إلى الصوت أبدًا).
 * بيانات وحدها (بلا React): يقرؤها القالب والخطة والاختبار ومهمة التجربة وحساب السكون المقصود.
 */
import type { Plan, PlanScene } from "../../../plan/types";
import { normalizeArabic } from "../../../script/quranMeta";
import { REAL_EPISODE, REAL_EPISODE_TITLE, REAL_SCENES, REAL_VARIANT_AR, type RealVariant } from "./boards";

export const RS_TEMPLATE = "zubdat-real-scenes";

export type RsHadith = { from: string; head: string; text: string; ref: string };
export type RsShot = { id: string; scene: number; variant: RealVariant; cues: Record<string, string>; hadith?: RsHadith };

/** اللقطات التي اختارها المالك وحدها (١أ، ٢أ، ٣ج، ٤ج، ٥أ، ٦أ)، وكلمة كل عنصر فيها */
export const RS_SHOTS: RsShot[] = [
  { id: "s1-a", scene: 1, variant: "a", cues: { today: "اليوم", many: "مرات", stop: "توقفنا", q: "نتذكّر", idea: "الجواب" } },
  { id: "s2-a", scene: 2, variant: "a", cues: { s1: "الوضوء", s2: "التكبير", s3: "الاستفتاح", s4: "والاستعاذة", door: "باب", cross: "نعبر" } },
  { id: "s3-c", scene: 3, variant: "c", cues: { book: "كتاب", author: "للدكتور", three: "بثلاث", m1: "القراءة", m2: "الركوع", m3: "الرفع", said: "يقوله", ours: "نضيفه" } },
  { id: "s4-c", scene: 4, variant: "c", cues: { seal: "أكرمه", near: "فأدناه", speaks: "يخاطبه", turn: "يلتفت", right: "يمينًا", left: "ويسارًا", lost: "يفهم", q: "ماذا", focus: "مقامنا" } },
  {
    id: "s5-a", scene: 5, variant: "a", cues: { alone: "وحدك", care: "اعتنِ" },
    hadith: { from: "فقد", head: "قال النبي ﷺ", text: "لا صلاة لمن لم يقرأ بفاتحة الكتاب", ref: "البخاري ٧٥٦، ومسلم ٣٩٤" },
  },
  {
    id: "s6-a", scene: 6, variant: "a", cues: { why: "فلماذا", loop: "لتتكرر", idea: "إنها", word: "حوار" },
    hadith: { from: "روى", head: "قال الله تعالى", text: "قسمت الصلاة بيني وبين عبدي نصفين، ولعبدي ما سأل", ref: "مسلم ٣٩٥" },
  },
];
export const RS_PICKS = RS_SHOTS.map((s) => `${s.scene}${REAL_VARIANT_AR[s.variant]}`);
export const rsShot = (id: string | undefined): RsShot => RS_SHOTS.find((s) => s.id === id) ?? RS_SHOTS[0]!;
export const rsShotVariantName = (s: Pick<RsShot, "scene" | "variant">) => `مشهد-${s.scene}-نموذج-${REAL_VARIANT_AR[s.variant]}`;
/** مفتاح مشهد الستوري بورد الذي تنفّذه اللقطة (حقل storyboard في templates/approvals.json) */
export const rsStoryboardKey = (s: Pick<RsShot, "scene">) => `storyboard:زبدة-مشاهد-حقيقية/مشهد-${s.scene}`;

const bare = (w: string) => normalizeArabic(w).replace(/[،,.:؛؟!«»"()﴿﴾]/g, "");
/**
 * مدى بطاقة الحديث في كلمات المشهد: [أول كلمة في جملة الحديث، آخر كلمة في المشهد]، أو null إن لم تُوجد كلمتها.
 * يقرؤه القالب (السكون والبطاقة) وsrc/render/stillnessSpans.ts (استثناء زمن البطاقة من نسبة الحركة، D214).
 */
export const rsHadithRange = (shotId: string | undefined, words: readonly string[]): [number, number] | null => {
  const h = rsShot(shotId).hadith;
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

export const rsMinuteScene = (s: RsShot, i: number): PlanScene => {
  const narration = rsSentences(REAL_SCENES[s.scene - 1]!.narration).filter((x) => !isVerseSentence(x)).join(" ");
  return {
    id: `c1-s${i + 1}`, template: RS_TEMPLATE, narration, line: 0, props: { shot: s.id }, durationSec: rsSilentSeconds(narration), sfx: [],
    overlays: { captions: true, watermark: false, motif: false, chapterLabel: false },
  };
};

/** خطة الدقيقة التجريبية من 002 (لا تُكتب في مجلد الحلقة ولا تدخل الحزمة ولا السجل) */
export const rsMinutePlan = (now = new Date("2026-12-01T00:00:00Z")): Plan => ({
  version: 1, episode: REAL_EPISODE.slice(0, 3), title: `${REAL_EPISODE_TITLE} — دقيقة تجريبية`, domain: "classics", themeId: "warm",
  channel: "zubdat-alkutub", lang: "ar", intro: false, updatedAt: now.toISOString(),
  overlays: { captions: true, motif: false, watermark: false, chapterLabel: false },
  chapters: [{ number: 1, title: "دقيقة تجريبية", scenes: RS_SHOTS.map(rsMinuteScene) }],
});
export const rsMinuteSeconds = () => rsMinutePlan().chapters[0]!.scenes.reduce((n, s) => n + (s.durationSec ?? 0), 0);
