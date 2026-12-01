/**
 * D284 (البلاغ نفسه: بعد إعادة تشغيل الماك ضاع «الطابور المخطط»): خطة طابور الويندوز محفوظة على قرص الماك.
 *
 * ما في `render-queue/jobs` على المجلد المشترك يبقى بعد إعادة التشغيل. الذي ضاع هو ما كان ينتظر شرطًا ولم يُرسل بعد
 * («Master 002 فور اعتماد المالك للتجميع»، «دقائق زبدة 001 بعد دمج الإصلاح»، «مشهدا 006 بعد الإصلاح»، «العمودية احتياطًا»)،
 * وكان في ذاكرة الجلسة وحدها. الآن كل بند في `out/worker-studio/queue-plan.json` في جذر المستودع (محلي، لا يُرفع)،
 * وخادم الاستوديو يمر عليه كل دقيقة (`runQueuePlan`):
 *
 *   - لا شيء والمجلد المشترك لا يرد (shareReach بمهلة ١٠ ث).
 *   - البند يُرسل حين تتحقق شروطه كلها: التجميع/المشاهد/Master معتمد في السجل الموقَّع (قراءة `summarizeSceneProduction`
 *     وحدها)، أو commit داخل HEAD (`git merge-base --is-ancestor`، أي دُمج وسُحب إلى هذا الماك).
 *   - البند الاحتياطي (`backup: true`) لا يُرسل إلا والطابور فارغ (لا مهمة تنتظر ولا تجري)، وواحد في كل دورة.
 *   - الإرسال بالدوال القائمة نفسها حرفيًا (worker-submit-scenes/assembly/prefinal/master/vertical وقص الشورتس
 *     وworker-trial-minute بلا صوت)، فكل بوابة كما هي (D213، المحرر D234، السجل، القوالب D228، الـcommit المدفوع، Master…).
 *     الرفض يُحفظ سببه العربي ويُعاد بعد ١٠ دقائق؛ «لم يُحفظ بعد في main» انتظار لا رفض.
 *   - لا اعتماد ولا تخطي بوابة ولا صوت مدفوع ولا رندر على الماك؛ والنتيجة تُسجَّل في البند.
 *
 * الأمر: `npx bal queue-plan list|add|remove|run`، والخطة تظهر في `npx bal worker-status` تحت الجاري والتالي.
 */
import path from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { projectRoot } from "../../config/paths";
import { writeJsonAtomic, pendingJobs, queuePaths } from "./protocol";
import { shareReach, shareReachMessage } from "./shareReach";
import { git } from "./git";

export const PLAN_ACTIONS = ["scenes", "assembly", "prefinal", "master", "vertical", "shorts", "trial-minute"] as const;
export type PlanAction = (typeof PLAN_ACTIONS)[number];
export const PLAN_CONDITIONS = ["scenes-approved", "assembly-approved", "master-approved", "merged"] as const;
export type PlanCondition =
  | { type: "scenes-approved" } | { type: "assembly-approved" } | { type: "master-approved" }
  | { type: "merged"; commit: string };

export type QueuePlanEntry = {
  id: string;
  channel: string;
  /** الحلقة (كل الأفعال عدا الدقيقة التجريبية) */
  episode?: string;
  action: PlanAction;
  scenes?: string[];
  short?: number;
  /** الدقيقة التجريبية: القالب والوسم ومجلدها على الماك (صامتة دائمًا: لا صوت من الخطة) */
  template?: string; tag?: string; out?: string;
  conditions: PlanCondition[];
  /** الأصغر أولًا */
  order: number;
  /** احتياطي: لا يُرسل إلا والطابور فارغ */
  backup: boolean;
  note?: string;
  addedAt: string;
  status: "waiting" | "submitted";
  /** لماذا لم يُرسل بعد (آخر دورة) */
  waiting?: { at: string; reason: string };
  /** آخر رفض من بوابة أو خطأ؛ يُعاد بعد RETRY_AFTER_MS */
  lastError?: { at: string; reason: string };
  submitted?: { at: string; jobs: string[]; message: string };
};
export type QueuePlan = { version: 1; entries: QueuePlanEntry[] };

