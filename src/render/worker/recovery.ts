/**
 * استرداد نتيجة انقطع حفظها (PR #463، مراجعتان مستقلتان). completeJob/completeStillsJob تبني النتيجة في مجلد المحاولة
 * done/.<id>.<محاولة>.partial، وآخر خطوة قبل نقله إلى done/<id>/ نقلُ job.json إليه؛ فإن انقطع العامل بينهما (إعادة تشغيل،
 * كهرباء، سقوط SMB) لا تبقى المهمة في running/ ولا done/ ولا failed/. هنا، تحت قفل العامل:
 *
 * هوية المحاولة وترتيبها: المحاولة هي job.json في مجلدها بوقت أخذها (claimedAt). أي محاولة أحدث بالمعرّف نفسه
 * (منتظرة في jobs/، أو جارية في running/، أو منتهية في done/<id>، أو فاشلة في failed/<id> أو سجلها بوقت أخذ أحدث)
 * تجعل هذه المحاولة «متجاوَزة»: تُنقل بايتاتها إلى done/.<…>.superseded كما هي ولا تُكمَل أبدًا، فلا تحل بايتات
 * محاولة قديمة محل نتيجة محاولة أحدث. وما دامت محاولة قديمة لهذا الجهاز لم تُحسم لا تُؤخذ مهمة أحدث بمعرّفها (loop.ts).
 *
 * الإكمال: لا يُلمس إلا ما أخذه هذا الجهاز، وبقواعد الاستلام على الماك نفسها: المعرّف والـcommit، والفيديو ببصمته وحجمه،
 * ونسخة المراجعة 1080p إن طلبتها المهمة أو ذكرتها النتيجة، وسجل الوصلات للتجميع/قبل النهائية بقارئ الماك (parseSeams)،
 * والصور بمدقق الماك (verifyStillsResult). والماك يتحقق منها عند الاستلام كالعادة.
 *
 * التلف الثابت (ملف غائب من قائمة مجلد مقروءة، بصمة أو حجم لا يطابق، JSON تالف) يُكتب فاشلًا مرة واحدة لكل محاولة
 * (السجل يحمل اسم مجلدها ووقت أخذها) بنسخة من مهمته، والفشل السابق يُنقل جانبًا، والبايتات في done/.<…>.rejected.
 * أي خطأ نظام ملفات (SMB عابر) في أي خطوة يؤجّل بلا تغيير.
 */
import path from "node:path";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat } from "node:fs/promises";
import {
  archiveFailed, isV2, PARTIAL_DIR, progressFile, queuePaths, sha256File, validateAnyJob, workerName, writeJsonAtomic,
} from "./protocol";
import { isStillsJob, StillsResultError, validateStillsJob, verifyStillsResult } from "./stillsProtocol";
import { parseSeams } from "./seams";

export const INTERRUPTED_SAVE_ERROR = "انقطع العامل أثناء حفظ النتيجة في المجلد المشترك ولم تكتمل ملفاتها";

/** تلف ثابت في النتيجة نفسها (لا خطأ قراءة): سببه للسجل */
class Corrupt extends Error {}
const bad = (m: string): never => { throw new Corrupt(m); };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFsError = (e: unknown) => typeof (e as NodeJS.ErrnoException)?.code === "string";
const parseJson = async (file: string, what: string): Promise<unknown> => {
  const text = await readFile(file, "utf8");
  try { return JSON.parse(text); } catch { return bad(`${what} تالف.`); }
};
/** JSON اختياري: غائب ← undefined، تالف ← null، وخطأ نظام الملفات غير الغياب يُرمى (يؤجّل) */
const readOptionalJson = async (file: string): Promise<unknown> => {
  let text: string;
  try { text = await readFile(file, "utf8"); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw e;
  }
  try { return JSON.parse(text); } catch { return null; }
};
/** وجود مسار: لا يُعدّ «غائبًا» إلا بـENOENT/ENOTDIR؛ أي خطأ آخر (SMB عابر، صلاحية) يُرمى فيؤجّل (لا existsSync: يعيد false عند أي خطأ) */
export const present = async (p: string): Promise<boolean> => {
  try { await stat(p); return true; } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return false;
    throw e;
  }
};
const claimedAtOf = (raw: unknown) => (isObj(raw) && typeof raw.claimedAt === "string" ? raw.claimedAt : "");

