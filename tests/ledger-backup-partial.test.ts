import { afterEach, describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { backupLedgers, dailyLedgerBackup, lastLedgerBackupAt, LEDGER_BACKUP_KEEP, ledgerBackupDir } from "../src/studio/ledgerBackup";

// PR #461, independent review: only complete, verified generations are published, counted and retained. A mount that
// drops mid-copy (leaving /Volumes/bal-share a writable local folder) or an interrupted copy leaves no generation that
// looks finished, never postpones the daily retry, and never makes retention delete a valid one.
const owned: string[] = [];
const locked: string[] = [];
afterEach(async () => {
  for (const f of locked.splice(0)) await chmod(f, 0o644).catch(() => undefined);
  for (const d of owned.splice(0)) await rm(d, { recursive: true, force: true });
});
const tmp = async (p: string) => { const d = await mkdtemp(path.join(os.tmpdir(), p)); owned.push(d); return d; };
const project = async () => {
  const root = await tmp("ledger-proj-");
  for (const [ch, ep] of [["balislam", "001-a"], ["dafatir-alzaman", "002-b"], ["zubdat-alkutub", "003-c"]] as const) {
    await mkdir(path.join(root, "channels", ch, "episodes", ep), { recursive: true });
    await writeFile(path.join(root, "channels", ch, "episodes", ep, "scene-production.v1.json"), `{"ep":"${ep}"}`);
  }
  return root;
};
const GEN = /^\d{4}-\d\d-\d\dT[\d-]+Z-[a-z]+$/;
const generations = async (share: string) => (await readdir(ledgerBackupDir(share)).catch(() => [] as string[])).filter((n) => GEN.test(n)).sort();
const entries = async (share: string) => (await readdir(ledgerBackupDir(share)).catch(() => [] as string[])).sort();
const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 10, 1);

describe("SMB mount lost during the backup", () => {
  it("the mount is re-checked before publishing: no success, no generation, nothing that can pass for the remote copy", async () => {
    const root = await project();
    const share = await tmp("share-");
    let checks = 0;
    const assertShare = () => { if (++checks > 1) throw new Error("مجلد /Volumes/bal-share موجود لكنه ليس مشاركة SMB مركّبة"); };
    await expect(backupLedgers(root, share, "update", new Date(T0), { assertShare })).rejects.toThrow(/ليس مشاركة SMB/);
    expect(checks).toBe(2);
    expect(await entries(share)).toEqual([]); // not even a staging folder left on the local directory
    expect(await lastLedgerBackupAt(share)).toBeNull();
    // the share back: the same call publishes one verified generation
    const ok = await backupLedgers(root, share, "update", new Date(T0), { assertShare: () => undefined });
    expect(await generations(share)).toEqual([path.basename(ok.dir)]);
    expect(await lastLedgerBackupAt(share)).toBe(T0);
  });
});

describe("an interrupted copy is never a generation", () => {
  it("a copy that fails midway publishes nothing; the daily retry runs at once and is then counted", async () => {
    const root = await project();
    const share = await tmp("share-");
    const unreadable = path.join(root, "channels", "dafatir-alzaman", "episodes", "002-b", "scene-production.v1.json");
    await chmod(unreadable, 0o000); locked.push(unreadable);
    await expect(backupLedgers(root, share, "daily", new Date(T0), { assertShare: () => undefined })).rejects.toThrow();
    expect(await generations(share)).toEqual([]);
    expect(await entries(share)).toEqual([]);
    expect(await lastLedgerBackupAt(share)).toBeNull();
    await chmod(unreadable, 0o644);
    const dir = await dailyLedgerBackup(root, share, new Date(T0 + 60_000), { assertShare: () => undefined });
    expect(dir).not.toBeNull();
    expect(await lastLedgerBackupAt(share)).toBe(T0 + 60_000);
  });

  it("a timestamped folder without a verified manifest neither postpones the daily retry nor counts toward retention", async () => {
    const root = await project();
    const share = await tmp("share-");
    const ok = { assertShare: () => undefined };
    for (let i = 0; i < LEDGER_BACKUP_KEEP; i++) await backupLedgers(root, share, "daily", new Date(T0 + i * DAY), ok);
    const valid = await generations(share);
    expect(valid).toHaveLength(LEDGER_BACKUP_KEEP);
    // what an interrupted copy by the old code left: the dated folder, some ledgers, no manifest; touched just now
    const interruptedAt = T0 + LEDGER_BACKUP_KEEP * DAY;
    const partial = path.join(ledgerBackupDir(share), `${new Date(interruptedAt).toISOString().replace(/[:.]/g, "-")}-daily`);
    await mkdir(path.join(partial, "balislam", "001-a"), { recursive: true });
    await writeFile(path.join(partial, "balislam", "001-a", "scene-production.v1.json"), '{"ep":"001-a"}');
    await utimes(partial, new Date(interruptedAt), new Date(interruptedAt));
    // and one whose manifest names a ledger that never arrived
    const short = partial.replace(/-daily$/, "-manual");
    await mkdir(short, { recursive: true });
    await writeFile(path.join(short, "manifest.json"), JSON.stringify({ createdAt: new Date(interruptedAt).toISOString(), reason: "manual", count: 1, ledgers: ["balislam/001-a"] }));

    expect(await lastLedgerBackupAt(share)).toBe(T0 + (LEDGER_BACKUP_KEEP - 1) * DAY);
    const retried = await dailyLedgerBackup(root, share, new Date(interruptedAt + 60 * 60_000), ok);
    expect(retried).not.toBeNull();
    const after = await generations(share);
    // 30 verified kept: only the single oldest valid one goes, never a second because of the partials
    expect(after.filter((n) => valid.includes(n))).toEqual(valid.slice(1));
    expect(after).toContain(path.basename(retried!));
    // the partials are left for the owner to inspect, not deleted and not counted
    expect(existsSync(partial)).toBe(true);
    expect(existsSync(short)).toBe(true);
  });
});
