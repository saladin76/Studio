import { afterAll, beforeAll, describe, expect, it } from "vitest";
import path from "node:path";
import os from "node:os";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import {
  aiPhrasesInKit, aiPhrasesInScript, aiPhrasesInText, aiPhrasesRefusal, blockingAiPhrases, normalizeForAiPhrases, scriptSpokenSentences,
} from "../src/editorial/aiPhrases";
import { kitIssues } from "../src/package/quality";
import { editorBatchMarkdown } from "../src/studio/scriptPipelineStore";
import { editorState } from "../src/studio/scriptPipeline";
import type { PublishKit } from "../src/package/social";

/** D268: لا عبارات بأسلوب الذكاء الاصطناعي في أي نص منشور (القنوات الثلاث). */
const ids = (t: string, o: Parameters<typeof aiPhrasesInText>[2] = {}) => blockingAiPhrases(aiPhrasesInText(t, "x", o)).map((h) => h.id);
const data = JSON.parse(readFileSync("src/editorial/ai-phrases.json", "utf8")) as { phrases: { id: string; label: string; match: string[]; suggest: string }[] };

describe("العبارات المانعة بعد التطبيع", () => {
  it("القائمة الأولى كلها في ملف البيانات، ولكل عبارة اقتراح مباشر", () => {
    for (const id of ["wondered-ever", "lets-dive", "amazing-journey", "fast-world", "no-secret", "not-just-but", "in-conclusion", "here-you-go",
      "discover-with-us", "untold-secret", "shocking-truth", "will-amaze", "in-this-video"])
      expect(data.phrases.find((p) => p.id === id)?.suggest.length, id).toBeGreaterThan(10);
  });
  it("كل عبارة مكتوبة كما يكتبها الناس تُمسك (تشكيل، همزات، تطويل، تاء مربوطة)", () => {
    expect(ids("هَلْ تَسَاءَلْتَ يَوْمًا لماذا بُنيت الأهرام؟")).toEqual(["wondered-ever"]);
    expect(ids("دعونا نغوص في التفاصيل.")).toEqual(["lets-dive"]);
    expect(ids("رحلةٌ شيّقة عبر التاريخ.")).toEqual(["amazing-journey"]);
    expect(ids("في عالمٍ يتسارع كل يوم، نحتاج إلى السكينة.")).toEqual(["fast-world"]);
    expect(ids("لا يخفى على أحدٍ أن الوقت ثمين.")).toEqual(["no-secret"]);
    expect(ids("الموطأ ليس مجرد كتاب، بل مدرسة كاملة.")).toEqual(["not-just-but"]);
    expect(ids("وفي الخـــتام نقول: الصبر مفتاح.")).toEqual(["in-conclusion"]);
    expect(ids("إليكَ ثلاث خطوات.")).toEqual(["here-you-go"]);
    expect(ids("وإليكم القصة كاملة.")).toEqual(["here-you-go"]);
    expect(ids("اكتشفْ معنا أسرار الحضارة.")).toEqual(["discover-with-us"]);
    expect(ids("سرٌّ لم يُكشف من قبل.")).toEqual(["untold-secret"]);
    expect(ids("حقيقةٌ صادمة عن الدَّين.")).toEqual(["shocking-truth"]);
    expect(ids("هذه القصة ستُذهلك.")).toEqual(["will-amaze"]);
  });
  it("التطبيع: تشكيل وتطويل وصور الألف والهمزة والتاء المربوطة والمحارف الخفية", () => {
    expect(normalizeForAiPhrases("إِلَيْكَ")).toBe("اليك");
    expect(normalizeForAiPhrases("آدم ـــ مسؤولية")).toBe("ادم مسوولية".replace("ة", "ه"));
    expect(normalizeForAiPhrases("ستُذ​هلك")).toBe("ستذهلك");
  });
  it("«في هذا الفيديو سنتعرف على…» في بداية الحلقة وحدها", () => {
    const head = "---\ntitle: \"عنوان\"\n---\nفي هذا الفيديو سنتعرف على قصة آدم.\nجملة ثانية.\n";
    expect(blockingAiPhrases(aiPhrasesInScript(head)).map((h) => [h.id, h.line])).toEqual([["in-this-video", 4]]);
    const late = "---\ntitle: \"عنوان\"\n---\nجملة أولى.\nجملة ثانية.\nجملة ثالثة.\nجملة رابعة.\nفي هذه الحلقة سنتعرف على شيء.\n";
    expect(blockingAiPhrases(aiPhrasesInScript(late))).toEqual([]);
    // أول جملة من الوصف
    expect(ids("في هذه الحلقة سنتعرف على آدم. ثم نوح.", { description: true })).toEqual(["in-this-video"]);
  });
});

