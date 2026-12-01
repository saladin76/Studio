/**
 * D257 (D232): «أنتج هذا المشهد» / «إنتاج المشهد» / «إعادة الإنتاج» في الاستوديو على الماك ترسل المشهد وحده إلى طابور جهاز
 * الرندر (الويندوز) كما يفعل `npx bal -c <القناة> worker-submit-scenes <الحلقة> --scenes <المشهد> --share <المجلد المشترك>`
 * حرفيًا (submitStudioScenes: بوابة المحرر D234، وإذن السجل للمشهد، وبوابة القوالب D228 داخل بناء المهمة، والـcommit
 * المطابق)، ولا يُرندر شيء على الماك. الاستلام كما هو (`worker-import`)، والمشهد يصل مسودة للمراجعة لا اعتمادًا.
 *
 * كان الزر يستدعي الرندر المحلي، فيرفضه حارس D232 (لا إذن رندر على الماك) خطأً غير متوقع (500) بلا سبب مفهوم للمالك.
 *
 * - على غير الماك (جهاز الرندر نفسه، أو بيئة الاختبار على لينكس) يبقى الرندر المحلي كما كان.
 * - على الماك: إذن رندر صريح من المالك لهذه المرة (`npx bal mac-render-permit`، D232 للطوارئ) يُبقي الرندر المحلي ويستهلك
 *   الإذن كما كان؛ وبلا إذن (الحال الدائم) يُرسل المشهد إلى جهاز الرندر.
 * - `BAL_SCENE_RENDER_TARGET=worker` يفرض الإرسال (للاختبارات)؛ ولا قيمة تفرض الرندر على الماك.
 */
import { isMacHost, readMacRenderPermit } from "../render/macRenderPermit";
import { submitStudioScenes } from "../render/worker/studioJobs";
import { shareReach, shareReachMessage } from "../render/worker/shareReach";

/** المجلد المشترك على الماك، كما يقرؤه الاستوديو للنسخة اليومية من السجل (BAL_SHARE، وإلا /Volumes/bal-share). */
export const studioSharePath = () => process.env.BAL_SHARE || "/Volumes/bal-share";

export type SceneRenderTarget = "worker" | "local";

export const sceneRenderTarget = async (platform: NodeJS.Platform = process.platform): Promise<SceneRenderTarget> => {
  if (process.env.BAL_SCENE_RENDER_TARGET === "worker") return "worker";
  if (!isMacHost(platform)) return "local";
  return (await readMacRenderPermit()) ? "local" : "worker";
};

export const shareNotMountedMessage = (share: string) =>
  `لم يُرسل المشهد: المجلد المشترك لجهاز الرندر (${share}) غير موصول على هذا الماك. صِله من Finder، وتأكد أن جهاز الويندوز يعمل، ثم اضغط «أنتج هذا المشهد» من جديد.`;

export type SceneSentToWorker = {
  ok: true; queued: true; sceneId: string; job: string; fresh: boolean; commit: string; share: string; message: string;
};

/** يرسل مشهدًا واحدًا إلى طابور جهاز الرندر؛ أي رفض (مجلد غير موصول، ملفات غير محفوظة، بوابة) يُرمى برسالته العربية كما هي. */
export const sendSceneToWorker = async (ep: string, sceneId: string, o: { share?: string } = {}): Promise<SceneSentToWorker> => {
  const share = o.share ?? studioSharePath();
  // D284: لا وصول مباشر إلى المجلد قبل فحصه في عملية منفصلة بمهلة (المعلّق كان يوقف الاستوديو كله)
  const reach = await shareReach(share);
  if (reach.state === "not-mounted") throw new Error(shareNotMountedMessage(share));
  if (reach.state === "hung") throw new Error(`لم يُرسل المشهد: ${shareReachMessage(reach)} اضغط «أنتج هذا المشهد» من جديد بعد أن يعود.`);
  const r = await submitStudioScenes(ep, share, { scenes: [sceneId] });
  const fresh = r.sent.length > 0;
  const job = r.sent[0] ?? r.existing[0] ?? "";
  const message = fresh
    ? "أُرسل المشهد إلى جهاز الرندر (الويندوز)، ولا يُرندر شيء على الماك. يصل هنا مسودة للمراجعة بعد أن ينتهي ويُستلم؛ تابع الطابور في «حالة جهاز الرندر»."
    : "المشهد مرسل من قبل إلى جهاز الرندر بالمدخلات نفسها، وهو في الطابور أو انتهى؛ يصل هنا مسودة للمراجعة بعد استلامه.";
  return { ok: true, queued: true, sceneId, job, fresh, commit: r.commit.slice(0, 8), share, message };
};
