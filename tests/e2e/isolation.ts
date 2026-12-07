/**
 * مجلد العزل لتشغيل الاستوديو في الاختبار (P0): يُجهَّز قبل خادم Vite، وكل ما يكتبه الاستوديو داخله، ويُحذف بعد النجاح
 * أو الفشل. يستعمله `npm run e2e:ui` (tests/e2e/ui/studio-journey.mjs) ورحلات `npm run e2e` (tests/e2e/harness.ts).
 * والخادم نفسه يرفض البدء بلا عزل (src/studio/e2eIsolation.ts)، فهذا الملف يجهّز ما يفرضه الكود، لا يستبدله.
 */
import os from "node:os";
import path from "node:path";
import { lstat, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { assertE2eIsolation, E2E_FORBIDDEN_KEYS, E2E_MARKER, E2E_MARKER_TEXT, resolveWriteTarget } from "../../src/studio/e2eIsolation";
import { projectRoot } from "../../src/config/paths";

export type E2eIsolation = {
  /** مجلد العزل (BAL_E2E_ROOT) */
  base: string;
  /** مجلد كاش Vite لهذا التشغيل (لا node_modules/.vite المشترك مع الاستوديو الحي) */
  viteCacheDir: string;
  env: Record<string, string>;
  /** يضبط البيئة ويحذف مفاتيح الإنتاج منها، ويتحقق من العزل؛ ويعيد دالة تُرجع البيئة كما كانت */
  apply: () => () => void;
  cleanup: () => Promise<void>;
};

/**
 * @param parent يُنشأ فيه مجلد العزل (للاختبار الذي يخدم ملفات الحلقة: renders/ في المستودع، مستثنى من Git)
 * @param o.standalone خارج vitest (e2e:ui): يُطفأ الحفظ الآلي وإرسال الملاحظات والطابور الليلي، وإذن الرندر داخل العزل
 * @param o.channelsDir مجلد القنوات إن كان في مكان آخر داخل العزل (الرحلات: مستودع git مؤقت داخل العزل)
 */
export const createE2eIsolation = async (parent: string, prefix: string, o: { standalone?: boolean; channelsDir?: (base: string) => string } = {}): Promise<E2eIsolation> => {
  let base: string;
  try {
    await mkdir(parent, { recursive: true });
    base = await mkdtemp(path.join(parent, prefix));
  } catch (e) {
    throw new Error(`تعذّر إنشاء مجلد العزل للاختبار (${parent}): ${(e as Error).message}؛ لم يبدأ الاستوديو ولم يُكتب شيء.`);
  }
  const at = (...p: string[]) => path.join(base, ...p);
  try {
    for (const d of ["home", "share", "channels", "drive", "update-backup", "trash", "pron", "private-media", "bundle-cache", "render-slots", "vite-cache", ".studio", "renders"])
      await mkdir(at(d), { recursive: true });
    await writeFile(at(E2E_MARKER), E2E_MARKER_TEXT);
  } catch (e) {
    await rm(base, { recursive: true, force: true });
    throw new Error(`تعذّر تجهيز مجلد العزل للاختبار (${base}): ${(e as Error).message}؛ لم يبدأ الاستوديو.`);
  }
  const env: Record<string, string> = {
    BAL_E2E: "1", BAL_E2E_ROOT: base, BAL_VOICE_PROVIDER: "fake", BAL_E2E_RENDER: "tiny",
    HOME: at("home"), BAL_SHARE: at("share"), BAL_CHANNELS_DIR: o.channelsDir?.(base) ?? at("channels"),
    BAL_DRIVE_PUBLISH_DIR: at("drive"), BAL_UPDATE_BACKUP_DIR: at("update-backup"), BAL_TRASH_DIR: at("trash"), BAL_PRON_DIR: at("pron"),
    BAL_RENDER_MEDIA_ROOT: at("private-media"), BAL_BUNDLE_CACHE_DIR: at("bundle-cache"), BAL_RENDER_SLOTS_DIR: at("render-slots"),
    BAL_ENV_FILE: at(".env"), BAL_ERRORS_FILE: at(".studio", "errors.jsonl"), BAL_STUDIO_QUEUE_FILE: at("renders", "studio-queue.json"),
    // D232: the Mac render permit of this run (grant it after apply()), never the owner's nor another process's
    BAL_MAC_RENDER_PERMIT_FILE: at("mac-render-permit.json"),
    ...(o.standalone ? { BAL_CONTENT_SYNC: "off", BAL_NOTES_SYNC: "off", BAL_NIGHTLY: "0" } : {}),
  };
  const removed = [...E2E_FORBIDDEN_KEYS, "ELEVENLABS_MODEL_ID", "BAL_DRIVE_PREVIEWS_DIR", "BAL_LEGACY_BACKUP_DIR", "BAL_PRON_CHECK_DIR"];
  const apply = () => {
    const saved = Object.fromEntries([...Object.keys(env), ...removed].map((k) => [k, process.env[k]]));
    const restore = () => { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
    Object.assign(process.env, env);
    for (const k of removed) delete process.env[k];
    try { assertE2eIsolation(process.env); } catch (e) { restore(); throw e; }
    return restore;
  };
  const cleanup = async () => {
    if (process.env.BAL_E2E_KEEP) { console.log(`[e2e] kept the isolation folder ${base}`); return; }
    await rm(base, { recursive: true, force: true });
  };
  return { base, viteCacheDir: at("vite-cache"), env, apply, cleanup };
};

/** يجهّز العزل ويشغّل fn، ويحذف المجلد بعدها نجحت أو فشلت */
export const withE2eIsolation = async <T>(parent: string, prefix: string, fn: (iso: E2eIsolation) => Promise<T>, o: Parameters<typeof createE2eIsolation>[2] = {}) => {
  const iso = await createE2eIsolation(parent, prefix, o);
  try { return await fn(iso); } finally { await iso.cleanup(); }
};

/**
 * فحص بعد التشغيل: كل ملف في المستودع (خارج مجلدات العزل) تغيّر أو أُضيف منذ `since`، ومعه ملفات تُفحص صراحة
 * (إعداد git المشترك، كاش Vite). يتجاوز الروابط الرمزية و.git وnode_modules.
 */
export const projectWritesSince = async (project: string, since: number, exclude: string[], extraFiles: string[] = []): Promise<string[]> => {
  const out: string[] = [];
  const skip = new Set(exclude.map((d) => path.resolve(d)));
  const walk = async (dir: string) => {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (skip.has(p) || e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (dir === project && (e.name === ".git" || e.name === "node_modules")) continue; await walk(p); }
      else if (e.isFile() && ((await lstat(p).catch(() => null))?.mtimeMs ?? 0) > since) out.push(path.relative(project, p).split(path.sep).join("/"));
    }
  };
  await walk(path.resolve(project));
  for (const f of extraFiles) {
    const st = await lstat(f).catch(() => null);
    if (!st) continue;
    if (st.isDirectory()) await walkExtra(f, since, out);
    else if (st.mtimeMs > since) out.push(f);
  }
  return out.sort();
};
const walkExtra = async (dir: string, since: number, out: string[]) => {
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walkExtra(p, since, out);
    else if (e.isFile() && ((await lstat(p).catch(() => null))?.mtimeMs ?? 0) > since) out.push(p);
  }
};

