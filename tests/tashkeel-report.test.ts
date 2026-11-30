import { describe, expect, it } from "vitest";
import { buildTashkeelIndex } from "../src/voice/tashkeel";
import { readFileSync } from "node:fs";
import path from "node:path";
import { bareWords, TASHKEEL, tashkeelBlockMessage, tashkeelReport } from "../src/voice/tashkeelReport";
import { beforeAll as _tkBeforeAll, afterAll as _tkAfterAll } from "vitest";
import { TASHKEEL as _TK } from "../src/voice/tashkeelReport";
// D263: التشكيل لا يمنع افتراضيًا؛ هذه الاختبارات تفحص وضع المنع الاختياري (block) كما كان في D258
_tkBeforeAll(() => { _TK.block = true; });
_tkAfterAll(() => { _TK.block = false; });

const idx = buildTashkeelIndex("هَلْ تَعْرِفُ الْحَقَّ؟ الْحَقُّ وَاضِحٌ. مَنْ طَلَبَ عِلْمٌ نَافِعٌ وَجَدَ مِنْ رَبِّهِ مَا عَلِمَ.");

describe("مدقق التشكيل", () => {
  it("تغطية كاملة حين يوجد لكل كلمة نظير مشكول", () => {
    const r = tashkeelReport([{ id: "c1-s1", narration: "هل تعرف الحق؟" }], idx);
    expect(r.coverage).toBe(1);
    expect(r.ok).toBe(true);
    expect(r.gaps).toEqual([]);
  });

  it("D258: يكشف الكلمات التي ستُنطق بلا تشكيل للعلم، ولا يمنع التوليد بالنسبة (أُلغي حد ٩٨٪)", () => {
    const r = tashkeelReport([{ id: "c2-s1", narration: "هل تعرف الحق الذي نسيناه طويلا؟" }], idx);
    expect(r.coverage).toBeLessThan(0.98);
    expect(r.ok).toBe(true);
    expect(r.mustBare).toEqual([]);
    expect(r.gaps[0]!.sceneId).toBe("c2-s1");
    expect(r.gaps[0]!.words).toEqual(expect.arrayContaining(["الذي", "نسيناه", "طويلا"]));
  });

  it("قاموس النطق يغطي الكلمة، والحروف التي لا يلتبس نطقها لا تُحسب", () => {
    const r = tashkeelReport([{ id: "c1-s1", narration: "هل تعرف الحق يا صلاح" }], idx, { entries: [{ text: "صلاح", say: "صَلاح" }] });
    expect(r.ok).toBe(true);
  });

  it("بلا tashkeel.md لا يُسمح بالتوليد", () => {
    const r = tashkeelReport([{ id: "c1-s1", narration: "هل تعرف الحق؟" }], null);
    expect(r.file).toBe(false);
    expect(r.ok).toBe(false);
  });

  it("يكشف الكلمة التي لها أكثر من نطق، ولا يعدّ اختلاف الإعراب التباسًا", () => {
    const r = tashkeelReport([{ id: "c1-s1", narration: "الحق واضح من طلب علم نافع وجد من ربه ما علم" }], idx);
    const words = r.ambiguous.map((a) => a.word);
    expect(words).toContain("من");
    expect(words).toContain("علم");
    // «الْحَقَّ» و«الْحَقُّ»: الفرق في الإعراب فقط
    expect(words).not.toContain("الحق");
  });

});

