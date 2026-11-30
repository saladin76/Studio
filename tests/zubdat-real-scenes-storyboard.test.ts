/**
 * D277: ستوري بورد «مشاهد حقيقية وحركة» (زبدة الكتب، اتجاه المالك ١ ديسمبر: مشاهد حقيقية وموشن جرافيك، لا صفحات دفتر، ولا يد).
 * - اللوحات: أول ستة مشاهد من 002 بنص script.md حرفًا، ٣ نماذج لكل مشهد بثلاثة مناهج، «مقترح».
 * - كل نص على الشاشة منطوق في مشهده، والترجمة جزء من كلامه، ولا يد ولا شخص ولا تاج ولا عرش في الكود.
 * - لا تصل إلى الإنتاج: «zubdat-real-scenes» مقترح فيرفضه assertTemplatesApproved، ولا قالب ولا مدخل كتالوج بها.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { REAL_BOARDS, REAL_EPISODE, REAL_FOLDER, REAL_SCENES, realVariantName } from "../src/remotion/zubdat/realScenes/boards";
import { normalizeArabic } from "../src/script/quranMeta";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { STORYBOARD_SETS, buildStillsJob } from "../src/render/worker/stillsProtocol";

const root = path.resolve(__dirname, "..");
const boardSrc = readFileSync(path.join(root, "src/remotion/zubdat/realScenes/RealScenesBoard.tsx"), "utf8");

/** فقرات كلام الراوي من script.md بترتيبها (بلا الترويسة والتعليقات وأسطر [مشهد]/[آية]) */
const scriptParagraphs = (): string[] => {
  const raw = readFileSync(path.join(root, `channels/zubdat-alkutub/episodes/${REAL_EPISODE}/script.md`), "utf8");
  const body = raw.split(/^---$/m).slice(2).join("---").replace(/<!--[\s\S]*?-->/g, "");
  return body.split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith("["));
};
/** للمقارنة: بلا تشكيل ولا علامات ترقيم، و«ﷺ» تُحذف (تُنطق صلى الله عليه وسلم) */
const norm = (s: string) => normalizeArabic(s.replace(/ﷺ/g, " ").replace(/[«»؟?،,.:؛!]/g, " ")).replace(/\s+/g, " ").trim();

describe("D277: لوحات «مشاهد حقيقية وحركة»", () => {
  it("أول ستة مشاهد من 002، ثلاثة نماذج لكل مشهد، بمعرّفات storyboard- فريدة", () => {
    expect(REAL_SCENES.map((s) => s.scene)).toEqual([1, 2, 3, 4, 5, 6]); // owner-pin-ok: ترقيم لوحات الستوري بورد في الكود
    for (const s of [1, 2, 3, 4, 5, 6]) expect(REAL_BOARDS.filter((b) => b.scene === s).map((b) => b.variant)).toEqual(["a", "b", "c"]); // owner-pin-ok: نماذج اللوحات في الكود
    expect(new Set(REAL_BOARDS.map((b) => b.composition)).size).toBe(REAL_BOARDS.length);
    for (const b of REAL_BOARDS) {
      expect(b.composition).toMatch(/^storyboard-zubdat-real-s\d-[abc]$/);
      expect(b.motion.length).toBeGreaterThan(60);
      expect(b.why.length).toBeGreaterThan(20);
    }
  });

  it("نص كل مشهد هو فقرة script.md حرفًا وبترتيبها، والترجمة وكلمة اللحظة من كلامه", () => {
    const paras = scriptParagraphs();
    REAL_SCENES.forEach((s, i) => {
      expect(s.narration).toBe(paras[i]);
      expect(norm(s.narration)).toContain(norm(s.caption));
      expect(norm(s.caption)).toContain(norm(s.key));
    });
  });

  it("كل نص على الشاشة منطوق في مشهده (القاعدة الثالثة)، وكلمة الفسفوري داخل نص ظاهر", () => {
    for (const s of REAL_SCENES) {
      for (const [k, v] of Object.entries(s.labels)) expect(norm(s.narration), `${s.scene}:${k} «${v}»`).toContain(norm(v));
      expect(Object.values(s.labels).some((v) => v.includes(s.idea)), `${s.scene}: ${s.idea}`).toBe(true);
    }
  });

  it("لحظة بطاقة الحديث ساكنة في المشهد ٥ وحده، ولحظة المشهد ٦ قبل ذكر الله", () => {
    expect(REAL_SCENES.filter((s) => s.stillCard).map((s) => s.scene)).toEqual([5]);
    const s6 = REAL_SCENES[5]!;
    expect(s6.narration.indexOf(s6.key)).toBeLessThan(s6.narration.indexOf("الله"));
  });

  it("لا يد ولا شخص ولا هيئة مصلٍّ ولا تاج ولا عرش في اللوحات (D253، research S04)، والمكتب بالزاويتين", () => {
    expect(boardSrc).not.toMatch(/InkPerson|InkHand|HAND_|handGeometry|Crown|Throne|EraFigure/);
    expect(new Set(REAL_SCENES.map((s) => s.deskAngle))).toEqual(new Set(["top", "three-quarter"]));
  });

  it("مسجَّلة «مقترح» في approvals.json بالنماذج نفسها، ولا اعتماد قبل اختيار المالك", () => {
    const a = loadApprovals();
    expect(a.templates["zubdat-real-scenes"]?.status).toBe(PROPOSED);
    expect(a.templates["zubdat-real-scenes"]?.approval).toBeUndefined();
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const t = a.templates[`storyboard:${REAL_FOLDER}/مشهد-${s}`];
      expect(t?.status).toBe(PROPOSED);
      expect(t?.storyboard).toBe(REAL_FOLDER);
      expect(t?.variants).toEqual(REAL_BOARDS.filter((b) => b.scene === s).map(realVariantName));
      expect(t?.approval).toBeUndefined();
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض «zubdat-real-scenes» ولوحاته، ولا قالب ولا مدخل كتالوج بها", () => {
    const p = (template: string) => ({ chapters: [{ scenes: [{ id: "s1", template, props: {} }] }] }) as never;
    expect(() => assertTemplatesApproved(p("zubdat-real-scenes"))).toThrow(/zubdat-real-scenes \(مقترح\)/);
    expect(() => assertTemplatesApproved(p("storyboard-zubdat-real-s1-a"))).toThrow(/غير مسجَّل/);
    expect(registryTemplateKeys().some((k) => /zubdat-real|realScenes/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/RealScenes|realScenes/);
    expect(readFileSync(path.join(root, "src/plan/templates.ts"), "utf8")).not.toMatch(/zubdat-real|realScenes/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومجموعة stills «zubdat-real» بها كلها ومجلدها", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/REAL_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{RealScenesBoard\}/);
    const set = STORYBOARD_SETS["zubdat-real"]!;
    expect(set.folder).toBe(REAL_FOLDER);
    expect(set.episode).toBe(REAL_EPISODE);
    expect(set.boards.map((b) => b.composition)).toEqual(REAL_BOARDS.map((b) => b.composition));
    expect(set.boards[0]!.arabicFile).toBe("مشهد-1-نموذج-أ.png"); // owner-pin-ok: اسم الملف من الكود
    const job = buildStillsJob("zubdat-real", "b".repeat(40));
    expect(job.stills).toHaveLength(18); // owner-pin-ok: عدد اللوحات في الكود
  });
});
