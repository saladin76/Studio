/**
 * D255: ستوري بورد «الحبر العصري» (زبدة الكتب): تحديث قالب الحبر القديم المعتمد، لا تغييره.
 * - اللوحات: أول ستة مشاهد من 001 بنص الخطة حرفًا وبلقطات INK_SHOTS الأصلية نفسها، ٣ نماذج لكل مشهد، «مقترح».
 * - لا تصل إلى الإنتاج: «ink-modern» مقترح فيرفضه assertTemplatesApproved، ولا قالب ولا مدخل كتالوج بها.
 * - القاعدة السادسة آليًا قبل الصور: لحظة الصورة على كلمتها، ولا يد على كتابة، ولا يد ولا كتابة في نطاق الترجمة أو خارج الإطار.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { INK_MODERN_BOARDS, INK_MODERN_SCENES, inkBoardVariantName } from "../src/remotion/zubdat/inkModern/boards";
import {
  INK_CAPTION_TOP, collectTextBoxes, focusCam, handGeometry, inSacredWindow, inkLayout, toScreen, toSheet, type Box, type Cam,
} from "../src/remotion/zubdat/inkModern/layout";
import { INK_SHOTS } from "../src/remotion/zubdat/shots";
import { inkShotWordIssue } from "../src/remotion/zubdat/spoken";
import { Write } from "../src/remotion/zubdat/inkKit";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { STORYBOARD_SETS, buildStillsJob } from "../src/render/worker/stillsProtocol";
import React from "react";

const root = path.resolve(__dirname, "..");
const plan = JSON.parse(readFileSync(path.join(root, "channels/zubdat-alkutub/episodes/001-awwal-marra-osalli/plan.json"), "utf8"));
const planScenes: { id: string; narration: string }[] = plan.chapters.flatMap((c: { scenes: unknown[] }) => c.scenes);
const ORIGINAL_SHOTS = ["habit-heart", "habit-attention", "book-journey", "honest-reading", "rush-key", "busy-threshold"];
const W = 1920;

const screenBox = (c: Cam, b: Box, sheet = false): Box => {
  const f = (p: [number, number]) => (sheet ? toSheet(p) : p);
  const a = f(toScreen(c, b[0], b[1])), z = f(toScreen(c, b[2], b[3]));
  return [a[0], a[1], z[0], z[1]];
};
/** كل كتابة جارية (لم تكتمل) لحظة الصورة: لا قلمان (قلم الرسمة القديم ويد ب) معًا */
const writingNow = (node: React.ReactNode, out: string[] = []): string[] => {
  if (node == null || typeof node === "boolean") return out;
  if (Array.isArray(node)) { for (const n of node) writingNow(n, out); return out; }
  if (!React.isValidElement(node)) return out;
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (el.type === Write) { const p = Number(el.props.p ?? 0); if (p > 0 && p < 1) out.push(String(el.props.text)); return out; }
  if (typeof el.type === "function") { try { writingNow((el.type as (q: unknown) => React.ReactNode)(el.props), out); } catch { /* */ } return out; }
  writingNow(el.props.children as React.ReactNode, out);
  return out;
};

