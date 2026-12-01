/**
 * D284: مهمة launchd `com.bal.share-mount` التي تعيد توصيل المجلد المشترك كل دقيقة (كانت كل ٥ دقائق، والسكربت خارج Git
 * في `.handoff/scratchpad-25nov/`). السكربت الآن في المستودع (`scripts/share-mount.sh`) ويصل الماك مع التحديثات، والمهمة
 * تُكتب من هنا: `npx bal share-mount install` (الماك وحده). لا كلمة سر في أي ملف: Keychain كما كان.
 */
import os from "node:os";
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { projectRoot } from "../../config/paths";
import { runCmd } from "./git";

export const SHARE_MOUNT_LABEL = "com.bal.share-mount";
export const SHARE_MOUNT_INTERVAL_SEC = 60;
export const shareMountPlistFile = (home = os.homedir()) => path.join(home, "Library", "LaunchAgents", `${SHARE_MOUNT_LABEL}.plist`);
export const shareMountScript = (root = projectRoot) => path.join(root, "scripts", "share-mount.sh");
export const shareMountLog = (home = os.homedir()) => path.join(home, "Library", "Logs", "bal-share-mount.log");

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** نص المهمة: عند الدخول ثم كل دقيقة، ولا تعمل نسختان معًا (launchd لا يبدأ المهمة وهي جارية) */
export const shareMountPlist = (o: { script?: string; log?: string; intervalSec?: number } = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${SHARE_MOUNT_LABEL}</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>${xml(o.script ?? shareMountScript())}</string></array>
  <key>EnvironmentVariables</key><dict><key>BAL_SHARE_MOUNT_LOG</key><string>${xml(o.log ?? shareMountLog())}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>${o.intervalSec ?? SHARE_MOUNT_INTERVAL_SEC}</integer>
</dict></plist>
`;

/** يقرأ الفاصل من مهمة مكتوبة (للحالة) */
export const plistInterval = (text: string): number | null => {
  const m = text.match(/<key>StartInterval<\/key>\s*<integer>(\d+)<\/integer>/);
  return m ? Number(m[1]) : null;
};

/** يكتب المهمة ويعيد تحميلها (launchctl bootout ثم bootstrap)؛ الماك وحده */
export const installShareMountAgent = async (o: { log?: (m: string) => void } = {}) => {
  const log = o.log ?? (() => {});
  if (process.platform !== "darwin") throw new Error("مهمة إعادة التوصيل للماك وحده.");
  const script = shareMountScript();
  if (!existsSync(script)) throw new Error(`السكربت غير موجود: ${script}`);
  const file = shareMountPlistFile();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, shareMountPlist({ script }));
  const domain = `gui/${process.getuid?.() ?? 501}`;
  await runCmd("launchctl", ["bootout", `${domain}/${SHARE_MOUNT_LABEL}`], { cwd: projectRoot, timeoutMs: 15_000 });
  const r = await runCmd("launchctl", ["bootstrap", domain, file], { cwd: projectRoot, timeoutMs: 15_000 });
  if (r.code !== 0) throw new Error(`تعذّر تحميل المهمة: ${r.err || r.out}`);
  log(`كُتبت ${file} وحُمّلت: كل ${SHARE_MOUNT_INTERVAL_SEC} ث من ${script}. السجل: ${shareMountLog()}`);
  return { file, script };
};

export const shareMountStatus = async () => {
  const file = shareMountPlistFile();
  const text = await readFile(file, "utf8").catch(() => "");
  const tail = (await readFile(shareMountLog(), "utf8").catch(() => "")).trim().split("\n").filter(Boolean).slice(-5);
  return { file, installed: Boolean(text), interval: text ? plistInterval(text) : null, fromRepo: text.includes(shareMountScript()), tail };
};
