/**
 * D280 — نهايات القنوات في الإنتاج (خلف علامة لكل حلقة). خالص بلا fs: يقرؤه تكوين الحلقة وبوابة القوالب والقص.
 *
 * - `plan.endings` يفعّله المالك لحلقة بعينها «من الإنتاج الجاي»؛ غيابه = الحلقة كما كانت حرفًا (لا شيء يتغير في
 *   حلقة معتمدة أو منشورة، ولا تتغير بصمة خطتها).
 * - الحلقة العرضية كاملة (Master): آخر ٢٠ ثانية ختام القناة بأماكن عنصري شاشة النهاية فارغة، وتذكير اشتراك صامت
 *   ٣ ثوانٍ مرة واحدة بعد الثلث الأول (لا في الدقيقة الأولى، ولا في سكون مقصود)؛ ويحل الختام محل شاشة النهاية القديمة
 *   (`c<N>-end`) فلا تُضاف إلى خطة مفعَّلة.
 * - النسخة العمودية كاملة (D243): آخرها بطاقة «الحلقة كاملة على القناة» ٢٫٥ ث، يضيفها القص آخر كل شورت.
 * - المقاطع والأقسام وقطع المشاهد والتجميع بلا نهايات (تُراجع في Master والنسخة العمودية والدقيقة التجريبية).
 * - كل عنصر مفتاح قالب «مقترح» (`endings-<القناة>/short-card|closing|reminder`) ترفضه assertTemplatesApproved حتى
 *   يعتمده المالك بعد الدقيقة التجريبية؛ والدقيقة نفسها (`demo`) لمهام التجربة وحدها (validateJobV2 يرفضها لغيرها).
 */
import type { Plan } from "./types";
import {
  CLOSING_SEC, REMINDER, RENDERED_PARTS, SHORT_CARD_PROD_SEC, cardVariantFor, endKey, isEndChannel,
  type EndChannel, type EndVariant, type ReminderCorner, type ReminderSlot,
} from "../remotion/endings/boards";

/** الدقيقة التجريبية وحدها (تبنيها الشيفرة؛ لا تُكتب في plan.json أبدًا) */
export type EndingsDemo = {
  /** لحظة التذكير في الدقيقة (في الحلقة: بعد الثلث الأول)، وركنه بعد مسبار تمريرة المشاهد؛ null = لا ركن خالٍ فلا تذكير */
  reminderAtSec: number | null;
  reminderCorner?: ReminderCorner;
  /** نماذج بطاقة الشورت المعروضة مصغّرة داخل الإطار الأفقي، ٣ ثوانٍ لكل نموذج */
  cards: EndVariant[];
  /** العلامة المائية في ركنها كما يعرضها يوتيوب (للمعاينة وحدها) */
  watermark: boolean;
  /** خلفية تمثيلية بهوية القناة مكان مشاهد الحلقة (ثوانٍ)، حين لا حلقة مرجعية مرّت بالمحرر لها خطة */
  backdropSec?: number;
};

export type PlanEndings = {
  enabledAt: string;
  by: string;
  /** «راجعها علميًا» (src/package/reviewer.ts) يظهر في الختام بدل شاشة النهاية القديمة */
  reviewerCredit?: string;
  demo?: EndingsDemo;
};

export const DEMO_CARD_SEC = 3;

export const endingsChannel = (plan: Pick<Plan, "channel">): EndChannel | null => (isEndChannel(plan.channel) ? plan.channel : null);

/** هل تُرسم النهايات في هذا الرندر: الحلقة كاملة (لا قسم ولا مقطع) لخطة مفعَّلة في قناة لها نهايات */
export const endingsActive = (plan: Pick<Plan, "channel" | "endings">, chapter?: number): boolean =>
  Boolean(plan.endings && chapter === undefined && endingsChannel(plan));

export type EndingsLayout = {
  channel: EndChannel;
  /** بطاقات الشورت بعد المشاهد (العمودية: بطاقة واحدة بملء الإطار؛ الدقيقة: مصغّرة) */
  cards: EndVariant[];
  cardFrames: number;
  /** الدقيقة التجريبية: خلفية تمثيلية أول ما بعد المشاهد (مكانها) */
  backdropFrames: number;
  /** الختام بعد البطاقات (العرضية وحدها) */
  closingFrames: number;
  /** أول إطار لتذكير الاشتراك، أو null */
  reminderFrom: number | null;
  reminderCorner: ReminderCorner;
  reminderFrames: number;
  watermark: boolean;
  demo: boolean;
  tailFrames: number;
};

