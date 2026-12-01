/**
 * D228 (قاعدة ثابتة من المالك، ٢٦ نوفمبر): «التصميم بالفهم والاختيار، لا بالنسخ».
 * لا يُبرمج ولا يُستعمل في الإنتاج قالب جديد (أو شكل جديد، أو لقطة جديدة داخل قالب) قبل أن يختار المالك نموذجه
 * من ستوري بورد أول ستة مشاهد (٢–٣ نماذج لكل مشهد) ويعتمده.
 *
 * السجل: templates/approvals.json.
 * - legacy: كل قالب ولقطة كانت في الإنتاج قبل D228 (لقطة مجمَّدة، لا يُضاف إليها شيء).
 * - templates: كل قالب أو لقطة بعد D228 بحالتها «مقترح» ← «معتمد من المالك»، مع سجل الاعتماد:
 *   من، ومتى، وأي نموذج، ومن أي ستوري بورد.
 *
 * المفتاح: معرّف القالب («reader-notebook»)، أو القالب ولقطته («horizon-shot/lib-term»).
 * البوابة (assertTemplatesApproved) في قلب رندر الحلقة (قبل التجميع): أي مشهد بمفتاح غير معتمد يوقف الرندر كله،
 * وكذلك المفتاح المجهول (لا في legacy ولا في السجل)، فلا يتسلل قالب لم يُسجَّل.
 */
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { projectRoot } from "../config/paths";
import type { Plan } from "./types";
import { endingsTemplateKeys } from "./endings";

export const PROPOSED = "مقترح";
export const OWNER_APPROVED = "معتمد من المالك";
export const OWNER_REJECTED = "مرفوض من المالك";

/**
 * D267: أسلوب رفضه المالك لقناة بعينها (مثل «حكايات الحارة» لبالإسلام و«السبورة المتصلة» لزبدة الكتب). الرفض فوق
 * legacy وفوق أي اعتماد: لا يُرندر بمفتاحه مشهد في تلك القناة، وتُعلَّم مقاطعه القديمة «مؤرشفة» في الاستوديو (لا تُحذف).
 */
export type TemplateRejection = { channel: string; nameAr: string; by: string; at: string; reason: string };

export type TemplateApproval = {
  status: typeof PROPOSED | typeof OWNER_APPROVED;
  channel: string;
  nameAr: string;
  /** مجلد الستوري بورد تحت ~/Desktop/للمراجعة/ستوري-بورد/ */
  storyboard?: string;
  /** النماذج المقترحة (مثل «مشهد-1-نموذج-أ») */
  variants?: string[];
  approval?: { by: string; at: string; variant: string; /** D280: نموذج ثانٍ لحالة بعينها (مثل «ليلٌ هادئ») */ also?: { variant: string; when: string }; note?: string };
};
export type ApprovalsFile = { version: 1; legacy: string[]; templates: Record<string, TemplateApproval>; rejected?: Record<string, TemplateRejection> };

export const approvalsPath = (root = projectRoot) => path.join(root, "templates", "approvals.json");

export const loadApprovals = (root = projectRoot): ApprovalsFile => {
  const raw = JSON.parse(readFileSync(approvalsPath(root), "utf8")) as ApprovalsFile;
  if (raw.version !== 1 || !Array.isArray(raw.legacy) || typeof raw.templates !== "object" || (raw.rejected !== undefined && (typeof raw.rejected !== "object" || Array.isArray(raw.rejected))))
    throw new Error("templates/approvals.json تالف.");
  return raw;
};

/**
 * مفاتيح المشهد: القالب، ثم القالب ولقطته إن وُجدت، ثم تخطيطه العمودي إن طلبه (D243 + D228: «القالب@portrait/التخطيط»،
 * مثل «horizon-shot@portrait/page»)؛ فلا يدخل تخطيط عمودي جديد الإنتاج قبل أن يعتمد المالك نموذجه من الستوري بورد.
 */
export const sceneTemplateKeys = (scene: { template: string; props?: Record<string, unknown> }): string[] => {
  const shot = typeof scene.props?.shot === "string" && scene.props.shot.trim() ? scene.props.shot.trim() : "";
  const layout = typeof scene.props?.portraitLayout === "string" && scene.props.portraitLayout.trim() ? scene.props.portraitLayout.trim() : "";
  const keys = shot ? [scene.template, `${scene.template}/${shot}`] : [scene.template];
  return layout ? [...keys, `${scene.template}@portrait/${layout}`] : keys;
};

/** D267: رفض المالك لهذا المفتاح في هذه القناة (أو لكل القنوات بـ "*")، أو null */
export const keyRejection = (a: ApprovalsFile, key: string, channel?: string): TemplateRejection | null => {
  const r = a.rejected?.[key];
  return r && (r.channel === "*" || !channel || r.channel === channel) ? r : null;
};

