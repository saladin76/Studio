/**
 * D262 (بلاغ المالك ٣٠ نوفمبر: «أعدّل النطق وأضغط أنتج هذا المشهد فلا يُنتج شيء ولا أعرف نسبة الإنتاج»):
 * ضغطة «أنتج هذا المشهد» على الماك (D257) لا تمر بلا أثر أبدًا، ولكل مشهد مرسل حالة حية في «٢ المشاهد».
 *
 * (١) نية الإنتاج تُحفظ على الخادم: جهاز الرندر يرندر الـcommit المدفوع حرفيًا، فبعد تعديل نطق لم يحفظه الحفظ الآلي بعد
 *     في main (`assertCommitMatchesWorkingTree` ← خطأ برمز NOT_SAVED_YET) لا يُرفض الطلب ولا يضيع: تُكتب نية المشهد في
 *     `out/worker-studio/produce-intents.json` (محلي، لا يُرفع) ويقال للمالك «ينتظر حفظ تعديلاتك…»، ثم يُرسل المشهد وحده
 *     بعد الحفظ (`retryProduceIntents` من حلقة الخادم) بالبوابات نفسها كاملة (`sendSceneToWorker` ← `submitStudioScenes`:
 *     المحرر D234، وإذن السجل للمشهد الآن، والقوالب D228، والـcommit المطابق المدفوع) مع فحص الخادم قبلها (D213 والمشهد
 *     الحالي). أي رفض آخر يُحفظ سببه العربي ويظهر تحت المشهد حتى ضغطة جديدة. لا رندر على الماك أبدًا (D232).
 * (٢) حالة كل مشهد مرسل تُقرأ من الطابور نفسه: ينتظر الحفظ ← في طابور الويندوز (رقمه بترتيب العامل نفسه `pendingJobs`)
 *     ← يُرندر N٪ (`running/<id>.progress.json`) ← انتهى ويُستلم على الماك (`importStudioJobs` للمشاهد وحدها بكل فحوصه)
 *     ← مسودة جاهزة للمراجعة، أو فشل بسببه (`failed/<id>/error.json` أو رفض الاستلام). قراءة فقط؛ لا تمنح ولا تمنع شيئًا.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { studioDir, readStudioIndex, type StudioJobRecord } from "../render/worker/studioJobs";
import { isNotSavedYetError } from "../render/worker/macSide";
import { HEARTBEAT_STALE_MS, heartbeatFile, pendingJobs, queuePaths, readProgress, writeJsonAtomic, type Heartbeat } from "../render/worker/protocol";
import { arNum } from "../i18n/sceneNames";
import { shareReachMessage, type ShareReach } from "../render/worker/shareReach";

/* ── نية الإنتاج ── */

export type ProduceIntent = {
  requestedAt: string;
  lastTriedAt?: string;
  /** رفض غير «لم يُحفظ بعد»: يبقى ظاهرًا تحت المشهد حتى يضغط المالك من جديد، ولا يُعاد آليًا */
  failed?: { at: string; reason: string };
};
export type ProduceIntentFile = { version: 1; scenes: Record<string, ProduceIntent> };

export const produceIntentFile = (scriptPath: string) => path.join(studioDir(scriptPath), "produce-intents.json");

export const readProduceIntents = async (scriptPath: string): Promise<Record<string, ProduceIntent>> => {
  try {
    const raw = JSON.parse(await readFile(produceIntentFile(scriptPath), "utf8")) as ProduceIntentFile;
    return raw?.version === 1 && raw.scenes && typeof raw.scenes === "object" ? raw.scenes : {};
  } catch { return {}; }
};
const writeIntents = async (scriptPath: string, scenes: Record<string, ProduceIntent>) => {
  await mkdir(studioDir(scriptPath), { recursive: true });
  await writeJsonAtomic(produceIntentFile(scriptPath), { version: 1, scenes } satisfies ProduceIntentFile);
};
const setIntent = async (scriptPath: string, sceneId: string, v: ProduceIntent | null) => {
  const scenes = await readProduceIntents(scriptPath);
  if (v) scenes[sceneId] = v;
  else if (scenes[sceneId]) delete scenes[sceneId];
  else return;
  await writeIntents(scriptPath, scenes);
};

/** حالة الحفظ الآلي كما يقرؤها الاستوديو (app/server/contentSync.ts)، بلا اعتماد على وحدة الخادم */
export type SyncView = { state: string; message: string } | null | undefined;

