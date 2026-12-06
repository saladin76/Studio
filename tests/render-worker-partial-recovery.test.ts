import { afterEach, describe, expect, it } from "vitest";
import path from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import {
  completeJob, ensureQueue, failJob, planSha256, queuePaths, sha256File, workerName, type JobEnvelope, type WorkerJobV2,
} from "../src/render/worker/protocol";
import { buildStillsJob, collectStills, writeStillsJob } from "../src/render/worker/stillsProtocol";
import { enqueue } from "../src/render/worker/macJobs";
import { runOnce } from "../src/render/worker/loop";

// PR #463 (Codex review): a worker interrupted while saving a result must never lose the job, never promote an
// incomplete or foreign result, never collide with a newer attempt of the same id, and never turn a transient SMB
// error into a permanent failure or erase earlier bytes or failure history.
const owned: string[] = [];
const locked: string[] = [];
afterEach(async () => {
  for (const d of locked.splice(0)) await chmod(d, 0o755).catch(() => undefined);
  for (const d of owned.splice(0)) await rm(d, { recursive: true, force: true });
});
const share = async () => { const d = await mkdtemp(path.join(tmpdir(), "bal-worker-partial-")); owned.push(d); return d; };
const sha = (b: string | Buffer) => createHash("sha256").update(b).digest("hex");
const HOST = workerName();

/* ── fixtures ── */
const HASH = "0123456789abcdef01234567";
const COMMIT = "a".repeat(40);
const plan1 = { episode: "001", title: "حلقة", chapters: [{ number: 1, title: "", scenes: [{ id: "s1", narration: "نص" }] }] };
const SHORT_ID = "balislam-001-short-1-abcdef012345";
const shortJob = (over: Record<string, unknown> = {}) => ({
  version: 1, id: SHORT_ID, channel: "balislam", episode: "001-know-the-truth", kind: "short", n: 1,
  segment: { sceneIds: ["s1"] }, shortTitle: "سؤال", commit: COMMIT, quality: "master",
  media: `render-queue/media/balislam/001-know-the-truth/${HASH}`,
  expected: { durationSec: 42.5, width: 2160, height: 3840 },
  inputs: { planSha256: planSha256(plan1), plan: plan1, media: { mode: "static", base: `_render/balislam/001-know-the-truth/${HASH}/`, voice: {}, sfx: [], recitations: {} }, narrationGain: { s1: 1.1 } },
  createdAt: "2026-11-26T10:00:00.000Z", claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z", ...over,
});
const unclaimed = (j: Record<string, unknown>) => { const { claimedBy: _a, claimedAt: _b, ...rest } = j; return rest; };
const plan2 = { episode: "001", title: "حلقة", chapters: [{ number: 1, title: "", scenes: [{ id: "c1-s1", narration: "نص" }] }] };
const v2base = (over: Record<string, unknown>) => ({
  version: 2, channel: "dafatir-alzaman", episode: "001-adam-beginning", purpose: "trial", trial: "dafatir-001", commit: COMMIT,
  media: `render-queue/media/dafatir-alzaman/001-adam-beginning/${HASH}`, createdAt: "2026-11-26T10:00:00.000Z",
  inputs: { planSha256: planSha256(plan2), plan: plan2, media: { mode: "static", base: `_render/dafatir-alzaman/001-adam-beginning/${HASH}/`, voice: {}, sfx: [], recitations: {} }, narrationGain: { "c1-s1": 1.05 } },
  claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z", ...over,
});
const MASTER_ID = "trial-dafatir-001-master-abcdef012345";
const masterJob = () => v2base({ id: MASTER_ID, kind: "master",
  render: { orientation: "landscape", quality: "master", scope: { all: true }, scenePreview: false, timingMode: "approved", review1080: true },
  expected: { durationSec: 525.6, width: 3840, height: 2160 } });
