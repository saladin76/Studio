import { afterEach, describe, expect, it } from "vitest";
import os from "node:os";
import path from "node:path";
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { planFromScenesFile } from "../src/plan/fromScenesFile";
import { droppedRowFields, fromScenesProblems, rowFields, type FromScenesReport, type ScenesRow } from "../src/plan/fromScenes";

// D282 left the cause open: a scenes.md row that writes its text away from the field name («…» (`tafsir`), or
// `tafsir` السطر الأول «…») was silently dropped by rowFields, and lib-gloss/lib-term then drew an empty page
// (006 c1-s24 «الصفحة فارغة»). The same slip is still in 006 c1-s26, c2-s27 and c2-s30. plan-from-scenes now names
// every field the row asks for but did not capture, and refuses to write such a plan.
const row = (id: string, shotCell: string, desc: string): ScenesRow => ({ id, cell: "", shotCell, desc, struck: false }) as ScenesRow;

describe("plan-from-scenes: a field the row asks for but did not capture is reported, not dropped silently", () => {
  it("006 c2-s30: `tafsir` and `note` written with words before their «text» are reported", () => {
    const r = row("c2-s30", "`lib-gloss` (مكتبة) — متن وحاشية",
      "`ref` «هود · ٤٥–٤٦» يظهر من البداية؛ «وعد النجاة» ← `tafsir` السطر الأول «ليس من أهله الذين شملهم وعد النجاة» و`tafsirLabel` «تفسير الطبري، هود ٤٦»؛ «حقيقته» ← `note` يُكتب في الهامش «لا يسأل ما لا يعلم».");
    const got = rowFields(r, "lib-gloss");
    expect(got).toEqual({ ref: "هود · ٤٥–٤٦", tafsirLabel: "تفسير الطبري، هود ٤٦" });
    expect(droppedRowFields(r, "lib-gloss", got).sort()).toEqual(["note", "tafsir"]);
  });
  it("006 c1-s26: text before the field name leaves an anchor (`noteWord`, `subWord`) without its text", () => {
    const r = row("c1-s26", "`lib-term` (مكتبة)",
      "«نتعامل» ← تعليق الهامش يُكتب كلمةً كلمة «فكيف نتعامل مع هذه الروايات؟» (`note`، `noteWord` «نتعامل»)؛ «التوقف» ← المصطلح (`term` «التوقف»)؛ «صدقها» ← سطر تحته «لا نعلم صدقها ولا كذبها» (`sub`، `subWord` «صدقها»).");
    const got = rowFields(r, "lib-term");
    expect(got).toEqual({ noteWord: "نتعامل", term: "التوقف", subWord: "صدقها" });
    expect(droppedRowFields(r, "lib-term", got).sort()).toEqual(["note", "sub"]);
  });
  it("deliberately empty or removed fields are not reported", () => {
    const verdict = row("c2-s33", "`lib-compare` (مكتبة) — القولان", "`aText` «عمّ الأرض» `aWord` «فمنهم»؛ ولا حكم (`verdict` فارغ) (الدفعة ٦ البند ١٣٨).");
    expect(droppedRowFields(verdict, "lib-compare", rowFields(verdict, "lib-compare"))).toEqual([]);
    const removed = row("c1-s19", "`lib-term` (المكتبة) — «ما نعلمه يقينًا»",
      "`term` «خُلقوا على الحق»، `termWord` «خلقوا» (المراجعة العلمية، الدفعات ١٤–١٧، ٢٧ نوفمبر، البند ٣٣٣: حُذف من الجملة «وأن قوم نوح» فحُذف `sub`، وليس في الجملة الباقية لفظ الجلالة)");
    expect(droppedRowFields(removed, "lib-term", rowFields(removed, "lib-term"))).toEqual([]);
    const plain = row("c2-s20", "`lib-term` (مكتبة) — `term` «يحكي القرآن»", "«القرآن» ← `source` الختم الذهبي و`term` يُكتب بالحبر؛ «أصعب» ← `note` «أصعب ما يمرّ به أب» يُكتب صغيرًا.");
    expect(droppedRowFields(plain, "lib-term", rowFields(plain, "lib-term"))).toEqual([]);
  });
  it("an anchor that times its own element (lib-gloss matnWord) and a «» in the next moment are not reported", () => {
    const s7 = row("c1-s7", "`lib-gloss` (من المكتبة: فصل المصادر)",
      "«رواية متأخرة» ← (`tafsir` «رواية متأخرة»، `tafsirWord` «رواية»، `tafsirLabel` «رواية»). «حكاها» ← لوحة المرجع (`ref` «المائدة ٢٧–٣٢»، `matnWord` «حكاها»).");
    expect(droppedRowFields(s7, "lib-gloss", rowFields(s7, "lib-gloss"))).toEqual([]);
    const s24a = row("c2-s24a", "`lib-compare` (مكتبة)", "`aText` «نزول» `aWord` «نزل» (`verdict` فارغ: لا راجح ولا مسألة مفتوحة). «الله» ← سكون (نافذة)");
    expect(droppedRowFields(s24a, "lib-compare", rowFields(s24a, "lib-compare"))).toEqual([]);
  });
  it("a correctly written row reports nothing (006 c1-s24 after D282)", () => {
    const r = row("c1-s24", "`lib-gloss` (مكتبة)",
      "`lead` «من أين جاءت هذه الأرقام؟» `leadWord` «من»؛ `tafsir` «منها ما يُروى عن أهل الكتاب» `tafsirWord` «الأرقام»؛ `tafsirLabel` «نقله بعض المفسرين» `tafsirLabelWord` «ونقله».");
    expect(droppedRowFields(r, "lib-gloss", rowFields(r, "lib-gloss"))).toEqual([]);
  });
  it("the problem list names the scene and fields, so --write refuses the plan", () => {
    const report = { unplaced: [], unusedRows: [], wordsOnly: [], unknownShots: [], cardMismatch: [], attached: [], unattached: [], droppedFields: ["c2-s30: tafsir، note"] } as FromScenesReport;
    expect(fromScenesProblems(report).join("\n")).toMatch(/c2-s30.*tafsir/);
  });
});

