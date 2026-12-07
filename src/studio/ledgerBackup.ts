/**
 * D244 البند ٥ (قرار المالك ٢٨ نوفمبر): نسخة احتياطية تلقائية للسجل الموقّع (`scene-production.v1.json`) لكل الحلقات في
 * القنوات كلها: كل يوم، وقبل أي تنظيف (D240) أو دمج (تحديث الاستوديو)، على المجلد المشترك في الويندوز
 * (`F:\bal-share\backups\ledger\`، `/Volumes/bal-share/backups/ledger/` على الماك)، وتبقى آخر ٣٠ نسخة.
 * كل نسخة مجلد `<الوقت>-<السبب>/<القناة>/<الحلقة>/scene-production.v1.json`، ويُقارن كل ملف بايتًا ببايت بعد نسخه.
 * السجل لا يُرفع إلى Git أبدًا (قرار المالك)، فهذه نسخته الوحيدة خارج الماك.
 */
import path from "node:path";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

export const LEDGER_FILE = "scene-production.v1.json";
export const LEDGER_BACKUP_KEEP = 30;
export const LEDGER_BACKUP_DAY_MS = 24 * 60 * 60 * 1000;
export const ledgerBackupDir = (share: string) => path.join(share, "backups", "ledger");

/**
 * P0: وجود /Volumes/bal-share كدليل محلي لا يثبت أن مشاركة Windows مركّبة.
 * لا نسمح بكتابة السجل الموقّع إلى دليل ظل محلي عند انقطاع SMB.
 * هذه الدالة نقية لتغطية حالات التركيب الصحيح/الخاطئ دون لمس الشبكة.
 */
export const isMountedMacSmbShare = (mountTable: string, share: string): boolean => {
  const target = path.resolve(share);
  return mountTable.split(/\r?\n/).some((line) =>
    line.startsWith("//") && line.includes(` on ${target} (smbfs,`));
};

export const assertLedgerBackupShareReady = (share: string): void => {
  if (!share || !existsSync(share)) {
    throw new Error(`المجلد المشترك غير مركّب (${share}); لا نسخة احتياطية للسجل.`);
  }
  // الملفات التجريبية المحلية خارج /Volumes تبقى كما هي، وويندوز يستخدم F:\\bal-share.
  if (process.platform !== "darwin" || !path.resolve(share).startsWith("/Volumes/")) return;
  let mounts: string;
  try {
    mounts = execFileSync("/sbin/mount", [], { encoding: "utf8", timeout: 5000 });
  } catch {
    throw new Error("تعذّر التحقق من تركيب مشاركة SMB؛ لن نكتب نسخة احتياطية محلية مضللة.");
  }
  if (!isMountedMacSmbShare(mounts, share)) {
    throw new Error(`مجلد ${share} موجود لكنه ليس مشاركة SMB مركّبة؛ حُظر حفظ السجل خارج Windows.`);
  }
};
export type LedgerBackupReason = "daily" | "cleanup" | "update" | "manual";

const absent = (e: unknown) => ["ENOENT", "ENOTDIR"].includes((e as NodeJS.ErrnoException)?.code ?? "");
/** قائمة مجلد: الغائب حقًا (ENOENT/ENOTDIR) فارغ؛ وأي خطأ آخر (EIO، صلاحية، SMB) يُرمى فلا تُنشر نسخة ناقصة */
const listOrAbsent = async (dir: string): Promise<string[]> => {
  try { return await readdir(dir); } catch (e) { if (absent(e)) return []; throw e; }
};
const fileExists = async (file: string): Promise<boolean> => {
  try { return (await stat(file)).isFile(); } catch (e) { if (absent(e)) return false; throw e; }
};

/**
 * كل سجلات الحلقات تحت channels/<قناة>/episodes/<حلقة>/. لا يُعدّ خطأ قراءة غيابًا: أي خطأ غير ENOENT/ENOTDIR في
 * تعداد القنوات أو الحلقات أو فحص السجل يُرمى قبل أي نسخ. ومجلد channels/ نفسه غائبًا خطأ (المشروع يحمله دائمًا؛ غيابه
 * جذر خاطئ لا «لا سجلات»)؛ وأول تشغيل حقيقي = قنوات بلا سجلات بعد.
 */
