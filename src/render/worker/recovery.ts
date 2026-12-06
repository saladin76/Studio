/**
 * استرداد نتيجة انقطع حفظها (PR #463، مراجعة مستقلة). completeJob/completeStillsJob تبني النتيجة في مجلد المحاولة
 * done/.<id>.<محاولة>.partial، وآخر خطوة قبل نقله إلى done/<id>/ نقلُ job.json إليه؛ فإن انقطع العامل بينهما (إعادة تشغيل،
 * كهرباء، سقوط SMB) لا تبقى المهمة في running/ ولا done/ ولا failed/. هنا، تحت قفل العامل:
 *   - لا يُلمس إلا ما أخذه هذا الجهاز، ولا ما سبقته محاولة أحدث بالمعرّف نفسه (done/<id> موجود) أو تنتظره (jobs/ أو running/).
 *   - تُكمَل النتيجة إن كانت مطابقة كاملة لمهمتها: المعرّف والـcommit، والفيديو ببصمته وحجمه، ونسخة المراجعة 1080p
 *     إن طلبتها المهمة أو ذكرتها النتيجة، وسجل الوصلات للتجميع/قبل النهائية؛ وفي مهام الصور كل PNG المهمة بأسمائها
 *     بلا نقص ولا زيادة ولا تكرار، ببصمتها وحجمها ومقاسها. والماك يتحقق منها عند الاستلام كالعادة.
 *   - التلف الثابت (ملف غائب من قائمة مجلد مقروءة، بصمة أو حجم لا يطابق، JSON تالف) يُكتب فاشلًا بنسخة من مهمته،
 *     ويُنقل الفشل السابق جانبًا (archiveFailed)، وتبقى البايتات في done/.<…>.rejected؛ لا حذف.
 *   - أي خطأ قراءة أو نقل من نظام الملفات (SMB عابر) يؤجّل بلا تغيير: لا فشل دائم، والمحاولة في الدورة التالية.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat } from "node:fs/promises";
import {
  archiveFailed, isV2, PARTIAL_DIR, progressFile, queuePaths, sha256File, validateAnyJob, workerName, writeJsonAtomic,
} from "./protocol";
import { isStillsJob, pngSize, validateStillsJob } from "./stillsProtocol";

export const INTERRUPTED_SAVE_ERROR = "انقطع العامل أثناء حفظ النتيجة في المجلد المشترك ولم تكتمل ملفاتها";

/** تلف ثابت في النتيجة نفسها (لا خطأ قراءة): سببه للسجل */
class Corrupt extends Error {}
const bad = (m: string): never => { throw new Corrupt(m); };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const parseJson = async (file: string, what: string): Promise<unknown> => {
  const text = await readFile(file, "utf8");
  try { return JSON.parse(text); } catch { return bad(`${what} تالف.`); }
};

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
    if (result.id !== id || result.commit !== job.commit) bad("النتيجة لا تطابق المهمة (المعرّف أو الـcommit).");
    if (!Array.isArray(result.files)) bad("قائمة الصور مفقودة من result.json.");
    const files = result.files as unknown[];
    const expected = new Map(job.stills.map((s) => [s.file, s.composition]));
    if (files.length !== expected.size) bad(`عدد الصور ${files.length} والمهمة ${expected.size}.`);
    const seen = new Set<string>();
    for (const f of files) {
      if (!isObj(f) || typeof f.file !== "string") return bad("مدخل صورة غير صالح.");
      if (seen.has(f.file)) bad(`صورة مكررة: ${f.file}`);
      seen.add(f.file);
      if (expected.get(f.file) !== f.composition) bad(`صورة ليست في المهمة: ${f.file}`);
      present(f.file, "الصورة");
      const buf = await readFile(path.join(dir, f.file));
      if (buf.length !== f.bytes || createHash("sha256").update(buf).digest("hex") !== f.sha256) bad(`بصمة الصورة أو حجمها لا يطابق: ${f.file}`);
      const size = pngSize(buf);
      if (!size || size.width !== f.width || size.height !== f.height || size.width !== job.width || size.height !== job.height) bad(`مقاس الصورة لا يطابق: ${f.file}`);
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
  // سجل الوصلات: يكتبه العامل لكل تجميع/قبل النهائية (فصول الحلقة وأوقات الوصلات على الماك)
  if (isV2(job) && job.join) {
    const name = `${id}.seams.json`;
    present(name, "سجل الوصلات");
    const s = await parseJson(path.join(dir, name), "سجل الوصلات");
    const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
    if (!isObj(s) || !num(s.fps) || !isObj(s.sceneSeconds) || Object.values(s.sceneSeconds).some((x) => !num(x)) || !Array.isArray(s.seams))
      bad("سجل الوصلات تالف.");
  }
};

