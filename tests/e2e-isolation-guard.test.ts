/**
 * P0 (مراجعة مرشح التكامل، ٧ ديسمبر): تشغيل الاستوديو للاختبار (BAL_E2E=1، `npm run e2e:ui` ورحلات `npm run e2e`) لا يصل
 * إلى المجلد المشترك الحقيقي ولا إلى مجلد المالك ولا ملفات المستودع الحية ولا مفاتيح الإنتاج. الحماية بالكود:
 *  - الخادم نفسه يرفض البدء (قبل أي مهمة أو كتابة) إن لم يثبت العزل (src/studio/e2eIsolation.ts)؛
 *  - المهام الخلفية للإنتاج (نسخة السجل اليومية، خطة الطابور، الطابور الليلي، الترحيل، إعداد git…) لا تبدأ في الاختبار؛
 *  - مجلد العزل يُجهَّز قبل الخادم ويُحذف بعد النجاح أو الفشل (tests/e2e/isolation.ts).
 * كل المسارات هنا وهمية في مجلد مؤقت؛ لا يُلمس /Volumes ولا ملف للمالك.
 */
import os from "node:os";
import path from "node:path";
import { existsSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, mkdir, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { createServer } from "vite";
import { balApi } from "../app/server/api";
import { e2eIsolationProblems, e2eWriteTargetProblems, linksLeavingRoot, resolveWriteTarget, studioBackgroundJobsAllowed } from "../src/studio/e2eIsolation";
import { e2eWriteTargets } from "../src/studio/e2eWriteTargets";
import { assertSafeOutputDir, createE2eIsolation, projectWritesSince, withE2eIsolation } from "./e2e/isolation";

const repo = path.resolve(import.meta.dirname, "..");
const scratch: string[] = [];
const tmp = async (p: string) => { const d = await mkdtemp(path.join(os.tmpdir(), p)); scratch.push(d); return d; };
afterEach(async () => { for (const d of scratch.splice(0)) await rm(d, { recursive: true, force: true }); });

/** بيئة عزل صحيحة في مجلد وهمي، ثم يُفسدها كل اختبار بطريقة واحدة */
const isolated = async (o: { standalone?: boolean } = {}) => {
  const parent = await tmp("bal-e2e-guard-");
  const iso = await createE2eIsolation(parent, "run-", o);
  return { iso, env: { ...iso.env } as NodeJS.ProcessEnv };
};
const fakeHome = "/Users/e2e-real-owner";
const problems = (env: NodeJS.ProcessEnv) => e2eIsolationProblems(env, { realHome: fakeHome, projectRoot: repo });

describe("the isolation check (enforced in code, not a warning)", () => {
  it("a complete isolation passes", async () => {
    const { env } = await isolated({ standalone: true });
    expect(problems(env)).toEqual([]);
  });

  it("no BAL_SHARE ⇒ refused (the Studio would fall back to /Volumes/bal-share)", async () => {
    const { env } = await isolated();
    delete env.BAL_SHARE;
    expect(problems(env).join("\n")).toMatch(/BAL_SHARE: غير مضبوط/);
  });

  it("BAL_SHARE on a production share (/Volumes/…) or anywhere outside the isolation folder ⇒ refused", async () => {
    const { env } = await isolated();
    expect(problems({ ...env, BAL_SHARE: "/Volumes/bal-share" }).join("\n")).toMatch(/BAL_SHARE: خارج مجلد العزل/);
    expect(problems({ ...env, BAL_SHARE: os.tmpdir() }).join("\n")).toMatch(/BAL_SHARE: خارج مجلد العزل/);
  });

  it("no test HOME, or HOME on the owner's real home ⇒ refused (~/Desktop/للمراجعة, ~/balislam-backup)", async () => {
    const { env } = await isolated();
    expect(problems({ ...env, HOME: undefined }).join("\n")).toMatch(/HOME: غير مضبوط/);
    expect(problems({ ...env, HOME: fakeHome }).join("\n")).toMatch(/HOME: خارج مجلد العزل/);
  });

  it("a production key in the environment ⇒ refused (voice key, voice id, the device signing key)", async () => {
    const { env } = await isolated();
    for (const k of ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "BAL_WORKFLOW_HMAC_KEY"])
      expect(problems({ ...env, [k]: "x".repeat(40) }).join("\n")).toMatch(new RegExp(`${k}: مفتاح إنتاج`));
  });

  it("the repository's own .env, queue, error log, render media, Drive or update backups ⇒ refused", async () => {
    const { env } = await isolated();
    const live: Record<string, string> = {
      BAL_ENV_FILE: path.join(repo, ".env"), BAL_STUDIO_QUEUE_FILE: path.join(repo, "renders", "studio-queue.json"),
      BAL_ERRORS_FILE: path.join(repo, ".studio", "errors.jsonl"), BAL_RENDER_MEDIA_ROOT: path.join(repo, "renders", ".private-media"),
      BAL_DRIVE_PUBLISH_DIR: path.join(fakeHome, "Google Drive"), BAL_UPDATE_BACKUP_DIR: path.join(fakeHome, "balislam-backup"),
      BAL_CHANNELS_DIR: path.join(repo, "channels"), BAL_BUNDLE_CACHE_DIR: path.join(repo, "renders", "bundle-cache"),
    };
    for (const [k, v] of Object.entries(live)) expect(problems({ ...env, [k]: v }).join("\n")).toMatch(new RegExp(`${k}: خارج مجلد العزل`));
    expect(problems({ ...env, BAL_MAC_RENDER_PERMIT_FILE: path.join(repo, "renders", "mac-render-permit.json") }).join("\n")).toMatch(/BAL_MAC_RENDER_PERMIT_FILE/);
    expect(problems({ ...env, BAL_DRIVE_PREVIEWS_DIR: path.join(fakeHome, "Google Drive") }).join("\n")).toMatch(/BAL_DRIVE_PREVIEWS_DIR/);
  });

  it("a folder without the fixed test marker, or one that holds the home or the repository, is not an isolation folder", async () => {
    const { iso, env } = await isolated();
    await rm(path.join(iso.base, ".bal-e2e-isolation"));
    expect(problems(env).join("\n")).toMatch(/علامة العزل/);
    expect(problems({ ...env, BAL_E2E_ROOT: undefined }).join("\n")).toMatch(/BAL_E2E_ROOT/);
    expect(problems({ ...env, BAL_E2E_ROOT: "/" }).join("\n")).toMatch(/BAL_E2E_ROOT/);
  });

  it("outside vitest (e2e:ui) the owner's sync and notes must be off", async () => {
    const { env } = await isolated({ standalone: true });
    expect(problems({ ...env, VITEST: undefined, BAL_CONTENT_SYNC: undefined }).join("\n")).toMatch(/BAL_CONTENT_SYNC/);
    expect(problems({ ...env, VITEST: undefined, BAL_NOTES_SYNC: "on" }).join("\n")).toMatch(/BAL_NOTES_SYNC/);
  });

  it("production background jobs run only in the owner's Studio, never in a test run", () => {
    expect(studioBackgroundJobsAllowed({})).toBe(true);
    expect(studioBackgroundJobsAllowed({ BAL_E2E: "1" })).toBe(false);
    expect(studioBackgroundJobsAllowed({ VITEST: "true" })).toBe(false);
  });
});

