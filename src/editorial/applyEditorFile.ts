/**
 * تطبيق ملف محرر المحتوى على حلقة (أداة، ٢٩ نوفمبر؛ قرار المالك: المحرر يملك كل المحتوى المكتوب، ونحن نطبّق ملفاته كما هي).
 *
 *   npx bal -c <القناة> editor-apply <ملف المحرر> [--episode NNN] [--slug …] [--write]
 *
 * ملف المحرر بأقسام ثابتة: ١ العنوان النهائي، ٢ السكريبت النهائي، ٣ البحث والمصادر، ٤ تخيّل المشاهد، ٥ حزمة النشر،
 * ٦ الشورتس، ٧ قائمة النطق، ٨ بنود للمراجعة العلمية. التقسيم حتمي (النص نفسه يعطي الملفات نفسها بايتًا ببايت):
 *
 * - script.md: الترويسة بقالب القناة (`status: "مسودة"`)، وجمل المحرر كما هي بلا أرقامها، كل جملة في سطر، وجمل المشهد
 *   الواحد («### عنوان» عند المحرر) فقرة واحدة تحت تعليق باسم المشهد ومدى جمله. لا يُغيَّر حرف من كلام المحرر؛ الذي يتغيّر
 *   الصيغة وحدها: `[آية: البقرة ٤٢]` ← `[آية: البقرة 42 | نص Tanzil]` (النص من `assets/quran/tanzil-uthmani.txt` بالمرجع
 *   نفسه، ولا يُكتب نص آية من غيره أبدًا؛ «(جزء)» أو مرجع لا يُقرأ يبقى بلا نص مع تعليق للمالك)، و`[حديث صحيح: المصدر | الراوي]`
 *   وأخواتها ← `[حديث: المصدر |  | الراوي]` (نص الحديث يبقى حيث كتبه المحرر في كلام الراوي)، و`[قول: …]` كما هو (D250).
 *   ثم «## الاستشهادات» من علامات الآيات والأحاديث، و«## الخطوة العملية» من مشهد «خطوة…» إن وُجد وسؤال التعليقات المثبّت.
 * - research.md (القسم ٣ كما هو)، scenes.md (القسم ٤ جدولًا، وكل صف «بالكلمات وحدها» إذ لا قالب معتمد لهذا الشكل بعد، D228)،
 *   publish.draft.json (القسم ٥، والشورتس من ٦ بصيغة D241 للمسودات: `from` بجملتي البداية والنهاية، و`hook: "line"` حين
 *   علّم المحرر أول جملة «الخطّاف»، و`closingQuestion: "comment"` حين يختم الشورت بسؤال التعليقات)، pronunciation-list.md
 *   (القسم ٧ كما هو؛ tashkeel.md لا يُولَّد منه أبدًا، بل بتبادل D254)، scholarly-items.md (القسم ٨ كما هو، ومنه دفعات
 *   المراجعة العلمية).
 * - مرور المحرر يُسجَّل (`editor-review.json`، كما يفعل `bal editor-pass`) لأن المحرر كاتب هذه النصوص؛ ولا يُكرر إن لم يتغيّر السكريبت.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

export const EDITOR_SECTIONS = ["العنوان النهائي", "السكريبت النهائي", "البحث والمصادر", "تخيّل المشاهد", "حزمة النشر", "الشورتس", "قائمة النطق", "بنود للمراجعة العلمية"] as const;
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
export const toArabicDigits = (n: number | string) => String(n).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]!);
export const nfc = (s: string) => s.normalize("NFC");
const pad2 = (n: number) => String(n).padStart(2, "0");

export type EditorFile = { heading: string; title: string; sections: Map<number, string> };

/** يقسم ملف المحرر إلى أقسامه بأرقامها (١…٨)؛ الأسماء والنص يُطبَّعان NFC أولًا */
export const parseEditorFile = (raw: string): EditorFile => {
  const text = nfc(raw).replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const sections = new Map<number, string>();
  let heading = "";
  let cur: number | null = null;
  let buf: string[] = [];
  const flush = () => { if (cur !== null) sections.set(cur, buf.join("\n").trim()); buf = []; };
  for (const l of lines) {
    const h1 = /^#\s+(.+)$/.exec(l);
    if (h1 && !heading) { heading = h1[1]!.trim(); continue; }
    const h2 = /^##\s+([٠-٩0-9]+)\s*[.\-–·]\s*(.+)$/.exec(l);
    if (h2) {
      flush();
      cur = Number(toLatin(h2[1]!));
      continue;
    }
    if (cur !== null) buf.push(l);
  }
  flush();
  const title = (sections.get(1) ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
  for (let n = 1; n <= 8; n++) if (!sections.has(n)) throw new Error(`ملف المحرر بلا القسم ${toArabicDigits(n)} «${EDITOR_SECTIONS[n - 1]}».`);
  if (!title) throw new Error("ملف المحرر بلا عنوان نهائي (القسم ١).");
  return { heading, title, sections };
};

// ———————————————————— السكريبت ————————————————————

export type AyahItem = { kind: "ayah"; raw: string; editorRef: string; ref: string; partial: boolean };
export type HadithItem = { kind: "hadith"; raw: string; ref: string; grade: string; narrator?: string; note?: string };
export type ScriptItem =
  | { kind: "sentence"; n: number; text: string }
  | { kind: "speech"; n: number; raw: string }
  | AyahItem
  | HadithItem;
export type ScriptGroup = { title: string; items: ScriptItem[] };
export type EditorScript = { intro: string[]; groups: ScriptGroup[] };

const GRADE_WORDS = /(حسن صحيح|صحيح|حسن)/;

/** «البقرة ٢٨٢ (جزء)» ← المرجع بأرقام لاتينية ونطاق بشرطة */
export const parseAyahDirective = (raw: string): AyahItem => {
  const editorRef = raw.replace(/^\[\s*آية\s*:\s*/, "").replace(/\]\s*$/, "").trim();
  const partial = /\(\s*جزء\s*\)/.test(editorRef);
  const ref = toLatin(editorRef.replace(/\(\s*جزء\s*\)/g, "")).replace(/\s*[–—]\s*/g, "-").replace(/\s+/g, " ").trim();
  return { kind: "ayah", raw, editorRef, ref, partial };
};

/**
 * صيغ المحرر للحديث: «[حديث صحيح: المصدر | الراوي]»، «[حديث حسن صحيح عند الترمذي: المصدر | الراوي]»،
 * «[حديث: المصدر؛ موضع الشاهد؛ صحيح]»، «[حديث: المصدر، الراوي، صحيح، ملاحظة]».
 */
export const parseHadithDirective = (raw: string): HadithItem => {
  const m = /^\[\s*حديث([^:]*):\s*(.+?)\s*\]$/.exec(raw.trim());
  if (!m) throw new Error(`علامة حديث لا تُقرأ: ${raw}`);
  const label = m[1]!.trim();
  const body = m[2]!;
  let ref = "", grade = "", narrator: string | undefined, note: string | undefined;
  if (label) {
    grade = GRADE_WORDS.exec(label)?.[1] ?? "";
    const [r = "", n] = body.split("|").map((s) => s.trim());
    ref = r; narrator = n || undefined;
  } else if (body.includes("؛")) {
    const parts = body.split("؛").map((s) => s.trim()).filter(Boolean);
    ref = parts[0] ?? "";
    const gi = parts.findIndex((p, i) => i > 0 && GRADE_WORDS.test(p));
    grade = gi > 0 ? parts[gi]! : "";
    const rest = parts.slice(1).filter((_, i) => i + 1 !== gi);
    note = rest.join("؛ ") || undefined;
  } else if (body.includes("|")) {
    const [r = "", n] = body.split("|").map((s) => s.trim());
    ref = r; narrator = n || undefined;
  } else {
    const parts = body.split("،").map((s) => s.trim()).filter(Boolean);
    ref = parts[0] ?? "";
    const gi = parts.findIndex((p, i) => i > 0 && /^(حسن صحيح|صحيح|حسن)$/.test(p));
    if (gi > 1) narrator = parts.slice(1, gi).join("، ");
    grade = gi > 0 ? parts[gi]! : "";
    note = (gi > 0 ? parts.slice(gi + 1) : parts.slice(1)).join("، ") || undefined;
  }
  return { kind: "hadith", raw, ref: toLatin(ref).replace(/\s+/g, " ").trim(), grade, ...(narrator ? { narrator } : {}), ...(note ? { note } : {}) };
};

/** القسم ٢: مقدمة المحرر (للتعليق)، ثم المشاهد بجملها المرقمة وعلاماتها */
export const parseScriptSection = (body: string): EditorScript => {
  const intro: string[] = [];
  const groups: ScriptGroup[] = [];
  let g: ScriptGroup | null = null;
  const ensure = () => (g ??= (groups.push({ title: "", items: [] }), groups.at(-1)!));
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    const h = /^#{3,6}\s+(.+)$/.exec(l);
    if (h) { g = { title: h[1]!.trim(), items: [] }; groups.push(g); continue; }
    const num = /^([0-9٠-٩]{1,3})[.)]\s+(.+)$/.exec(l);
    if (num) {
      const n = Number(toLatin(num[1]!));
      const t = num[2]!.trim();
      if (/^\[\s*قول\s*:/.test(t)) ensure().items.push({ kind: "speech", n, raw: t });
      else ensure().items.push({ kind: "sentence", n, text: t });
      continue;
    }
    if (/^\[\s*آية\s*:/.test(l)) { ensure().items.push(parseAyahDirective(l)); continue; }
    if (/^\[\s*حديث/.test(l)) { ensure().items.push(parseHadithDirective(l)); continue; }
    if (!groups.length) { intro.push(l); continue; }
    throw new Error(`سطر في السكريبت لا يُعرف نوعه (ليس جملة مرقمة ولا علامة ولا عنوان مشهد): «${l.slice(0, 60)}»`);
  }
  return { intro, groups };
};

export type VerseLookup = (ref: string) => string | null;

const range = (items: ScriptItem[]) => {
  const ns = items.flatMap((i) => (i.kind === "sentence" || i.kind === "speech" ? [i.n] : []));
  return ns.length ? (ns[0] === ns.at(-1) ? pad2(ns[0]!) : `${pad2(ns[0]!)}–${pad2(ns.at(-1)!)}`) : "";
};

export type ScriptMeta = {
  channel: string; episode: string; title: string; sourceName: string; appliedOn: string;
  frontmatter: Record<string, unknown>;
  pinnedComment?: string; links: string[];
};
export type ScriptBuild = { text: string; missingVerses: string[]; hadiths: HadithItem[]; ayahs: AyahItem[] };

const sunnahLink = (ref: string, links: string[]): string | undefined => {
  const num = /(\d+)/.exec(ref)?.[1];
  if (!num) return undefined;
  const book = /مسلم/.test(ref) ? "muslim" : /البخاري/.test(ref) ? "bukhari" : /الترمذي/.test(ref) ? "tirmidhi" : /أبو داود|أبي داود/.test(ref) ? "abudawud" : /الموطأ|مالك/.test(ref) ? "malik" : null;
  if (!book) return undefined;
  return links.find((u) => new RegExp(`sunnah\\.com/${book}:${num}[a-z]?(?![0-9])`).test(u));
};

/** السكريبت بصيغة المستودع من القسم ٢ */
export const buildScript = (parsed: EditorScript, meta: ScriptMeta, verse: VerseLookup): ScriptBuild => {
  const fm = stringifyYaml(meta.frontmatter, { lineWidth: 0, defaultStringType: "QUOTE_DOUBLE", defaultKeyType: "PLAIN" }).trim();
  const out: string[] = ["---", fm, "---", ""];
  out.push("<!--");
  out.push(`نسخة محرر المحتوى (${meta.sourceName}، ${meta.appliedOn}) طُبّقت كما هي بأداة editor-apply (src/editorial/applyEditorFile.ts): كلام المحرر بحروفه، والذي تغيّر الصيغة وحدها.`);
  out.push("أرقام جمل المحرر محذوفة من النص ومذكورة في تعليق كل مشهد (المدى نفسه في research.md وscenes.md والشورتس وبنود المراجعة).");
  out.push("نص كل آية من Tanzil (assets/quran/tanzil-uthmani.txt) بمرجع المحرر نفسه، ولا يُكتب نص آية من غيره؛ والراوي لا يتلو (D237).");
  out.push("حالة «مسودة»: لا صوت ولا رندر قبل المراجعة العلمية بطبقتيها واعتماد المالك (D234).");
  for (const l of parsed.intro) out.push(`مقدمة المحرر: ${l.replace(/--/g, "—")}`);
  out.push("-->", "");
  const missing: string[] = [];
  const hadiths: HadithItem[] = [];
  const ayahs: AyahItem[] = [];
  parsed.groups.forEach((g, gi) => {
    out.push(`<!-- المشهد ${toArabicDigits(gi + 1)}: ${g.title.replace(/--/g, "—")}${range(g.items) ? ` (جمل المحرر ${range(g.items)})` : ""} -->`);
    let inPara = false;
    const block = (lines: string[]) => { if (inPara) out.push(""); out.push(...lines, ""); inPara = false; };
    for (const it of g.items) {
      if (it.kind === "sentence") { out.push(it.text); inPara = true; }
      else if (it.kind === "speech") block([it.raw]);
      else if (it.kind === "ayah") {
        ayahs.push(it);
        const t = it.partial ? null : verse(it.ref);
        if (t) block([`[آية: ${it.ref} | ${t}]`]);
        else {
          missing.push(it.editorRef);
          block([`<!-- آية بلا نص: «${it.editorRef}»${it.partial ? " — حدّ الجزء يحدده المالك أو المراجع العلمي (D222)" : " — المرجع لا يُقرأ في Tanzil"}؛ لا يُكتب نصها من الذاكرة -->`, `[آية: ${it.ref}]`]);
        }
      } else {
        hadiths.push(it);
        const note = [it.grade && `درجته عند المحرر: ${it.grade}`, it.note].filter(Boolean).join("؛ ");
        block([...(note ? [`<!-- حديث: ${note.replace(/--/g, "—")} -->`] : []), it.narrator ? `[حديث: ${it.ref} |  | ${it.narrator}]` : `[حديث: ${it.ref}]`]);
      }
    }
    if (inPara) out.push("");
  });
  out.push("## الاستشهادات", "");
  const seen = new Set<string>();
  for (const a of ayahs) {
    if (seen.has(`a:${a.ref}`)) continue;
    seen.add(`a:${a.ref}`);
    const status = a.partial ? "جزء: حدّه للمالك أو المراجع (D222)" : "نص على الشاشة من Tanzil بلا تلاوة، والراوي مستمر (D237)";
    out.push(meta.channel === "dafatir-alzaman" ? `- آية | ${a.ref} | ثابت | ${status}` : `- آية | ${a.ref} | ${status}`);
  }
  for (const h of hadiths) {
    if (seen.has(`h:${h.ref}`)) continue;
    seen.add(`h:${h.ref}`);
    const link = sunnahLink(h.ref, meta.links);
    const parts = [`- حديث | ${h.ref} | ${h.grade || "بلا درجة في ملف المحرر"}`];
    parts.push(`تحقق: ${link ? `${link} ` : ""}(من ملف المحرر${h.narrator ? `، عن ${h.narrator}` : ""}${h.note ? `، ${h.note}` : ""}؛ يقابله المراجع العلمي)`);
    out.push(parts.join(" | "));
  }
  out.push("", "## الخطوة العملية", "");
  const stepGroup = parsed.groups.find((g) => /^خطوة/.test(g.title));
  const step = stepGroup ? stepGroup.items.flatMap((i) => (i.kind === "sentence" ? [i.text] : [])).join(" ") : "";
  const q = meta.pinnedComment ? `سؤال التعليقات: ${meta.pinnedComment}` : "";
  out.push([step, q].filter(Boolean).join(" ") || "—", "");
  return { text: out.join("\n").replace(/\n{3,}/g, "\n\n"), missingVerses: missing, hadiths, ayahs };
};

/** جمل الراوي بأرقام المحرر (لقص الشورتس) */
export const sentenceMap = (parsed: EditorScript) => {
  const m = new Map<number, { text?: string; speech?: string }>();
  for (const g of parsed.groups) for (const it of g.items) {
    if (it.kind === "sentence") m.set(it.n, { text: it.text });
    if (it.kind === "speech") m.set(it.n, { speech: it.raw });
  }
  return m;
};

// ———————————————————— المشاهد والبحث ————————————————————

export type SceneRow = { range: string; idea: string; picture: string };
/** القسم ٤: جدول «الجمل | الفكرة | الصورة» أو قائمة «- **01–04 — العنوان.** الوصف» */
export const parseScenesSection = (body: string): { intro: string[]; rows: SceneRow[] } => {
  const intro: string[] = [];
  const rows: SceneRow[] = [];
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("|")) {
      const cells = l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c)) || /^الجمل$/.test(cells[0] ?? "")) continue;
      rows.push({ range: toLatin(cells[0] ?? ""), idea: cells[1] ?? "", picture: cells.slice(2).join(" | ") });
      continue;
    }
    const b = /^-\s+\*\*([0-9٠-٩]{1,3}(?:\s*[–-]\s*[0-9٠-٩]{1,3})?)\s*[—·:-]\s*(.+?)\*\*\s*(.*)$/.exec(l);
    if (b) { rows.push({ range: toLatin(b[1]!).replace(/\s*[-–]\s*/, "–"), idea: b[2]!.replace(/[.:]\s*$/, "").trim(), picture: b[3]!.trim() }); continue; }
    if (rows.length) throw new Error(`سطر في تخيّل المشاهد بعد الجدول لا يُقرأ: «${l.slice(0, 60)}»`);
    intro.push(l);
  }
  return { intro, rows };
};

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export const buildScenes = (title: string, sourceName: string, s: { intro: string[]; rows: SceneRow[] }) => [
  `# تخيّل المشاهد: ${title}`,
  "",
  `> من نسخة محرر المحتوى (${sourceName}، القسم ٤) كما هي. لا قالب معتمد لهذا الشكل بعد (D228)، فكل صف «بالكلمات وحدها»: لا لقطة من المكتبة ولا رسم آلي قبل أن يُصمَّم نموذجه ويعتمده المالك (القاعدة الثالثة). المدى أرقام جمل المحرر كما في تعليقات script.md.`,
  "",
  ...s.intro.flatMap((l) => [l, ""]),
  "| الجمل | الفكرة | الصورة والحركة والانتقال | اللقطة |",
  "|---|---|---|---|",
  ...s.rows.map((r) => `| ${cell(r.range)} | ${cell(r.idea)} | ${cell(r.picture)} | بالكلمات وحدها |`),
  "",
].join("\n");

