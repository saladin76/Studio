/**
 * P0: تشغيل الاستوديو للاختبار (BAL_E2E=1: `npm run e2e:ui` ورحلات `npm run e2e`) معزول بالكود، لا بالاتفاق.
 *
 * الاستوديو يكتب عند بدء تشغيله وفي الخلفية وعند الضغط في أماكن لا يغيّرها BAL_CHANNELS_DIR وحده: المجلد المشترك
 * (BAL_SHARE، وإلا /Volumes/bal-share) ونسخة السجل فيه، وطابور الرندر وسجل الأخطاء ووسائط الرندر في المستودع، ومجلد
 * المالك (~/Desktop/للمراجعة، ~/balislam-backup)، وملف .env ومفتاح الجهاز، وأماكن الرندر المشتركة في مجلد النظام المؤقت.
 * فإن كان BAL_E2E=1 لا يبدأ الخادم إلا إذا:
 *  - كانت متغيرات المسارات كلها داخل مجلد عزل واحد يحمل علامة الاختبار الثابتة، ولا مفتاح إنتاج في البيئة؛
 *  - وكانت كل وجهة كتابة **محسوبة بدوالّها الفعلية** (src/studio/e2eWriteTargets.ts) داخله بعد حل الروابط الرمزية
 *    مكوّنًا مكوّنًا، ومنها الرابط المعلّق (إلى ما لا يوجد بعد) وسلاسل الروابط؛
 *  - ولا رابط رمزي داخل مجلد العزل يخرج منه.
 * وإلا يرفض قبل أي مهمة أو كتابة. ويُعاد الفحص قبل كل طلب API وكل دورة لعامل المشاهد، فإن تغيّر رابط بعد البدء يُرفض
 * الطلب (503) ولا يُكتب شيء. والمهام الخلفية للإنتاج لا تبدأ في أي تشغيل اختبار. الاستوديو العادي (بلا BAL_E2E) لا يتغير.
 */
import os from "node:os";
import path from "node:path";
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { projectRoot } from "../config/paths";

export const E2E_MARKER = ".bal-e2e-isolation";
export const E2E_MARKER_TEXT = "bal studio e2e isolation folder: test data only, removed after the run\n";
/** مجلدات يكتب فيها الاستوديو، وكلها يجب أن تكون داخل مجلد العزل */
export const E2E_DIR_VARS = ["HOME", "BAL_SHARE", "BAL_CHANNELS_DIR", "BAL_DRIVE_PUBLISH_DIR", "BAL_UPDATE_BACKUP_DIR", "BAL_TRASH_DIR",
  "BAL_PRON_DIR", "BAL_RENDER_MEDIA_ROOT", "BAL_BUNDLE_CACHE_DIR", "BAL_RENDER_SLOTS_DIR"] as const;
/** ملفات يكتبها الاستوديو (.env ومفتاح الجهاز، سجل الأخطاء، طابور الرندر، إذن الرندر على الماك) */
export const E2E_FILE_VARS = ["BAL_ENV_FILE", "BAL_ERRORS_FILE", "BAL_STUDIO_QUEUE_FILE", "BAL_MAC_RENDER_PERMIT_FILE"] as const;
/** متغيرات اختيارية: إن ضُبطت فداخل العزل */
export const E2E_OPTIONAL_VARS = ["BAL_DRIVE_PREVIEWS_DIR", "BAL_LEGACY_BACKUP_DIR", "BAL_PRON_CHECK_DIR"] as const;
/** مفاتيح الإنتاج: لا تكون في بيئة الاختبار أصلًا (مفتاح الجهاز يُولَّد في .env المؤقت) */
export const E2E_FORBIDDEN_KEYS = ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "BAL_WORKFLOW_HMAC_KEY"] as const;

export const isE2eRun = (env: NodeJS.ProcessEnv = process.env) => env.BAL_E2E === "1";
/** المهام الخلفية للإنتاج (نسخة السجل، خطة الطابور، الطابور الليلي، ترحيل السجلات، إعداد git، إعادة إرسال الملاحظات) */
export const studioBackgroundJobsAllowed = (env: NodeJS.ProcessEnv = process.env) => !env.VITEST && !isE2eRun(env);

/**
 * المكان الذي ستصل إليه الكتابة فعلًا: يُحل كل مكوّن بـ lstat، فالرابط الرمزي يُتبع حتى لو كان معلّقًا (هدفه غير موجود
 * بعد: الكتابة عبره تُنشئ الهدف خارج العزل)، وما لم يُنشأ بعد يُلحق حرفيًا بأقرب أصل محلول. حلقة الروابط ⇒ خطأ.
 */
export const resolveWriteTarget = (p: string, hops = 0): string => {
  const abs = path.resolve(p);
  const { root } = path.parse(abs);
  const parts = abs.slice(root.length).split(path.sep).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    const next = path.join(cur, parts[i]!);
    let st;
    try { st = lstatSync(next); } catch { return path.join(cur, ...parts.slice(i)); }
    if (st.isSymbolicLink()) {
      if (hops >= 40) throw new Error(`حلقة روابط رمزية عند ${next}`);
      return resolveWriteTarget(path.join(path.resolve(cur, readlinkSync(next)), ...parts.slice(i + 1)), hops + 1);
    }
    cur = next;
  }
  return cur;
};
const inside = (child: string, parent: string) => {
  const r = path.relative(parent, child);
  return r === "" || (!r.startsWith("..") && !path.isAbsolute(r));
};
/** مسار الكتابة داخل الجذر بعد حل الروابط؟ (خطأ الحل = لا) */
const resolvesInside = (p: string, realRoot: string) => {
  try { return inside(resolveWriteTarget(p), realRoot); } catch { return false; }
};