describe("the Studio server itself (balApi) under BAL_E2E=1", () => {
  const saved = { ...process.env };
  afterEach(() => { for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); });
  const start = () => createServer({
    configFile: false, root: path.join(repo, "app"), logLevel: "silent", appType: "custom", cacheDir: path.join(os.tmpdir(), `bal-guard-vite-${process.pid}`),
    plugins: [balApi()], server: { middlewareMode: true, hmr: false, watch: null },
  });

  it("refuses to start without isolation, before any job or write (a fake /Volumes share, nothing else set)", async () => {
    const watch = await tmp("bal-e2e-guard-watch-");
    process.env.BAL_E2E = "1";
    process.env.BAL_SHARE = "/Volumes/bal-e2e-guard-not-a-share";
    process.env.BAL_CHANNELS_DIR = watch;
    let vite: Awaited<ReturnType<typeof start>> | undefined;
    await expect((async () => { vite = await start(); })()).rejects.toThrow(/العزل غير مثبت/);
    await vite?.close();
    expect(await readdir(watch)).toEqual([]);
  });

  it("with isolation: starts, and no production background job writes (no daily ledger backup on the share)", async () => {
    const { iso } = await isolated({ standalone: true });
    const restore = iso.apply();
    delete process.env.VITEST; // as in `npm run e2e:ui`: only BAL_E2E=1 may hold the jobs back
    const vite = await start();
    try {
      await new Promise((r) => setTimeout(r, 2500));
      expect(await readdir(iso.env.BAL_SHARE!)).toEqual([]);
      expect(existsSync(path.join(iso.env.BAL_SHARE!, "backups"))).toBe(false);
    } finally { await vite.close(); restore(); }
  }, 30_000);
});