/** «ينتظر حفظ تعديلاتك…»: لماذا لم يُرسل المشهد بعد، ومتى يُرسل، بلغة المالك */
export const waitingForSaveMessage = (sync: SyncView): string => {
  const tail = "ثم يُرسل المشهد وحده إلى جهاز الرندر، فلا تضغط مرة أخرى.";
  const first = (sync?.message ?? "").split("\n").find((l) => l.trim())?.trim() ?? "";
  switch (sync?.state) {
    case "saving": return `ينتظر حفظ تعديلاتك في المستودع (يحفظ الآن…)، ${tail}`;
    case "pending": return `ينتظر حفظ تعديلاتك في المستودع: لم يُحفظ بعد${first ? ` (${first})` : ""}؛ يُعاد الحفظ تلقائيًا، ${tail}`;
    case "conflict": return `ينتظر حفظ تعديلاتك في المستودع، والحفظ يحتاج قرارك أولًا (${first || "تعارض"}): افتح «الحفظ» في أعلى الصفحة، ${tail}`;
    case "error": case "behind": return `ينتظر حفظ تعديلاتك في المستودع، والحفظ متعثر الآن: ${first}؛ يُعاد تلقائيًا، ${tail}`;
    case "off": return `ينتظر حفظ تعديلاتك في المستودع، لكن الحفظ الآلي مطفأ في هذه النسخة (${first}). لن يُرسل المشهد حتى تُحفظ التعديلات.`;
    default: return `ينتظر حفظ تعديلاتك في المستودع (يبدأ الحفظ بعد قرابة دقيقة ونصف من آخر تعديل، ثم يفحصه قبل الدفع)، ${tail}`;
  }
};

export type SentResult = { ok: true; queued: true; sceneId: string; job: string; fresh: boolean; commit: string; share?: string; message: string };
export type WaitingResult = { ok: true; queued: false; waiting: "save"; sceneId: string; message: string };
export type ProduceDeps = {
  send: (ep: string, sceneId: string) => Promise<SentResult>;
  /** فحوص الخادم قبل كل إرسال مؤجل (D213، والمشهد غير معتمد ولا ينتظر تعديلًا) */
  precheck?: (sceneId: string) => Promise<void>;
  sync?: () => SyncView;
  now?: () => Date;
};

/**
 * «أنتج هذا المشهد» على الماك: يُرسل الآن، أو تُحفظ النية إن كانت التعديلات لم تُحفظ في main بعد (ولا تُعد رفضًا).
 * أي رفض آخر يُرمى برسالته كما هو (409 في المسار)، فلا يبقى طلب بلا أثر.
 */
export const produceSceneNowOrWhenSaved = async (ep: string, scriptPath: string, sceneId: string, deps: ProduceDeps): Promise<SentResult | WaitingResult> => {
  const now = (deps.now ?? (() => new Date()))().toISOString();
  try {
    const r = await deps.send(ep, sceneId);
    await setIntent(scriptPath, sceneId, null);
    return r;
  } catch (e) {
    if (!isNotSavedYetError(e)) { await setIntent(scriptPath, sceneId, null); throw e; }
    await setIntent(scriptPath, sceneId, { requestedAt: now, lastTriedAt: now });
    return { ok: true, queued: false, waiting: "save", sceneId, message: waitingForSaveMessage(deps.sync?.()) };
  }
};

/** يُرسل كل مشهد نوى المالك إنتاجه وانتظر الحفظ؛ يُستدعى من حلقة الخادم. */
export const retryProduceIntents = async (ep: string, scriptPath: string, deps: ProduceDeps) => {
  const intents = await readProduceIntents(scriptPath);
  const out = { sent: [] as string[], waiting: [] as string[], failed: [] as { id: string; reason: string }[] };
  const now = (deps.now ?? (() => new Date()))().toISOString();
  for (const [id, it] of Object.entries(intents)) {
    if (it.failed) continue;
    try {
      await deps.precheck?.(id);
      await deps.send(ep, id);
      await setIntent(scriptPath, id, null);
      out.sent.push(id);
    } catch (e) {
      if (isNotSavedYetError(e)) { await setIntent(scriptPath, id, { ...it, lastTriedAt: now }); out.waiting.push(id); continue; }
      const reason = (e as Error).message || String(e);
      await setIntent(scriptPath, id, { ...it, lastTriedAt: now, failed: { at: now, reason } });
      out.failed.push({ id, reason });
    }
  }
  return out;
};

