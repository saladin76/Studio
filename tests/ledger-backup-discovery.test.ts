import { afterEach, describe, expect, it, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { backupLedgers, dailyLedgerBackup, findLedgers, lastLedgerBackupAt, LEDGER_BACKUP_KEEP, ledgerBackupDir } from "../src/studio/ledgerBackup";

// PR #461, fourth independent review: one transient error (EIO) while listing the source channels or episodes must not
// read as "no ledgers here". Nothing incomplete is published, none of the 30 valid generations is pruned or changed, the
// last good backup time stays, and the retry once the error is gone succeeds. Fault injection: one failure on one path.
const faults: { op: "readdir" | "stat"; file: string }[] = [];
const fire = (op: "readdir" | "stat", p: unknown) => {
  const i = faults.findIndex((f) => f.op === op && path.resolve(String(p)) === f.file);
  if (i < 0) return false;
  faults.splice(i, 1);
  return true;
};
vi.mock("node:fs/promises", async (orig) => {
  const m = await orig<typeof import("node:fs/promises")>();
  const eio = (p: unknown) => Object.assign(new Error(`EIO: i/o error, scandir '${String(p)}'`), { code: "EIO" });
  return {
    ...m,
    readdir: ((p: unknown, ...a: unknown[]) => (fire("readdir", p) ? Promise.reject(eio(p)) : (m.readdir as any)(p, ...a))) as typeof m.readdir,
    stat: ((p: unknown, ...a: unknown[]) => (fire("stat", p) ? Promise.reject(eio(p)) : (m.stat as any)(p, ...a))) as typeof m.stat,
  };
});

const owned: string[] = [];
afterEach(async () => {
  faults.splice(0);
  for (const d of owned.splice(0)) await rm(d, { recursive: true, force: true });
});
const tmp = async (p: string) => { const d = await mkdtemp(path.join(os.tmpdir(), p)); owned.push(d); return d; };
const EPISODES = [["balislam", "001-a"], ["dafatir-alzaman", "002-b"], ["zubdat-alkutub", "003-c"]] as const;
const project = async () => {
  const root = await tmp("ledger-src-");
  for (const [ch, ep] of EPISODES) {
    await mkdir(path.join(root, "channels", ch, "episodes", ep), { recursive: true });
    await writeFile(path.join(root, "channels", ch, "episodes", ep, "scene-production.v1.json"), `{"ep":"${ep}"}`);
  }
  return root;
};
const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 10, 1);
const ok = { assertShare: () => undefined };
/** every file of the backup tree with its sha256: proves the 30 generations are byte-for-byte untouched */
const snapshot = async (dir: string): Promise<Record<string, string>> => {
  const out: Record<string, string> = {};
  const walk = async (d: string) => {
    for (const n of await readdir(d)) {
      const f = path.join(d, n);
      if ((await stat(f)).isDirectory()) await walk(f);
      else out[path.relative(dir, f)] = createHash("sha256").update(await readFile(f)).digest("hex");
    }
  };
  await walk(dir);
  return out;
};
const thirty = async (root: string, share: string) => {
  for (let i = 0; i < LEDGER_BACKUP_KEEP; i++) await backupLedgers(root, share, "daily", new Date(T0 + i * DAY), ok);
  return T0 + (LEDGER_BACKUP_KEEP - 1) * DAY;
};

describe("EIO during source discovery never publishes an incomplete backup", () => {
  const cases: [string, (root: string) => string][] = [
    ["the channels folder", (root) => path.join(root, "channels")],
    ["one channel's episodes folder", (root) => path.join(root, "channels", "dafatir-alzaman", "episodes")],
  ];
  for (const [what, target] of cases)
    it(`one EIO listing ${what}: nothing published, the 30 kept intact, last good time unchanged; the retry succeeds`, async () => {
      const root = await project();
      const share = await tmp("share-");
      const lastGood = await thirty(root, share);
      const before = await snapshot(ledgerBackupDir(share));
      expect(await lastLedgerBackupAt(share)).toBe(lastGood);

      faults.push({ op: "readdir", file: path.resolve(target(root)) });
      const now = new Date(lastGood + DAY + 60_000);
      await expect(backupLedgers(root, share, "cleanup", now, ok)).rejects.toThrow(/EIO/);
      expect(await snapshot(ledgerBackupDir(share))).toEqual(before);
      expect(await lastLedgerBackupAt(share)).toBe(lastGood);

      // the daily path swallows the error (retried later) and changes nothing either
      faults.push({ op: "readdir", file: path.resolve(target(root)) });
      expect(await dailyLedgerBackup(root, share, now, ok)).toBeNull();
      expect(await snapshot(ledgerBackupDir(share))).toEqual(before);
      expect(await lastLedgerBackupAt(share)).toBe(lastGood);

      // the error gone: a complete generation with all three ledgers, then the oldest valid one goes (30 kept)
      const dir = await dailyLedgerBackup(root, share, now, ok);
      expect(dir).not.toBeNull();
      const manifest = JSON.parse(await readFile(path.join(dir!, "manifest.json"), "utf8"));
      expect(manifest.ledgers).toEqual(EPISODES.map(([c, e]) => `${c}/${e}`));
      expect(await lastLedgerBackupAt(share)).toBe(now.getTime());
    });

  it("one EIO checking a ledger file is not 'no ledger here'", async () => {
    const root = await project();
    const share = await tmp("share-");
    faults.push({ op: "stat", file: path.resolve(root, "channels", "zubdat-alkutub", "episodes", "003-c", "scene-production.v1.json") });
    await expect(findLedgers(root)).rejects.toThrow(/EIO/);
    await expect(backupLedgers(root, share, "manual", new Date(T0), ok)).resolves.toMatchObject({ count: 3 });
  });
});

describe("genuinely absent paths stay intentional", () => {
  it("a channel with no episodes folder, an episode with no ledger yet and a stray file are skipped", async () => {
    const root = await project();
    await mkdir(path.join(root, "channels", "new-channel"), { recursive: true });
    await mkdir(path.join(root, "channels", "balislam", "episodes", "009-draft"), { recursive: true });
    await writeFile(path.join(root, "channels", "README.md"), "x");
    expect((await findLedgers(root)).map((l) => `${l.channel}/${l.episode}`)).toEqual(EPISODES.map(([c, e]) => `${c}/${e}`));
  });
  it("first run (channels, no ledger yet) publishes an empty verified generation", async () => {
    const root = await tmp("ledger-first-");
    await mkdir(path.join(root, "channels", "balislam", "episodes", "001-a"), { recursive: true });
    const share = await tmp("share-");
    expect((await backupLedgers(root, share, "manual", new Date(T0), ok)).count).toBe(0);
    expect(await lastLedgerBackupAt(share)).toBe(T0);
  });
  it("a project root without channels/ is a wrong root, not 'no ledgers': refused before anything is written", async () => {
    const root = await tmp("ledger-wrong-");
    const share = await tmp("share-");
    await expect(backupLedgers(root, share, "manual", new Date(T0), ok)).rejects.toThrow(/مجلد القنوات غير موجود/);
    expect(await readdir(share)).toEqual([]);
  });
});
