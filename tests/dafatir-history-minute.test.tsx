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
      const a = at(8), b = at(Math.round(FRAMES * 0.5)), c = at(FRAMES - 14);
      expect(a).not.toMatch(/NaN|Infinity/);
      expect(a !== b && b !== c, s.id).toBe(true);
      // D271: شريط ترجمة «دفاتر الزمن» 001 نفسه (CaptionBar)، وآخر كلمة في آخر المشهد
      expect(c).toContain('data-caption-box="landscape"');
      expect(c).toContain(s.narration.split(" ").at(-1)!.replace(/[.،]/g, ""));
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

  it("D271: كل عنصر عند كلمته بالزمن الفعّال: ورقة «إيجينا» مع «أهل إيجينا» لا مع «أثينا»، و«للضربة» ليست ذكرًا", async () => {
    const { isFalseSacred, hcStillWindows, hcCueStarts } = await import("../src/remotion/dafatir/historyChars/HistoryCharsShot");
    expect(isFalseSacred("للضربة")).toBe(true);
    for (const w of ["ربه", "وربك", "ربنا", "الله", "سالاميس"]) expect(isFalseSacred(w), w).toBe(false);
    const s1 = minutePlan().chapters[0]!.scenes[0]!;
    FRAMES = Math.round(s1.durationSec! * 30);
    const words = sceneWords(s1.narration, undefined, 30, FRAMES);
    expect(hcStillWindows(s1.narration, words)).toEqual([]);
    const starts = hcCueStarts(HC_SHOTS[0]!.cues, words, []);
    expect(starts.aegina).toBeCloseTo(anchorAt(words, "إيجينا")!, 5);
    expect(starts.athens).toBeCloseTo(anchorAt(words, "أثينا")!, 5);
    // ومع نافذة سكون قبل الكلمة: البداية بالزمن الفعّال نفسه الذي يتحرك به الرسم
    expect(hcCueStarts({ x: "إيجينا" }, words, [[1, 2]]).x).toBeCloseTo(anchorAt(words, "إيجينا")! - 1, 5);
    const at = (t: number) => { FRAME = Math.round(t * 30); return renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s1.narration} shot="s1-a" captions={false} />); };
    const card = /<text[^>]*>إيجينا<\/text>/g;
    const athens = anchorAt(words, "أثينا")!, aegina = anchorAt(words, "إيجينا")!;
    expect(at(athens + 0.8).match(card) ?? []).toHaveLength(0);
    expect(at(aegina - 0.1).match(card) ?? []).toHaveLength(0);
    expect((at(aegina + 0.8).match(card) ?? []).length).toBeGreaterThanOrEqual(2); // اسم الجزيرة وورقة الرجل
  });

  it("D271: لا ثانية فارغة — شخصيات كل مشهد حاضرة من أول إطار، و«تصديقه» داخل الإطار", async () => {
    const { hcScene } = await import("../src/remotion/dafatir/historyChars/boards");
    for (const s of minutePlan().chapters[0]!.scenes) {
      const shot = HC_SHOTS.find((x) => x.id === s.props.shot)!;
      FRAMES = Math.round(s.durationSec! * 30);
      FRAME = 1;
      const m = renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s.narration} shot={shot.id} captions={false} />);
      for (const c of hcScene(shot.scene).costumes) expect(m, `${shot.id}: ${c}`).toContain(`-${c}-`);
    }
    const s4 = minutePlan().chapters[0]!.scenes[3]!;
    FRAMES = Math.round(s4.durationSec! * 30);
    FRAME = FRAMES - 3;
    const m = renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s4.narration} shot="s4-c" captions={false} />);
    const g = /<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(4\) scale\(1\.5\)">(?:(?!<\/g>).)*تصديقه/s.exec(m);
    expect(g).not.toBeNull();
    const x = Number(g![1]), y = Number(g![2]), hw = (230 * 1.5) / 2, hh = (150 * 1.5) / 2;
    // داخل الإطار بهامش يتسع لاقتراب الكاميرا ٦٪، وفوق شريط الترجمة
    const zx = (v: number) => 960 + (v - 960) * 1.06;
    expect(zx(x - hw)).toBeGreaterThan(20);
    expect(zx(x + hw)).toBeLessThan(1900);
    expect(y - hh).toBeGreaterThan(30);
    expect(y + hh).toBeLessThan(1080 * 0.78);
  });
});
