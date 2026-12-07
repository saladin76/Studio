/**
 * QA-04 (C2 stale decisions, C8 concurrent writers) over the real Studio server and the signed scene ledger: the same
 * «إرسال للمراجعة» sent several times at once records ONE event, and sent again after the approval (a stale tab)
 * neither reopens the scene nor touches the ledger. Harness from tests/publish-drive-server.test.ts.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFile, mkdtemp, mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { balApi } from "../app/server/api";
import { PREP_VALID_TAIL } from "./fixtures/prepValidScript";
import { passEditor } from "./fixtures/editorPass";
import { grantTestMacRenderPermit } from "./helpers/macRenderPermit";

const repo = path.resolve(import.meta.dirname, "..");
const CH = "balislam";
const EP = "984";
const EP_DIR = "984-resubmit";
/** No passphrase (owner decision 9 Nov): a page of another site is refused (403); the Studio page is the owner. */
const CROSS = { origin: "https://evil.example" };

const ffmpeg = (args: string[]) => execFileSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args]);
/** The same small, playable H.264 + AAC clip every stubbed scene render writes. */
const avClip = (out: string, seconds = 2, freq = 440) => ffmpeg([
  "-f", "lavfi", "-i", `testsrc=size=320x180:rate=30:duration=${seconds}`,
  "-f", "lavfi", "-i", `sine=frequency=${freq}:duration=${seconds}`,
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast", "-c:a", "aac", "-b:a", "64k",
  "-shortest", "-movflags", "+faststart", out,
]);

/** Test-only: replace the Remotion render behind the scene AV route with an ffmpeg clip. */
const stubbedRenders: string[] = [];
const renderStub = (): Plugin => ({
  name: "e2e-stub-remotion-render",
  enforce: "pre",
  resolveId(source, importer) {
    if (source === "./episode" && importer?.replace(/\\/g, "/").includes("/src/render/shotsPreview.ts")) return "\0e2e-render-stub";
    return null;
  },
  load(id) {
    if (id !== "\0e2e-render-stub") return null;
    return `
      import { execFileSync } from "node:child_process";
      import { mkdirSync } from "node:fs";
      import path from "node:path";
      export const renderEpisode = async (o) => {
        mkdirSync(path.dirname(o.outFile), { recursive: true });
        execFileSync("ffmpeg", ["-nostdin","-hide_banner","-loglevel","error","-y",
          "-f","lavfi","-i","testsrc=size=320x180:rate=30:duration=2",
          "-f","lavfi","-i","sine=frequency=330:duration=2",
          "-c:v","libx264","-pix_fmt","yuv420p","-preset","ultrafast","-c:a","aac","-b:a","64k",
          "-shortest","-movflags","+faststart", o.outFile]);
        globalThis.__e2eStubRenders?.push(o.plan.chapters.flatMap((c) => c.scenes.map((s) => s.id)).join(","));
        return o.outFile;
      };`;
  },
});

let root = "";
let epDir = "";
let vite: ViteDevServer;
let server: http.Server;
let base = "";
const saved: Record<string, string | undefined> = {};
const ENV_KEYS = ["BAL_CHANNELS_DIR", "BAL_ENV_FILE", "BAL_WORKFLOW_HMAC_KEY", "BAL_DRIVE_PREVIEWS_DIR", "BAL_DRIVE_PUBLISH_DIR", "ELEVENLABS_API_KEY"];

