/**
 * دفعات المراجعة العلمية من ملفات محرر المحتوى (أداة، ٢٩ نوفمبر): بنود القسم ٨ من كل حلقة، وبند لكل يوم من «خطوة اليوم»،
 * في `review/batch-NN.md` بصيغة الدفعات السابقة (الموضع، النص، المصدر، السؤال، والخيارات)، وصفوفها في review/README.md،
 * ونسخة Word لكل دفعة في ~/Desktop/للمراجعة/الدفعة-NN/ (textutil من HTML بسيط من اليمين لليسار). ويكتب أيام «خطوة اليوم»
 * في channels/balislam/shorts/khutwat-alyawm-1448/ وفهرسها، ويحدّث خانات stock.json (العنوان والحلقة وبنود المتخصص والدفعة).
 *
 *   npx tsx scripts/editor-scholarly-batches.mts --dir "<مجلد المحرر>" --start-batch 22 --start-item 426 [--write]
 *
 * الترتيب: «بالإسلام» بترتيب الخطة في فهرس المحرر ثم «خطوة اليوم»، ثم «دفاتر الزمن»، ثم «زبدة الكتب». لا تُقسم حلقة بين
 * دفعتين، والدفعة لا تتجاوز ٢٥ بندًا ما أمكن، ولا تجمع قناتين. بلا --write يطبع التقسيم فقط.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildKhutwaDay, nfc, parseEditorFile, parseScholarlySection, toArabicDigits, toLatin, type ScholarlyItem } from "../src/editorial/applyEditorFile.ts";
import { tanzilText } from "../src/quran/tanzil.ts";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const write = args.includes("--write");
const dir = opt("--dir");
const startBatch = Number(opt("--start-batch"));
const startItem = Number(opt("--start-item"));
if (!dir || !startBatch || !startItem) throw Error("--dir و--start-batch و--start-item مطلوبة.");
const root = path.resolve(import.meta.dirname, "..");
const MAX = 25;
const NAMES: Record<string, string> = { balislam: "بالإسلام", "dafatir-alzaman": "دفاتر الزمن", "zubdat-alkutub": "زبدة الكتب" };

/** الملفات بأسمائها بعد NFC (أسماء macOS قد تكون NFD) */
const filesIn = (d: string) => new Map(readdirSync(d).map((f) => [nfc(f), path.join(d, f)] as const));
const top = filesIn(dir);
const index = readFileSync(top.get("فهرس-القنوات-الثلاث.md")!, "utf8");
/** ترتيب الخطة ← رقم الملف، لكل قناة من جدول الفهرس */
const planOrder = (heading: string): { week: number; episode: string; planTitle: string }[] => {
  const part = nfc(index).split(/\n## /).find((p) => p.startsWith(heading)) ?? "";
  return [...part.matchAll(/^\|\s*([0-9]+)\s*\|\s*([0-9]{3}|—)\s*\|\s*([^|]+)\|/gm)].map((m) => ({ week: Number(m[1]), episode: m[2]!, planTitle: m[3]!.trim() }));
};

type Group = { channel: string; key: string; episode?: string; title: string; place: string; items: ScholarlyItem[]; week?: number; planTitle?: string };
const groups: Group[] = [];
const prefix: Record<string, string> = { balislam: "بالإسلام", "dafatir-alzaman": "دفاتر-الزمن", "zubdat-alkutub": "زبدة-الكتب" };
const heading: Record<string, string> = { balislam: "بالإسلام", "dafatir-alzaman": "دفاتر الزمن", "zubdat-alkutub": "زبدة الكتب" };
const order = ["balislam", "khutwa", "dafatir-alzaman", "zubdat-alkutub"];
const khutwaDays: { day: number; title: string; file: string; text: string }[] = [];
for (const ch of order) {
  if (ch === "khutwa") {
    const kd = filesIn(path.join(dir, "الدفعة-النهائية", "خطوة-اليوم"));
    for (const [name, f] of [...kd.entries()].filter(([n]) => /^day-\d\d\.md$/.test(n)).sort()) {
      const d = buildKhutwaDay(readFileSync(f, "utf8"), name, "٢٨ نوفمبر", tanzilText);
      if (d.missingVerses.length) console.log(`خطوة اليوم ${d.day}: آية بلا نص ${d.missingVerses.join("، ")}`);
      khutwaDays.push({ day: d.day, title: d.title, file: name, text: d.text });
      groups.push({ channel: "balislam", key: `khutwa-${d.day}`, title: "خطوة اليوم · رمضان ١٤٤٨", place: `«خطوة اليوم» رمضان ١٤٤٨، اليوم ${toArabicDigits(d.day)} «${d.title}» (channels/balislam/shorts/khutwat-alyawm-1448/day-${String(d.day).padStart(2, "0")}.md)`, items: [d.scholarly] });
    }
    continue;
  }
  for (const p of planOrder(heading[ch]!)) {
    const f = top.get(`${prefix[ch]}-${p.episode}.md`);
    if (!f) continue;
    const ef = parseEditorFile(readFileSync(f, "utf8"));
    const items = parseScholarlySection(ef.sections.get(8)!);
    const folder = readdirSync(path.join(root, "channels", ch, "episodes")).find((d) => d.startsWith(`${p.episode}-`));
    groups.push({ channel: ch, key: `${ch}-${p.episode}`, episode: p.episode, title: ef.title, week: p.week, planTitle: p.planTitle,
      place: `${NAMES[ch]} ${p.episode} «${ef.title}» (channels/${ch}/episodes/${folder}/script.md)`, items });
  }
}

// التقسيم: حلقة لا تنقسم، وقناة لا تختلط بأخرى، و٢٥ بندًا على الأكثر ما أمكن
type Batch = { n: number; channel: string; groups: Group[]; first: number; last: number };
const batches: Batch[] = [];
let item = startItem;
const kindOf = (g: Group) => (g.key.startsWith("khutwa") ? "khutwa" : g.channel);
// تقسيم متوازن لكل قناة: أقل عدد دفعات بحد ٢٥، وأصغر «أكبر دفعة» ممكنة بلا قسمة حلقة (فلا تبقى دفعة من أربعة بنود)
const starts = new Set<Group>();
for (const k of new Set(groups.map(kindOf))) {
  const gs = groups.filter((g) => kindOf(g) === k);
  const sizes = gs.map((g) => g.items.length);
  const total = sizes.reduce((s, x) => s + x, 0);
  const cut = (cap: number) => { const b: number[] = [0]; let s = 0; sizes.forEach((x, i) => { if (s + x > cap && s > 0) { b.push(i); s = 0; } s += x; }); return b; };
  let n = Math.ceil(total / MAX);
  for (;; n++) {
    let cap = Math.max(...sizes, Math.ceil(total / n));
    while (cap <= MAX && cut(cap).length > n) cap++;
    if (cap <= MAX || n > gs.length) { for (const i of cut(Math.min(cap, Math.max(MAX, ...sizes)))) starts.add(gs[i]!); break; }
  }
}
for (const g of groups) {
  const cur = batches.at(-1);
  if (!cur || starts.has(g)) batches.push({ n: startBatch + batches.length, channel: g.channel, groups: [], first: item, last: item - 1 });
  const b = batches.at(-1)!;
  b.groups.push(g);
  b.last = item + g.items.length - 1;
  item += g.items.length;
}

const md = (b: Batch) => {
  const content = b.groups[0]!.key.startsWith("khutwa") ? "«بالإسلام»: «خطوة اليوم» رمضان ١٤٤٨ (شورتس مستقلة)" : `${NAMES[b.channel]}: ${b.groups.map((g) => `${g.episode} «${g.title}»`).join("، ")}`;
  const out = [`# الدفعة ${toArabicDigits(b.n)}: البنود ${toArabicDigits(b.first)}–${toArabicDigits(b.last)}`, "",
    `**المحتوى:** ${content}. نسخ محرر المحتوى (٢٨ نوفمبر) بالبنية الجديدة، وكل بند هنا من قسم «بنود للمراجعة العلمية» في ملف المحرر كما كتبه. **لا يُولَّد صوت لحلقة قبل ردّكم على بنودها.** نص كل آية على الشاشة من Tanzil بمرجعها، بلا تلاوة.`,
    "", "[الفهرس والمنهج](README.md)", ""];
  let n = b.first;
  for (const g of b.groups) for (const it of g.items) {
    out.push(`## ${toArabicDigits(n)}. ${g.episode ? `${NAMES[g.channel]} ${g.episode} — ` : ""}${it.label}`, "");
    out.push(`**الموضع:** ${g.place}.`, "");
    for (const l of it.text.split("\n")) out.push(l.trim() ? `> ${l}` : ">");
    out.push("");
    out.push(`**المصدر:** ${it.sources.length ? [...new Set(it.sources)].join(" · ") : "ما يذكره البند نفسه، وملف البحث للحلقة (research.md)."}`, "");
    out.push("**السؤال:** هل يصح ما في هذا البند كما ورد في نسخة المحرر (النص والمصدر والدرجة والصياغة)؟", "");
    out.push("- [ ] موافق", "- [ ] موافق بتعديل — الصياغة المقترحة: ______________________", "- [ ] مرفوض — السبب: ______________________", "");
    n++;
  }
  return out.join("\n");
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\((?:&lt;)?([^)\s]+?)(?:&gt;)?\)/g, "$1 ($2)");
const html = (text: string) => {
  const body = text.split("\n").map((l) => {
    if (/^# /.test(l)) return `<h1>${inline(l.slice(2))}</h1>`;
    if (/^## /.test(l)) return `<h2>${inline(l.slice(3))}</h2>`;
    if (/^>/.test(l)) return `<blockquote>${inline(l.replace(/^>\s?/, "")) || "&nbsp;"}</blockquote>`;
    if (/^- \[ \] /.test(l)) return `<p>☐ ${inline(l.slice(6))}</p>`;
    if (/^- /.test(l)) return `<p>• ${inline(l.slice(2))}</p>`;
    return l.trim() ? `<p>${inline(l)}</p>` : "";
  }).join("\n");
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>body{font-family:"Geeza Pro","Arial";direction:rtl;text-align:right}blockquote{margin:4px 16px;color:#333}</style></head><body dir="rtl">${body}</body></html>`;
};

for (const b of batches) console.log(`الدفعة ${b.n}: البنود ${b.first}–${b.last} (${b.last - b.first + 1}) — ${b.groups.map((g) => g.episode ?? g.key).join("، ")}`);
console.log(`المجموع: ${item - startItem} بندًا في ${batches.length} دفعة.`);
if (!write) process.exit(0);

// أيام «خطوة اليوم» وفهرسها
const kdir = path.join(root, "channels", "balislam", "shorts", "khutwat-alyawm-1448");
mkdirSync(kdir, { recursive: true });
for (const d of khutwaDays) writeFileSync(path.join(kdir, `day-${String(d.day).padStart(2, "0")}.md`), d.text);
const kidx = nfc(readFileSync(filesIn(path.join(dir, "الدفعة-النهائية", "خطوة-اليوم")).get("فهرس-خطوة-اليوم.md")!, "utf8"));
const khutwaBatch = batches.filter((b) => b.groups[0]!.key.startsWith("khutwa")).map((b) => `[الدفعة ${toArabicDigits(b.n)}](../../../review/batch-${b.n}.md)`).join(" و");
writeFileSync(path.join(root, "channels", "balislam", "shorts", "khutwat-alyawm-1448.md"), [
  "# «خطوة اليوم» — رمضان ١٤٤٨: ثلاثون شورتًا (الفهرس)", "",
  `> **نسخة محرر المحتوى (٢٨ نوفمبر)** حلّت محل نصوص الأيام السابقة (الدفعة ١ من «بناء المخزون»، ٢٤ نوفمبر؛ محفوظة في سجل Git): \`khutwat-alyawm-1448/day-01.md\` … \`day-30.md\`، لكل يوم العنوان على الشاشة والنص وتخيّل المشهد والدليل والمراجعة والنشر، كتبتها أداة \`scripts/editor-scholarly-batches.mts\` بكلام المحرر كما هو (الحديث بصيغة المستودع، والآية من Tanzil وحده). كل شورت مستقل (D241): يبدأ بسؤاله وينتهي بخطوته. **مسودة:** بنودها في ${khutwaBatch}، ولا صوت قبل ردّ المراجعة العلمية واعتماد المالك.`,
  "", kidx.split("\n").filter((l) => !/^# /.test(l)).join("\n").trim().replace(/\]\((day-\d\d\.md)\)/g, "](khutwat-alyawm-1448/$1)"), "",
].join("\n"));

// الدفعات وفهرسها ونسخ Word
const readme = path.join(root, "review", "README.md");
let r = readFileSync(readme, "utf8");
const rows = batches.map((b) => {
  const g = b.groups;
  const what = g[0]!.key.startsWith("khutwa") ? `بالإسلام: «خطوة اليوم» رمضان ١٤٤٨ (الأيام ${toArabicDigits(Number(g[0]!.key.split("-")[1]))}–${toArabicDigits(Number(g.at(-1)!.key.split("-")[1]))})` : `${NAMES[b.channel]} ${g.map((x) => x.episode).join("، ")} (نسخ المحرر ٢٨ نوفمبر)`;
  return `| [الدفعة ${toArabicDigits(b.n)}: البنود ${toArabicDigits(b.first)}–${toArabicDigits(b.last)}](batch-${b.n}.md) | ${what} | ${toArabicDigits(b.last - b.first + 1)} | — |`;
});
r = r.replace(/^\| \*\*المجموع\*\* \| \| \*\*[^*]+\*\* \| \|$/m, (m) => [...rows.filter((row) => !r.includes(row.split("|")[1]!.trim())), `| **المجموع** | | **${toArabicDigits(item - 1)}** | |`].join("\n"));
writeFileSync(readme, r);
for (const b of batches) {
  const text = md(b);
  writeFileSync(path.join(root, "review", `batch-${b.n}.md`), text);
  const out = path.join(os.homedir(), "Desktop", "للمراجعة", `الدفعة-${toArabicDigits(b.n)}`);
  mkdirSync(out, { recursive: true });
  const h = path.join(out, `مراجعة-علمية-الدفعة-${toArabicDigits(b.n)}.html`);
  writeFileSync(h, html(text));
  execFileSync("textutil", ["-convert", "docx", "-output", path.join(out, `مراجعة-علمية-الدفعة-${toArabicDigits(b.n)}.docx`), h]);
  rmSync(h);
  writeFileSync(path.join(out, `مراجعة-علمية-الدفعة-${toArabicDigits(b.n)}.md`), text);
}

// خانات المخزون: العنوان النهائي، والحلقة، وبنود المتخصص، ودفعة المراجعة
const batchOf = (key: string) => batches.find((b) => b.groups.some((g) => g.key === key))!.n;
for (const ch of ["balislam", "dafatir-alzaman", "zubdat-alkutub"]) {
  const f = path.join(root, "channels", ch, "stock.json");
  const stock = JSON.parse(readFileSync(f, "utf8"));
  const eps = groups.filter((g) => g.channel === ch && g.episode);
  for (const g of eps) {
    const series = /^series:\s*"?([^"\n]+)"?/m.exec(readFileSync(path.join(root, "channels", ch, "episodes", readdirSync(path.join(root, "channels", ch, "episodes")).find((d) => d.startsWith(`${g.episode}-`))!, "script.md"), "utf8"))?.[1];
    let slot = stock.slots.find((s: { episode?: string }) => s.episode === g.episode) ?? stock.slots.find((s: { week: number; episode?: string }) => s.week === g.week && !s.episode);
    if (!slot) { slot = { week: g.week, title: g.title, batch: 0 }; stock.slots.push(slot); }
    const plan = g.planTitle && g.planTitle !== g.title ? `عنوانها في خطة العشرين: «${g.planTitle}». ` : "";
    Object.assign(slot, { week: g.week, title: g.title, ...(series ? { series } : {}), episode: g.episode, batch: batchOf(g.key),
      specialist: g.items.map((i) => i.label.replace(/\s+/g, " ").slice(0, 120)),
      note: `${plan}نسخة محرر المحتوى (٢٨ نوفمبر) طُبّقت بأداة editor-apply (مسودة)؛ بنود القسم ٨ في الدفعة ${toArabicDigits(batchOf(g.key))} من المراجعة العلمية. لا صوت قبل ردّ المراجعة بطبقتيها واعتماد المالك (D234).` });
  }
  stock.slots.sort((a: { week: number }, b: { week: number }) => a.week - b.week);
  writeFileSync(f, JSON.stringify(stock, null, 2) + "\n");
}
console.log("كُتبت الدفعات وفهرسها ونسخ Word وأيام «خطوة اليوم» وخانات المخزون.");
void toLatin; void existsSync;
