/**
 * D262: حلقة الخادم الخفيفة لمشاهد «أنتج هذا المشهد» على جهاز الرندر. تراقب الحلقات التي فيها شيء في الطريق فقط
 * (نية تنتظر الحفظ، أو مهمة في الطابور أو تُرندر أو انتهت ولم تُستلم)، وفي كل دورة تستدعي `tick` لكل منها:
 * يُرسل ما حُفظ من النوايا، ويُستلم ما انتهى من قطع المشاهد. ما لم يبق فيه شيء يخرج من المراقبة.
 *
 * المؤقت يُنشأ مرة عند تشغيل الاستوديو (خارج أي طلب، فلا يرث سياق طلب)، ودورة واحدة في كل وقت، ولا تعمل دورة
 * وقائمة المراقبة فارغة. لا رندر هنا ولا بوابة: كل إرسال واستلام يمر بمساره الكامل (sceneWorkerProgress.ts وstudioJobs.ts).
 */
export type SceneWorkerTick = (channel: string, episode: string) => Promise<boolean>;

export const SCENE_WORKER_TICK_MS = 5_000;

export const createSceneWorkerLoop = (tick: SceneWorkerTick, opts: { everyMs?: number; log?: (m: string) => void } = {}) => {
  const watched = new Map<string, { channel: string; episode: string }>();
  const log = opts.log ?? ((m: string) => console.warn(`[studio] scene worker: ${m}`));
  let running = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const round = async () => {
    if (running || !watched.size) return;
    running = true;
    try {
      for (const [key, w] of [...watched]) {
        let keep = true;
        try { keep = await tick(w.channel, w.episode); }
        catch (e) { log(`${key}: ${(e as Error).message}`); }
        if (!keep) watched.delete(key);
      }
    } finally { running = false; }
  };

  return {
    /** يضيف حلقة للمراقبة (بعد ضغطة الإنتاج، أو حين تقرأ الواجهة شيئًا في الطريق) */
    watch(channel: string, episode: string) { watched.set(`${channel}/${episode}`, { channel, episode }); },
    watching: () => [...watched.keys()],
    /** دورة جارية (إرسال أو استلام): لا إعادة تشغيل للخادم أثناءها */
    busy: () => running,
    round,
    start() {
      if (timer) return;
      timer = setInterval(() => void round(), opts.everyMs ?? SCENE_WORKER_TICK_MS);
      timer.unref?.();
    },
    stop() { if (timer) clearInterval(timer); timer = null; },
  };
};
