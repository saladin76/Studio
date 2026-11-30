import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HZ_SCENES } from "../src/remotion/dafatir/horizon/episode001";
import { HZ_LEAD, HZ_META, hzEstimateSeconds, hzSentences } from "../src/remotion/dafatir/horizon/meta";
import { buildTimeline } from "../src/remotion/dafatir/horizon/timeline";
import { SceneCloseContext } from "../src/remotion/dafatir/horizon/book";
import { GUTTER } from "../src/remotion/dafatir/horizon/kit";
import { LAST_SEAL_READ, THREE_SEALS_COL, THREE_SEALS_ROW } from "../src/remotion/dafatir/bidayat/ep02";

/**
 * دفاتر الزمن 002 c1-s46 «ثلاثة أختام في صف» (رندر الويندوز، ٣٠ نوفمبر): الأعمدة الثلاثة على الصفحة اليمنى وحدها
 * بلا عبور للكعب، وختم «لا يصح» (على آخر كلمة) يُقرأ ثانية كاملة قبل أن يبدأ قلب الصفحة.
 */
const NARRATION = "وهنا يظهر الفرق بين خبر يثبت، وخبر يُروى، وخبر لا تصح نسبته.";
const SHOT = "bd02-three-seals";
const RIGHT_EDGE = 1770;

describe("c1-s46 ثلاثة أختام في صف", () => {
  it("الأعمدة الثلاثة بعرض متساوٍ على الصفحة اليمنى، بعيدة عن الكعب وحافة الصفحة", () => {
    const xs = THREE_SEALS_ROW.map(([x]) => x);
    expect(xs[0]! - xs[1]!).toBe(THREE_SEALS_COL);
    expect(xs[1]! - xs[2]!).toBe(THREE_SEALS_COL);
    for (const x of xs) {
      expect(x - THREE_SEALS_COL / 2).toBeGreaterThanOrEqual(GUTTER + 50);
      expect(x + THREE_SEALS_COL / 2).toBeLessThanOrEqual(RIGHT_EDGE - 40);
    }
    // الترتيب من اليمين: ثابت ثم رواية ثم لا يصح
    expect(THREE_SEALS_ROW.map(([, k]) => k)).toEqual(["ثابت", "رواية", "لا يصح"]);
  });

  it("لا قلب قبل أن يُقرأ ختم «لا يصح» ثانية كاملة، والقلب يقع قبل نهاية المشهد", () => {
    const tl = buildTimeline(hzSentences(NARRATION), HZ_LEAD);
    const dur = hzEstimateSeconds(NARRATION, SHOT);
    const Comp = HZ_SCENES[SHOT]!;
    const close = tl.words[tl.words.length - 1]!.e;
    const draw = (t: number) =>
      renderToStaticMarkup(
        <SceneCloseContext.Provider value={close}>
          <Comp t={t} tl={tl} dur={dur} exit={HZ_META[SHOT]!.exit} p={{ shot: SHOT }} />
        </SceneCloseContext.Provider>,
      );
    const last = tl.words[tl.words.length - 1]!;
    const landed = last.s - 0.05 + 0.5;
    // الختم الأخير ظاهر، ولا ورقة تنقلب (skewY في FwdLeaf وحده)
    const before = draw(landed + LAST_SEAL_READ - 0.02);
    expect(before).toContain("لا يصح");
    expect(before).not.toContain("skewY(");
    // القلب يحدث بعدها داخل المشهد، وينتهي قبل نهايته
    expect(draw(landed + LAST_SEAL_READ + 0.4)).toContain("skewY(");
    expect(draw(dur - 0.1)).not.toContain("skewY(");
  });
});
