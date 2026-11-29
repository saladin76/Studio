/**
 * ستوري بورد شخصيات «دفاتر الزمن» الثماني بلا ملامح (D249/D253، قاعدة D228):
 * - ٣ مناهج للتحويل × («الصف» + ٦ مشاهد من 024 «فارس واليونان»)، مسجَّلة «مقترح» فلا تصل إلى الإنتاج.
 * - كل شخصية في مشهد معلنة بإعلان D249 وتمر بـdafatirCharacterIssues كما لو كانت مشاهد خطة، ولا ذكر لمن لا يُصوَّر
 *   في كلام المشاهد، ولا قول لشخصية.
 * - الرسم بلا ملامح: لا عين ولا فم ولا أنف في كود اللوحة، ولا استيراد للمكتبة القديمة ذات الملامح، والمرأة بلا حزام.
 * - التحويل لم يُعتمد: DAFATIR_FEATURELESS_FIGURES فارغة، ومشهد بـfigure ما زال مرفوضًا.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  FL_BOARDS, FL_EPISODE, FL_FIGURES, FL_FOLDER, FL_SCENES, FL_VARIANT_AR, flFileName, flSceneSpecs, flVariantName,
} from "../src/remotion/dafatir/characters/boards";
import {
  DAFATIR_FEATURELESS_FIGURES, DAFATIR_FIGURES, characterPolicyIssues, characterSpecIssues, dafatirFiguresNeedingConversion, episodeSacredMentions,
} from "../src/plan/characterPolicy";
import { figureNamesAr } from "../characters/HistoricFigure";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { STORYBOARD_SETS, buildStillsJob, validateStillsJob } from "../src/render/worker/stillsProtocol";

const root = path.resolve(__dirname, "..");
const plan = (scenes: { id: string; narration: string; props: Record<string, string> }[]) => ({
  channel: "dafatir-alzaman", themeId: "paper", title: "فارس واليونان: من بدأ القتال في سالاميس؟",
  chapters: [{ scenes: scenes.map((s) => ({ ...s, template: "dafatir-featureless-characters" })) }],
});

describe("شخصيات «دفاتر الزمن» بلا ملامح: لوحات الستوري بورد", () => {
  it("الثماني كلها (مكتبة HistoricFigure نفسها)، و«الصف» وستة مشاهد بثلاثة مناهج لكل منها، بمعرّفات storyboard- فريدة", () => {
    expect([...FL_FIGURES]).toEqual([...DAFATIR_FIGURES]);
    expect(Object.keys(figureNamesAr).sort()).toEqual([...FL_FIGURES].sort());
    expect(FL_SCENES.map((s) => s.scene)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const scene of [0, 1, 2, 3, 4, 5, 6]) expect(FL_BOARDS.filter((b) => b.scene === scene).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(new Set(FL_BOARDS.map((b) => b.composition)).size).toBe(FL_BOARDS.length);
    for (const b of FL_BOARDS) expect(b.composition).toMatch(/^storyboard-dafatir-chars-(lineup|s\d)-[abc]$/);
    for (const b of FL_BOARDS) { expect(b.motion.length).toBeGreaterThan(20); expect(b.why.length).toBeGreaterThan(20); }
    for (const s of FL_SCENES) { expect(s.roles).toHaveLength(s.figures.length); expect(s.narration).toContain(s.caption); }
    expect(flFileName({ scene: 0, variant: "a" })).toBe("الصف-نموذج-أ.png");
    expect(flFileName({ scene: 3, variant: "c" })).toBe("مشهد-3-نموذج-ج.png");
  });

  it("كل شخصية معلنة بلا ملامح بلباس محتشم، والمشاهد تمر ببوابة D249 بلا خطأ", () => {
    for (const s of FL_SCENES) flSceneSpecs(s).forEach((c, i) => {
      expect(c.face).toBe("featureless");
      expect(c.bodyEmphasis).toBe(false);
      expect(characterSpecIssues(c, i, { palette: false, decision: "D249" })).toEqual([]);
    });
    const p = plan(FL_SCENES.map((s) => ({ id: `s${s.scene}`, narration: s.narration, props: { characters: JSON.stringify(flSceneSpecs(s)) } })));
    expect(characterPolicyIssues(p as never)).toEqual([]);
    const woman = FL_SCENES.flatMap((s) => flSceneSpecs(s).filter((_, i) => s.figures[i] === "woman"));
    expect(woman.length).toBeGreaterThan(0);
    for (const w of woman) expect(w.attire).toBe("modest-women-loose");
  });

  it("لا ذكر لنبي أو ملك أو صحابي أو آل البيت أو أمهات المؤمنين في كلام المشاهد، ولا ذكر لله مع شخصية", () => {
    expect(episodeSacredMentions(FL_SCENES.map((s) => s.narration))).toEqual([]);
    for (const s of FL_SCENES) expect(s.narration).not.toMatch(/الله/);
  });

  it("التحويل لم يُعتمد بعد: الثماني تنتظر، ومشهد بـfigure ما زال مرفوضًا", () => {
    expect(DAFATIR_FEATURELESS_FIGURES.size).toBe(0);
    expect(dafatirFiguresNeedingConversion()).toEqual([...DAFATIR_FIGURES]);
    const s = FL_SCENES[0]!;
    const p = plan([{ id: "s1", narration: s.narration, props: { figure: "traveler", characters: JSON.stringify(flSceneSpecs(s)) } }]);
    expect(characterPolicyIssues(p as never).map((i) => i.message).join("\n")).toMatch(/D249: الشخصية «traveler» مرسومة بملامح/);
  });

  it("الرأس بلا ملامح في كود اللوحة، ولا استيراد للمكتبة ذات الملامح، والمرأة بلا حزام ولا خصر", () => {
    const raw = readFileSync(path.join(root, "src/remotion/dafatir/characters/FeaturelessBoard.tsx"), "utf8");
    const src = raw.replace(/\/\*\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    expect(src).not.toMatch(/\b(eye|eyes|mouth|nose|nasal|lips|brow|brows|pupil|smile|blink|talking|faceGlow|halo|glow)\b/i);
    expect(raw).not.toMatch(/HistoricFigure"|from "[^"]*characters\/HistoricFigure/);
    const womanLook = src.split("\n").find((l) => /^\s*woman: \{ robe:/.test(l))!;
    expect(womanLook).toBeDefined();
    expect(womanLook).not.toMatch(/sash/);
    expect(womanLook).toMatch(/head: "hijab"/);
  });

  it("مسجَّلة «مقترح» في approvals.json بالنماذج نفسها، ولا اعتماد قبل اختيار المالك", () => {
    const a = loadApprovals();
    const t = a.templates["dafatir-featureless-characters"];
    expect(t?.status).toBe(PROPOSED);
    expect(t?.channel).toBe("dafatir-alzaman"); // owner-pin-ok: قناة الستوري بورد من الكود
    expect(t?.approval).toBeUndefined();
    for (const scene of [0, 1, 2, 3, 4, 5, 6]) {
      const key = scene === 0 ? "الصف" : `مشهد-${scene}`;
      const e = a.templates[`storyboard:${FL_FOLDER}/${key}`];
      expect(e?.status).toBe(PROPOSED);
      expect(e?.variants).toEqual(FL_BOARDS.filter((b) => b.scene === scene).map(flVariantName));
      expect(e?.approval).toBeUndefined();
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض القالب، ولا قالب ولا مدخل كتالوج به", () => {
    const p = { chapters: [{ scenes: [{ id: "s1", template: "dafatir-featureless-characters", props: {} }] }] } as never;
    expect(() => assertTemplatesApproved(p)).toThrow(/dafatir-featureless-characters \(مقترح\)/);
    expect(registryTemplateKeys().some((k) => /featureless|dafatir-chars/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/FeaturelessBoard|dafatir\/characters/);
    expect(readFileSync(path.join(root, "src/plan/templates.ts"), "utf8")).not.toMatch(/featureless|dafatir\/characters/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومهمة stills للمجموعة على قناة «دفاتر الزمن» (٢١ صورة)", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/FL_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{FeaturelessBoard\}/);
    const set = STORYBOARD_SETS["dafatir-characters"]!;
    expect(set).toMatchObject({ channel: "dafatir-alzaman", episode: FL_EPISODE, folder: FL_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("dafatir-characters", "c".repeat(40));
    expect(job.stills).toHaveLength(21);
    expect(() => validateStillsJob(job)).not.toThrow();
    expect(job.stills[0]).toEqual({ composition: "storyboard-dafatir-chars-lineup-a", file: "dafatir-chars-lineup-a.png" });
    expect(set.boards.map((b) => b.arabicFile)).toContain(`الصف-نموذج-${FL_VARIANT_AR.b}.png`);
  });
});