export const QUEUE_PLAN_TICK_MS = 60_000;
export const RETRY_AFTER_MS = 10 * 60_000;

export const queuePlanFile = (root = projectRoot) => path.join(root, "out", "worker-studio", "queue-plan.json");

export const readQueuePlan = async (file = queuePlanFile()): Promise<QueuePlan> => {
  try {
    const raw = JSON.parse(await readFile(file, "utf8")) as QueuePlan;
    if (raw?.version === 1 && Array.isArray(raw.entries)) return raw;
  } catch { /* لا خطة بعد */ }
  return { version: 1, entries: [] };
};
export const writeQueuePlan = async (plan: QueuePlan, file = queuePlanFile()) => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeJsonAtomic(file, plan);
};

const EP = /^\d{3}$/;
const SHA = /^[0-9a-f]{7,40}$/;

/** يقرأ شرطًا من سطر الأوامر: «assembly-approved» أو «merged:<commit>» */
export const parseCondition = (raw: string): PlanCondition => {
  const [type, arg] = raw.split(":", 2);
  if (type === "merged") {
    const commit = (arg ?? "").trim().toLowerCase();
    if (!SHA.test(commit)) throw new Error(`الشرط merged:<commit> يحتاج بصمة commit (٧–٤٠ خانة)، لا «${arg ?? ""}».`);
    return { type: "merged", commit };
  }
  if (type === "scenes-approved" || type === "assembly-approved" || type === "master-approved") return { type };
  throw new Error(`شرط غير معروف «${raw}». المتاح: ${PLAN_CONDITIONS.map((c) => (c === "merged" ? "merged:<commit>" : c)).join("، ")}.`);
};

export const conditionLabel = (c: PlanCondition): string => {
  switch (c.type) {
    case "scenes-approved": return "بعد اعتماد كل المشاهد";
    case "assembly-approved": return "بعد اعتماد المالك للتجميع";
    case "master-approved": return "بعد اعتماد المالك لـMaster";
    case "merged": return `بعد دمج ${c.commit.slice(0, 8)} وسحبه إلى هذا الماك`;
  }
};
const ACTION_LABEL: Record<PlanAction, string> = {
  scenes: "مشاهد", assembly: "التجميع", prefinal: "نسخة قبل النهائية", master: "Master 4K", vertical: "النسخة العمودية", shorts: "قص الشورتس",
  "trial-minute": "دقيقة تجريبية صامتة",
};
export const entryLabel = (e: QueuePlanEntry): string => {
  const what = e.action === "trial-minute" ? `${ACTION_LABEL[e.action]} ${e.template} (${e.tag})`
    : `${ACTION_LABEL[e.action]}${e.scenes?.length ? ` ${e.scenes.join("، ")}` : ""}${e.short !== undefined ? ` ${e.short}` : ""}`;
  return `${e.channel}${e.episode ? ` ${e.episode}` : ""}: ${what}`;
};

export type NewEntry = Omit<QueuePlanEntry, "id" | "addedAt" | "status" | "order" | "backup" | "conditions"> & {
  order?: number; backup?: boolean; conditions?: PlanCondition[];
};

/** يتحقق من بند جديد (قبل الحفظ؛ البوابات نفسها عند الإرسال) */
export const validateEntry = (e: NewEntry): string[] => {
  const why: string[] = [];
  if (!(PLAN_ACTIONS as readonly string[]).includes(e.action)) why.push(`الفعل «${e.action}» غير معروف (${PLAN_ACTIONS.join("، ")}).`);
  if (!/^[a-z0-9-]+$/.test(e.channel ?? "")) why.push("القناة غير صالحة.");
  if (e.action === "trial-minute") {
    if (!e.template || !e.tag || !e.out) why.push("الدقيقة التجريبية تحتاج --template و--tag و--out.");
    if (e.tag && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.tag) || e.tag.length > 40)) why.push("وسم التجربة: حروف لاتينية صغيرة وأرقام وشرطات.");
  } else if (!e.episode || !EP.test(e.episode)) why.push("رقم الحلقة من ثلاث خانات مطلوب.");
  if (e.scenes?.length && e.action !== "scenes") why.push("--scenes مع فعل scenes وحده.");
  if (e.short !== undefined && (e.action !== "shorts" || !Number.isInteger(e.short) || e.short < 1)) why.push("--short رقم شورت صحيح مع فعل shorts وحده.");
  return why;
};

