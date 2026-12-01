/**
 * D243 + D228: ستوري بورد «النسخة العمودية» لدفاتر الزمن (ثلاثة اتجاهات × ستة مشاهد من 002).
 * - نص كل مشهد هو نصه في الخطة حرفًا، وبطاقة الآية نصها في الخطة حرفًا.
 * - كل عنصر مرسوم داخل منطقة الرسم الآمنة (داخل المنطقة الآمنة للشورتس وفوق شريط الترجمة)، ولا عنصران يتداخلان،
 *   وبطاقة الآية (PortraitQuoteCard) داخل حدودها وتنتهي قبل الرسم الباقي تحتها، وسطر الترجمة لا يزيد على سطرين.
 * - لا تصل إلى الإنتاج: «horizon-shot@portrait/…» مقترحة فيرفضها assertTemplatesApproved.
 * - مجموعة stills «dafatir-vertical» بحجم 1080×1920 من القائمة المسموحة وحدها.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MAIDA_32, VB_BOARDS, VB_DIRS, VB_FOLDER, VB_LAYOUT, VB_SCENES, portraitLayoutKey, vbVariantName } from "../src/remotion/dafatir/vertical/boards";
import { CAPTION_TOP, DRAW_ZONE, EL_SIZE, LINKED, PAGE_A, QUOTE_STRIP_TOP, STACK, VB_CAPTION, VB_LAYOUTS, drawnRect, vbLayout } from "../src/remotion/dafatir/vertical/layout";
import { captionAt } from "../src/remotion/dafatir/vertical/VerticalNotebookBoard";
import { QUOTE_BOUNDS, portraitQuoteLayout, quoteRefLine } from "../src/remotion/dafatir/horizon/portraitQuote";
import { captionBox, insideSafe, safeRect } from "../src/remotion/safeArea";
import { assertTemplatesApproved, loadApprovals, OWNER_APPROVED, PROPOSED, sceneTemplateKeys } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { STORYBOARD_SETS, buildStillsJob, validateStillsJob } from "../src/render/worker/stillsProtocol";

const root = path.resolve(__dirname, "..");
type Scene = { id: string; narration?: string; template: string; props?: Record<string, unknown> };
const scenes002: Scene[] = JSON.parse(readFileSync(path.join(root, "channels/dafatir-alzaman/episodes/002-ibna-adam/plan.json"), "utf8")).chapters.flatMap((c: { scenes: Scene[] }) => c.scenes);
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const overlap = (a: { left: number; top: number; right: number; bottom: number }, b: typeof a) => a.left < b.right - 1e-6 && b.left < a.right - 1e-6 && a.top < b.bottom - 1e-6 && b.top < a.bottom - 1e-6;

describe("D243: ستوري بورد النسخة العمودية لدفاتر الزمن", () => {
  it("ستة مشاهد × ثلاثة اتجاهات (أ وب وج)، بمعرّفات storyboard- فريدة", () => {
    expect(VB_SCENES.map((s) => s.scene)).toEqual([1, 2, 3, 4, 5, 6]); // owner-pin-ok: ترقيم لوحات الستوري بورد في الكود (boards.ts)
    expect(VB_BOARDS.length).toBe(18); // owner-pin-ok: عقد الستوري بورد في الكود (boards.ts وstillsProtocol)
    for (const s of VB_SCENES) expect(VB_BOARDS.filter((b) => b.scene === s.scene).map((b) => b.dir)).toEqual(VB_DIRS);
    expect(new Set(VB_BOARDS.map((b) => b.composition)).size).toBe(18); // owner-pin-ok: عقد الستوري بورد في الكود
    for (const b of VB_BOARDS) {
      expect(b.composition).toMatch(/^storyboard-dafatir-vertical-s\d-[abc]$/);
      expect(b.motion.length).toBeGreaterThan(40);
    }
  });

  it("نص كل مشهد هو نصه في خطة 002 حرفًا، والآية نصها في الخطة، وكلمة اللقطة في النص", () => {
    for (const s of VB_SCENES) {
      const p = scenes002.find((x) => x.id === s.sceneId);
      expect(p, s.sceneId).toBeDefined();
      expect(s.narration).toBe(p!.narration);
      expect(() => captionAt(s.narration, s.at)).not.toThrow();
      if (s.verse) {
        expect(p!.props?.verseText).toBe(s.verse.text);
        expect(p!.props?.verseKey).toBe(s.verse.key);
      }
    }
    expect(VB_SCENES.find((s) => s.sceneId === "c1-s51")?.verse?.text).toBe(MAIDA_32);
    // المشاهد المطلوبة: العادي، والبطاقة، وأطول ترجمة (خط زمني)، والغراب، والأرض كالخريطة، وخيط الزمن
    expect(VB_SCENES.map((s) => s.sceneId)).toEqual(expect.arrayContaining(["c1-s5", "c1-s51", "c1-s34a", "c1-s38", "c2-s1", "c1-s2"]));
  });

  it("منطقة الرسم داخل المنطقة الآمنة وفوق شريط الترجمة بسطرين", () => {
    expect(insideSafe(DRAW_ZONE)).toBe(true);
    expect(CAPTION_TOP).toBe(captionBox(VB_CAPTION.lines, VB_CAPTION.size).top);
    expect(DRAW_ZONE.bottom).toBeLessThan(CAPTION_TOP);
    expect(insideSafe(captionBox(VB_CAPTION.lines, VB_CAPTION.size))).toBe(true);
  });

  it("كل عنصر مرسوم داخل منطقة الرسم، ولا عنصران متداخلان (إلا قطع الخط الواحد عبر الكعب)", () => {
    for (const s of VB_SCENES) for (const d of VB_DIRS) {
      const l = vbLayout(s.scene, d);
      const rects = l.items.map((p) => ({ el: p.el, r: drawnRect(p) }));
      for (const { el, r } of rects) {
        expect(r.left, `${s.scene}${d} ${el}`).toBeGreaterThanOrEqual(DRAW_ZONE.left - 1e-6);
        expect(r.right, `${s.scene}${d} ${el}`).toBeLessThanOrEqual(DRAW_ZONE.right + 1e-6);
        expect(r.top, `${s.scene}${d} ${el}`).toBeGreaterThanOrEqual(DRAW_ZONE.top - 1e-6);
        expect(r.bottom, `${s.scene}${d} ${el}`).toBeLessThanOrEqual(DRAW_ZONE.bottom + 1e-6);
        expect(r.k, `${s.scene}${d} ${el}`).toBeGreaterThan(0.45);
      }
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const linked = LINKED.some((g) => g.includes(rects[i]!.el) && g.includes(rects[j]!.el));
        if (!linked) expect(overlap(rects[i]!.r, rects[j]!.r), `${s.scene}${d}: ${rects[i]!.el} × ${rects[j]!.el}`).toBe(false);
      }
    }
    expect(Object.keys(VB_LAYOUTS).sort()).toEqual(VB_SCENES.flatMap((s) => VB_DIRS.map((d) => `${s.scene}${d}`)).sort());
    for (const k of Object.keys(EL_SIZE)) expect(Object.values(VB_LAYOUTS).some((l) => l.items.some((p) => p.el === k)), k).toBe(true);
  });

  it("الخلفيات: الصفحة في «أ» والصفحتان في «ب» تحت منطقة الرسم والترجمة كلها (الترجمة على الورق لا على الحافة)", () => {
    for (const r of [DRAW_ZONE, captionBox(VB_CAPTION.lines, VB_CAPTION.size)]) {
      expect(PAGE_A.left).toBeLessThan(r.left);
      expect(PAGE_A.right).toBeGreaterThan(r.right);
      expect(PAGE_A.top).toBeLessThan(r.top);
      expect(PAGE_A.bottom).toBeGreaterThan(r.bottom);
      expect(STACK.left).toBeLessThan(r.left);
      expect(STACK.right).toBeGreaterThan(r.right);
    }
    expect(STACK.bottom).toBeGreaterThan(safeRect().bottom);
    // «ب»: عناصر الصفحة العليا فوق الكعب، والسفلى تحته (إلا جسر الخط الزمني)
    for (const s of VB_SCENES) for (const p of vbLayout(s.scene, "b").items) {
      if (p.el === "timeline-bridge" || s.verse) continue;
      const r = drawnRect(p);
      expect(r.bottom <= STACK.spineTop + 1e-6 || r.top >= STACK.spineBottom - 1e-6, `${s.scene}b ${p.el}`).toBe(true);
    }
  });

  it("بطاقة المائدة ٣٢ كاملة داخل حدود PortraitQuoteCard، وتنتهي قبل الرسم الباقي تحتها", () => {
    const s = VB_SCENES.find((x) => x.verse)!;
    const ref = quoteRefLine({ kind: "verse", text: s.verse!.text, refKey: s.verse!.key });
    const pages = portraitQuoteLayout(s.verse!.text, ref);
    expect(pages.length).toBe(1); // owner-pin-ok: نص الآية من boards.ts (نسخة الستوري بورد)، صفحة واحدة كاملة
    const card = pages[0]!.rect;
    expect(insideSafe(card)).toBe(true);
    expect(card.top).toBeGreaterThanOrEqual(QUOTE_BOUNDS.top);
    expect(card.bottom).toBeLessThanOrEqual(QUOTE_STRIP_TOP - 8);
    for (const d of VB_DIRS) for (const p of vbLayout(s.scene, d).items) expect(drawnRect(p).top).toBeGreaterThanOrEqual(card.bottom);
  });

  it("سطر الترجمة لحظة كل لوحة من أسطر CaptionBar العمودية (ستة كلمات على الأكثر) ولا يزيد على سطرين", () => {
    const width = 780 - 52; // عرض المنطقة الآمنة ناقص الحشوة
    for (const s of VB_SCENES) {
      const line = captionAt(s.narration, s.at);
      expect(line.split(/\s+/).length).toBeLessThanOrEqual(6);
      // تقدير سخي لعرض الحرف (0.55 من الخط)
      expect(Math.ceil((line.length * 0.55 * VB_CAPTION.size) / width), `${s.sceneId}: ${line}`).toBeLessThanOrEqual(VB_CAPTION.lines);
    }
    // أطول سطر: سطر الكلمة نفسها يبدأ من أول المشهد (ستة كلمات تنتهي بالفاصلة)
    const longest = captionAt(VB_SCENES[1]!.narration, VB_SCENES[1]!.at);
    expect(VB_SCENES[1]!.narration.startsWith(longest)).toBe(true);
  });

  it("عناصر لقطات 002 نفسها (bidayat/kit وبطاقة الإنتاج)، بلا شخصية ولا صوت ولا عنصر من خارج القناة", () => {
    const src = code("src/remotion/dafatir/vertical/VerticalNotebookBoard.tsx");
    expect(src).toMatch(/from "\.\.\/bidayat\/kit"/);
    expect(src).toMatch(/<PortraitQuoteCard progress=\{0\}/);
    expect(src).not.toMatch(/<Audio|illus\/characters|<Character|\b(figure|silhouette|person|people|human|halo|footprint)\b/i);
  });

  it("مسجَّلة «مقترح» في approvals.json، ولا اعتماد قبل اختيار المالك", () => {
    const a = loadApprovals();
    for (const d of VB_DIRS) {
      const t = a.templates[portraitLayoutKey(VB_LAYOUT[d])];
      expect(t?.status).toBe(PROPOSED);
      expect(t?.storyboard).toBe(VB_FOLDER);
      expect(t?.approval).toBeUndefined();
    }
    for (const s of VB_SCENES) {
      // عقد لا تثبيت (KI-068): المالك يختار من «بانتظارك» (اعتمد ٢ و٣ و٤ صباح ١ ديسمبر)، فالمشهد إما «مقترح» بلا اعتماد،
      // وإما «معتمد من المالك» بسجل كامل لنموذج من نماذج هذا المشهد نفسه
      const t = a.templates[`storyboard:${VB_FOLDER}/مشهد-${s.scene}`];
      const variants = VB_BOARDS.filter((b) => b.scene === s.scene).map(vbVariantName);
      expect(t?.channel).toBe("dafatir-alzaman"); // owner-pin-ok: قناة الستوري بورد من الكود
      expect(t?.variants).toEqual(variants);
      if (t?.status === OWNER_APPROVED) {
        expect(t.approval?.by).toBeTruthy();
        expect(Number.isNaN(Date.parse(String(t.approval?.at)))).toBe(false);
        expect(variants).toContain(t.approval?.variant);
      } else {
        expect(t?.status).toBe(PROPOSED);
        expect(t?.approval).toBeUndefined();
      }
    }
  });

  it("لا تصل إلى الإنتاج: بوابة D228 ترفض أي مشهد يطلب تخطيطًا عموديًا جديدًا، والخطط القائمة كما هي", () => {
    expect(sceneTemplateKeys({ template: "horizon-shot", props: { shot: "bd02-crow", portraitLayout: "page" } }))
      .toEqual(["horizon-shot", "horizon-shot/bd02-crow", "horizon-shot@portrait/page"]); // owner-pin-ok: مشهد مصطنع
    expect(sceneTemplateKeys({ template: "horizon-shot", props: { shot: "bd02-crow" } })).toEqual(["horizon-shot", "horizon-shot/bd02-crow"]); // owner-pin-ok: مشهد مصطنع
    const plan = (portraitLayout: string) => ({ chapters: [{ scenes: [{ id: "c1-s38", template: "horizon-shot", props: { shot: "bd02-crow", portraitLayout } }] }] }) as never;
    for (const d of VB_DIRS) expect(() => assertTemplatesApproved(plan(VB_LAYOUT[d]))).toThrow(new RegExp(`horizon-shot@portrait/${VB_LAYOUT[d]} \\(مقترح\\)`));
    expect(() => assertTemplatesApproved(plan("rotated"))).toThrow(/غير مسجَّل/);
    expect(registryTemplateKeys().some((k) => /@portrait|dafatir-vertical/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/VerticalNotebookBoard|dafatir\/vertical/);
    expect(readFileSync(path.join(root, "channels/dafatir-alzaman/episodes/002-ibna-adam/plan.json"), "utf8")).not.toMatch(/portraitLayout/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة عمودية (Still)", () => {
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/VB_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{VerticalNotebookBoard\} \{\.\.\.sizes\.portrait\}/);
  });

  it("مجموعة stills «dafatir-vertical»: ١٨ صورة 1080×1920 بأسماء عربية في مجلدها", () => {
    const set = STORYBOARD_SETS["dafatir-vertical"]!;
    expect(set.channel).toBe("dafatir-alzaman"); // owner-pin-ok: عقد الستوري بورد في الكود
    expect(set.folder).toBe(VB_FOLDER);
    expect([set.width, set.height]).toEqual([1080, 1920]); // owner-pin-ok: حجم الإطار العمودي من الكود
    expect(set.boards.length).toBe(18); // owner-pin-ok: عقد الستوري بورد في الكود
    expect(set.boards.map((b) => b.arabicFile)).toContain("مشهد-1-نموذج-أ.png");
    expect(set.boards.map((b) => b.arabicFile)).toContain("مشهد-6-نموذج-ج.png");
    const job = buildStillsJob("dafatir-vertical", "c".repeat(40));
    expect(validateStillsJob(job).stills.length).toBe(18); // owner-pin-ok: عقد الستوري بورد في الكود
    expect([job.width, job.height]).toEqual([1080, 1920]); // owner-pin-ok: حجم الإطار العمودي من الكود
    expect(() => validateStillsJob({ ...job, width: 1920, height: 1080 })).toThrow(/أبعاد المجموعة/);
    expect(() => validateStillsJob({ ...job, stills: [{ composition: "storyboard-zubdat-desk-s1-a", file: "zubdat-desk-s1-a.png" }] })).toThrow(/ليس من المجموعة/);
  });
});
