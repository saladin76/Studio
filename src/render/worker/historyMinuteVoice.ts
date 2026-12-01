/**
 * D271 — الدقيقة التجريبية لـ«التاريخ بالشخصيات» (024) **بصوت الراوي** مرة واحدة (إذن المالك ٣٠ نوفمبر: تجربة واحدة
 * بقرابة ٨٠٠ رصيد، والسكريبت ما زال مسودة).
 *
 * - الجمل: جمل الدقيقة وحدها (`minutePlan`) بنصها حرفًا، جملةً جملة (D50)، ولا جملة غيرها.
 * - الصوت: صوت المالك المستنسخ ونموذج الاستوديو وإعداداته (config.voice، نبرة «وثائقي رصين» الأكثر في «دفاتر الزمن» 001،
 *   وقاموس النطق للقناة والثابت عند الإرسال)، عبر العميل القائم وحده (`createVoiceClient`): حارس القرآن
 *   `assertNoQuranForTts` قبل بناء أي طلب. لا مفتاح هنا: العميل يُمرَّر (elevenLabsFromEnv في السطر، والمزوّد المزيف في الاختبار).
 * - التكلفة أولًا: `estimateMinuteVoice` يحسب الحروف المرسلة والرصيد، والتوليد يرفض بلا `confirmCredits` يساوي التقدير حرفًا.
 * - لا يدخل الحلقة أبدًا: الملفات في مجلد التجربة (`<out>/voice/`) خارج voice/ الحلقة، ولا يُكتب sentences.json ولا index.json
 *   ولا السجل الموقّع ولا الحزمة. الجملة المولَّدة لا تُولَّد ثانية (يُعاد استعمال ملفها بالنص المرسل نفسه)، ولا يُحذف تسجيل مدفوع.
 * - التوقيت: كلمات كل مشهد من توقيت الصوت نفسه (alignment)، فيظهر كل عنصر عند كلمته المنطوقة، ومدة المشهد من صوته.
 * - D281: الوحدة نفسها لكل دقيقة لها مواصفة (src/render/worker/trialMinutes.ts)، والنبرة من المواصفة (`tone`).
 * - D281 (متابعة، ١ ديسمبر): إعدادان للمقارنة بعلَم `--voice-preset`، لكلٍّ تقديره وتأكيده ومجلده:
 *   «studio» (الافتراضي): إعدادات الاستوديو كما هي (config.voice، وأمر أداء النبرة، والسرعة بعد التوليد)، في `<out>/voice/`.
 *   «site»: كإعدادات موقع ElevenLabs: تشابه ٠٫٩٠، وتعبير ٠٫٤٠ إن قبله النموذج (eleven_v4 لا يقبله فيُحذف)، وسرعة ١٫٠ بلا تمديد
 *   بعد التوليد، و**بلا** أمر أداء أول النص؛ في `<out>/voice-site/`. الثبات من config.voice.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import config from "../../../config.json";
import type { Plan, PlanScene } from "../../plan/types";
import type { VoiceClip } from "../../voice/generate";
import type { ElevenLabsClient } from "../../voice/elevenlabs";
import { capsFor, dropTagWords, withDirection } from "../../voice/models";
import type { Tune } from "../../voice/elevenlabs";
import { voiceSettingsFor, type Tone } from "../../voice/tones";
import { applyTempo, scaleTimes } from "../../voice/tempo";
import { alignmentToWords, wordsForCaptions, type TimedWord } from "../../voice/words";
import { estimateWords } from "../../voice/generate";

export const MINUTE_VOICE_TONE: Tone = "documentary";
/** صمت بين جملتين في المشهد، ورأس قبل أول كلمة، وذيل بعد آخرها (ثوانٍ).
 *  D274: الصمت بين مشهدين كان ~١٫٢٥ ث (ذيل ٠٫٦ + رأس ٠٫٣ + تقريب ٠٫٠٥ + خفوت آخر الكلمة)؛ صار ~٠٫٥ ث (HC_SCENE_GAP):
 *  رأس ٠٫١ وذيل ٠٫٢ وبلا تقريب للأعلى، والباقي خفوت الكلمة نفسها. */
export const MINUTE_GAP = 0.35, MINUTE_LEAD = 0.1, MINUTE_TAIL = 0.2;
export const MINUTE_VOICE_SOURCE = "history-minute-trial";