export const buildResearch = (title: string, sourceName: string, body: string) =>
  `# البحث والمصادر: ${title}\n\n> من نسخة محرر المحتوى (${sourceName}، القسم ٣) كما هي: كل معلومة في السكريبت مربوطة هنا بمصدرها بمدى جمل المحرر.\n\n${body.trim()}\n`;

export const buildPronunciation = (title: string, sourceName: string, body: string) => [
  `# قائمة النطق: ${title}`,
  "",
  `> من نسخة محرر المحتوى (${sourceName}، القسم ٧) كما كتبها. **لا يُولَّد منها tashkeel.md آليًا:** تشكيل الحلقة يمر بتبادل ملفات النطق (D254: \`npx bal -c <القناة> pron-request <الحلقة>\` ثم \`pron-import\`) بمعيار المالك المعتمد: تشكيل انتقائي (الأسلوب «ج»: ما يغيّر النطق أو يزيل اللبس، الشدة والمبني للمجهول والأعلام والأماكن وحركات الوصل، والكلمة الصعبة كاملة) مع ضبط الوقف آخر الجملة (السكون حيث يقتضيه، والتاء المربوطة هاءً، وتنوين الفتح ألفًا). المرجع: \`~/Desktop/للمراجعة/تجربة-التشكيل/مرجع-التشكيل-لكلاود.md\`. هذه القائمة مدخل لذلك الطلب لا بديل عنه.`,
  "",
  body.trim(),
  "",
].join("\n");