/** كل رابط رمزي داخل مجلد العزل يخرج منه (أو معلّق إلى خارجه، أو حلقة) */
export const linksLeavingRoot = (root: string): string[] => {
  const realRoot = resolveWriteTarget(root);
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) { if (!resolvesInside(p, realRoot)) out.push(path.relative(realRoot, p)); }
      else if (e.isDirectory()) walk(p);
    }
  };
  walk(realRoot);
  return out;
};

/** afterStart: إعادة الفحص بعد البدء (المسارات والروابط وحدها؛ مفتاح الجهاز يُولَّد عندئذ في .env المؤقت فيصير في البيئة) */
type Opts = { realHome?: string; projectRoot?: string; afterStart?: boolean };
const rootOf = (env: NodeJS.ProcessEnv) => {
  const v = env.BAL_E2E_ROOT?.trim();
  return v && path.isAbsolute(v) && existsSync(v) ? resolveWriteTarget(v) : null;
};

export const e2eIsolationProblems = (env: NodeJS.ProcessEnv = process.env, o: Opts = {}): string[] => {
  const problems: string[] = [];
  const realHome = resolveWriteTarget(o.realHome ?? os.userInfo().homedir);
  const repo = resolveWriteTarget(o.projectRoot ?? projectRoot);
  const root = rootOf(env);
  if (!root) return ["BAL_E2E_ROOT: مجلد العزل غير موجود"];
  let marker = "";
  try { if (!lstatSync(path.join(root, E2E_MARKER)).isSymbolicLink()) marker = readFileSync(path.join(root, E2E_MARKER), "utf8"); } catch { /* missing */ }
  if (marker !== E2E_MARKER_TEXT) problems.push(`BAL_E2E_ROOT: علامة العزل ${E2E_MARKER} مفقودة`);
  if (root.startsWith("/Volumes/") || inside(realHome, root) || inside(repo, root))
    problems.push("BAL_E2E_ROOT: لا يكون تحت /Volumes ولا يحتوي مجلد المستخدم أو المستودع");
  if (problems.length) return problems; // ليس مجلد عزل: لا يُفحص ما بداخله (قد يكون / كله)
  for (const k of [...E2E_DIR_VARS, ...E2E_FILE_VARS, ...E2E_OPTIONAL_VARS]) {
    const v = env[k]?.trim();
    if (!v) { if (!(E2E_OPTIONAL_VARS as readonly string[]).includes(k)) problems.push(`${k}: غير مضبوط`); }
    else if (!resolvesInside(v.replace(/^~(?=\/|$)/, env.HOME ?? "~"), root)) problems.push(`${k}: خارج مجلد العزل (${v})`);
  }
  if (!o.afterStart) for (const k of E2E_FORBIDDEN_KEYS) if (env[k]?.trim()) problems.push(`${k}: مفتاح إنتاج في بيئة الاختبار`);
  if (env.BAL_VOICE_PROVIDER !== "fake") problems.push("BAL_VOICE_PROVIDER: الاختبار بالصوت الوهمي وحده (fake)");
  // خارج vitest (e2e:ui) الحفظ الآلي وإرسال الملاحظات يعملان افتراضيًا على الماك: يُطفآن صراحة
  if (!env.VITEST && env.BAL_CONTENT_SYNC !== "off") problems.push("BAL_CONTENT_SYNC: يجب أن يكون off في الاختبار");
  if (!env.VITEST && env.BAL_NOTES_SYNC !== "off") problems.push("BAL_NOTES_SYNC: يجب أن يكون off في الاختبار");
  for (const l of linksLeavingRoot(root)) problems.push(`رابط رمزي يخرج من مجلد العزل: ${l}`);
  return problems;
};

/** وجهات الكتابة المحسوبة (اسم الوجهة ← مسارها) التي لا تصل بعد حل الروابط إلى داخل مجلد العزل */
export const e2eWriteTargetProblems = (targets: ReadonlyArray<readonly [string, string | null | undefined]>, env: NodeJS.ProcessEnv = process.env): string[] => {
  const root = rootOf(env);
  if (!root) return ["BAL_E2E_ROOT: مجلد العزل غير موجود"];
  return targets.filter(([, p]) => p && !resolvesInside(p, root)).map(([name, p]) => `${name}: وجهة كتابة خارج مجلد العزل (${p})`);
};

const refusal = (problems: string[]) =>
  new Error(`رُفض تشغيل الاستوديو للاختبار (BAL_E2E=1): العزل غير مثبت، ولم يبدأ أي شيء ولم يُكتب أي ملف.\n- ${problems.join("\n- ")}`);
export const assertE2eIsolation = (env: NodeJS.ProcessEnv = process.env, o: Opts = {}) => {
  const problems = e2eIsolationProblems(env, o);
  if (problems.length) throw refusal(problems);
};
export const assertE2eWriteTargets = (targets: ReadonlyArray<readonly [string, string | null | undefined]>, env: NodeJS.ProcessEnv = process.env) => {
  const problems = e2eWriteTargetProblems(targets, env);
  if (problems.length) throw refusal(problems);
};