describe("D255: لوحات «الحبر العصري»", () => {
  it("أول ستة مشاهد، ثلاثة نماذج لكل مشهد، بمعرّفات storyboard- فريدة", () => {
    expect(INK_MODERN_SCENES.map((s) => s.sceneId)).toEqual(["c1-s1", "c1-s2", "c1-s3", "c1-s4", "c1-s5", "c1-s6"]); // owner-pin-ok: ترقيم لوحات الستوري بورد في الكود
    for (const s of [1, 2, 3, 4, 5, 6]) expect(INK_MODERN_BOARDS.filter((b) => b.scene === s).map((b) => b.variant)).toEqual(["a", "b", "c"]); // owner-pin-ok: نماذج اللوحات في الكود
    expect(new Set(INK_MODERN_BOARDS.map((b) => b.composition)).size).toBe(INK_MODERN_BOARDS.length);
    for (const b of INK_MODERN_BOARDS) expect(b.composition).toMatch(/^storyboard-zubdat-ink-s\d-[abc]$/);
    for (const b of INK_MODERN_BOARDS) expect(b.motion.length).toBeGreaterThan(40);
  });

  it("نص كل مشهد هو نص خطة 001 حرفًا، ولقطته هي لقطة الحبر الأصلية، وكل كلماتها ما زالت في النص", () => {
    INK_MODERN_SCENES.forEach((s, i) => {
      const ps = planScenes.find((p) => p.id === s.sceneId);
      expect(ps?.narration).toBe(s.narration);
      expect(s.shot).toBe(ORIGINAL_SHOTS[i]);
      const l = inkLayout(s);
      const issue = inkShotWordIssue(INK_SHOTS[s.shot], { narration: s.narration }, l.timings, l.dur, new Set());
      expect(issue).toEqual({ missing: [], unspoken: [] });
    });
  });

  it("لحظة كل صورة على كلمة الذروة نفسها، داخل المشهد وخارج نافذة ذكر الله، بلا كتابة جارية (قلم واحد)", () => {
    for (const s of INK_MODERN_SCENES) {
      const l = inkLayout(s);
      const t = s.key.from === "end" ? l.end(s.key.word, -1, s.key.nth) : l.at(s.key.word, -1, s.key.nth);
      expect(t).toBeGreaterThan(0);
      expect(l.frame).toBe(t + s.key.offset);
      expect(l.frame).toBeLessThan(l.dur);
      expect(inSacredWindow(l)).toBe(false);
      expect(writingNow(l.out.world)).toEqual([]);
    }
  });

  it("كل كتابة ظاهرة داخل الإطار وفوق نطاق الترجمة، في (أ) و(ج)", () => {
    for (const s of INK_MODERN_SCENES) {
      const l = inkLayout(s);
      for (const cam of [l.cam, focusCam(l, s)]) {
        for (const t of collectTextBoxes(l.out.world)) {
          const b = screenBox(cam, t.box);
          expect(b[0], `${s.sceneId} ${t.text}`).toBeGreaterThanOrEqual(0);
          expect(b[2], `${s.sceneId} ${t.text}`).toBeLessThanOrEqual(W);
          expect(b[1], `${s.sceneId} ${t.text}`).toBeGreaterThanOrEqual(0);
          expect(b[3], `${s.sceneId} ${t.text}`).toBeLessThanOrEqual(INK_CAPTION_TOP);
        }
      }
    }
  });

  it("(ج): ضربة الفسفوري تحت كلمة الفكرة نفسها، ظاهرة في الرسمة لحظتها", () => {
    for (const s of INK_MODERN_SCENES.filter((x) => x.sweep)) {
      const l = inkLayout(s);
      const hit = collectTextBoxes(l.out.world).find((t) => t.text === s.sweep!.text);
      expect(hit, s.sceneId).toBeTruthy();
      expect(Math.abs((hit!.box[0] + hit!.box[2]) / 2 - s.sweep!.x)).toBeLessThan(4);
    }
  });

  it("(ب): اليد لا تغطي أي كتابة (بهامش)، ولا تنزل في نطاق الترجمة", () => {
    for (const s of INK_MODERN_SCENES) {
      const l = inkLayout(s);
      const texts = collectTextBoxes(l.out.world).map((t) => ({ text: t.text, box: screenBox(l.cam, t.box, true) }));
      const g = handGeometry(toSheet(toScreen(l.cam, s.hand.x, s.hand.y)), s.hand);
      for (const [x, y] of g.pts) {
        if (x >= 0 && x <= W) expect(y, `${s.sceneId}: اليد في نطاق الترجمة`).toBeLessThanOrEqual(INK_CAPTION_TOP);
        for (const t of texts) {
          const inside = x > t.box[0] - 12 && x < t.box[2] + 12 && y > t.box[1] - 12 && y < t.box[3] + 12;
          expect(inside, `${s.sceneId}: اليد على «${t.text}»`).toBe(false);
        }
      }
    }
  });

  it("مسجَّلة «مقترح» في approvals.json بالنماذج نفسها، ولا اعتماد قبل اختيار المالك", () => {
    const a = loadApprovals();
    expect(a.templates["ink-modern"]?.status).toBe(PROPOSED);
    expect(a.templates["ink-modern"]?.approval).toBeUndefined();
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const t = a.templates[`storyboard:زبدة-الحبر-العصري/مشهد-${s}`];
      expect(t?.status).toBe(PROPOSED);
      expect(t?.storyboard).toBe("زبدة-الحبر-العصري"); // owner-pin-ok: اسم مجلد الستوري بورد من الكود
      expect(t?.variants).toEqual(INK_MODERN_BOARDS.filter((b) => b.scene === s).map(inkBoardVariantName));
      expect(t?.approval).toBeUndefined();
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض «ink-modern» ولقطاته، ولا قالب ولا مدخل كتالوج بها", () => {
    const p = (template: string, shot?: string) => ({ chapters: [{ scenes: [{ id: "s1", template, props: shot ? { shot } : {} }] }] }) as never;
    expect(() => assertTemplatesApproved(p("ink-modern"))).toThrow(/ink-modern \(مقترح\)/);
    expect(() => assertTemplatesApproved(p("storyboard-zubdat-ink-s1-a"))).toThrow(/غير مسجَّل/);
    expect(registryTemplateKeys().some((k) => /ink-modern|zubdat-ink|inkModern/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/InkModern|inkModern/);
    expect(readFileSync(path.join(root, "src/plan/templates.ts"), "utf8")).not.toMatch(/ink-modern|inkModern/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومجموعة stills «zubdat-ink» بها كلها ومجلدها", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/INK_MODERN_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{InkModernBoard\}/);
    const set = STORYBOARD_SETS["zubdat-ink"]!;
    expect(set.folder).toBe("زبدة-الحبر-العصري"); // owner-pin-ok: اسم المجلد من الكود
    expect(set.boards.map((b) => b.composition)).toEqual(INK_MODERN_BOARDS.map((b) => b.composition));
    expect(set.boards[0]!.arabicFile).toBe("مشهد-1-نموذج-أ.png"); // owner-pin-ok: اسم الملف من الكود
    const job = buildStillsJob("zubdat-ink", "b".repeat(40));
    expect(job.stills).toHaveLength(18); // owner-pin-ok: عدد اللوحات في الكود
    expect(job.id).toMatch(/^stills-zubdat-ink-bbbbbbbb-[a-f0-9]{8}$/);
  });
});
