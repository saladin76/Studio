/** استوديو واحد على المنفذ (D101): أدوات scripts/studio.mjs، منفصلة لتُختبر. */
import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import http from "node:http";
import net from "node:net";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * D284: كل أمر خارجي هنا محدود بزمن، ولا انتظار لعملية عالقة. كان `lsof` بلا حد: يفحص كل الملفات المفتوحة، فإن علِق
 * المجلد المشترك (`/Volumes/bal-share`، smbfs) دخل حالة لا تُقاطَع (U) وعلِق تشغيل الاستوديو كله ولم تفتح الصفحة.
 * `execFileSync` بمهلة لا يكفي: يقتل العملية ثم ينتظر خروجها، والعالقة في النواة لا تخرج. فالأمر يُشغَّل غير متزامن،
 * وعند المهلة يُقتل ويُترك (unref) ويُكمَل بلا نتيجة.
 */
export const COMMAND_TIMEOUT_MS = 5_000;
/** يشغّل أمرًا ويعيد مخرجه، أو null إن تجاوز المهلة أو تعذّر تشغيله */
export const runLimited = (cmd, args, timeoutMs = COMMAND_TIMEOUT_MS) => new Promise((resolve) => {
  let out = "";
  let done = false;
  const finish = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
  let child;
  try { child = spawn(cmd, args, { stdio: ["ignore", "pipe", "ignore"] }); }
  catch { resolve(null); return; }
  const timer = setTimeout(() => {
    try { child.kill("SIGKILL"); } catch { /* انتهى */ }
    child.stdout?.destroy();
    child.unref();
    finish(null);
  }, timeoutMs);
  child.stdout.on("data", (d) => { out += d.toString("utf8"); });
  child.on("error", () => finish(null));
  child.on("close", () => finish(out));
});

export const portFree = (port) => new Promise((resolve) => {
  const s = net.createServer();
  s.once("error", () => resolve(false));
  s.once("listening", () => s.close(() => resolve(true)));
  s.listen(port, "127.0.0.1");
});

/**
 * pids التي تستمع على المنفذ (lsof على الماك ولينكس)، أو null إن لم يجب lsof في المهلة.
 * `-b` يمنع lsof من الدوال التي قد تعلق (stat/readlink على الملفات)، والبحث على TCP وحده.
 */
export const listeners = async (port, { lsof = "lsof", timeoutMs = COMMAND_TIMEOUT_MS } = {}) => {
  const out = await runLimited(lsof, ["-b", "-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], timeoutMs);
  if (out === null) return null;
  return out.split("\n").map((x) => Number(x.trim())).filter((n) => n > 0 && n !== process.pid);
};
/** مجلد عمل العملية (lsof -d cwd)، أو null */
export const cwdOf = async (pid, { lsof = "lsof", timeoutMs = COMMAND_TIMEOUT_MS } = {}) => {
  const out = await runLimited(lsof, ["-b", "-a", "-p", String(pid), "-d", "cwd", "-Fn"], timeoutMs);
  const line = out?.split("\n").find((l) => l.startsWith("n"));
  if (!line) return null;
  try { return realpathSync(line.slice(1)); } catch { return null; }
};
export const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** D284: مسار يجيب عنه الاستوديو نفسه (app/server/api.ts): رقم عمليته ومجلده، بديلًا عن lsof حين لا يجيب */
export const INSTANCE_PATH = "/__bal/instance";
/** من يستمع على المنفذ إن كان استوديو (يجيب INSTANCE_PATH في ثانيتين)، وإلا null */
export const instanceOf = (port, timeoutMs = 2_000) => new Promise((resolve) => {
  const req = http.get({ host: "127.0.0.1", port, path: INSTANCE_PATH, timeout: timeoutMs }, (res) => {
    let body = "";
    res.on("data", (d) => { body += d; });
    res.on("end", () => {
      try {
        const j = JSON.parse(body);
        resolve(Number.isInteger(j?.pid) && typeof j?.root === "string" ? { pid: j.pid, root: j.root } : null);
      } catch { resolve(null); }
    });
  });
  req.on("timeout", () => { req.destroy(); resolve(null); });
  req.on("error", () => resolve(null));
});

const realOf = (p) => { try { return realpathSync(p); } catch { return p; } };

/** يغلق استوديوهات هذا المجلد على المنفذ؛ يعيد false إن كان المنفذ لبرنامج آخر. */
export const freePort = async (port, root, { strict = true, log = console.log, error = console.error, lsof, timeoutMs } = {}) => {
  if (await portFree(port)) return true;
  // cwdOf يعيد المسار الحقيقي؛ فيُقارن بالمسار الحقيقي للمجلد (KI-094: /var ← /private/var على الماك)
  const real = realOf(root);
  let pids = await listeners(port, { lsof, timeoutMs });
  let ours;
  if (pids === null) {
    // D284: lsof لم يجب (غالبًا مجلد مشترك معلّق): يُسأل الاستوديو الذي على المنفذ نفسه، بلا lsof
    const inst = await instanceOf(port);
    pids = inst ? [inst.pid] : [];
    ours = inst && realOf(inst.root) === real && inst.pid !== process.pid ? [inst.pid] : [];
    if (!inst) log(`[studio] lsof لم يجب خلال ${Math.round((timeoutMs ?? COMMAND_TIMEOUT_MS) / 1000)} ث (قد يكون المجلد المشترك معلّقًا)؛ فُحص المنفذ بلا lsof.`);
  } else {
    ours = [];
    for (const p of pids) if (await cwdOf(p, { lsof, timeoutMs }) === real) ours.push(p);
  }
  if (!pids.length || ours.length < pids.length) {
    if (strict) {
      error(`\n✗ المنفذ ${port} مشغول ببرنامج آخر غير الاستوديو${pids.length ? ` (رقم العملية ${pids.join("، ")})` : ""}.`);
      error("  أغلق ذلك البرنامج ثم شغّل npm run app من جديد. لا يعمل الاستوديو على منفذ آخر حتى لا تعمل نسختان معًا.");
    }
    return false;
  }
  log(`[studio] استوديو أقدم من هذا المجلد يعمل على المنفذ ${port}؛ يُغلق الآن…`);
  for (const p of ours) { try { process.kill(p, "SIGTERM"); } catch { /* انتهى */ } }
  for (let i = 0; i < 40 && !(await portFree(port)); i++) await sleep(250);
  if (!(await portFree(port))) {
    for (const p of ours.filter(alive)) { try { process.kill(p, "SIGKILL"); } catch { /* انتهى */ } }
    for (let i = 0; i < 20 && !(await portFree(port)); i++) await sleep(250);
  }
  return portFree(port);
};
