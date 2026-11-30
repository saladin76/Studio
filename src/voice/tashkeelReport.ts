/**
 * مدقق التشكيل قبل توليد الصوت — التشكيل الانتقائي (D258، قرار المالك ٣٠ نوفمبر، القنوات الثلاث).
 *
 * تجربة الاستماع: الجملة المشكولة كلها تُنطق أسوأ («بِقُرْبَانٍ» قُرئت «بقرآن»، والمبني للمجهول يُتجاهل). فالقاعدة:
 *   (ب) الأساس الجملة بلا تشكيل كامل؛ (ج) تُشكَّل الكلمات الصعبة وحدها (المبني للمجهول، والشدة المغيّرة للمعنى، والأعلام
 *   والأماكن، والكلمات التي لها أكثر من نطق، والوقف آخر الجملة اختياري)؛ (د) وما بقي يُخطئ نطقه يُكتب كتابة صوتية في
 *   القاموس الثابت `pronunciation/قاموس-النطق.md` (D254).
 *
 * البوابة: لا يُمنع التوليد إلا إذا جاءت بلا تشكيل كلمةٌ **يجب** تشكيلها:
 *   (أ) كلمة لها في tashkeel.md أكثر من نطق (عِلْم / عَلِمَ) — مدقق الكلمات متعددة النطق نفسه (`ambiguous`)؛
 *   (ب) كلمة في القاموس الثابت أو قاموس القناة — تُرسل بصيغة القاموس، فإن لم تنطبق عليها وجاءت بلا تشكيل مُنعت؛
 *   (ج) كلمة صحّحها المالك في «الجمل» (تصحيح كلمة) — في كل موضع من الحلقة.
 * وما عداها يجوز بلا تشكيل. نسبة التغطية تُذكر للعلم وحده ولا تمنع شيئًا (أُلغي حد ٩٨٪).
 */
import config from "../../config.json";
import { normWord, stripTashkeel, vowelize, type TashkeelIndex } from "./tashkeel";
import { lexiconSay, type LexEntryLite } from "./pronunciationRules";

export type TashkeelGap = { sceneId: string; words: string[]; narration: string };
export type TashkeelAmbiguity = { word: string; forms: string[]; scenes: string[] };
/** لماذا يجب تشكيل الكلمة: لها أكثر من نطق، أو في القاموس، أو صحّحها المالك */
export type TashkeelMustWhy = "ambiguous" | "lexicon" | "owner";
export type TashkeelMustGap = { sceneId: string; words: { word: string; why: TashkeelMustWhy }[]; narration: string };
export const MUST_WHY_AR: Record<TashkeelMustWhy, string> = { ambiguous: "لها أكثر من نطق", lexicon: "في القاموس", owner: "صحّحها المالك" };
export type TashkeelReport = {
  /** ملف tashkeel.md موجود */
  file: boolean;
  /** الكلمات العربية المنطوقة المفحوصة */
  words: number;
  covered: number;
  /** نسبة التغطية من 0 إلى 1 — للعلم وحده، لا تمنع (D258) */
  coverage: number;
  /** يُسمح بتوليد الصوت: لا كلمة يجب تشكيلها بلا تشكيل (D258) */
  ok: boolean;
  /** كل الكلمات التي ستُرسل بلا تشكيل (للعلم؛ أغلبها جائز في التشكيل الانتقائي) */
  gaps: TashkeelGap[];
  /** عدد مواضع الكلمات التي يجب تشكيلها (المفحوصة) */
  must: number;
  /** الكلمات التي يجب تشكيلها وجاءت بلا تشكيل: هي وحدها تمنع التوليد */
  mustBare: TashkeelMustGap[];
  ambiguous: TashkeelAmbiguity[];
  /** كل كلمات التعليق المنطوقة في المشاهد المفحوصة (قبل الاستبعاد)؛ words = spoken − المستبعد */
  spoken?: number;
  /**
   * ما لا يدخل المقام ولماذا: حروف لا يلتبس نطقها وجاءت بلا تشكيل (PLAIN_OK، بعددها لكل حرف)،
   * ورموز بلا حرف عربي (أرقام، علامات، لاتينية).
   */
  excluded?: { plain: number; plainWords: Record<string, number>; nonArabic: number; nonArabicSamples: string[] };
  /** مشاهد لا تدخل الفحص أصلًا (تُملأ في generate.ts): الآيات (تلاوة بشرية)، والصامتة، والمُدارة جملةً جملة */
  skipped?: { verseScenes: number; silentScenes: number; managedScenes: number };
};

