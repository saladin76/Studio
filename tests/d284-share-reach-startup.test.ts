/**
 * D284 (١): تشغيل الاستوديو لا ينتظر المجلد المشترك بلا حد. lsof محدود بزمن ولا يُنتظر العالق، والبديل فحص المنفذ بلا lsof
 * (والاستوديو يعرّف نفسه على /__bal/instance)؛ والمجلد يُفحص في عملية منفصلة بمهلة ونتيجة محفوظة، والمعلّق = غير متصل.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { freePort, INSTANCE_PATH, instanceOf, listeners, portFree, runLimited } from "../scripts/studioInstance.mjs";
import {
  probeShare, resetShareReach, shareReach, shareReachCached, shareReachMessage, SHARE_PROBE_TIMEOUT_MS, WINDOWS_NOT_CONNECTED,
} from "../src/render/worker/shareReach";
import { sceneWorkerStatus } from "../src/studio/sceneWorkerProgress";
import { workerShareLabel } from "../app/src/ui/WorkerShareBadge";

const base = mkdtempSync(path.join(os.tmpdir(), "d284-reach-"));
afterAll(() => rmSync(base, { recursive: true, force: true }));
afterEach(() => resetShareReach());
const posix = process.platform !== "win32";

/** lsof مزيف يعلق (كما على مجلد smbfs معلّق) */
const hangingLsof = () => {
  const f = path.join(base, `lsof-hang-${Math.random().toString(36).slice(2)}`);
  writeFileSync(f, "#!/bin/sh\nexec sleep 30\n");
  chmodSync(f, 0o755);
  return f;
};
const randomPort = () => 47000 + Math.floor(Math.random() * 1500);

