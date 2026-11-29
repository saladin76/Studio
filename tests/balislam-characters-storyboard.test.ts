/**
 * ستوري بورد شخصيات «بالإسلام» (D248/D250/D252، قاعدة D228):
 * - ٣ أساليب × ٦ مشاهد من حلقة «مشكلة» (007) بالبنية الجديدة، مسجَّلة «مقترح» فلا تصل إلى الإنتاج.
 * - كل شخصية معلنة تمر ببوابة D248 (characterPolicyIssues) كما لو كانت مشاهد خطة، ولا شخصية في مشهد الآية،
 *   ولا ذكر لمن لا يُصوَّر في كلام مشهد فيه شخصية، والأقوال تمر بفحص المحتوى (D250) عدا اعتماد الصوت.
 * - نص الآية من Tanzil حرفًا، والرسم بلا ملامح: لا عين ولا فم ولا أنف في كود اللوحة.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CHAR_BOARDS, CHAR_EPISODE, CHAR_FOLDER, CHAR_SCENES, SAFF_2, SAFF_3, charVariantName } from "../src/remotion/balislam/characters/boards";
import { characterPolicyIssues, characterSpecIssues, sacredMentions } from "../src/plan/characterPolicy";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { loadTanzil } from "../src/quran/tanzil";
import { STORYBOARD_SETS, buildStillsJob } from "../src/render/worker/stillsProtocol";

const root = path.resolve(__dirname, "..");

describe("شخصيات «بالإسلام»: لوحات الستوري بورد", () => {
  it("ستة مشاهد بالبنية («مشكلة»)، وثلاثة أساليب لكل مشهد، بمعرّفات storyboard- فريدة", () => {
    expect(CHAR_SCENES.map((s) => s.role)).toEqual(["hook", "question", "verse", "dialogue", "explain", "step"]); // owner-pin-ok: بنية «مشكلة» من D252
    for (const s of CHAR_SCENES) expect(CHAR_BOARDS.filter((b) => b.scene === s.scene).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(new Set(CHAR_BOARDS.map((b) => b.composition)).size).toBe(CHAR_BOARDS.length);
    for (const b of CHAR_BOARDS) expect(b.composition).toMatch(/^storyboard-balislam-chars-s\d-[abc]$/);
    for (const b of CHAR_BOARDS) { expect(b.motion.length).toBeGreaterThan(20); expect(b.why.length).toBeGreaterThan(20); }
  });

  it("كل إعلان شخصية سليم (بلا ملامح، لباس محتشم، لوحة نهارية)، والمشاهد تمر ببوابة D248 بلا خطأ", () => {
    for (const s of CHAR_SCENES) s.characters.forEach((c, i) => expect(characterSpecIssues(c, i)).toEqual([]));
    const plan = {
      channel: "balislam", themeId: "paper", title: "حين يقول لك طفلك ما كنت تخشى سماعه",
      chapters: [{ scenes: CHAR_SCENES.map((s) => ({
        id: `s${s.scene}`, template: "balislam-characters", narration: s.narration,
        props: s.characters.length ? { characters: JSON.stringify(s.characters) } : {},
      })) }],
    };
    expect(characterPolicyIssues(plan as never)).toEqual([]);
    const ages = new Set(CHAR_SCENES.flatMap((s) => s.characters.map((c) => `${c.age}/${c.attire}`)));
    expect(ages).toEqual(new Set(["adult/modest-men", "child/child-normal", "adult/modest-women-loose"]));
  });

  it("لا شخصية في مشهد الآية، ولا ذكر لنبي أو صحابي في كلام مشهد فيه شخصية", () => {
    const verse = CHAR_SCENES.find((s) => s.role === "verse")!;
    expect(verse.characters).toEqual([]);
    for (const s of CHAR_SCENES.filter((x) => x.characters.length)) {
      expect(sacredMentions(s.narration)).toEqual([]);
      expect(s.narration).not.toMatch(/الله/);
    }
  });

  it("الأقوال من أدوار D250 وبلا آية ولا حديث ولا حكم ولا اسم", () => {
    const speech = CHAR_SCENES.flatMap((s) => (s.speech ? [s.speech] : []));
    expect(speech.length).toBeGreaterThanOrEqual(2);
    for (const q of speech) {
      expect(["رجل كبير", "شاب", "امرأة", "طفل"]).toContain(q.role);
      expect(sacredMentions(q.text)).toEqual([]);
      expect(q.text).not.toMatch(/[﴿﴾]|حرام|حلال|يجب|لا يجوز|رواه|قال رسول/);
    }
  });

  it("نص الصف ٢–٣ هو نص Tanzil حرفًا", () => {
    const t = loadTanzil();
    expect(SAFF_2).toBe(t.get("61:2"));
    expect(SAFF_3).toBe(t.get("61:3"));
  });

  it("الرأس بلا ملامح في كود اللوحة: لا عين ولا فم ولا أنف ولا توهّج على الوجه", () => {
    const src = readFileSync(path.join(root, "src/remotion/balislam/characters/CharacterBoard.tsx"), "utf8")
      .replace(/\/\*\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    expect(src).not.toMatch(/\b(eye|eyes|mouth|nose|lips|brow|pupil|smile|faceGlow|halo)\b/i);
  });

  it("مسجَّلة «مقترح» في approvals.json بالنماذج نفسها، ولا اعتماد قبل اختيار المالك", () => {
    const a = loadApprovals();
    expect(a.templates["balislam-characters"]?.status).toBe(PROPOSED);
    expect(a.templates["balislam-characters"]?.approval).toBeUndefined();
    for (const s of CHAR_SCENES) {
      const t = a.templates[`storyboard:${CHAR_FOLDER}/مشهد-${s.scene}`];
      expect(t?.status).toBe(PROPOSED);
      expect(t?.channel).toBe("balislam"); // owner-pin-ok: قناة الستوري بورد من الكود
      expect(t?.variants).toEqual(CHAR_BOARDS.filter((b) => b.scene === s.scene).map(charVariantName));
      expect(t?.approval).toBeUndefined();
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض القالب، ولا قالب ولا مدخل كتالوج به", () => {
    const plan = { chapters: [{ scenes: [{ id: "s1", template: "balislam-characters", props: {} }] }] } as never;
    expect(() => assertTemplatesApproved(plan)).toThrow(/balislam-characters \(مقترح\)/);
    expect(registryTemplateKeys().some((k) => /balislam-characters|balislam-chars/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/CharacterBoard|balislam\/characters/);
    expect(readFileSync(path.join(root, "src/plan/templates.ts"), "utf8")).not.toMatch(/balislam-characters|balislam\/characters/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومهمة stills للمجموعة على قناة «بالإسلام»", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/CHAR_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{CharacterBoard\}/);
    const set = STORYBOARD_SETS["balislam-characters"]!;
    expect(set).toMatchObject({ channel: "balislam", episode: CHAR_EPISODE, folder: CHAR_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("balislam-characters", "b".repeat(40));
    expect(job.stills).toHaveLength(18);
    expect(job.stills[0]).toEqual({ composition: "storyboard-balislam-chars-s1-a", file: "balislam-chars-s1-a.png" });
  });
});
