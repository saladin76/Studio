/**
 * رقم واحد للحلقة في كل الشاشات (D264، بلاغ المالك ٣٠ نوفمبر): حالة «منشورة»، وعدّ المشاهد، والمدة.
 * دوال خالصة يقرؤها الخادم والصفحة معًا، فلا تحسب شاشةٌ رقمها بطريقتها.
 *
 * - **منشورة** من سجل النشر (`status.json` ← `published.date` ورابط يوتيوب) مع إذن النشر الموقّع في سجل «إنتاج المشاهد»
 *   (آخر حدث `grant-publish`)، لا من وجود مقاطع المشاهد: التنظيف بعد النشر (D240) يحذف المقاطع، وفحص التغيّر يفتح
 *   المشاهد في الحالة، لكن الحلقة تبقى منشورة. لا يُكتب في السجل شيء هنا.
 * - **عدّ المشاهد** من السجل وحده: معتمد = `progress.approvedScenes` (الاعتماد الصالح نفسه الذي تنتظره بوابة التجميع)،
 *   وباقٍ = الكل − المعتمد، ومن الباقي: بانتظار مشاهدتك (مُرسل للمراجعة أو مسودة جاهزة) ويحتاج إنتاجًا (الباقي).
 *   فالأرقام تُجمع دائمًا: معتمد + بانتظار مشاهدتك + يحتاج إنتاجًا = الكل.
 * - **المدة** `episodeLength` (src/plan/episodeLength.ts، D52) وحدها: مقيسة من صوت الراوي إن اكتمل، وإلا «تقديري».
 */
import type { EpisodeLength } from "../plan/episodeLength";

export type PublishedFact = {
  /** تاريخ النشر كما في سجل النشر (YYYY-MM-DD) */
  date: string;
  /** رابط يوتيوب من سجل النشر، أو null */
  url: string | null;
  /** إذن النشر الموقّع في سجل «إنتاج المشاهد» (آخر grant-publish)، أو null لحلقة نُشرت قبل السجل */
  signed: { at: string; fileSha256: string } | null;
};

type HistoryEvent = { action: string; at: string; resultSha256?: string };

/**
 * الحلقة منشورة؟ سجل النشر فيه تاريخ، ومعه رابط يوتيوب أو إذن نشر موقّع في السجل. وإلا null.
 * لا يعتمد على مقاطع المشاهد ولا على حالة السجل الحالية (التي يفتحها التنظيف بعد النشر).
 */
export const publishedFact = (status: unknown, history: readonly HistoryEvent[] = []): PublishedFact | null => {
  const p = (status as { published?: { date?: unknown; url?: unknown } } | null | undefined)?.published;
  const date = typeof p?.date === "string" && p.date.trim() ? p.date.trim() : null;
  if (!date) return null;
  const url = typeof p?.url === "string" && /^https:\/\/(www\.)?(youtu\.be|youtube\.com)\//.test(p.url.trim()) ? p.url.trim() : null;
  const grant = [...history].reverse().find((h) => h.action === "grant-publish");
  const signed = grant && grant.resultSha256 ? { at: grant.at, fileSha256: grant.resultSha256 } : null;
  if (!url && !signed) return null;
  return { date, url, signed };
};

export type SceneCounts = {
  total: number;
  /** معتمد (الاعتماد الصالح في السجل) */
  approved: number;
  /** باقٍ للاعتماد = total − approved */
  remaining: number;
  /** من الباقي: مُرسل للمراجعة أو مسودته جاهزة للمشاهدة */
  toWatch: number;
  /** من الباقي: يحتاج إنتاجًا أو تعديلًا */
  toProduce: number;
};

type SceneLike = { approved?: boolean; status?: string; previewSha256?: string; draft?: string };

/** العدّ الواحد: progress من السجل، والمشاهد (اختياري) لتقسيم الباقي. */
export const sceneCounts = (progress: { approvedScenes: number; totalScenes: number }, scenes?: readonly SceneLike[]): SceneCounts => {
  const total = progress.totalScenes, approved = Math.min(progress.approvedScenes, total), remaining = total - approved;
  const watch = scenes ? scenes.filter((s) => !s.approved && ((s.status === "in_review" && Boolean(s.previewSha256)) || s.draft === "ready")).length : 0;
  const toWatch = Math.min(watch, remaining);
  return { total, approved, remaining, toWatch, toProduce: remaining - toWatch };
};

const ar = (n: number) => n.toLocaleString("ar-EG");

/** السطر الواحد الذي يقوله كل مكان عن مشاهد الحلقة */
export const sceneCountsLine = (c: SceneCounts, published?: PublishedFact | null): string => {
  if (published) return `منشورة (${published.date})`;
  if (!c.remaining) return `معتمد ${ar(c.approved)} من ${ar(c.total)}`;
  const parts = [`معتمد ${ar(c.approved)} من ${ar(c.total)}`];
  if (c.toWatch) parts.push(`بانتظار مشاهدتك ${ar(c.toWatch)}`);
  if (c.toProduce) parts.push(`يحتاج إنتاجًا ${ar(c.toProduce)}`);
  return parts.join(" · ");
};

/** وسم المدة الواحد: «مقيسة» من صوت الراوي كله، وإلا «تقديري» */
export const lengthTag = (l: Pick<EpisodeLength, "source">): "مقيسة" | "تقديري" => (l.source === "voice" ? "مقيسة" : "تقديري");