export const addPlanEntry = async (e: NewEntry, o: { file?: string; now?: Date } = {}): Promise<QueuePlanEntry> => {
  const why = validateEntry(e);
  if (why.length) throw new Error(why.join(" "));
  const plan = await readQueuePlan(o.file);
  const n = plan.entries.reduce((m, x) => Math.max(m, Number(x.id.replace(/^p/, "")) || 0), 0) + 1;
  const entry: QueuePlanEntry = {
    ...e, id: `p${n}`, conditions: e.conditions ?? [], backup: Boolean(e.backup),
    order: e.order ?? (plan.entries.reduce((m, x) => Math.max(m, x.order), 0) + 10),
    addedAt: (o.now ?? new Date()).toISOString(), status: "waiting",
  };
  plan.entries.push(entry);
  await writeQueuePlan(plan, o.file);
  return entry;
};

export const removePlanEntry = async (id: string, o: { file?: string } = {}): Promise<QueuePlanEntry> => {
  const plan = await readQueuePlan(o.file);
  const e = plan.entries.find((x) => x.id === id);
  if (!e) throw new Error(`لا بند ${id} في الخطة.`);
  await writeQueuePlan({ ...plan, entries: plan.entries.filter((x) => x.id !== id) }, o.file);
  return e;
};

/** ترتيب المرور: غير الاحتياطي أولًا، ثم order، ثم الأقدم */
export const orderedWaiting = (plan: QueuePlan) =>
  plan.entries.filter((e) => e.status === "waiting")
    .sort((a, b) => Number(a.backup) - Number(b.backup) || a.order - b.order || a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id));

/* ── الدورة ── */

export type SubmitResult = { jobs: string[]; message: string };
export type QueuePlanDeps = {
  /** القناة للبند (runWithChannel) */
  withChannel: <T>(channel: string, fn: () => Promise<T>) => Promise<T>;
  /** null إن تحقق الشرط، وإلا سبب الانتظار */
  check: (e: QueuePlanEntry, c: PlanCondition) => Promise<string | null>;
  submit: (e: QueuePlanEntry, share: string) => Promise<SubmitResult>;
  /** الطابور فارغ: لا مهمة تنتظر ولا تجري */
  queueEmpty: (share: string) => Promise<boolean>;
  connected: (share: string) => Promise<{ ok: boolean; message: string }>;
};

export const isNotSavedYet = (e: unknown) => Boolean(e && typeof e === "object" && (e as { code?: unknown }).code === "NOT_SAVED_YET");

export type RoundRow = { id: string; outcome: "submitted" | "waiting" | "refused" | "retry-later"; message: string };
export type QueuePlanRound = { ran: boolean; reason?: string; rows: RoundRow[] };

/**
 * دورة واحدة على الخطة. لا تلمس المجلد المشترك إن لم يرد؛ ولا تكتب إلا البنود التي مرت عليها (فلا تمحو ما أضافه الأمر
 * أثناءها).
 */