describe("لا إنذار كاذب", () => {
  it("«إليك» داخل الجملة استعمال عادي، وأول الجملة وحده عبارة مقدّم", () => {
    expect(ids("وقد يصل إليك في الهاتف خبر غير صحيح.")).toEqual([]);
    expect(ids("رائحة تصل إليك ولو لم تقصدها.")).toEqual([]);
    expect(ids("قال في دعائه: اللهم إليك أشكو ضعف قوتي.")).toEqual([]);
    expect(ids("اليكترونيات قديمة.")).toEqual([]);
  });
  it("لا يُفحص ما بين ﴿…﴾ ولا «…» (الآيات والأحاديث والأقوال المنقولة)", () => {
    expect(ids("قال تعالى: ﴿وَأَنَبْنَا إِلَيْكَ﴾.")).toEqual([]);
    expect(ids("قال: «إليك عني، ليس مجرد كلام بل وعد».")).toEqual([]);
  });
  it("السكريبت: لا تعليقات HTML ولا [آية]/[حديث]، وأقوال الشخصيات تُفحص", () => {
    const s = [
      "---", "title: \"عنوان\"", "alt_titles:", "  - \"رحلة مذهلة في التاريخ\"", "---",
      "<!-- في الختام: ملاحظة إنتاج -->",
      "[آية: البقرة 280 | وَإِن كَانَ ذُو عُسْرَةٍ فَنَظِرَةٌ إِلَىٰ مَيْسَرَةٍ]",
      "[حديث: صحيح البخاري 2287 |  | أبو هريرة]",
      "«مَطْلُ الغَنِيِّ ظُلْمٌ».",
      "جملة عادية من الراوي.",
      "[قول: شاب | دعنا نغوص في الأمر.]",
    ].join("\n");
    const { titles, sentences } = scriptSpokenSentences(s);
    expect(titles).toEqual(["عنوان", "رحلة مذهلة في التاريخ"]);
    expect(sentences.map((x) => x.text)).toEqual(["جملة عادية من الراوي.", "دعنا نغوص في الأمر."]);
    expect(blockingAiPhrases(aiPhrasesInScript(s)).map((h) => [h.id, h.where])).toEqual([
      ["amazing-journey", "السكريبت: العنوان البديل 1"], ["lets-dive", "السكريبت"],
    ]);
  });
  it("جمل حقيقية من سكريبتات القنوات الثلاث لا تُمسك", () => {
    for (const t of ["لا يعطيك رقمًا مجردًا، بل يعطيك طريقة للفهم.", "وهنا تبدأ مرحلة أخرى من القصة.", "صدقته، ثم اكتشفت أنه غير صحيح.",
      "وقد اشترى النبي صلى الله عليه وسلم طعامًا إلى أجل.", "سبحان ربي العظيم.", "وله أجر عظيم."])
      expect(blockingAiPhrases(aiPhrasesInText(t, "x")), t).toEqual([]);
  });
});

