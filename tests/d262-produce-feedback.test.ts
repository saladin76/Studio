/**
 * D262: «أنتج هذا المشهد» على الماك لا يمر بلا أثر: يُرسل الآن، أو تُحفظ النية حتى تُحفظ التعديلات في main ثم يُرسل وحده،
 * أو يقال سبب الرفض. ولكل مشهد مرسل حالة حية من الطابور نفسه: ينتظر الحفظ ← في الطابور (رقمه) ← يُرندر N٪ ← يُستلم
 * ← وصل للمراجعة / فشل بسببه. والحلقة الخفيفة في الخادم تراقب ما في الطريق وحده.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  produceIntentFile, produceSceneNowOrWhenSaved, readProduceIntents, retryProduceIntents, sceneWorkerStatus, waitingForSaveMessage,
  READY_SHOWN_MS, type SentResult,
} from "../src/studio/sceneWorkerProgress";
import { assertCommitMatchesWorkingTree, isNotSavedYetError, NOT_SAVED_YET } from "../src/render/worker/macSide";
import { studioDir, type StudioIndex } from "../src/render/worker/studioJobs";
import { queuePaths } from "../src/render/worker/protocol";
import { createSceneWorkerLoop } from "../app/server/sceneWorkerLoop";

const notSaved = () => Object.assign(new Error("ملفات الحلقة أو الكود تختلف عن آخر commit"), { code: NOT_SAVED_YET });
const sent = (sceneId: string): SentResult => ({ ok: true, queued: true, sceneId, job: `balislam-984-scene-${sceneId}-0123456789ab`, fresh: true, commit: "cccccccc", message: "أُرسل المشهد إلى جهاز الرندر (الويندوز)…" });

let dir = "";
let scriptPath = "";
let share = "";
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "d262-"));
  const ep = path.join(dir, "episodes", "984-x");
  await mkdir(ep, { recursive: true });
  scriptPath = path.join(ep, "script.md");
  await writeFile(scriptPath, "---\n---\n");
  share = path.join(dir, "share");
  for (const d of Object.values(queuePaths(share))) if (!d.endsWith(".lock")) await mkdir(d, { recursive: true });
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe("D262: النية تنتظر الحفظ ثم تُرسل وحدها", () => {
  it("«لم يُحفظ بعد» علامته NOT_SAVED_YET من assertCommitMatchesWorkingTree نفسها (ملف معدّل، ثم commit غير مدفوع)", async () => {
    const sh = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, stdio: "pipe" }).toString();
    const remote = mkdtempSync(path.join(dir, "remote-"));
    sh(remote, "init", "-q", "--bare");
    const repo = mkdtempSync(path.join(dir, "repo-"));
    sh(repo, "init", "-q", "-b", "main");
    sh(repo, "config", "user.email", "t@t"); sh(repo, "config", "user.name", "t");
    const ep = path.join(repo, "channels", "c1", "episodes", "001-x");
    mkdirSync(ep, { recursive: true });
    writeFileSync(path.join(ep, "plan.json"), "{}");
    sh(repo, "add", "."); sh(repo, "commit", "-qm", "init");
    sh(repo, "remote", "add", "origin", remote); sh(repo, "push", "-q", "origin", "main");
    writeFileSync(path.join(ep, "plan.json"), "{\"pron\":1}");
    const e1 = await assertCommitMatchesWorkingTree(repo, "c1", "001-x").catch((e) => e);
    expect(isNotSavedYetError(e1)).toBe(true);
    sh(repo, "commit", "-qam", "edit");
    const e2 = await assertCommitMatchesWorkingTree(repo, "c1", "001-x").catch((e) => e);
    expect(isNotSavedYetError(e2)).toBe(true);
    expect((e2 as Error).message).toMatch(/غير موجود على GitHub بعد/);
    sh(repo, "push", "-q", "origin", "main");
    await expect(assertCommitMatchesWorkingTree(repo, "c1", "001-x")).resolves.toMatch(/^[0-9a-f]{40}$/);
    expect(isNotSavedYetError(new Error("بوابة المحرر"))).toBe(false);
  });

  it("الضغطة قبل الحفظ: رد فوري «ينتظر حفظ تعديلاتك…» ونية محفوظة؛ والإرسال الناجح يمحوها", async () => {
    const r = await produceSceneNowOrWhenSaved("984", scriptPath, "c1-s3", { send: async () => { throw notSaved(); }, sync: () => ({ state: "saving", message: "يحفظ…" }), now: () => new Date("2026-11-30T10:00:00Z") });
    expect(r).toMatchObject({ ok: true, queued: false, waiting: "save", sceneId: "c1-s3" });
    expect(r.message).toMatch(/^ينتظر حفظ تعديلاتك في المستودع \(يحفظ الآن…\)/);
    expect(r.message).toMatch(/فلا تضغط مرة أخرى/);
    expect(await readProduceIntents(scriptPath)).toEqual({ "c1-s3": { requestedAt: "2026-11-30T10:00:00.000Z", lastTriedAt: "2026-11-30T10:00:00.000Z" } });
    expect(produceIntentFile(scriptPath)).toBe(path.join(studioDir(scriptPath), "produce-intents.json"));
    const ok = await produceSceneNowOrWhenSaved("984", scriptPath, "c1-s3", { send: async (_, id) => sent(id) });
    expect(ok).toMatchObject({ queued: true, sceneId: "c1-s3" });
    expect(await readProduceIntents(scriptPath)).toEqual({});
  });

  it("أي رفض آخر يُرمى برسالته كما هو (409 في المسار) ولا تبقى نية", async () => {
    await expect(produceSceneNowOrWhenSaved("984", scriptPath, "c1-s3", { send: async () => { throw new Error("لم يُرسل المشهد: المجلد المشترك غير موصول"); } }))
      .rejects.toThrow(/المجلد المشترك غير موصول/);
    expect(await readProduceIntents(scriptPath)).toEqual({});
  });

  it("حلقة الخادم: ما زال غير محفوظ يبقى ينتظر، والمحفوظ يُرسل مرة ويُمحى، والمرفوض يُحفظ سببه ولا يُعاد آليًا", async () => {
    for (const id of ["a", "b", "c"]) await produceSceneNowOrWhenSaved("984", scriptPath, id, { send: async () => { throw notSaved(); } });
    const sends: string[] = [];
    const prechecked: string[] = [];
    const deps = {
      precheck: async (id: string) => { prechecked.push(id); },
      send: async (_: string, id: string) => {
        sends.push(id);
        if (id === "a") throw notSaved();
        if (id === "c") throw new Error("بوابة المحرر: لم يمر السكريبت على المحرر");
        return sent(id);
      },
    };
    const r = await retryProduceIntents("984", scriptPath, deps);
    expect(r).toEqual({ sent: ["b"], waiting: ["a"], failed: [{ id: "c", reason: "بوابة المحرر: لم يمر السكريبت على المحرر" }] });
    expect(prechecked).toEqual(["a", "b", "c"]);
    const left = await readProduceIntents(scriptPath);
    expect(Object.keys(left).sort()).toEqual(["a", "c"]);
    expect(left.c!.failed?.reason).toMatch(/بوابة المحرر/);
    sends.length = 0;
    await retryProduceIntents("984", scriptPath, deps);
    expect(sends).toEqual(["a"]);
  });

  it("فحص الخادم قبل الإرسال المؤجل (D213 والمحرر) يمنعه بسببه", async () => {
    await produceSceneNowOrWhenSaved("984", scriptPath, "a", { send: async () => { throw notSaved(); } });
    const sends: string[] = [];
    const r = await retryProduceIntents("984", scriptPath, {
      precheck: async () => { throw new Error("القناة مجمّدة: لا رندر ولا صوت"); },
      send: async (_, id) => { sends.push(id); return sent(id); },
    });
    expect(sends).toEqual([]);
    expect(r.failed).toEqual([{ id: "a", reason: "القناة مجمّدة: لا رندر ولا صوت" }]);
  });

  it("رسالة الانتظار تقول حالة الحفظ الآلي بلغة المالك", () => {
    expect(waitingForSaveMessage({ state: "synced", message: "محفوظ في كل الأماكن" })).toMatch(/دقيقة ونصف من آخر تعديل/);
    expect(waitingForSaveMessage({ state: "pending", message: "لم يُحفظ في المستودع: رفضت البوابة التعديل.\nFAIL tests/x" })).toMatch(/لم يُحفظ بعد \(لم يُحفظ في المستودع: رفضت البوابة التعديل\.\)؛ يُعاد الحفظ تلقائيًا/);
    expect(waitingForSaveMessage({ state: "conflict", message: "يحتاج قرارك (ملف واحد)" })).toMatch(/يحتاج قرارك أولًا/);
    expect(waitingForSaveMessage({ state: "off", message: "الحفظ الآلي يعمل على فرع main فقط." })).toMatch(/لن يُرسل المشهد حتى تُحفظ/);
    expect(waitingForSaveMessage(null)).toMatch(/^ينتظر حفظ تعديلاتك/);
  });
});

describe("D262: الحالة الحية لكل مشهد من الطابور نفسه", () => {
  const NOW = new Date("2026-11-30T12:00:00Z");
  const C = "c".repeat(40);
  const job = (sceneId: string, submittedAt: string, extra: Record<string, unknown> = {}) => ({
    id: `balislam-984-x-scene-${sceneId}-0123456789ab`, kind: "scene", sceneId, commit: C, submittedAt, sourceSha256: "s", mode: "current", ...extra,
  });
  const writeIndex = async (jobs: ReturnType<typeof job>[]) => {
    await mkdir(studioDir(scriptPath), { recursive: true });
    await writeFile(path.join(studioDir(scriptPath), "index.json"), JSON.stringify({ version: 1, jobs: Object.fromEntries(jobs.map((j) => [j.id, j])) } as unknown as StudioIndex));
  };
  const envelope = (id: string, createdAt: string, channel = "balislam", episode = "984-x") =>
    ({ version: 2, id, channel, episode, kind: "scene", commit: C, createdAt });
  const heartbeat = (at: Date, state: "idle" | "busy", jobId?: string) =>
    writeFile(path.join(queuePaths(share).root, "worker.heartbeat.json"), JSON.stringify({ host: "WIN", pid: 1, at: at.toISOString(), state, protocol: 2, ...(jobId ? { job: jobId } : {}) }));

  it("في الطابور برقمه بترتيب العامل، ويُرندر بنسبته، وانتهى يُستلم، وفشل بسببه، ووصل للمراجعة، ورُفض استلامه", async () => {
    const q = queuePaths(share);
    const recs = {
      queued: job("s-queued", "2026-11-30T11:00:02Z"),
      running: job("s-running", "2026-11-30T11:00:01Z"),
      done: job("s-done", "2026-11-30T11:00:00Z"),
      failed: job("s-failed", "2026-11-30T10:00:00Z"),
      ready: job("s-ready", "2026-11-30T09:00:00Z", { imported: { at: "2026-11-30T11:30:00Z", sha256: "x", worker: "WIN", file: "f", motion: 92 } }),
      refused: job("s-refused", "2026-11-30T09:00:00Z", { refused: { at: "2026-11-30T11:40:00Z", reasons: ["تغيّرت وسائط المشهد بعد الإرسال؛ أعد الإرسال."] } }),
      old: job("s-old", "2026-11-28T09:00:00Z", { imported: { at: "2026-11-28T10:00:00Z", sha256: "x", worker: "WIN", file: "f" } }),
    };
    await writeIndex(Object.values(recs));
    // another channel's job is first in the worker's own order, so ours is the second of two
    await writeFile(path.join(q.jobs, "dafatir-alzaman-002-scene-c1-s1-aaaaaaaaaaaa.json"), JSON.stringify(envelope("dafatir-alzaman-002-scene-c1-s1-aaaaaaaaaaaa", "2026-11-30T08:00:00Z", "dafatir-alzaman", "002-x")));
    await writeFile(path.join(q.jobs, `${recs.queued.id}.json`), JSON.stringify(envelope(recs.queued.id, recs.queued.submittedAt)));
    await writeFile(path.join(q.running, `${recs.running.id}.json`), JSON.stringify(envelope(recs.running.id, recs.running.submittedAt)));
    await writeFile(path.join(q.running, `${recs.running.id}.progress.json`), JSON.stringify({ id: recs.running.id, percent: 45.4, stage: "رندر", at: NOW.toISOString(), startedAt: NOW.toISOString() }));
    await mkdir(path.join(q.done, recs.done.id), { recursive: true });
    await mkdir(path.join(q.failed, recs.failed.id), { recursive: true });
    await writeFile(path.join(q.failed, recs.failed.id, "error.json"), JSON.stringify({ error: "Chrome انهار أثناء الرندر" }));
    await heartbeat(new Date(NOW.getTime() - 10_000), "busy", recs.running.id);

    const st = await sceneWorkerStatus(scriptPath, { share, now: NOW });
    expect(st.worker).toMatchObject({ mounted: true, online: true, busy: true, job: recs.running.id });
    expect(st.scenes["s-queued"]).toMatchObject({ stage: "queued", position: 2, waiting: 2 });
    expect(st.scenes["s-queued"]!.message).toBe("في طابور جهاز الرندر: رقم ٢ من ٢، وقبله ٢ مهام.");
    expect(st.scenes["s-running"]).toMatchObject({ stage: "rendering", percent: 45 });
    expect(st.scenes["s-running"]!.message).toBe("يُرندر على جهاز الرندر: ٤٥٪ (رندر).");
    expect(st.scenes["s-done"]).toMatchObject({ stage: "importing", percent: 100 });
    expect(st.scenes["s-failed"]).toMatchObject({ stage: "failed" });
    expect(st.scenes["s-failed"]!.message).toMatch(/فشل الرندر على جهاز الرندر: Chrome انهار أثناء الرندر/);
    expect(st.scenes["s-ready"]).toMatchObject({ stage: "ready" });
    expect(st.scenes["s-ready"]!.message).toMatch(/مسودة جاهزة لمراجعتك \(الحركة ٩٢٪\)/);
    expect(st.scenes["s-refused"]!.message).toMatch(/^لم تدخل القطعة الاستوديو: تغيّرت وسائط المشهد/);
    expect(st.scenes["s-old"]).toBeUndefined(); // arrived long ago: the scene card says it is ready
    expect(st).toMatchObject({ inFlight: true, needsImport: true });
    expect(READY_SHOWN_MS).toBe(3_600_000);
  });

  it("الأحدث لكل مشهد يحل محل الأقدم، والنية الأحدث فوق مهمة أقدم، وجهاز الرندر غير المتصل يقال", async () => {
    const q = queuePaths(share);
    const older = job("c1-s3", "2026-11-30T09:00:00Z", { id: "balislam-984-x-scene-c1-s3-111111111111" });
    const newer = job("c1-s3", "2026-11-30T11:00:00Z", { id: "balislam-984-x-scene-c1-s3-222222222222" });
    await writeIndex([older, newer]);
    await mkdir(path.join(q.failed, older.id), { recursive: true });
    await writeFile(path.join(q.jobs, `${newer.id}.json`), JSON.stringify(envelope(newer.id, newer.submittedAt)));
    await heartbeat(new Date(NOW.getTime() - 10 * 60_000), "idle");
    let st = await sceneWorkerStatus(scriptPath, { share, now: NOW });
    expect(st.worker.online).toBe(false);
    expect(st.scenes["c1-s3"]).toMatchObject({ stage: "queued", position: 1, job: newer.id });
    expect(st.scenes["c1-s3"]!.message).toBe("في طابور جهاز الرندر: رقم ١ من ١، ويبدأ الآن. جهاز الرندر غير متصل الآن؛ يبدأ حين يعود.");
    // a newer press while the edits are not saved: «ينتظر الحفظ» is what the owner sees
    await produceSceneNowOrWhenSaved("984", scriptPath, "c1-s3", { send: async () => { throw notSaved(); }, now: () => NOW });
    st = await sceneWorkerStatus(scriptPath, { share, now: NOW, sync: { state: "saving", message: "يحفظ…" } });
    expect(st.scenes["c1-s3"]).toMatchObject({ stage: "saving" });
    expect(st.scenes["c1-s3"]!.message).toMatch(/يحفظ الآن/);
    expect(st.inFlight).toBe(true);
  });

  it("المجلد المشترك غير موصول: المرسل يقال إنه أُرسل مع سبب عدم المتابعة؛ ولا شيء في الطريق = لا استطلاع", async () => {
    await writeIndex([job("c1-s1", "2026-11-30T11:00:00Z")]);
    const st = await sceneWorkerStatus(scriptPath, { share: path.join(dir, "not-mounted"), now: NOW });
    expect(st.worker.mounted).toBe(false);
    expect(st.scenes["c1-s1"]!.message).toMatch(/غير موصول على هذا الماك الآن/);
    await rm(path.join(studioDir(scriptPath), "index.json"));
    expect(await sceneWorkerStatus(scriptPath, { share, now: NOW })).toMatchObject({ scenes: {}, inFlight: false, needsImport: false });
  });

  it("مهمة اختفت من الطابور: تقال يومًا ثم تُنسى", async () => {
    await writeIndex([job("c1-s1", "2026-11-30T11:00:00Z"), job("c1-s2", "2026-11-28T11:00:00Z")]);
    const st = await sceneWorkerStatus(scriptPath, { share, now: NOW });
    expect(st.scenes["c1-s1"]!.message).toMatch(/لم تعد مهمة هذا المشهد في طابور جهاز الرندر/);
    expect(st.scenes["c1-s2"]).toBeUndefined();
  });
});

describe("D262: حلقة الخادم تراقب ما في الطريق وحده", () => {
  it("دورة واحدة في كل وقت، وما لم يبق فيه شيء يخرج، والخطأ يُسجَّل ولا يُخرج الحلقة", async () => {
    const calls: string[] = [];
    let release: () => void = () => {};
    const keep = new Map([["balislam/001", true], ["dafatir-alzaman/002", false], ["zubdat-alkutub/003", true]]);
    const logs: string[] = [];
    const loop = createSceneWorkerLoop(async (ch, ep) => {
      calls.push(`${ch}/${ep}`);
      if (ch === "zubdat-alkutub") throw new Error("تعذّر");
      if (ch === "balislam" && calls.length === 1) await new Promise<void>((r) => { release = r; });
      return keep.get(`${ch}/${ep}`)!;
    }, { log: (m) => logs.push(m) });
    await loop.round(); // nothing watched: no tick at all
    expect(calls).toEqual([]);
    loop.watch("balislam", "001"); loop.watch("dafatir-alzaman", "002"); loop.watch("zubdat-alkutub", "003");
    const first = loop.round();
    await Promise.resolve();
    expect(loop.busy()).toBe(true);
    await loop.round(); // single flight
    expect(calls).toEqual(["balislam/001"]);
    release();
    await first;
    expect(loop.busy()).toBe(false);
    expect(calls).toEqual(["balislam/001", "dafatir-alzaman/002", "zubdat-alkutub/003"]);
    expect(loop.watching()).toEqual(["balislam/001", "zubdat-alkutub/003"]);
    expect(logs).toEqual(["zubdat-alkutub/003: تعذّر"]);
  });
});

describe("D262: الواجهة", () => {
  it("سطر الحالة تحت المشهد وعلى نقطته في الشريط، والاستطلاع ما دام شيء في الطريق وحده", async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    // read only, outside the decision panel's files (no timer there may ever decide anything)
    const hook = await readFile(path.join(repo, "app/src/workspace/useSceneWorker.ts"), "utf8");
    expect(hook).toContain("api.sceneWorker(episodeId, channelId)");
    expect(hook).toMatch(/if \(r\.inFlight\) timer = setTimeout\(\(\) => void poll\(\), SCENE_WORKER_POLL_MS\);/);
    expect(hook).not.toMatch(/decideScene|renderSceneAv|approve/);
    const panel = await readFile(path.join(repo, "app/src/workspace/sceneProduction/useSceneProduction.ts"), "utf8");
    expect(panel).toMatch(/if \(r\.queued \|\| r\.waiting\) \{ setSentToWorker\(\{ id: sceneId, text: r\.message \}\); pollWorker\(\); \}/);
    const { workerBadge, WORKER_STAGE_LABEL } = await import("../app/src/workspace/sceneProduction/WorkerLine");
    expect(workerBadge({ stage: "rendering", message: "", percent: 45 })).toBe("٤٥٪");
    expect(workerBadge({ stage: "queued", message: "", position: 3 })).toBe("طابور ٣");
    expect(workerBadge({ stage: "saving", message: "" })).toBe("حفظ");
    expect(workerBadge({ stage: "ready", message: "" })).toBe("");
    expect(workerBadge(null)).toBe("");
    expect(Object.values(WORKER_STAGE_LABEL)).toEqual(["ينتظر الحفظ", "في طابور الويندوز", "يُرندر", "يُستلم", "وصل للمراجعة", "تعذّر"]);
  });
});