const ASSEMBLY_ID = "trial-dafatir-001-assembly-abcdef012345";
const assemblyJob = () => v2base({ id: ASSEMBLY_ID, kind: "assembly", join: { cuts: [{ sceneId: "c1-s1", job: "trial-dafatir-001-scene-c1-s1-abcdef012345" }] },
  expected: { durationSec: 525.6, width: 1920, height: 1080 } });
const SEAMS = JSON.stringify({ fps: 30, sceneSeconds: { "c1-s1": 12.4 }, seams: [{ at: 12.4 }], loudness: { target: -16, gain: { "c1-s1": 1.05 } } });

const chunk = (type: string, data: Buffer) => {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0); b.write(type, 4, "latin1"); data.copy(b, 8);
  return b;
};
const png = (w: number, h: number, salt: string) => {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("saLt", Buffer.from(salt)), chunk("IEND", Buffer.alloc(0))]);
};

/** The disk after the worker died between moving job.json into the partial folder and renaming it to done/<id>/. */
const interrupted = async (root: string, id: string, files: Record<string, string | Buffer>, job: unknown, result: unknown, attempt = "") => {
  const q = await ensureQueue(root);
  const partial = path.join(q.done, `.${id}${attempt ? `.${attempt}` : ""}.partial`);
  await mkdir(partial, { recursive: true });
  for (const [n, b] of Object.entries(files)) await writeFile(path.join(partial, n), b);
  await writeFile(path.join(partial, "result.json"), typeof result === "string" ? result : JSON.stringify(result));
  await writeFile(path.join(partial, "job.json"), JSON.stringify(job));
  return { q, partial };
};
const videoResult = (id: string, video: string, over: Record<string, unknown> = {}) =>
  ({ id, sha256: sha(video), bytes: Buffer.byteLength(video), durationSec: 1, width: 1, height: 1, commit: COMMIT, worker: HOST, startedAt: "", finishedAt: "", logTail: "", ...over });

const deps = (renderChild: (s: string, j: JobEnvelope) => Promise<{ code: number; log: string }> = async () => ({ code: 1, log: "" })) => {
  const log: string[] = [];
  return { log, d: { repo: "/nowhere", log: (l: string) => log.push(l), prepareCommit: async () => null, renderChild } };
};
const isDone = (root: string, id: string) => existsSync(path.join(queuePaths(root).done, id));
const isFailed = (root: string, id: string) => existsSync(path.join(queuePaths(root).failed, id));
const errorOf = async (root: string, id: string) => JSON.parse(await readFile(path.join(queuePaths(root).failed, id, "error.json"), "utf8")) as { error: string };