/** يرمي Corrupt بسبب التلف، أو خطأ نظام الملفات كما هو (عابر: يُؤجَّل). */
const verifyResult = async (dir: string, id: string, raw: unknown) => {
  const listing = new Set(await readdir(dir));
  if (!listing.has("result.json")) bad("result.json مفقود.");
  const result = await parseJson(path.join(dir, "result.json"), "result.json");
  if (!isObj(result)) return bad("result.json ليس كائنًا.");
  const present = (name: string, what: string) => { if (!listing.has(name)) bad(`${what} مفقود: ${name}`); };

  if (isStillsJob(raw)) {
    let job: ReturnType<typeof validateStillsJob>;
    try { job = validateStillsJob(raw); } catch (e) { return bad(`ملف المهمة غير صالح: ${(e as Error).message}`); }
    if (job.id !== id) bad("ملف المهمة لمعرّف آخر.");
    try { await verifyStillsResult(dir, job, result); } catch (e) {
      if (e instanceof StillsResultError) bad(e.message);
      throw e;
    }
    return;
  }

  let job: ReturnType<typeof validateAnyJob>;
  try { job = validateAnyJob(raw); } catch (e) { return bad(`ملف المهمة غير صالح: ${(e as Error).message}`); }
  if (job.id !== id) bad("ملف المهمة لمعرّف آخر.");
  if (result.id !== id || result.commit !== job.commit) bad("النتيجة لا تطابق المهمة (المعرّف أو الـcommit).");
  const file = async (name: string, sha256: unknown, bytes: unknown, what: string) => {
    present(name, what);
    const f = path.join(dir, name);
    if (typeof bytes !== "number" || (await stat(f)).size !== bytes) bad(`حجم ${what} لا يطابق result.json.`);
    if (typeof sha256 !== "string" || (await sha256File(f)) !== sha256) bad(`بصمة ${what} لا تطابق result.json.`);
  };
  await file(`${id}.mp4`, result.sha256, result.bytes, "الفيديو");
  // نسخة المراجعة 1080p: مطلوبة إن طلبتها المهمة، وتُفحص إن ذكرتها النتيجة؛ والفيديو المستقل بلا مرفقات يكفيه نفسه
  const reviewRequired = isV2(job) && job.render?.review1080 === true;
  if (reviewRequired || result.review !== undefined) {
    const r = result.review;
    if (!isObj(r)) return bad("نسخة المراجعة 1080p مفقودة من result.json.");
    if (r.file !== `${id}.review1080.mp4`) bad(`اسم نسخة المراجعة غير متوقَّع: ${String(r.file)}`);
    await file(String(r.file), r.sha256, r.bytes, "نسخة المراجعة 1080p");
  }
  // سجل الوصلات: يكتبه العامل لكل تجميع/قبل النهائية، ويُقرأ بقارئ الماك نفسه
  if (isV2(job) && job.join) {
    const name = `${id}.seams.json`;
    present(name, "سجل الوصلات");
    if (!parseSeams(await parseJson(path.join(dir, name), "سجل الوصلات"))) bad("سجل الوصلات تالف.");
  }
};

/** أحدث محاولة معروفة بالمعرّف نفسه بعد هذه؟ (يرمي أخطاء نظام الملفات: يؤجّل) */
const newerAttempt = async (share: string, id: string, claimedAt: string): Promise<string | null> => {
  const q = queuePaths(share);
  // كل فحص وجود يميّز الغياب (ENOENT) من خطأ القراءة: خطأ SMB عابر لا يُخفي محاولة أحدث فيُرقّي بايتات أقدم
  if (await present(path.join(q.done, id))) return "النتيجة المنتهية done/ لمحاولة أخرى";
  if (await present(path.join(q.jobs, `${id}.json`))) return "محاولة أحدث منتظرة في jobs/";
  // running/ لا يبقى فيه لهذا الجهاز شيء بعد استرداد البدء: ما فيه أُخذ بعد هذه المحاولة
  if (await present(path.join(q.running, `${id}.json`))) return "محاولة أحدث جارية في running/";
  const records = [id, ...(await present(q.failed) ? (await readdir(q.failed)).filter((n) => n.startsWith(`${id}.retry-`)) : [])];
  for (const r of records) {
    const job = await readOptionalJson(path.join(q.failed, r, "job.json"));
    const at = claimedAtOf(job);
    if (at && claimedAt && at > claimedAt) return `محاولة أحدث فشلت (${r})`;
  }
  return null;
};

type Outcome = "completed" | "failed" | "superseded" | "deferred" | "skipped";
export type RecoveryReport = { completed: string[]; failed: string[]; superseded: string[]; deferred: { id: string; why: string }[] };

