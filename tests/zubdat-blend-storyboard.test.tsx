/**
 * D294 (قرار المالك ٢ ديسمبر، D228): ستوري بورد «التوليفة» لهوية «زبدة الكتب» قبل أي برمجة إنتاج:
 * أول ستة مشاهد من 001 × ثلاثة نماذج، بلا يد ولا سن قلم ولا شخص، وسطر «كيف يختلف عن دفاتر وبالإسلام» لكل نموذج،
 * مسجَّلة «مقترح»، ومجموعة stills تُرندر على الويندوز.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));

const { BL_BOARDS, BL_SCENES, BL_FOLDER, BL_EPISODE, BL_TEMPLATE, blFileName, blVariantName } = await import("../src/remotion/zubdat/blend/boards");
const { BlendBoard, BL_STILLS } = await import("../src/remotion/zubdat/blend/BlendBoard");
const { assertTemplatesApproved, loadApprovals, PROPOSED, OWNER_APPROVED } = await import("../src/plan/templateApproval");
const { STORYBOARD_SETS, buildStillsJob, validateStillsJob } = await import("../src/render/worker/stillsProtocol");

const root = path.resolve(__dirname, "..");
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("D294: ستوري بورد «التوليفة» لـ«زبدة الكتب»", () => {
  it("ستة مشاهد بنص 001 حرفًا، وثلاثة نماذج لكل مشهد بسطر الحركة وسطر الفرق عن «دفاتر» و«بالإسلام»", () => {
    const plan = JSON.parse(readFileSync(path.join(root, "channels/zubdat-alkutub/episodes", BL_EPISODE, "plan.json"), "utf8")) as { chapters: { scenes: { id: string; narration: string }[] }[] };
    const live = plan.chapters.flatMap((c) => c.scenes);
    for (const s of BL_SCENES) expect(s.narration, s.sceneId).toBe(live.find((x) => x.id === s.sceneId)!.narration);
    expect(BL_SCENES.map((s) => s.sceneId)).toEqual(["c1-s1", "c1-s2", "c1-s3", "c1-s4", "c1-s5", "c1-s6"]);
    expect(BL_BOARDS).toHaveLength(18);
    for (const n of [1, 2, 3, 4, 5, 6]) expect(BL_BOARDS.filter((b) => b.scene === n).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(blFileName({ scene: 2, variant: "b" })).toBe("مشهد-2-نموذج-ب.png");
    for (const b of BL_BOARDS) {
      expect(b.motion.length).toBeGreaterThan(60);
      expect(b.differs).toMatch(/دفاتر/);
      expect(b.differs).toMatch(/بالإسلام/);
      expect(b.motion).not.toMatch(/(^|\s)(يد|اليد|بيد|يدًا)(\s|$|[،.])|يمسك|سن القلم|يرسم شخص/);
    }
  });

  it("كل صورة تُبنى بلا NaN، بالأسود والأبيض والفسفوري، والترجمة جملتها المنطوقة", () => {
    expect(BL_STILLS).toHaveLength(18);
    for (const s of BL_STILLS) {
      const html = renderToStaticMarkup(<BlendBoard {...s.props} />);
      expect(html, s.id).not.toMatch(/NaN|Infinity/);
      expect(html).toContain("#E8F542");
      expect(html).toContain("#141414");
      expect(html).toContain(BL_SCENES[s.props.scene - 1]!.caption);
    }
  });

  it("لا يد ولا قلم يرسم ولا شخص في الرسم (قرار المالك: «من غير إيد خالص»)", () => {
    // «fontFamilies.hand» اسم خط الرقعة وحده (حبر مكتوب)، لا يد
    const src = code("src/remotion/zubdat/blend/BlendBoard.tsx").replace(/fontFamilies\.hand/g, "");
    expect(src).not.toMatch(/\b(hand|Hand|finger|face|figure|PenNib|WritingHand|HAND_BACK)\b/);
  });

  it("مسجَّلة «مقترح» (أو معتمدة بزر المالك بسجل كامل)، ومجموعة stills بثماني عشرة صورة", () => {
    const a = loadApprovals();
    const t = a.templates[BL_TEMPLATE];
    const plan = { chapters: [{ scenes: [{ id: "s1", template: BL_TEMPLATE, props: {} }] }] } as never;
    if (t?.status === OWNER_APPROVED) expect(t.approval?.by && t.approval.at && t.approval.variant).toBeTruthy();
    else {
      expect(t?.status).toBe(PROPOSED);
      expect(t?.approval).toBeUndefined();
      expect(() => assertTemplatesApproved(plan)).toThrow(/zubdat-blend \(مقترح\)/);
    }
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const m = a.templates[`storyboard:${BL_FOLDER}/مشهد-${n}`];
      expect([PROPOSED, OWNER_APPROVED]).toContain(m?.status);
      expect(m?.variants).toEqual(BL_BOARDS.filter((b) => b.scene === n).map(blVariantName));
      if (m?.status === PROPOSED) expect(m.approval).toBeUndefined();
    }
    expect(readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8")).toMatch(/BL_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{BlendBoard\}/);
    expect(STORYBOARD_SETS["zubdat-blend"]).toMatchObject({ channel: "zubdat-alkutub", episode: BL_EPISODE, folder: BL_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("zubdat-blend", "e".repeat(40));
    expect(job.stills).toHaveLength(18);
    expect(() => validateStillsJob(job)).not.toThrow();
  });
});