describe("D284: أوامر التشغيل محدودة بزمن", () => {
  it.skipIf(!posix)("runLimited يعود بـ null عند المهلة ولا ينتظر العملية", async () => {
    const t = Date.now();
    expect(await runLimited("/bin/sh", ["-c", "sleep 30"], 300)).toBeNull();
    expect(Date.now() - t).toBeLessThan(2_000);
    expect(await runLimited("/bin/sh", ["-c", "echo hi"], 3_000)).toBe("hi\n");
    expect(await runLimited("/no/such/command", [], 1_000)).toBeNull();
  });

  it.skipIf(!posix)("lsof عالق: listeners يعيد null خلال المهلة، والمنفذ الفارغ يُؤخذ بلا انتظار", async () => {
    const lsof = hangingLsof();
    const t = Date.now();
    expect(await listeners(randomPort(), { lsof, timeoutMs: 300 })).toBeNull();
    expect(Date.now() - t).toBeLessThan(2_000);
    const port = randomPort();
    expect(await freePort(port, base, { lsof, timeoutMs: 300, log: () => {}, error: () => {} })).toBe(true);
  });

  it.skipIf(!posix)("lsof عالق والمنفذ لاستوديو أقدم من هذا المجلد: يُعرف من /__bal/instance ويُغلق", async () => {
    const ours = path.join(base, "studio");
    mkdirSync(ours, { recursive: true });
    const port = randomPort();
    const code = `const ours=${JSON.stringify(ours)};require("http").createServer((q,r)=>{if(q.url===${JSON.stringify(INSTANCE_PATH)}){r.end(JSON.stringify({pid:process.pid,root:ours}))}else r.end("x")}).listen(${port},"127.0.0.1",()=>console.log("up"))`;
    const old = await new Promise<ChildProcess>((resolve) => {
      const child = spawn(process.execPath, ["-e", code], { cwd: ours, stdio: ["ignore", "pipe", "ignore"] });
      child.stdout!.once("data", () => resolve(child));
    });
    try {
      expect(await instanceOf(port)).toEqual({ pid: old.pid, root: ours });
      const msgs: string[] = [];
      const t = Date.now();
      expect(await freePort(port, ours, { lsof: hangingLsof(), timeoutMs: 300, log: (m) => msgs.push(m), error: (m) => msgs.push(m) })).toBe(true);
      expect(await portFree(port)).toBe(true);
      expect(Date.now() - t).toBeLessThan(10_000);
      expect(msgs.join("\n")).toMatch(/استوديو أقدم من هذا المجلد/);
    } finally { old.kill(); }
  });

  it.skipIf(!posix)("lsof عالق والمنفذ لبرنامج آخر: رسالة واضحة ولا قتل", async () => {
    const port = randomPort();
    const other = http.createServer((_q, r) => r.end("other"));
    await new Promise<void>((r) => other.listen(port, "127.0.0.1", () => r()));
    try {
      const errs: string[] = [];
      expect(await freePort(port, base, { lsof: hangingLsof(), timeoutMs: 300, log: () => {}, error: (m) => errs.push(m) })).toBe(false);
      expect(errs.join("\n")).toMatch(/مشغول ببرنامج آخر/);
    } finally { other.close(); }
  });

  it("لا أمر متزامن بلا حد في أدوات التشغيل، ولا وصول مباشر إلى المجلد في تشغيل الخادم", () => {
    const inst = readFileSync(path.join(import.meta.dirname, "..", "scripts", "studioInstance.mjs"), "utf8");
    expect(inst).not.toMatch(/(execFileSync|spawnSync|execSync)\(/);
    expect(inst).toMatch(/"-b"/);
    const api = readFileSync(path.join(import.meta.dirname, "..", "app", "server", "api.ts"), "utf8");
    expect(api).not.toMatch(/existsSync\(share\)/);
    expect(api).toMatch(/startShareMonitor\(share\)/);
    const sw = readFileSync(path.join(import.meta.dirname, "..", "src", "studio", "sceneToWorker.ts"), "utf8");
    expect(sw).not.toMatch(/existsSync\(share\)/);
  });
});

describe("D284: هل المجلد المشترك يرد؟ (عملية منفصلة بمهلة ١٠ ث، ونتيجة محفوظة)", () => {
  it("المهلة ١٠ ثوانٍ، والسطر للمالك «الويندوز مش متصل»", () => {
    expect(SHARE_PROBE_TIMEOUT_MS).toBe(10_000);
    expect(shareReachMessage({ share: "/Volumes/bal-share", state: "hung" })).toMatch(new RegExp(`^${WINDOWS_NOT_CONNECTED}`));
    expect(shareReachMessage({ share: "/Volumes/bal-share", state: "not-mounted" })).toMatch(/غير موصول/);
  });

  it("مجلد موجود = متصل، وغائب = غير موصول (فحص حقيقي في عملية منفصلة)", async () => {
    expect(await probeShare(base, 10_000)).toBe("connected");
    expect(await probeShare(path.join(base, "missing"), 10_000)).toBe("not-mounted");
  });

  it("تجاوز المهلة = معلّق، ولا ينتظر العملية", async () => {
    const t = Date.now();
    expect(await probeShare(base, 1)).toBe("hung");
    expect(Date.now() - t).toBeLessThan(1_000);
  });

  it("النتيجة محفوظة، وفحص واحد في كل وقت", async () => {
    let calls = 0;
    let release!: (v: "hung") => void;
    const probe = () => { calls++; return new Promise<"hung">((r) => { release = r; }); };
    const a = shareReach("/x", { probe });
    const b = shareReach("/x", { probe });
    release("hung");
    expect((await a).state).toBe("hung");
    expect(await b).toBe(await a);
    expect(calls).toBe(1);
    expect(shareReachCached("/x")?.state).toBe("hung");
    expect((await shareReach("/x", { probe: async () => { calls++; return "connected"; } })).state).toBe("hung"); // محفوظة
    expect((await shareReach("/x", { maxAgeMs: 0, probe: async () => { calls++; return "connected"; } })).state).toBe("connected");
    expect(calls).toBe(2);
  });

  it("حالة المشاهد المرسلة: المعلّق لا يُقرأ منه شيء، ويقال «الويندوز مش متصل»", async () => {
    const share = path.join(base, "share");
    mkdirSync(path.join(share, "render-queue"), { recursive: true });
    writeFileSync(path.join(share, "render-queue", "worker.heartbeat.json"), JSON.stringify({ host: "w", pid: 1, at: new Date().toISOString(), state: "idle", protocol: 2 }));
    const scriptPath = path.join(base, "ep", "script.md");
    const hung = await sceneWorkerStatus(scriptPath, { share, reach: "hung" });
    expect(hung.worker).toMatchObject({ mounted: false, online: false });
    const ok = await sceneWorkerStatus(scriptPath, { share, reach: "connected" });
    expect(ok.worker).toMatchObject({ mounted: true, online: true });
  });

  it("سطر أعلى الاستوديو: يظهر حين لا يرد المجلد على الماك وحده", () => {
    expect(workerShareLabel(null)).toBe("");
    expect(workerShareLabel({ relevant: true, state: "connected", message: "" })).toBe("");
    expect(workerShareLabel({ relevant: false, state: "not-mounted", message: "" })).toBe("");
    expect(workerShareLabel({ relevant: true, state: "hung", message: "x", label: WINDOWS_NOT_CONNECTED })).toBe("الويندوز مش متصل");
    expect(workerShareLabel({ relevant: true, state: "not-mounted", message: "x" })).toBe("الويندوز مش متصل");
  });
});
