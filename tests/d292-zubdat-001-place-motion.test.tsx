/**
 * D292 (قرار المالك ٢ ديسمبر بعد D291، #452): في «زبدة» لا قلم يرسم ولا شخص يُرسم لتعويض السكون — الحركة من المكان نفسه
 * (الكاميرا والضوء وعناصر المشهد)، والقلم المميِّز علامة الفكرة وحدها. أُلغيت إضافات D291 (PenNib، الكتابة المبطَّأة، الشخص
 * والخطوة والسهمان والشطب المبطَّأ والمهمة المكتوبة)، وتتحرك الكاميرا بين الأحداث في المشاهد الثمانية: «نَفَس» فوق الدفتر
 * (c1-s1 وc1-s2 وc1-s6)، ومفاتيح بين الأحداث في لقطات الحبر (c1-s9 وc1-s17 وc1-s20 وc1-s21 وc1-end)، ولا شيء داخل نوافذ السكون.
 * توقيت الصوت الفعلي من job.json لمهام الويندوز (tests/fixtures/d291-zubdat-001-voice.json).
 */
import { describe, expect, it, vi } from "vitest";
import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

const clock = vi.hoisted(() => ({ frame: 0, duration: 600 }));
vi.mock("remotion", async (orig) => ({
  ...(await orig<typeof import("remotion")>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: clock.duration, width: 1920, height: 1080, id: "t", defaultProps: {}, props: {}, defaultCodec: null }),
}));

import { NB_GLIDE, NB_GLIDE_SHOTS, ReaderNotebook } from "../src/remotion/zubdat/notebook/ReaderNotebook";
import { GLIDE, GLIDE_SHOTS, glideClock, InkShot, type InkShotProps } from "../src/remotion/scenes/InkShot";
import { Providers } from "../src/remotion/Providers";
import { loadChannel, loadChannelIdentity } from "../src/channel";
import { channelInfo } from "../src/channel/types";
import type { Plan } from "../src/plan/types";

const FPS = 30;
const CH = "zubdat-alkutub";
const plan = JSON.parse(readFileSync(`channels/${CH}/episodes/001-awwal-marra-osalli/plan.json`, "utf8")) as Plan;
const sceneOf = (id: string) => plan.chapters.flatMap((c) => c.scenes).find((x) => x.id === id)!;
const VOICE = JSON.parse(readFileSync("tests/fixtures/d291-zubdat-001-voice.json", "utf8")) as Record<string, { dur: number; words: [string, number, number][] }>;
const timings = (id: string) => VOICE[id]!.words.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
const render = (id: string, t: number) => {
  const s = sceneOf(id), v = VOICE[id]!;
  clock.duration = Math.round(v.dur * FPS);
  clock.frame = Math.round(t * FPS);
  const props = { ...s.props, narration: s.narration, narrationTimings: timings(id), themeId: plan.themeId ?? "warm", orientation: "landscape" } as unknown as InkShotProps;
  const C = s.template === "reader-notebook" ? (ReaderNotebook as unknown as React.FC<InkShotProps>) : InkShot;
  return renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}><C {...props} /></Providers>);
};
/** أول تحويل كاميرا في المشهد (translate(960 540) scale(..) translate(..)) */
const cam = (html: string) => html.match(/translate\(960 540\) scale\(([\d.]+)\) translate\(([\d.-]+) ([\d.-]+)\)/)?.slice(1).join(",") ?? "";
const NOTEBOOK = ["c1-s1", "c1-s2", "c1-s6"], INK = ["c1-s9", "c1-s17", "c1-s20", "c1-s21", "c1-end"];

describe("D292: «زبدة» 001 — حركة المكان لا القلم", () => {
  it("اللقطات الثمانية في مجموعتي الحركة، ولا قلم يرسم أُضيف لها", () => {
    for (const id of NOTEBOOK) expect(NB_GLIDE_SHOTS.has(String(sceneOf(id).props.shot)), id).toBe(true);
    for (const id of INK) expect(GLIDE_SHOTS.has(String(sceneOf(id).props.shot)), id).toBe(true);
    const src = readFileSync("src/remotion/zubdat/notebook/ReaderNotebook.tsx", "utf8");
    expect(src).not.toContain("PenNib");
    expect(src).not.toContain("NB_SLOW");
  });

  it("ساعة النَّفَس لا تتقدم داخل نافذة السكون", () => {
    expect(glideClock(150, [[120, 180]])).toBe(120); // owner-pin-ok: بيانات مصطنعة
    expect(glideClock(200, [[120, 180]])).toBe(140); // owner-pin-ok: بيانات مصطنعة
    expect(GLIDE.push).toBeLessThanOrEqual(0.05);
  });

  it("الكاميرا تتحرك في أغلب أنصاف الثواني خارج السكون في المشاهد الثمانية (عينات)", () => {
    for (const id of [...NOTEBOOK, ...INK]) {
      const dur = VOICE[id]!.dur;
      let moved = 0, n = 0;
      for (let t = 0.6; t < dur - 0.6; t += 1.0) {
        n++;
        if (cam(render(id, t)) !== cam(render(id, t + 0.5))) moved++;
      }
      // ثوانٍ قليلة داخل سكون الذكر أو عند حد الإطار مسموحة
      expect(moved / n, id).toBeGreaterThan(0.7);
    }
    expect(NB_GLIDE.push).toBeGreaterThanOrEqual(0.05);
  });
});
