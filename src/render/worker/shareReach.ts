/**
 * D284 (بلاغ ١ ديسمبر: المجلد المشترك علِق فعلِق الاستوديو كله ولم تفتح صفحته): هل المجلد المشترك لجهاز الرندر يرد؟
 *
 * أي قراءة على مجلد smbfs معلّق (`existsSync`/`stat`/`readdir`) تقف في النواة بلا حد: المتزامنة توقف خادم الاستوديو كله،
 * وغير المتزامنة تحجز خيوط libuv الأربعة فيقف كل ما بعدها. لذلك لا يلمس الخادم المجلد قبل أن يسأل هذه الوحدة:
 * الفحص في عملية منفصلة (`node -e` يقرأ المجلد) بمهلة ١٠ ث، والنتيجة محفوظة (cache)؛ وتجاوز المهلة = «معلّق» = غير متصل.
 * العملية العالقة تُترك (unref) ولا يُنتظر خروجها، ولا تُشغَّل غيرها ما دامت عالقة (فلا تتراكم عمليات عالقة).
 *
 * لا بوابة هنا ولا اعتماد: قراءة حالة فقط، يستعملها الاستوديو قبل أي وصول إلى المجلد، وسطر «الويندوز مش متصل».
 */
import { spawn, type ChildProcess } from "node:child_process";

export type ShareReach = "connected" | "not-mounted" | "hung";
export type ShareReachRead = { share: string; state: ShareReach; at: string; ms: number };

/** مهلة الفحص: إن لم يرد المجلد خلالها فهو غير متصل (قرار المالك: ١٠ ثوانٍ) */
export const SHARE_PROBE_TIMEOUT_MS = 10_000;
/** عمر النتيجة المحفوظة قبل فحص جديد */
export const SHARE_REACH_MAX_AGE_MS = 30_000;

/** السطر الظاهر للمالك حين لا يرد المجلد */
export const WINDOWS_NOT_CONNECTED = "الويندوز مش متصل";

export const shareReachMessage = (r: Pick<ShareReachRead, "share" | "state">): string =>
  r.state === "connected" ? "الويندوز متصل: المجلد المشترك يرد."
    : r.state === "hung"
      ? `${WINDOWS_NOT_CONNECTED}: المجلد المشترك (${r.share}) موصول لكنه لا يرد خلال ${SHARE_PROBE_TIMEOUT_MS / 1000} ثوانٍ. يُعاد توصيله آليًا كل دقيقة، والاستوديو يعمل بدونه.`
      : `${WINDOWS_NOT_CONNECTED}: المجلد المشترك (${r.share}) غير موصول على هذا الماك. يُعاد التوصيل آليًا كل دقيقة، أو صِله من Finder.`;

// يقرأ المجلد (readdir) في عملية منفصلة: «ok» أو «missing»؛ والتعليق يظهر في الأب بتجاوز المهلة
const PROBE_SCRIPT = "try{require('fs').readdirSync(process.argv[1]);process.stdout.write('ok')}catch(e){process.stdout.write('missing')}";

type Probe = { (share: string, timeoutMs: number): Promise<ShareReach> };

const stuck = new Map<string, ChildProcess>();

/** فحص واحد في عملية منفصلة بمهلة؛ لا ينتظر عملية عالقة ولا يشغّل ثانية بجوارها */
export const probeShare: Probe = (share, timeoutMs) => new Promise((resolve) => {
  const prev = stuck.get(share);
  if (prev && prev.exitCode === null && prev.signalCode === null) { resolve("hung"); return; }
  stuck.delete(share);
  let out = "";
  let settled = false;
  const child = spawn(process.execPath, ["-e", PROBE_SCRIPT, share], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    try { child.kill("SIGKILL"); } catch { /* عالقة في النواة */ }
    child.stdout?.destroy();
    child.unref();
    stuck.set(share, child);
    child.once("exit", () => { if (stuck.get(share) === child) stuck.delete(share); });
    resolve("hung");
  }, timeoutMs);
  child.stdout?.on("data", (d: Buffer) => { out += d.toString("utf8"); });
  const done = (v: ShareReach) => { if (settled) return; settled = true; clearTimeout(timer); resolve(v); };
  child.on("error", () => done("not-mounted"));
  child.on("close", () => done(out.trim() === "ok" ? "connected" : "not-mounted"));
});

const cache = new Map<string, ShareReachRead>();
const inflight = new Map<string, Promise<ShareReachRead>>();

/** آخر نتيجة محفوظة (بلا فحص ولا انتظار)، أو null */
export const shareReachCached = (share: string): ShareReachRead | null => cache.get(share) ?? null;

/**
 * حالة المجلد: المحفوظة إن كانت أحدث من `maxAgeMs`، وإلا فحص جديد (واحد في كل وقت لكل مجلد). أقصى انتظار = المهلة.
 */
export const shareReach = (share: string, o: { maxAgeMs?: number; timeoutMs?: number; probe?: Probe; now?: () => number } = {}): Promise<ShareReachRead> => {
  const now = o.now ?? Date.now;
  const c = cache.get(share);
  if (c && now() - Date.parse(c.at) < (o.maxAgeMs ?? SHARE_REACH_MAX_AGE_MS)) return Promise.resolve(c);
  const running = inflight.get(share);
  if (running) return running;
  const started = now();
  const p = (o.probe ?? probeShare)(share, o.timeoutMs ?? SHARE_PROBE_TIMEOUT_MS)
    .then((state) => {
      const read: ShareReachRead = { share, state, at: new Date(now()).toISOString(), ms: now() - started };
      cache.set(share, read);
      return read;
    })
    .finally(() => inflight.delete(share));
  inflight.set(share, p);
  return p;
};

/** «متصل» فقط إن ردّ المجلد في المهلة */
export const shareConnected = async (share: string, o?: Parameters<typeof shareReach>[1]) => (await shareReach(share, o)).state === "connected";

/** للاختبارات */
export const resetShareReach = () => { cache.clear(); inflight.clear(); stuck.clear(); };

/**
 * مراقبة في الخلفية لخادم الاستوديو: فحص فوري ثم كل `everyMs`، والمؤقت لا يُبقي العملية حية.
 * يُسجَّل في الطرفية تغيّر الحالة وحده.
 */
export const startShareMonitor = (share: string, o: { everyMs?: number; log?: (m: string) => void } = {}) => {
  const log = o.log ?? ((m: string) => console.log(`[studio] ${m}`));
  let last: ShareReach | null = null;
  const tick = () => shareReach(share, { maxAgeMs: 0 }).then((r) => {
    if (r.state !== last) log(shareReachMessage(r));
    last = r.state;
  }).catch(() => {});
  void tick();
  const timer = setInterval(tick, o.everyMs ?? SHARE_REACH_MAX_AGE_MS);
  timer.unref?.();
  return () => clearInterval(timer);
};
