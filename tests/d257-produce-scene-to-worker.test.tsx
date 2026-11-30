/**
 * D257 (D232): «إنتاج المشهد» / «إعادة الإنتاج» / «أنتج هذا المشهد» في الاستوديو على الماك ترسل المشهد وحده إلى طابور جهاز
 * الرندر (الويندوز) كما يفعل `bal worker-submit-scenes <الحلقة> --scenes <المشهد> --share …`، ولا يُرندر شيء على الماك.
 * كان الزر يستدعي الرندر المحلي فيرفضه حارس D232 خطأً غير متوقع (500) بلا سبب مفهوم.
 *
 * فوق خادم الاستوديو الحقيقي والسجل الحقيقي: الإرسال (submitStudioScenes) مُحاكى وحده، والرندر المحلي مُحاكى ليُثبت أنه لا
 * يُستدعى. ثم الواجهة: رسالة «أُرسل المشهد إلى جهاز الرندر…» أو سبب الرفض العربي كما هو.
 */
import React from "react";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdtemp, mkdir, rm, rmdir, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { balApi } from "../app/server/api";
import { DecisionPanel } from "../app/src/workspace/sceneProduction/FinalSteps";
import { sceneRenderTarget, shareNotMountedMessage, studioSharePath } from "../src/studio/sceneToWorker";
import { grantMacRenderPermit, revokeMacRenderPermit } from "../src/render/macRenderPermit";
import { PREP_VALID_TAIL } from "./fixtures/prepValidScript";
import { passEditor } from "./fixtures/editorPass";

const repo = path.resolve(import.meta.dirname, "..");
const CH = "balislam";
const EP = "984";
const EP_DIR = "984-scene-to-worker";
const ffmpeg = (args: string[]) => execFileSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args]);

type Submit = { ep: string; share: string; scenes?: string[] };
const submits: Submit[] = [];
const localRenders: string[] = [];
/** Test-only: the worker submit (no git, no share copy) and the Mac's local Remotion render (must never run here). */
const stubs = (): Plugin => ({
  name: "d257-stubs",
  enforce: "pre",
  resolveId(source, importer) {
    const from = importer?.replace(/\\/g, "/") ?? "";
    if (source === "../render/worker/studioJobs" && from.includes("/src/studio/sceneToWorker.ts")) return "\0d257-submit-stub";
    if (source === "./episode" && from.includes("/src/render/shotsPreview.ts")) return "\0d257-render-stub";
    return null;
  },
  load(id) {
    if (id === "\0d257-submit-stub") return `
      export const submitStudioScenes = async (ep, share, o) => {
        globalThis.__d257Submits.push({ ep, share, scenes: o?.scenes });
        if (globalThis.__d257SubmitError) throw new Error(globalThis.__d257SubmitError);
        // D262: «لم يُحفظ بعد» من assertCommitMatchesWorkingTree (رمز NOT_SAVED_YET)
        if (globalThis.__d262NotSaved) throw Object.assign(new Error(globalThis.__d262NotSaved), { code: "NOT_SAVED_YET" });
        const id = "balislam-984-scene-" + o.scenes[0] + "-0123456789ab";
        return globalThis.__d257Existing ? { sent: [], existing: [id], commit: "c".repeat(40) } : { sent: [id], existing: [], commit: "c".repeat(40) };
      };`;
    if (id === "\0d257-render-stub") return `
      export const renderEpisode = async (o) => { globalThis.__d257LocalRenders.push(o.outFile); throw new Error("no local render in this test"); };`;
    return null;
  },
});

let root = "";
let epDir = "";
let share = "";
let vite: ViteDevServer;
let server: http.Server;
let base = "";
const saved: Record<string, string | undefined> = {};
const ENV_KEYS = ["BAL_CHANNELS_DIR", "BAL_ENV_FILE", "BAL_WORKFLOW_HMAC_KEY", "BAL_DRIVE_PREVIEWS_DIR", "ELEVENLABS_API_KEY", "BAL_SHARE", "BAL_SCENE_RENDER_TARGET"];