export const findLedgers = async (projectRoot: string): Promise<{ channel: string; episode: string; file: string }[]> => {
  const out: { channel: string; episode: string; file: string }[] = [];
  const chDir = path.join(projectRoot, "channels");
  let channels: string[];
  try { channels = await readdir(chDir); } catch (e) {
    if (absent(e)) throw new Error(`مجلد القنوات غير موجود (${chDir})؛ لا نسخة احتياطية.`);
    throw e;
  }
  for (const channel of channels.sort()) {
    const epDir = path.join(chDir, channel, "episodes");
    for (const episode of (await listOrAbsent(epDir)).sort()) {
      const file = path.join(epDir, episode, LEDGER_FILE);
      if (await fileExists(file)) out.push({ channel, episode, file });
    }
  }
  return out;
};

const stamp = (now: Date) => now.toISOString().replace(/[:.]/g, "-");
/** اسم نسخة منشورة مكتملة: <الوقت>-<السبب> (مجلدات البناء .<…>.partial لا تطابقه) */
const GENERATION = /^\d{4}-\d\d-\d\dT[\d-]+Z-[a-z]+$/;
const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

type Manifest = { createdAt: string; reason: string; count: number; ledgers: string[]; sha256?: Record<string, string> };
/**
 * نسخة «مكتملة ومتحقق منها»: manifest.json صالح، وكل سجل يذكره موجود (وببصمته إن ذكرها). غير ذلك (نسخ انقطع، مجلد
 * بلا manifest) لا يُعدّ نسخة: لا يؤخّر النسخة اليومية، ولا يدخل في عدد الاحتفاظ، ولا يُحذف بسببه شيء.
 * خطأ قراءة غير الغياب يُرمى (لا يُحكم على نسخة بخطأ SMB عابر).
 */
export const verifiedGeneration = async (dir: string): Promise<Manifest | null> => {
  let text: string;
  try { text = await readFile(path.join(dir, "manifest.json"), "utf8"); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT" || (e as NodeJS.ErrnoException).code === "ENOTDIR") return null;
    throw e;
  }
  let m: Manifest;
  try { m = JSON.parse(text) as Manifest; } catch { return null; }
  if (!m || typeof m.createdAt !== "string" || !Number.isFinite(Date.parse(m.createdAt)) || !Array.isArray(m.ledgers) || m.count !== m.ledgers.length) return null;
  for (const l of m.ledgers) {
    if (typeof l !== "string" || !/^[^/\\.][^/\\]*\/[^/\\.][^/\\]*$/.test(l)) return null;
    let b: Buffer;
    try { b = await readFile(path.join(dir, l, LEDGER_FILE)); } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
    if (m.sha256 && m.sha256[l] !== sha256(b)) return null;
  }
  return m;
};

/** النسخ المنشورة المكتملة وحدها، الأقدم أولًا */
const verifiedGenerations = async (root: string) => {
  const out: { name: string; createdAt: number }[] = [];
  for (const name of (await readdir(root).catch(() => [])).filter((n) => GENERATION.test(n)).sort()) {
    const m = await verifiedGeneration(path.join(root, name));
    if (m) out.push({ name, createdAt: Date.parse(m.createdAt) });
  }
  return out;
};

export type LedgerBackupOptions = { assertShare?: (share: string) => void };

/**
 * ينسخ السجلات كلها في مجلد بناء ويتحقق منها، ثم يُعيد التحقق من التركيب (وأن المجلد على جهاز المشاركة نفسه الذي
 * بدأ عليه)، ثم ينشر النسخة بإعادة تسمية واحدة؛ ثم يُبقي أحدث LEDGER_BACKUP_KEEP نسخة مكتملة. يرمي إن لم يكن المجلد
 * المشترك مركّبًا أو سقط تركيبه أثناء النسخ، ولا تبقى نسخة منشورة ناقصة أو محلية مضللة.
 */