/**
 * قرار المالك ٣٠ نوفمبر (D263): التشكيل لا يمنع التوليد أبدًا؛ النص بلا تشكيل يُولَّد عاديًا، والتقرير (الكلمات التي يُستحسن
 * تشكيلها والتغطية) للعلم والاقتراح وحده. block=true يعيد منع D258 (لا يُستعمل إلا بقرار جديد من المالك).
 */
export const TASHKEEL = { required: true, block: false, ...((config as { tashkeel?: { required?: boolean; block?: boolean } }).tashkeel ?? {}) };

/** حروف لا يلتبس نطقها، فلا تُحسب إن جاءت بلا تشكيل. */
export const PLAIN_OK = new Set(["في", "الي", "عن", "يا", "او", "ثم", "قد", "هل", "لا", "و", "ف", "ب", "ل"]);
const MARK = /[ً-ٰٟ]/;
const ARABIC = /[ء-ي]/;
const core = (w: string) => w.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "");
/**
 * بصمة النطق المميِّزة: حركات أول حرفين بعد «ال» (بلا السكون). الإعراب وحركة ما قبل الضمير لا تدخلها،
 * فـ«نَفْسَه» و«نَفْسِه» واحدة، و«عِلْم» و«عَلِمَ» و«مِن» و«مَن» مختلفة.
 */
const stem = (w: string) => {
  const letters = [...stripTashkeel(core(w)).replace(/^[اأإآٱ]ل/u, "")].length;
  const groups = [...core(w).matchAll(/([ء-ي])([ً-ْٰ]*)/gu)].map((m) => m[2]!.replace(/ْ/g, ""));
  const start = groups.length - letters;
  // حرف الإعراب (الأخير) لا يدخل البصمة
  const from = Math.max(0, start);
  return groups.slice(from, Math.min(from + 2, groups.length - 1 > from ? groups.length - 1 : from + 1)).join("|");
};

type Dict = { entries?: { text: string; say: string }[] };
export type TashkeelOptions = {
  /** القاموس (قاموس القناة ثم القاموس الثابت D254): كلماته يجب أن تُرسل بصيغته أو مشكولة */
  lexicon?: LexEntryLite[];
  /** كلمات صحّحها المالك في «الجمل» (بأي تشكيل): يجب تشكيلها في كل موضع */
  marked?: Iterable<string>;
  /**
   * false: النص هو ما يُرسل حرفًا («النطق» المكتوب D131): لا يُملأ من tashkeel.md ولا يُطبَّق القاموس عليه، والملف
   * لمعرفة الكلمات متعددة النطق وحدها؛ وكلمة القاموس تكفي فيها صيغة القاموس نفسها.
   */
  fill?: boolean;
};

/**
 * كلمات النص العربية التي بلا أي تشكيل (عدا الحروف التي لا يلتبس نطقها): لنطقٍ مكتوب لكلمة بعينها (تصحيح كلمة أو
 * مدخل قاموس) — كلمة صحّحها المالك يجب أن تُرسل مشكولة (D258 ج).
 */
export const bareWords = (text: string): string[] =>
  text.trim().split(/\s+/).filter(Boolean).map(core)
    .filter((c) => ARABIC.test(c) && !MARK.test(c) && !PLAIN_OK.has(normWord(c)))
    .map((c) => stripTashkeel(c));

