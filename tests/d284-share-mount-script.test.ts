/**
 * D284 (٢): إعادة توصيل المجلد المشترك كل دقيقة (scripts/share-mount.sh عبر launchd)، وفك المعلّق بالقوة، والسكربت لا يعلق
 * أبدًا. الأوامر الحقيقية (mount وls وdiskutil…) تُبدَّل هنا بأوامر مزيفة عبر متغيرات البيئة.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { plistInterval, shareMountPlist, SHARE_MOUNT_INTERVAL_SEC, SHARE_MOUNT_LABEL } from "../src/render/worker/shareMountAgent";

const script = path.join(import.meta.dirname, "..", "scripts", "share-mount.sh");
const base = mkdtempSync(path.join(os.tmpdir(), "d284-mount-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const posix = process.platform !== "win32";

const fake = (dir: string, name: string, body: string) => {
  const f = path.join(dir, name);
  writeFileSync(f, `#!/bin/sh\n${body}\n`);
  chmodSync(f, 0o755);
  return f;
};

/** بيئة مزيفة: mount يطبع سطر المجلد ما دام الملف mounted موجودًا */
const world = (o: { mounted: boolean; ls: "ok" | "hang" | "fail"; ping: boolean; key?: boolean }) => {
  const dir = mkdtempSync(path.join(base, "w-"));
  const share = path.join(dir, "bal-share");
  const flag = path.join(dir, "mounted");
  const calls = path.join(dir, "calls");
  if (o.mounted) writeFileSync(flag, "");
  const env = {
    ...process.env,
    BAL_SHARE_MOUNT_POINT: share,
    BAL_SHARE_MOUNT_LOG: path.join(dir, "share-mount.log"),
    BAL_SHARE_PROBE_SECS: "1",
    BAL_SM_MOUNT: fake(dir, "mount", `[ -f "${flag}" ] && echo "//u@h/bal-share on ${share} (smbfs, nodev)"; echo "/dev/disk1 on / (apfs)"`),
    BAL_SM_LS: fake(dir, "ls", o.ls === "hang" ? "exec sleep 30" : o.ls === "fail" ? "exit 1" : "exit 0"),
    BAL_SM_DISKUTIL: fake(dir, "diskutil", `echo "diskutil $*" >> "${calls}"; rm -f "${flag}"`),
    BAL_SM_UMOUNT: fake(dir, "umount", `echo "umount $*" >> "${calls}"`),
    BAL_SM_PING: fake(dir, "ping", o.ping ? "exit 0" : "exit 2"),
    BAL_SM_SECURITY: fake(dir, "security", o.key === false ? "exit 44" : "exit 0"),
    BAL_SM_OSASCRIPT: fake(dir, "osascript", `echo "osascript $*" >> "${calls}"; touch "${flag}"`),
  };
  const run = () => {
    const t = Date.now();
    const r = spawnSync("/bin/bash", [script], { env, encoding: "utf8", timeout: 60_000 });
    return { code: r.status, ms: Date.now() - t };
  };
  const log = () => (existsSync(env.BAL_SHARE_MOUNT_LOG) ? readFileSync(env.BAL_SHARE_MOUNT_LOG, "utf8") : "");
  const called = () => (existsSync(calls) ? readFileSync(calls, "utf8") : "");
  return { run, log, called };
};

describe.skipIf(!posix)("D284: scripts/share-mount.sh", () => {
  it("موصول ويرد: لا شيء غير سطر واحد، ولا فك ولا توصيل", () => {
    const w = world({ mounted: true, ls: "ok", ping: true });
    expect(w.run().code).toBe(0);
    expect(w.run().code).toBe(0);
    expect(w.log().match(/موصول ويرد/g)).toHaveLength(1);
    expect(w.called()).toBe("");
  });

  it("موصول لكنه معلّق: لا يعلق السكربت، يُفك بالقوة ثم يُعاد التوصيل، والسجل بالعربية", () => {
    const w = world({ mounted: true, ls: "hang", ping: true });
    // ٢ ديسمبر: لا فك قبل ٣ فحوص معلّقة متتالية (BAL_SHARE_HUNG_LIMIT الافتراضي ٣)
    expect(w.run().code).toBe(0);
    expect(w.run().code).toBe(0);
    expect(w.called()).toBe("");
    expect(w.log()).toMatch(/المرة 2 من 3/);
    const r = w.run();
    expect(r.code).toBe(0);
    // المهلة ١ ث للفحص مرتين على الأكثر، لا ٣٠ ث النوم العالق
    expect(r.ms).toBeLessThan(15_000);
    expect(w.called()).toMatch(/diskutil unmount force .*bal-share/);
    expect(w.called()).toMatch(/osascript .*mount volume "smb:\/\/balshare@192\.168\.1\.129\/bal-share"/);
    expect(w.log()).toMatch(/لا يرد خلال 1 ث \(معلّق\) 3 مرات متتالية/);
    expect(w.log()).toMatch(/فُك التوصيل المعلّق/);
  }, 60_000);

  it("موصول والقراءة تفشل فورًا (إذن launchd أو خطأ عابر، ١ ديسمبر): لا يُفك التوصيل السليم، وسطر واحد", () => {
    const w = world({ mounted: true, ls: "fail", ping: true });
    expect(w.run().code).toBe(0);
    expect(w.run().code).toBe(0);
    expect(w.called()).toBe("");
    expect(w.log().match(/فشلت فورًا \(رمز 1\)/g)).toHaveLength(1);
  });

  it("غير موصول والويندوز غير ظاهر: سطر واحد مهما تكررت المحاولة كل دقيقة، ولا توصيل", () => {
    const w = world({ mounted: false, ls: "ok", ping: false });
    w.run(); w.run(); w.run();
    expect(w.log().match(/الويندوز غير ظاهر/g)).toHaveLength(1);
    expect(w.called()).toBe("");
  });

  it("غير موصول والويندوز ظاهر وكلمة السر في Keychain: يوصله ويسجل «أُعيد التوصيل»", () => {
    const w = world({ mounted: false, ls: "ok", ping: true });
    expect(w.run().code).toBe(0);
    expect(w.called()).toMatch(/osascript/);
    expect(w.log()).toMatch(/أُعيد التوصيل/);
  });

  it("بلا كلمة سر محفوظة: لا محاولة (لا نافذة)", () => {
    const w = world({ mounted: false, ls: "ok", ping: true, key: false });
    w.run();
    expect(w.called()).toBe("");
    expect(w.log()).toMatch(/كلمة السر غير محفوظة/);
  });
});

describe("D284: مهمة launchd كل دقيقة من السكربت في المستودع", () => {
  it("الفاصل ٦٠ ث، والسكربت من المستودع، وعند الدخول", () => {
    const p = shareMountPlist({ script: "/repo/scripts/share-mount.sh", log: "/home/Library/Logs/bal-share-mount.log" });
    expect(SHARE_MOUNT_INTERVAL_SEC).toBe(60);
    expect(plistInterval(p)).toBe(60);
    expect(p).toContain(`<string>${SHARE_MOUNT_LABEL}</string>`);
    expect(p).toContain("<string>/bin/bash</string><string>/repo/scripts/share-mount.sh</string>");
    expect(p).toMatch(/<key>RunAtLoad<\/key><true\/>/);
    expect(plistInterval("<key>StartInterval</key><integer>300</integer>")).toBe(300);
  });
});
