/**
 * D294 (قرار المالك ٢ ديسمبر): مشاهد الذكر والمشاهد التي تبقى فيها بطاقة آية مستمرة تُستثنى من «الشاشة الواقفة» و«التفاعلية»؛
 * وأي مشهد عادي فيه شاشة واقفة يبقى مرفوضًا.
 */
import { describe, expect, it } from "vitest";
import { carriedVerseSceneSpans, frozenReport } from "../src/studio/quality/pauses";
import { interactivityFrom } from "../src/studio/quality/interactivity";

const starts = [{ id: "a", start: 0 }, { id: "b", start: 10 }, { id: "c", start: 20 }];
const scenes = [
  { id: "a", props: {} },
  { id: "b", props: { carryText: "نص الآية", carryKind: "verse" } },
  { id: "c", props: { carryText: "نص الحديث", carryKind: "hadith" } },
];

describe("D294: البطاقة المستمرة تُعامل كمشهد بطاقة الآية", () => {
  it("المشهد بآية مستمرة يُعفى، والحديث المستمر والمشهد العادي لا", () => {
    expect(carriedVerseSceneSpans(scenes, starts, 30)).toEqual([{ from: 10, to: 20, scene: "b" }]); // owner-pin-ok: بيانات مصطنعة
  });
  it("شاشة واقفة في المشهد المستمر لا تُحسب، وفي المشهد العادي تُرفض", () => {
    const ex = carriedVerseSceneSpans(scenes, starts, 30);
    expect(frozenReport([{ from: 11, to: 19 }], ex, starts).ok).toBe(true);
    expect(frozenReport([{ from: 1, to: 6 }], ex, starts).ok).toBe(false);
  });
  it("التفاعلية لا تحسب سكون المشهد المعفى", () => {
    const freezes = [{ from: 11, to: 19 }];
    expect(interactivityFrom(30, freezes, []).percent).toBeLessThan(interactivityFrom(30, freezes, carriedVerseSceneSpans(scenes, starts, 30)).percent);
  });
});