export const tashkeelReport = (scenes: { id: string; narration: string }[], idx: TashkeelIndex | null, dict: Dict = {}, opts: TashkeelOptions = {}): TashkeelReport => {
  const say = new Set((dict.entries ?? []).filter((e) => e.text && e.say).map((e) => e.text));
  const fill = opts.fill !== false;
  const lex = opts.lexicon ?? [];
  const lexLetters = new Set(lex.map((e) => normWord(e.word)));
  const lexForms = new Set(lex.map((e) => core(e.say.trim())));
  const marked = new Set([...(opts.marked ?? [])].map(normWord).filter(Boolean));
  // كل نطق للكلمة في الملف (بلا حركة الإعراب)
  const forms = new Map<string, Map<string, string>>();
  if (idx)
    idx.plain.forEach((p, i) => {
      if (!p || !MARK.test(idx.voweled[i]!)) return;
      const m = forms.get(p) ?? new Map<string, string>();
      const k = stem(idx.voweled[i]!);
      if (!m.has(k)) m.set(k, core(idx.voweled[i]!));
      forms.set(p, m);
    });

  let words = 0;
  let covered = 0;
  let spoken = 0;
  let nonArabic = 0;
  let must = 0;
  const nonArabicSamples: string[] = [];
  const plainWords: Record<string, number> = {};
  const gaps: TashkeelGap[] = [];
  const mustBare: TashkeelMustGap[] = [];
  const amb = new Map<string, TashkeelAmbiguity>();
  for (const sc of scenes) {
    const ws = sc.narration.trim().split(/\s+/).filter(Boolean);
    const v = fill ? vowelize(ws, idx) : ws.map(() => undefined);
    const missing: string[] = [];
    const mustMissing: TashkeelMustGap["words"] = [];
    ws.forEach((w, i) => {
      spoken++;
      const c = core(w);
      if (!ARABIC.test(c)) {
        nonArabic++;
        if (nonArabicSamples.length < 8 && !nonArabicSamples.includes(w)) nonArabicSamples.push(w);
        return;
      }
      const n = normWord(c);
      const inLexicon = lexLetters.has(n);
      // يُرسل بصيغة القاموس: القديم (pronunciation.json)، أو قاموس القناة/الثابت (يُطبَّق عند الإرسال)، أو كُتبت بها في «النطق»
      if (say.has(c) || (fill ? lexiconSay(c, lex) : lexForms.has(c))) {
        words++;
        covered++;
        if (inLexicon) must++;
        return;
      }
      const byOwner = marked.has(n);
      if (PLAIN_OK.has(n) && !MARK.test(c) && !inLexicon && !byOwner) return void (plainWords[n] = (plainWords[n] ?? 0) + 1);
      words++;
      const got = v[i];
      // الكلمة مشكولة في السكريبت نفسه، أو لها نظير مشكول في الملف
      const voweled = MARK.test(c) || Boolean(got && MARK.test(got));
      if (voweled) covered++;
      else missing.push(stripTashkeel(c));
      const f = forms.get(n);
      const ambiguous = Boolean(f && f.size > 1);
      if (ambiguous) {
        const a = amb.get(n) ?? { word: stripTashkeel(c), forms: [...f!.values()], scenes: [] };
        if (!a.scenes.includes(sc.id)) a.scenes.push(sc.id);
        amb.set(n, a);
      }
      const why: TashkeelMustWhy | null = byOwner ? "owner" : inLexicon ? "lexicon" : ambiguous ? "ambiguous" : null;
      if (!why) return;
      must++;
      if (!voweled) mustMissing.push({ word: stripTashkeel(c), why });
    });
    if (missing.length) gaps.push({ sceneId: sc.id, words: missing, narration: sc.narration.trim() });
    if (mustMissing.length) mustBare.push({ sceneId: sc.id, words: mustMissing, narration: sc.narration.trim() });
  }
  const coverage = words ? covered / words : 1;
  const file = Boolean(idx);
  // D258: المانع الوحيد كلمة يجب تشكيلها بلا تشكيل؛ وبلا tashkeel.md لا يُعرف ما له أكثر من نطق، فيلزم الملف إلا لنص مشكول كله
  const ok = !TASHKEEL.block || (mustBare.length === 0 && (file || !TASHKEEL.required || covered === words));
  const plain = Object.values(plainWords).reduce((a, b) => a + b, 0);
  return { file, words, covered, coverage, ok, gaps, must, mustBare, ambiguous: [...amb.values()],
    spoken, excluded: { plain, plainWords, nonArabic, nonArabicSamples } };
};

