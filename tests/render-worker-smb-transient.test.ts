import { afterEach, describe, expect, it, vi } from "vitest";
import path from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { completeJob, ensureQueue, planSha256, queuePaths, workerName, type JobEnvelope } from "../src/render/worker/protocol";
import { recoverInterruptedCompletions } from "../src/render/worker/recovery";
import { runOnce } from "../src/render/worker/loop";

// PR #463, third independent review: one transient SMB error (EIO) on a single read is not evidence. It must never make
// a finished attempt also failed, nor hide a newer failed attempt so that older bytes become done/<id>.
// Fault injection: an armed fault fires once on the named path, through whichever fs API reads it (existsSync answers
// false on any error, which is exactly how the old code turned an I/O error into "absent").
type Op = "existsSync" | "stat" | "readFile" | "readdir";
const faults: { op: Op; file: string }[] = [];
const fire = (op: Op, p: unknown) => {
  const i = faults.findIndex((f) => f.op === op && path.resolve(String(p)) === f.file);
  if (i < 0) return false;
  // one failure in all: the first API to touch the path fails, the others then see the share back
  const file = faults[i]!.file;
  for (let j = faults.length - 1; j >= 0; j--) if (faults[j]!.file === file) faults.splice(j, 1);
  return true;
};
const eio = (p: unknown) => Object.assign(new Error(`EIO: i/o error, '${String(p)}'`), { code: "EIO" });
vi.mock("node:fs", async (orig) => {
  const m = await orig<typeof import("node:fs")>();
  return { ...m, existsSync: (p: Parameters<typeof m.existsSync>[0]) => (fire("existsSync", p) ? false : m.existsSync(p)) };
});
vi.mock("node:fs/promises", async (orig) => {
  const m = await orig<typeof import("node:fs/promises")>();
  const wrap = <F extends (...a: never[]) => unknown>(op: Op, f: F) => ((p: unknown, ...rest: unknown[]) =>
    (fire(op, p) ? Promise.reject(eio(p)) : (f as unknown as (...a: unknown[]) => unknown)(p, ...rest))) as unknown as F;
  return { ...m, stat: wrap("stat", m.stat), readFile: wrap("readFile", m.readFile), readdir: wrap("readdir", m.readdir) };
});
/** one transient failure of this path, whichever API reads it */
const transient = (file: string) => {
  const f = path.resolve(file);
  for (const op of ["existsSync", "stat", "readFile", "readdir"] as Op[]) faults.push({ op, file: f });
};

const owned: string[] = [];
afterEach(async () => {
  faults.splice(0);
  for (const d of owned.splice(0)) await rm(d, { recursive: true, force: true });
});
const share = async () => { const d = await mkdtemp(path.join(tmpdir(), "bal-worker-smb-")); owned.push(d); return d; };
const sha = (b: string) => createHash("sha256").update(b).digest("hex");
const HOST = workerName();
const COMMIT = "a".repeat(40);
const HASH = "0123456789abcdef01234567";
const plan1 = { episode: "001", title: "حلقة", chapters: [{ number: 1, title: "", scenes: [{ id: "s1", narration: "نص" }] }] };
const ID = "balislam-001-short-1-abcdef012345";
const job = (over: Record<string, unknown> = {}) => ({
  version: 1, id: ID, channel: "balislam", episode: "001-know-the-truth", kind: "short", n: 1,
  segment: { sceneIds: ["s1"] }, shortTitle: "سؤال", commit: COMMIT, quality: "master",
  media: `render-queue/media/balislam/001-know-the-truth/${HASH}`,
  expected: { durationSec: 42.5, width: 2160, height: 3840 },
  inputs: { planSha256: planSha256(plan1), plan: plan1, media: { mode: "static", base: `_render/balislam/001-know-the-truth/${HASH}/`, voice: {}, sfx: [], recitations: {} }, narrationGain: { s1: 1.1 } },
  createdAt: "2026-11-26T10:00:00.000Z", ...over,
});
const result = (video: string) => ({ id: ID, sha256: sha(video), bytes: Buffer.byteLength(video), durationSec: 1, width: 1, height: 1, commit: COMMIT, worker: HOST, startedAt: "", finishedAt: "", logTail: "" });
const deps = (renderChild: (s: string, j: JobEnvelope) => Promise<{ code: number; log: string }>) => {
  const log: string[] = [];
  return { log, d: { repo: "/nowhere", log: (l: string) => log.push(l), prepareCommit: async () => null, renderChild } };
};
const failures = async (root: string) => (await readdir(queuePaths(root).failed)).filter((n) => n.startsWith(ID));