type Outcome = "completed" | "failed" | "deferred" | "skipped";
export type RecoveryReport = { completed: string[]; failed: string[]; deferred: { id: string; why: string }[] };

const recoverOne = async (share: string, name: string, id: string, host: string, only?: { id: string; claimedAt?: string }): Promise<{ outcome: Outcome; why?: string }> => {
  const q = queuePaths(share);
  const dir = path.join(q.done, name);
  const jobJson = path.join(dir, "job.json");
  if (!existsSync(jobJson)) return { outcome: "skipped" };
  let raw: unknown;
  try { raw = JSON.parse(await readFile(jobJson, "utf8")); } catch (e) {
    if ((e as NodeJS.ErrnoException).code) throw e;
    return { outcome: "skipped" }; // ملف مهمة لا يُقرأ صاحبه: لا يُحكم عليه هنا
  }
  if (!isObj(raw) || raw.claimedBy !== host) return { outcome: "skipped" };
  if (only && (only.id !== id || (only.claimedAt !== undefined && raw.claimedAt !== only.claimedAt))) return { outcome: "skipped" };
  // محاولة أحدث بالمعرّف نفسه: منتهية (تبقى هذه البايتات مكانها)، أو منتظرة/جارية (لا تُعامل هذه نتيجةً لها)
  if (existsSync(path.join(q.done, id))) return { outcome: "skipped" };
  if (existsSync(path.join(q.jobs, `${id}.json`)) || existsSync(path.join(q.running, `${id}.json`)))
    return { outcome: "deferred", why: "محاولة أحدث بالمعرّف نفسه منتظرة أو جارية" };
  try {
    await verifyResult(dir, id, raw);
  } catch (e) {
    if (!(e instanceof Corrupt)) throw e;
    const failed = path.join(q.failed, id);
    // الفشل نفسه مسجَّل من قبل (انقطاع بين التسجيل ونقل البايتات جانبًا): لا يُكرَّر
    let recorded = false;
    try { recorded = (JSON.parse(await readFile(path.join(failed, "error.json"), "utf8")) as { partial?: string }).partial === name; } catch { recorded = false; }
    if (!recorded) {
      await archiveFailed(share, id);
      await mkdir(failed, { recursive: true });
      await copyFile(jobJson, path.join(failed, "job.json"));
      await writeJsonAtomic(path.join(failed, "error.json"), {
        id, error: `${INTERRUPTED_SAVE_ERROR} (${e.message})؛ أعد إرسالها من الماك.`, logTail: "", partial: name, at: new Date().toISOString(), worker: host,
      });
    }
    await rename(dir, path.join(q.done, name.replace(/\.partial$/, ".rejected")));
    await rm(progressFile(share, id), { force: true });
    return { outcome: "failed", why: e.message };
  }
  // سليمة: فشل قديم بالمعرّف نفسه يبقى في السجل جانبًا، ولا تكون المهمة منتهية وفاشلة معًا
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
  const out: RecoveryReport = { completed: [], failed: [], deferred: [] };
  const done = queuePaths(share).done;
  let names: string[];
  try { names = existsSync(done) ? await readdir(done) : []; } catch (e) { out.deferred.push({ id: "*", why: (e as Error).message }); return out; }
  for (const name of names.sort()) {
    const id = PARTIAL_DIR.exec(name)?.[1];
    if (!id || (o.only && o.only.id !== id)) continue;
    try {
      const r = await recoverOne(share, name, id, host, o.only);
      if (r.outcome === "completed") out.completed.push(id);
      else if (r.outcome === "failed") out.failed.push(id);
      else if (r.outcome === "deferred") out.deferred.push({ id, why: r.why ?? "" });
    } catch (e) {
      out.deferred.push({ id, why: (e as Error).message });
    }
  }
  return out;
};
