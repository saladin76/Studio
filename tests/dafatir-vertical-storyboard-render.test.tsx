import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * D243 + D228: كل لوحة من لوحات النسخة العمودية تُبنى بلا خطأ (markup فقط، لا رندر صورة على الماك)، وفيها سطر ترجمتها،
 * وبطاقة الآية في مشهدها وحده، وكلمات الخط الزمني كاملة.
 */
vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));

const { VerticalNotebookBoard, VB_STILLS, captionAt } = await import("../src/remotion/dafatir/vertical/VerticalNotebookBoard");
const { VB_SCENES } = await import("../src/remotion/dafatir/vertical/boards");

describe("لوحات النسخة العمودية تُبنى", () => {
  it("١٨ لوحة بلا خطأ، بسطر ترجمتها، والبطاقة في مشهد الآية وحده", () => {
    expect(VB_STILLS.length).toBe(18); // owner-pin-ok: عقد الستوري بورد في الكود
    for (const s of VB_STILLS) {
      const html = renderToStaticMarkup(<VerticalNotebookBoard {...s.props} />);
      const def = VB_SCENES.find((x) => x.scene === s.props.scene)!;
      expect(html, s.id).toContain(captionAt(def.narration, def.at));
      expect(html.includes("data-portrait-quote"), s.id).toBe(Boolean(def.verse));
      expect(html).toContain('data-caption-box="portrait"');
      if (def.sceneId === "c1-s34a") for (const w of ["القربان", "التهديد", "القتل", "الندم", "يذكر القرآن"]) expect(html, `${s.id} ${w}`).toContain(w);
    }
  });
});