describe("D258: التشكيل الانتقائي — لا يمنع إلا كلمة يجب تشكيلها جاءت بلا تشكيل", () => {
  const LEX = [{ word: "القربان", say: "الْقُرْبَانَ" }, { word: "قابيل", say: "قَابِيلُ", match: "letters" as const }];

  it("(أ) الكلمة التي لها أكثر من نطق في tashkeel.md بلا تشكيل تمنع، وبتشكيلها تمر", () => {
    const bare = tashkeelReport([{ id: "c1-s2", narration: "رأيت من يعرف علم الناس" }], idx);
    expect(bare.ok).toBe(false);
    expect(bare.mustBare[0]!.words).toEqual([{ word: "من", why: "ambiguous" }, { word: "علم", why: "ambiguous" }]);
    expect(tashkeelBlockMessage(bare)).toMatch(/يجب تشكيلها.*من \(لها أكثر من نطق\)/);
    expect(tashkeelBlockMessage(bare)).not.toMatch(/الحد|٩٨|98/);
    const marked = tashkeelReport([{ id: "c1-s2", narration: "رأيت مَن يعرف عِلْم الناس" }], idx);
    expect(marked.ok).toBe(true);
    expect(marked.must).toBe(2);
    expect(marked.coverage).toBeLessThan(0.98); // «رأيت» و«يعرف» و«الناس» بلا تشكيل: جائزة
  });

  it("(ب) كلمة القاموس تُرسل بصيغته فتمر؛ وكلمة القاموس التي لا تنطبق عليها صيغته وجاءت بلا تشكيل تمنع", () => {
    const ok = tashkeelReport([{ id: "c1-s3", narration: "وقرب قابيل القربان" }], idx, {}, { lexicon: LEX });
    expect(ok.ok).toBe(true);
    expect(ok.must).toBe(2);
    // مدخل مطابق للكتابة حرفًا (exact) بتشكيله لا ينطبق على الكلمة نفسها مكتوبة بلا تشكيل: تُرسل عارية فتمنع
    const exactOnly = [{ word: "بِقُرْبَانٍ", say: "بِقُرْ بَانٍ" }];
    const r = tashkeelReport([{ id: "c1-s3", narration: "جاء بقربان" }], idx, {}, { lexicon: exactOnly });
    expect(r.ok).toBe(false);
    expect(r.mustBare[0]!.words).toEqual([{ word: "بقربان", why: "lexicon" }]);
    const voweled = tashkeelReport([{ id: "c1-s3", narration: "جاء بِقُرْبَانٍ" }], idx, {}, { lexicon: exactOnly });
    expect(voweled.ok).toBe(true); // مدخل exact نفسه ينطبق
  });

  it("(ج) كلمة صحّحها المالك في «الجمل» يجب تشكيلها في كل موضع، ولو كانت حرفًا لا يلتبس عادة", () => {
    const r = tashkeelReport([{ id: "c2-s4", narration: "ثم قرب الولد" }], idx, {}, { marked: ["قَرَّبَ", "ثم"] });
    expect(r.ok).toBe(false);
    expect(r.mustBare[0]!.words).toEqual([{ word: "ثم", why: "owner" }, { word: "قرب", why: "owner" }]);
    expect(tashkeelReport([{ id: "c2-s4", narration: "ثُمَّ قَرَّبَ الولد" }], idx, {}, { marked: ["قَرَّبَ", "ثم"] }).ok).toBe(true);
  });

  it("«النطق» المكتوب (fill: false): لا يُملأ من الملف، وصيغة القاموس نفسها تكفي، وذات النطقين تُعرف من الملف", () => {
    const say = (t: string) => tashkeelReport([{ id: "say", narration: t }], idx, {}, { fill: false, lexicon: LEX });
    expect(say("وقرب قَابِيلُ الْقُرْبَانَ").ok).toBe(true);
    // في «النطق» لا يُطبَّق القاموس: «قابيل» بلا تشكيل لا تُرسل بصيغته فتمنع
    expect(say("وقرب قابيل القربان").mustBare[0]!.words).toEqual([{ word: "قابيل", why: "lexicon" }, { word: "القربان", why: "lexicon" }]);
    // «هل تعرف الحق» بلا تشكيل: لا شيء منها يجب تشكيله فتمر رغم أن الملف يشكّلها
    const plain = say("هل تعرف الحق");
    expect(plain.ok).toBe(true);
    expect(plain.coverage).toBe(0);
    expect(say("وجد من ربه").mustBare[0]!.words).toEqual([{ word: "من", why: "ambiguous" }]);
  });

  it("بلا tashkeel.md: النص المشكول كله يمر، وما فيه كلمة بلا تشكيل يحتاج الملف", () => {
    expect(tashkeelReport([{ id: "x", narration: "هَلْ تَعْرِفُ الْحَقَّ؟" }], null).ok).toBe(true);
    const r = tashkeelReport([{ id: "x", narration: "هل تعرف الحق؟" }], null);
    expect(r.ok).toBe(false);
    expect(tashkeelBlockMessage(r)).toMatch(/tashkeel\.md/);
  });

  it("bareWords: نطق كلمة مكتوب (قاموس/تصحيح) يلزمه التشكيل", () => {
    expect(bareWords("الولد")).toEqual(["الولد"]);
    expect(bareWords("الوَلَدْ")).toEqual([]);
    expect(bareWords("في الوَلَدْ")).toEqual([]);
  });

  it("لا حد للتغطية في الإعداد ولا في الكود", () => {
    expect(TASHKEEL).not.toHaveProperty("minCoverage");
    expect(readFileSync(path.resolve(import.meta.dirname, "..", "src/voice/tashkeelReport.ts"), "utf8")).not.toMatch(/0\.98|minCoverage/);
  });
});

describe("D258 (ج): كلمات صحّحها المالك في الحلقة", () => {
  it("ownerCorrectedWords يجمع كلمات التصحيح من كل الجمل بلا تكرار", async () => {
    const { ownerCorrectedWords } = await import("../src/voice/sentences");
    const s = (corrections?: { index: number; word: string; say: string }[]) => ({ id: "x", text: "", kind: "narration", corrections }) as never;
    expect(ownerCorrectedWords({ scenes: {
      "c1-s1": { sentences: [s([{ index: 0, word: "قرب", say: "قَرَّبَ" }]), s()] },
      "c1-s2": { sentences: [s([{ index: 2, word: "قرب", say: "قَرَّبَ" }, { index: 3, word: "القربان", say: "الْقُرْبَانَ" }])] },
    } } as never)).toEqual(["قرب", "القربان"]);
    expect(ownerCorrectedWords(null)).toEqual([]);
  });
});