const call = async (method: string, route: string, body?: unknown) => {
  const r = await fetch(`${base}/api/${route}${route.includes("?") ? "&" : "?"}channel=${CH}`, {
    method,
    headers: { "sec-fetch-site": "same-origin", ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: parsed };
};
const state = async () => {
  const r = await call("GET", `episodes/${EP}/scene-production`);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
};
const decide = (cmd: Record<string, unknown>) => call("POST", `episodes/${EP}/scene-production`, cmd);
const produce = (sceneId: string, expectedSha256: string) => call("POST", `episodes/${EP}/scene-av-render`, { sceneId, expectedSha256 });

const scenes = [{ id: "c1-s1", narration: "الصبر مفتاح الفرج." }];

beforeAll(async () => {
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  await mkdir(path.join(repo, "renders"), { recursive: true });
  root = await mkdtemp(path.join(repo, "renders", "scene-to-worker-"));
  share = await mkdtemp(path.join(os.tmpdir(), "bal-share-"));
  const chDir = path.join(root, CH);
  epDir = path.join(chDir, "episodes", EP_DIR);
  await mkdir(epDir, { recursive: true });
  for (const f of ["channel.json", "identity.json", "identity.default.json", "pronunciation.json"])
    await copyFile(path.join(repo, "channels", CH, f), path.join(chDir, f));
  process.env.BAL_CHANNELS_DIR = root;
  process.env.BAL_ENV_FILE = path.join(root, ".env");
  process.env.BAL_SHARE = share;
  // The Mac's behaviour on any test machine (on Linux the studio would otherwise render locally).
  process.env.BAL_SCENE_RENDER_TARGET = "worker";
  delete process.env.BAL_WORKFLOW_HMAC_KEY;
  delete process.env.BAL_DRIVE_PREVIEWS_DIR;
  delete process.env.ELEVENLABS_API_KEY;
  Object.assign(globalThis as any, { __d257Submits: submits, __d257LocalRenders: localRenders, __d257SubmitError: undefined, __d257Existing: false });

  await writeFile(path.join(epDir, "script.md"),
    `---\ntitle: "مفتاح الفرج"\ndomain: psychology\nepisode: "${EP}"\n---\n## الفصل 1 · تجربة\n${scenes.map((s) => s.narration).join("\n")}\n` + PREP_VALID_TAIL);
  await passEditor(path.join(epDir, "script.md"));
  await writeFile(path.join(epDir, "plan.json"), JSON.stringify({
    channel: CH, episode: EP, title: "مفتاح الفرج",
    chapters: [{ number: 1, title: "تجربة", scenes: scenes.map((s, i) => ({
      id: s.id, template: "big-question", line: 7 + i, narration: s.narration, sfx: [], props: { text: s.narration.split(" ")[0] },
    })) }],
  }, null, 2));
  const voice = path.join(epDir, "voice");
  await mkdir(voice);
  const index: Record<string, unknown> = {};
  for (const s of scenes) {
    ffmpeg(["-f", "lavfi", "-i", "sine=frequency=300:duration=1.5", "-c:a", "libmp3lame", "-b:a", "64k", path.join(voice, `${s.id}.mp3`)]);
    index[s.id] = { file: `${s.id}.mp3`, hash: createHash("sha1").update(s.narration).digest("hex").slice(0, 12), text: s.narration, duration: 1.5, words: [] };
  }
  await writeFile(path.join(voice, "index.json"), JSON.stringify(index, null, 2));

  vite = await createServer({
    configFile: false, root: path.join(repo, "app"), logLevel: "error", appType: "custom",
    plugins: [stubs(), balApi()],
    server: { middlewareMode: true, hmr: false, watch: null, fs: { allow: [repo, root] } },
  });
  server = http.createServer(vite.middlewares);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  let s = await state();
  expect((await decide({ action: "approve-script", reviewed: true, expectedSha256: s.script.sha256 })).status).toBe(200);
  expect((await call("PUT", `episodes/${EP}/storyboard`, { action: "approve", auditNote: "راجعت اللوحة بصريًا: النص والتكوين والتوقيت مطابقة للسكريبت." })).status).toBe(200);
  s = await state();
  expect((await decide({ action: "approve-storyboard", reviewed: true, expectedSha256: s.storyboard.sha256 })).status).toBe(200);
}, 120_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
  await vite?.close();
  for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  for (const k of ["__d257Submits", "__d257LocalRenders", "__d257SubmitError", "__d257Existing", "__d262NotSaved"]) delete (globalThis as any)[k];
  if (root) await rm(root, { recursive: true, force: true });
  if (share) await rm(share, { recursive: true, force: true });
  await rm(path.join(repo, "renders", ".private-media", "_render", CH, EP_DIR), { recursive: true, force: true });
  for (const dir of [path.join(repo, "renders", ".private-media", "_render", CH), path.join(repo, "renders", ".private-media", "_render"), path.join(repo, "renders", ".private-media")])
    await rmdir(dir).catch(() => undefined);
});

describe("D257: «إنتاج المشهد» على الماك يرسل المشهد إلى جهاز الرندر (خادم الاستوديو الحقيقي)", () => {
  it("يرسل المشهد وحده بالمجلد المشترك، ويرد «أُرسل المشهد إلى جهاز الرندر…»، ولا رندر على الماك ولا معاينة ولا اعتماد", async () => {
    submits.length = 0;
    const s = await state();
    const r = await produce("c1-s1", s.scenes[0].sourceSha256);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body).toMatchObject({ ok: true, queued: true, sceneId: "c1-s1", fresh: true, job: "balislam-984-scene-c1-s1-0123456789ab", commit: "cccccccc" });
    expect(r.body.message).toMatch(/^أُرسل المشهد إلى جهاز الرندر \(الويندوز\)/);
    expect(submits).toEqual([{ ep: EP, share, scenes: ["c1-s1"] }]);
    expect(localRenders).toEqual([]);
    expect(existsSync(path.join(epDir, "previews", "scene-c1-s1-av.mp4"))).toBe(false);
    const after = await state();
    expect(after.scenes[0]).toMatchObject({ approved: false });
    expect(after.scenes[0].status).not.toBe("in_review");
  });

  it("المرسل من قبل بالمدخلات نفسها: يقول ذلك ولا يكرر المهمة", async () => {
    (globalThis as any).__d257Existing = true;
    try {
      const s = await state();
      const r = await produce("c1-s1", s.scenes[0].sourceSha256);
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ queued: true, fresh: false });
      expect(r.body.message).toMatch(/مرسل من قبل إلى جهاز الرندر/);
    } finally { (globalThis as any).__d257Existing = false; }
  });

  it("المجلد المشترك غير موصول: 409 بالسبب العربي، ولا إرسال ولا رندر", async () => {
    submits.length = 0;
    const missing = path.join(share, "not-mounted");
    process.env.BAL_SHARE = missing;
    try {
      const s = await state();
      const r = await produce("c1-s1", s.scenes[0].sourceSha256);
      expect(r.status).toBe(409);
      // the owner's text shortens long paths (ownerText); the reason itself is word for word
      const [head, tail] = shareNotMountedMessage(missing).split(missing);
      expect(r.body.error).toMatch(new RegExp(`^${head!.replace(/[()]/g, "\\$&")}.*not-mounted${tail!.replace(/[().]/g, "\\$&")}$`));
      expect(r.body.errorId).toBeUndefined();
      expect(submits).toEqual([]);
      expect(localRenders).toEqual([]);
    } finally { process.env.BAL_SHARE = share; }
  });

  it("رفض الإرسال (ملفات غير محفوظة، بوابة): 409 بنصه العربي كما هو، لا «مشكلة» 500", async () => {
    const why = "ملفات الحلقة أو الكود تختلف عن آخر commit، والعامل يرندر الـcommit حرفيًا. احفظها أولًا (الحفظ الآلي في الاستوديو) ثم أعد الإرسال:";
    (globalThis as any).__d257SubmitError = why;
    try {
      const s = await state();
      const r = await produce("c1-s1", s.scenes[0].sourceSha256);
      expect(r.status).toBe(409);
      expect(r.body.error).toBe(why);
      expect(r.body.errorId).toBeUndefined();
      expect(localRenders).toEqual([]);
    } finally { (globalThis as any).__d257SubmitError = undefined; }
  });

  it("D262: تعديلات لم تُحفظ في main بعد: لا رفض ولا صمت؛ «ينتظر حفظ تعديلاتك…» فورًا، والنية محفوظة تظهر في حالة المشهد", async () => {
    (globalThis as any).__d262NotSaved = "ملفات الحلقة أو الكود تختلف عن آخر commit، والعامل يرندر الـcommit حرفيًا.";
    const intents = path.join(epDir, "out", "worker-studio", "produce-intents.json");
    try {
      const s = await state();
      const r = await produce("c1-s1", s.scenes[0].sourceSha256);
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(r.body).toMatchObject({ ok: true, queued: false, waiting: "save", sceneId: "c1-s1" });
      expect(r.body.message).toMatch(/^ينتظر حفظ تعديلاتك في المستودع/);
      expect(existsSync(intents)).toBe(true);
      const w = await call("GET", `episodes/${EP}/scene-worker`);
      expect(w.status).toBe(200);
      expect(w.body.inFlight).toBe(true);
      expect(w.body.scenes["c1-s1"]).toMatchObject({ stage: "saving" });
      expect(w.body.scenes["c1-s1"].message).toMatch(/^ينتظر حفظ تعديلاتك/);
      expect(localRenders).toEqual([]);
    } finally {
      (globalThis as any).__d262NotSaved = undefined;
      // the studio's loop would send it by itself once saved; this test leaves nothing behind for the next ones
      await rm(intents, { force: true });
    }
    const after = await call("GET", `episodes/${EP}/scene-worker`);
    expect(after.body).toMatchObject({ inFlight: false, scenes: {} });
  });

  it("البوابات كما هي: بصمة مدخلات قديمة تُرفض قبل أي إرسال", async () => {
    submits.length = 0;
    const r = await produce("c1-s1", "f".repeat(64));
    expect(r.status).toBe(409);
    expect(submits).toEqual([]);
    expect(localRenders).toEqual([]);
  });
});