/**
 * ما يُضاف بعد مشاهد الحلقة وفوقها. bodyFrames: إطارات الافتتاحية والمشاهد (episodeFrames بلا النهايات)؛ reminder: موضع
 * التذكير وركنه كما اختاره مسبار الركن قبل الرندر (src/render/reminderProbe.ts، يصل في مواصفات مهمة Master). بلاه لا تذكير
 * أبدًا (لا يُرسم تذكير لم يُفحص ركنه: لا يغطي نصًّا).
 */
export const endingsLayout = (
  plan: Pick<Plan, "channel" | "endings" | "themeId">, orientation: "landscape" | "portrait", chapter: number | undefined, fps: number,
  bodyFrames: number, reminder?: ReminderSlot | null,
): EndingsLayout | null => {
  if (!endingsActive(plan, chapter)) return null;
  const channel = endingsChannel(plan)!;
  const demo = plan.endings!.demo;
  const reminderFrames = Math.round(REMINDER.durationSec * fps);
  if (demo) {
    if (orientation !== "landscape") return null;
    const cardFrames = Math.round(DEMO_CARD_SEC * fps), closingFrames = Math.round(CLOSING_SEC * fps), backdropFrames = Math.round((demo.backdropSec ?? 0) * fps);
    return { channel, cards: [...demo.cards], cardFrames, backdropFrames, closingFrames, reminderFrom: demo.reminderAtSec === null ? null : Math.round(demo.reminderAtSec * fps),
      reminderCorner: demo.reminderCorner ?? "top-left", reminderFrames,
      watermark: demo.watermark, demo: true, tailFrames: backdropFrames + demo.cards.length * cardFrames + closingFrames };
  }
  if (orientation === "portrait") {
    const cardFrames = Math.round(SHORT_CARD_PROD_SEC * fps);
    return { channel, cards: [cardVariantFor(channel, plan.themeId)], cardFrames, backdropFrames: 0, closingFrames: 0, reminderFrom: null, reminderCorner: "top-left", reminderFrames, watermark: false, demo: false, tailFrames: cardFrames };
  }
  const closingFrames = Math.round(CLOSING_SEC * fps);
  // الموضع من المسبار، ولا يتجاوز بداية الختام
  const at = reminder && (reminder.atSec + REMINDER.durationSec) * fps <= bodyFrames ? reminder.atSec : null;
  return { channel, cards: [], cardFrames: 0, backdropFrames: 0, closingFrames, reminderFrom: at === null ? null : Math.round(at * fps), reminderCorner: reminder?.corner ?? "top-left", reminderFrames, watermark: false, demo: false, tailFrames: closingFrames };
};

/** إطارات ما يُضاف بعد المشاهد (للمدة: episodeFrames) */
export const endingsTailFrames = (plan: Pick<Plan, "channel" | "endings" | "themeId">, orientation: "landscape" | "portrait", chapter: number | undefined, fps: number) =>
  endingsLayout(plan, orientation, chapter, fps, 0)?.tailFrames ?? 0;

/** D228: مفاتيح قوالب النهايات التي يجب أن يعتمدها المالك قبل أي رندر لخطة مفعَّلة (الدقيقة التجريبية معفاة؛ مهمتها trial وحدها) */
export const endingsTemplateKeys = (plan: Pick<Plan, "channel" | "endings">): string[] => {
  const ch = endingsChannel(plan);
  return ch && plan.endings && !plan.endings.demo ? RENDERED_PARTS.map((p) => endKey(ch, p)) : [];
};

/** الدقيقة التجريبية لا تكون في plan.json ولا في مهمة للاستوديو */
export const assertNoDemoEndings = (plan: Pick<Plan, "endings">, where = "الخطة") => {
  if (plan.endings?.demo) throw new Error(`${where}: نهايات «الدقيقة التجريبية» لمهام التجربة وحدها (D280).`);
};

/** نطاق النهايات في خطة مقروءة من ملف: حقول معروفة وحدها */
export const endingsIssues = (e: unknown): string[] => {
  if (e === undefined) return [];
  if (!e || typeof e !== "object" || Array.isArray(e)) return ["endings ليس كائنًا."];
  const o = e as Record<string, unknown>;
  const out: string[] = [];
  for (const k of Object.keys(o)) if (!["enabledAt", "by", "reviewerCredit", "demo"].includes(k)) out.push(`endings: حقل غير معروف ${k}`);
  if (typeof o.enabledAt !== "string" || Number.isNaN(Date.parse(o.enabledAt))) out.push("endings.enabledAt غير صالح.");
  if (typeof o.by !== "string" || !o.by.trim()) out.push("endings.by مفقود.");
  if (o.reviewerCredit !== undefined && typeof o.reviewerCredit !== "string") out.push("endings.reviewerCredit غير صالح.");
  return out;
};
