/**
 * D288 (قرار المالك ١ ديسمبر، D228): ستوري بورد «الدفتر بيتفتح» لـ«دفاتر الزمن» قبل أي برمجة إنتاج:
 * ثلاث حركات (الفتح، قلب الصفحة، الإغلاق) × ثلاثة نماذج، صورة ثابتة لكل نموذج، مسجَّلة «مقترح»، ومجموعة stills تُرندر على الويندوز.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));

const { BO_BOARDS, BO_FOLDER, BO_EPISODE, BO_TEMPLATE, BO_SAMPLE, boFileName, boVariantName } = await import("../src/remotion/dafatir/bookOpen/boards");
const { BookMotionBoard, BO_STILLS } = await import("../src/remotion/dafatir/bookOpen/BookMotionBoard");
const { assertTemplatesApproved, loadApprovals, PROPOSED, OWNER_APPROVED } = await import("../src/plan/templateApproval");
const { STORYBOARD_SETS, buildStillsJob, validateStillsJob } = await import("../src/render/worker/stillsProtocol");

const root = path.resolve(__dirname, "..");
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("D288: ستوري بورد «الدفتر بيتفتح»", () => {
  it("ثلاث حركات وثلاثة نماذج لكل حركة، بأسماء «مشهد-N-نموذج-…»", () => {
    expect(BO_BOARDS).toHaveLength(9);
    for (const s of [1, 2, 3] as const) expect(BO_BOARDS.filter((b) => b.scene === s).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(boFileName({ scene: 2, variant: "b" })).toBe("مشهد-2-نموذج-ب.png");
    for (const b of BO_BOARDS) {
      expect(b.key).toBeGreaterThan(0);
      expect(b.key).toBeLessThan(1);
      expect(b.motion.length).toBeGreaterThan(40);
      expect(b.why.length).toBeGreaterThan(20);
    }
  });

  it("كل صورة تُبنى بلا NaN، وفيها الدفتر بهويته (الكعب الذهبي والشريط الأحمر)، والفتح بجملة الخطاف", () => {
    expect(BO_STILLS).toHaveLength(9);
    for (const s of BO_STILLS) {
      const html = renderToStaticMarkup(<BookMotionBoard {...s.props} />);
      expect(html, s.id).not.toMatch(/NaN|Infinity/);
      expect(html).toContain("#C8A15A");
      expect(html).toContain("#D7372B");
      if (s.props.scene === 1) expect(html).toContain(BO_SAMPLE.hook);
      if (s.props.scene === 2) expect(html).toContain(BO_SAMPLE.section);
    }
  });

  it("لا هيئة ولا يد ولا وجه في الرسم (الشريط يرتفع وحده)", () => {
    expect(code("src/remotion/dafatir/bookOpen/BookMotionBoard.tsx")).not.toMatch(/\b(hand|finger|face|eye|eyes|mouth|nose|figure|EraFigure)\b/i);
  });

  it("مسجَّلة «مقترح» (أو معتمدة بزر المالك بسجل كامل)، ومجموعة stills «عناصر» بتسع صور", () => {
    const a = loadApprovals();
    const t = a.templates[BO_TEMPLATE];
    const plan = { chapters: [{ scenes: [{ id: "s1", template: BO_TEMPLATE, props: {} }] }] } as never;
    if (t?.status === OWNER_APPROVED) {
      expect(t.approval?.by && t.approval.at && t.approval.variant).toBeTruthy();
    } else {
      expect(t?.status).toBe(PROPOSED);
      expect(t?.approval).toBeUndefined();
      expect(() => assertTemplatesApproved(plan)).toThrow(/dafatir-book-open \(مقترح\)/);
    }
    for (const s of [1, 2, 3]) {
      const m = a.templates[`storyboard:${BO_FOLDER}/مشهد-${s}`];
      expect([PROPOSED, OWNER_APPROVED]).toContain(m?.status);
      expect(m?.variants).toEqual(BO_BOARDS.filter((b) => b.scene === s).map(boVariantName));
      if (m?.status === PROPOSED) expect(m.approval).toBeUndefined();
    }
    expect(readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8")).toMatch(/BO_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{BookMotionBoard\}/);
    const set = STORYBOARD_SETS["dafatir-book-open"]!;
    expect(set).toMatchObject({ channel: "dafatir-alzaman", episode: BO_EPISODE, folder: BO_FOLDER, width: 1920, height: 1080, elements: true });
    const job = buildStillsJob("dafatir-book-open", "e".repeat(40));
    expect(job.stills).toHaveLength(9);
    expect(() => validateStillsJob(job)).not.toThrow();
  });
});
