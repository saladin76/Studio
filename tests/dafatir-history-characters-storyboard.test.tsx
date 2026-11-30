/**
 * ستوري بورد «التاريخ بالشخصيات» لحلقات التاريخ العام في «دفاتر الزمن» (D256، قاعدة D228):
 * - ٣ نماذج إخراج × ٦ مشاهد من 024 «فارس واليونان» بكلام الراوي حرفًا (من السكريبت نفسه)؛ وقالب الإنتاج بنماذج المالك وحدها.
 * - الشخصيات بأسلوب «أ» في النماذج الثلاثة (قرار المالك)، معلنة بإعلان D249 وتمر بـcharacterPolicyIssues، ولا ذكر لمن
 *   لا يُصوَّر في كلام المشاهد.
 * - مشاهد حقيقية لا صفحات دفتر: لا Page ولا Spine ولا PageStack في اللوحة.
 * - الطريق الملكي نقطتان وحدهما (routeDocumented "none"): لا خط ولا علامة تتحرك.
 * - كل لوحة تُبنى (markup فقط، لا رندر صورة على الماك) بسطر ترجمتها وأسماء أماكنها.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));

const { HC_BOARDS, HC_EPISODE, HC_FIGURE_STYLE, hcCostumeCivs, HC_FOLDER, HC_PLACES, HC_SCENES, ROYAL_ROAD, hcFileName, hcSceneSpecs, hcVariantName, royalRoadDrawing } =
  await import("../src/remotion/dafatir/historyChars/boards");
const { FL_SCENES } = await import("../src/remotion/dafatir/characters/boards");
const { HistoryCharsBoard, HC_STILLS } = await import("../src/remotion/dafatir/historyChars/HistoryCharsBoard");
const { characterPolicyIssues, characterSpecIssues, episodeSacredMentions } = await import("../src/plan/characterPolicy");
const { assertTemplatesApproved, loadApprovals, PROPOSED } = await import("../src/plan/templateApproval");
const { registryTemplateKeys } = await import("../src/plan/templateRegistryKeys");
const { STORYBOARD_SETS, buildStillsJob, validateStillsJob } = await import("../src/render/worker/stillsProtocol");
const { HC_SHOTS, hcShotVariantName } = await import("../src/remotion/dafatir/historyChars/shots");

const root = path.resolve(__dirname, "..");
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const BOARD = "src/remotion/dafatir/historyChars/HistoryCharsBoard.tsx";

describe("«التاريخ بالشخصيات»: البيانات", () => {
  it("ستة مشاهد × ثلاثة نماذج بمعرّفات storyboard- فريدة، وأسماء الملفات العربية", () => {
    expect(HC_SCENES.map((s) => s.scene)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const scene of [1, 2, 3, 4, 5, 6]) expect(HC_BOARDS.filter((b) => b.scene === scene).map((b) => b.variant)).toEqual(["a", "b", "c"]);
    expect(new Set(HC_BOARDS.map((b) => b.composition)).size).toBe(HC_BOARDS.length);
    for (const b of HC_BOARDS) {
      expect(b.composition).toMatch(/^storyboard-dafatir-history-s[1-6]-[abc]$/);
      expect(b.motion.length).toBeGreaterThan(40);
      expect(b.why.length).toBeGreaterThan(30);
    }
    expect(hcFileName({ scene: 3, variant: "c" })).toBe("مشهد-3-نموذج-ج.png");
    expect(HC_FIGURE_STYLE).toBe("a");
  });

  it("كلام الراوي حرفًا من سكريبت 024 ومن مجموعة الشخصيات نفسها", () => {
    const script = readFileSync(path.join(root, "channels/dafatir-alzaman/episodes", HC_EPISODE, "script.md"), "utf8");
    for (const s of HC_SCENES) {
      const fl = FL_SCENES.find((x) => x.scene === s.scene)!;
      expect(s.narration).toBe(fl.narration);
      expect(s.narration).toContain(s.caption);
      for (const sentence of s.narration.split(/(?<=\.)\s+/)) expect(script, sentence).toContain(sentence);
      expect(s.roles).toHaveLength(s.figures.length);
      for (const p of s.places) expect(s.narration).toContain(HC_PLACES[p].ar);
    }
  });

  it("الشخصيات بلا ملامح بلباس محتشم، والمشاهد تمر ببوابة D249، ولا ذكر لمن لا يُصوَّر", () => {
    for (const s of HC_SCENES) hcSceneSpecs(s).forEach((c, i) => {
      expect(c.face).toBe("featureless");
      expect(characterSpecIssues(c, i, { palette: false, decision: "D249" })).toEqual([]);
    });
    const plan = {
      channel: "dafatir-alzaman", themeId: "paper", title: "فارس واليونان",
      chapters: [{ scenes: HC_SCENES.map((s) => ({ id: `s${s.scene}`, narration: s.narration, template: "dafatir-history-characters", props: { characters: JSON.stringify(hcSceneSpecs(s)) } })) }],
    };
    expect(characterPolicyIssues(plan as never)).toEqual([]);
    expect(episodeSacredMentions(HC_SCENES.map((s) => s.narration))).toEqual([]);
    for (const s of HC_SCENES) expect(s.narration).not.toMatch(/الله/);
    // المسافران ليسا الرحّالة الذي يمثّل المؤرخ في المشاهد الأخرى
    expect(HC_SCENES.find((s) => s.scene === 6)!.figures).not.toContain("traveler");
  });

  it("أزياء العصر: يونان في ١ و٢ و٤ (والمؤرخ يوناني عام)، وقائد فارسي عام في ٣، وفرس وعيلام في ٥–٦، واللوحة تستعمل الأزياء نفسها", () => {
    const src = code(BOARD);
    for (const s of HC_SCENES) {
      expect(s.costumes).toHaveLength(s.figures.length);
      const civs = hcCostumeCivs(s);
      // سالاميس (٣): قائد فارسي عام صامت بلا اسم ولا تاج (قرار المالك ٣٠ نوفمبر)
      if (s.scene === 3) expect(s.costumes).toEqual(["persian-commander"]);
      else if (s.scene <= 4) expect(new Set(civs)).toEqual(new Set(["greek"]));
      else for (const c of civs) expect(["persian", "elamite"]).toContain(c);
      const start = src.indexOf(`const Scene${s.scene}`);
      const end = src.indexOf(s.scene < 6 ? `const T${s.scene + 1}:` : "const SCENES", start);
      const used = new Set([...src.slice(start, end).matchAll(/id: "([a-z-]+)"/g)].map((m) => m[1]));
      expect(used, `مشهد ${s.scene}`).toEqual(new Set(s.costumes));
    }
    if (HC_SCENES.find((s) => s.scene === 1)!.historian !== undefined) expect(HC_SCENES[0]!.costumes[1]).toBe("greek-historian");
  });

  it("قائد سالاميس فارسي عام صامت: لا اسم ولا تاج ولا علامة ملك (لا صولجان ولا مظلة ولا عرش ولا أرجوان ولا ذهب)", async () => {
    const { COSTUMES } = await import("../src/remotion/dafatir/characters/costumes");
    const c = COSTUMES["persian-commander"];
    expect([c.civ, c.sex, c.head, c.legs]).toEqual(["persian", "man", "felt-cap", "trousers"]);
    expect(c.nameAr).toMatch(/بلا اسم ولا تاج/);
    expect(c.partsAr.join(" ")).not.toMatch(/تاج|كيداريس|صولجان|مظلة|عرش|أرجوان|ملك/);
    // ألوان سادة: لا حاشية ذهبية ولا أرجوان ملكي كالتي في أزياء الفرس الأخرى
    const colors = [c.tunic.color, c.tunic.trim, c.mantle.color, c.mantle.trim, c.trousers, c.headColor, c.belt].map((x) => x.toUpperCase());
    for (const x of colors) expect(["#C9A25A", "#D9C08C", "#E2C46A", "#8E3E4E", "#5A3A5A"]).not.toContain(x);
    const src = code(BOARD);
    const s3 = src.slice(src.indexOf("const Scene3"), src.indexOf("const T4:"));
    expect(s3).not.toMatch(/greek-commander|prop: "staff"/);
    for (const u of s3.matchAll(/id: "persian-commander"[^}]*/g)) expect(u[0]).not.toMatch(/prop:/);
  });

  it("الطريق الملكي نقطتان وحدهما: لا خط ولا علامة تتحرك، وطلب الخط مرفوض", () => {
    expect(ROYAL_ROAD.routeDocumented).toBe("none");
    expect(royalRoadDrawing()).toEqual({ path: false, label: null, mover: false });
    expect(code(BOARD)).toMatch(/royalRoadDrawing\(\)/);
  });
});

