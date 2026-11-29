import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyEditorFile, buildKhutwaDay, parseEditorFile, parseHadithDirective, parseScholarlySection, parseScriptSection, parseShortsSection,
} from "../src/editorial/applyEditorFile";
import { parseScript } from "../src/script/parse";
import { tanzilText } from "../src/quran/tanzil";

const FILE = `# بالإسلام · 021

## ١. العنوان النهائي

حين يتأخر الرد

## ٢. السكريبت النهائي من جهة التحرير

**النفس والسلوك · مفهوم.** نحو 1:00 من 120 كلمة.

### الرسالة

01. أرسل رسالته في الصباح، ولم يصله رد.

02. [قول: شاب | لماذا لم يرد؟]

03. هل تأخر الرد يعني شيئًا؟

### الآية

04. في سورة الحجرات توجيه إلى التحقق.

[آية: الحجرات ٦]

05. وفي سورة البقرة آية الدين.

[آية: البقرة ٢٨٢ (جزء)]

### الحديث

06. ومن دعاء النبي صلى الله عليه وسلم:

[حديث صحيح: صحيح مسلم ٧٧٠ | عائشة رضي الله عنها]

07. «اهْدِنِي لِمَا اخْتُلِفَ فِيهِ مِنَ الْحَقِّ بِإِذْنِكَ».

### خطوة اليوم

08. اسأل قبل أن تحكم.

09. ما الذي يجعل السؤال أسهل؟

## ٣. البحث والمصادر

- **01–03** موقف تمثيلي.

## ٤. تخيّل المشاهد

مقدمة المشاهد.

| الجمل | الفكرة | الصورة والحركة والانتقال |
|---|---|---|
| 01–03 | الرسالة | هاتف على طاولة. |
| 04–05 | الآية | بطاقة ساكنة. |

## ٥. حزمة النشر

### الوصف

وصف قصير.

### الفصول

تقديرات.

- 00:00 الرسالة
- 00:30 الآية

### الوسوم

#بالإسلام #التثبت

### نص الغلاف

**حين يتأخر**

### التعليق المثبّت

ما الذي يجعل السؤال أسهل؟

## ٦. الشورتس

### 1. الرسالة

- **الخطّاف · 01** أرسل رسالته في الصباح، ولم يصله رد.
- **الفكرة** الجمل 01–03 بالترتيب.
- **الخاتمة · 03** هل تأخر الرد يعني شيئًا؟

### 2. الخطوة

- **البداية** **08** اسأل قبل أن تحكم.
- **الفكرة** الجمل 08–09.
- **الخاتمة** **09** ما الذي يجعل السؤال أسهل؟

## ٧. قائمة النطق

التَّثَبُّتُ.

## ٨. بنود للمراجعة العلمية

| الدليل | حالة العرض |
|---|---|
| [الحجرات ٦](https://quran.com/49/6) | آية للعرض |

- **الآية:** الحجرات ٦ تظهر كاملة. [الحجرات ٦](https://quran.com/49/6)
- البقرة ٢٨٢ جزء يحدده المراجع.
`;

const setup = (name = "بالإسلام-021.md", text = FILE) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "editor-apply-"));
  mkdirSync(path.join(root, "channels", "balislam", "episodes"), { recursive: true });
  const file = path.join(root, name);
  writeFileSync(file, text);
  return { root, file, channelsRoot: path.join(root, "channels") };
};
const opts = (file: string, channelsRoot: string, verse = tanzilText) =>
  ({ channel: "balislam", file, channelsRoot, slug: "test-ep", appliedOn: "٢٨ نوفمبر", write: true, verse });

