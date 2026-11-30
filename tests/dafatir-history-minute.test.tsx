/**
 * D228 «دقيقة متحركة قبل الحلقة كاملة» لـ«التاريخ بالشخصيات» من 024 (قرار المالك ٣٠ نوفمبر):
 * - الخطة من الكود: أول جمل المشاهد الستة بنصها حرفًا من السكريبت، كل مشهد بلقطة نموذج المالك، والمجموع قرابة دقيقة.
 * - القاعدة الثالثة: لكل عنصر في كل لقطة كلمة منطوقة في نص المشهد (anchorAt يجدها)، فلا عنصر قبل كلمته.
 * - صامتة: لا صوت ولا مؤثر ولا آية، والمدة يدوية من النص.
 * - المشهد المتحرك يُبنى عند إطارات مختلفة بترجمته، وتتغير صورته مع الزمن (حركة)، والعناصر تظهر عند كلماتها.
 * - مهمة التجربة: خطة لا تُكتب في مجلد الحلقة، وبوابات المحرر واعتماد القوالب قبل الإرسال.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

let FRAME = 0;
let FRAMES = 300;
vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));
vi.mock("remotion", async (orig) => ({ ...(await orig<typeof import("remotion")>()), useCurrentFrame: () => FRAME, useVideoConfig: () => ({ fps: 30, durationInFrames: FRAMES, width: 1920, height: 1080, id: "x", defaultProps: {}, props: {}, defaultCodec: null }) }));

const { HC_SHOTS, MINUTE_SENTENCES, minutePlan, minuteSeconds, sentencesOf, silentSeconds, HC_TEMPLATE } = await import("../src/remotion/dafatir/historyChars/shots");
const { HistoryCharsShot } = await import("../src/remotion/dafatir/historyChars/HistoryCharsShot");
const { anchorAt, sceneWords } = await import("../src/remotion/three/anchors");
const { unapprovedScenes, loadApprovals } = await import("../src/plan/templateApproval");
const { episodeSacredMentions } = await import("../src/plan/characterPolicy");

const root = path.resolve(__dirname, "..");
const script = readFileSync(path.join(root, "channels/dafatir-alzaman/episodes/024-faris-wal-yunan/script.md"), "utf8");

describe("الدقيقة التجريبية من 024", () => {
  it("ست لقطات بنماذج المالك، ونص كل مشهد جمل متتالية حرفًا من السكريبت، والمجموع قرابة دقيقة", () => {
    const plan = minutePlan();
    const scenes = plan.chapters[0]!.scenes;
    expect(scenes.map((s) => s.props.shot)).toEqual(HC_SHOTS.map((x) => x.id));
    for (const s of scenes) {
      expect(s.template).toBe(HC_TEMPLATE);
      expect(script, s.id).toContain(s.narration.split(/(?<=\.)\s+/).join("\n"));
      expect(sentencesOf(s.narration)).toHaveLength(MINUTE_SENTENCES[s.props.shot!]!);
      expect(s.durationSec).toBe(silentSeconds(s.narration));
      expect(s.sfx).toEqual([]);
      expect(s.ayahKey).toBeUndefined();
    }
    expect(minuteSeconds()).toBeGreaterThan(50);
    expect(minuteSeconds()).toBeLessThan(75);
    expect(episodeSacredMentions(scenes.map((s) => s.narration))).toEqual([]);
    expect(existsSync(path.join(root, "channels/dafatir-alzaman/episodes/024-faris-wal-yunan/plan.json"))).toBe(false);
  });

  it("القاعدة الثالثة: لكل عنصر في كل لقطة كلمته في نص المشهد", () => {
    for (const s of minutePlan().chapters[0]!.scenes) {
      const shot = HC_SHOTS.find((x) => x.id === s.props.shot)!;
      const words = sceneWords(s.narration, undefined, 30, Math.round(s.durationSec! * 30));
      for (const [k, w] of Object.entries(shot.cues)) expect(anchorAt(words, w), `${shot.id}/${k}: «${w}»`).not.toBeNull();
    }
  });

  it("المشهد المتحرك يُبنى بترجمته وتتغير صورته مع الزمن، والعنصر لا يظهر قبل كلمته", () => {
    for (const s of minutePlan().chapters[0]!.scenes) {
      FRAMES = Math.round(s.durationSec! * 30);
      const at = (f: number) => { FRAME = f; return renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s.narration} shot={s.props.shot} />); };
      const a = at(8), b = at(Math.round(FRAMES * 0.5)), c = at(FRAMES - 2);
      expect(a).not.toMatch(/NaN|Infinity/);
      expect(a !== b && b !== c, s.id).toBe(true);
      expect(c).toContain(sentencesOf(s.narration).at(-1)!.split(" ")[0]);
    }
    // سالاميس في اللقطة ١: لا تظهر قبل كلمتها، وتظهر بعدها
    const s1 = minutePlan().chapters[0]!.scenes[0]!;
    FRAMES = Math.round(s1.durationSec! * 30);
    const words = sceneWords(s1.narration, undefined, 30, FRAMES);
    const salamis = anchorAt(words, "سالاميس")!;
    FRAME = Math.max(0, Math.floor(salamis * 30) - 6);
    const before = renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s1.narration} shot="s1-a" captions={false} />);
    FRAME = Math.floor(salamis * 30) + 30;
    const after = renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s1.narration} shot="s1-a" captions={false} />);
    expect(before).not.toContain(">سالاميس<");
    expect(after).toContain(">سالاميس<");
  });

  it("لا تُرسل قبل اعتماد المالك: البوابة لا تمرر إلا القالب ولقطاته بعد ضغط الاعتماد", () => {
    const bad = unapprovedScenes(minutePlan(), loadApprovals()).map((b) => b.key);
    for (const k of bad) expect(k).toMatch(/^dafatir-history-characters(\/s[1-6]-[abc])?$/);
    const src = readFileSync(path.join(root, "src/render/worker/macJobs.ts"), "utf8");
    const fn = src.slice(src.indexOf("export const submitHistoryMinute"), src.indexOf("export type TrialRow"));
    for (const gate of ["assertEditorPassed(scriptPath)", "assertTemplatesApproved(plan)", "assertNoSilentQuoteScenes(plan)", "assertCharacterPolicy(plan)", 'purpose: "trial"', 'kind: "trial"'])
      expect(fn, gate).toContain(gate);
    expect(fn).not.toMatch(/writeFile\([^)]*plan\.json|out\/package|previews|ledger|recordEditorPass|generateVoice|elevenlabs/i);
  });
});
