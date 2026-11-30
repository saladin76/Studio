/**
 * D264 (بلاغ المالك ٣٠ نوفمبر): رقم واحد للحلقة في كل الشاشات.
 * - «دفاتر الزمن» 001 منشورة وكان الاستوديو يقول «باقي ٤٧ من ٤٧»: المنشورة تُعرض منشورة من سجل النشر وإذن النشر الموقّع.
 * - 002: «جاهز ٦١»، «معتمد ٦٠»، «باقي ٤» لا تتجمع، ومدة «٧:٥٨» فوق و«٨:٤٧» تحت.
 */
import { describe, expect, it } from "vitest";
import { lengthTag, publishedFact, sceneCounts, sceneCountsLine } from "../src/studio/episodeFacts";
import { episodeLength } from "../src/plan/episodeLength";
import { fourSteps, isPublished, nextLine } from "../app/src/tabs/HomeTab";
import { stepsDone } from "../app/src/shell/EpisodeSpine";
import type { Overview } from "../app/src/api";

const GRANT = { action: "grant-publish", at: "2026-11-26T11:39:50.539Z", resultSha256: "7c63".padEnd(64, "0") };

describe("منشورة من سجل النشر والسجل الموقّع، لا من مقاطع المشاهد", () => {
  it("تاريخ ورابط يوتيوب وإذن نشر موقّع: منشورة", () => {
    const f = publishedFact({ published: { date: "2026-11-26", url: "https://youtu.be/qz1UVljNP9Q" } }, [{ action: "approve-scene", at: "x" }, GRANT]);
    expect(f).toEqual({ date: "2026-11-26", url: "https://youtu.be/qz1UVljNP9Q", signed: { at: GRANT.at, fileSha256: GRANT.resultSha256 } });
  });
  it("حلقة نُشرت قبل السجل: الرابط وحده يكفي؛ وتاريخ بلا رابط ولا إذن ليس نشرًا", () => {
    expect(publishedFact({ published: { date: "2026-11-01", url: "https://www.youtube.com/watch?v=x" } })?.signed).toBeNull();
    expect(publishedFact({ published: { date: "2026-11-01" } })).toBeNull();
    expect(publishedFact({ published: { date: "2026-11-01" } }, [GRANT])?.url).toBeNull();
    expect(publishedFact({})).toBeNull();
    expect(publishedFact(null, [GRANT])).toBeNull();
  });

  const ep001 = (over: Partial<Overview["production"] & object> = {}) => ({
    id: "001", check: { ok: true, errors: 0 }, status: { published: { date: "2026-11-26", url: "https://youtu.be/qz1UVljNP9Q" } },
    production: { script: true, storyboard: true, approvedScenes: 0, totalScenes: 47, canAssemble: false, assemblyApproved: false, masterApproved: false, publishAllowed: false,
      published: { date: "2026-11-26", url: "https://youtu.be/qz1UVljNP9Q", signed: null }, ...over },
  }) as unknown as Overview;

  it("001 بعد التنظيف (٠ من ٤٧ في الحالة): «نُشرت…» والخطوات الأربع تامة، لا «باقي ٤٧ من ٤٧»", () => {
    const e = ep001();
    expect(isPublished(e)).toBe(true);
    expect(nextLine(e).text).toMatch(/^نُشرت/);
    expect(nextLine(e).text).not.toMatch(/باقي/);
    expect(fourSteps(e).every((s) => s.done)).toBe(true);
  });
  it("الخطوة ٢ في الحلقة: الخطوات تامة لحلقة منشورة", () => {
    const w = { script: { approved: true }, storyboard: { approved: true }, boards: { current: true },
      progress: { canAssemble: false, masterApproved: false, publishAllowed: false }, published: { date: "2026-11-26", url: null, signed: null } };
    expect(stepsDone(w as never)).toEqual([true, true, true, true]);
    expect(stepsDone({ ...w, published: null } as never)).toEqual([true, false, false, false]);
  });
});

describe("عدّ المشاهد الواحد", () => {
  // 002 كما قرأه الاستوديو: ٦٠ معتمدًا، ومسودة جاهزة واحدة، و٣ تحتاج إنتاجًا
  const scenes = [
    ...Array.from({ length: 60 }, () => ({ approved: true, status: "approved", draft: "none" })),
    { approved: false, status: "queued", draft: "ready" },
    { approved: false, status: "queued", draft: "stale" }, { approved: false, status: "queued", draft: "stale" },
    { approved: false, status: "needs_revision", draft: "stale" },
  ];
  it("الأرقام تُجمع: معتمد + بانتظار مشاهدتك + يحتاج إنتاجًا = الكل", () => {
    const c = sceneCounts({ approvedScenes: 60, totalScenes: 64 }, scenes);
    expect(c).toEqual({ total: 64, approved: 60, remaining: 4, toWatch: 1, toProduce: 3 });
    expect(c.approved + c.toWatch + c.toProduce).toBe(c.total);
    expect(sceneCountsLine(c)).toBe("معتمد ٦٠ من ٦٤ · بانتظار مشاهدتك ١ · يحتاج إنتاجًا ٣");
  });
  it("بلا قائمة المشاهد (القائمة الرئيسية): الباقي كله «يحتاج إنتاجًا»؛ والمنشورة تقول منشورة", () => {
    const c = sceneCounts({ approvedScenes: 60, totalScenes: 64 });
    expect(c.remaining).toBe(4);
    expect(sceneCountsLine(c, { date: "2026-11-26", url: null, signed: null })).toBe("منشورة (2026-11-26)");
  });
});

describe("المدة الواحدة", () => {
  it("مقيسة حين يكتمل صوت الراوي، وإلا «تقديري»", () => {
    const plan = { chapters: [{ number: 1, title: "", scenes: [{ id: "a", template: "title-card", narration: "نص", sfx: [], elements: [] }] }] } as never;
    const est = episodeLength(plan);
    expect(est.source).toBe("plan");
    expect(lengthTag(est)).toBe("تقديري");
    expect(lengthTag({ source: "voice" })).toBe("مقيسة");
  });
});