describe("طلب الإعجاب والاشتراك والجرس (قاعدة المالك، ٣٠ نوفمبر)", () => {
  it("الصيغة الأصلية وأخواتها تمنع، والاقتراح جملة هادئة واحدة بلا سطر صوت البدايات", () => {
    for (const t of ["لا تنسَ الإعجاب والاشتراك وتفعيل الجرس.", "ولا تنسوا الاشتراك في القناة.", "لا تنسى الاشتراك.", "اشترك في القناة ليصلك كل جديد.",
      "فعّل الجرس.", "وفعّلوا زر الجرس حتى يصلكم الجديد.", "اضغط لايك إن أعجبك.", "شارك الفيديو مع من تحب.", "شاركوا هذا الفيديو.",
      "اكتب لنا في التعليقات، ولا تنسَ أن تضغط على زر الإعجاب.", "لا تنسَ بعد المشاهدة الاشتراك.", "اشترك الآن."])
      expect(ids(t), t).toEqual(["cta-nag"]);
    const h = blockingAiPhrases(aiPhrasesInText("لا تنس الاشتراك.", "x", { channel: "balislam" }))[0]!;
    expect(h.suggestion).toContain("«الحلقة الكاملة على القناة»");
    expect(h.suggestion).not.toContain("بصوت «بالإسلام»");
  });
  it("في السكريبت أي موضع (ختام الحلقة أو الشورت)، وفي نص الشورت في الحزمة", () => {
    const s = "---\ntitle: \"x\"\n---\nجملة.\nجملة ثانية.\nجملة ثالثة.\nجملة رابعة.\nما رأيك؟ ولا تنسوا الاشتراك وتفعيل الجرس.\n";
    expect(blockingAiPhrases(aiPhrasesInScript(s)).map((h) => [h.id, h.line])).toEqual([["cta-nag", 8]]);
    expect(blockingAiPhrases(aiPhrasesInKit({ shorts: [{ title: "عنوان", caption: "فكرة واحدة. اشترك في القناة." }] })).map((h) => h.id)).toEqual(["cta-nag"]);
  });
  it("لا إنذار كاذب: سؤال التعليقات وحده، و«الحلقة الكاملة على القناة»، والمشاركة والنسيان والاشتراك بمعانيها العادية", () => {
    for (const t of ["الحلقة الكاملة على القناة.", "اكتب لنا في التعليقات: ما الذي يساعدك على التمهّل؟", "لا تنسَ أن الوقت نعمة.",
      "قبل أن تشارك المقطع، اسأل من يحتاج إليه.", "اشترك الأخوان في التجارة.", "دق جرس المدرسة فخرج الأولاد.", "لا تنس أن تشكر من أعانك."])
      expect(ids(t), t).toEqual([]);
  });
});

describe("القرائن تنبيه لا يمنع", () => {
  it("صفة مبالغة، وثلاثية مجردة في الوصف، وسؤالان بلاغيان متتاليان", () => {
    const w = (t: string, o = {}) => aiPhrasesInText(t, "x", o).filter((h) => h.level === "warning").map((h) => h.id);
    expect(w("كانت تجربة مذهلة حقًا.")).toEqual(["superlative"]);
    expect(w("وله أجر عظيم.")).toEqual([]);
    expect(w("حلقة عن الإيمان والصبر والأمل.", { description: true })).toEqual(["triplet"]);
    expect(w("نتعرّف إلى أوروك من خلال السور والقنوات والسوق.", { description: true })).toEqual([]);
    expect(w("لماذا بنوا السور؟ ومتى بنوه؟ هذا ما نعرفه.")).toEqual(["questions"]);
    // سؤال التعليقات المقصود، والأسئلة المسرودة بعد نقطتين
    expect(w("كيف تعرف أنك على حق؟ ما رأيك؟")).toEqual([]);
    expect(w("اسأل: من قاله؟ وهل يمكن أن يكون؟")).toEqual([]);
    expect(blockingAiPhrases(aiPhrasesInText("كانت تجربة مذهلة. لماذا؟ وكيف؟ هذا جواب.", "x"))).toEqual([]);
  });
  it("الخطاف (أول جملتين) لا يُحسب في تتابع الأسئلة", () => {
    const s = "---\ntitle: \"x\"\n---\nلماذا نصبر؟ ومتى ينتهي الصبر؟\nجملة.\n";
    expect(aiPhrasesInScript(s).filter((h) => h.id === "questions")).toEqual([]);
  });
});

