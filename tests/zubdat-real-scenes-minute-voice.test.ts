/**
 * D281: دقيقة «مشاهد حقيقية وحركة» من 001 المعتمدة (قرار المالك ١ ديسمبر) بصوت الراوي (تجربة بإذن المالك؛ بالمزوّد المزيف
 * وحده، لا مفتاح ولا شبكة):
 * - التكلفة تُطبع أولًا، ولا طلب صوت واحد بلا --confirm-credits يساوي التقدير حرفًا.
 * - جمل الدقيقة وحدها بنصها، عبر العميل القائم وحارس القرآن، بنموذج الاستوديو (eleven_v4) ونبرة «زبدة الكتب» 001.
 * - لا آية ولا بسملة تُرسل أبدًا: جملة الآية خارج كلام الدقيقة، وما يتسلل يوقفه الحارس قبل أي طلب.
 * - مجلد التجربة خارج الحلقة؛ والمدفوع لا يُعاد توليده؛ وتوقيت المشاهد من الصوت نفسه.
 * - D281 (متابعة): إعدادان بعلَم --voice-preset: «studio» (إعدادات الاستوديو وأمر أداء النبرة) و«site» (تشابه ٠٫٩٠، وتعبير
 *   ٠٫٤٠ للنماذج التي تقبله وحدها، وسرعة ١ بلا تمديد، وبلا أمر أداء)؛ لكلٍّ تقديره وتأكيده ومجلده.
 */
import { describe, expect, it, beforeAll } from "vitest";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.BAL_CHANNEL = "zubdat-alkutub";
const V = await import("../src/render/worker/historyMinuteVoice");
const { rsMinutePlan, rsMinuteScene } = await import("../src/remotion/zubdat/realScenes/shots");
const { RS_MINUTE_001 } = await import("../src/remotion/zubdat/realScenes/minute001");
const { trialMinuteSpec } = await import("../src/render/worker/trialMinutes");
const { createVoiceClient } = await import("../src/voice/elevenlabs");
const { fakeVoiceProvider, FAKE_VOICE_ID } = await import("../src/voice/fakeVoice");
const { QuranTtsError } = await import("../src/voice/quranGuard");
const { resolveScriptPath } = await import("../src/script/episodes");
const { capsFor } = await import("../src/voice/models");
const config = (await import("../config.json")).default;

const fake = () => { const provider = fakeVoiceProvider(); return { provider, client: createVoiceClient(provider, { voiceId: FAKE_VOICE_ID }) }; };
const SPEC = trialMinuteSpec("zubdat-real-scenes");
const TONE = SPEC.tone;