describe("editor-apply: تقسيم ملف المحرر", () => {
  it("يقرأ الأقسام الثمانية والعنوان", () => {
    const ef = parseEditorFile(FILE);
    expect(ef.title).toBe("حين يتأخر الرد");
    expect([...ef.sections.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("يرفض ملفًا ينقصه قسم", () => {
    expect(() => parseEditorFile(FILE.replace(/## ٧\. قائمة النطق[\s\S]*?(?=## ٨)/, ""))).toThrow(/القسم ٧/);
  });
  it("جمل المشاهد والعلامات بأنواعها", () => {
    const s = parseScriptSection(parseEditorFile(FILE).sections.get(2)!);
    expect(s.groups.map((g) => g.title)).toEqual(["الرسالة", "الآية", "الحديث", "خطوة اليوم"]);
    expect(s.groups[0]!.items.map((i) => i.kind)).toEqual(["sentence", "speech", "sentence"]);
    expect(s.groups[1]!.items.filter((i) => i.kind === "ayah").map((i) => (i as { ref: string }).ref)).toEqual(["الحجرات 6", "البقرة 282"]);
  });
  it("صيغ الحديث الأربع", () => {
    expect(parseHadithDirective("[حديث صحيح: صحيح مسلم ٧٧٠ | عائشة رضي الله عنها]")).toMatchObject({ ref: "صحيح مسلم 770", grade: "صحيح", narrator: "عائشة رضي الله عنها" });
    expect(parseHadithDirective("[حديث حسن صحيح عند الترمذي: سنن الترمذي ٨٠٦ | أبو ذر رضي الله عنه]")).toMatchObject({ ref: "سنن الترمذي 806", grade: "حسن صحيح" });
    expect(parseHadithDirective("[حديث: البخاري ٢٤٤٢؛ موضع الشاهد؛ صحيح]")).toMatchObject({ ref: "البخاري 2442", grade: "صحيح", note: "موضع الشاهد" });
    expect(parseHadithDirective("[حديث: صحيح البخاري ١، عمر بن الخطاب رضي الله عنه، صحيح، صدر الحديث]")).toMatchObject({ ref: "صحيح البخاري 1", grade: "صحيح", narrator: "عمر بن الخطاب رضي الله عنه", note: "صدر الحديث" });
  });
  it("الشورتس: الخطّاف علامة خطاف، والبداية لا", () => {
    const sp = parseShortsSection(parseEditorFile(FILE).sections.get(6)!);
    expect(sp.map((s) => [s.start, s.end, s.hookMarked])).toEqual([[1, 3, true], [8, 9, false]]);
  });
  it("بنود المراجعة: جدول الأدلة بند، وكل نقطة بند", () => {
    const items = parseScholarlySection(parseEditorFile(FILE).sections.get(8)!);
    expect(items.map((i) => i.label)).toEqual(["الأدلة الظاهرة وحالة عرضها", "الآية", "البقرة ٢٨٢ جزء يحدده المراجع"]);
  });
});

describe("editor-apply: الكتابة", () => {
  it("سكريبت يقرؤه المحلل: كلام المحرر بحروفه، والخطوة والاستشهادات", () => {
    const { file, channelsRoot } = setup();
    const r = applyEditorFile(opts(file, channelsRoot));
    const script = readFileSync(path.join(r.dir, "script.md"), "utf8");
    const p = parseScript(script);
    expect(p.frontmatter).toMatchObject({ title: "حين يتأخر الرد", status: "مسودة", type: "مفهوم", series: "psychology", episode: "021" });
    const narr = p.chapters.flatMap((c) => c.blocks).filter((b) => b.kind === "narration").map((b) => (b as { text: string }).text).join(" ");
    for (const t of ["أرسل رسالته في الصباح، ولم يصله رد.", "هل تأخر الرد يعني شيئًا؟", "«اهْدِنِي لِمَا اخْتُلِفَ فِيهِ مِنَ الْحَقِّ بِإِذْنِكَ»."]) expect(narr).toContain(t);
    expect(script).toContain("[قول: شاب | لماذا لم يرد؟]");
    expect(script).toContain("[حديث: صحيح مسلم 770 |  | عائشة رضي الله عنها]");
    expect(p.citations.map((c) => c.fields[0])).toEqual(["الحجرات 6", "البقرة 282", "صحيح مسلم 770"]);
    expect(p.practicalStep?.text).toBe("اسأل قبل أن تحكم. ما الذي يجعل السؤال أسهل؟ سؤال التعليقات: ما الذي يجعل السؤال أسهل؟");
    const draft = JSON.parse(readFileSync(path.join(r.dir, "publish.draft.json"), "utf8"));
    expect(draft.shorts[0]).toMatchObject({ from: "«أرسل رسالته في الصباح، ولم يصله رد.» … «هل تأخر الرد يعني شيئًا؟»", hook: "line" });
    expect(draft.shorts[1]).toMatchObject({ closingQuestion: "comment" });
    expect(draft.shorts[1].hook).toBeUndefined();
    expect(draft.long.thumbnailTexts).toEqual(["حين يتأخر"]);
    expect(readFileSync(path.join(r.dir, "scenes.md"), "utf8")).toContain("| 01–03 | الرسالة | هاتف على طاولة. | بالكلمات وحدها |");
    expect(readFileSync(path.join(r.dir, "pronunciation-list.md"), "utf8")).toMatch(/لا يُولَّد منها tashkeel\.md آليًا[\s\S]*pron-request/);
  });

  it("حتمي: التطبيق مرتين يعطي الملفات نفسها بايتًا ببايت", () => {
    const { file, channelsRoot } = setup();
    const a = applyEditorFile(opts(file, channelsRoot));
    const b = applyEditorFile({ ...opts(file, channelsRoot), slug: undefined });
    expect(b.created).toBe(false);
    expect(b.files).toEqual(a.files);
  });

  it("اسم ملف ونص NFD يعاملان كـ NFC", () => {
    const nfd = setup("بالإسلام-021.md".normalize("NFD"), FILE.normalize("NFD"));
    const nfcRun = setup();
    const a = applyEditorFile(opts(nfd.file, nfd.channelsRoot));
    const b = applyEditorFile(opts(nfcRun.file, nfcRun.channelsRoot));
    expect(a.episode).toBe("021");
    expect(a.files["script.md"]).toBe(b.files["script.md"]);
  });

  it("الآية: النص من مصدر Tanzil وحده، والجزء والمرجع المجهول بلا نص", () => {
    const { file, channelsRoot } = setup();
    const r = applyEditorFile(opts(file, channelsRoot));
    const ayahs = [...r.files["script.md"]!.matchAll(/^\[آية: ([^|\]]+?)(?: \| (.+))?\]$/gm)];
    expect(ayahs.map((m) => m[1])).toEqual(["الحجرات 6", "البقرة 282"]);
    expect(ayahs[0]![2]).toBe(tanzilText("الحجرات 6"));
    expect(ayahs[1]![2]).toBeUndefined();
    expect(r.missingVerses).toEqual(["البقرة ٢٨٢ (جزء)"]);
    // بلا مصدر (lookup يعيد null) لا يُكتب نص آية أبدًا
    const z = setup();
    const r2 = applyEditorFile(opts(z.file, z.channelsRoot, () => null));
    expect(r2.files["script.md"]).not.toMatch(/^\[آية: [^\]]*\|/m);
    expect(r2.missingVerses).toHaveLength(2);
  });

  it("حلقة غير موجودة بلا --slug مرفوضة", () => {
    const { file, channelsRoot } = setup();
    expect(() => applyEditorFile({ ...opts(file, channelsRoot), slug: undefined })).toThrow(/--slug/);
  });
});

describe("خطوة اليوم", () => {
  it("يوم بالحديث والآية من Tanzil", () => {
    const raw = `# خطوة اليوم · رمضان ١٤٤٨ · ٢٨\n\n## العنوان على الشاشة\n\nما الذي تطمئن إليه حين تدعو؟\n\n**المدة:** نحو ٢٥ ثانية.\n\n## السكريبت\n\nفي سورة البقرة ما يطمئن الداعي.\n\n[آية: البقرة ١٨٦]\n\n[حديث صحيح: صحيح مسلم ٤٠٨ | أبو هريرة رضي الله عنه]\n\n## تخيّل المشهد\n\nبطاقة.\n\n## الدليل والمراجعة العلمية\n\n- [البقرة ١٨٦](https://quran.com/2/186) · آية.\n\n## النشر\n\nعنوان\n`;
    const d = buildKhutwaDay(raw, "day-28.md", "٢٨ نوفمبر", tanzilText);
    expect(d.day).toBe(28);
    expect(d.text).toContain(`[آية: البقرة 186 | ${tanzilText("البقرة 186")}]`);
    expect(d.text).toContain("[حديث: صحيح مسلم 408 |  | أبو هريرة رضي الله عنه]");
    expect(d.scholarly.sources).toEqual(["[البقرة ١٨٦](https://quran.com/2/186)"]);
  });
});
