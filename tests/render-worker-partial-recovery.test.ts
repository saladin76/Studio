import { afterEach, describe, expect, it } from "vitest";
import path from "node:path";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { claimJob, ensureQueue, planSha256, queuePaths, sha256File, workerName } from "../src/render/worker/protocol";
import { runOnce } from "../src/render/worker/loop";

const owned: string[] = [];
afterEach(async () => { for (const d of owned.splice(0)) await rm(d, { recursive: true, force: true }); });
const share = async () => { const d = await mkdtemp(path.join(tmpdir(), "bal-worker-partial-")); owned.push(d); return d; };

const ID = "balislam-001-short-1-abcdef012345";
const HASH = "0123456789abcdef01234567";
const plan = { episode: "001", title: "حلقة", chapters: [{ number: 1, title: "", scenes: [{ id: "s1", narration: "نص" }] }] };
const job = {
  version: 1, id: ID, channel: "balislam", episode: "001-know-the-truth", kind: "short", n: 1,
  segment: { sceneIds: ["s1"] }, shortTitle: "سؤال", commit: "a".repeat(40), quality: "master",
  media: `render-queue/media/balislam/001-know-the-truth/${HASH}`,
  expected: { durationSec: 42.5, width: 2160, height: 3840 },
  inputs: { planSha256: planSha256(plan), plan, media: { mode: "static", base: `_render/balislam/001-know-the-truth/${HASH}/`, voice: {}, sfx: [], recitations: {} }, narrationGain: { s1: 1.1 } },
  createdAt: "2026-11-26T10:00:00.000Z",
};

/** حالة القرص بعد انقطاع العامل بين نقل job.json إلى المجلد المؤقت ونقل المجلد إلى done/<id>/ (completeJob) */
const interruptedAfterJobMove = async (root: string, opts: { video: string; resultSha?: string; host?: string }) => {
  const q = await ensureQueue(root);
  await writeFile(path.join(q.jobs, `${ID}.json`), JSON.stringify(job));
  await claimJob(root, ID, opts.host ?? workerName());
  const partial = path.join(q.done, `.${ID}.partial`);
  await mkdir(partial, { recursive: true });
  const mp4 = path.join(partial, `${ID}.mp4`);
  await writeFile(mp4, opts.video);
  const sha = opts.resultSha ?? (await sha256File(mp4));
  await writeFile(path.join(partial, "result.json"), JSON.stringify({ id: ID, sha256: sha, bytes: opts.video.length }));
  await rename(path.join(q.running, `${ID}.json`), path.join(partial, "job.json"));
  return { q, partial, sha };
};
const deps = () => {
  const log: string[] = [];
  return { log, d: { repo: "/nowhere", log: (l: string) => log.push(l), prepareCommit: async () => "لا يُستدعى", renderChild: async () => ({ code: 1, log: "" }) } };
};

describe("worker restart after an interrupted result save (job.json already inside done/.<id>.partial)", () => {
  it("a complete, fingerprint-matching result is finished into done/<id>/ instead of vanishing", async () => {
    const root = await share();
    const { q, partial, sha } = await interruptedAfterJobMove(root, { video: "video-bytes" });
    const { log, d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    const dir = path.join(q.done, ID);
    expect(existsSync(partial)).toBe(false);
    expect(await sha256File(path.join(dir, `${ID}.mp4`))).toBe(sha);
    expect(JSON.parse(await readFile(path.join(dir, "job.json"), "utf8")).id).toBe(ID);
    expect(existsSync(path.join(q.failed, ID))).toBe(false);
    expect(log.join("\n")).toMatch(/أُكملت نتيجة انقطع حفظها/);
  });
  it("a result whose bytes do not match result.json is failed (with its job), never promoted to done/", async () => {
    const root = await share();
    const { q } = await interruptedAfterJobMove(root, { video: "truncated", resultSha: "f".repeat(64) });
    const { d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    expect(existsSync(path.join(q.done, ID))).toBe(false);
    const err = JSON.parse(await readFile(path.join(q.failed, ID, "error.json"), "utf8"));
    expect(err.error).toMatch(/انقطع العامل أثناء حفظ النتيجة/);
    expect(JSON.parse(await readFile(path.join(q.failed, ID, "job.json"), "utf8")).id).toBe(ID);
    expect(existsSync(queuePaths(root).running + `/${ID}.json`)).toBe(false);
  });
  it("another host's interrupted save is left untouched", async () => {
    const root = await share();
    const { q, partial } = await interruptedAfterJobMove(root, { video: "v", host: "OTHER-HOST" });
    const { d } = deps();
    expect(await runOnce(root, d)).toBeNull();
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);
    expect(existsSync(path.join(q.done, ID))).toBe(false);
    expect(existsSync(path.join(q.failed, ID))).toBe(false);
  });
});
