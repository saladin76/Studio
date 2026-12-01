/**
 * D268 (قاعدة المالك الثابتة، ٣٠ نوفمبر، القنوات الثلاث): لا عبارات بأسلوب الذكاء الاصطناعي في أي نص منشور —
 * نص الراوي في script.md، والعناوين والأوصاف والوسوم والكابشن ونصوص الشورتس والتعليق المثبّت ونصوص الصور المصغّرة.
 * فرع من القاعدة الأولى (لا أثر لأدوات الإنتاج): أسلوب الآلة أثر كاسمها.
 *
 * - القائمة ملف بيانات ينمو: `src/editorial/ai-phrases.json` (العبارة، وموضعها، واقتراح مباشر، وصوت كل قناة).
 * - التطبيع قبل المطابقة كما في traces.ts: NFKC، وحذف المحارف الخفية، والتشكيل والتطويل، وتوحيد صور الألف والهمزة
 *   (أ إ آ ٱ ← ا، ؤ ← و، ئ ← ي)، والتاء المربوطة، والألف المقصورة.
 * - لا يُفحص ما بين ﴿…﴾ ولا ما بين «…» (الآيات والأحاديث والأقوال المنقولة)، ولا سطور [آية: …] و[حديث: …] في السكريبت.
 * - **العبارات** (`phrases`) خطأ يمنع «اعتمدت السكريبت» و«اعتمد التجهيز» وحزمة النشر؛ و**القرائن** (صفات مبالغة،
 *   وثلاثيات مجردة في الأوصاف، وسؤالان بلاغيان متتاليان خارج الخطاف) تنبيه لا يمنع.
 * - الحلقة المنشورة لا تُمنع بأثر رجعي: تُذكر إصاباتها وحدها (`published`).
 *
 * خالص (بلا fs): تقرؤه الصفحة (حزمة الانتشار) والخادم والأوامر معًا.
 */
import data from "./ai-phrases.json";

export type AiPhraseLevel = "error" | "warning";
export type AiPhraseHit = {
  level: AiPhraseLevel;
  /** معرّف العبارة في ملف البيانات، أو superlative | triplet | questions للقرائن */
  id: string;
  /** العبارة كما يعرفها المالك («هل تساءلت يومًا») */
  phrase: string;
  /** أين: «السكريبت»، «يوتيوب: الوصف»… */
  where: string;
  /** رقم السطر في السكريبت (إن وُجد) */
  line?: number;
  /** الجملة كما كُتبت */
  sentence: string;
  /** بديل مباشر بصوت القناة */
  suggestion: string;
};

/** voice: false ← الاقتراح وحده بلا سطر صوت القناة (سطر الصوت عن البدايات، فلا يناسب مثلًا طلب الاشتراك في الختام) */
type Entry = { id: string; label: string; match: string[]; at: "any" | "sentence-start" | "episode-start"; suggest: string; voice?: boolean };
type Data = {
  voices: Record<string, string>;
  phrases: Entry[];
  heuristics: { superlatives: { words: string[]; notAfter: string[]; suggest: string }; triplets: { abstract: string[]; suggest: string }; questions: { suggest: string } };
};
const DATA = data as unknown as Data;

const FORMAT = /[­᠎​-‏‪-‮⁠-⁯﻿\p{Cf}]/gu;
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** النص كما تراه المطابقة: كلمات عربية/لاتينية مطبّعة بمسافة واحدة */
export const normalizeForAiPhrases = (s: string): string =>
  String(s ?? "")
    .normalize("NFKC")
    .replace(FORMAT, "")
    .toLowerCase()
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** «ليس مجرد … بل» ← فجوة حتى ١٢ كلمة؛ وتُقبل و/ف قبل أول كلمة */
const compile = (phrase: string, start: boolean): RegExp => {
  const parts = phrase.split("…").map(normalizeForAiPhrases).filter(Boolean).map((p) => p.split(" ").map(esc).join(" "));
  const body = parts.join("(?: [^ ]+){1,12} ");
  return new RegExp(`${start ? "^" : "(?:^| )"}[وف]?${body}(?= |$)`, "u");
};
const COMPILED = DATA.phrases.map((e) => ({ e, res: e.match.map((m) => compile(m, e.at === "sentence-start")) }));

/** ما لا يُفحص: ما بين ﴿…﴾ و«…» (يبقى عدد الأسطر كما هو) */
export const withoutQuotes = (text: string): string =>
  String(text ?? "").replace(/﴿[^﴾]*﴾|«[^»]*»/g, (m) => m.replace(/[^\n]/g, " "));

/**
 * جمل النص: تُقسم على النص بعد إخفاء ما بين ﴿…﴾ و«…» (فلا تنقسم آية أو حديث)، و`text` للمطابقة بلا الاقتباس،
 * و`shown` الجملة كما كُتبت (للعرض).
 */