/* ── 1. same-id collisions ── */
describe("1. a newer attempt of the same id is never confused with the interrupted one", () => {
  it("the Mac does not enqueue a job while its interrupted result is still awaiting recovery (v2 and stills)", async () => {
    const root = await share();
    await interrupted(root, MASTER_ID, { [`${MASTER_ID}.mp4`]: "v" }, masterJob(), videoResult(MASTER_ID, "v"));
    expect(await enqueue(root, masterJob() as unknown as WorkerJobV2)).toBe(false);
    expect(existsSync(path.join(queuePaths(root).jobs, `${MASTER_ID}.json`))).toBe(false);
    const stills = buildStillsJob("zubdat-desk", COMMIT);
    await interrupted(root, stills.id, {}, { ...stills, claimedBy: HOST }, { id: stills.id, files: [] }, "1700000000000-1");
    expect((await writeStillsJob(root, stills)).already).toBe(true);
  });
  it("a newer same-id job already queued keeps its own attempt: the old result is not promoted as its output", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "old-attempt" }, shortJob(), videoResult(SHORT_ID, "old-attempt"));
    const q = queuePaths(root);
    await writeFile(path.join(q.jobs, `${SHORT_ID}.json`), JSON.stringify(unclaimed(shortJob({ createdAt: "2026-11-27T10:00:00.000Z" }))));
    const fresh = path.join(root, "fresh.mp4");
    await writeFile(fresh, "new-attempt");
    const { d } = deps(async (s, j) => {
      await completeJob(s, j, fresh, videoResult(SHORT_ID, "new-attempt"));
      return { code: 0, log: "" };
    });
    expect(await runOnce(root, d)).toBe(SHORT_ID);
    expect(await sha256File(path.join(q.done, SHORT_ID, `${SHORT_ID}.mp4`))).toBe(sha("new-attempt"));
    expect(isFailed(root, SHORT_ID)).toBe(false);
    // the old attempt's bytes are kept aside (superseded), never in done/
    expect(existsSync(partial)).toBe(false);
    expect(await readFile(path.join(partial.replace(/\.partial$/, ".superseded"), `${SHORT_ID}.mp4`), "utf8")).toBe("old-attempt");
  });
  it("another host's running job of the same id is the newer attempt: untouched, and the old partial is set aside", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "x" }, shortJob(), videoResult(SHORT_ID, "x", { sha256: "f".repeat(64) }));
    const theirs = path.join(queuePaths(root).running, `${SHORT_ID}.json`);
    await writeFile(theirs, JSON.stringify(shortJob({ claimedBy: "OTHER-HOST" })));
    const { d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    expect(JSON.parse(await readFile(theirs, "utf8")).claimedBy).toBe("OTHER-HOST");
    expect(existsSync(path.join(partial.replace(/\.partial$/, ".superseded"), "job.json"))).toBe(true);
    expect(isFailed(root, SHORT_ID)).toBe(false);
    expect(isDone(root, SHORT_ID)).toBe(false);
  });
  it("each completion builds its own attempt folder and never deletes another attempt's partial bytes", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "earlier" }, shortJob({ claimedBy: "OTHER-HOST" }), videoResult(SHORT_ID, "earlier"));
    const q = queuePaths(root);
    await writeFile(path.join(q.running, `${SHORT_ID}.json`), JSON.stringify(shortJob()));
    const f = path.join(root, "f.mp4");
    await writeFile(f, "later");
    await completeJob(root, { id: SHORT_ID }, f, videoResult(SHORT_ID, "later"));
    expect(await readFile(path.join(partial, `${SHORT_ID}.mp4`), "utf8")).toBe("earlier");
    expect(await sha256File(path.join(q.done, SHORT_ID, `${SHORT_ID}.mp4`))).toBe(sha("later"));
  });
  it("another host's interrupted save is left untouched", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "v" }, shortJob({ claimedBy: "OTHER-HOST" }), videoResult(SHORT_ID, "v"));
    const { d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);
    expect(isDone(root, SHORT_ID) || isFailed(root, SHORT_ID)).toBe(false);
  });
});