describe("«التاريخ بالشخصيات»: اللوحة", () => {
  it("مشاهد حقيقية لا صفحات دفتر، والشخصية من الهيكل نفسه بأسلوب «أ»، والرأس بلا ملامح", () => {
    const src = code(BOARD);
    expect(src).not.toMatch(/\b(Page|Spine|PageStack|BookShadow|LightPool)\b/);
    expect(src).toMatch(/<EraFigure uid=\{uid\} id=\{u\.id\}/);
    expect(src).not.toMatch(/\b(eye|eyes|mouth|nose|nasal|lips|brow|brows|pupil|smile|blink|talking|halo|nimbus|footprint|footstep)\b/i);
    expect(src).not.toMatch(/HistoricFigure|FeaturelessBoard/);
    expect(src).not.toMatch(/<Audio|arrow|marker/i);
  });

  it("١٨ لوحة تُبنى بلا خطأ، بسطر ترجمتها وأسماء أماكنها", () => {
    expect(HC_STILLS).toHaveLength(18);
    for (const s of HC_STILLS) {
      const html = renderToStaticMarkup(<HistoryCharsBoard {...s.props} />);
      const def = HC_SCENES.find((x) => x.scene === s.props.scene)!;
      expect(html, s.id).toContain(def.caption);
      const names = def.places.filter((p) => html.includes(HC_PLACES[p].ar));
      expect(names.length, s.id).toBeGreaterThan(0);
      expect(html, s.id).not.toMatch(/NaN|Infinity/);
      // لا اسم مكان لم يذكره الراوي في المشهد (مشهد ٢ بلا «أثينا»)
      for (const p of Object.keys(HC_PLACES) as (keyof typeof HC_PLACES)[]) if (!def.narration.includes(HC_PLACES[p].ar)) expect(html, `${s.id} ${p}`).not.toContain(`>${HC_PLACES[p].ar}<`);
    }
  });

  it("الجبال كتل بضوء وظل لا قمم مسننة، والسفن بدن بلا مجاديف ممدودة، والأنهار رفيعة باهتة", () => {
    const src = code(BOARD);
    expect(src).not.toMatch(/buildPeaks|faces:/);
    expect(src).toMatch(/buildMassifs/);
    expect(src).not.toMatch(/Array\.from\(\{ length: 1[0-9] \}, \(_, i\) => \{ const ox/);
    expect(src).toMatch(/strokeWidth=\{1\.6\} fill="none" strokeLinecap="round" opacity=\{0\.45\}/);
  });
});

describe("«التاريخ بالشخصيات»: قالب الإنتاج بنماذج المالك وحدها", () => {
  it("اللقطات نماذج المالك وحدها (١أ، ٢ب، ٣ب، ٤ج، ٥ب، ٦ب) مسجَّلة، والبوابة لا تمرر إلا ما ضغط المالك اعتماده", () => {
    const a = loadApprovals();
    const picks = ["مشهد-1-نموذج-أ", "مشهد-2-نموذج-ب", "مشهد-3-نموذج-ب", "مشهد-4-نموذج-ج", "مشهد-5-نموذج-ب", "مشهد-6-نموذج-ب"];
    expect(HC_SHOTS.map(hcShotVariantName)).toEqual(picks);
    const t = a.templates["dafatir-history-characters"];
    expect(t?.channel).toBe("dafatir-alzaman"); // owner-pin-ok: قناة الستوري بورد من الكود
    expect(t?.storyboard).toBe(HC_FOLDER);
    expect(t?.variants).toEqual(picks);
    const keys = registryTemplateKeys().filter((k) => k.startsWith("dafatir-history-characters"));
    expect(keys).toEqual(["dafatir-history-characters", ...HC_SHOTS.map((x) => `dafatir-history-characters/${x.id}`)].sort());
    for (const k of keys) {
      const e = a.templates[k]!;
      expect(e, k).toBeDefined();
      // الاعتماد بزر المالك وحده (approveTemplate): «معتمد من المالك» بسجل كامل، أو «مقترح» بلا سجل
      if (e.status === PROPOSED) expect(e.approval).toBeUndefined();
      else expect(e.approval?.by).toBe("المالك");
    }
    for (const scene of [1, 2, 3, 4, 5, 6]) {
      const e = a.templates[`storyboard:${HC_FOLDER}/مشهد-${scene}`];
      expect(e?.variants).toEqual(HC_BOARDS.filter((b) => b.scene === scene).map(hcVariantName));
      if (e?.approval) expect(e.approval.variant).toBe(picks[scene - 1]);
    }
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).toMatch(/id: "dafatir-history-characters", component: HistoryCharsShot/);
  });

  it("Root يسجّل كل لوحة صورةً ثابتة، ومهمة stills للمجموعة (١٨ صورة)", () => {
    expect(readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8")).toMatch(/HC_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{HistoryCharsBoard\}/);
    const set = STORYBOARD_SETS["dafatir-history-characters"]!;
    expect(set).toMatchObject({ channel: "dafatir-alzaman", episode: HC_EPISODE, folder: HC_FOLDER, width: 1920, height: 1080 });
    const job = buildStillsJob("dafatir-history-characters", "d".repeat(40));
    expect(job.stills).toHaveLength(18);
    expect(() => validateStillsJob(job)).not.toThrow();
    expect(job.stills[0]).toEqual({ composition: "storyboard-dafatir-history-s1-a", file: "dafatir-history-s1-a.png" });
    expect(set.boards.map((b) => b.arabicFile)).toContain("مشهد-6-نموذج-ج.png");
  });
});