describe("1. a child that exits non-zero after done/<id>: a transient read is not a mismatch", () => {
  it("EIO reading done/<id>/job.json of this very attempt writes no failure; done/<id> stays, one outcome", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await writeFile(path.join(q.jobs, `${ID}.json`), JSON.stringify(job()));
    const mp4 = path.join(root, "out.mp4");
    await writeFile(mp4, "complete");
    const { d, log } = deps(async (s, j) => {
      await completeJob(s, j, mp4, result("complete"));
      transient(path.join(q.done, ID, "job.json"));
      return { code: 1, log: "crashed after the final rename" };
    });
    expect(await runOnce(root, d)).toBe(ID);
    expect(await failures(root)).toEqual([]);
    expect(await readFile(path.join(q.done, ID, `${ID}.mp4`), "utf8")).toBe("complete");
    expect(log.some((l) => l.includes("تأجّل"))).toBe(true);
    // the next cycle (share back) neither fails nor re-renders it
    let rendered = 0;
    expect(await runOnce(root, deps(async () => { rendered++; return { code: 1, log: "" }; }).d)).toBeNull();
    expect(rendered).toBe(0);
    expect(await failures(root)).toEqual([]);
  });
  it("EIO on the done/<id> presence check itself writes no failure for a finished attempt", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await writeFile(path.join(q.jobs, `${ID}.json`), JSON.stringify(job()));
    const mp4 = path.join(root, "out.mp4");
    await writeFile(mp4, "complete");
    const { d } = deps(async (s, j) => {
      await completeJob(s, j, mp4, result("complete"));
      transient(path.join(q.done, ID));
      return { code: 1, log: "" };
    });
    expect(await runOnce(root, d)).toBe(ID);
    expect(await failures(root)).toEqual([]);
    expect(existsSync(path.join(q.done, ID, `${ID}.mp4`))).toBe(true);
  });
  it("a confirmed mismatch is still recorded aside, once: our job file never left running/ (control)", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    await mkdir(path.join(q.done, ID), { recursive: true });
    await writeFile(path.join(q.done, ID, "job.json"), JSON.stringify(job({ claimedBy: "other-host", claimedAt: "2026-11-20T10:00:00.000Z" })));
    await writeFile(path.join(q.jobs, `${ID}.json`), JSON.stringify(job()));
    const { d } = deps(async () => { transient(path.join(q.done, ID, "job.json")); return { code: 1, log: "" }; });
    expect(await runOnce(root, d)).toBe(ID);
    const f = await failures(root);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatch(/\.attempt-/);
    expect(JSON.parse(await readFile(path.join(q.failed, f[0]!, "job.json"), "utf8")).claimedBy).toBe(HOST);
    expect(JSON.parse(await readFile(path.join(q.done, ID, "job.json"), "utf8")).claimedBy).toBe("other-host");
  });
});

describe("2. a newer failed attempt kept only in failed/<id>.retry-* survives a transient probe of failed/", () => {
  it("one EIO on failed/ defers; the older valid partial never becomes done/<id>, then it is set aside", async () => {
    const root = await share();
    const q = await ensureQueue(root);
    const retry = path.join(q.failed, `${ID}.retry-1764237000000`);
    await mkdir(retry, { recursive: true });
    await writeFile(path.join(retry, "job.json"), JSON.stringify(job({ claimedBy: HOST, claimedAt: "2026-11-27T10:05:00.000Z" })));
    await writeFile(path.join(retry, "error.json"), JSON.stringify({ id: ID, error: "newer failed" }));
    const partial = path.join(q.done, `.${ID}.1700000000000-1.partial`);
    await mkdir(partial, { recursive: true });
    await writeFile(path.join(partial, `${ID}.mp4`), "old");
    await writeFile(path.join(partial, "result.json"), JSON.stringify(result("old")));
    await writeFile(path.join(partial, "job.json"), JSON.stringify(job({ claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z" })));

    transient(q.failed);
    const first = await recoverInterruptedCompletions(root);
    expect(first.completed).toEqual([]);
    expect(first.deferred.map((x) => x.id)).toEqual([ID]);
    expect(existsSync(path.join(q.done, ID))).toBe(false);
    expect(existsSync(path.join(partial, "job.json"))).toBe(true);

    const second = await recoverInterruptedCompletions(root);
    expect(second.completed).toEqual([]);
    expect(second.superseded).toHaveLength(1);
    expect(existsSync(path.join(q.done, ID))).toBe(false);
    expect(await readFile(path.join(partial.replace(/\.partial$/, ".superseded"), `${ID}.mp4`), "utf8")).toBe("old");
    expect(JSON.parse(await readFile(path.join(retry, "error.json"), "utf8")).error).toBe("newer failed");
  });
  it("one EIO on done/<id>, jobs/ or running/ probes also defers instead of promoting", async () => {
    for (const probe of ["done", "jobs", "running"] as const) {
      const root = await share();
      const q = await ensureQueue(root);
      const partial = path.join(q.done, `.${ID}.1700000000000-1.partial`);
      await mkdir(partial, { recursive: true });
      await writeFile(path.join(partial, `${ID}.mp4`), "old");
      await writeFile(path.join(partial, "result.json"), JSON.stringify(result("old")));
      await writeFile(path.join(partial, "job.json"), JSON.stringify(job({ claimedBy: HOST, claimedAt: "2026-11-26T10:05:00.000Z" })));
      transient(probe === "done" ? path.join(q.done, ID) : path.join(q[probe], `${ID}.json`));
      const r = await recoverInterruptedCompletions(root);
      expect(r.completed, probe).toEqual([]);
      expect(r.deferred.map((x) => x.id), probe).toEqual([ID]);
      expect(existsSync(path.join(partial, "job.json")), probe).toBe(true);
    }
  });
});