const recoverOne = async (share: string, name: string, id: string, host: string, only?: { id: string; claimedAt?: string }): Promise<{ outcome: Outcome; why?: string }> => {
  const q = queuePaths(share);
  const dir = path.join(q.done, name);
  const jobJson = path.join(dir, "job.json");
  const raw = await readOptionalJson(jobJson);
  if (raw === undefined) return { outcome: "skipped" };
  if (!isObj(raw) || raw.claimedBy !== host) return { outcome: "skipped" }; // ليست لهذا الجهاز، أو لا يُعرف صاحبها
  const claimedAt = claimedAtOf(raw);
  if (only && (only.id !== id || (only.claimedAt !== undefined && claimedAt !== only.claimedAt))) return { outcome: "skipped" };

  const newer = await newerAttempt(share, id, claimedAt);
  if (newer) {
    await rename(dir, path.join(q.done, name.replace(/\.partial$/, ".superseded")));
    return { outcome: "superseded", why: newer };
  }
  try {
    await verifyResult(dir, id, raw);
  } catch (e) {
    if (!(e instanceof Corrupt)) throw e;
    const failed = path.join(q.failed, id);
    // الفشل نفسه لهذه المحاولة مسجَّل من قبل (انقطاع بين التسجيل ونقل البايتات جانبًا): لا يُكرَّر
    const rec = await readOptionalJson(path.join(failed, "error.json"));
    const recorded = isObj(rec) && rec.partial === name && (rec.claimedAt === undefined || rec.claimedAt === claimedAt);
    if (!recorded) {
      await archiveFailed(share, id);
      await mkdir(failed, { recursive: true });
      await copyFile(jobJson, path.join(failed, "job.json"));
      await writeJsonAtomic(path.join(failed, "error.json"), {
        id, error: `${INTERRUPTED_SAVE_ERROR} (${e.message})؛ أعد إرسالها من الماك.`, logTail: "", partial: name, claimedAt, at: new Date().toISOString(), worker: host,
      });
    }
    await rename(dir, path.join(q.done, name.replace(/\.partial$/, ".rejected")));
    await rm(progressFile(share, id), { force: true });
    return { outcome: "failed", why: e.message };
  }
  // سليمة وهي أحدث محاولة: سجل فشل أقدم بالمعرّف نفسه يبقى جانبًا، ولا تكون المهمة منتهية وفاشلة معًا
  await archiveFailed(share, id);
  await rename(dir, path.join(q.done, id));
  await rm(progressFile(share, id), { force: true });
  return { outcome: "completed" };
};

/**
 * يسترد كل محاولة انقطع حفظ نتيجتها لهذا الجهاز (أو محاولة واحدة بـonly: المعرّف ووقت الأخذ). لا يرمي أبدًا: ما تعذّر
 * لأي خطأ نظام ملفات يُؤجَّل كما هو للدورة التالية.
 */
export const recoverInterruptedCompletions = async (share: string, o: { host?: string; only?: { id: string; claimedAt?: string } } = {}): Promise<RecoveryReport> => {
  const host = o.host ?? workerName();
  const out: RecoveryReport = { completed: [], failed: [], superseded: [], deferred: [] };
  const done = queuePaths(share).done;
  let names: string[];
  try { names = (await present(done)) ? await readdir(done) : []; } catch (e) { out.deferred.push({ id: "*", why: (e as Error).message }); return out; }
  for (const name of names.sort()) {
    const id = PARTIAL_DIR.exec(name)?.[1];
    if (!id || (o.only && o.only.id !== id)) continue;
    try {
      const r = await recoverOne(share, name, id, host, o.only);
      if (r.outcome === "completed") out.completed.push(id);
      else if (r.outcome === "failed") out.failed.push(id);
      else if (r.outcome === "superseded") out.superseded.push(`${id} (${r.why})`);
      else if (r.outcome === "deferred") out.deferred.push({ id, why: r.why ?? "" });
    } catch (e) {
      out.deferred.push({ id, why: isFsError(e) ? `خطأ في المجلد المشترك: ${(e as Error).message}` : (e as Error).message });
    }
  }
  return out;
};

/** محاولة لهذا الجهاز لم تُحسم بعد بهذا المعرّف (لا تُؤخذ مهمة أحدث بمعرّفها قبل حسمها). خطأ القراءة يُعدّ «نعم». */
export const unresolvedOwnAttempt = async (share: string, id: string, host = workerName()) => {
  const done = queuePaths(share).done;
  if (!(await present(done))) return false;
  for (const name of await readdir(done)) {
    if (PARTIAL_DIR.exec(name)?.[1] !== id) continue;
    try {
      const raw = await readOptionalJson(path.join(done, name, "job.json"));
      if (isObj(raw) && raw.claimedBy === host) return true;
    } catch { return true; }
  }
  return false;
};

/**
 * done/<id> بعد خروج الفرعية بخطأ: لهذه المحاولة («ours»)، أو لمحاولة أخرى مؤكَّدًا («other»)، أو لا يُعرف لخطأ قراءة
 * عابر («unknown»: لا يُكتب نجاح ولا فشل). التأكيد: وقت الأخذ في done/<id>/job.json مختلف، أو job.json غائب منه (نتيجتنا
 * تحمله دائمًا)، أو ملف مهمتنا ما زال في running/ (completeJob ينقله إلى النتيجة قبل done/<id>).
 */
export const doneIdentity = async (share: string, id: string, claimedAt: string | undefined): Promise<"ours" | "other" | "unknown"> => {
  const q = queuePaths(share);
  let raw: unknown;
  try { raw = await readOptionalJson(path.join(q.done, id, "job.json")); } catch { raw = null; }
  if (raw === undefined) return "other";
  if (isObj(raw)) {
    const at = claimedAtOf(raw);
    if (at && claimedAt && at === claimedAt) return "ours";
    if (at) return "other";
  }
  // تعذّرت القراءة أو الملف بلا وقت أخذ: ملف مهمتنا في running/ وحده يؤكد أن النتيجة لغيرها
  try {
    const mine = await readOptionalJson(path.join(q.running, `${id}.json`));
    if (isObj(mine) && claimedAt && claimedAtOf(mine) === claimedAt) return "other";
  } catch { /* خطأ عابر: لا تأكيد */ }
  return "unknown";
};