/** الكلمات التي تمنع التوليد، مسطّحة: «الكلمة (السبب)» */
export const mustBareList = (r: Pick<TashkeelReport, "mustBare">): string[] =>
  r.mustBare.flatMap((g) => g.words.map((w) => `${w.word} (${MUST_WHY_AR[w.why]})`));

/**
 * سطر المقام كاملًا: «مفحوصة X من Y كلمة منطوقة، مستبعدة Z: …»، حتى لا يُقرأ «X من X» على أنه عدد كلمات النص كله.
 */
export const tashkeelDenominatorLine = (r: TashkeelReport): string => {
  const ex = r.excluded;
  if (r.spoken === undefined || !ex) return `مفحوصة ${r.words} كلمة`;
  const z = r.spoken - r.words;
  const parts: string[] = [];
  if (ex.plain) {
    const top = Object.entries(ex.plainWords).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join("، ");
    parts.push(`${ex.plain} حرفًا لا يلتبس نطقه بلا تشكيل (${top})`);
  }
  if (ex.nonArabic) parts.push(`${ex.nonArabic} رمزًا بلا حرف عربي (${ex.nonArabicSamples.join(" ")})`);
  const sk = r.skipped;
  const outside = sk ? [sk.verseScenes ? `${sk.verseScenes} مشهد آية (تلاوة بشرية لا صوت مولَّد)` : "", sk.silentScenes ? `${sk.silentScenes} مشهدًا صامتًا` : "", sk.managedScenes ? `${sk.managedScenes} مشهدًا صوته جملةً جملة (يُفحص في «الجمل»)` : ""].filter(Boolean) : [];
  return `مفحوصة ${r.words} من ${r.spoken} كلمة منطوقة، مستبعدة ${z}${parts.length ? `: ${parts.join("؛ ")}` : ""}${outside.length ? `. وخارج الفحص: ${outside.join("، ")}` : ""}.`;
};

/** سطر واحد يشرح سبب المنع. */
export const tashkeelBlockMessage = (r: TashkeelReport) => {
  if (!r.mustBare.length && !r.file) return "لا توجد نسخة مشكولة (tashkeel.md) لهذه الحلقة؛ أضفها قبل توليد الصوت (منها تُعرف الكلمات التي لها أكثر من نطق)، أو اكتب التشكيل في النص نفسه.";
  const n = r.mustBare.reduce((k, g) => k + g.words.length, 0);
  const sample = r.mustBare.slice(0, 4).map((g) => `${g.sceneId}: ${g.words.slice(0, 4).map((w) => `${w.word} (${MUST_WHY_AR[w.why]})`).join("، ")}`).join(" | ");
  return `${n} كلمة يجب تشكيلها جاءت بلا تشكيل (${sample}). شكّلها في tashkeel.md أو في نص الجملة، أو اكتب نطقها في القاموس، ثم أعد المحاولة. (تغطية التشكيل ${Math.round(r.coverage * 1000) / 10}% للعلم؛ التشكيل الانتقائي D258 لا يشترط نسبة.)`;
};