/* ── 2. stills ── */
type StillsParts = { files: Record<string, Buffer>; list: Record<string, unknown>[]; result: Record<string, unknown> };
describe("2. a stills result is promoted only when it is exactly the job's PNG set", () => {
  const stillsCase = async (mutate: (s: StillsParts) => void) => {
    const root = await share();
    const job = buildStillsJob("zubdat-desk", COMMIT);
    const files: Record<string, Buffer> = {};
    const list: Record<string, unknown>[] = [];
    for (const s of job.stills) {
      const b = png(1920, 1080, s.file);
      files[s.file] = b;
      list.push({ file: s.file, composition: s.composition, sha256: sha(b), bytes: b.length, width: 1920, height: 1080 });
    }
    const result: Record<string, unknown> = { id: job.id, commit: COMMIT, worker: HOST, startedAt: "", finishedAt: "", logTail: "", files: list };
    mutate({ files, list, result });
    await interrupted(root, job.id, files, { ...job, claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z" }, result, "1700000000000-1");
    await runOnce(root, deps().d);
    return { root, id: job.id };
  };
  it("the full valid set is promoted", async () => {
    const { root, id } = await stillsCase(() => {});
    expect(isDone(root, id)).toBe(true);
    expect(isFailed(root, id)).toBe(false);
  });
  const bad: [string, (s: StillsParts) => void][] = [
    ["a PNG missing from disk", (s) => { delete s.files[Object.keys(s.files)[0]!]; }],
    ["a PNG omitted from result.files", (s) => { s.list.pop(); }],
    ["a duplicate entry in result.files", (s) => { s.list[1] = { ...s.list[0]! }; }],
    ["a corrupt PNG (bytes do not match)", (s) => { const k = Object.keys(s.files)[0]!; s.files[k] = png(1920, 1080, "tampered-xxxxxx"); }],
    ["a mismatched result id", (s) => { s.result.id = "stills-other-aaaaaaaa-bbbbbbbb"; }],
    ["a mismatched commit", (s) => { s.result.commit = "b".repeat(40); }],
    ["a wrong size in the entry", (s) => { s.list[0]!.width = 1080; }],
  ];
  for (const [name, mutate] of bad) {
    it(`${name} is failed, never promoted`, async () => {
      const { root, id } = await stillsCase(mutate);
      expect(isDone(root, id)).toBe(false);
      expect((await errorOf(root, id)).error).toMatch(/انقطع العامل أثناء حفظ النتيجة/);
    });
  }
});

/* ── 3. video sidecars ── */
describe("3. required sidecars by job kind", () => {
  const VIDEO = "master-4k";
  const REVIEW = "review-1080";
  const reviewEntry = (over: Record<string, unknown> = {}) => ({ file: `${MASTER_ID}.review1080.mp4`, sha256: sha(REVIEW), bytes: REVIEW.length, width: 1920, height: 1080, ...over });
  const master = async (files: Record<string, string>, result: Record<string, unknown>) => {
    const root = await share();
    await interrupted(root, MASTER_ID, files, masterJob(), result);
    await runOnce(root, deps().d);
    return root;
  };
  it("a Master with its 1080p review copy intact is promoted", async () => {
    const root = await master({ [`${MASTER_ID}.mp4`]: VIDEO, [`${MASTER_ID}.review1080.mp4`]: REVIEW }, videoResult(MASTER_ID, VIDEO, { review: reviewEntry() }));
    expect(isDone(root, MASTER_ID)).toBe(true);
  });
  it("a clean Master whose review copy is missing on disk is failed", async () => {
    const root = await master({ [`${MASTER_ID}.mp4`]: VIDEO }, videoResult(MASTER_ID, VIDEO, { review: reviewEntry() }));
    expect(isDone(root, MASTER_ID)).toBe(false);
    expect(isFailed(root, MASTER_ID)).toBe(true);
  });
  it("a clean Master whose review copy is corrupt is failed", async () => {
    const root = await master({ [`${MASTER_ID}.mp4`]: VIDEO, [`${MASTER_ID}.review1080.mp4`]: "truncated" }, videoResult(MASTER_ID, VIDEO, { review: reviewEntry() }));
    expect(isDone(root, MASTER_ID)).toBe(false);
    expect(isFailed(root, MASTER_ID)).toBe(true);
  });
  it("a Master that asked for a review copy but whose result has none is failed", async () => {
    const root = await master({ [`${MASTER_ID}.mp4`]: VIDEO }, videoResult(MASTER_ID, VIDEO));
    expect(isDone(root, MASTER_ID)).toBe(false);
    expect(isFailed(root, MASTER_ID)).toBe(true);
  });
  const assembly = async (files: Record<string, string>) => {
    const root = await share();
    await interrupted(root, ASSEMBLY_ID, files, assemblyJob(), videoResult(ASSEMBLY_ID, VIDEO));
    await runOnce(root, deps().d);
    return root;
  };
  it("an assembly with its seams record is promoted; without it, or with a corrupt one, it is failed", async () => {
    expect(isDone(await assembly({ [`${ASSEMBLY_ID}.mp4`]: VIDEO, [`${ASSEMBLY_ID}.seams.json`]: SEAMS }), ASSEMBLY_ID)).toBe(true);
    const missing = await assembly({ [`${ASSEMBLY_ID}.mp4`]: VIDEO });
    expect(isDone(missing, ASSEMBLY_ID)).toBe(false);
    expect(isFailed(missing, ASSEMBLY_ID)).toBe(true);
    const corrupt = await assembly({ [`${ASSEMBLY_ID}.mp4`]: VIDEO, [`${ASSEMBLY_ID}.seams.json`]: "{\"fps\":" });
    expect(isDone(corrupt, ASSEMBLY_ID)).toBe(false);
    expect(isFailed(corrupt, ASSEMBLY_ID)).toBe(true);
  });
  it("a standalone video with no sidecars (short) is promoted; a mismatched id, commit or size is failed", async () => {
    const ok = await share();
    await interrupted(ok, SHORT_ID, { [`${SHORT_ID}.mp4`]: "v" }, shortJob(), videoResult(SHORT_ID, "v"));
    await runOnce(ok, deps().d);
    expect(isDone(ok, SHORT_ID)).toBe(true);
    for (const over of [{ id: "balislam-001-short-2-abcdef012345" }, { commit: "b".repeat(40) }, { bytes: 99 }]) {
      const root = await share();
      await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "v" }, shortJob(), videoResult(SHORT_ID, "v", over));
      await runOnce(root, deps().d);
      expect(isDone(root, SHORT_ID), JSON.stringify(over)).toBe(false);
      expect(isFailed(root, SHORT_ID), JSON.stringify(over)).toBe(true);
    }
  });
});