export const buildScholarly = (title: string, sourceName: string, body: string) =>
  `# بنود للمراجعة العلمية: ${title}\n\n> من نسخة محرر المحتوى (${sourceName}، القسم ٨) كما هي. نُقلت بنودها إلى دفعات المراجعة العلمية (review/README.md)، ولا يُولَّد صوت قبل ردّ المراجع والمدقق.\n\n${body.trim()}\n`;

// ———————————————————— حزمة النشر والشورتس ————————————————————

const subsections = (body: string) => {
  const m = new Map<string, string>();
  let cur = "";
  let buf: string[] = [];
  const flush = () => { if (cur) m.set(cur, buf.join("\n").trim()); buf = []; };
  for (const l of body.split("\n")) {
    const h = /^###\s+(.+)$/.exec(l.trim());
    if (h) { flush(); cur = h[1]!.trim(); continue; }
    buf.push(l);
  }
  flush();
  return m;
};
const unbold = (s: string) => s.replace(/\*\*/g, "").trim();

export type DraftShort = { title: string; from: string; hook?: "line"; closingQuestion?: "comment"; editorCut: string };
export type ShortSpec = { title: string; start: number; end: number; hookMarked: boolean; raw: string };

/** القسم ٦: «### N. العنوان» ثم البداية/الخطّاف بجملتها، والفكرة بمداها، والخاتمة بجملتها */
export const parseShortsSection = (body: string): ShortSpec[] => {
  const out: ShortSpec[] = [];
  const blocks = body.split(/\n(?=###\s)/).filter((b) => /^###\s/.test(b.trim()));
  for (const b of blocks) {
    const lines = b.trim().split("\n");
    const title = lines[0]!.replace(/^###\s+/, "").replace(/^[0-9٠-٩]+\s*[.)]\s*/, "").trim();
    const num = (label: RegExp) => {
      const l = lines.find((x) => label.test(x));
      if (!l) return null;
      const m = /(?:\*\*\s*|·\s*|\()\s*([0-9٠-٩]{1,3})\s*(?:\*\*|\)|\s)/.exec(l.replace(label, "")) ?? /([0-9٠-٩]{1,3})/.exec(l.replace(label, ""));
      return m ? Number(toLatin(m[1]!)) : null;
    };
    const startLabel = /^-\s*\*\*\s*(البداية|الخطّاف|الخطاف)/;
    const start = num(startLabel);
    const end = num(/^-\s*\*\*\s*الخاتمة/);
    const idea = lines.find((x) => /^-\s*\*\*\s*الفكرة/.test(x)) ?? "";
    const r = /([0-9٠-٩]{1,3})\s*[–-]\s*([0-9٠-٩]{1,3})/.exec(idea);
    const s = start ?? (r ? Number(toLatin(r[1]!)) : null);
    const e = end ?? (r ? Number(toLatin(r[2]!)) : null);
    if (s === null || e === null) throw new Error(`شورت «${title}» بلا جملتي بداية ونهاية.`);
    const hookMarked = lines.some((x) => /^-\s*\*\*\s*(الخطّاف|الخطاف)/.test(x));
    out.push({ title, start: s, end: e, hookMarked, raw: b.trim() });
  }
  return out;
};

export const draftShorts = (specs: ShortSpec[], parsed: EditorScript): { shorts: DraftShort[]; problems: string[] } => {
  const sm = sentenceMap(parsed);
  const narr = [...sm.entries()].filter(([, v]) => v.text).map(([n]) => n);
  const lastN = narr.at(-1);
  const problems: string[] = [];
  const shorts = specs.map((s) => {
    const a = sm.get(s.start), b = sm.get(s.end);
    if (!a?.text) problems.push(`الشورت «${s.title}»: جملة البداية ${pad2(s.start)} ${a?.speech ? "قول شخصية لا جملة راوٍ" : "غير موجودة"}.`);
    if (!b?.text) problems.push(`الشورت «${s.title}»: جملة الخاتمة ${pad2(s.end)} ${b?.speech ? "قول شخصية لا جملة راوٍ" : "غير موجودة"}.`);
    const at = a?.text ?? a?.speech ?? "", bt = b?.text ?? b?.speech ?? "";
    const isQ = /[؟?]\s*$/.test(at);
    return {
      title: s.title,
      from: `«${at}» … «${bt}»`,
      ...(s.hookMarked && !isQ ? { hook: "line" as const } : {}),
      ...(s.end === lastN && /[؟?]\s*$/.test(bt) ? { closingQuestion: "comment" as const } : {}),
      editorCut: `جمل المحرر ${pad2(s.start)}–${pad2(s.end)}`,
    };
  });
  return { shorts, problems };
};

export const buildPublishDraft = (title: string, sourceName: string, body: string, shorts: DraftShort[]) => {
  const sub = subsections(body);
  const desc = sub.get("الوصف") ?? "";
  const chaptersRaw = (sub.get("الفصول") ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const chapters = chaptersRaw.flatMap((l) => { const m = /^-?\s*([0-9]{1,2}:[0-9]{2})\s+(.+)$/.exec(l); return m ? [{ at: m[1]!, title: m[2]!.trim() }] : []; });
  const chaptersNote = chaptersRaw.filter((l) => !/^-?\s*[0-9]{1,2}:[0-9]{2}\s/.test(l)).join(" ");
  const tagsLine = (sub.get("الوسوم") ?? "").trim();
  const [hashPart = "", wordPart = ""] = tagsLine.split("·").map((s) => s.trim());
  const hashtags = hashPart.split(/\s+/).filter((t) => t.startsWith("#"));
  const tags = wordPart.replace(/[.]$/, "").split("،").map((s) => s.trim()).filter(Boolean);
  const cover = unbold(sub.get("نص الغلاف") ?? "");
  const pinned = (sub.get("التعليق المثبّت") ?? sub.get("التعليق المثبت") ?? "").trim();
  const en = sub.get("English");
  let english: { title: string; description: string } | undefined;
  if (en) {
    const parts = en.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    english = { title: unbold(parts[0] ?? ""), description: parts.slice(1).join("\n\n") };
  }
  const known = new Set(["الوصف", "الفصول", "الوسوم", "نص الغلاف", "التعليق المثبّت", "التعليق المثبت", "English"]);
  const extra = [...sub.entries()].filter(([k]) => !known.has(k));
  return {
    version: 1,
    status: "مسودة",
    source: `محرر المحتوى: ${sourceName} (القسمان ٥ و٦)`,
    long: {
      titles: [{ text: title, angle: "العنوان النهائي (محرر المحتوى)" }],
      description: [desc, "{{الفصول}}", hashtags.join(" ")].filter(Boolean).join("\n\n"),
      chapters,
      ...(chaptersNote ? { chaptersNote } : {}),
      tags,
      hashtags,
      pinnedComment: pinned,
      thumbnailTexts: cover ? [cover] : [],
      ...(english ? { english } : {}),
      ...(extra.length ? { editorExtra: Object.fromEntries(extra) } : {}),
    },
    shorts,
  };
};

// ———————————————————— بنود المراجعة العلمية ————————————————————

export type ScholarlyItem = { label: string; text: string; sources: string[] };
const linksIn = (s: string) => [...s.matchAll(/\[([^\]]+)\]\(<?([^)>\s]+)>?\)/g)].map((m) => `[${m[1]}](${m[2]})`);
/** القسم ٨: جدول الأدلة (بند واحد) ثم كل نقطة بند */
export const parseScholarlySection = (body: string): ScholarlyItem[] => {
  const items: ScholarlyItem[] = [];
  const table = body.split("\n").filter((l) => l.trim().startsWith("|"));
  const rows = table.slice(2).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  if (rows.length) items.push({ label: "الأدلة الظاهرة وحالة عرضها", text: rows.map((r) => `${r[0]} — ${r.slice(1).join(" — ")}`).join("\n"), sources: rows.flatMap((r) => linksIn(r[0] ?? "")) });
  for (const l of body.split("\n")) {
    const m = /^-\s+(.+)$/.exec(l.trim());
    if (!m) continue;
    const t = m[1]!.trim();
    const bold = /^\*\*(.+?)\*\*\s*:?\s*/.exec(t);
    const label = bold ? bold[1]!.replace(/[:：]\s*$/, "").trim() : t.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").split(/[.،؛]/)[0]!.slice(0, 70).trim();
    items.push({ label, text: t, sources: linksIn(t) });
  }
  return items;
};

// ———————————————————— الكتابة ————————————————————

export type ApplyOptions = {
  channel: string; file: string; channelsRoot: string;
  episode?: string; slug?: string; series?: string; domain?: string; type?: string; seriesNumber?: number;
  appliedOn: string; write: boolean; verse: VerseLookup;
};
export type ApplyResult = {
  channel: string; episode: string; dir: string; created: boolean; title: string;
  files: Record<string, string>; missingVerses: string[]; shortProblems: string[];
  scholarly: ScholarlyItem[]; sentences: number; shorts: number;
};

const CHANNEL_DOMAIN: Record<string, string> = { "dafatir-alzaman": "islamic", "zubdat-alkutub": "classics" };
const BALISLAM_SERIES: Record<string, string> = { "النفس والسلوك": "psychology", "الأسرة والعلاقات": "family", "المال والعمل": "money", "أسئلة العصر": "knowledge", "العبادة الواعية": "worship" };

const readFrontmatter = (text: string): Record<string, unknown> => {
  const m = /^---\n([\s\S]*?)\n---/.exec(text.replace(/\r\n?/g, "\n"));
  return m ? ((parseYaml(m[1]!) as Record<string, unknown>) ?? {}) : {};
};

export const episodeFromFileName = (file: string) => /-([0-9]{3})\.md$/.exec(nfc(path.basename(file)))?.[1];

/** يقسم ملف المحرر ويكتب ملفات الحلقة (أو يعرضها فقط بلا --write) */
export const applyEditorFile = (o: ApplyOptions): ApplyResult => {
  const sourceName = nfc(path.basename(o.file));
  const ef = parseEditorFile(readFileSync(o.file, "utf8"));
  const episode = o.episode ?? episodeFromFileName(o.file) ?? /([0-9]{3})/.exec(toLatin(ef.heading))?.[1];
  if (!episode || !/^\d{3}$/.test(episode)) throw new Error("رقم الحلقة غير معروف؛ مرّره بـ --episode NNN.");
  const epRoot = path.join(o.channelsRoot, o.channel, "episodes");
  const existing = existsSync(epRoot) ? readdirSync(epRoot).find((d) => d.startsWith(`${episode}-`)) : undefined;
  if (!existing && !o.slug) throw new Error(`الحلقة ${episode} غير موجودة في ${o.channel}؛ مرّر --slug لإنشاء مجلدها.`);
  if (o.slug && !/^[a-z0-9][a-z0-9-]*$/.test(o.slug)) throw new Error("--slug بحروف لاتينية صغيرة وأرقام وشرطات.");
  const folder = existing ?? `${episode}-${o.slug}`;
  const dir = path.join(epRoot, folder);
  const oldScript = existsSync(path.join(dir, "script.md")) ? readFileSync(path.join(dir, "script.md"), "utf8") : "";
  const old = readFrontmatter(oldScript);

  const parsed = parseScriptSection(ef.sections.get(2)!);
  const introText = parsed.intro.join(" ");
  const typeFromIntro = /·\s*(مشكلة|مفهوم)/.exec(introText)?.[1];
  const seriesFromIntro = Object.entries(BALISLAM_SERIES).find(([k]) => introText.includes(`${k} ·`))?.[1];
  const series = o.series ?? (o.channel === "balislam" ? seriesFromIntro : undefined) ?? (old.series as string | undefined);
  const domain = o.domain ?? (old.domain as string | undefined) ?? CHANNEL_DOMAIN[o.channel] ?? series;
  if (!domain) throw new Error("مجال الحلقة غير معروف؛ مرّر --domain.");
  const oldTitle = typeof old.title === "string" ? old.title : undefined;
  const alt = [...new Set([oldTitle, ...((old.alt_titles as string[] | undefined) ?? [])].filter((t): t is string => !!t && !!t.trim() && t !== ef.title))];
  const fm: Record<string, unknown> = { title: ef.title, domain, episode, status: "مسودة" };
  if (o.channel === "balislam") { const t = o.type ?? typeFromIntro ?? (old.type as string | undefined); if (t) fm.type = t; }
  if (series) fm.series = series;
  const sn = o.seriesNumber ?? (old.series_number as number | undefined);
  if (sn !== undefined) fm.series_number = sn;
  if (alt.length) fm.alt_titles = alt;

  const pub = subsections(ef.sections.get(5)!);
  const pinned = (pub.get("التعليق المثبّت") ?? pub.get("التعليق المثبت") ?? "").trim() || undefined;
  const allLinks = [...nfc(readFileSync(o.file, "utf8")).matchAll(/\]\(<?([^)>\s]+)>?\)/g)].map((m) => m[1]!);
  const sb = buildScript(parsed, { channel: o.channel, episode, title: ef.title, sourceName, appliedOn: o.appliedOn, frontmatter: fm, ...(pinned ? { pinnedComment: pinned } : {}), links: allLinks }, o.verse);
  const specs = parseShortsSection(ef.sections.get(6)!);
  const ds = draftShorts(specs, parsed);
  const scholarly = parseScholarlySection(ef.sections.get(8)!);
  const files: Record<string, string> = {
    "script.md": sb.text,
    "research.md": buildResearch(ef.title, sourceName, ef.sections.get(3)!),
    "scenes.md": buildScenes(ef.title, sourceName, parseScenesSection(ef.sections.get(4)!)),
    "publish.draft.json": JSON.stringify(buildPublishDraft(ef.title, sourceName, ef.sections.get(5)!, ds.shorts), null, 2) + "\n",
    "pronunciation-list.md": buildPronunciation(ef.title, sourceName, ef.sections.get(7)!),
    "scholarly-items.md": buildScholarly(ef.title, sourceName, ef.sections.get(8)!),
  };
  if (o.write) {
    mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(path.join(dir, name), content);
  }
  const sentences = parsed.groups.reduce((n, g) => n + g.items.filter((i) => i.kind === "sentence" || i.kind === "speech").length, 0);
  return { channel: o.channel, episode, dir, created: !existing, title: ef.title, files, missingVerses: sb.missingVerses, shortProblems: ds.problems, scholarly, sentences, shorts: specs.length };
};