export const runQueuePlan = async (o: { share: string; file?: string; now?: () => Date; deps?: Partial<QueuePlanDeps>; log?: (m: string) => void }): Promise<QueuePlanRound> => {
  const deps: QueuePlanDeps = { ...defaultQueuePlanDeps(), ...o.deps };
  const now = o.now ?? (() => new Date());
  const log = o.log ?? (() => {});
  const plan = await readQueuePlan(o.file);
  const waiting = orderedWaiting(plan);
  if (!waiting.length) return { ran: false, reason: "لا بنود تنتظر.", rows: [] };
  const reach = await deps.connected(o.share);
  if (!reach.ok) return { ran: false, reason: reach.message, rows: [] };
  const updates = new Map<string, Partial<QueuePlanEntry>>();
  const rows: RoundRow[] = [];
  let empty: boolean | null = null;
  const at = () => now().toISOString();
  for (const e of waiting) {
    if (e.lastError && now().getTime() - Date.parse(e.lastError.at) < RETRY_AFTER_MS) {
      rows.push({ id: e.id, outcome: "retry-later", message: e.lastError.reason });
      continue;
    }
    try {
      const reason = await deps.withChannel(e.channel, async () => {
        for (const c of e.conditions) { const r = await deps.check(e, c); if (r) return r; }
        return null;
      });
      if (reason) {
        updates.set(e.id, { waiting: { at: at(), reason } });
        rows.push({ id: e.id, outcome: "waiting", message: reason });
        continue;
      }
      if (e.backup) {
        empty ??= await deps.queueEmpty(o.share);
        if (!empty) {
          const r = "احتياطي: يُرسل حين يفرغ طابور الويندوز.";
          updates.set(e.id, { waiting: { at: at(), reason: r } });
          rows.push({ id: e.id, outcome: "waiting", message: r });
          continue;
        }
      }
      const res = await deps.withChannel(e.channel, () => deps.submit(e, o.share));
      updates.set(e.id, { status: "submitted", submitted: { at: at(), ...res }, waiting: undefined, lastError: undefined });
      rows.push({ id: e.id, outcome: "submitted", message: res.message });
      log(`خطة الطابور ${e.id} (${entryLabel(e)}): ${res.message}`);
      if (e.backup) empty = false; // احتياطي واحد في كل دورة
    } catch (error) {
      const reason = (error as Error).message;
      if (isNotSavedYet(error)) {
        updates.set(e.id, { waiting: { at: at(), reason: `ينتظر حفظ التعديلات في main: ${reason}` } });
        rows.push({ id: e.id, outcome: "waiting", message: reason });
      } else {
        updates.set(e.id, { lastError: { at: at(), reason }, waiting: undefined });
        rows.push({ id: e.id, outcome: "refused", message: reason });
        log(`خطة الطابور ${e.id} (${entryLabel(e)}) لم يُرسل: ${reason}`);
      }
    }
  }
  if (updates.size) {
    const fresh = await readQueuePlan(o.file);
    fresh.entries = fresh.entries.map((x) => {
      const u = updates.get(x.id);
      if (!u || x.status !== "waiting") return x;
      const merged = { ...x, ...u };
      for (const k of Object.keys(merged) as (keyof QueuePlanEntry)[]) if (merged[k] === undefined) delete merged[k];
      return merged;
    });
    await writeQueuePlan(fresh, o.file);
  }
  return { ran: true, rows };
};

/* ── الأدوات القائمة نفسها ── */

export const defaultQueuePlanDeps = (): QueuePlanDeps => ({
  withChannel: async (channel, fn) => (await import("../../channel")).runWithChannel(channel, fn),
  check: async (e, c) => {
    if (c.type === "merged") {
      const r = await git(projectRoot, ["merge-base", "--is-ancestor", c.commit, "HEAD"], 20_000);
      return r.code === 0 ? null : `ينتظر دمج ${c.commit.slice(0, 8)} في main وسحبه إلى هذا الماك.`;
    }
    if (!e.episode) return "لا حلقة للشرط.";
    const { summarizeSceneProduction } = await import("../../studio/sceneService");
    const s = await summarizeSceneProduction(e.episode);
    const ok = c.type === "scenes-approved" ? s.canAssemble : c.type === "assembly-approved" ? s.assemblyApproved : s.masterApproved;
    return ok ? null : `ينتظر ${conditionLabel(c).replace(/^بعد /, "")} في السجل الموقَّع.`;
  },
  submit: (e, share) => submitPlanEntry(e, share),
  queueEmpty: async (share) => {
    const { readdir } = await import("node:fs/promises");
    if ((await pendingJobs(share)).length) return false;
    const running = await readdir(queuePaths(share).running).catch(() => [] as string[]);
    return !running.some((x) => x.endsWith(".json") && !x.endsWith(".progress.json"));
  },
  connected: async (share) => {
    const r = await shareReach(share);
    return { ok: r.state === "connected", message: shareReachMessage(r) };
  },
});