/* ── الحالة الحية لكل مشهد ── */

export type SceneWorkerStage = "saving" | "queued" | "rendering" | "importing" | "ready" | "failed";
export type SceneWorkerState = {
  stage: SceneWorkerStage;
  message: string;
  job?: string;
  /** في الطابور: رقمه بين المنتظرين بترتيب العامل نفسه، وعددهم */
  position?: number;
  waiting?: number;
  /** يُرندر: النسبة من تقدم العامل */
  percent?: number;
  at?: string;
};
export type SceneWorkerRead = {
  scenes: Record<string, SceneWorkerState>;
  worker: { mounted: boolean; online: boolean; busy: boolean; job?: string; at?: string };
  /** شيء في الطريق: الواجهة تستطلع كل بضع ثوانٍ ما دام صحيحًا، وتتوقف بعده */
  inFlight: boolean;
  /** مهمة مشهد انتهت على جهاز الرندر ولم تُستلم: حلقة الخادم تستلمها */
  needsImport: boolean;
};

const IN_FLIGHT: SceneWorkerStage[] = ["saving", "queued", "rendering", "importing"];
/** «وصل» يبقى ظاهرًا ساعة بعد الاستلام، ثم يكفي أن المسودة جاهزة في البطاقة نفسها */
export const READY_SHOWN_MS = 60 * 60 * 1000;
/** مهمة أُرسلت ولم تعد في أي مجلد من الطابور: يقال إنها فُقدت يومًا، ثم تُنسى */
export const LOST_SHOWN_MS = 24 * 60 * 60 * 1000;

export const readHeartbeat = async (share: string): Promise<Heartbeat | null> => {
  try { return JSON.parse(await readFile(heartbeatFile(share), "utf8")) as Heartbeat; } catch { return null; }
};

const failedReason = async (share: string, id: string) => {
  try { return (JSON.parse(await readFile(path.join(queuePaths(share).failed, id, "error.json"), "utf8")) as { error?: string }).error ?? ""; }
  catch { return ""; }
};

