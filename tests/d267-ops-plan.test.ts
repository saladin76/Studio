/**
 * D267 (طلبات المالك ٣٠ نوفمبر، المجموعة ب): خطة غرفة العمليات، والمرحلة الحقيقية في خط الإنتاج، وتنبيه التنوّع بين
 * السلاسل وحدها، و«مطلوب منك»، وحلقات رمضان ١٤٤٨ في مواعيدها، والسلاسل بمستوى واحد.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  LONG_PER_MONTH, availableShorts, channelLongDays, lineStage, ownerActions, planCalendar, readyToPublish,
  type CalChannel, type EpisodeFacts, type Production, type ScriptLine,
} from "../src/studio/opsPlan";
import { varietyWarnings } from "../app/src/tabs/OpsRoom";
import { hijriOf } from "../src/studio/seasons";

const prod = (o: Partial<Production> = {}): Production => ({ approvedScenes: 0, totalScenes: 10, canAssemble: false, assemblyApproved: false, masterApproved: false, publishAllowed: false, preparation: true, ...o });
const line = (status: ScriptLine["status"], o: Partial<ScriptLine> = {}): ScriptLine => ({ status, reviewed: false, sentToEditor: false, pending: 0, specialist: 0, ...o });
const ep = (o: Partial<EpisodeFacts> = {}): EpisodeFacts => ({ id: "002", published: false, scenes: 10, voice: { done: 10, total: 10 }, production: prod(), script: line("جاهز للإنتاج"), ...o });

describe("خط الإنتاج بالمرحلة الحقيقية", () => {
  it("مسودة لم تُرسل ← «مسودة»، وأُرسلت أو راجعها المحرر ← «عند المحرر»، ثم المراجعة العلمية واعتماد السكريبت", () => {
    expect(lineStage(ep({ script: line("بانتظار المحرر") }))).toBe("draft");
    expect(lineStage(ep({ script: line("بانتظار المحرر", { sentToEditor: true }) }))).toBe("editor");
    expect(lineStage(ep({ script: line("بانتظار المحرر", { reviewed: true, pending: 3 }) }))).toBe("editor");
    expect(lineStage(ep({ script: line("بانتظار المراجعة العلمية") }))).toBe("scholarly");
    expect(lineStage(ep({ script: line("بانتظار اعتمادك") }))).toBe("owner");
  });
  it("بعد السكريبت: الصوت الناقص، ثم المشاهد، ثم النسخة النهائية، ثم النشر، ثم منشورة", () => {
    expect(lineStage(ep({ voice: { done: 3, total: 10 } }))).toBe("voice");
    expect(lineStage(ep())).toBe("scenes");
    expect(lineStage(ep({ production: prod({ canAssemble: true }) }))).toBe("final");
    expect(lineStage(ep({ production: prod({ masterApproved: true }) }))).toBe("publish");
    expect(lineStage(ep({ published: true }))).toBe("published");
  });
  it("جاهزة للنشر = Master معتمد وإذن النشر معًا، لا غير", () => {
    expect(readyToPublish(prod({ masterApproved: true }))).toBe(false);
    expect(readyToPublish(prod({ masterApproved: true, publishAllowed: true }))).toBe(true);
    expect(readyToPublish(null)).toBe(false);
  });
});

const ch = (id: string, episodes: CalChannel["episodes"], o: Partial<CalChannel> = {}): CalChannel => ({ id, longDays: [1, 4], shortsPerDay: 2, episodes, ...o });

describe("التقويم: سعة ٢٠ شهريًا، والجاهز وحده، والمواسم، والشورتس المقطوعة", () => {
  // ٣٠ نوفمبر ٢٠٢٦ اثنين
  const today = "2026-11-30";
  it("لا يُقترح للنشر ما ليس جاهزًا؛ اليوم يقول «لا حلقة جاهزة» ويذكر الأقرب ومرحلته", () => {
    const plan = planCalendar({ today, from: today, to: "2026-12-06", channels: [ch("dafatir-alzaman", [
      { id: "002", ready: false, stage: "scenes", shorts: [] }, { id: "004", ready: false, stage: "draft", shorts: [] },
    ])] });
    const mon = plan["dafatir-alzaman"]![today]!;
    expect(mon.long).toBeUndefined();
    expect(mon.gap).toEqual({ reason: "none-ready", nearest: { ep: "002", stage: "scenes" } });
  });
  it("الجاهز يُقترح في أيام القناة وحدها، بالترتيب", () => {
    const plan = planCalendar({ today, from: today, to: "2026-12-06", channels: [ch("c", [
      { id: "003", ready: true, stage: "publish", shorts: [] }, { id: "005", ready: true, stage: "publish", shorts: [] },
    ])] });
    expect(plan.c![today]!.long).toEqual({ ep: "003", kind: "suggested" });
    expect(plan.c!["2026-12-03"]!.long).toEqual({ ep: "005", kind: "suggested" });
    expect(plan.c!["2026-12-01"]!.long).toBeUndefined();
  });
  it("السقف الشهري للقنوات معًا يوقف الاقتراح", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1).padStart(3, "0"), ready: true, stage: "publish" as const, shorts: [] }));
    const chans = ["a", "b", "c"].map((id) => ch(id, many.map((e) => ({ ...e })), { longDays: [0, 1, 2, 3, 4, 5, 6] }));
    const plan = planCalendar({ today: "2027-01-01", from: "2027-01-01", to: "2027-01-31", channels: chans });
    const suggested = Object.values(plan).flatMap((days) => Object.values(days)).filter((c) => c.long?.kind === "suggested").length;
    expect(suggested).toBe(LONG_PER_MONTH);
    expect(Object.values(plan.a!).some((c) => c.gap?.reason === "month-full")).toBe(true);
  });
  it("حلقة الموسم خارج الطابور العادي وتظهر في موعدها", () => {
    const plan = planCalendar({ today, from: "2027-02-06", to: "2027-02-06", channels: [ch("balislam", [
      { id: "010", ready: true, stage: "publish", shorts: [], season: { date: "2027-02-06", name: "رمضان ١٤٤٨" } },
      { id: "014", ready: true, stage: "publish", shorts: [] },
    ], { longDays: [6] })] });
    expect(plan.balislam!["2027-02-06"]!.long).toEqual({ ep: "010", kind: "season", seasonName: "رمضان ١٤٤٨" });
    // وفي يوم عادي لا يُقترح 010
    const normal = planCalendar({ today, from: "2026-12-05", to: "2026-12-05", channels: [ch("balislam", [
      { id: "010", ready: true, stage: "publish", shorts: [], season: { date: "2027-02-06", name: "رمضان" } },
    ], { longDays: [6] })] });
    expect(normal.balislam!["2026-12-05"]!.long).toBeUndefined();
  });
  it("الشورتس من المقطوع غير المنشور وغير الملغى، شورتان يوميًا من اليوم، ولا تُستهلك بمرور الأيام (دفاتر 001)", () => {
    // 001 نُشرت ٢٦ نوفمبر: ٨ ملفات، ٤ ملغاة وواحد منشور → يبقى ١ و٣ و٦
    const shorts = availableShorts([1, 2, 3, 4, 5, 6, 7, 8], { 2: "cancelled", 4: "cancelled", 5: "cancelled", 7: "cancelled", 8: "published" });
    expect(shorts).toEqual([1, 3, 6]);
    const plan = planCalendar({ today, from: today, to: "2026-12-03", channels: [ch("d", [{ id: "001", ready: false, stage: "published", published: "2026-11-26", shorts }])] });
    expect(plan.d![today]!.shorts).toEqual([{ ep: "001", n: 1 }, { ep: "001", n: 3 }]);
    expect(plan.d!["2026-12-01"]!.shorts).toEqual([{ ep: "001", n: 6 }]);
    expect(plan.d!["2026-12-02"]!.shorts).toEqual([]);
  });
  it("أيام القناة: longDays، وإلا longDay القديم", () => {
    expect(channelLongDays({ longDay: 6, longDays: [6, 2] })).toEqual([2, 6]);
    expect(channelLongDays({ longDay: 3 })).toEqual([3]);
    expect(channelLongDays(null)).toEqual([]);
  });
});

describe("التنوّع بين السلاسل لا داخلها", () => {
  it("لا تنبيه داخل «البدايات»، وتنبيه بين سلسلتين بالأسلوب نفسه", () => {
    const w = varietyWarnings([
      { id: "001", style: "horizon-shot", series: "bidayat" }, { id: "002", style: "horizon-shot", series: "bidayat" },
      { id: "010", style: "horizon-shot", series: "hadarat" }, { id: "012", style: "doc-plate", series: "hadarat" },
    ]);
    expect([...w.keys()]).toEqual(["010"]);
  });
});

describe("«مطلوب منك»", () => {
  it("الأقرب إلى النشر أولًا، ولكل بند مكانه", () => {
    const actions = ownerActions([{ id: "d", name: "دفاتر الزمن", templatesProposed: ["الخريطة الحيّة"], editorBatchFiles: ["دفعة-المحرر-03.md"], episodes: [
      { ...ep({ id: "002" }), title: "ابنا آدم", stage: "scenes" },
      { ...ep({ id: "006", production: prod({ masterApproved: true }) }), title: "السفينة", stage: "publish" },
      { ...ep({ id: "014", script: line("بانتظار المحرر") }), title: "ثمود", stage: "draft" },
      { ...ep({ id: "016", script: line("بانتظار اعتمادك") }), title: "إبراهيم", stage: "owner" },
      { ...ep({ id: "020", voice: { done: 0, total: 40 } }), title: "موسى", stage: "voice" },
    ] }]);
    expect(actions.map((a) => a.priority)).toEqual([1, 5, 6, 8, 9, 10]);
    expect(actions[0]!.target).toEqual({ kind: "episode", channel: "d", episode: "006", tab: "publish" });
    expect(actions[1]!.target).toMatchObject({ episode: "002", tab: "episode" });
    expect(actions[3]!.target).toEqual({ kind: "section", channel: "d", section: "awaiting" });
    expect(actions[5]!.detail).toContain("دفعة-المحرر-03.md");
  });
});

describe("البيانات: رمضان ١٤٤٨ والسلاسل", () => {
  it("رمضان ١٤٤٨ يبدأ ٨ فبراير ٢٠٢٧ (أم القرى)، وحلقاته 010–013 في خاناته", () => {
    expect(hijriOf("2027-02-08")).toEqual([1448, 9, 1]);
    const s = JSON.parse(readFileSync("channels/balislam/seasons.json", "utf8"));
    const r = s.seasons.find((x: { id: string }) => x.id === "ramadan-1448");
    expect(r.gregorian.from).toBe("2027-02-08");
    expect(r.episodes.map((e: { episode?: string }) => e.episode)).toEqual(["010", "011", "012", "013"]);
  });
  it("كل حلقة سكريبتها يسمّي سلسلة مسجّلة لها ملف انتماء إليها (لا «عام» بالخطأ)", () => {
    for (const c of ["balislam", "dafatir-alzaman", "zubdat-alkutub"]) {
      const root = path.join("channels", c, "episodes");
      for (const d of readdirSync(root).filter((x) => /^\d{3}-/.test(x) && existsSync(path.join(root, x, "script.md")))) {
        const fm = /^---\n([\s\S]*?)\n---/.exec(readFileSync(path.join(root, d, "script.md"), "utf8"))?.[1] ?? "";
        const want = /^series:\s*"?([a-z0-9-]+)"?\s*$/m.exec(fm)?.[1];
        if (!want || !existsSync(path.join("channels", c, "series", want, "series.json"))) continue;
        const link = JSON.parse(readFileSync(path.join(root, d, "series.json"), "utf8"));
        expect(`${c}/${d}:${link.series}`).toBe(`${c}/${d}:${want}`);
      }
    }
  });
});