const kit = (mut?: (k: PublishKit) => void): PublishKit => {
  const k: PublishKit = {
    version: 1, generatedBy: "written", updatedAt: "2026-11-30",
    long: {
      titles: [{ text: "لماذا كتب مالك الموطأ بهذا الترتيب؟", angle: "x" }],
      description: "كتاب الموطأ للإمام مالك بن أنس يبدأ بالصلاة. نقرأ ترتيبه بابًا بابًا.\n\n0:00 البداية\n1:00 الصلاة\n2:00 الطهارة",
      pinnedComment: "هل كنت تعرف أن الموطأ يبدأ بالصلاة؟", facebook: "الموطأ يبدأ بالصلاة. لماذا رتّبه مالك هكذا؟",
      tags: ["الموطأ"], hashtags: ["#الموطأ"], thumbnails: [],
    } as unknown as PublishKit["long"],
    shorts: [],
  };
  mut?.(k);
  return k;
};

describe("حزمة النشر", () => {
  it("العبارة خطأ يمنع الحزمة باسمها وبديل مباشر، والحلقة المنشورة تُذكر ولا تُمنع", () => {
    const bad = kit((k) => { k.long.description = `دعونا نغوص في عالم الموطأ. ${k.long.description}`; });
    const e = kitIssues(bad, { channel: "zubdat-alkutub" }).filter((i) => i.message.includes("الذكاء الاصطناعي"));
    expect(e.map((i) => [i.level, i.where])).toEqual([["error", "long.description"]]);
    expect(e[0]!.message).toContain("دعونا نغوص");
    expect(e[0]!.suggestion).toContain("زبدة الكتب");
    expect(kitIssues(bad, { published: true }).filter((i) => i.message.includes("الذكاء الاصطناعي")).map((i) => i.level)).toEqual(["warning"]);
    expect(kitIssues(kit()).filter((i) => i.message.includes("الذكاء الاصطناعي"))).toEqual([]);
  });
  it("الحقول الداخلية (المصدر وزاوية العنوان والملاحظات) ليست نصًا منشورًا", () => {
    expect(aiPhrasesInKit({ source: "في الختام", long: { titles: [{ text: "عنوان", angle: "إليك العنوان" }], chaptersNote: "دعونا نغوص" } })).toEqual([]);
  });
});

