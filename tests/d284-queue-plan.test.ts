/**
 * D284 (٣): خطة طابور الويندوز محفوظة على قرص الماك (out/worker-studio/queue-plan.json) فلا تضيع بإعادة التشغيل.
 * يُرسل البند حين تتحقق شروطه والمجلد يرد، بالدوال القائمة نفسها (فكل بوابة كما هي)، والاحتياطي حين يفرغ الطابور وحده.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  addPlanEntry, defaultQueuePlanDeps, parseCondition, planLines, queuePlanFile, readQueuePlan, removePlanEntry, runQueuePlan,
  RETRY_AFTER_MS, validateEntry, type QueuePlanDeps, type QueuePlanEntry, type SubmitResult,
} from "../src/render/worker/queuePlan";
import { headCommit } from "../src/render/worker/git";
import { projectRoot } from "../src/config/paths";

const base = mkdtempSync(path.join(os.tmpdir(), "d284-plan-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const fresh = () => path.join(base, `d${++n}`, "out", "worker-studio", "queue-plan.json");

const fakeDeps = (o: {
  connected?: boolean; met?: (e: QueuePlanEntry) => string | null; empty?: boolean; submit?: (e: QueuePlanEntry) => SubmitResult;
} = {}) => {
  const submitted: string[] = [];
  const deps: Partial<QueuePlanDeps> = {
    withChannel: async (_c, fn) => fn(),
    connected: async () => ({ ok: o.connected ?? true, message: "الويندوز مش متصل: …" }),
    check: async (e) => o.met?.(e) ?? null,
    queueEmpty: async () => o.empty ?? false,
    submit: async (e) => { submitted.push(e.id); return o.submit?.(e) ?? { jobs: [`job-${e.id}`], message: `أُرسل ${e.id}` }; },
  };
  return { deps, submitted };
};

describe("D284: الخطة على القرص", () => {
  it("الملف في out/worker-studio في جذر المستودع (محلي؛ out/ خارج Git)", () => {
    expect(queuePlanFile("/repo")).toBe(path.join("/repo", "out", "worker-studio", "queue-plan.json"));
    const gi = readFileSync(path.join(projectRoot, ".gitignore"), "utf8");
    expect(gi).toMatch(/^out\/$/m);
  });

  it("إضافة وحذف وترقيم وتحقق، والشروط من سطر الأوامر", async () => {
    const file = fresh();
    const a = await addPlanEntry({ channel: "dafatir-alzaman", episode: "002", action: "master", conditions: [parseCondition("assembly-approved")] }, { file });
    const b = await addPlanEntry({ channel: "dafatir-alzaman", episode: "002", action: "vertical", backup: true }, { file });
    expect([a.id, b.id]).toEqual(["p1", "p2"]);
    expect(b.order).toBeGreaterThan(a.order);
    expect((await readQueuePlan(file)).entries.map((e) => e.status)).toEqual(["waiting", "waiting"]);
    await removePlanEntry("p1", { file });
    expect((await readQueuePlan(file)).entries.map((e) => e.id)).toEqual(["p2"]);
    expect((await addPlanEntry({ channel: "x", episode: "003", action: "scenes", scenes: ["c1-s13", "c1-s14"] }, { file })).id).toBe("p3");
    await expect(removePlanEntry("p9", { file })).rejects.toThrow(/لا بند p9/);
    await expect(addPlanEntry({ channel: "x", action: "master" }, { file })).rejects.toThrow(/رقم الحلقة/);
    expect(validateEntry({ channel: "zubdat-alkutub", action: "trial-minute", template: "zubdat-real-scenes" })).toEqual([expect.stringMatching(/--tag و--out/)]);
    expect(validateEntry({ channel: "x", episode: "001", action: "master", scenes: ["a"] })).toEqual([expect.stringMatching(/--scenes/)]);
    expect(parseCondition("merged:ABCDEF1")).toEqual({ type: "merged", commit: "abcdef1" });
    expect(() => parseCondition("merged:zz")).toThrow(/بصمة commit/);
    expect(() => parseCondition("owner-says-so")).toThrow(/شرط غير معروف/);
  });
});

describe("D284: دورة الخطة", () => {
  it("المجلد لا يرد: لا شيء يُرسل ولا يُكتب", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "c", episode: "001", action: "master" }, { file });
    const before = readFileSync(file, "utf8");
    const { deps, submitted } = fakeDeps({ connected: false });
    const r = await runQueuePlan({ share: "/s", file, deps });
    expect(r).toMatchObject({ ran: false, reason: expect.stringMatching(/الويندوز مش متصل/) });
    expect(submitted).toEqual([]);
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("الشرط لم يتحقق: ينتظر بسببه؛ تحقق: يُرسل مرة واحدة ويُسجَّل", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "c", episode: "002", action: "master", conditions: [{ type: "assembly-approved" }] }, { file });
    let approved = false;
    const { deps, submitted } = fakeDeps({ met: () => (approved ? null : "ينتظر اعتماد المالك للتجميع في السجل الموقَّع.") });
    await runQueuePlan({ share: "/s", file, deps });
    let e = (await readQueuePlan(file)).entries[0]!;
    expect(e.status).toBe("waiting");
    expect(e.waiting?.reason).toMatch(/اعتماد المالك للتجميع/);
    expect(submitted).toEqual([]);
    approved = true;
    await runQueuePlan({ share: "/s", file, deps });
    await runQueuePlan({ share: "/s", file, deps });
    e = (await readQueuePlan(file)).entries[0]!;
    expect(e.status).toBe("submitted");
    expect(e.submitted).toMatchObject({ jobs: ["job-p1"] });
    expect(e.waiting).toBeUndefined();
    expect(submitted).toEqual(["p1"]);
  });

  it("الاحتياطي لا يُرسل إلا والطابور فارغ، وواحد في كل دورة، وبعد غير الاحتياطي", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "c", episode: "002", action: "vertical", backup: true, order: 1 }, { file });
    await addPlanEntry({ channel: "c", episode: "003", action: "vertical", backup: true, order: 2 }, { file });
    await addPlanEntry({ channel: "c", episode: "006", action: "scenes", scenes: ["c1-s13"], order: 50 }, { file });
    const busy = fakeDeps({ empty: false });
    await runQueuePlan({ share: "/s", file, deps: busy.deps });
    expect(busy.submitted).toEqual(["p3"]);
    expect((await readQueuePlan(file)).entries.find((e) => e.id === "p1")?.waiting?.reason).toMatch(/احتياطي/);
    const idle = fakeDeps({ empty: true });
    await runQueuePlan({ share: "/s", file, deps: idle.deps });
    expect(idle.submitted).toEqual(["p1"]);
    await runQueuePlan({ share: "/s", file, deps: idle.deps });
    expect(idle.submitted).toEqual(["p1", "p2"]);
  });

  it("رفض البوابة يُحفظ ويُعاد بعد ١٠ دقائق؛ «لم يُحفظ بعد» انتظار لا رفض", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "c", episode: "002", action: "master" }, { file });
    await addPlanEntry({ channel: "c", episode: "006", action: "scenes" }, { file });
    let t = Date.parse("2026-12-01T10:00:00Z");
    const now = () => new Date(t);
    const gate = Object.assign(new Error("Approve the assembled episode and its scene transitions before the Master."), {});
    const notSaved = Object.assign(new Error("ملفات الحلقة تختلف عن آخر commit"), { code: "NOT_SAVED_YET" });
    let attempts = 0;
    const deps: Partial<QueuePlanDeps> = {
      ...fakeDeps().deps,
      submit: async (e) => { attempts++; throw e.id === "p1" ? gate : notSaved; },
    };
    const r1 = await runQueuePlan({ share: "/s", file, now, deps });
    expect(r1.rows.map((x) => x.outcome)).toEqual(["refused", "waiting"]);
    let plan = await readQueuePlan(file);
    expect(plan.entries[0]!.lastError?.reason).toMatch(/before the Master/);
    expect(plan.entries[1]!.lastError).toBeUndefined();
    expect(plan.entries[1]!.waiting?.reason).toMatch(/ينتظر حفظ التعديلات في main/);
    t += 60_000;
    const r2 = await runQueuePlan({ share: "/s", file, now, deps });
    expect(r2.rows.map((x) => x.outcome)).toEqual(["retry-later", "waiting"]);
    expect(attempts).toBe(3);
    t += RETRY_AFTER_MS;
    await runQueuePlan({ share: "/s", file, now, deps });
    expect(attempts).toBe(5);
    plan = await readQueuePlan(file);
    expect(plan.entries.every((e) => e.status === "waiting")).toBe(true);
  });

  it("بند أُضيف أثناء الدورة لا يضيع", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "c", episode: "002", action: "master" }, { file });
    const { deps } = fakeDeps({ submit: () => ({ jobs: ["j"], message: "ok" }) });
    const slow: Partial<QueuePlanDeps> = {
      ...deps,
      submit: async (e) => { await addPlanEntry({ channel: "c", episode: "009", action: "assembly" }, { file }); return deps.submit!(e, "/s"); },
    };
    await runQueuePlan({ share: "/s", file, deps: slow });
    const plan = await readQueuePlan(file);
    expect(plan.entries.map((e) => [e.id, e.status])).toEqual([["p1", "submitted"], ["p2", "waiting"]]);
  });

  it("الشرط merged: commit داخل HEAD على هذا الماك (git merge-base --is-ancestor)", async () => {
    const d = defaultQueuePlanDeps();
    const e = { id: "p1", channel: "c", action: "master", episode: "001", conditions: [], order: 1, backup: false, addedAt: "", status: "waiting" } as QueuePlanEntry;
    expect(await d.check(e, { type: "merged", commit: await headCommit(projectRoot) })).toBeNull();
    expect(await d.check(e, { type: "merged", commit: "0123456789abcdef0123456789abcdef01234567" })).toMatch(/ينتظر دمج 01234567/);
  });

  it("سطور worker-status: المنتظر بشرطه وسببه، وآخر ما أُرسل", async () => {
    const file = fresh();
    await addPlanEntry({ channel: "dafatir-alzaman", episode: "002", action: "master", conditions: [{ type: "assembly-approved" }] }, { file });
    await addPlanEntry({ channel: "zubdat-alkutub", action: "trial-minute", template: "zubdat-real-scenes", tag: "zubdat-001-minute", out: "/tmp/m",
      conditions: [{ type: "merged", commit: "abcdef12" }] }, { file });
    await addPlanEntry({ channel: "dafatir-alzaman", episode: "002", action: "vertical", backup: true }, { file });
    const lines = planLines(await readQueuePlan(file));
    expect(lines[0]).toMatch(/٣|3/);
    expect(lines.join("\n")).toMatch(/p1 · dafatir-alzaman 002: Master 4K · بعد اعتماد المالك للتجميع/);
    expect(lines.join("\n")).toMatch(/p2 · zubdat-alkutub: دقيقة تجريبية صامتة zubdat-real-scenes \(zubdat-001-minute\) · بعد دمج abcdef12/);
    expect(lines.join("\n")).toMatch(/p3 \(احتياطي\)/);
    expect(planLines({ version: 1, entries: [] })[0]).toMatch(/فارغة/);
  });

  it("الإرسال بالدوال القائمة وحدها: لا اعتماد ولا صوت ولا رندر في الوحدة", () => {
    const src = readFileSync(path.join(projectRoot, "src", "render", "worker", "queuePlan.ts"), "utf8");
    for (const f of ["submitStudioScenes", "submitStudioJoin", "submitStudioMaster", "submitStudioVertical", "submitVerticalShorts", "submitTrialMinute", "productionBlockFor"])
      expect(src).toContain(f);
    expect(src).not.toMatch(/decideSceneProduction|approve-|elevenLabs|generateMinuteVoice|voice: true|renderComposition|consumeMacRenderPermit/);
  });
});