/** يرسل بندًا بالدالة القائمة نفسها التي يستدعيها الأمر المقابل (داخل قناة البند) */
export const submitPlanEntry = async (e: QueuePlanEntry, share: string): Promise<SubmitResult> => {
  const S = await import("./studioJobs");
  if (e.action === "trial-minute") {
    const { submitTrialMinute } = await import("./macJobs");
    const rec = await submitTrialMinute(share, { template: e.template!, tag: e.tag!, outDir: path.resolve(e.out!) });
    return { jobs: rec.jobs.map((j) => j.id), message: `أُرسلت الدقيقة التجريبية ${rec.tag} (${rec.jobs.length} مهمة).` };
  }
  const ep = e.episode!;
  // D213: لا رندر لحلقة «مسودة» ولا في قناة مجمّدة (كما assertProducible في الأوامر)
  const { productionBlockFor } = await import("../../studio/stockStore");
  const { resolveScriptPath } = await import("../../script/episodes");
  const blocked = await productionBlockFor(e.channel, await resolveScriptPath(ep));
  if (blocked) throw new Error(blocked);
  switch (e.action) {
    case "scenes": {
      const r = await S.submitStudioScenes(ep, share, { scenes: e.scenes?.length ? e.scenes : undefined });
      return { jobs: [...r.sent, ...r.existing], message: `أُرسل ${r.sent.length} مشهدًا (والموجود من قبل ${r.existing.length}).` };
    }
    case "assembly": case "prefinal": {
      const r = await S.submitStudioJoin(e.action, ep, share);
      return { jobs: [r.id], message: `${r.fresh ? "أُرسل" : "موجود من قبل"}: ${ACTION_LABEL[e.action]} ${r.id}.` };
    }
    case "master": {
      const r = await S.submitStudioMaster(ep, share);
      return { jobs: [r.id], message: `${r.fresh ? "أُرسل" : "موجود من قبل"}: Master 4K ${r.id}.` };
    }
    case "vertical": {
      const r = await S.submitStudioVertical(ep, share);
      return { jobs: [r.id], message: `${r.fresh ? "أُرسلت" : "موجودة من قبل"}: النسخة العمودية ${r.id}.` };
    }
    case "shorts": {
      const r = await S.submitVerticalShorts(ep, share, { only: e.short });
      return { jobs: [...r.sent, ...r.existing], message: `أُرسل ${r.sent.length} قص شورت (والموجود من قبل ${r.existing.length}).` };
    }
  }
  throw new Error(`فعل غير معروف: ${e.action}`);
};

/** أسطر الخطة لتقرير worker-status: المنتظر بترتيبه وسببه، وآخر ما أُرسل */
export const planLines = (plan: QueuePlan, o: { recent?: number } = {}): string[] => {
  const waiting = orderedWaiting(plan);
  const sent = plan.entries.filter((e) => e.status === "submitted").sort((a, b) => (b.submitted?.at ?? "").localeCompare(a.submitted?.at ?? "")).slice(0, o.recent ?? 3);
  if (!waiting.length && !sent.length) return ["خطة الطابور على الماك: فارغة (npx bal queue-plan add …)."];
  const lines = [`خطة الطابور على الماك: ${waiting.length} ${waiting.length === 1 ? "بند ينتظر" : "بنود تنتظر"}.`];
  for (const e of waiting) {
    const cond = e.conditions.length ? e.conditions.map(conditionLabel).join(" و") : "بلا شرط";
    const why = e.lastError ? `آخر رفض: ${e.lastError.reason}` : e.waiting?.reason ?? "";
    lines.push(`  ${e.id}${e.backup ? " (احتياطي)" : ""} · ${entryLabel(e)} · ${cond}${why ? ` — ${why}` : ""}`);
  }
  for (const e of sent) lines.push(`  ✓ ${e.id} · ${entryLabel(e)} · أُرسل ${e.submitted!.at.slice(0, 16)}: ${e.submitted!.jobs.join("، ")}`);
  return lines;
};