describe("D257: أين يُنتج المشهد", () => {
  it("الماك يرسل إلى جهاز الرندر؛ وإذن المالك الصريح لهذه المرة (D232) يبقيه على الماك؛ وغير الماك يرندر محليًا", async () => {
    const prevTarget = process.env.BAL_SCENE_RENDER_TARGET;
    const prevPermit = process.env.BAL_MAC_RENDER_PERMIT_FILE;
    const dir = await mkdtemp(path.join(os.tmpdir(), "d257-permit-"));
    process.env.BAL_MAC_RENDER_PERMIT_FILE = path.join(dir, "mac-render-permit.json");
    delete process.env.BAL_SCENE_RENDER_TARGET;
    try {
      expect(await sceneRenderTarget("darwin")).toBe("worker");
      expect(await sceneRenderTarget("linux")).toBe("local");
      expect(await sceneRenderTarget("win32")).toBe("local");
      await grantMacRenderPermit({ ownerWords: "اختبار آلي: إذن رندر في مجلد مؤقت" });
      expect(await sceneRenderTarget("darwin")).toBe("local");
      await revokeMacRenderPermit();
      expect(await sceneRenderTarget("darwin")).toBe("worker");
      process.env.BAL_SCENE_RENDER_TARGET = "worker";
      expect(await sceneRenderTarget("linux")).toBe("worker");
      // no value forces a render on the Mac
      process.env.BAL_SCENE_RENDER_TARGET = "local";
      expect(await sceneRenderTarget("darwin")).toBe("worker");
    } finally {
      if (prevTarget === undefined) delete process.env.BAL_SCENE_RENDER_TARGET; else process.env.BAL_SCENE_RENDER_TARGET = prevTarget;
      if (prevPermit === undefined) delete process.env.BAL_MAC_RENDER_PERMIT_FILE; else process.env.BAL_MAC_RENDER_PERMIT_FILE = prevPermit;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("المجلد المشترك: BAL_SHARE كما في النسخة اليومية من السجل، وإلا /Volumes/bal-share", () => {
    const prev = process.env.BAL_SHARE;
    try {
      delete process.env.BAL_SHARE;
      expect(studioSharePath()).toBe("/Volumes/bal-share");
      process.env.BAL_SHARE = "/x/share";
      expect(studioSharePath()).toBe("/x/share");
    } finally { if (prev === undefined) delete process.env.BAL_SHARE; else process.env.BAL_SHARE = prev; }
  });
});

describe("D257: الواجهة تقول ما حدث", () => {
  const panel = (m: Record<string, unknown>) => renderToStaticMarkup(
    <DecisionPanel m={{ data: null, error: "", renderMsg: "", humanReviewFocus: [], workerOf: () => null, ...m } as never}
      p={{ episodeId: "984", onOpenScene: () => {}, onOpenPublish: () => {}, onOpenReview: () => {}, onUpdated: () => {} } as never} />);

  it("بعد الإرسال: سطر حالة «أُرسل المشهد إلى جهاز الرندر…»؛ وعند الرفض: السبب العربي نفسه تنبيهًا، بلا سطر الإرسال", () => {
    const sent = panel({ renderMsg: "أُرسل المشهد إلى جهاز الرندر (الويندوز)، ولا يُرندر شيء على الماك." });
    expect(sent).toMatch(/role="status"[^>]*>[^<]*أُرسل المشهد إلى جهاز الرندر/);
    const refused = panel({ error: "لم يُرسل المشهد: المجلد المشترك لجهاز الرندر (/Volumes/bal-share) غير موصول على هذا الماك.", renderMsg: "أُرسل المشهد" });
    expect(refused).toMatch(/role="alert"[^>]*>[^<]*لم يُرسل المشهد: المجلد المشترك/);
    expect(refused).not.toContain("أُرسل المشهد");
  });

  it("الزر في «٢ المشاهد» و«القرار الحالي» يمر على الدالة نفسها، وهي تحفظ رسالة الإرسال للمشهد نفسه وتعرض أي رفض", () => {
    const hook = readFileSync(path.join(repo, "app/src/workspace/sceneProduction/useSceneProduction.ts"), "utf8");
    expect(hook).toMatch(/const r = await api\.renderSceneAv\([^)]*\);[^]*?if \(r\.queued \|\| r\.waiting\) \{ setSentToWorker\(\{ id: sceneId, text: r\.message \}\);/);
    expect(hook).toMatch(/catch \(e\) \{\s*setError\(\(e as Error\)\.message\);/);
    expect(hook).toContain("renderMsg: sentToWorker && sentToWorker.id === currentId ? sentToWorker.text : \"\"");
    const step = readFileSync(path.join(repo, "app/src/workspace/sceneProduction/SceneStep.tsx"), "utf8");
    expect(step).toContain('m.renderMsg && !m.error ? <p className="sp-hint s3-sent-worker" role="status">');
  });
});