/** D281 (متابعة): إعداد صوت التجربة */
export type MinuteVoicePreset = "studio" | "site";
export const MINUTE_VOICE_PRESETS: readonly MinuteVoicePreset[] = ["studio", "site"];
/** «site»: كإعدادات موقع ElevenLabs (التعبير يُرسل للنماذج التي تقبله وحدها، والسرعة ١ بلا تمديد، وبلا أمر أداء) */
export const SITE_VOICE = { similarityBoost: 0.9, style: 0.4, speed: 1 } as const;
export const assertMinutePreset = (x: string | undefined): MinuteVoicePreset => {
  const p = (x ?? "studio") as MinuteVoicePreset;
  if (!MINUTE_VOICE_PRESETS.includes(p)) throw new Error(`--voice-preset: «${x}» غير معروف (المتاح: ${MINUTE_VOICE_PRESETS.join("، ")})`);
  return p;
};

export type MinuteSentence = { key: string; sceneId: string; index: number; text: string };
export type MinuteSend = MinuteSentence & { send: string; original: string[]; owner: number[]; body: string; chars: number };
export type MinuteVoiceTake = { key: string; sceneId: string; text: string; sent: string; file: string; duration: number; words: TimedWord[]; timing: "aligned" | "estimated"; at: string };
export type MinuteVoiceManifest = { version: 1; tone: Tone; model: string; credits: number; chars: number; takes: Record<string, MinuteVoiceTake>;
  /** D281 (متابعة): إعداد الصوت (غيابه في السجلات القديمة = «studio») */ preset?: MinuteVoicePreset };

/** جمل الدقيقة بترتيبها (مشهدًا مشهدًا)، بنصها حرفًا */
export const minuteSentences = (plan: Plan): MinuteSentence[] =>
  plan.chapters.flatMap((c) => c.scenes).flatMap((s) =>
    s.narration.split(/(?<=[.؟!])\s+/).map((x) => x.trim()).filter(Boolean).map((text, index) => ({ key: `${s.id}-${index}`, sceneId: s.id, index, text })));

type SendCtx = { send: (text: string) => { text: string; original: string[]; owner: number[] } };
/** ما يُرسل لكل جملة: النطق (تشكيل الحلقة إن وُجد) وقاموس النطق للقناة والثابت، كما يرسله الاستوديو (sendOf) */
export const loadSendCtx = async (scriptPath: string): Promise<SendCtx> => {
  const { speechContextFor } = await import("../../voice/generate");
  const { loadLexicon } = await import("../../voice/lexicon");
  const { sendOf } = await import("../../voice/sentenceContext");
  const ctx = { speech: await speechContextFor(scriptPath), lexicon: (await loadLexicon()).entries, says: [] } as unknown as Parameters<typeof sendOf>[0];
  return { send: (text) => { const r = sendOf(ctx, { text, kind: "narration", corrections: [] }); return { text: r.text, original: r.original, owner: r.owner }; } };
};

export const minuteModel = () => process.env.ELEVENLABS_MODEL_ID || config.voice.modelId;
/** D281: النبرة لكل دقيقة من مواصفتها (src/render/worker/trialMinutes.ts)؛ الافتراضي نبرة «دفاتر الزمن» 001 */
export const minuteTune = (model = minuteModel(), tone: Tone = MINUTE_VOICE_TONE) => voiceSettingsFor(undefined, tone, model)!;
/** إعدادات الطلب لكل إعداد: «studio» نبرة الاستوديو، و«site» إعدادات الموقع بلا أمر أداء (التعبير يحذفه العميل لنموذج لا يقبله) */
export const presetTune = (preset: MinuteVoicePreset, model = minuteModel(), tone: Tone = MINUTE_VOICE_TONE): Tune =>
  preset === "site" ? { stability: config.voice.stability, style: SITE_VOICE.style, speed: SITE_VOICE.speed, similarityBoost: SITE_VOICE.similarityBoost } : minuteTune(model, tone);
/** السرعة بعد التوليد: «site» بلا تمديد أبدًا؛ «studio» كالاستوديو (للنماذج التي لا تقبل السرعة) */
export const presetPostSpeed = (preset: MinuteVoicePreset, model: string, tune: Tune) =>
  preset === "site" ? 1 : capsFor(model).speed === "post" ? (tune.speed ?? config.voice.speed) : 1;