export const backupLedgers = async (projectRoot: string, share: string, reason: LedgerBackupReason, now = new Date(), o: LedgerBackupOptions = {}) => {
  const assertShare = o.assertShare ?? assertLedgerBackupShareReady;
  assertShare(share);
  const device = (await stat(share)).dev;
  const root = ledgerBackupDir(share);
  const name = `${stamp(now)}-${reason}`;
  const dir = path.join(root, name);
  const staging = path.join(root, `.${name}.${process.pid}.partial`);
  const ledgers = await findLedgers(projectRoot);
  try {
    await mkdir(staging, { recursive: true });
    const hashes: Record<string, string> = {};
    for (const l of ledgers) {
      const dst = path.join(staging, l.channel, l.episode, LEDGER_FILE);
      await mkdir(path.dirname(dst), { recursive: true });
      await copyFile(l.file, dst);
      const src = await readFile(l.file);
      if (!src.equals(await readFile(dst))) throw new Error(`تعذّر نسخ سجل ${l.channel}/${l.episode} احتياطيًا.`);
      hashes[`${l.channel}/${l.episode}`] = sha256(src);
    }
    await writeFile(path.join(staging, "manifest.json"), JSON.stringify({ createdAt: now.toISOString(), reason, count: ledgers.length,
      ledgers: ledgers.map((l) => `${l.channel}/${l.episode}`), sha256: hashes }, null, 2) + "\n");
    // سقوط SMB أثناء النسخ يترك /Volumes/bal-share مجلدًا محليًا قابلًا للكتابة: يُعاد فحص التركيب والجهاز قبل النشر
    assertShare(share);
    if ((await stat(share)).dev !== device || (await stat(staging)).dev !== device) throw new Error("تغيّر المجلد المشترك أثناء النسخ (سقط التركيب؟)؛ لم تُنشر النسخة.");
    if (!(await verifiedGeneration(staging))) throw new Error("النسخة لم تكتمل؛ لم تُنشر.");
    await rename(staging, dir);
  } catch (e) {
    await rm(staging, { recursive: true, force: true }).catch(() => undefined);
    throw e;
  }
  const pruned = await pruneLedgerBackups(root);
  return { dir, count: ledgers.length, pruned };
};

/**
 * يُبقي أحدث LEDGER_BACKUP_KEEP نسخة مكتملة ويحذف الأقدم من المكتملة وحدها. ما لم يكتمل لا يُعدّ ولا يُحذف هنا
 * (لا تُحذف نسخة صحيحة لأن نسخة ناقصة أحدث منها شغلت مكانها).
 */
export const pruneLedgerBackups = async (root: string, keep = LEDGER_BACKUP_KEEP): Promise<string[]> => {
  const names = (await verifiedGenerations(root)).map((g) => g.name);
  const old = names.slice(0, Math.max(0, names.length - keep));
  for (const n of old) await rm(path.join(root, n), { recursive: true, force: true });
  return old;
};

/** آخر نسخة مكتملة (أي سبب) — للنسخة اليومية؛ النسخة الناقصة لا تؤخّر إعادة المحاولة */
export const lastLedgerBackupAt = async (share: string): Promise<number | null> => {
  const gens = await verifiedGenerations(ledgerBackupDir(share));
  return gens.length ? Math.max(...gens.map((g) => g.createdAt)) : null;
};

/** النسخة اليومية: إن مضى يوم على آخر نسخة (أو لا نسخة) والمجلد مركّب. لا يرمي (يُعاد غدًا أو بعد التركيب). */
export const dailyLedgerBackup = async (projectRoot: string, share: string, now = new Date(), o: LedgerBackupOptions = {}): Promise<string | null> => {
  if (!existsSync(share)) return null;
  try {
    const last = await lastLedgerBackupAt(share);
    if (last !== null && now.getTime() - last < LEDGER_BACKUP_DAY_MS) return null;
    return (await backupLedgers(projectRoot, share, "daily", now, o)).dir;
  } catch { return null; }
};