describe("the isolation folder (tests/e2e/isolation.ts)", () => {
  it("a folder that cannot be created ⇒ a clear failure, and nothing starts", async () => {
    const dir = await tmp("bal-e2e-guard-file-");
    const file = path.join(dir, "not-a-folder");
    await writeFile(file, "x");
    await expect(createE2eIsolation(file, "run-")).rejects.toThrow(/تعذّر إنشاء مجلد العزل/);
    expect(await readdir(dir)).toEqual(["not-a-folder"]);
  });

  it("is removed after success and after a failure", async () => {
    const parent = await tmp("bal-e2e-guard-clean-");
    let base = "";
    await withE2eIsolation(parent, "ok-", async (iso) => { base = iso.base; await writeFile(path.join(iso.env.BAL_SHARE!, "x"), "1"); });
    expect(existsSync(base)).toBe(false);
    await expect(withE2eIsolation(parent, "fail-", async (iso) => { base = iso.base; throw new Error("journey failed"); })).rejects.toThrow("journey failed");
    expect(existsSync(base)).toBe(false);
    expect(await readdir(parent)).toEqual([]);
  });

  it("restores the environment it changed (keys it removed come back for the rest of the process)", async () => {
    const parent = await tmp("bal-e2e-guard-env-");
    const iso = await createE2eIsolation(parent, "run-");
    const before = { HOME: process.env.HOME, BAL_SHARE: process.env.BAL_SHARE };
    process.env.ELEVENLABS_API_KEY = "test-placeholder-not-a-key";
    const restore = iso.apply();
    expect(process.env.ELEVENLABS_API_KEY).toBeUndefined();
    expect(process.env.HOME).toBe(iso.env.HOME);
    restore();
    expect(process.env.ELEVENLABS_API_KEY).toBe("test-placeholder-not-a-key");
    expect({ HOME: process.env.HOME, BAL_SHARE: process.env.BAL_SHARE }).toEqual(before);
    delete process.env.ELEVENLABS_API_KEY;
  });

  it("the after-run check names any file written in the project outside the isolation folder", async () => {
    const project = await tmp("bal-e2e-guard-project-");
    await mkdir(path.join(project, "renders"), { recursive: true });
    await writeFile(path.join(project, "renders", "old.json"), "old");
    const inside = await mkdtemp(path.join(project, "renders", "e2e-ui-"));
    const since = Date.now() + 5;
    await new Promise((r) => setTimeout(r, 20));
    await writeFile(path.join(inside, "fine.json"), "inside");
    await writeFile(path.join(project, "renders", "studio-queue.json"), "leak");
    expect(await projectWritesSince(project, since, [inside])).toEqual(["renders/studio-queue.json"]);
  });
});

/**
 * المراجعة الثانية (Codex): المسارات المشتقة والروابط الرمزية. كل «خارج» هنا مجلد مؤقت وهمي يمثّل المجلد المشترك أو
 * ملفات المالك؛ والمطلوب في كل حالة خطرة: رفض قبل أي كتابة أو مهمة، والمجلد الخارجي يبقى فارغًا.
 */
