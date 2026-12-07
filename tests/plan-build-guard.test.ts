import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { episodeOfScriptPath, episodeStoryboard, planWriteRefusal, storyboardPlanRefusal } from "../src/plan/buildGuard";
import { planAfterScriptSave, planForRead, planPathFor, readPlanFile, regeneratePlan, requireExistingPlan, savePlan, savePlanFromStudio } from "../src/plan/io";
import { loadStoryboardMotion } from "../src/render/storyboardMotion";
import type { ApprovalsFile } from "../src/plan/templateApproval";
import type { Plan } from "../src/plan/types";

/**
 * D272 (حادثة «دفاتر الزمن» 010، ٣٠ نوفمبر): فتح حلقة سكريبتها «مسودة» في الاستوديو أنشأ plan.json بـ ٦٥ لوحة doc-plate
 * بلا صور ومجلد out/ فارغًا (GET /episodes/:id وscene-production وstoryboard كانت تبني الخطة إن غابت)، فرفضت بوابة المحتوى
 * الملف («لوحة وثائقية بلا صورة») وتوقف كل حفظ. القراءة لا تكتب، والمسودة لا خطة لها، والستوري بورد المختار فوق الافتراضي.
 */
const root = path.join(__dirname, "..");

describe("D272: القراءة لا تبني خطة", () => {
  it("مسارات القراءة في الخادم لا تستدعي المولِّد إن غابت الخطة", () => {
    for (const f of ["app/server/api.ts", "app/server/routes/publish.ts", "app/server/routes/preparation.ts"]) {
      const src = readFileSync(path.join(root, f), "utf8");
      expect(src, f).not.toMatch(/\?\?\s*\(await\s+(io\.)?regeneratePlan\(/);
      expect(src, f).not.toMatch(/regeneratePlan\(ep\)\.catch/);
    }
  });
});

describe("D272: مسودة بلا خطة، والقراءة لا تكتب (مجلد مؤقت)", () => {
  let tmp = "";
  let epDir = "";
  let scriptFile = "";
  let planFile = "";
  let approvedScript = "";
  let draftScript = "";

  beforeAll(() => {
    tmp = mkdtempSync(path.join(os.tmpdir(), "bal-d272-"));
    cpSync(path.join(root, "channels", "balislam"), path.join(tmp, "balislam"), { recursive: true, filter: (s) => !/[\\/](episodes|voice|out|recitations)([\\/]|$)/.test(s) });
    mkdirSync(path.join(tmp, "balislam", "episodes"), { recursive: true });
    epDir = path.join(tmp, "balislam", "episodes", "000-demo");
    cpSync(path.join(__dirname, "fixtures", "episodes", "000-demo"), epDir, { recursive: true });
    scriptFile = path.join(epDir, "script.md");
    planFile = planPathFor(scriptFile);
    approvedScript = readFileSync(scriptFile, "utf8");
    draftScript = approvedScript.replace('episode: "000"\n', 'episode: "000"\nstatus: "مسودة"\n');
    expect(draftScript).not.toBe(approvedScript);
    process.env.BAL_CHANNELS_DIR = tmp;
    process.env.BAL_CHANNEL = "balislam";
  });
  afterAll(() => {
    delete process.env.BAL_CHANNELS_DIR;
    delete process.env.BAL_CHANNEL;
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });
  beforeEach(() => {
    writeFileSync(scriptFile, draftScript);
    if (existsSync(planFile)) rmSync(planFile);
    rmSync(path.join(epDir, "out"), { recursive: true, force: true });
  });
  const files = () => readdirSync(epDir).sort();

  it("القناة والحلقة من مسار السكريبت", () => {
    expect(episodeOfScriptPath(scriptFile)).toEqual({ channel: "balislam", episode: "000" });
  });

  it("التشكيل والجمل بلا خطة: رفض 409 PLAN_MISSING بالسبب، لا استثناء غير متوقع (ملاحظة المالك: «خطة الحلقة غير موجودة»)", async () => {
    // كان loadCtx يرمي Error عاديًا فيصير 500 ويُسجَّل خطأً ويُفتح للمالك ملاحظة؛ والخادم يجيب PLAN_MISSING رفضًا مفهومًا 409
    const { loadCtx } = await import("../src/voice/sentenceContext");
    const { readTashkeel } = await import("../src/voice/tashkeelEdit");
    const before = files();
    await expect(loadCtx("000")).rejects.toMatchObject({ status: 409, code: "PLAN_MISSING", message: expect.stringMatching(/«مسودة»/) });
    await expect(readTashkeel("000")).rejects.toMatchObject({ status: 409, code: "PLAN_MISSING" });
    writeFileSync(scriptFile, approvedScript);
    await expect(readTashkeel("000")).rejects.toMatchObject({ status: 409, code: "PLAN_MISSING", message: expect.stringMatching(/لا خطة مشاهد/) });
    expect(existsSync(planFile)).toBe(false);
    expect(files()).toEqual(before);
    const api = readFileSync(path.join(root, "app/server/api.ts"), "utf8");
    expect(api).toMatch(/"PLAN_MISSING"\]\.includes\(String\(\(err as \{ code\?: unknown \}\)\?\.code\)\)\)\s*\n\s*return send\(res, 409/);
  });
  it("القراءة (صفحة الحلقة، الستوري بورد) لا تنشئ plan.json ولا out/، وتقول السبب", async () => {
    const before = files();
    const p = await planForRead("000");
    expect(p.chapters).toEqual([]);
    expect(p.planMissing).toMatch(/«مسودة»/);
    expect(await loadStoryboardMotion("000")).toBeNull();
    await expect(requireExistingPlan("000")).rejects.toMatchObject({ status: 409, code: "PLAN_MISSING" });
    expect(files()).toEqual(before);
    expect(existsSync(planFile)).toBe(false);
    expect(existsSync(path.join(epDir, "out"))).toBe(false);
  });

  it("المولِّد يرفض المسودة برسالة عربية ولا يكتب (npx bal plan، والرندر والصوت الذين يبنونها إن غابت)", async () => {
    await expect(regeneratePlan("000")).rejects.toMatchObject({ code: "PLAN_BUILD_REFUSED", status: 409 });
    await expect(regeneratePlan("000")).rejects.toThrow(/«مسودة»/);
    expect(existsSync(planFile)).toBe(false);
  });

  it("حفظ سكريبت مسودة لا يكتب خطة، ويقول لماذا", async () => {
    const r = await planAfterScriptSave("000");
    expect(r.designed).toBe(false);
    expect(!r.designed && r.planBlocked).toMatch(/«مسودة»/);
    expect(existsSync(planFile)).toBe(false);
  });

  it("الحفظ من الصفحة أو savePlan لا يكتب خطة لمسودة، ولا فوق خطتها القائمة", async () => {
    writeFileSync(scriptFile, approvedScript);
    const plan = await regeneratePlan("000");
    const bytes = readFileSync(planFile);
    writeFileSync(scriptFile, draftScript);
    await expect(savePlan("000", plan)).rejects.toMatchObject({ code: "PLAN_BUILD_REFUSED" });
    await expect(savePlanFromStudio("000", plan)).rejects.toMatchObject({ code: "PLAN_BUILD_REFUSED" });
    await expect(regeneratePlan("000")).rejects.toMatchObject({ code: "PLAN_BUILD_REFUSED" });
    expect(readFileSync(planFile).equals(bytes)).toBe(true);
    // والقراءة تعرض الخطة القائمة كما هي
    expect((await readPlanFile(scriptFile))?.chapters.length).toBeGreaterThan(0);
    const after = await planAfterScriptSave("000");
    expect(!after.designed && after.planBlocked).toMatch(/«مسودة»/);
    expect(readFileSync(planFile).equals(bytes)).toBe(true);
  });

  it("بعد اعتماد السكريبت (لا «مسودة») يعمل البناء الصريح كما كان", async () => {
    writeFileSync(scriptFile, approvedScript);
    const p = await regeneratePlan("000");
    expect(p.chapters.flatMap((c) => c.scenes).length).toBeGreaterThan(0);
    expect(existsSync(planFile)).toBe(true);
  });
});

describe("D272: ستوري بورد الحلقة المختار فوق الأسلوب الافتراضي", () => {
  const approvals = (o: { picked?: boolean; implemented?: boolean } = {}): ApprovalsFile => ({
    version: 1, legacy: ["doc-plate", "horizon-shot", "verse-card"],
    templates: {
      ...Object.fromEntries([1, 2, 3].map((n) => [`storyboard:دفاتر-الزمن-010/مشهد-${n}`, {
        status: o.picked ? "معتمد من المالك" : "مقترح", channel: "dafatir-alzaman", nameAr: `أطلس ${n}`, storyboard: "دفاتر-الزمن-010",
        variants: [`مشهد-${n}-نموذج-أ`, `مشهد-${n}-نموذج-ب`],
        ...(o.picked ? { approval: { by: "المالك", at: "2026-11-30T20:00:00.000Z", variant: `مشهد-${n}-نموذج-أ` } } : {}),
      }])),
      ...(o.implemented ? { "horizon-shot/hd10-river-eye": { status: "معتمد من المالك", channel: "dafatir-alzaman", nameAr: "نهر", storyboard: "storyboard:دفاتر-الزمن-010/مشهد-1",
        approval: { by: "المالك", at: "2026-11-30T20:00:00.000Z", variant: "مشهد-1-نموذج-أ" } } } : {}),
      // ستوري بورد قناة أخرى برقم الحلقة نفسه لا يخصّها
      "storyboard:بالإسلام-010/مشهد-1": { status: "مقترح", channel: "balislam", nameAr: "x", storyboard: "بالإسلام-010", variants: ["مشهد-1-نموذج-أ"] },
    } as ApprovalsFile["templates"],
  });
  const plan = (template: string, shot?: string): Pick<Plan, "chapters"> =>
    ({ chapters: [{ title: "", scenes: [{ id: "c1-s1", template, narration: "x", props: shot ? { shot } : {}, sfx: [] }] }] }) as never;

  it("يُعرف ستوري بورد الحلقة بقناتها ورقمها وحدهما", () => {
    expect(episodeStoryboard(approvals(), "dafatir-alzaman", "010")?.folder).toBe("دفاتر-الزمن-010");
    expect(episodeStoryboard(approvals(), "dafatir-alzaman", "011")).toBeNull();
    expect(episodeStoryboard(approvals(), "zubdat-alkutub", "010")).toBeNull();
  });

  it("بانتظار الاختيار: لا خطة بالأسلوب الافتراضي ولا بغيره", () => {
    const sb = episodeStoryboard(approvals(), "dafatir-alzaman", "010");
    expect(storyboardPlanRefusal(sb, "010", "default")).toMatch(/بانتظار اختيارك/);
    expect(storyboardPlanRefusal(sb, "010", plan("doc-plate"))).toMatch(/بانتظار اختيارك/);
  });

  it("اختار المالك ولم تُبرمج القوالب: رفض واضح يسمّي اختياره، لا رجوع إلى الافتراضي", () => {
    const sb = episodeStoryboard(approvals({ picked: true }), "dafatir-alzaman", "010");
    const why = storyboardPlanRefusal(sb, "010", "default");
    expect(why).toMatch(/لم تُبرمج قوالبها بعد/);
    expect(why).toContain("مشهد-1: مشهد-1-نموذج-أ");
    expect(storyboardPlanRefusal(sb, "010", plan("doc-plate"))).toMatch(/لم تُبرمج/);
  });

  it("القوالب مبرمجة ومعتمدة: المولِّد الافتراضي مرفوض، والخطة التي تستعملها مقبولة، والتي لا تستعملها مرفوضة", () => {
    const sb = episodeStoryboard(approvals({ picked: true, implemented: true }), "dafatir-alzaman", "010");
    expect(sb?.implementedBy).toEqual(["horizon-shot/hd10-river-eye"]);
    expect(storyboardPlanRefusal(sb, "010", "default")).toMatch(/لا من السكريبت بالأسلوب الافتراضي/);
    expect(storyboardPlanRefusal(sb, "010", plan("horizon-shot", "hd10-river-eye"))).toBeNull();
    expect(storyboardPlanRefusal(sb, "010", plan("doc-plate"))).toMatch(/لا تستعمل القوالب المختارة/);
  });

  it("حلقة التجارب (999) لا تُنشأ خطتها بالمولِّد الافتراضي (حادثة ٢٢:٣٩)", () => {
    const script = path.join(os.tmpdir(), "no-such", "dafatir-alzaman", "episodes", "999-tajarib", "script.md");
    expect(planWriteRefusal(script, { creating: true, plan: "default", approvals: null })).toMatch(/حلقة تجارب/);
    expect(planWriteRefusal(script, { creating: false, plan: "default", approvals: null })).toBeNull();
  });

  it("الخطة القائمة لا يُعاد فحصها بالستوري بورد (يملكها المالك)، والجديدة تُفحص", () => {
    const script = path.join(os.tmpdir(), "no-such", "dafatir-alzaman", "episodes", "010-x", "script.md");
    expect(planWriteRefusal(script, { creating: false, plan: "default", approvals: approvals() })).toBeNull();
    expect(planWriteRefusal(script, { creating: true, plan: "default", approvals: approvals() })).toMatch(/بانتظار اختيارك/);
  });
});