/* ── 4. transient I/O vs corruption; preserved bytes and history ── */
describe("4. transient share errors defer; corruption fails without erasing bytes or history", () => {
  it("an unreadable file (transient) defers: not failed, bytes kept; the next run recovers it", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "v" }, shortJob(), videoResult(SHORT_ID, "v"));
    const mp4 = path.join(partial, `${SHORT_ID}.mp4`);
    await chmod(mp4, 0o000); locked.push(mp4);
    const { log, d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    expect(isFailed(root, SHORT_ID)).toBe(false);
    expect(isDone(root, SHORT_ID)).toBe(false);
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);
    expect(log.join("\n")).toMatch(/تأجّل/);
    await chmod(mp4, 0o644);
    await runOnce(root, d);
    expect(isDone(root, SHORT_ID)).toBe(true);
  });
  it("an interruption during recovery itself (rename refused) leaves everything as it was, then recovers", async () => {
    const root = await share();
    const { q, partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "v" }, shortJob(), videoResult(SHORT_ID, "v"));
    await chmod(q.done, 0o555); locked.push(q.done);
    const { d } = deps();
    await expect(runOnce(root, d)).resolves.toBeNull();
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);
    expect(isFailed(root, SHORT_ID)).toBe(false);
    await chmod(q.done, 0o755);
    await runOnce(root, d);
    expect(isDone(root, SHORT_ID)).toBe(true);
  });
  it("a corrupt result is failed with its job, its bytes are kept aside, and an earlier failure record is preserved", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await mkdir(path.join(q.failed, SHORT_ID), { recursive: true });
    await writeFile(path.join(q.failed, SHORT_ID, "error.json"), JSON.stringify({ id: SHORT_ID, error: "first attempt" }));
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "truncated" }, shortJob(), videoResult(SHORT_ID, "full"));
    await runOnce(root, deps().d);
    expect((await errorOf(root, SHORT_ID)).error).toMatch(/انقطع العامل أثناء حفظ النتيجة/);
    expect(JSON.parse(await readFile(path.join(q.failed, SHORT_ID, "job.json"), "utf8")).id).toBe(SHORT_ID);
    const history = (await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`));
    expect(history).toHaveLength(1);
    expect(JSON.parse(await readFile(path.join(q.failed, history[0]!, "error.json"), "utf8")).error).toBe("first attempt");
    expect(existsSync(partial)).toBe(false);
    const kept = (await readdir(q.done)).filter((n) => n.startsWith(`.${SHORT_ID}`) && n.endsWith(".rejected"));
    expect(kept).toHaveLength(1);
    expect(await readFile(path.join(q.done, kept[0]!, `${SHORT_ID}.mp4`), "utf8")).toBe("truncated");
    expect(isDone(root, SHORT_ID)).toBe(false);
    // a later run does not record the same failure again
    await runOnce(root, deps().d);
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`))).toHaveLength(1);
  });
  it("failJob keeps the previous failure of the same id instead of deleting it; stills re-submission too", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await mkdir(path.join(q.failed, SHORT_ID), { recursive: true });
    await writeFile(path.join(q.failed, SHORT_ID, "error.json"), JSON.stringify({ error: "first" }));
    await failJob(root, SHORT_ID, "second", "");
    expect((await errorOf(root, SHORT_ID)).error).toBe("second");
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`))).toHaveLength(1);
    const stills = buildStillsJob("zubdat-desk", COMMIT);
    await mkdir(path.join(q.failed, stills.id), { recursive: true });
    await writeFile(path.join(q.failed, stills.id, "error.json"), JSON.stringify({ error: "stills first" }));
    expect((await writeStillsJob(root, stills)).already).toBe(false);
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${stills.id}.retry-`))).toHaveLength(1);
  });
  it("a child that crashed after moving job.json is recovered by the parent, not recorded as both done and failed", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await writeFile(path.join(q.jobs, `${SHORT_ID}.json`), JSON.stringify(unclaimed(shortJob())));
    const { d } = deps(async (s, j) => {
      const running = JSON.parse(await readFile(path.join(queuePaths(s).running, `${j.id}.json`), "utf8"));
      await interrupted(s, j.id, { [`${j.id}.mp4`]: "v" }, running, videoResult(j.id, "v"));
      await rm(path.join(queuePaths(s).running, `${j.id}.json`));
      return { code: 3, log: "killed" };
    });
    expect(await runOnce(root, d)).toBe(SHORT_ID);
    expect(isDone(root, SHORT_ID)).toBe(true);
    expect(isFailed(root, SHORT_ID)).toBe(false);
  });
});