export const sceneWorkerStatus = async (scriptPath: string, o: {
  share: string; sync?: SyncView; now?: Date; importing?: boolean;
  /** D284: حالة المجلد من الفحص المحدود بزمن (shareReach)؛ غير «connected» = لا وصول إلى المجلد أبدًا في هذه القراءة */
  reach?: ShareReach;
}): Promise<SceneWorkerRead> => {
  const now = o.now ?? new Date();
  const share = o.share;
  const mounted = o.reach ? o.reach === "connected" : existsSync(share);
  const hb = mounted ? await readHeartbeat(share) : null;
  const online = Boolean(hb && now.getTime() - Date.parse(hb.at) < HEARTBEAT_STALE_MS);
  const worker = { mounted, online, busy: online && hb?.state === "busy", ...(hb?.job && online ? { job: hb.job } : {}), ...(hb ? { at: hb.at } : {}) };
  const offline = o.reach === "hung"
    ? shareReachMessage({ share, state: "hung" })
    : !mounted
    ? `المجلد المشترك لجهاز الرندر (${share}) غير موصول على هذا الماك الآن؛ صِله من Finder.`
    : !online ? "جهاز الرندر غير متصل الآن؛ يبدأ حين يعود." : "";
  const scenes: Record<string, SceneWorkerState> = {};
  let needsImport = false;

  // آخر مهمة لكل مشهد (المرسلة لاحقًا تحل محل الأقدم، كما في الاستلام)
  const idx = await readStudioIndex(scriptPath);
  const latest = new Map<string, StudioJobRecord>();
  for (const r of Object.values(idx.jobs)) {
    if (r.kind !== "scene" || !r.sceneId) continue;
    const prev = latest.get(r.sceneId);
    if (!prev || r.submittedAt > prev.submittedAt) latest.set(r.sceneId, r);
  }
  // the worker's own order, read only when one of ours waits in jobs/ (each job file carries its whole plan)
  let queue: Awaited<ReturnType<typeof pendingJobs>> | null = null;
  const ordered = async () => (queue ??= await pendingJobs(share).catch(() => []));
  const q = queuePaths(share);
  for (const [sceneId, rec] of latest) {
    const base = { job: rec.id, at: rec.submittedAt };
    if (rec.imported) {
      if (now.getTime() - Date.parse(rec.imported.at) < READY_SHOWN_MS)
        scenes[sceneId] = { ...base, stage: "ready", at: rec.imported.at,
          message: `وصل من جهاز الرندر: مسودة جاهزة لمراجعتك${rec.imported.motion !== undefined ? ` (الحركة ${arNum(rec.imported.motion)}٪)` : ""}.` };
      continue;
    }
    if (rec.refused) {
      scenes[sceneId] = { ...base, stage: "failed", at: rec.refused.at, message: `لم تدخل القطعة الاستوديو: ${rec.refused.reasons.join("؛ ")}` };
      continue;
    }
    if (!mounted) { scenes[sceneId] = { ...base, stage: "queued", message: `أُرسل إلى جهاز الرندر. ${offline}` }; continue; }
    if (existsSync(path.join(q.done, rec.id))) {
      needsImport = true;
      scenes[sceneId] = { ...base, stage: "importing", percent: 100, message: o.importing
        ? "انتهى على جهاز الرندر، ويُستلم ويُفحص على الماك الآن (البصمة والحركة)…"
        : "انتهى على جهاز الرندر، ويُستلم على الماك بعد لحظات…" };
      continue;
    }
    if (existsSync(path.join(q.failed, rec.id))) {
      const why = await failedReason(share, rec.id);
      scenes[sceneId] = { ...base, stage: "failed", message: `فشل الرندر على جهاز الرندر${why ? `: ${why}` : "."} اضغط «أنتج هذا المشهد» لإعادة المحاولة.` };
      continue;
    }
    if (existsSync(path.join(q.running, `${rec.id}.json`))) {
      const p = await readProgress(share, rec.id);
      const percent = p ? Math.max(0, Math.min(100, Math.round(p.percent))) : 0;
      // مرحلة العامل بالعربية كما يكتبها («تجميع المشروع»، «رندر»…)
      const stage = p?.stage ?? "";
      scenes[sceneId] = { ...base, stage: "rendering", percent,
        message: `يُرندر على جهاز الرندر: ${arNum(percent)}٪${stage ? ` (${stage})` : ""}.${online ? "" : ` ${offline}`}` };
      continue;
    }
    if (existsSync(path.join(q.jobs, `${rec.id}.json`))) {
      const all = await ordered();
      const pos = all.findIndex((j) => j.id === rec.id);
      const position = pos >= 0 ? pos + 1 : undefined;
      const ahead = (position ? position - 1 : 0) + (worker.busy ? 1 : 0);
      scenes[sceneId] = { ...base, stage: "queued", ...(position ? { position, waiting: all.length } : {}),
        message: `في طابور جهاز الرندر${position ? `: رقم ${arNum(position)} من ${arNum(all.length)}` : ""}${ahead ? `، وقبله ${arNum(ahead)} ${ahead === 1 ? "مهمة" : "مهام"}` : "، ويبدأ الآن"}.${offline ? ` ${offline}` : ""}` };
      continue;
    }
    if (now.getTime() - Date.parse(rec.submittedAt) < LOST_SHOWN_MS)
      scenes[sceneId] = { ...base, stage: "failed", message: "لم تعد مهمة هذا المشهد في طابور جهاز الرندر (حُذفت أو نُظّف الطابور). اضغط «أنتج هذا المشهد» لإرساله من جديد." };
  }

  // النية فوق ما سبق: الضغطة الأحدث هي ما يراه المالك
  const intents = await readProduceIntents(scriptPath);
  for (const [sceneId, it] of Object.entries(intents)) {
    const sent = latest.get(sceneId);
    if (sent && sent.submittedAt > it.requestedAt) continue;
    if (it.failed && now.getTime() - Date.parse(it.failed.at) >= LOST_SHOWN_MS) continue;
    scenes[sceneId] = it.failed
      ? { stage: "failed", at: it.failed.at, message: `لم يُرسل المشهد إلى جهاز الرندر: ${it.failed.reason}` }
      : { stage: "saving", at: it.requestedAt, message: waitingForSaveMessage(o.sync) };
  }
  const inFlight = Object.values(scenes).some((s) => IN_FLIGHT.includes(s.stage));
  return { scenes, worker, inFlight, needsImport };
};
