import { describe, expect, it } from "vitest";
import { isMountedMacSmbShare } from "../src/studio/ledgerBackup";

describe("P0 ledger backup: mounted Windows share, not a local shadow directory", () => {
  const valid = "//backup@files.example.test/bal-share on /Volumes/bal-share (smbfs, nodev, nosuid, mounted by example)";

  it("accepts the exact active SMB mount", () => {
    expect(isMountedMacSmbShare(valid, "/Volumes/bal-share")).toBe(true);
  });

  it("refuses an existing local folder without a mount", () => {
    expect(isMountedMacSmbShare("", "/Volumes/bal-share")).toBe(false);
  });

  it("refuses a different mountpoint, even if it references the same server", () => {
    expect(isMountedMacSmbShare(valid, "/Volumes/bal-share-1")).toBe(false);
  });

  it("refuses another filesystem type at the requested location", () => {
    expect(isMountedMacSmbShare(
      "/dev/disk9 on /Volumes/bal-share (apfs, local, journaled)",
      "/Volumes/bal-share",
    )).toBe(false);
    expect(isMountedMacSmbShare(
      "//host/bal-share on /Volumes/bal-share (nfs, rw)",
      "/Volumes/bal-share",
    )).toBe(false);
  });

  it("refuses a similarly named mount or parent mount", () => {
    expect(isMountedMacSmbShare(
      "//host/bal-share on /Volumes/bal-share-old (smbfs, nodev)",
      "/Volumes/bal-share",
    )).toBe(false);
  });

  it("recognizes SMB alongside unrelated mounts", () => {
    const output = [
      "/dev/disk3s5 on /System/Volumes/Data (apfs, local)",
      valid,
      "//host/AI-Operations on /Users/example/AI-Workspace/AI-Operations-Remote (smbfs, nodev)",
    ].join("\n");
    expect(isMountedMacSmbShare(output, "/Volumes/bal-share")).toBe(true);
  });
});
