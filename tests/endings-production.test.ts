/**
 * D280: نهايات القنوات في الإنتاج — اختيار المالك من ستوري بورد D276، وقوالب الإنتاج خلف علامة لكل حلقة، والبوابة
 * (مفاتيح «مقترح» حتى يعتمدها المالك بعد الدقيقة التجريبية)، والقص (البطاقة آخر كل شورت)، وبيانات النشر، وعبارات الختام.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  CLOSING_SEC, END_CHANNELS, END_CHANNEL_IDS, END_FINAL_SENTENCES, END_PICKS, END_SLOTS, REMINDER, SHORT_CARD_PROD_SEC, ctaIssues, endKey,
  cardVariantFor, onScreen, reminderPlacement, reminderCandidates, findReminderSlot, reminderBox, type EndChannel,
} from "../src/remotion/endings/boards";
import { BAL_ARCH } from "../src/remotion/endings/kit";
import { endingsLayout, endingsTemplateKeys, assertNoDemoEndings, type PlanEndings } from "../src/plan/endings";
import { assertTemplatesApproved, loadApprovals, OWNER_APPROVED, PROPOSED, unapprovedScenes } from "../src/plan/templateApproval";
import { bodyFrames, episodeFrames } from "../src/remotion/scenes/Episode";
import { cutPlans } from "../src/plan/sceneCut";
import { cutRangesFor, cutRangesWithCard, verticalSceneSpans } from "../src/render/worker/verticalShorts";
import { emptyMedia } from "../src/plan/media";
import { withClosingCredit } from "../src/package/reviewer";
import { endScreenIssues, endScreenLines, relatedVideoFor } from "../src/package/endScreen";
import { findTraces } from "../src/package/traces";
import { aiPhrasesInPlan, aiPhrasesInText, blockingAiPhrases } from "../src/editorial/aiPhrases";
import { STORYBOARD_SETS, watermarkSetId } from "../src/render/worker/stillsProtocol";
import type { Plan } from "../src/plan/types";

const root = path.resolve(__dirname, "..");
const FPS = 30;
const ENDINGS: PlanEndings = { enabledAt: "2026-12-01T00:00:00.000Z", by: "المالك" };
const scene = (id: string, words = 24, template = "doc-plate") =>
  ({ id, template, narration: Array.from({ length: words }, (_, i) => `كلمة${i}`).join(" "), line: 1, props: {}, captions: true, sfx: [] }) as unknown as Plan["chapters"][number]["scenes"][number];
const planOf = (channel: EndChannel, n = 30, endings?: PlanEndings): Plan => ({
  version: 1, episode: "900", title: "تجربة", domain: "life" as never, themeId: "warm", channel, updatedAt: "", intro: false,
  ...(endings ? { endings } : {}),
  chapters: [{ number: 1, title: "", scenes: Array.from({ length: n }, (_, i) => scene(`c1-s${i + 1}`)) }],
}) as Plan;

describe("D280: اختيار المالك مسجَّل، وقوالب الإنتاج «مقترح» حتى الدقيقة التجريبية", () => {
  const a = loadApprovals();
  const AR = { a: "أ", b: "ب", c: "ج" } as const;
  it("النماذج المختارة في الكود هي المسجَّلة على مفاتيح الستوري بورد", () => {
    const parts = { 1: "card", 2: "closing", 3: "reminder", 4: "mark" } as const;
    for (const ch of END_CHANNEL_IDS) for (const e of [1, 2, 3, 4] as const) {
      const t = a.templates[`storyboard:${END_CHANNELS[ch].folder}/مشهد-${e}`]!;
      expect(t.status).toBe(OWNER_APPROVED);
      expect(t.approval?.variant).toBe(`مشهد-${e}-نموذج-${AR[END_PICKS[ch][parts[e]]]}`);
    }
    expect(a.templates["storyboard:نهايات-بالإسلام/مشهد-1"]!.approval?.also?.variant).toBe("مشهد-1-نموذج-ج");
    expect(cardVariantFor("balislam", "night")).toBe("c");
    expect(cardVariantFor("balislam", "warm")).toBe("a");
    expect(cardVariantFor("dafatir-alzaman", "night")).toBe("b");
  });
  it("مفاتيح الإنتاج «مقترح» بمؤشر الستوري بورد، والبوابة ترفض خطة مفعَّلة قبل اعتمادها", () => {
    for (const ch of END_CHANNEL_IDS) for (const part of ["short-card", "closing", "reminder", "mark"] as const) {
      const t = a.templates[endKey(ch, part)]!;
      expect(t.status).toBe(PROPOSED);
      expect(t.storyboard).toBe(END_CHANNELS[ch].folder);
      expect(t.channel).toBe(ch);
    }
    const p = { ...planOf("balislam", 1, ENDINGS), chapters: [] };
    expect(endingsTemplateKeys(p)).toEqual(["endings-balislam/short-card", "endings-balislam/closing", "endings-balislam/reminder"]);
    expect(() => assertTemplatesApproved(p, a)).toThrow(/endings-balislam\/closing \(مقترح\)/);
    // بلا نهايات: لا مفتاح جديد (الحلقات القائمة كما هي)
    expect(unapprovedScenes({ ...p, endings: undefined }, a)).toEqual([]);
    // الدقيقة التجريبية معفاة (مهمتها trial وحدها)، ولا تكون في plan.json
    const demo = { ...p, endings: { ...ENDINGS, demo: { reminderAtSec: 8, cards: ["a" as const], watermark: true } } };
    expect(unapprovedScenes(demo, a)).toEqual([]);
    expect(() => assertNoDemoEndings(demo)).toThrow(/التجربة/);
  });
});

describe("D280: التكوين", () => {
  it("بلا نهايات: المدة كما كانت حرفًا، والقسم والمقطع بلا نهايات", () => {
    const p = planOf("dafatir-alzaman");
    expect(episodeFrames({ plan: p, media: emptyMedia })).toBe(bodyFrames({ plan: p, media: emptyMedia }));
    expect(endingsLayout(p, "landscape", undefined, FPS, 100)).toBeNull();
    expect(endingsLayout(planOf("dafatir-alzaman", 3, ENDINGS), "landscape", 1, FPS, 100)).toBeNull();
  });
  it("العرضية: ختام ٢٠ ث بعد المشاهد، والتذكير مرة بعد الثلث الأول لا في الدقيقة الأولى؛ العمودية: البطاقة ٢٫٥ ث", () => {
    const p = planOf("zubdat-alkutub", 60, ENDINGS);
    const body = bodyFrames({ plan: p, media: emptyMedia });
    expect(episodeFrames({ plan: p, media: emptyMedia, orientation: "landscape" })).toBe(body + CLOSING_SEC * FPS);
    expect(episodeFrames({ plan: p, media: emptyMedia, orientation: "portrait" })).toBe(body + SHORT_CARD_PROD_SEC * FPS);
    // بلا موضع من مسبار الركن: لا تذكير أبدًا (لا يُرسم تذكير لم يُفحص ركنه)
    expect(endingsLayout(p, "landscape", undefined, FPS, body)!.reminderFrom).toBeNull();
    const at = reminderPlacement((body + CLOSING_SEC * FPS) / FPS, [])!;
    const L = endingsLayout(p, "landscape", undefined, FPS, body, { atSec: at, corner: "top-right" })!;
    const total = (body + L.closingFrames) / FPS;
    expect(L.reminderFrom! / FPS).toBeGreaterThanOrEqual(Math.max(60, total / 3));
    expect((L.reminderFrom! + L.reminderFrames) / FPS).toBeLessThanOrEqual(total - CLOSING_SEC);
    expect(L.reminderCorner).toBe("top-right");
    // موضع يدخل الختام يُرفض
    expect(endingsLayout(p, "landscape", undefined, FPS, body, { atSec: body / FPS - 1, corner: "top-left" })!.reminderFrom).toBeNull();
    const P = endingsLayout(p, "portrait", undefined, FPS, body)!;
    expect([P.cards, P.closingFrames, P.reminderFrom]).toEqual([["b"], 0, null]);
  });
  it("التذكير لا يقع في سكون مقصود (آية، ذكر الله…)، ولا مكان له في حلقة قصيرة", () => {
    expect(reminderPlacement(300, [])).toBe(100);
    expect(reminderPlacement(300, [{ from: 99, to: 110 }])).toBe(110.5);
    const at = reminderPlacement(300, [{ from: 99, to: 110 }, { from: 111, to: 115 }])!;
    expect(at).toBeGreaterThanOrEqual(115.5);
    expect(reminderPlacement(80, [])).toBeNull();
    expect(REMINDER.sound).toBe(false);
  });
  it("ملاحظة المالك: التذكير لا يغطي نصًّا — يتأخر إلى أول ركن خالٍ أو ينتقل إلى الركن الآخر، وإلا فلا تذكير", async () => {
    const calls: string[] = [];
    // الأيسر مشغول حتى ١٠ ث، والأيمن مشغول دائمًا ← أول موضع ١٠ في الأيسر
    const busy = async (t: number, c: string) => { calls.push(`${t}:${c}`); return c === "top-right" || t < 10; };
    expect(await findReminderSlot([5, 7.5, 10, 12], busy)).toEqual({ atSec: 10, corner: "top-left" });
    // الأيسر مشغول وسط النافذة وحده ← الأيمن الخالي في اللحظة نفسها
    expect(await findReminderSlot([5], async (t, c) => c === "top-left" && t > 6)).toEqual({ atSec: 5, corner: "top-right" });
    expect(await findReminderSlot([5, 6], async () => true)).toBeNull();
    // الركن الأيمن مرآة الأيسر، داخل الإطار
    for (const ch of END_CHANNEL_IDS) {
      const l = reminderBox(ch, "top-left"), r = reminderBox(ch, "top-right");
      expect(r.x + r.w).toBe(1920 - l.x);
      expect(r.y).toBe(l.y);
    }
    expect(reminderCandidates(300, [{ from: 99, to: 110 }])[0]).toBe(110.5);
  });
  it("ملاحظة المالك: باب «بالإسلام» أوسع من مستطيل الحلقة التالية ويحتويه بهامش، ودائرة الاشتراك خارجه", () => {
    const { video: v, subscribe: c } = END_SLOTS[END_PICKS.balislam.closing];
    const R = BAL_ARCH.w / 2, cx = BAL_ARCH.x + R, cy = BAL_ARCH.y + R;
    for (const [x, y] of [[v.x, v.y], [v.x + v.w, v.y]] as const) expect(Math.hypot(x - cx, y - cy)).toBeLessThanOrEqual(R - 20);
    expect(v.x - BAL_ARCH.x).toBeGreaterThanOrEqual(20);
    expect(BAL_ARCH.x + BAL_ARCH.w - (v.x + v.w)).toBeGreaterThanOrEqual(20);
    expect(BAL_ARCH.y + BAL_ARCH.h).toBeGreaterThan(v.y + v.h);
    expect(c.cx - c.d / 2).toBeGreaterThan(BAL_ARCH.x + BAL_ARCH.w + 10);
  });
  it("ملاحظة المالك (D277): لا «ruled» في هوية «زبدة الكتب» ولا سلاسلها ولا زخارفها المعتمدة", () => {
    for (const f of ["identity.json", "identity.default.json"]) {
      const id = JSON.parse(readFileSync(path.join(root, "channels/zubdat-alkutub", f), "utf8"));
      expect(JSON.stringify(id)).not.toContain("ruled");
    }
    expect(readFileSync(path.join(root, "brand/identity/approved.ts"), "utf8")).not.toMatch(/motifs: \["ruled"\]/);
    expect(readFileSync(path.join(root, "brand/themes/types.ts"), "utf8")).not.toContain('"ruled"');
    // ١ ديسمبر (طلب المالك): ولا في سلاسل حلقاتها ولا خططها (series.json وplan*.json) — كانت باقية «ruled» من قبل D277
    const eps = path.join(root, "channels/zubdat-alkutub/episodes");
    for (const ep of readdirSync(eps, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
      for (const f of readdirSync(path.join(eps, ep)).filter((x) => /^(series|plan.*)\.json$/.test(x))) {
        expect(readFileSync(path.join(eps, ep, f), "utf8"), `${ep}/${f}`).not.toMatch(/"motif":\s*"ruled"/);
      }
    }
  });
  it("قطعة المشهد بلا نهايات (تُراجع في Master والنسخة العمودية)", () => {
    expect(cutPlans(planOf("balislam", 3, ENDINGS), ["c1-s2"]).plan.endings).toBeUndefined();
  });
  it("القص: البطاقة آخر النسخة العمودية مقطع أخير لكل شورت؛ وبلا نهايات المقاطع كما كانت", () => {
    const p = planOf("balislam", 6, ENDINGS);
    const spans = verticalSceneSpans(p, emptyMedia);
    const seg = { sceneIds: ["c1-s2", "c1-s3", "c1-s5"] };
    const plain = cutRangesFor(spans, seg);
    expect(cutRangesWithCard({ ...p, endings: undefined }, spans, seg)).toEqual(plain);
    const end = spans.at(-1)!.end;
    expect(end).toBe(bodyFrames({ plan: p, media: emptyMedia }));
    expect(cutRangesWithCard(p, spans, seg)).toEqual([...plain, { from: end, to: end + SHORT_CARD_PROD_SEC * FPS }]);
  });
  it("«راجعها علميًا» في الختام لا في مشهد حين تُفعَّل النهايات", () => {
    const p = planOf("balislam", 2, { ...ENDINGS });
    expect(withClosingCredit(p as never, "راجعها علميًا: فلان")).toEqual({ changed: true, sceneId: null });
    expect(p.endings?.reviewerCredit).toBe("راجعها علميًا: فلان");
    expect(p.chapters[0]!.scenes.every((s) => !s.props.reviewerCredit)).toBe(true);
  });
});

describe("D280: بيانات النشر", () => {
  it("«فيديو ذو صلة» لكل شورت: رابطه أو رابط الحلقة", () => {
    const ep = "https://www.youtube.com/watch?v=abcdefghijk";
    expect(relatedVideoFor({}, { episodeUrl: ep })).toBe(ep);
    expect(relatedVideoFor({ relatedVideo: "https://youtu.be/zzzzzzzzzzz" }, { episodeUrl: ep })).toBe("https://youtu.be/zzzzzzzzzzz");
    expect(relatedVideoFor({}, {})).toBeNull();
  });
  it("إعداد شاشة النهاية: البداية من الختام والمواضع المقيسة؛ وبلا نهايات السطر القديم", () => {
    const lines = endScreenLines(planOf("dafatir-alzaman", 3, ENDINGS), 500);
    expect(lines[0]).toContain("8:00");
    const { video } = END_SLOTS[END_PICKS["dafatir-alzaman"].closing];
    expect(lines[1]).toContain(`${video.w}×${video.h}`);
    expect(endScreenLines(planOf("dafatir-alzaman", 3), 500)).toHaveLength(1);
    expect(endScreenIssues({ element: "video" })).toHaveLength(1);
    expect(endScreenIssues({ element: "best-for-viewer" })).toEqual([]);
  });
});

describe("D280: الجمل والعبارات", () => {
  it("الجمل الست المختارة بلا أثر ولا طلب إلحاح ولا عبارة مانعة، وتُكتب على الشاشة كما تُقال", () => {
    for (const ch of END_CHANNEL_IDS) for (const s of [END_FINAL_SENTENCES[ch].short, END_FINAL_SENTENCES[ch].closing]) {
      expect(findTraces(s)).toEqual([]);
      expect(ctaIssues(s)).toEqual([]);
      expect(blockingAiPhrases(aiPhrasesInText(s, "x", { channel: ch }))).toEqual([]);
      expect(onScreen(s)).toBe(s.replace(/\.$/, ""));
    }
  });
  it("«لا تنتهي هنا» وأخواتها عبارة مانعة (الجملة الأولى القديمة لختام دفاتر الزمن)", () => {
    const ids = (t: string) => blockingAiPhrases(aiPhrasesInText(t, "x")).map((h) => h.id);
    for (const t of ["والقصة لا تنتهي هنا؛ صفحتها التالية تنتظرك.", "لكن الحكاية لم تنته بعد.", "ولا تنتهي القصة هنا.", "والرحلة لن تنتهي هنا."])
      expect(ids(t), t).toContain("not-the-end");
    for (const t of ["انتهت الحرب هنا.", "لا تنته عن الخير.", "ولم تنته الدولة إلا بعد قرن."]) expect(ids(t), t).toEqual([]);
  });
  it("الإعلانان (خطة بلا سكريبت): نص الراوي في plan.json يُفحص", () => {
    for (const ch of ["dafatir-alzaman", "zubdat-alkutub"]) {
      const plan = JSON.parse(readFileSync(path.join(root, "channels", ch, "episodes", "000-trailer", "plan.json"), "utf8"));
      const hits = blockingAiPhrases(aiPhrasesInPlan(plan, { channel: ch }));
      expect(hits.map((h) => h.id), ch).toEqual(["cta-nag"]);
      expect(hits[0]!.where).toMatch(/^plan\.json: المشهد c\d+-s\d+$/);
    }
    // البديلان المقترحان لكل إعلان في ملف المحرر (لم يُغيَّر نص الإعلان)
    for (const t of ["والدفتر الأول يُفتح يوم الاثنين.", "يوم الاثنين نفتح الدفتر الأول، من أول صفحة.", "زبدة الكتب، كتاب جديد كل أربعاء.",
      "زبدة الكتب، حلقة جديدة كل أربعاء، وأول كتاب ينتظرك هنا."]) expect(blockingAiPhrases(aiPhrasesInText(t, "x")), t).toEqual([]);
  });
});

describe("D280: العلامة المائية صورة إنتاج على الويندوز", () => {
  it("مجموعة stills لكل قناة 150×150 بلا بيان، بالنموذج المختار، والتكوين مسجَّل في Root", () => {
    const rootTsx = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    for (const ch of END_CHANNEL_IDS) {
      const set = STORYBOARD_SETS[watermarkSetId(ch)]!;
      expect([set.width, set.height, set.noManifest, set.folder, set.channel]).toEqual([150, 150, true, "علامة-مائية", ch]);
      expect(set.boards).toHaveLength(1);
      expect(set.boards[0]!.arabicFile).toBe(`${ch}.png`);
      expect(set.boards[0]!.composition).toBe(`storyboard-endings-watermark-${END_CHANNELS[ch].slug}`);
    }
    expect(rootTsx).toContain("storyboard-endings-watermark-");
  });
});