const splitSentences = (original: string, masked = withoutQuotes(original)): { text: string; shown: string }[] => {
  const out: { text: string; shown: string }[] = [];
  const re = /[^\n.؟?!؛…]+[.؟?!؛…]*/g;
  for (let m = re.exec(masked); m; m = re.exec(masked)) {
    const text = m[0].trim();
    if (!/\p{L}/u.test(text)) continue;
    out.push({ text, shown: original.slice(m.index, m.index + m[0].length).trim() });
  }
  return out;
};

const voiceOf = (channel?: string) => (channel ? DATA.voices[channel] : undefined);
const suggestionFor = (s: string, channel?: string) => [s, voiceOf(channel)].filter(Boolean).join(" ");

type Sentence = { text: string; shown?: string; line?: number; spoken?: boolean };
const shownOf = (s: Sentence) => s.shown ?? s.text;

const phraseHits = (sentences: Sentence[], where: string, o: { channel?: string; startCount: number }): AiPhraseHit[] => {
  const out: AiPhraseHit[] = [];
  sentences.forEach((s, i) => {
    const n = normalizeForAiPhrases(s.text);
    if (!n) return;
    for (const { e, res } of COMPILED) {
      if (e.at === "episode-start" && i >= o.startCount) continue;
      if (res.some((re) => re.test(n)))
        out.push({ level: "error", id: e.id, phrase: e.label, where, ...(s.line ? { line: s.line } : {}), sentence: shownOf(s), suggestion: e.voice === false ? e.suggest : suggestionFor(e.suggest, o.channel) });
    }
  });
  return out;
};

const SUPER = new Set(DATA.heuristics.superlatives.words);
const NOT_AFTER = new Set(DATA.heuristics.superlatives.notAfter);
const superlativeHits = (sentences: Sentence[], where: string): AiPhraseHit[] => {
  const out: AiPhraseHit[] = [];
  for (const s of sentences) {
    const w = normalizeForAiPhrases(s.text).split(" ");
    const found = w.find((x, i) => SUPER.has(x.replace(/^[وف]/, "")) && !NOT_AFTER.has((w[i - 1] ?? "").replace(/^[وفب]/, "")));
    if (found)
      out.push({ level: "warning", id: "superlative", phrase: `صفة مبالغة («${found}»)`, where, ...(s.line ? { line: s.line } : {}), sentence: shownOf(s),
        suggestion: DATA.heuristics.superlatives.suggest });
  }
  return out;
};

/** ثلاث كلمات معرّفة متعاطفة («الإيمان والصبر والأمل»)، اثنتان منها على الأقل معانٍ مجردة من قائمة البيانات (لا «السور والقنوات والسوق») */
const TRIPLET = /(?:^| )(ال[^ ]{2,}) و(ال[^ ]{2,}) و(ال[^ ]{2,})(?= |$)/gu;
const ABSTRACT = new Set(DATA.heuristics.triplets.abstract.map(normalizeForAiPhrases));
const tripletHits = (sentences: Sentence[], where: string): AiPhraseHit[] =>
  sentences.flatMap((s) => {
    for (const m of normalizeForAiPhrases(s.text).matchAll(TRIPLET))
      if ([m[1]!, m[2]!, m[3]!].filter((w) => ABSTRACT.has(w)).length >= 2)
        return [{ level: "warning" as const, id: "triplet", phrase: `ثلاثية مجردة («${m[1]} و${m[2]} و${m[3]}»)`, where, ...(s.line ? { line: s.line } : {}), sentence: shownOf(s),
          suggestion: DATA.heuristics.triplets.suggest }];
    return [];
  });

const COMMENTS_QUESTION = /^(?:[وف]?ما رايك|[وف]?انت |[وف]?انتم |شاركنا|اكتب|اخبرنا)|في التعليقات/u;
const isQuestion = (s: string) => /[؟?]\s*$/.test(s.trim());
/** سؤالان (أو أكثر) متتاليان من الراوي، بعد الخطاف (أول hookCount جمل) */
const questionHits = (sentences: Sentence[], where: string, hookCount: number): AiPhraseHit[] => {
  const out: AiPhraseHit[] = [];
  for (let i = Math.max(1, hookCount); i < sentences.length; i++) {
    const a = sentences[i - 1]!, b = sentences[i]!;
    if (a.spoken === false || b.spoken === false) continue;
    if (i - 1 < hookCount) continue;
    // سؤال التعليقات المقصود («ما رأيك؟»، «وأنت، …؟»، «أخبرنا في التعليقات: …») ليس سؤالًا بلاغيًا، ولا الأسئلة
    // المسرودة بعد نقطتين («اسأل: من قاله؟ وهل يمكن أن يكون؟») فهي أسئلة يُعلَّمها المشاهد
    if (COMMENTS_QUESTION.test(normalizeForAiPhrases(a.text)) || COMMENTS_QUESTION.test(normalizeForAiPhrases(b.text))) continue;
    if (/:/.test(a.text) || /:/.test(b.text)) continue;
    if (isQuestion(a.text) && isQuestion(b.text) && !(out.length && out[out.length - 1]!.sentence.endsWith(shownOf(a))))
      out.push({ level: "warning", id: "questions", phrase: "سؤالان بلاغيان متتاليان", where, ...(a.line ? { line: a.line } : {}), sentence: `${shownOf(a)} ${shownOf(b)}`,
        suggestion: DATA.heuristics.questions.suggest });
  }
  return out;
};

