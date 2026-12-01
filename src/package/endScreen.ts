/**
 * D280: بيانات النشر لنهايات القناة — خالص بلا fs.
 *
 * - «فيديو ذو صلة» لكل شورت (YouTube Studio ← الشورت ← «الفيديو المرتبط»): الحلقة كاملة. الافتراضي رابط الحلقة
 *   بعد نشرها (`long.episodeUrl`)، ويجوز لشورت رابط آخر (`shorts[i].relatedVideo`). يظهر في قائمة نشر المالك.
 * - إعداد شاشة النهاية لكل حلقة (`long.endScreen`): من أين تبدأ (آخر ٢٠ ثانية = ختام القناة)، وأي عنصر فيديو في المستطيل
 *   (الافتراضي «الأنسب للمشاهد»، أو «الأحدث»، أو فيديو برابط، أو قائمة تشغيل)، وزر الاشتراك في الدائرة — بمواضعهما
 *   المقيسة في الختام المعتمد للقناة (END_SLOTS).
 */
import type { Plan } from "../plan/types";
import { CLOSING_SEC, END_PICKS, END_SLOTS, isEndChannel } from "../remotion/endings/boards";
import { isEpisodeUrl } from "./shortsLink";

export type EndScreenElement = "best-for-viewer" | "most-recent" | "video" | "playlist";
export type EndScreenSetup = { element: EndScreenElement; url?: string };
export const END_SCREEN_ELEMENT_AR: Record<EndScreenElement, string> = {
  "best-for-viewer": "«الأنسب للمشاهد» (يختاره يوتيوب لكل مشاهد)",
  "most-recent": "«أحدث تحميل»",
  video: "«اختيار فيديو محدد»",
  playlist: "«قائمة تشغيل»",
};

const mmss = (sec: number) => { const s = Math.max(0, Math.floor(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** «فيديو ذو صلة» لشورت: رابطه الخاص إن كان رابط يوتيوب، وإلا رابط الحلقة، وإلا null (يُكتب بعد نشر الحلقة) */
export const relatedVideoFor = (short: { relatedVideo?: string }, long: { episodeUrl?: string }): string | null =>
  isEpisodeUrl(short.relatedVideo) ? short.relatedVideo.trim() : isEpisodeUrl(long.episodeUrl) ? long.episodeUrl.trim() : null;

/** سطر «فيديو ذو صلة» كما يظهر في قائمة النشر */
export const relatedVideoLine = (short: { relatedVideo?: string }, long: { episodeUrl?: string }) => {
  const url = relatedVideoFor(short, long);
  return `**فيديو ذو صلة (الحلقة كاملة):** ${url ?? "رابط الحلقة بعد نشرها (ضعه في الحزمة: long.episodeUrl)"}`;
};

/** مواضع عنصري شاشة النهاية في ختام القناة المعتمد، بوصف يفهمه المالك في YouTube Studio */
const placeAr = (x: number, w: number) => (x + w / 2 < 960 ? "يسار الإطار" : x + w / 2 > 960 ? "يمين الإطار" : "وسط الإطار");

/**
 * سطور إعداد شاشة النهاية لحلقة: بنهايات القناة (D280) بالبداية والمواضع الدقيقة، وبدونها السطر العام القديم.
 * episodeSec: مدة الحلقة كاملة كما تُرندر (مع الختام).
 */
export const endScreenLines = (plan: Pick<Plan, "channel" | "endings">, episodeSec: number | null, setup?: EndScreenSetup): string[] => {
  if (!plan.endings || !isEndChannel(plan.channel))
    return ["عناصر شاشة النهاية: فيديوان + زر الاشتراك في أماكنها المحددة في آخر 20 ثانية"];
  const { video: v, subscribe: s } = END_SLOTS[END_PICKS[plan.channel].closing];
  const el = setup?.element ?? "best-for-viewer";
  const from = episodeSec !== null ? mmss(episodeSec - CLOSING_SEC) : "آخر ٢٠ ثانية";
  return [
    `شاشة النهاية تبدأ عند ${from} وتبقى حتى آخر الفيديو (ختام القناة ٢٠ ثانية، D280)`,
    `عنصر فيديو ${END_SCREEN_ELEMENT_AR[el]}${(el === "video" || el === "playlist") && setup?.url ? `: ${setup.url}` : ""} فوق المستطيل الفارغ (${placeAr(v.x, v.w)}؛ ${v.w}×${v.h} من 1920×1080 عند ${v.x}،${v.y})`,
    `زر الاشتراك فوق الدائرة الفارغة (${placeAr(s.cx - s.d / 2, s.d)}؛ قطرها ${s.d} عند ${s.cx}،${s.cy})`,
    "لا عنصر ثالث: المساحة الباقية للجملة والشعار",
  ];
};

/** فحص الإعداد المحفوظ في الحزمة */
export const endScreenIssues = (setup: unknown): string[] => {
  if (setup === undefined) return [];
  if (!setup || typeof setup !== "object" || Array.isArray(setup)) return ["شاشة النهاية: إعداد غير صالح."];
  const o = setup as Record<string, unknown>;
  if (!["best-for-viewer", "most-recent", "video", "playlist"].includes(String(o.element))) return [`شاشة النهاية: عنصر غير معروف ${String(o.element)}.`];
  if ((o.element === "video" || o.element === "playlist") && (typeof o.url !== "string" || !/^https:\/\/(?:www\.)?youtube\.com\/|^https:\/\/youtu\.be\//.test(o.url)))
    return ["شاشة النهاية: الفيديو المحدد أو قائمة التشغيل يحتاج رابط يوتيوب."];
  return [];
};