/* ── second review (head 550ebbcc) ── */
const stillsFixture = () => {
  const job = buildStillsJob("zubdat-desk", COMMIT);
  const files: Record<string, Buffer> = {};
  const list: Record<string, unknown>[] = [];
  for (const s of job.stills) {
    const b = png(1920, 1080, s.file);
    files[s.file] = b;
    list.push({ file: s.file, composition: s.composition, sha256: sha(b), bytes: b.length, width: 1920, height: 1080 });
  }
  const result: Record<string, unknown> = { id: job.id, commit: COMMIT, worker: HOST, startedAt: "", finishedAt: "2026-11-26T10:06:00.000Z", logTail: "", files: list };
  return { job, files, list, result, claimed: { ...job, claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z" } };
};
const LOUD = { target: -16, gain: { "c1-s1": 1.05 } };
const seamsOf = (over: Record<string, unknown> = {}) => JSON.stringify({ fps: 30, sceneSeconds: { "c1-s1": 12.4 }, seams: [{ at: 12.4 }], loudness: LOUD, ...over });
const PREFINAL_ID = "trial-dafatir-001-prefinal-abcdef012345";
const prefinalJob = () => v2base({ id: PREFINAL_ID, kind: "prefinal", join: { cuts: [{ sceneId: "c1-s1", job: "trial-dafatir-001-scene-c1-s1-abcdef012345" }] },
  expected: { durationSec: 525.6, width: 1920, height: 1080 } });

describe("R2-1. an older valid partial is never promoted after a newer attempt of the same id", () => {
  it("old valid partial + newer re-enqueue that fails: two full cycles, no old bytes in done/<id>", async () => {
    const root = await share();
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "old" }, shortJob({ claimedAt: "2026-11-26T10:05:00.000Z" }), videoResult(SHORT_ID, "old"));
    await writeFile(path.join(queuePaths(root).jobs, `${SHORT_ID}.json`), JSON.stringify(unclaimed(shortJob({ createdAt: "2026-11-27T10:00:00.000Z" }))));
    const { d } = deps(async () => ({ code: 1, log: "render failed" }));
    expect(await runOnce(root, d)).toBe(SHORT_ID);
    expect(isFailed(root, SHORT_ID)).toBe(true);
    expect(await runOnce(root, d)).toBeNull();
    expect(isDone(root, SHORT_ID)).toBe(false);
    expect(isFailed(root, SHORT_ID)).toBe(true);
    expect(existsSync(partial)).toBe(false);
    expect(await readFile(path.join(partial.replace(/\.partial$/, ".superseded"), `${SHORT_ID}.mp4`), "utf8")).toBe("old");
  });
  it("a newer attempt that already failed (failed/<id> claimed later) supersedes the older partial", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await mkdir(path.join(q.failed, SHORT_ID), { recursive: true });
    await writeFile(path.join(q.failed, SHORT_ID, "job.json"), JSON.stringify(shortJob({ claimedAt: "2026-11-27T10:05:00.000Z" })));
    await writeFile(path.join(q.failed, SHORT_ID, "error.json"), JSON.stringify({ id: SHORT_ID, error: "newer failed" }));
    await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "old" }, shortJob({ claimedAt: "2026-11-26T10:05:00.000Z" }), videoResult(SHORT_ID, "old"));
    await runOnce(root, deps().d);
    expect(isDone(root, SHORT_ID)).toBe(false);
    expect((await errorOf(root, SHORT_ID)).error).toBe("newer failed");
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`))).toHaveLength(0);
  });
  it("while the older partial cannot be set aside (share error), the newer job is not claimed", async () => {
    const root = await share();
    const { q, partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "old" }, shortJob(), videoResult(SHORT_ID, "old"));
    await writeFile(path.join(q.jobs, `${SHORT_ID}.json`), JSON.stringify(unclaimed(shortJob({ createdAt: "2026-11-27T10:00:00.000Z" }))));
    await chmod(q.done, 0o555); locked.push(q.done);
    let rendered = 0;
    const { d } = deps(async () => { rendered++; return { code: 1, log: "" }; });
    expect(await runOnce(root, d)).toBeNull();
    expect(rendered).toBe(0);
    expect(existsSync(path.join(q.jobs, `${SHORT_ID}.json`))).toBe(true);
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);
    await chmod(q.done, 0o755);
    expect(await runOnce(root, d)).toBe(SHORT_ID);
    expect(rendered).toBe(1);
    expect(isDone(root, SHORT_ID)).toBe(false);
  });
});

describe("R2-2. a child that exits non-zero after its result reached done/<id> is not also failed", () => {
  it("keeps the exact done/<id> of this attempt and writes no failed/<id>", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await writeFile(path.join(q.jobs, `${SHORT_ID}.json`), JSON.stringify(unclaimed(shortJob())));
    const f = path.join(root, "out.mp4");
    await writeFile(f, "complete");
    const { d } = deps(async (s, j) => {
      await completeJob(s, j, f, videoResult(SHORT_ID, "complete"));
      return { code: 1, log: "crashed after the final rename" };
    });
    expect(await runOnce(root, d)).toBe(SHORT_ID);
    expect(await sha256File(path.join(q.done, SHORT_ID, `${SHORT_ID}.mp4`))).toBe(sha("complete"));
    expect(isFailed(root, SHORT_ID)).toBe(false);
    expect((await readdir(q.failed)).filter((n) => n.startsWith(SHORT_ID))).toHaveLength(0);
  });
});

describe("R2-3. stills: the Mac's own rules (exact set on disk and in the list)", () => {
  it("an unexpected PNG with no composition replacing a required one is failed", async () => {
    const root = await share();
    const fx = stillsFixture();
    const first = fx.job.stills[0]!.file;
    delete fx.files[first];
    const intruder = png(1920, 1080, "intruder");
    fx.files["intruder.png"] = intruder;
    fx.list[0] = { file: "intruder.png", sha256: sha(intruder), bytes: intruder.length, width: 1920, height: 1080 };
    await interrupted(root, fx.job.id, fx.files, fx.claimed, fx.result, "1700000000000-1");
    await runOnce(root, deps().d);
    expect(isDone(root, fx.job.id)).toBe(false);
    expect(isFailed(root, fx.job.id)).toBe(true);
  });
  it("an extra PNG on disk beyond the job's set is failed", async () => {
    const root = await share();
    const fx = stillsFixture();
    fx.files["extra.png"] = png(1920, 1080, "extra");
    await interrupted(root, fx.job.id, fx.files, fx.claimed, fx.result, "1700000000000-1");
    await runOnce(root, deps().d);
    expect(isDone(root, fx.job.id)).toBe(false);
    expect(isFailed(root, fx.job.id)).toBe(true);
  });
  it("a recovered stills result is collected by the Mac (round trip)", async () => {
    const root = await share();
    const fx = stillsFixture();
    await interrupted(root, fx.job.id, fx.files, fx.claimed, fx.result, "1700000000000-1");
    await runOnce(root, deps().d);
    expect(isDone(root, fx.job.id)).toBe(true);
    const out = path.join(root, "out");
    await collectStills(root, fx.job.id, out);
    expect((await readdir(out)).filter((n) => n.endsWith(".png"))).toHaveLength(fx.job.stills.length);
  });
});

describe("R2-4. seams: the same rules as the Mac's parseSeams", () => {
  const join = async (id: string, job: unknown, seams: string) => {
    const root = await share();
    await interrupted(root, id, { [`${id}.mp4`]: "v", [`${id}.seams.json`]: seams }, job, videoResult(id, "v"));
    await runOnce(root, deps().d);
    return root;
  };
  for (const [id, job] of [[ASSEMBLY_ID, assemblyJob], [PREFINAL_ID, prefinalJob]] as const) {
    it(`${id.split("-")[3]}: real seams with loudness are accepted`, async () => {
      expect(isDone(await join(id, job(), seamsOf()), id)).toBe(true);
    });
    for (const [name, over] of [
      ["loudness: null", { loudness: null }],
      ["a seam without at", { seams: [{}] }],
      ["a non-numeric seam at", { seams: [{ at: "12" }] }],
      ["a non-numeric gain", { loudness: { target: -16, gain: { "c1-s1": "x" } } }],
    ] as const) {
      it(`${id.split("-")[3]}: ${name} is failed`, async () => {
        const root = await join(id, job(), seamsOf(over as Record<string, unknown>));
        expect(isDone(root, id)).toBe(false);
        expect(isFailed(root, id)).toBe(true);
      });
    }
  }
});

describe("R2-5. a share error reading the failure record defers; one record per attempt", () => {
  it("EACCES on the existing error.json neither archives nor duplicates it; later recovery keeps one record and the bytes", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    const { partial } = await interrupted(root, SHORT_ID, { [`${SHORT_ID}.mp4`]: "truncated" }, shortJob(), videoResult(SHORT_ID, "full"));
    // a first run recorded the failure, then the share dropped before the bytes were set aside
    await mkdir(path.join(q.failed, SHORT_ID), { recursive: true });
    await writeFile(path.join(q.failed, SHORT_ID, "job.json"), JSON.stringify(shortJob()));
    const errFile = path.join(q.failed, SHORT_ID, "error.json");
    await writeFile(errFile, JSON.stringify({ id: SHORT_ID, error: "recorded", partial: path.basename(partial), claimedAt: "2026-11-26T10:05:00.000Z" }));
    await chmod(errFile, 0o000); locked.push(errFile);
    await runOnce(root, deps().d);
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`))).toHaveLength(0);
    expect(existsSync(path.join(partial, `${SHORT_ID}.mp4`))).toBe(true);
    await chmod(errFile, 0o644);
    await runOnce(root, deps().d);
    expect((await errorOf(root, SHORT_ID)).error).toBe("recorded");
    expect((await readdir(q.failed)).filter((n) => n.startsWith(`${SHORT_ID}.retry-`))).toHaveLength(0);
    expect(await readFile(path.join(partial.replace(/\.partial$/, ".rejected"), `${SHORT_ID}.mp4`), "utf8")).toBe("truncated");
  });
});