describe("دقيقة «مشاهد حقيقية وحركة» من 001 بصوت الراوي (D281)", () => {
  let scriptPath = "", episodeDir = "", ctx: Awaited<ReturnType<typeof V.loadSendCtx>>;
  beforeAll(async () => {
    expect(SPEC.episode).toBe("001");
    scriptPath = await resolveScriptPath(SPEC.episode);
    episodeDir = path.dirname(scriptPath);
    ctx = await V.loadSendCtx(scriptPath);
  });

  it("التقدير: جمل الدقيقة وحدها بنصها، وحروفها المرسلة فعلًا ورصيدها، بنموذج الاستوديو ونبرة 001 (studio)", () => {
    const plan = rsMinutePlan();
    const e = V.estimateMinuteVoice(plan, ctx, {}, TONE);
    expect(e.model).toBe(config.voice.modelId);
    expect(e.tone).toBe("warm"); // D293
    expect(e.preset).toBe("studio");
    expect(e.rows.map((r) => r.text).join(" ")).toBe(plan.chapters[0]!.scenes.map((s) => s.narration).join(" "));
    expect(e.chars).toBe(e.rows.reduce((n, r) => n + [...r.body].length, 0));
    expect(e.credits).toBe(Math.ceil(e.chars * config.voice.creditsPerChar));
    for (const r of e.rows) { expect(r.body).toContain(r.send); expect(r.send).not.toMatch(/[﴿﴾]|بسم الله الرحمن الرحيم/); }
    // eslint-disable-next-line no-console
    console.log(`D281 001 minute voice [studio]: ${e.rows.length} sentences, ${e.chars} chars ≈ ${e.credits} credits (${e.model}, ${e.tone})`);
  });

  it("إعداد «site»: بلا أمر أداء (الحروف = النص المرسل وحده)، وتشابه ٠٫٩٠، والتعبير للنماذج التي تقبله وحدها، وسرعة ١ بلا تمديد", () => {
    const plan = rsMinutePlan();
    const studio = V.estimateMinuteVoice(plan, ctx, {}, TONE, "studio");
    const site = V.estimateMinuteVoice(plan, ctx, {}, TONE, "site");
    expect(site.preset).toBe("site");
    expect(site.rows.map((r) => r.send)).toEqual(studio.rows.map((r) => r.send));
    for (const r of site.rows) expect(r.body).toBe(r.send);
    expect(site.chars).toBe(site.rows.reduce((n, r) => n + [...r.send].length, 0));
    if (capsFor(site.model).tags) expect(studio.chars).toBeGreaterThan(site.chars);
    const t = V.presetTune("site", site.model, TONE);
    expect(t.direction).toBeUndefined();
    expect(t.similarityBoost).toBe(0.9);
    expect(t.style).toBe(0.4);
    expect(V.presetPostSpeed("site", site.model, t)).toBe(1);
    expect(V.presetPostSpeed("site", "eleven_multilingual_v2", t)).toBe(1);
    const sum = V.presetSummary("site", site.model, TONE);
    expect(sum.direction).toBeNull();
    expect(sum.style).toBe(capsFor(site.model).style ? 0.4 : null);
    // studio كما هو: أمر أداء النبرة، وتشابه الاستوديو، والتمديد بعد التوليد للنماذج التي لا تقبل السرعة
    const st = V.presetTune("studio", site.model, TONE);
    expect(st.similarityBoost).toBeUndefined();
    expect(V.presetSummary("studio", site.model, TONE).similarityBoost).toBe(config.voice.similarityBoost);
    if (capsFor(site.model).speed === "post") expect(V.presetPostSpeed("studio", site.model, st)).toBe(st.speed);
    expect(V.minuteVoiceDir("/x", "studio")).toBe(path.join("/x", "voice"));
    expect(V.minuteVoiceDir("/x", "site")).toBe(path.join("/x", "voice-site"));
    expect(() => V.assertMinutePreset("loud")).toThrow(/--voice-preset/);
    expect(V.assertMinutePreset(undefined)).toBe("studio");
    // eslint-disable-next-line no-console
    console.log(`D281 001 minute voice [site]: ${site.rows.length} sentences, ${site.chars} chars ≈ ${site.credits} credits (${site.model})`);
  });

  it("جملة الآية لا تدخل كلام الدقيقة (تظهر مكتوبة)، وما يتسلل يوقفه حارس القرآن قبل أي طلب", async () => {
    const s = rsMinuteScene(RS_MINUTE_001[1]!, 1);
    expect(s.narration).not.toMatch(/﴿/);
    const plan = rsMinutePlan();
    const sc = plan.chapters[0]!.scenes[1]!;
    sc.narration = `${sc.narration} ﴿إياك نعبد وإياك نستعين﴾.`;
    for (const preset of V.MINUTE_VOICE_PRESETS) {
      const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
      const { provider, client } = fake();
      const est = V.estimateMinuteVoice(plan, ctx, {}, TONE, preset);
      await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, preset, confirmCredits: est.credits })).rejects.toBeInstanceOf(QuranTtsError);
      expect(provider.calls.some((c) => c.text.includes("نستعين"))).toBe(false);
    }
  });

  it("لا طلب بلا تأكيد الرصيد حرفًا لكل إعداد، ولا مجلد تجربة داخل الحلقة", async () => {
    const plan = rsMinutePlan();
    for (const preset of V.MINUTE_VOICE_PRESETS) {
      const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
      const { provider, client } = fake();
      const est = V.estimateMinuteVoice(plan, ctx, {}, TONE, preset);
      await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, preset, confirmCredits: undefined })).rejects.toThrow(`--confirm-credits ${est.credits}`);
      await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, preset, confirmCredits: est.credits - 1 })).rejects.toThrow(/تأكيد الرصيد/);
      await expect(V.generateMinuteVoice(plan, { outDir: path.join(episodeDir, "trial"), episodeDir, ctx, client, tone: TONE, preset, confirmCredits: est.credits })).rejects.toThrow(/خارج مجلد الحلقة/);
      expect(provider.calls).toHaveLength(0);
    }
    // تقدير «studio» لا يؤكد «site» (الحروف تختلف بأمر الأداء)
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
    const { provider, client } = fake();
    const studio = V.estimateMinuteVoice(plan, ctx, {}, TONE, "studio"), site = V.estimateMinuteVoice(plan, ctx, {}, TONE, "site");
    if (studio.credits !== site.credits)
      await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, preset: "site", confirmCredits: studio.credits })).rejects.toThrow(`--confirm-credits ${site.credits}`);
    expect(provider.calls).toHaveLength(0);
  });

  it("التوليد بالتأكيد للإعدادين: جملة جملة كلٌّ في مجلده بإعداداته، ثم لا يُعاد المدفوع؛ والتوقيت من الصوت", async () => {
    const plan = rsMinutePlan();
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
    const before = existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null;
    for (const preset of V.MINUTE_VOICE_PRESETS) {
      const { provider, client } = fake();
      const est = V.estimateMinuteVoice(plan, ctx, {}, TONE, preset);
      const man = await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, preset, confirmCredits: est.credits });
      expect(provider.calls).toHaveLength(est.rows.length);
      expect(provider.calls.map((c) => c.text)).toEqual(est.rows.map((r) => r.body));
      expect(provider.calls.every((c) => c.body!.model_id === config.voice.modelId)).toBe(true);
      const vs = provider.calls.map((c) => c.body!.voice_settings as Record<string, unknown>);
      if (preset === "site") {
        expect(provider.calls.every((c) => !c.text.startsWith("["))).toBe(true);
        expect(vs.every((v) => v.similarity_boost === 0.9)).toBe(true);
        expect(vs.every((v) => (capsFor(est.model).style ? v.style === 0.4 : !("style" in v)))).toBe(true);
      } else {
        if (capsFor(est.model).tags) expect(provider.calls.every((c) => c.text.startsWith("["))).toBe(true);
        expect(vs.every((v) => v.similarity_boost === config.voice.similarityBoost)).toBe(true);
      }
      expect(man.tone).toBe("warm"); // D293
      expect(man.preset).toBe(preset);
      expect(man.credits).toBe(est.credits);
      const again = fake();
      await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client: again.client, tone: TONE, preset, confirmCredits: undefined });
      expect(again.provider.calls).toHaveLength(0);
      const voiced = await V.composeMinuteVoice(plan, out, preset);
      for (const s of voiced.plan.chapters[0]!.scenes) {
        const c = voiced.clips[s.id]!;
        expect(c.text).toBe(s.narration.trim());
        expect(c.words.length).toBe(s.narration.trim().split(/\s+/).length);
        expect(s.durationSec!).toBeGreaterThanOrEqual(c.duration);
        expect(path.dirname(c.source)).toBe(V.minuteVoiceDir(out, preset));
      }
      // حارس اللقطة يقبل مقاطع التجربة نفسها (كما يركّبها submitTrialMinute)
      const mediaVoice = Object.fromEntries(Object.entries(voiced.clips).map(([id, { source: _s, ...c }]) => [id, c]));
      expect(() => V.assertTrialMinuteVoice(mediaVoice, { voiced, trialVoiceDir: V.minuteVoiceDir(out, preset), episodeVoiceDir: path.join(episodeDir, "voice"), episodeVoiceFiles: before ?? [] })).not.toThrow();
    }
    // مجلدان منفصلان، وكل سجل بإعداده
    expect(readdirSync(V.minuteVoiceDir(out, "studio")).some((f) => f.endsWith(".mp3"))).toBe(true);
    expect(readdirSync(V.minuteVoiceDir(out, "site")).some((f) => f.endsWith(".mp3"))).toBe(true);
    expect((await V.readMinuteVoice(out, "site"))!.preset).toBe("site");
    expect(existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null).toEqual(before);
  }, 240_000);

  it("D281 (إصلاح): لقطة الدقيقة بلا صوت الحلقة (001 لها صوت معتمد بمعرّفات المشاهد نفسها)، والحارس يرفض صوت الحلقة كلامًا للدقيقة", async () => {
    const trial = "/tmp/out/voice", epVoice = "/repo/episodes/001-x/voice";
    const ok = { voiced: { clips: { "c1-s1": { file: "minute-c1-s1-ab.wav", source: `${trial}/minute-c1-s1-ab.wav` } } }, trialVoiceDir: trial, episodeVoiceDir: epVoice, episodeVoiceFiles: ["c1-s1-11.mp3"] };
    // الصامتة: لا صوت أبدًا
    expect(() => V.assertTrialMinuteVoice({}, { ...ok, voiced: null })).not.toThrow();
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "c1-s1-11.mp3" } }, { ...ok, voiced: null })).toThrow(/صوت الحلقة/);
    // المصوَّتة: مقاطع التجربة نفسها وحدها
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "minute-c1-s1-ab.wav" } }, ok)).not.toThrow();
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "c1-s1-11.mp3" } }, ok)).toThrow(/ليس ملف صوت التجربة/);
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "minute-c1-s1-ab.wav" }, "c1-s2": { file: "c1-s2-22.mp3" } }, ok)).toThrow(/ليست مقاطع صوت التجربة/);
    expect(() => V.assertTrialMinuteVoice({}, ok)).toThrow(/ليست مقاطع صوت التجربة/);
    // مصدر من voice/ الحلقة أو باسم ملف من فهرسها: مرفوض ولو سُمّي مقطع تجربة
    const fromEp = { ...ok, voiced: { clips: { "c1-s1": { file: "c1-s1-11.mp3", source: `${epVoice}/c1-s1-11.mp3` } } } };
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "c1-s1-11.mp3" } }, fromEp)).toThrow(/من صوت الحلقة/);
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "c1-s1-11.mp3" } }, { ...fromEp, trialVoiceDir: epVoice })).toThrow(/من صوت الحلقة/);
    const sameName = { ...ok, voiced: { clips: { "c1-s1": { file: "c1-s1-11.mp3", source: `${trial}/c1-s1-11.mp3` } } } };
    expect(() => V.assertTrialMinuteVoice({ "c1-s1": { file: "c1-s1-11.mp3" } }, sameName)).toThrow(/من صوت الحلقة/);
    // الإرسال: صوت الحلقة لا يُنسخ إلى اللقطة أصلًا، والحارس قبل النشر (قبل التركيب وبعده)
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(path.join(process.cwd(), "src/render/worker/macJobs.ts"), "utf8");
    const fn = src.slice(src.indexOf("export const submitTrialMinute"), src.indexOf("export const endingsMinutePlan"));
    expect(fn).toContain("prepareRenderMedia(ep, plan, { requireApprovedQuran: false, voice: false })");
    expect(fn.indexOf("assertTrialMinuteVoice(media.voice, { voiced: null")).toBeGreaterThan(0);
    expect(fn.indexOf("assertTrialMinuteVoice(media.voice, { voiced,")).toBeLessThan(fn.indexOf("publishSnapshot("));
    expect(fn.indexOf("assertTrialMinuteVoice(media.voice, { voiced,")).toBeGreaterThan(fn.indexOf("if (voiced) {"));
    const collect = readFileSync(path.join(process.cwd(), "src/plan/collect.ts"), "utf8");
    expect(collect).toContain("opts.voice === false ? {} : voiceForPlan(all.voice, plan)");
    // الإعادة بعد التوليد المدفوع: لا تأكيد مطلوب لصفر رصيد
    const cli = readFileSync(path.join(process.cwd(), "src/cli/index.ts"), "utf8");
    expect(cli).toContain("if (!est.pending.length) console.log(`كل جمل الدقيقة مولَّدة من قبل");
  });
});
