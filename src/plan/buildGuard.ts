/**
 * D272 (حادثة «دفاتر الزمن» 010، ٣٠ نوفمبر): خطة المشاهد لا تُبنى ولا تُكتب إلا بقرار، ولا تُبنى أبدًا بالأسلوب الافتراضي
 * بدل ستوري بورد الحلقة.
 *
 * 1. **لا خطة لحلقة «مسودة»:** ما دامت ترويسة السكريبت `status: "مسودة"` (لم يعتمده المالك بعد المحرر والمراجعة، D234)
 *    لا تُكتب plan.json من أي مسار: الاستوديو، أو الـAPI، أو `npx bal plan`/`plan-from-scenes`، أو مهمة خلفية.
 * 2. **الستوري بورد المختار فوق الأسلوب الافتراضي:** حلقة لها ستوري بورد مسجَّل في templates/approvals.json
 *    (`storyboard:<المجلد>/مشهد-N`، والمجلد ينتهي برقم الحلقة، وقناته قناتها) لا تُنشأ خطتها من السكريبت بالمولِّد
 *    الافتراضي أبدًا (doc-plate وأمثاله). تُبنى من خطة المشاهد بالقوالب التي تنفّذ النماذج المختارة؛ وإن لم يختر المالك
 *    بعد، أو اختار ولم تُبرمج قوالب النماذج، يُرفض البناء برسالة واضحة بدل الرجوع إلى الافتراضي.
 * 3. «حلقة التجارب» (999، D265) لا تُنشأ خطتها بالمولِّد الافتراضي أبدًا.
 * 4. القراءة لا تكتب شيئًا (GET يعرض «لا خطة بعد» بسببه، ولا ينشئ plan.json ولا out/).
 *
 * نقي إلا قراءة السكريبت وسجل القوالب.
 */
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { DRAFT_STATUS } from "../studio/stock";
import { TRIAL_EPISODE, TRIAL_LABEL, isTrialEpisode } from "../channel/trialEpisode";
import { OWNER_APPROVED, loadApprovals, sceneTemplateKeys, type ApprovalsFile } from "./templateApproval";
import type { Plan } from "./types";

export class PlanBuildRefused extends Error {
  readonly code = "PLAN_BUILD_REFUSED";
  readonly status = 409;
  constructor(message: string) { super(message); }
}

const frontmatterStatus = (text: string): unknown => {
  const m = /^\s*---\n([\s\S]*?)\n---/.exec(text.replace(/\r\n?/g, "\n"));
  if (!m) return undefined;
  try { const d = parseYaml(m[1]!) as Record<string, unknown> | null; return d && typeof d === "object" ? d.status : undefined; } catch { return undefined; }
};

/** القناة ورقم الحلقة من مسار السكريبت (<مجلد القنوات>/<القناة>/episodes/<NNN-…>/script.md) */
export const episodeOfScriptPath = (scriptPath: string): { channel?: string; episode?: string } => {
  const parts = path.resolve(scriptPath).split(path.sep);
  const i = parts.lastIndexOf("episodes");
  const episode = /^(\d{3})(?:-|$)/.exec(parts[i + 1] ?? "")?.[1];
  return { channel: i > 0 ? parts[i - 1] : undefined, episode };
};

export const isDraftScript = (scriptPath: string): boolean => {
  if (!existsSync(scriptPath)) return false;
  const s = frontmatterStatus(readFileSync(scriptPath, "utf8"));
  return typeof s === "string" && s.trim() === DRAFT_STATUS;
};

export const draftPlanRefusal = (episode?: string) =>
  `الحلقة${episode ? ` ${episode}` : ""} سكريبتها «مسودة» (لم تعتمده بعد المحرر والمراجعة العلمية): لا تُبنى لها خطة مشاهد ولا تُكتب plan.json قبل اعتمادك للسكريبت (D234، D272).`;

export const trialPlanRefusal = () =>
  `«${TRIAL_LABEL}» (${TRIAL_EPISODE}) لا تُبنى لها خطة مشاهد بالأسلوب الافتراضي آليًا (D265، D272)؛ مشهد التجربة يُصمَّم ويُحفظ بقرار.`;

export type EpisodeStoryboard = {
  folder: string;
  /** مشاهد الستوري بورد بحالتها والنموذج المختار */
  scenes: { key: string; scene: string; approved: boolean; variant?: string }[];
  /** مفاتيح القوالب/اللقطات المعتمدة التي تنفّذ نماذج هذا الستوري بورد (حقل storyboard فيها يشير إليه) */
  implementedBy: string[];
};

/** ستوري بورد الحلقة المسجَّل في سجل القوالب (D228)، أو null إن لم يُسجَّل لها ستوري بورد */
export const episodeStoryboard = (a: ApprovalsFile, channel: string | undefined, episode: string | undefined): EpisodeStoryboard | null => {
  if (!channel || !episode) return null;
  const byFolder = new Map<string, EpisodeStoryboard>();
  for (const [key, t] of Object.entries(a.templates)) {
    const m = /^storyboard:(.+)\/([^/]+)$/.exec(key);
    if (!m || t.channel !== channel) continue;
    const folder = m[1]!;
    if (!folder.endsWith(`-${episode}`)) continue;
    const sb = byFolder.get(folder) ?? { folder, scenes: [], implementedBy: [] };
    const approved = t.status === OWNER_APPROVED && Boolean(t.approval?.variant);
    sb.scenes.push({ key, scene: m[2]!, approved, ...(approved ? { variant: t.approval!.variant } : {}) });
    byFolder.set(folder, sb);
  }
  if (!byFolder.size) return null;
  const sb = [...byFolder.values()].sort((x, y) => y.scenes.length - x.scenes.length)[0]!;
  for (const [key, t] of Object.entries(a.templates)) {
    if (key.startsWith("storyboard:") || t.status !== OWNER_APPROVED || !t.approval?.variant) continue;
    const ref = t.storyboard ?? "";
    if (ref === sb.folder || ref.startsWith(`storyboard:${sb.folder}/`)) sb.implementedBy.push(key);
  }
  return sb;
};