// ———————————————————— «خطوة اليوم» (شورتس رمضان المستقلة، «بالإسلام») ————————————————————

export type KhutwaDay = { day: number; title: string; text: string; scholarly: ScholarlyItem; missingVerses: string[] };
const daySections = (raw: string) => {
  const m = new Map<string, string>();
  let cur = "", buf: string[] = [];
  const flush = () => { if (cur) m.set(cur, buf.join("\n").trim()); buf = []; };
  for (const l of nfc(raw).replace(/\r\n?/g, "\n").split("\n")) {
    const h = /^##\s+(.+)$/.exec(l);
    if (h) { flush(); cur = h[1]!.trim(); continue; }
    if (cur) buf.push(l);
  }
  flush();
  return m;
};

/**
 * يوم من «خطوة اليوم» كما كتبه المحرر (العنوان على الشاشة، السكريبت، تخيّل المشهد، الدليل والمراجعة العلمية، النشر)
 * إلى `channels/balislam/shorts/khutwat-alyawm-1448/day-NN.md` بالصيغة نفسها لملفات الأيام: الكلام بحروفه، والحديث
 * والآية بصيغة المستودع (الآية من Tanzil وحده).
 */
export const buildKhutwaDay = (raw: string, sourceName: string, appliedOn: string, verse: VerseLookup): KhutwaDay => {
  const s = daySections(raw);
  const day = Number(toLatin(/·\s*([٠-٩0-9]+)\s*$/.exec(nfc(raw).split("\n")[0] ?? "")?.[1] ?? "0"));
  if (!day) throw new Error(`${sourceName}: رقم اليوم غير مقروء في العنوان.`);
  const titleBlock = (s.get("العنوان على الشاشة") ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const title = titleBlock[0] ?? "";
  const note = titleBlock.slice(1).join(" ");
  const missing: string[] = [];
  const body = (s.get("السكريبت") ?? "").split("\n").map((l) => {
    const t = l.trim();
    if (/^\[\s*آية\s*:/.test(t)) {
      const a = parseAyahDirective(t);
      const v = a.partial ? null : verse(a.ref);
      if (!v) { missing.push(a.editorRef); return `[آية: ${a.ref}]`; }
      return `[آية: ${a.ref} | ${v}]`;
    }
    if (/^\[\s*حديث/.test(t)) { const h = parseHadithDirective(t); return h.narrator ? `[حديث: ${h.ref} |  | ${h.narrator}]` : `[حديث: ${h.ref}]`; }
    return l.trimEnd();
  }).join("\n").trim();
  const evidence = s.get("الدليل والمراجعة العلمية") ?? "";
  const text = [
    "---",
    `day: ${day}`,
    `title: ${JSON.stringify(title)}`,
    `status: "مسودة"`,
    `series: "خطوة اليوم — رمضان ١٤٤٨"`,
    `source: ${JSON.stringify(`محرر المحتوى: ${sourceName} (${appliedOn})`)}`,
    "---",
    "",
    `# اليوم ${toArabicDigits(day)}: ${title}`,
    "",
    `> نسخة محرر المحتوى كما هي (أداة editor-apply، src/editorial/applyEditorFile.ts). ${note} مسودة: لا صوت ولا رندر قبل المراجعة العلمية بطبقتيها واعتماد المالك (D234)، ونص الآية من Tanzil وحده بلا تلاوة (D237).`,
    "",
    "## النص",
    "",
    body,
    "",
    "## تخيّل المشهد",
    "",
    (s.get("تخيّل المشهد") ?? "").trim(),
    "",
    "## الدليل والمراجعة العلمية",
    "",
    evidence.trim(),
    "",
    "## النشر",
    "",
    (s.get("النشر") ?? "").trim(),
    "",
  ].join("\n");
  const bullets = evidence.split("\n").map((l) => /^-\s+(.+)$/.exec(l.trim())?.[1]).filter((x): x is string => !!x);
  return { day, title, text, missingVerses: missing, scholarly: { label: `اليوم ${toArabicDigits(day)}: ${title}`, text: [body, "", ...bullets.map((b) => `- ${b}`)].join("\n"), sources: bullets.flatMap(linksIn) } };
};