// Independent review of #464: precise field-to-quote parsing, not a punctuation window.
describe("plan-from-scenes: each «text» is tied to its own field", () => {
  it("«text» (tafsir) with no backticks and no anchor is reported", () => {
    const r = row("x-1", "`lib-gloss` (مكتبة)", "«وعد النجاة» ← «ليس من أهله الذين شملهم وعد النجاة» (tafsir)؛ `tafsirLabel` «تفسير الطبري، هود ٤٦».");
    const got = rowFields(r, "lib-gloss");
    expect(got.tafsir).toBeUndefined();
    expect(droppedRowFields(r, "lib-gloss", got)).toEqual(["tafsir"]);
  });
  it("bare tafsir followed by words and then «text» (not parsed by rowFields) is reported", () => {
    const r = row("x-2", "`lib-gloss` (مكتبة)", "«وعد النجاة» ← tafsir السطر الأول «ليس من أهله الذين شملهم وعد النجاة»؛ `tafsirLabel` «تفسير الطبري، هود ٤٦».");
    const got = rowFields(r, "lib-gloss");
    expect(got.tafsir).toBeUndefined();
    expect(droppedRowFields(r, "lib-gloss", got)).toEqual(["tafsir"]);
  });
  it("an explicitly empty note is not given a later ref «هود» after Arabic punctuation", () => {
    for (const desc of ["`note` فارغ، ref «هود»", "`note` فارغ، `ref` «هود · ٤٥»", "`note`، ثم ref «هود»"]) {
      const r = row("x-3", "`lib-gloss` (مكتبة)", desc);
      const got = rowFields(r, "lib-gloss");
      expect(got.ref, desc).toMatch(/^هود/);
      expect(droppedRowFields(r, "lib-gloss", got), desc).toEqual([]);
    }
  });
});

describe("plan-from-scenes --write: a refused plan leaves the existing plan.json byte for byte", () => {
  // A fixed, committed QA fixture (not the owner's production 006, which the owner may correct at any time): two rows
  // whose text is written away from its field (bare `tafsir` then words then «…»; «…» (`note`، …)), and the existing
  // plan.json those rows produce once written correctly. The real planFromScenesFile(..., { write: true }) path runs.
  const FIXTURE = path.resolve(import.meta.dirname, "fixtures", "plan-dropped-fields", "906-dropped-fields");
  const prev = process.env.BAL_CHANNEL;
  const dirs: string[] = [];
  afterEach(async () => {
    if (prev === undefined) delete process.env.BAL_CHANNEL; else process.env.BAL_CHANNEL = prev;
    for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true });
  });
  const copy = async () => {
    process.env.BAL_CHANNEL = "dafatir-alzaman";
    const tmp = await mkdtemp(path.join(os.tmpdir(), "plan-dropped-"));
    dirs.push(tmp);
    const ep = path.join(tmp, "906-dropped-fields");
    await cp(FIXTURE, ep, { recursive: true });
    return ep;
  };
  const listing = async (ep: string) => (await readdir(ep)).sort();
  const NOW = "2026-12-07T00:00:00.000Z";

  it("--write throws naming the dropped fields; plan.json unchanged byte for byte, no file added (no backup)", async () => {
    const ep = await copy();
    const before = await readFile(path.join(ep, "plan.json"));
    const filesBefore = await listing(ep);
    const err = await planFromScenesFile(ep, { write: true, overwriteDesigned: true, now: NOW }).then(() => null, (e: Error) => e);
    expect(err?.message).toMatch(/لم تُكتب الخطة/);
    expect(err?.message).toMatch(/c1-s1: tafsir/);
    expect(err?.message).toMatch(/c1-s2: note/);
    expect((await readFile(path.join(ep, "plan.json"))).equals(before)).toBe(true);
    expect(await listing(ep)).toEqual(filesBefore);
  });

  it("control: the same fixture with the two rows written correctly passes and is written, so the dropped fields are the only refusal", async () => {
    const ep = await copy();
    const md = await readFile(path.join(ep, "scenes.md"), "utf8");
    const fixed = md.replace("tafsir السطر الأول «منها", "`tafsir` «منها")
      .replace("تعليق الهامش «فكيف نتعامل مع هذه الروايات؟» (`note`،", "تعليق الهامش `note` «فكيف نتعامل مع هذه الروايات؟» (");
    expect(fixed).not.toBe(md);
    await writeFile(path.join(ep, "scenes.md"), fixed);
    const dry = await planFromScenesFile(ep, { now: NOW });
    expect(dry.problems).toEqual([]);
    const r = await planFromScenesFile(ep, { write: true, overwriteDesigned: true, now: NOW });
    expect(r.written).toBe(true);
    // the committed plan.json is exactly what these corrected rows produce
    const props = (await import("node:fs/promises")).readFile(path.join(FIXTURE, "plan.json"), "utf8");
    const scenes = (JSON.parse(await props) as { chapters: { scenes: { id: string; props: Record<string, string> }[] }[] }).chapters.flatMap((c) => c.scenes);
    expect(scenes.find((s) => s.id === "c1-s1")?.props.tafsir).toBe("منها ما يُروى في الكتب القديمة");
    expect(scenes.find((s) => s.id === "c1-s2")?.props.note).toBe("فكيف نتعامل مع هذه الروايات؟");
  });
});