describe("symlinks and the computed write targets", () => {
  const saved = { ...process.env };
  afterEach(() => { for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); });
  const start = () => createServer({
    configFile: false, root: path.join(repo, "app"), logLevel: "silent", appType: "custom", cacheDir: path.join(os.tmpdir(), `bal-guard-vite-${process.pid}`),
    plugins: [balApi()], server: { middlewareMode: true, hmr: false, watch: null },
  });
  /** بيئة العزل في العملية مباشرة (بلا apply الذي يرفض بنفسه)، كما في e2e:ui خارج vitest */
  const enter = (env: Record<string, string>) => {
    Object.assign(process.env, env);
    for (const k of ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "BAL_WORKFLOW_HMAC_KEY", "BAL_DRIVE_PREVIEWS_DIR", "BAL_LEGACY_BACKUP_DIR", "BAL_PRON_CHECK_DIR", "VITEST"]) delete process.env[k];
  };
  const link = async (target: string, at: string) => { await rm(at, { recursive: true, force: true }); await mkdir(path.dirname(at), { recursive: true }); await symlink(target, at); };

  /** الحالات الخطرة: كل واحدة تُفسد عزلًا صحيحًا برابط إلى «خارج» */
  const cases: Array<[string, (base: string, outside: string) => Promise<unknown>, RegExp]> = [
    ["BAL_SHARE is a link to an outside folder", (b, o) => link(o, path.join(b, "share")), /BAL_SHARE: خارج مجلد العزل/],
    ["HOME/Desktop/للمراجعة is a link outside", (b, o) => link(o, path.join(b, "home", "Desktop", "للمراجعة")), /رابط رمزي يخرج من مجلد العزل: home\/Desktop\/للمراجعة/],
    ["HOME/balislam-backup is a link outside", (b, o) => link(o, path.join(b, "home", "balislam-backup")), /رابط رمزي يخرج من مجلد العزل: home\/balislam-backup/],
    ["a render path deep inside (private-media/_render) is a link outside", (b, o) => link(o, path.join(b, "private-media", "_render")), /رابط رمزي يخرج من مجلد العزل: private-media\/_render/],
    ["the render slots are the shared system folder", async (b) => { process.env.BAL_RENDER_SLOTS_DIR = path.join(os.tmpdir(), "bal-render-slots"); return b; }, /BAL_RENDER_SLOTS_DIR: خارج مجلد العزل/],
    ["the Mac render permit file is outside", async () => { process.env.BAL_MAC_RENDER_PERMIT_FILE = path.join(os.tmpdir(), "bal-owner-permit.json"); }, /BAL_MAC_RENDER_PERMIT_FILE: خارج مجلد العزل/],
    ["the Mac render permit file inside is a link to an outside file", (b, o) => link(path.join(o, "permit.json"), path.join(b, "mac-render-permit.json")), /BAL_MAC_RENDER_PERMIT_FILE: خارج مجلد العزل/],
    ["a dangling link (to an outside path that does not exist yet)", (b, o) => link(path.join(o, "not-yet", "Desktop"), path.join(b, "home", "Desktop")), /home\/Desktop/],
    ["nested links: share → inside link → outside", async (b, o) => { await link(o, path.join(b, "hop")); await link(path.join(b, "hop"), path.join(b, "share")); }, /BAL_SHARE: خارج مجلد العزل/],
    ["a link loop", async (b) => { await link(path.join(b, "loop-b"), path.join(b, "loop-a")); await link(path.join(b, "loop-a"), path.join(b, "loop-b")); }, /loop-a|loop-b/],
  ];

  for (const [name, spoil, expected] of cases) {
    it(`refused before any write or job: ${name}`, async () => {
      const { iso } = await isolated({ standalone: true });
      const outside = await tmp("bal-e2e-outside-");
      enter(iso.env);
      await spoil(iso.base, outside);
      expect(e2eIsolationProblems(process.env, { projectRoot: repo }).join("\n")).toMatch(expected);
      let vite: Awaited<ReturnType<typeof start>> | undefined;
      await expect((async () => { vite = await start(); })()).rejects.toThrow(/العزل غير مثبت/);
      await vite?.close();
      await new Promise((r) => setTimeout(r, 300));
      expect(await readdir(outside)).toEqual([]);
      expect(existsSync(path.join(outside, "not-yet"))).toBe(false);
    }, 30_000);
  }

  it("the computed targets (not only the variables) are checked: ~/Desktop/للمراجعة and ~/balislam-backup by their functions", async () => {
    const { iso } = await isolated({ standalone: true });
    const outside = await tmp("bal-e2e-outside-");
    enter(iso.env);
    expect(e2eWriteTargetProblems(e2eWriteTargets())).toEqual([]);
    await link(outside, path.join(iso.base, "home", "Desktop"));
    await link(outside, path.join(iso.base, "home", "balislam-backup"));
    const p = e2eWriteTargetProblems(e2eWriteTargets()).join("\n");
    for (const t of ["~/Desktop/للمراجعة", "ستوري-بورد", "محرر-المحتوى", "~/balislam-backup", "نسخة ترحيل السجلات"]) expect(p).toContain(t);
    // طلبات النطق والمحذوفات لها متغيراتها داخل العزل (BAL_PRON_DIR، BAL_TRASH_DIR)، فلا يمسها رابط HOME
    expect(p).not.toContain("طلبات النطق");
  });

  it("a link replaced after the start: the next API request is refused (503) and nothing is written outside", async () => {
    const { iso } = await isolated({ standalone: true });
    const outside = await tmp("bal-e2e-outside-");
    enter(iso.env);
    const vite = await start();
    const server = http.createServer(vite.middlewares);
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/channels`;
      const before = await fetch(url, { headers: { "sec-fetch-site": "same-origin" } });
      expect(before.status).not.toBe(503);
      await link(outside, path.join(iso.base, "share"));
      await new Promise((r) => setTimeout(r, 250));
      const after = await fetch(url, { headers: { "sec-fetch-site": "same-origin" } });
      expect(after.status).toBe(503);
      expect(((await after.json()) as { error: string }).error).toMatch(/العزل لم يعد مثبتًا/);
      expect(await readdir(outside)).toEqual([]);
    } finally { await new Promise<void>((r) => server.close(() => r())); await vite.close(); }
  }, 30_000);

  it("no false refusal: links that stay inside the isolation folder, and a system temp folder reached through /var → /private/var", async () => {
    const { iso } = await isolated({ standalone: true });
    await mkdir(path.join(iso.base, "share-real"), { recursive: true });
    await link(path.join(iso.base, "share-real"), path.join(iso.base, "share"));
    await link(path.join(iso.base, "home"), path.join(iso.base, "home-alias"));
    enter(iso.env);
    expect(e2eIsolationProblems(process.env, { projectRoot: repo })).toEqual([]);
    expect(linksLeavingRoot(iso.base)).toEqual([]);
    expect(e2eWriteTargetProblems(e2eWriteTargets())).toEqual([]);
    const vite = await start();
    await vite.close();
  }, 30_000);

  it("resolves a path that does not exist yet through its nearest existing parent, and follows dangling links", async () => {
    const base = await tmp("bal-e2e-resolve-");
    const outside = await tmp("bal-e2e-outside-");
    await symlink(path.join(outside, "later"), path.join(base, "dangling"));
    expect(resolveWriteTarget(path.join(base, "dangling", "a", "b.json"))).toBe(path.join(resolveWriteTarget(outside), "later", "a", "b.json"));
    expect(resolveWriteTarget(path.join(base, "new", "x"))).toBe(path.join(resolveWriteTarget(base), "new", "x"));
  });
});

describe("optional outputs (e2e:ui --shots)", () => {
  it("only under the system temp folder, RUNNER_TEMP or the isolation folder, after resolving links, and only screenshots in it", async () => {
    const ok = path.join(await tmp("bal-e2e-shots-"), "shots");
    expect(assertSafeOutputDir(ok)).toBeTruthy();
    expect(() => assertSafeOutputDir(path.join(repo, "channels"))).toThrow(/داخل المستودع/);
    expect(() => assertSafeOutputDir(path.join(repo, "renders", "shots"))).toThrow(/داخل المستودع/);
    expect(() => assertSafeOutputDir("/Volumes/bal-share/e2e-shots")).toThrow(/خارج المجلد المؤقت/);
    const escape = path.join(await tmp("bal-e2e-shots-link-"), "shots");
    await symlink(path.join(repo, "docs"), escape);
    expect(() => assertSafeOutputDir(escape)).toThrow(/داخل المستودع/);
    // the same rules whatever the repository's own place (the push gate runs it from a clone under the temp folder)
    const fakeRepo = await tmp("bal-e2e-fake-repo-");
    expect(() => assertSafeOutputDir(path.join(fakeRepo, "renders", "shots"), { projectRoot: fakeRepo })).toThrow(/داخل المستودع/);
    const used = await tmp("bal-e2e-shots-used-");
    await writeFile(path.join(used, "script.md"), "owner text");
    expect(() => assertSafeOutputDir(used)).toThrow(/غير لقطات/);
    const ci = await tmp("bal-e2e-runner-");
    expect(assertSafeOutputDir(path.join(ci, "e2e-ui-shots"), { env: { RUNNER_TEMP: ci } })).toBeTruthy();
  });
});