/** مشاهد الخطة بأسلوب رفضه المالك لقناتها (D267): لتعليم مقاطعها القديمة «مؤرشفة» ومنع رندرها */
export const rejectedScenes = (plan: Pick<Plan, "chapters"> & { channel?: string }, a: ApprovalsFile): { sceneId: string; key: string; nameAr: string }[] => {
  const out: { sceneId: string; key: string; nameAr: string }[] = [];
  for (const c of plan.chapters) for (const s of c.scenes) for (const key of sceneTemplateKeys(s as never)) {
    const r = keyRejection(a, key, plan.channel);
    if (r) { out.push({ sceneId: s.id, key, nameAr: r.nameAr }); break; }
  }
  return out;
};

/** هل المفتاح مسموح في الإنتاج: غير مرفوض لقناته (D267)، ثم قديم قبل D228، أو معتمد من المالك بسجل كامل */
export const keyApproved = (a: ApprovalsFile, key: string, channel?: string): boolean => {
  if (keyRejection(a, key, channel)) return false;
  if (a.legacy.includes(key)) return true;
  const t = a.templates[key];
  return Boolean(t && t.status === OWNER_APPROVED && t.approval?.by && t.approval.at && t.approval.variant);
};

export type Unapproved = { sceneId: string; key: string; status: string };
export const unapprovedScenes = (plan: Pick<Plan, "chapters"> & { channel?: string; endings?: Plan["endings"] }, a: ApprovalsFile): Unapproved[] => {
  const out: Unapproved[] = [];
  const statusOf = (key: string) => (keyRejection(a, key, plan.channel) ? OWNER_REJECTED : a.templates[key]?.status ?? "غير مسجَّل");
  for (const c of plan.chapters) for (const s of c.scenes) for (const key of sceneTemplateKeys(s as never))
    if (!keyApproved(a, key, plan.channel)) out.push({ sceneId: s.id, key, status: statusOf(key) });
  // D280: نهايات القناة لخطة مفعَّلة (البطاقة والختام والتذكير) قوالب كأي قالب: لا رندر قبل اعتماد المالك
  for (const key of endingsTemplateKeys(plan)) if (!keyApproved(a, key, plan.channel)) out.push({ sceneId: "نهايات القناة", key, status: statusOf(key) });
  return out;
};

/** بوابة الرندر (D228): لا يُرندر مشهد بقالب أو لقطة غير معتمدة من المالك */
export const assertTemplatesApproved = (plan: Pick<Plan, "chapters"> & { channel?: string; endings?: Plan["endings"] }, a: ApprovalsFile = loadApprovals()) => {
  const bad = unapprovedScenes(plan, a);
  if (bad.length) throw new Error(`D228: لا رندر بقالب غير معتمد من المالك. اعتمد النموذج من الستوري بورد أولًا:\n${bad.map((b) => `- ${b.sceneId}: ${b.key} (${b.status})`).join("\n")}`);
};

/** تسجيل قالب مقترح (قبل برمجته) */
export const proposeTemplate = (key: string, t: Omit<TemplateApproval, "status" | "approval">, root = projectRoot) => {
  const a = loadApprovals(root);
  if (a.legacy.includes(key)) throw new Error(`${key} قالب قائم قبل D228.`);
  if (a.templates[key]?.status === OWNER_APPROVED) throw new Error(`${key} معتمد بالفعل.`);
  a.templates[key] = { ...t, status: PROPOSED };
  save(a, root);
};

/** اعتماد المالك لنموذج (الاستوديو على جهازه أو أمر bal): من، ومتى، وأي نموذج */
export const approveTemplate = (key: string, variant: string, by = "المالك", root = projectRoot, now = new Date()) => {
  const a = loadApprovals(root);
  const t = a.templates[key];
  if (!t) throw new Error(`${key} غير مسجَّل قالبًا مقترحًا.`);
  if (!variant.trim()) throw new Error("حدّد النموذج المعتمد.");
  if (t.variants?.length && !t.variants.includes(variant)) throw new Error(`النموذج ${variant} ليس من نماذج ${key}: ${t.variants.join("، ")}`);
  a.templates[key] = { ...t, status: OWNER_APPROVED, approval: { by, at: now.toISOString(), variant } };
  save(a, root);
  return a.templates[key]!;
};

const save = (a: ApprovalsFile, root: string) => {
  const f = approvalsPath(root), tmp = `${f}.tmp`;
  writeFileSync(tmp, JSON.stringify(a, null, 2) + "\n");
  renameSync(tmp, f);
};
