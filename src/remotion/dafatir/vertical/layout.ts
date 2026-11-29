/**
 * تخطيط لوحات الستوري بورد العمودي (D243 + D228) بالأرقام وحدها، بلا React: كل عنصر مرسوم له «مساحة تصميم» ثابتة
 * (dw×dh) لا يخرج رسمه عنها، ويوضع في صندوق على الإطار 1080×1920 بتكبير يحفظ النسبة ويتوسط فيه. فالاختبار يفحص
 * بالأرقام أن كل ما يُرسم داخل منطقة الرسم الآمنة (فوق شريط الترجمة وداخل المنطقة الآمنة للشورتس)، وأن العناصر لا تتداخل.
 * الخلفية وحدها (الدفتر والورق والليل وزخرفة الشريط) تمتد خارجها، ولا نص فيها.
 */
import { PORTRAIT_FRAME, captionBox, safeRect, type Rect } from "../../safeArea";
import type { VbDir } from "./boards";

/** خط الترجمة العمودية لدفاتر الزمن (channels/dafatir-alzaman/identity.json ← typography.caption.portrait) */
export const VB_CAPTION = { size: 50, lines: 2 } as const;
export const SAFE = safeRect();
/** أعلى شريط الترجمة بسطرين (أطول سطر في اللوحات سطران) */
export const CAPTION_TOP = captionBox(VB_CAPTION.lines, VB_CAPTION.size).top;
/** منطقة الرسم: داخل المنطقة الآمنة وفوق شريط الترجمة بفراغ */
export const DRAW_ZONE: Rect = { left: SAFE.left, top: SAFE.top + 10, right: SAFE.right, bottom: CAPTION_TOP - 20 };

export type Box = { x: number; y: number; w: number; h: number };
export type ElName =
  | "globe" | "year"
  | "timeline-v" | "timeline-v-top" | "timeline-v-bottom" | "timeline-bridge" | "timeline-follow"
  | "dots-one"
  | "hearths-page" | "hearths-sky" | "hearths-ground" | "hearths-follow"
  | "crow-page" | "sky-far" | "crow-dig" | "crow-close"
  | "thread-scene" | "thread-title" | "thread-knot" | "thread-close";

/** مساحة تصميم كل عنصر (الرسم كله داخل [0,dw]×[0,dh]) */
export const EL_SIZE: Record<ElName, [number, number]> = {
  globe: [520, 520],
  year: [240, 330],
  "timeline-v": [620, 720],
  "timeline-v-top": [620, 360],
  "timeline-v-bottom": [620, 330],
  "timeline-bridge": [620, 70],
  "timeline-follow": [620, 760],
  "dots-one": [300, 300],
  "hearths-page": [760, 760],
  "hearths-sky": [760, 360],
  "hearths-ground": [760, 330],
  "hearths-follow": [760, 760],
  "crow-page": [640, 640],
  "sky-far": [760, 360],
  "crow-dig": [640, 330],
  "crow-close": [640, 640],
  "thread-scene": [760, 600],
  "thread-title": [760, 380],
  "thread-knot": [760, 300],
  "thread-close": [700, 760],
};

export type Background = "page" | "stacked" | "full";
export type Tone = "day" | "night";
export type Placed = { el: ElName; box: Box };
export type VbLayout = { bg: Background; tone: Tone; items: Placed[] };

/** الصندوق الفعلي المرسوم: التكبير يحفظ النسبة ويتوسط في الصندوق */
export const drawnRect = (p: Placed): Rect & { k: number } => {
  const [dw, dh] = EL_SIZE[p.el];
  const k = Math.min(p.box.w / dw, p.box.h / dh);
  const w = dw * k, h = dh * k;
  const left = p.box.x + (p.box.w - w) / 2, top = p.box.y + (p.box.h - h) / 2;
  return { left, top, right: left + w, bottom: top + h, k };
};

const Z = DRAW_ZONE;
const ZW = Z.right - Z.left;
/** صندوق بعرض منطقة الرسم كله من y إلى y2 */
const row = (y: number, y2: number): Box => ({ x: Z.left, y, w: ZW, h: y2 - y });

/** هندسة الخلفيات (للرسم وللاختبار) */
export const PAGE_A = { left: 90, right: 1000, top: 196, bottom: 1336 } as const;
/** الدفتر المدار: الصفحة العليا والسفلى والكعب الأفقي بينهما */
export const STACK = { left: 96, right: 994, top: 118, spineTop: 668, spineBottom: 698, bottom: 1264 } as const;

/** أعلى الشريط بين بطاقة الآية العمودية (PortraitQuoteCard) والترجمة؛ الاختبار يفحص أن البطاقة تنتهي قبله */
export const QUOTE_STRIP_TOP = 910;

/** محتوى الصفحة العليا والسفلى في «ب» (داخل منطقة الرسم) */
const B_TOP: [number, number] = [Z.top, STACK.spineTop - 16];
const B_BOT: [number, number] = [STACK.spineBottom + 18, Z.bottom];