/** ما يُرسل فعلًا من الإعدادات (للطباعة قبل التأكيد) */
export const presetSummary = (preset: MinuteVoicePreset, model = minuteModel(), tone: Tone = MINUTE_VOICE_TONE) => {
  const t = presetTune(preset, model, tone), caps = capsFor(model);
  return { preset, model, stability: t.stability, similarityBoost: t.similarityBoost ?? config.voice.similarityBoost, style: caps.style ? t.style : null,
    speed: caps.speed === "native" ? t.speed : null, postTempo: presetPostSpeed(preset, model, t), direction: caps.tags ? t.direction ?? null : null };
};

/** التقدير قبل أي طلب: الحروف المرسلة فعلًا (بأمر الأداء للنماذج التي تأخذه) والرصيد بسعر config.voice.creditsPerChar */
export const estimateMinuteVoice = (plan: Plan, ctx: SendCtx, done: Record<string, MinuteVoiceTake> = {}, tone: Tone = MINUTE_VOICE_TONE, preset: MinuteVoicePreset = "studio") => {
  const model = minuteModel();
  const tune = presetTune(preset, model, tone);
  const caps = capsFor(model);
  const rows: MinuteSend[] = minuteSentences(plan).map((s) => {
    const r = ctx.send(s.text);
    const body = withDirection(caps, r.text, tune.direction);
    return { ...s, send: r.text, original: r.original, owner: r.owner, body, chars: [...body].length };
  });
  const pending = rows.filter((r) => done[r.key]?.sent !== r.send);
  const chars = pending.reduce((n, r) => n + r.chars, 0);
  return { model, tone, preset, rows, pending, chars, credits: Math.ceil(chars * config.voice.creditsPerChar) };
};

/** مجلد صوت التجربة لكل إعداد: «studio» في voice/ (كما كان)، و«site» في voice-site/، فلا يختلط صوتاهما */
export const minuteVoiceDir = (outDir: string, preset: MinuteVoicePreset = "studio") => path.join(outDir, preset === "studio" ? "voice" : `voice-${preset}`);
const manifestFile = (outDir: string, preset: MinuteVoicePreset = "studio") => path.join(minuteVoiceDir(outDir, preset), "minute-voice.json");
export const readMinuteVoice = async (outDir: string, preset: MinuteVoicePreset = "studio"): Promise<MinuteVoiceManifest | null> => {
  if (!existsSync(manifestFile(outDir, preset))) return null;
  const m = JSON.parse(await readFile(manifestFile(outDir, preset), "utf8")) as MinuteVoiceManifest;
  if ((m.preset ?? "studio") !== preset) throw new Error(`صوت ${minuteVoiceDir(outDir, preset)} بإعداد «${m.preset ?? "studio"}» لا «${preset}».`);
  return m;
};

/** مجلد التجربة لا يكون داخل مجلد الحلقة ولا داخل voice/ أي حلقة (لا يدخل الحلقة ولا مخزن الجمل) */
export const assertTrialOutside = (outDir: string, episodeDir: string) => {
  const o = path.resolve(outDir), e = path.resolve(episodeDir);
  if (o === e || o.startsWith(e + path.sep) || o.split(path.sep).includes("voice") || o.split(path.sep).includes("episodes"))
    throw new Error(`مجلد التجربة ${outDir} يجب أن يكون خارج مجلد الحلقة وخارج أي voice/ (التجربة لا تدخل الحلقة).`);
};

/**
 * يولّد جمل الدقيقة الناقصة بعد تأكيد الرصيد (confirmCredits يساوي التقدير حرفًا، وإلا لا طلب واحد)، جملةً جملة،
 * ويحفظ كل جملة فور توليدها (فانقطاع بعد جملة لا يضيّع ما دُفع، والتشغيل الثاني لا يعيد المدفوع).
 */