describe("المنع: «اعتمدت السكريبت» ودفعة المحرر", () => {
  it("رسالة المنع تسمي العبارة ومكانها والبديل", () => {
    const why = aiPhrasesRefusal(aiPhrasesInScript("---\ntitle: \"x\"\n---\nجملة.\nإليك الخطوة الأولى.\n", { channel: "balislam" }))!;
    expect(why).toContain("D268");
    expect(why).toContain("«إليك»");
    expect(why).toContain("السطر 5");
    expect(why).toContain("بالإسلام");
    expect(aiPhrasesRefusal([])).toBeNull();
  });
  it("دفعة المحرر تذكر العبارات تحت كل سكريبت", () => {
    const text = "---\ntitle: \"x\"\n---\nفي الختام نقول شيئًا.\n";
    const hits = aiPhrasesInScript(text);
    const md = editorBatchMarkdown(1, [{
      channel: "balislam", episode: "014", folder: "014-x", title: "x", draft: true, stockBatch: null, week: null,
      scriptSha256: "0".repeat(64), state: editorState(text, null), repoPath: ["channels", "balislam", "episodes", "014-x", "script.md"].join("/") /* مسار مصطنع لا حلقة حقيقية */, aiPhrases: hits,
    }], new Date("2026-11-30T00:00:00Z"));
    expect(md).toContain("لا عبارات بأسلوب الذكاء الاصطناعي");
    expect(md).toContain("عبارات بأسلوب الذكاء الاصطناعي (D268):** ١ تمنع الاعتماد");
    expect(md).toContain("«في الختام»");
  });

  const root = mkdtempSync(path.join(os.tmpdir(), "ai-phrases-"));
  const prev = { dir: process.env.BAL_CHANNELS_DIR, key: process.env.BAL_WORKFLOW_HMAC_KEY };
  beforeAll(() => {
    process.env.BAL_CHANNELS_DIR = root;
    process.env.BAL_WORKFLOW_HMAC_KEY = "k".repeat(40);
    mkdirSync(path.join(root, "balislam", "episodes"), { recursive: true });
    mkdirSync(path.join(root, "balislam", "series", "worship"), { recursive: true });
    writeFileSync(path.join(root, "balislam", "series", "worship", "series.json"), JSON.stringify({ version: 1, id: "worship", name: "العبادة الواعية", kind: "category" }));
  });
  afterAll(() => {
    if (prev.dir === undefined) delete process.env.BAL_CHANNELS_DIR; else process.env.BAL_CHANNELS_DIR = prev.dir;
    if (prev.key === undefined) delete process.env.BAL_WORKFLOW_HMAC_KEY; else process.env.BAL_WORKFLOW_HMAC_KEY = prev.key;
    rmSync(root, { recursive: true, force: true });
  });
  it("«اعتمدت السكريبت» يُرفض بعد المحرر والمراجعة إن كان في السكريبت عبارة، ويظهر سببها في «بانتظارك»", async () => {
    const st = await import("../src/studio/stockStore");
    const dir = await st.scaffoldStockEpisode({ channel: "balislam", number: "014", slug: "test-ep", title: "عنوان", domain: "worship", series: "worship", templatesRoot: path.resolve("templates") });
    const script = path.join(dir, "script.md");
    writeFileSync(script, `${readFileSync(script, "utf8")}\nهل تساءلت يومًا لماذا نصلي؟\n`);
    const { recordEditorPass } = await import("../src/studio/scriptPipelineStore");
    await recordEditorPass(script, { by: "محرر المحتوى", recordedBy: "اختبار" });
    writeFileSync(path.join(root, "balislam", "stock.json"), JSON.stringify({ version: 1, phase: 1, slots: [{ week: 1, title: "عنوان", batch: 1, episode: "014", specialist: [] }] }));
    expect(await st.draftApprovalRefusal("balislam", "014")).toContain("هل تساءلت يومًا");
    await expect(st.approveDraftScript("balislam", "014")).rejects.toThrow(/D268/);
    const v = (await st.stockOverview("balislam")).views.find((x) => x.episode === "014")!;
    expect(v.aiPhrases?.[0]).toContain("هل تساءلت يومًا");
  });
});

describe("المداخل المانعة (فحص المصدر)", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  it("«اعتمد التجهيز» يفحص العبارات قبل أول كتابة في السجل", () => {
    const s = src("src/studio/preparation.ts");
    const fn = s.slice(s.indexOf("export const approvePreparation"));
    expect(fn.indexOf("aiPhrasesRefusal")).toBeGreaterThan(0);
    expect(fn.indexOf("aiPhrasesRefusal")).toBeLessThan(fn.indexOf("decideSceneProduction"));
  });
  it("حزمة النشر تفحص نص الراوي والحزمة (والمنشورة لا تُمنع بأثر رجعي)", () => {
    const s = src("src/package/package.ts");
    expect(s).toContain("assertNoAiPhrases(aiPhrasesInScript(script");
    expect(s).toContain("isPublishedEpisodeDir");
    expect(src("src/package/quality.ts")).toContain("aiPhrasesInKit(kit");
  });
});