export const VB_LAYOUTS: Record<string, VbLayout> = {
  // ── ١: c1-s5 الكرة وشريط السنة ──
  "1a": { bg: "page", tone: "day", items: [
    { el: "globe", box: { x: 315, y: Z.top + 10, w: 450, h: 450 } },
    { el: "year", box: { x: 420, y: 760, w: 240, h: Z.bottom - 760 } },
  ] },
  "1b": { bg: "stacked", tone: "day", items: [
    { el: "globe", box: row(...B_TOP) },
    { el: "year", box: row(...B_BOT) },
  ] },
  "1c": { bg: "full", tone: "day", items: [
    { el: "globe", box: { x: Z.left, y: 330, w: 540, h: 540 } },
    { el: "year", box: { x: 670, y: 560, w: Z.right - 670, h: 340 } },
  ] },
  // ── ٢: c1-s34a الخط الزمني ──
  "2a": { bg: "page", tone: "day", items: [{ el: "timeline-v", box: row(Z.top + 10, Z.bottom - 10) }] },
  "2b": { bg: "stacked", tone: "day", items: [
    // الثلاثة بتكبير واحد (0.9) وبالعرض نفسه، فيلتقي الخط عبر الكعب في الموضع نفسه
    { el: "timeline-v-top", box: { x: 261, y: STACK.spineTop - 324, w: 558, h: 324 } },
    { el: "timeline-bridge", box: { x: 261, y: STACK.spineTop, w: 558, h: 63 } },
    { el: "timeline-v-bottom", box: { x: 261, y: STACK.spineTop + 63, w: 558, h: 297 } },
  ] },
  "2c": { bg: "full", tone: "day", items: [{ el: "timeline-follow", box: row(Z.top, Z.bottom) }] },
  // ── ٣: c1-s51 بطاقة المائدة ٣٢ (البطاقة فوق كل شيء، ومستطيلها من PortraitQuoteCard) ──
  // لحظة البطاقة (من «عند») يقف الرسم على حاله: النقطة الواحدة ودائرتها (النقاط الكثيرة تأتي بعد البطاقة على «البشر»)،
  // وتبقى ظاهرة في الشريط بين البطاقة والترجمة (D246: الرسم باقٍ بجوار البطاقة)
  "3a": { bg: "page", tone: "day", items: [{ el: "dots-one", box: row(QUOTE_STRIP_TOP, Z.bottom) }] },
  "3b": { bg: "stacked", tone: "day", items: [{ el: "dots-one", box: row(QUOTE_STRIP_TOP, Z.bottom) }] },
  "3c": { bg: "full", tone: "day", items: [{ el: "dots-one", box: row(QUOTE_STRIP_TOP, Z.bottom) }] },
  // ── ٤: c2-s1 المواقد ──
  "4a": { bg: "page", tone: "night", items: [{ el: "hearths-page", box: row(Z.top, Z.bottom) }] },
  "4b": { bg: "stacked", tone: "night", items: [
    { el: "hearths-sky", box: row(...B_TOP) },
    { el: "hearths-ground", box: row(...B_BOT) },
  ] },
  "4c": { bg: "full", tone: "night", items: [{ el: "hearths-follow", box: row(Z.top, Z.bottom) }] },
  // ── ٥: c1-s38 الغراب ──
  "5a": { bg: "page", tone: "day", items: [{ el: "crow-page", box: row(Z.top, Z.bottom) }] },
  "5b": { bg: "stacked", tone: "day", items: [
    { el: "sky-far", box: row(...B_TOP) },
    { el: "crow-dig", box: row(...B_BOT) },
  ] },
  "5c": { bg: "full", tone: "day", items: [{ el: "crow-close", box: row(Z.top, Z.bottom) }] },
  // ── ٦: c1-s2 الخيط وعقدته ──
  "6a": { bg: "page", tone: "day", items: [{ el: "thread-scene", box: row(Z.top + 40, Z.bottom - 40) }] },
  // العنوان والهبوط حتى الكعب، والخيط من الكعب: يلتقي الخط المتقطع عبر الكعب
  "6b": { bg: "stacked", tone: "day", items: [
    { el: "thread-title", box: row(Z.top, STACK.spineTop) },
    { el: "thread-knot", box: { x: Z.left, y: STACK.spineBottom, w: ZW, h: 308 } },
  ] },
  "6c": { bg: "full", tone: "day", items: [{ el: "thread-close", box: row(Z.top, Z.bottom) }] },
};

export const vbLayout = (scene: number, dir: VbDir): VbLayout => {
  const l = VB_LAYOUTS[`${scene}${dir}`];
  if (!l) throw new Error(`لا تخطيط للمشهد ${scene}${dir}`);
  return l;
};

/** «ب»: عنصرا الخط الزمني المتصلان عبر الكعب لا يُعدّان متداخلين مع جسرهما */
export const LINKED: ElName[][] = [["timeline-v-top", "timeline-bridge", "timeline-v-bottom"]];

export const FRAME = PORTRAIT_FRAME;
