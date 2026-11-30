import { describe, expect, it } from "vitest";
import { balancedBreaks, weakLineEnd } from "../src/remotion/captionBreak";
import { captionLines as topCaptionLines } from "../src/remotion/illus/TopCaption";

/**
 * قطع أسطر الترجمة (٣٠ نوفمبر، رندر «دفاتر الزمن» 002 c1-s31): لا ينتهي سطر بحرف جر أو أداة تتعلق بما بعدها.
 * captionLines في CaptionBar يُختبر في tests/caption-active-word.test.tsx (يحتاج تهيئة الخطوط).
 */
const C31 =
  "وفي صحيح مسلم، عن عبد الله بن مسعود رضي الله عنه، أن النبي صلى الله عليه وسلم قال: «لا تُقتل نفسٌ ظلمًا إلا كان على ابن آدم الأول كِفلٌ من دمها، لأنه كان أول من سنّ القتل».";

describe("weakLineEnd", () => {
  it("حروف الجر والأدوات وبدايات العلم المركب ضعيفة آخر السطر، بتشكيل أو بلا تشكيل أو بواو/فاء متصلة", () => {
    for (const w of ["على", "عَلَى", "من", "مِن", "إلى", "في", "عن", "وعلى", "فمن", "إلا", "أن", "عبد", "بن", "«لا", "الذي"]) expect(weakLineEnd(w), w).toBe(true);
  });
  it("الكلمة المنتهية بعلامة وقف ليست ضعيفة، ولا الكلمات العادية", () => {
    for (const w of ["على،", "من.", "كان", "آدم", "دمها،", "نفسٌ", "وخبر", "فيه", "منه"]) expect(weakLineEnd(w), w).toBe(false);
  });
});

describe("balancedBreaks", () => {
  it("حديث c1-s31: لا يُقطع بعد «على»، والسطران متقاربان", () => {
    const seg = "«لا تُقتل نفسٌ ظلمًا إلا كان على ابن آدم الأول كِفلٌ من دمها،".split(" ");
    const sizes = balancedBreaks(seg, 10);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(seg.length);
    expect(sizes.length).toBe(2);
    let k = 0;
    for (const n of sizes.slice(0, -1)) {
      k += n;
      expect(weakLineEnd(seg[k - 1]!), seg[k - 1]).toBe(false);
    }
    expect(seg[sizes[0]! - 1]).toBe("كان");
  });

  it("لا سطر فوق الحد، وأطوال متقاربة بلا كلمات ضعيفة", () => {
    const seg = Array.from({ length: 11 }, (_, i) => `k${i}`);
    expect(balancedBreaks(seg, 10)).toEqual([6, 5]);
    expect(balancedBreaks(seg.slice(0, 7), 10)).toEqual([7]);
  });

  it("إن تعذّر القطع بلا كلمة ضعيفة بالعدد الأدنى يُجرَّب سطر إضافي", () => {
    // ٤ كلمات بحد ٢: القطع بعد الثانية ضعيف (في)، فثلاثة أسطر [1,2,1] أو ما يتجنبه
    const seg = ["أ", "في", "ب", "ج"];
    const sizes = balancedBreaks(seg, 2);
    let k = 0;
    for (const n of sizes.slice(0, -1)) {
      k += n;
      expect(weakLineEnd(seg[k - 1]!)).toBe(false);
    }
    expect(Math.max(...sizes)).toBeLessThanOrEqual(2);
  });
});

describe("كابشن «بالإسلام» العلوي (TopCaption)", () => {
  it("لا ينتهي سطر بحرف جر عند الحد", () => {
    const timings = C31.split(" ").map((word, i) => ({ word, start: i * 10, end: i * 10 + 8 }));
    const lines = topCaptionLines(timings, 6, true);
    expect(lines.flat().map((w) => w.word)).toEqual(C31.split(" "));
    for (const l of lines.slice(0, -1)) expect(weakLineEnd(l[l.length - 1]!.word), l.map((w) => w.word).join(" ")).toBe(false);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(6);
  });
});
