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

const { COSTUMES, CIVS, HEADS_TALL } = await import("../src/remotion/dafatir/characters/costumes");
const { FP_BOARDS, FP_FOLDER, FP_EPISODE, fpFileName, fpVariantName } = await import("../src/remotion/dafatir/figureSheet/boards");
const { FigureSheetBoard, FP_STILLS } = await import("../src/remotion/dafatir/figureSheet/FigureSheetBoard");
const { assertTemplatesApproved, loadApprovals, PROPOSED } = await import("../src/plan/templateApproval");
const { STORYBOARD_SETS, buildStillsJob, validateStillsJob } = await import("../src/render/worker/stillsProtocol");

const root = path.resolve(__dirname, "..");
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("مكتبة أزياء الحضارات", () => {
  it("أربع حضارات على الأقل، رجل وامرأة لكل منها، بلا عمامة ولا جلابية", () => {
    expect([...CIVS]).toEqual(expect.arrayContaining(["greek", "persian", "egyptian", "mesopotamian"]));
    for (const civ of CIVS) for (const sex of ["man", "woman"]) expect(Object.values(COSTUMES).some((c) => c.civ === civ && c.sex === sex), `${civ} ${sex}`).toBe(true);
    const src = readFileSync(path.join(root, "src/remotion/dafatir/characters/costumes.ts"), "utf8").replace(/\/\*\*[\s\S]*?\*\//, "");
    expect(src).not.toMatch(/turban|عمامة|jalab|جلابية/i);
    expect(COSTUMES["greek-man"].mantle.kind).toBe("himation");
    expect(COSTUMES["persian-man"].legs).toBe("trousers");
    expect(COSTUMES["persian-man"].head).toBe("felt-cap");
    expect(HEADS_TALL).toBe(7);
  });

  it("المرأة: ثوب إلى الكعبين بلا حزام، وغطاء رأس ساتر", () => {
    for (const c of Object.values(COSTUMES).filter((x) => x.sex === "woman")) {
      expect(c.head).toBe("veil");
      expect(c.legs).toBe("covered");
      expect(c.tunic.hem).toBeLessThan(0.3);
      expect("belt" in c).toBe(false);
    }
  });

  it("الرأس بلا ملامح في كود الرسم", () => {
    for (const f of ["src/remotion/dafatir/characters/EraFigure.tsx", "src/remotion/dafatir/figureSheet/FigureSheetBoard.tsx"])
      expect(code(f)).not.toMatch(/\b(eye|eyes|mouth|nose|nasal|lips|brow|brows|pupil|smile|blink|halo)\b/i);
  });
});

describe("لوحة النِّسَب والأزياء", () => {
  it("ثلاث صور تُبنى: رجل يوناني، رجل فارسي، امرأة، ومعها بقية المكتبة", () => {
    expect(FP_BOARDS.map((b) => b.main)).toEqual(["greek-man", "persian-man", "greek-woman"]);
    expect(new Set(FP_BOARDS.flatMap((b) => [b.main, ...b.extras]))).toEqual(new Set(Object.keys(COSTUMES)));
    expect(fpFileName({ scene: 2 })).toBe("لوحة-2.png");
    expect(FP_STILLS).toHaveLength(3);
    for (const s of FP_STILLS) {
      const html = renderToStaticMarkup(<FigureSheetBoard {...s.props} />);
      const b = FP_BOARDS.find((x) => x.scene === s.props.scene)!;
      expect(html).toContain(COSTUMES[b.main].nameAr);
      expect(html).not.toMatch(/NaN|Infinity/);
    }
  });

  it("مسجَّلة «مقترح»، ومجموعة stills بثلاث صور", () => {
    const a = loadApprovals();
    expect(a.templates["dafatir-era-figures"]?.status).toBe(PROPOSED);
    expect(a.templates["dafatir-era-figures"]?.approval).toBeUndefined();
    for (const b of FP_BOARDS) expect(a.templates[`storyboard:${FP_FOLDER}/${fpVariantName(b)}`]?.status).toBe(PROPOSED);
    expect(() => assertTemplatesApproved({ chapters: [{ scenes: [{ id: "s1", template: "dafatir-era-figures", props: {} }] }] } as never)).toThrow(/dafatir-era-figures \(مقترح\)/);
    expect(readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8")).toMatch(/FP_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{FigureSheetBoard\}/);
    const set = STORYBOARD_SETS["dafatir-figure-proportions"]!;
    expect(set).toMatchObject({ channel: "dafatir-alzaman", episode: FP_EPISODE, folder: FP_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("dafatir-figure-proportions", "e".repeat(40));
    expect(job.stills).toHaveLength(3);
    expect(() => validateStillsJob(job)).not.toThrow();
  });
});