type Res = { status: number; body: any };
const call = async (method: string, route: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res> => {
  const r = await fetch(`${base}/api/${route}${route.includes("?") ? "&" : "?"}channel=${CH}`, {
    method,
    headers: { "sec-fetch-site": "same-origin", ...(body !== undefined ? { "content-type": "application/json" } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* binary */ }
  return { status: r.status, body: parsed };
};
const state = async () => {
  const r = await call("GET", `episodes/${EP}/scene-production`);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
};
const decide = (cmd: Record<string, unknown>, headers: Record<string, string> = {}) => call("POST", `episodes/${EP}/scene-production`, cmd, headers);
const render = (sceneId: string, expectedSha256: string, headers: Record<string, string> = {}) =>
  call("POST", `episodes/${EP}/scene-av-render`, { sceneId, expectedSha256 }, headers);


const scenes = [{ id: "c1-s1", narration: "الصبر مفتاح الفرج." }];
const planOf = (s2text = "الشكر") => ({
  channel: CH, episode: EP, title: "مفتاح الفرج",
  chapters: [{ number: 1, title: "تجربة", scenes: scenes.map((s, i) => ({
    id: s.id, template: "big-question", line: 7 + i, narration: s.narration, sfx: [],
    props: { text: s.id === "c1-s2" ? s2text : s.narration.split(" ")[0] },
  })) }],
});

beforeAll(async () => {
  await grantTestMacRenderPermit();
  for (const k of ENV_KEYS) saved[k] = process.env[k];
  // Inside the Studio root (git-ignored renders/), because media routes refuse files outside it.
  await mkdir(path.join(repo, "renders"), { recursive: true });
  root = await mkdtemp(path.join(repo, "renders", "resubmit-"));
  const chDir = path.join(root, CH);
  epDir = path.join(chDir, "episodes", EP_DIR);
  await mkdir(epDir, { recursive: true });
  for (const f of ["channel.json", "identity.json", "identity.default.json", "pronunciation.json"])
    await copyFile(path.join(repo, "channels", CH, f), path.join(chDir, f));
  process.env.BAL_CHANNELS_DIR = root;
  process.env.BAL_ENV_FILE = path.join(root, ".env");
  delete process.env.BAL_WORKFLOW_HMAC_KEY; // generated into the temp .env by the server, as on the Mac
  delete process.env.BAL_DRIVE_PREVIEWS_DIR;
  delete process.env.BAL_DRIVE_PUBLISH_DIR;
  delete process.env.ELEVENLABS_API_KEY;
  (globalThis as any).__e2eStubRenders = stubbedRenders;

  await writeFile(path.join(epDir, "script.md"),
    `---\ntitle: "مفتاح الفرج"\ndomain: psychology\nepisode: "${EP}"\n---\n## الفصل 1 · تجربة\n${scenes.map((s) => s.narration).join("\n")}\n` + PREP_VALID_TAIL);
  await passEditor(path.join(epDir, "script.md"));
  await writeFile(path.join(epDir, "plan.json"), JSON.stringify(planOf(), null, 2));
  const voice = path.join(epDir, "voice");
  await mkdir(voice);
  const index: Record<string, unknown> = {};
  for (const [i, s] of scenes.entries()) {
    const file = `${s.id}.mp3`;
    ffmpeg(["-f", "lavfi", "-i", `sine=frequency=${300 + i * 50}:duration=1.5`, "-c:a", "libmp3lame", "-b:a", "64k", path.join(voice, file)]);
    index[s.id] = { file, hash: createHash("sha1").update(s.narration).digest("hex").slice(0, 12), text: s.narration, duration: 1.5, words: [] };
  }
  await writeFile(path.join(voice, "index.json"), JSON.stringify(index, null, 2));

  vite = await createServer({
    configFile: false, root: path.join(repo, "app"), logLevel: "error", appType: "custom",
    plugins: [renderStub(), balApi()],
    server: { middlewareMode: true, hmr: false, watch: null, fs: { allow: [repo, root] } },
  });
  server = http.createServer(vite.middlewares);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 120_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
  await vite?.close();
  for (const k of ENV_KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  delete (globalThis as any).__e2eStubRenders;
  if (root) await rm(root, { recursive: true, force: true });
  // Staged render media for this fixture episode only (renders/ is git-ignored).
  await rm(path.join(repo, "renders", ".private-media", "_render", CH, EP_DIR), { recursive: true, force: true });
  for (const dir of [path.join(repo, "renders", ".private-media", "_render", CH), path.join(repo, "renders", ".private-media", "_render"), path.join(repo, "renders", ".private-media")])
    await rmdir(dir).catch(() => undefined); // only if now empty

});


const ledgerFile = () => path.join(epDir, "scene-production.v1.json");
const historyLen = async () => (JSON.parse(await readFile(ledgerFile(), "utf8")) as { history: unknown[] }).history.length;
const prepared = async () => {
  let s = await state();
  if (!s.script.approved) {
    const a = await decide({ action: "approve-script", reviewed: true, expectedSha256: s.script.sha256 });
    expect(a.status, JSON.stringify(a.body)).toBe(200);
  }
  s = await state();
  if (!s.storyboard.approved) {
    expect((await call("PUT", `episodes/${EP}/storyboard`, { action: "approve", auditNote: "راجعت اللوحة بصريًا: النص والتكوين والتوقيت مطابقة للسكريبت." })).status).toBe(200);
    s = await state();
    expect((await decide({ action: "approve-storyboard", reviewed: true, expectedSha256: s.storyboard.sha256 })).status).toBe(200);
  }
  s = await state();
  const rr = await render("c1-s1", s.scenes[0].sourceSha256);
  expect(rr.status, JSON.stringify(rr.body)).toBe(200);
  return (await state()).scenes[0].sourceSha256 as string;
};

describe("«إرسال للمراجعة» of the same bytes is recorded once and never reopens an approval (real server)", () => {
  it("six concurrent submits of the same scene: one is recorded, the rest are refused, the ledger stays whole", async () => {
    const src = await prepared();
    const before = await historyLen();
    const results = await Promise.all(Array.from({ length: 6 }, () =>
      decide({ action: "submit-scene", sceneId: "c1-s1", expectedSha256: src })));
    expect(results.filter((r) => r.status === 200).length, JSON.stringify(results.map((r) => [r.status, r.body?.error]))).toBe(1);
    for (const r of results.filter((x) => x.status !== 200)) expect(r.status).toBe(409);
    expect(await historyLen()).toBe(before + 1);
    expect((await state()).scenes[0].status).toBe("in_review");
  }, 120_000);

  it("after the approval, a stale submit of the same bytes is refused and the ledger is byte-identical", async () => {
    const s = await state();
    const pv = s.scenes[0].previewSha256 as string;
    expect((await decide({ action: "approve-scene", sceneId: "c1-s1", expectedSha256: pv, confirmedWatched: true })).status).toBe(200);
    expect((await state()).scenes[0].status).toBe("approved");
    const ledger = await readFile(ledgerFile(), "utf8");
    const stale = await decide({ action: "submit-scene", sceneId: "c1-s1", expectedSha256: s.scenes[0].sourceSha256 });
    expect(stale.status).toBe(409);
    expect(JSON.stringify(stale.body)).toMatch(/already approved/);
    expect(await readFile(ledgerFile(), "utf8")).toBe(ledger);
    expect((await state()).scenes[0].status).toBe("approved");
  }, 120_000);
});
