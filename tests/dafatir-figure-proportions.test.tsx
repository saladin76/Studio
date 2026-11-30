/**
 * لوحة النِّسَب والأزياء لشخصيات «دفاتر الزمن» (قرار المالك ٣٠ نوفمبر، D228):
 * - مكتبة أزياء الحضارات: يونان وفارس ومصر القديمة والرافدين، رجل وامرأة لكل منها، ولا عمامة ولا جلابية عربية.
 * - المرأة بثوب إلى الكعبين بلا حزام وغطاء رأس ساتر؛ والرأس بلا ملامح في كود الرسم.
 * - ثلاث صور (رجل يوناني، رجل فارسي، امرأة) مسجَّلة «مقترح»، ومجموعة stills «dafatir-figure-proportions».
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));

const { COSTUMES, BASE_COSTUMES, HEADS_TALL } = await import("../src/remotion/dafatir/characters/costumes");
const { FP_BOARDS, FP_FOLDER, FP_EPISODE, fpFileName, fpVariantName } = await import("../src/remotion/dafatir/figureSheet/boards");
const { FigureSheetBoard, FP_STILLS } = await import("../src/remotion/dafatir/figureSheet/FigureSheetBoard");
const { assertTemplatesApproved, loadApprovals, PROPOSED, OWNER_APPROVED } = await import("../src/plan/templateApproval");
const { STORYBOARD_SETS, buildStillsJob, validateStillsJob } = await import("../src/render/worker/stillsProtocol");

const root = path.resolve(__dirname, "..");
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("مكتبة أزياء الحضارات", () => {
  it("أربع حضارات على الأقل، رجل وامرأة لكل منها، بلا عمامة ولا جلابية", () => {
    for (const civ of ["greek", "persian", "egyptian", "mesopotamian"] as const) for (const sex of ["man", "woman"]) expect(Object.values(COSTUMES).some((c) => c.civ === civ && c.sex === sex), `${civ} ${sex}`).toBe(true);
    const src = readFileSync(path.join(root, "src/remotion/dafatir/characters/costumes.ts"), "utf8").replace(/\/\*\*[\s\S]*?\*\//, "");
    expect(src).not.toMatch(/turban|عمامة|jalab|جلابية/i);
    expect(COSTUMES["greek-man"].mantle.kind).toBe("himation");
    expect(COSTUMES["persian-man"].legs).toBe("trousers");
    expect(COSTUMES["persian-man"].head).toBe("felt-cap");
    expect(HEADS_TALL).toBe(7);
  });

  it("المرأة: ثوب إلى الكعبين بلا حزام، وغطاء رأس ساتر", () => {
    for (const c of Object.values(COSTUMES).filter((x) => x.sex === "woman")) {
      expect(c.head).toBe("wrap");
      expect(c.legs).toBe("covered");
      expect(c.tunic.hem).toBeLessThan(0.3);
      expect("belt" in c).toBe(false);
    }
    // لكل حضارة طريقة لفّ خاصة بها (لا شكل واحد للكل)
    const wraps = Object.values(COSTUMES).filter((x) => x.sex === "woman").map((x) => ("wrap" in x ? x.wrap.kind : ""));
    expect(new Set(wraps).size).toBe(wraps.length);
  });

  it("اللحى كتلة مستديرة لا مستطيل، والثلاثة أرباع تلتفت فعلًا", () => {
    const src = code("src/remotion/dafatir/characters/EraFigure.tsx");
    expect(src).not.toMatch(/sq\s*\?/);
    expect(src).toMatch(/const nw = \(b: number\) => cx \+ b \* \(1 - 0\.06 \* t\)/);
    expect(src).toMatch(/const fw = \(b: number\) => cx - b \* \(1 - 0\.45 \* t\)/);
    for (const c of Object.values(COSTUMES)) if ("beard" in c) expect(["short", "long-round", "long-curled"]).toContain(c.beard.kind);
  });

  it("الرأس بلا ملامح في كود الرسم", () => {
    for (const f of ["src/remotion/dafatir/characters/EraFigure.tsx", "src/remotion/dafatir/figureSheet/FigureSheetBoard.tsx"])
      expect(code(f)).not.toMatch(/\b(eye|eyes|mouth|nose|nasal|lips|brow|brows|pupil|smile|blink|halo)\b/i);
  });
});

describe("لوحة النِّسَب والأزياء", () => {
  it("ثلاث صور تُبنى: رجل يوناني، رجل فارسي، امرأة، ومعها بقية المكتبة", () => {
    expect(FP_BOARDS.map((b) => b.main)).toEqual(["greek-man", "persian-man", "greek-woman"]);
    expect(new Set(FP_BOARDS.flatMap((b) => [b.main, ...b.extras]))).toEqual(new Set(BASE_COSTUMES));
    expect(fpFileName({ scene: 2 })).toBe("لوحة-2.png");
    expect(FP_STILLS).toHaveLength(3);
    for (const s of FP_STILLS) {
      const html = renderToStaticMarkup(<FigureSheetBoard {...s.props} />);
      const b = FP_BOARDS.find((x) => x.scene === s.props.scene)!;
      expect(html).toContain(COSTUMES[b.main].nameAr);
      expect(html).not.toMatch(/NaN|Infinity/);
    }
  });

  it("مسجَّلة «مقترح» أو معتمدة بزر المالك بسجل كامل، ومجموعة stills بثلاث صور", () => {
    const a = loadApprovals();
    // اعتمدها المالك من الاستوديو (حفظ الاستوديو ١c3065dd، ٣٠ نوفمبر): الاعتماد بسجله الكامل وحده، وإلا تبقى «مقترح» وترفضها البوابة
    const t = a.templates["dafatir-era-figures"];
    const plan = { chapters: [{ scenes: [{ id: "s1", template: "dafatir-era-figures", props: {} }] }] } as never;
    if (t?.status === OWNER_APPROVED) {
      expect(t.approval?.by && t.approval.at && t.approval.variant).toBeTruthy();
      expect(() => assertTemplatesApproved(plan)).not.toThrow();
    } else {
      expect(t?.status).toBe(PROPOSED);
      expect(t?.approval).toBeUndefined();
      expect(() => assertTemplatesApproved(plan)).toThrow(/dafatir-era-figures \(مقترح\)/);
    }
    for (const b of FP_BOARDS) expect([PROPOSED, OWNER_APPROVED]).toContain(a.templates[`storyboard:${FP_FOLDER}/${fpVariantName(b)}`]?.status);
    expect(readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8")).toMatch(/FP_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{FigureSheetBoard\}/);
    const set = STORYBOARD_SETS["dafatir-figure-proportions"]!;
    expect(set).toMatchObject({ channel: "dafatir-alzaman", episode: FP_EPISODE, folder: FP_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("dafatir-figure-proportions", "e".repeat(40));
    expect(job.stills).toHaveLength(3);
    expect(() => validateStillsJob(job)).not.toThrow();
  });
});