export const generateMinuteVoice = async (plan: Plan, o: { outDir: string; episodeDir: string; ctx: SendCtx; client: ElevenLabsClient; confirmCredits: number | undefined; log?: (m: string) => void;
  /** D281: نبرة الدقيقة (مواصفتها)، والافتراضي «وثائقي رصين» */ tone?: Tone;
  /** D281 (متابعة): إعداد الصوت، والافتراضي «studio» */ preset?: MinuteVoicePreset }) => {
  const log = o.log ?? (() => {});
  const preset = o.preset ?? "studio";
  assertTrialOutside(o.outDir, o.episodeDir);
  const prev = await readMinuteVoice(o.outDir, preset);
  const est = estimateMinuteVoice(plan, o.ctx, prev?.takes ?? {}, o.tone, preset);
  if (!est.pending.length) { log("كل جمل الدقيقة مولَّدة من قبل؛ لا طلب جديد."); return prev!; }
  if (o.confirmCredits !== est.credits)
    throw new Error(`التوليد يحتاج تأكيد الرصيد حرفًا (إعداد «${preset}»): ${est.pending.length} جملة، ${est.chars} حرفًا ≈ ${est.credits} رصيد. أعد الأمر مع --confirm-credits ${est.credits}`);
  const tune = presetTune(preset, est.model, est.tone);
  const speed = presetPostSpeed(preset, est.model, tune);
  const dir = minuteVoiceDir(o.outDir, preset);
  await mkdir(dir, { recursive: true });
  const man: MinuteVoiceManifest = prev ?? { version: 1, tone: est.tone, model: est.model, credits: 0, chars: 0, takes: {}, preset };
  const scenes = plan.chapters.flatMap((c) => c.scenes);
  for (const r of est.pending) {
    const scene = scenes.find((s) => s.id === r.sceneId)!;
    const nb = est.rows.filter((x) => x.sceneId === r.sceneId);
    const res = await o.client.tts(r.send, {
      previousText: nb.find((x) => x.index === r.index - 1)?.text, nextText: nb.find((x) => x.index === r.index + 1)?.text,
      tune, scene: { id: scene.id, template: scene.template, ayahKey: scene.ayahKey }, verses: [], source: MINUTE_VOICE_SOURCE, seed: config.voice.seed,
    });
    const audio = await applyTempo(res.audio, speed);
    const file = `${r.key}-${Date.now().toString(36)}.mp3`;
    await writeFile(path.join(dir, file), audio);
    const { audioDuration } = await import("../../voice/generate");
    let duration = (await audioDuration(path.join(dir, file))) ?? 0;
    const spoken = res.alignment ? scaleTimes(dropTagWords(alignmentToWords(res.alignment)), speed) : estimateWords(r.send, duration);
    if (!duration) duration = spoken.length ? spoken[spoken.length - 1]!.end : 0;
    man.takes[r.key] = { key: r.key, sceneId: r.sceneId, text: r.text, sent: r.send, file, duration, words: wordsForCaptions(r.original, r.owner, spoken),
      timing: res.alignment ? "aligned" : "estimated", at: new Date().toISOString() };
    man.chars += r.chars;
    man.credits += Math.ceil(r.chars * config.voice.creditsPerChar);
    await writeFile(manifestFile(o.outDir, preset), JSON.stringify(man, null, 1) + "\n");
    log(`✓ ${r.key} (${duration.toFixed(2)} ث، ${r.chars} حرفًا)`);
  }
  return man;
};

/**
 * صوت كل مشهد من جمله (بالترتيب، بصمت قصير بينها، بعد قص صمت كل جملة بحدود كلامها)، في مجلد التجربة.
 * يعيد الخطة المصوَّتة (مدة كل مشهد من صوته وذيل قصير) ومقاطع الصوت بكلماتها المؤقتة.
 */
