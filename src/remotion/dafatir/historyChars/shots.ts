/**
 * قالب «dafatir-history-characters» في الإنتاج (D228؛ اختيار المالك ٣٠ نوفمبر): لقطة لكل مشهد بالنموذج الذي اعتمده
 * المالك من ستوري بورد «دفاتر-التاريخ-بالشخصيات» وحده — ١أ، ٢ب، ٣ب، ٤ج، ٥ب، ٦ب — ولا لقطة لنموذج لم يُختر.
 * ولكل لقطة كلماتها: كل عنصر يظهر لحظة نطق كلمته (القاعدة الثالثة، بالمطابقة بالبادئة بعد التطبيع: anchorAt).
 *
 * والدقيقة التجريبية من 024 (D228: «دقيقة متحركة قبل الحلقة كاملة»): أول جمل كل مشهد من المشاهد الستة بنصها حرفًا من
 * السكريبت، بلا صوت (لا صوت للحلقة بعد، ولا توليد ولا مفاتيح)، والترجمة على الشاشة بتوقيت مقدَّر من النص.
 * بيانات وحدها (بلا React): يقرؤها القالب والخطة والاختبار ومهمة التجربة.
 */
import type { Plan, PlanScene } from "../../../plan/types";
import { HC_EPISODE, HC_EPISODE_TITLE, HC_VARIANT_AR, hcScene, type HcVariant } from "./boards";

export const HC_TEMPLATE = "dafatir-history-characters";

export type HcShot = { id: string; scene: number; variant: HcVariant; cues: Record<string, string> };
/** اللقطات المعتمدة وحدها، وكلمة كل عنصر فيها */
export const HC_SHOTS: HcShot[] = [
  { id: "s1-a", scene: 1, variant: "a", cues: { historian: "هيرودوت", salamis: "سالاميس", ships: "القتال", athens: "أثينا", aegina: "إيجينا" } },
  { id: "s2-b", scene: 2, variant: "b", cues: { aegina: "إيجينا", historian: "فينقل", ship: "سفينة" } },
  { id: "s3-b", scene: 3, variant: "b", cues: { commander: "يصف", ships: "سفن", salamis: "سالاميس", disorder: "اضطراب" } },
  { id: "s4-c", scene: 4, variant: "c", cues: { writing: "كتابه", argos: "أرغوس", story: "رواية", belief: "وتصديقه" } },
  { id: "s5-b", scene: 5, variant: "b", cues: { tablets: "ألواح", persepolis: "برسبوليس", pour: "توزيع", grain: "المؤن" } },
  { id: "s6-b", scene: 6, variant: "b", cues: { road: "الطريق", sardis: "سارديس", susa: "سوسة" } },
];
/**
 * D274 (ملاحظة المالك على الدقيقة المصوَّتة ٣٠ نوفمبر): الصمت بين مشهدين ~٠٫٥ ث لا ~١٫٢٥. في الحلقة كاملة: مدة المشهد
 * المصوَّت = آخر كلام + HC_SCENE_TAIL (ورأس ملف المشهد التالي ~٠٫٠٦ ث من القص، src/remotion/dafatir/audio/trim.ts)،
 * لا مدة الملف + ذيله + tailSeconds العام (كانت ~٠٫٩ ث). وفي الدقيقة: MINUTE_LEAD + MINUTE_TAIL (historyMinuteVoice.ts).
 */
export const HC_SCENE_GAP = 0.5;
export const HC_SCENE_TAIL = 0.35;
export const hcShot = (id: string | undefined): HcShot => HC_SHOTS.find((s) => s.id === id) ?? HC_SHOTS[0]!;
export const hcShotVariantName = (s: Pick<HcShot, "scene" | "variant">) => `مشهد-${s.scene}-نموذج-${HC_VARIANT_AR[s.variant]}`;

/** جمل المشهد كما في السكريبت (النقطة حدّها) */
export const sentencesOf = (text: string) => text.split(/(?<=\.)\s+/).map((x) => x.trim()).filter(Boolean);

/** الدقيقة التجريبية: كم جملة من أول كل مشهد (المجموع قرابة دقيقة) */
export const MINUTE_SENTENCES: Record<string, number> = { "s1-a": 4, "s2-b": 1, "s3-b": 2, "s4-c": 1, "s5-b": 2, "s6-b": 2 };
/** مدة المشهد بلا صوت: ٢٫٣ كلمة في الثانية (إيقاع الراوي في القناة) وذيل قصير */
export const silentSeconds = (narration: string) => Math.round((narration.split(/\s+/).filter(Boolean).length / 2.3 + 1.4) * 10) / 10;

export const minuteScene = (s: HcShot, i: number): PlanScene => {
  const narration = sentencesOf(hcScene(s.scene).narration).slice(0, MINUTE_SENTENCES[s.id] ?? 1).join(" ");
  return {
    id: `c1-s${i + 1}`, template: HC_TEMPLATE, narration, line: 0, props: { shot: s.id }, durationSec: silentSeconds(narration), sfx: [],
    overlays: { captions: true, watermark: false, motif: false, chapterLabel: false },
  };
};

/** خطة الدقيقة التجريبية (لا تُكتب في مجلد الحلقة ولا تدخل الحزمة ولا السجل) */
export const minutePlan = (now = new Date("2026-11-30T00:00:00Z")): Plan => ({
  version: 1, episode: HC_EPISODE.slice(0, 3), title: `${HC_EPISODE_TITLE} — دقيقة تجريبية`, domain: "islamic", themeId: "warm",
  channel: "dafatir-alzaman", lang: "ar", intro: false, updatedAt: now.toISOString(),
  overlays: { captions: true, motif: false, watermark: false, chapterLabel: false },
  chapters: [{ number: 1, title: "دقيقة تجريبية", scenes: HC_SHOTS.map(minuteScene) }],
});
export const minuteSeconds = () => minutePlan().chapters[0]!.scenes.reduce((n, s) => n + (s.durationSec ?? 0), 0);
