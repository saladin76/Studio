/**
 * D281: دقيقة «مشاهد حقيقية وحركة» من 002 بصوت الراوي (تجربة بإذن المالك؛ بالمزوّد المزيف وحده، لا مفتاح ولا شبكة):
 * - التكلفة تُطبع أولًا، ولا طلب صوت واحد بلا --confirm-credits يساوي التقدير حرفًا.
 * - جمل الدقيقة وحدها بنصها، عبر العميل القائم وحارس القرآن، بنموذج الاستوديو (eleven_v4) ونبرة «زبدة الكتب» 001.
 * - لا آية ولا بسملة تُرسل أبدًا: جملة الآية خارج كلام الدقيقة، وما يتسلل يوقفه الحارس قبل أي طلب.
 * - مجلد التجربة خارج الحلقة؛ والمدفوع لا يُعاد توليده؛ وتوقيت المشاهد من الصوت نفسه.
 */
import { describe, expect, it, beforeAll } from "vitest";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.BAL_CHANNEL = "zubdat-alkutub";
const V = await import("../src/render/worker/historyMinuteVoice");
const { rsMinutePlan, rsMinuteScene, RS_SHOTS } = await import("../src/remotion/zubdat/realScenes/shots");
const { trialMinuteSpec } = await import("../src/render/worker/trialMinutes");
const { createVoiceClient } = await import("../src/voice/elevenlabs");
const { fakeVoiceProvider, FAKE_VOICE_ID } = await import("../src/voice/fakeVoice");
const { QuranTtsError } = await import("../src/voice/quranGuard");
const { resolveScriptPath } = await import("../src/script/episodes");
const config = (await import("../config.json")).default;

const fake = () => { const provider = fakeVoiceProvider(); return { provider, client: createVoiceClient(provider, { voiceId: FAKE_VOICE_ID }) }; };
const TONE = trialMinuteSpec("zubdat-real-scenes").tone;

describe("دقيقة «مشاهد حقيقية وحركة» بصوت الراوي (D281)", () => {
  let scriptPath = "", episodeDir = "", ctx: Awaited<ReturnType<typeof V.loadSendCtx>>;
  beforeAll(async () => {
    scriptPath = await resolveScriptPath("002");
    episodeDir = path.dirname(scriptPath);
    ctx = await V.loadSendCtx(scriptPath);
  });

  it("التقدير: جمل الدقيقة وحدها بنصها، وحروفها المرسلة فعلًا ورصيدها، بنموذج الاستوديو ونبرة 001", () => {
    const plan = rsMinutePlan();
    const e = V.estimateMinuteVoice(plan, ctx, {}, TONE);
    expect(e.model).toBe(config.voice.modelId);
    expect(e.tone).toBe("dramatic");
    expect(e.rows.map((r) => r.text).join(" ")).toBe(plan.chapters[0]!.scenes.map((s) => s.narration).join(" "));
    expect(e.chars).toBe(e.rows.reduce((n, r) => n + [...r.body].length, 0));
    expect(e.credits).toBe(Math.ceil(e.chars * config.voice.creditsPerChar));
    for (const r of e.rows) { expect(r.body).toContain(r.send); expect(r.send).not.toMatch(/[﴿﴾]|بسم الله الرحمن الرحيم/); }
    // eslint-disable-next-line no-console
    console.log(`D281 minute voice: ${e.rows.length} sentences, ${e.chars} chars ≈ ${e.credits} credits (${e.model}, ${e.tone})`);
  });

  it("جملة الآية لا تدخل كلام الدقيقة (تظهر مكتوبة)، وما يتسلل يوقفه حارس القرآن قبل أي طلب", async () => {
    const s = rsMinuteScene(RS_SHOTS[1]!, 1);
    expect(s.narration).not.toMatch(/﴿/);
    const plan = rsMinutePlan();
    const sc = plan.chapters[0]!.scenes[1]!;
    sc.narration = `${sc.narration} ﴿إياك نعبد وإياك نستعين﴾.`;
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx, {}, TONE);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, confirmCredits: est.credits })).rejects.toBeInstanceOf(QuranTtsError);
    expect(provider.calls.some((c) => c.text.includes("نستعين"))).toBe(false);
  });

  it("لا طلب بلا تأكيد الرصيد حرفًا، ولا مجلد تجربة داخل الحلقة", async () => {
    const plan = rsMinutePlan();
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx, {}, TONE);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, confirmCredits: undefined })).rejects.toThrow(`--confirm-credits ${est.credits}`);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, confirmCredits: est.credits - 1 })).rejects.toThrow(/تأكيد الرصيد/);
    await expect(V.generateMinuteVoice(plan, { outDir: path.join(episodeDir, "trial"), episodeDir, ctx, client, tone: TONE, confirmCredits: est.credits })).rejects.toThrow(/خارج مجلد الحلقة/);
    expect(provider.calls).toHaveLength(0);
  });

  it("التوليد بالتأكيد: جملة جملة في مجلد التجربة بنبرة 001، ثم لا يُعاد المدفوع؛ والتوقيت من الصوت", async () => {
    const plan = rsMinutePlan();
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-zminute-"));
    const before = existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null;
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx, {}, TONE);
    const man = await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, tone: TONE, confirmCredits: est.credits });
    expect(provider.calls).toHaveLength(est.rows.length);
    expect(provider.calls.map((c) => c.text)).toEqual(est.rows.map((r) => r.body));
    expect(provider.calls.every((c) => c.body!.model_id === config.voice.modelId)).toBe(true);
    expect(man.tone).toBe("dramatic");
    expect(man.credits).toBe(est.credits);
    const again = fake();
    await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client: again.client, tone: TONE, confirmCredits: undefined });
    expect(again.provider.calls).toHaveLength(0);
    expect(existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null).toEqual(before);
    const voiced = await V.composeMinuteVoice(plan, out);
    for (const s of voiced.plan.chapters[0]!.scenes) {
      const c = voiced.clips[s.id]!;
      expect(c.text).toBe(s.narration.trim());
      expect(c.words.length).toBe(s.narration.trim().split(/\s+/).length);
      expect(s.durationSec!).toBeGreaterThanOrEqual(c.duration);
      expect(path.dirname(c.source)).toBe(V.minuteVoiceDir(out));
    }
  }, 120_000);
});