/** نص منشور واحد (عنوان، وصف، كابشن…): العبارات خطأ، والقرائن تنبيه. description: يُفحص بالثلاثيات وبداية الحلقة. */
export const aiPhrasesInText = (text: string, where: string, o: { channel?: string; description?: boolean; questions?: boolean } = {}): AiPhraseHit[] => {
  const ss: Sentence[] = splitSentences(String(text ?? ""));
  return [
    ...phraseHits(ss, where, { channel: o.channel, startCount: o.description ? 1 : 0 }),
    ...superlativeHits(ss, where),
    ...(o.description ? tripletHits(ss, where) : []),
    ...(o.questions === false ? [] : questionHits(ss, where, 0)),
  ];
};

/** حقول الحزمة الداخلية (ليست نصًا منشورًا) */
const KIT_INTERNAL = new Set(["version", "status", "source", "generatedBy", "updatedAt", "angle", "chaptersNote", "note", "notes", "at", "from", "to",
  "hook", "hookKind", "state", "episodeUrl", "url", "file", "id", "scene", "kind", "segments", "reviewer", "endScreen", "relatedVideo"]);
const DESCRIPTIVE = /(description|caption|pinnedComment|facebook)$/;
const IDENTIFIER = /^[a-z0-9_.:/#@+{}-]+$/i;

/** كل نص منشور في حزمة النشر (publish.json أو publish.draft.json) بمساره */
export const aiPhrasesInKit = (kit: unknown, o: { channel?: string } = {}): AiPhraseHit[] => {
  const out: AiPhraseHit[] = [];
  const walk = (v: unknown, at: string, key: string) => {
    if (typeof v === "string") {
      if (!v.trim() || IDENTIFIER.test(v.trim())) return;
      // التعليق المثبّت سؤال للتعليقات بطبيعته: لا يُنبَّه فيه على تتابع الأسئلة
      out.push(...aiPhrasesInText(v, at || "الحزمة", { channel: o.channel, description: DESCRIPTIVE.test(key), questions: key !== "pinnedComment" }));
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`, key));
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) if (!KIT_INTERNAL.has(k)) walk(x, at ? `${at}.${k}` : k, k);
  };
  walk(kit, "", "");
  return out;
};

/** عدد جمل بداية الحلقة التي تُفحص فيها «في هذا الفيديو سنتعرف…»، وجمل الخطاف المستثناة من تتابع الأسئلة */
export const EPISODE_START_SENTENCES = 3;
export const HOOK_SENTENCES = 2;

/**
 * جمل السكريبت التي يسمعها المشاهد أو يقرؤها: نص الراوي وأقوال الشخصيات ([قول: من | النص])، والعنوان والعناوين البديلة
 * من الترويسة. لا تعليقات HTML، ولا [آية]/[حديث]/غيرها، ولا ﴿…﴾ ولا «…».
 */
export const scriptSpokenSentences = (script: string): { titles: string[]; sentences: Sentence[] } => {
  let text = String(script ?? "").replace(/\r\n?/g, "\n");
  const titles: string[] = [];
  const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  let offset = 0;
  if (fm) {
    const lines = fm[1]!.split("\n");
    let inAlt = false;
    for (const l of lines) {
      const t = /^title:\s*"?(.*?)"?\s*$/.exec(l);
      if (t?.[1]) { titles.push(t[1]); inAlt = false; continue; }
      if (/^alt_titles:/.test(l)) { inAlt = true; continue; }
      const item = inAlt ? /^\s+-\s*"?(.*?)"?\s*$/.exec(l) : null;
      if (item?.[1]) titles.push(item[1]);
      else if (!/^\s/.test(l)) inAlt = false;
    }
    offset = fm[0].split("\n").length - 1;
    text = "\n".repeat(offset) + text.slice(fm[0].length);
  }
  text = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  const masked = withoutQuotes(text).split("\n");
  const sentences: Sentence[] = [];
  text.split("\n").forEach((raw, i) => {
    const hidden = masked[i] ?? "";
    const line = hidden.trim();
    if (!line || /^(#|>|---|\|)/.test(line)) return;
    let spoken = true;
    let from = 0, to = raw.length;
    if (line.startsWith("[")) {
      // [قول: من | النص]: النص وحده (D250)؛ وغيرها من الوسوم ([آية]، [حديث]…) لا يُفحص
      const q = /^(\s*\[قول:\s*[^|\]]*\|\s*)([\s\S]*?)\]\s*$/.exec(hidden);
      if (!q) return;
      from = q[1]!.length;
      to = from + q[2]!.length;
      spoken = false;
    }
    for (const x of splitSentences(raw.slice(from, to), hidden.slice(from, to))) sentences.push({ ...x, line: i + 1, spoken });
  });
  return { titles, sentences };
};

/** كل إصابات السكريبت: العنوان والبدائل، ثم نص الراوي (بداية الحلقة أول ثلاث جمل) */
export const aiPhrasesInScript = (script: string, o: { channel?: string } = {}): AiPhraseHit[] => {
  const { titles, sentences } = scriptSpokenSentences(script);
  return [
    ...titles.flatMap((t, i) => aiPhrasesInText(t, i === 0 ? "السكريبت: العنوان" : `السكريبت: العنوان البديل ${i}`, o)),
    ...phraseHits(sentences, "السكريبت", { channel: o.channel, startCount: EPISODE_START_SENTENCES }),
    ...superlativeHits(sentences, "السكريبت"),
    ...questionHits(sentences, "السكريبت", HOOK_SENTENCES),
  ];
};

/**
 * D280: نص الراوي في خطة بلا سكريبت (إعلان القناة 000-trailer، وما شابهه): عنوان الخطة ونص كل مشهد وأقوال الشخصيات
 * فيه، بمعرّف المشهد مكانًا. لا تُفحص خطة لها script.md (نصها هو السكريبت نفسه، يُفحص هناك).
 */
export const aiPhrasesInPlan = (plan: unknown, o: { channel?: string } = {}): AiPhraseHit[] => {
  const p = plan as { title?: unknown; chapters?: { scenes?: { id?: unknown; narration?: unknown }[] }[] } | null;
  if (!p || !Array.isArray(p.chapters)) return [];
  const out: AiPhraseHit[] = typeof p.title === "string" && p.title.trim() ? aiPhrasesInText(p.title, "plan.json: العنوان", o) : [];
  const all: Sentence[] = [];
  for (const c of p.chapters) for (const s of c.scenes ?? []) {
    if (typeof s.narration !== "string" || !s.narration.trim()) continue;
    const ss: Sentence[] = splitSentences(s.narration);
    const where = `plan.json: المشهد ${String(s.id ?? "")}`;
    // بداية الحلقة: أول ثلاث جمل من الخطة كلها
    out.push(...phraseHits(ss, where, { channel: o.channel, startCount: Math.max(0, EPISODE_START_SENTENCES - all.length) }), ...superlativeHits(ss, where));
    all.push(...ss);
  }
  return [...out, ...questionHits(all, "plan.json", HOOK_SENTENCES)];
};

export const blockingAiPhrases = (hits: readonly AiPhraseHit[]) => hits.filter((h) => h.level === "error");

/** سطر واحد لإصابة: «العبارة» في المكان (السطر) ← البديل */
export const formatAiPhraseHit = (h: AiPhraseHit): string =>
  `${h.level === "error" ? "✗" : "!"} «${h.phrase}» — ${h.where}${h.line ? ` (السطر ${h.line})` : ""}: «${h.sentence.length > 140 ? `${h.sentence.slice(0, 140)}…` : h.sentence}» ← ${h.suggestion}`;

/** رسالة المنع (D268): تسمي كل عبارة ومكانها والبديل */
export const aiPhrasesRefusal = (hits: readonly AiPhraseHit[]): string | null => {
  const e = blockingAiPhrases(hits);
  if (!e.length) return null;
  return `لا يُعتمد نص فيه عبارات بأسلوب الذكاء الاصطناعي (D268): ${e.length} موضعًا. أعد كتابتها جملة مباشرة بمعلومة أو سؤالًا حقيقيًا، ثم اعتمد.\n${e
    .slice(0, 8).map(formatAiPhraseHit).join("\n")}${e.length > 8 ? `\n… و${e.length - 8} غيرها (npx bal -c <القناة> ai-phrases <الحلقة>)` : ""}`;
};

/** يرمي رسالة المنع إن وُجدت عبارة */
export const assertNoAiPhrases = (hits: readonly AiPhraseHit[]): void => {
  const why = aiPhrasesRefusal(hits);
  if (why) throw new Error(why);
};
