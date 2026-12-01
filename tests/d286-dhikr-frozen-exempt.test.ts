/**
 * D286 (قرار المالك ١ ديسمبر): المشهد الذي فيه ذكر لله يُستثنى كله من «الشاشة الواقفة» في بطاقة الجودة، فلا يُعاد رندره لها؛
 * وما عداه يُفحص كما كان. وسكوت آخر الحلقة يُقص في التجميع (tests/d285-002-quality-card.test.tsx).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dhikrSceneSpans, frozenReport } from "../src/studio/quality/pauses";
import { intendedStillness } from "../src/render/stillnessSpans";
import { planSceneStarts } from "../src/studio/quality/interactivity";
import type { Plan } from "../src/plan/types";

describe("D286: مشاهد الذكر معفاة من «الشاشة الواقفة»", () => {
  const starts = [{ id: "a", start: 0 }, { id: "b", start: 10 }, { id: "c", start: 20 }];

  it("المشهد الذي فيه نافذة ذكر يُعفى كله، وغيره لا", () => {
    const stillness = [{ from: 12, to: 12.6, why: "ذكر الله" }, { from: 2, to: 4, why: "آية" }];
    expect(dhikrSceneSpans(stillness, starts, 30)).toEqual([{ from: 10, to: 20, scene: "b" }]);
    // آخر مشهد ينتهي بنهاية الملف
    expect(dhikrSceneSpans([{ from: 25, to: 26, why: "بسملة" }], starts, 30)).toEqual([{ from: 20, to: 30, scene: "c" }]);
  });

  it("شاشة واقفة داخل مشهد الذكر لا تُحسب، وما امتد منها إلى مشهد بلا ذكر يُحسب وحده", () => {
    const ex = dhikrSceneSpans([{ from: 12, to: 12.6, why: "ذكر الله" }], starts, 30);
    expect(frozenReport([{ from: 11, to: 19 }], ex, starts).ok).toBe(true);
    const r = frozenReport([{ from: 15, to: 24.5 }], ex, starts);
    expect(r.ok).toBe(false);
    expect(r.spans).toEqual([{ from: 20, to: 24.5, scenes: ["c"] }]);
  });

  it("«دفاتر الزمن» 002: مشاهد الذكر التي وقفت في التجميع معفاة، وc1-s40 وc2-s11 بلا ذكر فتُرندر", () => {
    const plan = JSON.parse(readFileSync("channels/dafatir-alzaman/episodes/002-ibna-adam/plan.json", "utf8")) as Plan;
    const media = { voice: {}, recitations: {} } as never;
    const ids = new Set(dhikrSceneSpans(intendedStillness(plan, 0, media), planSceneStarts(plan, media, 0), 1e6).map((x) => x.scene));
    for (const id of ["c1-s10", "c1-s11", "c1-s22", "c2-s15"]) expect(ids.has(id), id).toBe(true);
    for (const id of ["c1-s40", "c1-s44", "c2-s11"]) expect(ids.has(id), id).toBe(false);
  });
});