export const composeMinuteVoice = async (plan: Plan, outDir: string, preset: MinuteVoicePreset = "studio"): Promise<{ plan: Plan; clips: Record<string, VoiceClip & { source: string }> }> => {
  const man = await readMinuteVoice(outDir, preset);
  if (!man) throw new Error(`لا صوت للدقيقة بإعداد «${preset}» بعد: ولّده أولًا (--voice --voice-preset ${preset} مع --confirm-credits).`);
  const { decode, SENTENCE_SAMPLE_RATE: SR } = await import("../../voice/sentenceStitch");
  const { measurePart } = await import("../../voice/dafatirParts");
  const { encodeWav } = await import("../../remotion/dafatir/audio/compose");
  const { createHash } = await import("node:crypto");
  const dir = minuteVoiceDir(outDir, preset);
  const clips: Record<string, VoiceClip & { source: string }> = {};
  const scenes: PlanScene[] = [];
  for (const s of plan.chapters.flatMap((c) => c.scenes)) {
    const list = minuteSentences({ ...plan, chapters: [{ number: 1, title: "", scenes: [s] }] });
    const missing = list.filter((x) => man.takes[x.key]?.text !== x.text);
    if (missing.length) throw new Error(`جمل بلا صوت مطابق لنصها: ${missing.map((x) => x.key).join("، ")}`);
    const parts = [];
    for (const x of list) {
      const take = man.takes[x.key]!;
      const pcm = await decode(path.join(dir, take.file));
      parts.push({ take, pcm, clip: measurePart(x.key, pcm, SR, take.words, () => {}).clip });
    }
    let t = MINUTE_LEAD;
    const words: TimedWord[] = [];
    const placed = parts.map((p) => {
      const at = t;
      words.push(...p.take.words.map((w) => ({ word: w.word, start: Math.max(0, w.start - p.clip.speechStart + at), end: Math.max(0, w.end - p.clip.speechStart + at) })));
      t = at + (p.clip.speechEnd - p.clip.speechStart) + MINUTE_GAP;
      return { ...p, at };
    });
    const speechEnd = t - MINUTE_GAP;
    const total = speechEnd + MINUTE_TAIL;
    const out = new Float32Array(Math.ceil(total * SR) + 1);
    for (const p of placed) {
      const a = Math.floor(p.clip.speechStart * SR), z = Math.min(p.pcm.length, Math.ceil(p.clip.speechEnd * SR)), at = Math.round(p.at * SR);
      for (let i = a; i < z && at + i - a < out.length; i++) out[at + i - a] = p.pcm[i]!;
    }
    const wav = encodeWav(out, SR);
    const hash = createHash("sha256").update(wav).digest("hex").slice(0, 16);
    const file = `minute-${s.id}-${hash}.wav`;
    await writeFile(path.join(dir, file), wav);
    clips[s.id] = { file, hash, text: s.narration.trim(), duration: total, words, source: path.join(dir, file) };
    scenes.push({ ...s, durationSec: Math.ceil(total * 100) / 100 });
  }
  return { plan: { ...plan, title: `${plan.title} — بصوت الراوي`, chapters: [{ ...plan.chapters[0]!, scenes }] }, clips };
};

/**
 * D281 (إصلاح ١ ديسمبر): حارس لقطة وسائط الدقيقة التجريبية قبل الإرسال. صوت الحلقة لا يُنسخ إلى اللقطة أصلًا
 * (prepareRenderMedia بـ voice: false؛ كان يُنسخ لحلقة لها صوت معتمد مثل «زبدة الكتب» 001 فيرفض الإرسال)، وهذا الحارس
 * يرفض أن يكون كلام الدقيقة صوت الحلقة بأي طريق: الدقيقة الصامتة بلا صوت أبدًا، والمصوَّتة مقاطعها هي مقاطع التجربة
 * نفسها حرفًا، كل مصدر داخل مجلد صوت التجربة وخارج voice/ الحلقة، ولا اسم ملف من فهرس صوت الحلقة.
 */
export const assertTrialMinuteVoice = (mediaVoice: Record<string, { file: string }>, o: {
  voiced: { clips: Record<string, { file: string; source: string }> } | null; trialVoiceDir: string; episodeVoiceDir: string; episodeVoiceFiles: Iterable<string> }) => {
  const ids = Object.keys(mediaVoice);
  if (!o.voiced) {
    if (ids.length) throw new Error("الدقيقة التجريبية: لقطة الوسائط فيها صوت الحلقة، وهو غير متوقع.");
    return;
  }
  const clips = o.voiced.clips;
  if (ids.length !== Object.keys(clips).length || ids.some((id) => !(id in clips)))
    throw new Error("الدقيقة التجريبية: مقاطع لقطة الوسائط ليست مقاطع صوت التجربة نفسها.");
  const inside = (p: string, dir: string) => { const a = path.resolve(p), d = path.resolve(dir); return a === d || a.startsWith(d + path.sep); };
  const epFiles = new Set(o.episodeVoiceFiles);
  for (const id of ids) {
    const c = clips[id]!;
    if (mediaVoice[id]!.file !== c.file || path.basename(c.source) !== c.file)
      throw new Error(`الدقيقة التجريبية: مقطع ${id} ليس ملف صوت التجربة نفسه.`);
    if (!inside(c.source, o.trialVoiceDir) || inside(c.source, o.episodeVoiceDir) || epFiles.has(c.file))
      throw new Error(`الدقيقة التجريبية: مقطع ${id} من صوت الحلقة، وكلام الدقيقة صوت التجربة وحده.`);
  }
};