/**
 * مجلد إخراج اختياري يكتبه الاختبار نفسه (لقطات `--shots`): داخل مجلد النظام المؤقت أو RUNNER_TEMP (CI) أو مجلد العزل،
 * بعد حل الروابط الرمزية، وليس داخل المستودع (إلا مجلد العزل) أينما كان المستودع، غير موجود أو فارغ أو لقطات PNG فقط؛
 * وإلا رفض قبل أي تشغيل (لا لقطات فوق ملفات المالك).
 */
export const assertSafeOutputDir = (dir: string, o: { isolationRoot?: string; env?: NodeJS.ProcessEnv; projectRoot?: string } = {}) => {
  const env = o.env ?? process.env;
  const allowed = [os.tmpdir(), env.RUNNER_TEMP, o.isolationRoot].filter((d): d is string => !!d?.trim()).map((d) => resolveWriteTarget(d));
  let real: string;
  try { real = resolveWriteTarget(path.resolve(dir)); } catch (e) { throw new Error(`مجلد الإخراج ${dir}: ${(e as Error).message}`); }
  const within = (p: string, r: string) => { const rel = path.relative(r, p); return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel); };
  const iso = o.isolationRoot ? resolveWriteTarget(o.isolationRoot) : null;
  const repo = resolveWriteTarget(o.projectRoot ?? projectRoot);
  if ((real === repo || within(real, repo)) && !(iso && within(real, iso)))
    throw new Error(`مجلد الإخراج ${dir} داخل المستودع (${real})؛ لم يبدأ الاختبار. اختر مجلدًا تحت ${os.tmpdir()}.`);
  if (!allowed.some((r) => within(real, r)))
    throw new Error(`مجلد الإخراج ${dir} خارج المجلد المؤقت (${real})؛ لم يبدأ الاختبار. اختر مجلدًا تحت ${os.tmpdir()}.`);
  let entries: string[] = [];
  try { entries = readdirSync(real); } catch { /* not created yet */ }
  if (entries.some((n) => !/\.png$/i.test(n))) throw new Error(`مجلد الإخراج ${dir} فيه ملفات غير لقطات؛ لم يبدأ الاختبار.`);
  return real;
};
