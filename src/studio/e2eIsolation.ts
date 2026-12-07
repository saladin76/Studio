/**
 * P0: تشغيل الاستوديو للاختبار (BAL_E2E=1: `npm run e2e:ui` ورحلات `npm run e2e`) معزول بالكود، لا بالاتفاق.
 *
 * الاستوديو يكتب عند بدء تشغيله وفي الخلفية في أماكن لا يغيّرها BAL_CHANNELS_DIR وحده: نسخة السجل اليومية على المجلد
 * المشترك (BAL_SHARE، وإلا /Volumes/bal-share)، وطابور الرندر وسجل الأخطاء ووسائط الرندر في المستودع، ومجلد المالك
 * (~/Desktop/للمراجعة، ~/balislam-backup)، وملف .env ومفتاح الجهاز. فإن كان BAL_E2E=1 لا يبدأ الخادم إلا إذا كانت كل
 * هذه المسارات داخل مجلد عزل واحد يحمل علامة الاختبار الثابتة، ولا مفتاح إنتاج في البيئة؛ وإلا يرفض قبل أي مهمة أو كتابة.
 * والمهام الخلفية للإنتاج لا تبدأ في أي تشغيل اختبار. الاستوديو العادي (بلا BAL_E2E) لا يتغير.
 */
import os from "node:os";
import path from "node:path";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { projectRoot } from "../config/paths";

export const E2E_MARKER = ".bal-e2e-isolation";
export const E2E_MARKER_TEXT = "bal studio e2e isolation folder: test data only, removed after the run\n";
/** مجلدات يكتب فيها الاستوديو، وكلها يجب أن تكون داخل مجلد العزل */
export const E2E_DIR_VARS = ["HOME", "BAL_SHARE", "BAL_CHANNELS_DIR", "BAL_DRIVE_PUBLISH_DIR", "BAL_UPDATE_BACKUP_DIR", "BAL_TRASH_DIR",
  "BAL_PRON_DIR", "BAL_RENDER_MEDIA_ROOT", "BAL_BUNDLE_CACHE_DIR"] as const;
/** ملفات يكتبها الاستوديو (.env ومفتاح الجهاز، سجل الأخطاء، طابور الرندر) */
export const E2E_FILE_VARS = ["BAL_ENV_FILE", "BAL_ERRORS_FILE", "BAL_STUDIO_QUEUE_FILE"] as const;
/** مفاتيح الإنتاج: لا تكون في بيئة الاختبار أصلًا (مفتاح الجهاز يُولَّد في .env المؤقت) */
export const E2E_FORBIDDEN_KEYS = ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "BAL_WORKFLOW_HMAC_KEY"] as const;

export const isE2eRun = (env: NodeJS.ProcessEnv = process.env) => env.BAL_E2E === "1";
/** المهام الخلفية للإنتاج (نسخة السجل، خطة الطابور، الطابور الليلي، ترحيل السجلات، إعداد git، إعادة إرسال الملاحظات) */
export const studioBackgroundJobsAllowed = (env: NodeJS.ProcessEnv = process.env) => !env.VITEST && !isE2eRun(env);

/** المسار الحقيقي (بلا روابط رمزية) لمسار قد لا يوجد بعد: أقرب أصل موجود ثم الباقي */
const real = (p: string) => {
  let cur = path.resolve(p);
  const rest: string[] = [];
  while (!existsSync(cur)) {
    const up = path.dirname(cur);
    if (up === cur) break;
    rest.unshift(path.basename(cur));
    cur = up;
  }
  return path.join(existsSync(cur) ? realpathSync(cur) : cur, ...rest);
};
const inside = (child: string, parent: string) => {
  const r = path.relative(parent, child);
  return r === "" || (!r.startsWith("..") && !path.isAbsolute(r));
};

export const e2eIsolationProblems = (env: NodeJS.ProcessEnv = process.env, o: { realHome?: string; projectRoot?: string } = {}): string[] => {
  const problems: string[] = [];
  const realHome = real(o.realHome ?? os.userInfo().homedir);
  const repo = real(o.projectRoot ?? projectRoot);
  const rootVar = env.BAL_E2E_ROOT?.trim();
  if (!rootVar || !path.isAbsolute(rootVar) || !existsSync(rootVar)) return ["BAL_E2E_ROOT: مجلد العزل غير موجود"];
  const root = real(rootVar);
  let marker = "";
  try { marker = readFileSync(path.join(root, E2E_MARKER), "utf8"); } catch { /* missing */ }
  if (marker !== E2E_MARKER_TEXT) problems.push(`BAL_E2E_ROOT: علامة العزل ${E2E_MARKER} مفقودة`);
  if (root.startsWith("/Volumes/") || inside(realHome, root) || inside(repo, root))
    problems.push("BAL_E2E_ROOT: لا يكون تحت /Volumes ولا يحتوي مجلد المستخدم أو المستودع");
  for (const k of [...E2E_DIR_VARS, ...E2E_FILE_VARS]) {
    const v = env[k]?.trim();
    if (!v) problems.push(`${k}: غير مضبوط`);
    else if (!inside(real(v), root)) problems.push(`${k}: خارج مجلد العزل (${v})`);
  }
  const previews = env.BAL_DRIVE_PREVIEWS_DIR?.trim();
  if (previews && !inside(real(previews), root)) problems.push(`BAL_DRIVE_PREVIEWS_DIR: خارج مجلد العزل (${previews})`);
  const permit = env.BAL_MAC_RENDER_PERMIT_FILE?.trim();
  if (!permit || real(permit) === real(path.join(repo, "renders", "mac-render-permit.json")))
    problems.push("BAL_MAC_RENDER_PERMIT_FILE: ملف إذن مؤقت للاختبار، لا إذن المالك");
  for (const k of E2E_FORBIDDEN_KEYS) if (env[k]?.trim()) problems.push(`${k}: مفتاح إنتاج في بيئة الاختبار`);
  if (env.BAL_VOICE_PROVIDER !== "fake") problems.push("BAL_VOICE_PROVIDER: الاختبار بالصوت الوهمي وحده (fake)");
  // خارج vitest (e2e:ui) الحفظ الآلي وإرسال الملاحظات يعملان افتراضيًا على الماك: يُطفآن صراحة
  if (!env.VITEST && env.BAL_CONTENT_SYNC !== "off") problems.push("BAL_CONTENT_SYNC: يجب أن يكون off في الاختبار");
  if (!env.VITEST && env.BAL_NOTES_SYNC !== "off") problems.push("BAL_NOTES_SYNC: يجب أن يكون off في الاختبار");
  return problems;
};

export const assertE2eIsolation = (env: NodeJS.ProcessEnv = process.env, o: { realHome?: string; projectRoot?: string } = {}) => {
  const problems = e2eIsolationProblems(env, o);
  if (problems.length)
    throw new Error(`رُفض تشغيل الاستوديو للاختبار (BAL_E2E=1): العزل غير مثبت، ولم يبدأ أي شيء ولم يُكتب أي ملف.\n- ${problems.join("\n- ")}`);
};
