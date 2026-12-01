/**
 * ستوري بورد «شخصيات بالإسلام المشبعة» (D278، قاعدة D228):
 * - الأدوار الأربعة بمفاتيح الأصوات المعتمدة نفسها × ٣ نهايات، وأول ستة مشاهد من 002 × ٣ نماذج، مسجَّلة «مقترح».
 * - كلام المشاهد من script.md حرفًا، والحديث من السكريبت والآية من Tanzil حرفًا؛ ولا شخصية في مشهد الحديث ولا الآية.
 * - كل شخصية معلنة تمر ببوابة D248، والرسم بلا ملامح في الكود، والألوان المشبعة من عائلات اللوحة النهارية الأربع.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { oklch } from "culori";
import {
  HADITH_LINES, KAHF_28_LINES, SAT_BOARDS, SAT_EPISODE, SAT_FOLDER, SAT_ROLES, SAT_SCENES, SAT_TEMPLATE, satFileName, satGroupKey, satVariantName,
} from "../src/remotion/balislam/saturated/boards";
import { OUTFITS, type Ramp } from "../src/remotion/balislam/saturated/palette";
import { CHARACTER_PALETTE, characterPolicyIssues, characterSpecIssues, sacredMentions } from "../src/plan/characterPolicy";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { loadTanzil } from "../src/quran/tanzil";
import { STILLS_MAX, STORYBOARD_SETS, buildStillsJob } from "../src/render/worker/stillsProtocol";

const root = path.resolve(__dirname, "..");
const script = readFileSync(path.join(root, "channels/balislam/episodes", SAT_EPISODE, "script.md"), "utf8");
const voices = JSON.parse(readFileSync(path.join(root, "channels/balislam/character-voices.json"), "utf8")) as { voices: { key: string; role: string }[] };

describe("شخصيات «بالإسلام» المشبعة: لوحات الستوري بورد", () => {
  it("الأدوار الأربعة ذات الأصوات المعتمدة، كلٌّ بثلاث نهايات، وستة مشاهد بثلاثة نماذج، بمعرّفات storyboard- فريدة", () => {
    expect(SAT_ROLES.map((r) => [r.voiceKey, r.voiceRole])).toEqual(voices.voices.map((v) => [v.key, v.role]));
    for (const r of SAT_ROLES) expect(SAT_BOARDS.filter((b) => b.kind === "role" && b.scene === r.n).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(SAT_SCENES.map((s) => s.scene)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const s of SAT_SCENES) expect(SAT_BOARDS.filter((b) => b.kind === "scene" && b.scene === s.scene).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(new Set(SAT_BOARDS.map((b) => b.composition)).size).toBe(SAT_BOARDS.length);
    expect(new Set(SAT_BOARDS.map(satFileName)).size).toBe(SAT_BOARDS.length);
    for (const b of SAT_BOARDS) expect(b.composition).toMatch(/^storyboard-balislam-sat-[rs]\d-[abc]$/);
    for (const b of SAT_BOARDS) { expect(b.motion.length).toBeGreaterThan(20); expect(b.why.length).toBeGreaterThan(20); }
  });

  it("كلام كل مشهد وأقواله من script.md حرفًا، والترجمة من كلام المشهد", () => {
    for (const s of SAT_SCENES) {
      for (const line of s.narration) expect(script).toContain(line);
      if (s.speech) expect(script).toContain(`[قول: ${s.speech.role} | ${s.speech.text}]`);
      const said = [...s.narration, s.speech?.text ?? ""].join(" ");
      expect(said).toContain(s.caption.replace(/^«|»$/g, ""));
    }
  });

  it("نص الحديث هو نص السكريبت حرفًا، والكهف ٢٨ نص Tanzil حرفًا", () => {
    expect(script).toContain(HADITH_LINES.join(" "));
    expect(KAHF_28_LINES.join(" ")).toBe(loadTanzil().get("18:28"));
    expect(script).toContain(`[آية: الكهف 28 | ${KAHF_28_LINES.join(" ")}]`);
  });

  it("كل إعلان شخصية سليم، والمشاهد تمر ببوابة D248، ولا شخصية في مشهد الحديث ولا الآية", () => {
    for (const r of SAT_ROLES) expect(characterSpecIssues(r.spec, 0)).toEqual([]);
    for (const s of SAT_SCENES) s.characters.forEach((c, i) => expect(characterSpecIssues(c, i)).toEqual([]));
    const plan = {
      channel: "balislam", themeId: "paper", title: "ماذا أخذت من صحبتك من غير أن تنتبه؟",
      chapters: [{ scenes: SAT_SCENES.map((s) => ({
        id: `s${s.scene}`, template: SAT_TEMPLATE, narration: s.narration.join(" "),
        props: s.characters.length ? { characters: JSON.stringify(s.characters) } : {},
      })) }],
    };
    expect(characterPolicyIssues(plan as never)).toEqual([]);
    for (const s of SAT_SCENES.filter((x) => x.role === "hadith" || x.role === "verse")) expect(s.characters).toEqual([]);
    for (const s of SAT_SCENES.filter((x) => x.characters.length)) {
      expect(sacredMentions(s.narration.join(" "))).toEqual([]);
      expect(s.narration.join(" ")).not.toMatch(/الله/);
    }
    expect(new Set(SAT_ROLES.map((r) => `${r.spec.age}/${r.spec.attire}`))).toEqual(new Set(["elder/modest-men", "adult/modest-men", "adult/modest-women-loose", "child/child-normal"]));
  });

  it("الرأس بلا ملامح في كود الرسم: لا عين ولا فم ولا أنف ولا توهّج على الوجه", () => {
    for (const f of ["Figure.tsx", "SaturatedBoard.tsx"]) {
      const src = readFileSync(path.join(root, "src/remotion/balislam/saturated", f), "utf8")
        .replace(/\/\*\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      expect(src).not.toMatch(/\b(eye|eyes|mouth|nose|lips|brow|pupil|smile|faceGlow|halo)\b/i);
    }
  });

  it("ألوان الشخصيات مشبعة من عائلات اللوحة النهارية الأربع (بزوايا ألوانها) وأزهى من اللوحة القديمة", () => {
    const hue = (hex: string) => oklch(hex)!.h ?? 0;
    const chroma = (hex: string) => oklch(hex)!.c;
    const tokens = { cream: CHARACTER_PALETTE.cream, gold: CHARACTER_PALETTE.gold, "calm-green": CHARACTER_PALETTE["calm-green"], turquoise: CHARACTER_PALETTE.turquoise } as const;
    const oldMax = Math.max(...Object.values(tokens).map(chroma));
    let saturated = 0;
    for (const v of Object.values(OUTFITS)) for (const o of Object.values(v)) for (const r of [o.top, o.over] as Ramp[]) {
      if (r.token === "skin" || r.token === "hair" || r.token === "neutral") continue;
      const ref = hue(tokens[r.token]);
      const d = Math.abs(((hue(r.base) - ref + 540) % 360) - 180);
      expect(d, `${r.base} بعيد عن عائلة ${r.token}`).toBeLessThan(r.token === "cream" ? 30 : 22);
      if (chroma(r.base) > oldMax) saturated++;
    }
    expect(saturated).toBeGreaterThanOrEqual(12);
  });

  it("مسجَّلة في approvals.json بالنماذج نفسها، ولا اعتماد إلا بزر المالك", () => {
    const a = loadApprovals();
    expect(a.templates[SAT_TEMPLATE]?.status).toBe(PROPOSED);
    expect(a.templates[SAT_TEMPLATE]?.approval).toBeUndefined();
    const groups = new Map<string, string[]>();
    for (const b of SAT_BOARDS) groups.set(satGroupKey(b), [...(groups.get(satGroupKey(b)) ?? []), satVariantName(b)]);
    expect(groups.size).toBe(10);
    for (const [k, variants] of groups) {
      const t = a.templates[k];
      expect(t?.channel).toBe("balislam"); // owner-pin-ok: قناة الستوري بورد من الكود
      expect(t?.storyboard).toBe(SAT_FOLDER);
      expect(t?.variants).toEqual(variants);
      // الاعتماد بزر المالك وحده (حفظ الاستوديو لـ approvals.json): «مقترح» بلا سجل، أو «معتمد من المالك» بسجله
      if (t?.status === PROPOSED) expect(t?.approval).toBeUndefined();
      else expect(t?.approval?.by).toBe("المالك");
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض القالب، ولا قالب ولا مدخل كتالوج به", () => {
    const plan = { chapters: [{ scenes: [{ id: "s1", template: SAT_TEMPLATE, props: {} }] }] } as never;
    expect(() => assertTemplatesApproved(plan)).toThrow(/balislam-saturated-characters \(مقترح\)/);
    expect(registryTemplateKeys().some((k) => /balislam-saturated|balislam-sat/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/SaturatedBoard|balislam\/saturated/);
    expect(readFileSync(path.join(root, "src/plan/templates.ts"), "utf8")).not.toMatch(/balislam-saturated|balislam\/saturated/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومهمة stills واحدة للمجموعة على قناة «بالإسلام»", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/SAT_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{SaturatedBoard\}/);
    const set = STORYBOARD_SETS["balislam-saturated"]!;
    expect(set).toMatchObject({ channel: "balislam", episode: SAT_EPISODE, folder: SAT_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("balislam-saturated", "c".repeat(40));
    expect(job.stills).toHaveLength(30);
    expect(job.stills.length).toBeLessThanOrEqual(STILLS_MAX);
    expect(job.stills[0]).toEqual({ composition: "storyboard-balislam-sat-r1-a", file: "balislam-sat-r1-a.png" });
    expect(set.boards.find((b) => b.composition === "storyboard-balislam-sat-r2-b")?.arabicFile).toBe("شخصية-شاب-نموذج-ب.png");
    expect(set.boards.find((b) => b.composition === "storyboard-balislam-sat-s4-c")?.arabicFile).toBe("مشهد-4-نموذج-ج.png");
  });
});
