/**
 * D271: الدقيقة التجريبية من 024 بصوت الراوي (تجربة واحدة بإذن المالك؛ السكريبت مسودة):
 * - التكلفة تُطبع أولًا، ولا طلب صوت واحد بلا --confirm-credits يساوي التقدير حرفًا.
 * - جمل الدقيقة وحدها بنصها، عبر العميل القائم وحارس القرآن، بنموذج الاستوديو وإعداداته.
 * - مجلد التجربة خارج الحلقة؛ لا sentences.json ولا index.json ولا voice/ الحلقة؛ والمدفوع لا يُعاد توليده.
 * - توقيت المشاهد من الصوت نفسه. (بالمزوّد المزيف وحده؛ لا مفتاح ولا شبكة.)
 */
import { describe, expect, it, beforeAll } from "vitest";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.BAL_CHANNEL = "dafatir-alzaman";
const V = await import("../src/render/worker/historyMinuteVoice");
const { minutePlan } = await import("../src/remotion/dafatir/historyChars/shots");
const { createVoiceClient } = await import("../src/voice/elevenlabs");
const { fakeVoiceProvider, FAKE_VOICE_ID } = await import("../src/voice/fakeVoice");
const { QuranTtsError } = await import("../src/voice/quranGuard");
const { resolveScriptPath } = await import("../src/script/episodes");
const config = (await import("../config.json")).default;

const fake = () => { const provider = fakeVoiceProvider(); return { provider, client: createVoiceClient(provider, { voiceId: FAKE_VOICE_ID }) }; };

describe("الدقيقة التجريبية بصوت الراوي (D271)", () => {
  let scriptPath = "", episodeDir = "", ctx: Awaited<ReturnType<typeof V.loadSendCtx>>;
  beforeAll(async () => {
    scriptPath = await resolveScriptPath("024");
    episodeDir = path.dirname(scriptPath);
    ctx = await V.loadSendCtx(scriptPath);
  });

  it("التقدير: جمل الدقيقة وحدها بنصها، وحروفها المرسلة فعلًا ورصيدها، بنموذج الاستوديو", () => {
    const plan = minutePlan();
    const e = V.estimateMinuteVoice(plan, ctx);
    expect(e.model).toBe(config.voice.modelId);
    expect(e.rows.map((r) => r.text).join(" ")).toBe(plan.chapters[0]!.scenes.map((s) => s.narration).join(" "));
    expect(e.chars).toBe(e.rows.reduce((n, r) => n + [...r.body].length, 0));
    expect(e.credits).toBe(Math.ceil(e.chars * config.voice.creditsPerChar));
    for (const r of e.rows) expect(r.body).toContain(r.send);
  });

  it("لا طلب بلا تأكيد الرصيد حرفًا، ولا مجلد تجربة داخل الحلقة", async () => {
    const plan = minutePlan();
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-minute-"));
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, confirmCredits: undefined })).rejects.toThrow(`--confirm-credits ${est.credits}`);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, confirmCredits: est.credits - 1 })).rejects.toThrow(/تأكيد الرصيد/);
    await expect(V.generateMinuteVoice(plan, { outDir: path.join(episodeDir, "trial"), episodeDir, ctx, client, confirmCredits: est.credits })).rejects.toThrow(/خارج مجلد الحلقة/);
    expect(() => V.assertTrialOutside(path.join(out, "voice"), episodeDir)).toThrow();
    expect(provider.calls).toHaveLength(0);
  });

  it("حارس القرآن قبل أي طلب", async () => {
    const plan = minutePlan();
    const s = plan.chapters[0]!.scenes[1]!;
    s.narration = `${s.narration} ﴿وأن ليس للإنسان إلا ما سعى﴾.`;
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-minute-"));
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx);
    await expect(V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, confirmCredits: est.credits })).rejects.toBeInstanceOf(QuranTtsError);
    expect(provider.calls.some((c) => c.text.includes("سعى"))).toBe(false);
  });

  it("التوليد بالتأكيد: جملة جملة في مجلد التجربة، ثم لا يُعاد المدفوع؛ والتوقيت من الصوت", async () => {
    const plan = minutePlan();
    const out = mkdtempSync(path.join(os.tmpdir(), "bal-minute-"));
    const before = existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null;
    const { provider, client } = fake();
    const est = V.estimateMinuteVoice(plan, ctx);
    const man = await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client, confirmCredits: est.credits });
    expect(provider.calls).toHaveLength(est.rows.length);
    expect(provider.calls.map((c) => c.text)).toEqual(est.rows.map((r) => r.body));
    expect(provider.calls.every((c) => c.body!.model_id === config.voice.modelId)).toBe(true);
    expect(Object.keys(man.takes)).toHaveLength(est.rows.length);
    expect(man.credits).toBe(est.credits);
    // مرة ثانية: لا طلب (المدفوع لا يُعاد)، والتقدير صفر
    const again = fake();
    await V.generateMinuteVoice(plan, { outDir: out, episodeDir, ctx, client: again.client, confirmCredits: undefined });
    expect(again.provider.calls).toHaveLength(0);
    expect(V.estimateMinuteVoice(plan, ctx, man.takes).credits).toBe(0);
    // لا شيء في مجلد الحلقة
    expect(existsSync(path.join(episodeDir, "voice")) ? readdirSync(path.join(episodeDir, "voice")) : null).toEqual(before);
    expect(existsSync(path.join(episodeDir, "plan.json"))).toBe(false);
    // التركيب: لكل مشهد صوته بنص المشهد حرفًا، وكلماته متصاعدة، ومدة المشهد تغطي صوته
    const voiced = await V.composeMinuteVoice(plan, out);
    for (const s of voiced.plan.chapters[0]!.scenes) {
      const c = voiced.clips[s.id]!;
      expect(c.text).toBe(s.narration.trim());
      expect(c.words.length).toBe(s.narration.trim().split(/\s+/).length);
      for (let i = 1; i < c.words.length; i++) expect(c.words[i]!.start).toBeGreaterThanOrEqual(c.words[i - 1]!.start);
      expect(c.words[0]!.start).toBeGreaterThan(0);
      expect(s.durationSec!).toBeGreaterThanOrEqual(c.duration);
      // D274: الصمت بين مشهدين ~٠٫٥ ث: رأس + ذيل قصيران، ومدة المشهد بلا تقريب زائد
      expect(c.duration - Math.max(...c.words.map((w) => w.end))).toBeLessThanOrEqual(V.MINUTE_TAIL + 0.2);
      expect(s.durationSec! - c.duration).toBeLessThan(0.011);
      expect(path.dirname(c.source)).toBe(V.minuteVoiceDir(out));
    }
  }, 120_000);
});