const picks = (sb: EpisodeStoryboard) => sb.scenes.filter((s) => s.approved).map((s) => `${s.scene}: ${s.variant}`).join("، ");

/**
 * لماذا تُرفض هذه الخطة الجديدة لحلقة لها ستوري بورد؛ null = مسموح.
 * - `default`: المولِّد الافتراضي من السكريبت (لا ينفّذ ستوري بورد أبدًا) ⇒ مرفوض دائمًا مع ستوري بورد مسجَّل.
 * - خطة معطاة (من خطة المشاهد أو من الصفحة): يجب أن يكون الستوري بورد مختارًا، وقوالب نماذجه مبرمجة ومعتمدة،
 *   وأن تستعمل الخطة واحدًا منها على الأقل.
 */
export const storyboardPlanRefusal = (sb: EpisodeStoryboard | null, episode: string, plan: Pick<Plan, "chapters"> | "default"): string | null => {
  if (!sb) return null;
  const chosen = sb.scenes.filter((s) => s.approved);
  if (!chosen.length)
    return `ستوري بورد الحلقة ${episode} («${sb.folder}») بانتظار اختيارك للنماذج؛ لا تُبنى خطتها بالأسلوب الافتراضي قبل اختيارك (D228، D272).`;
  if (!sb.implementedBy.length)
    return `اخترت نماذج ستوري بورد الحلقة ${episode} («${sb.folder}»: ${picks(sb)}) ولم تُبرمج قوالبها بعد؛ لا تُبنى الخطة بالأسلوب الافتراضي بدلها. تُبنى بعد برمجة النماذج المختارة واعتمادها (D228، D272).`;
  if (plan === "default")
    return `للحلقة ${episode} ستوري بورد مختار («${sb.folder}»)؛ خطتها تُبنى من خطة المشاهد بالقوالب المختارة (${sb.implementedBy.join("، ")})، لا من السكريبت بالأسلوب الافتراضي (D272).`;
  const used = new Set(plan.chapters.flatMap((c) => c.scenes).flatMap((s) => sceneTemplateKeys(s as never)));
  if (!sb.implementedBy.some((k) => used.has(k)))
    return `الخطة لا تستعمل القوالب المختارة لستوري بورد الحلقة ${episode} («${sb.folder}»: ${sb.implementedBy.join("، ")})؛ لم تُكتب (D272).`;
  return null;
};

const approvalsOrNull = (): ApprovalsFile | null => { try { return loadApprovals(); } catch { return null; } };

/**
 * البوابة الواحدة قبل أي كتابة لـ plan.json (src/plan/io.ts وsrc/plan/fromScenesFile.ts):
 * - المسودة مرفوضة دائمًا.
 * - خطة جديدة (لا plan.json قبلها) لحلقة لها ستوري بورد: تُفحص بـ storyboardPlanRefusal.
 *   الخطة القائمة يملكها المالك (تعديله وإعادة توليدها بالإبقاء على مشاهدها) فلا يُعاد فحصها هنا.
 */
export const planWriteRefusal = (scriptPath: string, o: { creating: boolean; plan: Pick<Plan, "chapters"> | "default"; approvals?: ApprovalsFile | null }): string | null => {
  const { channel, episode } = episodeOfScriptPath(scriptPath);
  if (isDraftScript(scriptPath)) return draftPlanRefusal(episode);
  if (!o.creating || !episode) return null;
  // D265/D272: حلقة التجارب لا تُنشأ خطتها بالمولِّد الافتراضي أبدًا (فتح صفحتها أنشأ doc-plate بلا صور، ٣٠ نوفمبر ٢٢:٣٩)
  if (o.plan === "default" && isTrialEpisode(scriptPath)) return trialPlanRefusal();
  const a = o.approvals === undefined ? approvalsOrNull() : o.approvals;
  return a ? storyboardPlanRefusal(episodeStoryboard(a, channel, episode), episode, o.plan) : null;
};

export const assertPlanWritable = (scriptPath: string, o: Parameters<typeof planWriteRefusal>[1]) => {
  const why = planWriteRefusal(scriptPath, o);
  if (why) throw new PlanBuildRefused(why);
};

/** ما يقوله الاستوديو حين لا خطة للحلقة بعد (القراءة لا تبني خطة) */
export const missingPlanReason = (scriptPath: string): string => {
  const { channel, episode } = episodeOfScriptPath(scriptPath);
  if (isDraftScript(scriptPath)) return draftPlanRefusal(episode);
  if (isTrialEpisode(scriptPath)) return trialPlanRefusal();
  const a = approvalsOrNull();
  const sb = a && episode ? episodeStoryboard(a, channel, episode) : null;
  const why = sb && episode ? storyboardPlanRefusal(sb, episode, "default") : null;
  return why ?? `لا خطة مشاهد للحلقة${episode ? ` ${episode}` : ""} بعد؛ فتح الصفحة لا يبني خطة، وتُبنى بقرار صريح بعد اعتماد السكريبت (D272).`;
};
