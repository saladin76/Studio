import { describe, expect, it } from "vitest";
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
