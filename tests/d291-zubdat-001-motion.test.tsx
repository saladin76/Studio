/**
 * D291 (رندر الويندوز ٢ ديسمبر: «زبدة الكتب» 001 رفض worker-import ثمانية مشاهد تحت حد القناة ٨٠٪ — c1-s1 ٦٧٪، c1-s2 ٦٤٪،
 * c1-s6 ٥٥٪، c1-s9 ٥٠٪، c1-s17 ٧٨٪، c1-s20 ٧١٪، c1-s21 ٧٣٪، c1-end ٧٥٪): الثواني الساكنة فجوات بلا حبر جديد.
 * الدفتر: الكتابة السابقة لكل فجوة تمتد حتى التالية، والقلم ظاهر على الخطوط المرسومة. لقطات الحبر: حدث بالحبر على كلمته في الثانية الساكنة.
 * توقيت الصوت الفعلي من job.json لمهام الويندوز (tests/fixtures/d291-zubdat-001-voice.json)، لا من الخطة.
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

import { NB_SLOW, notebookSlots, polyPoint } from "../src/remotion/zubdat/notebook/ReaderNotebook";
import { sceneWords, stillWindows } from "../src/remotion/three/anchors";
import { InkShot, type InkShotProps } from "../src/remotion/scenes/InkShot";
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

const slots = (id: string) => {
  const s = sceneOf(id), v = VOICE[id]!;
  const frames = Math.round(v.dur * FPS);
  const words = sceneWords(s.narration, timings(id), FPS, frames);
  return notebookSlots(String(s.props.shot) as never, s.props as never, words, stillWindows(s.narration, words, false), v.dur);
};
const span = (id: string, key: string) => { const x = slots(id).find((q) => q.key === key)!; return [x.a, x.a + x.d] as const; };

describe("D291: الدفتر — الكتابة تمتد في الفجوات والقلم ظاهر على الخط", () => {
  it("polyPoint يمشي على الخط المنكسر بطوله", () => {
    expect(polyPoint([[0, 0], [100, 0], [100, 100]], 0.5)).toEqual([100, 0]); // owner-pin-ok: بيانات مصطنعة
    expect(polyPoint([[0, 0], [100, 0], [100, 100]], 0.75)).toEqual([100, 50]); // owner-pin-ok: بيانات مصطنعة
  });

  it("c1-s1: المربعات من «أنهيت» حتى «قلبي» (الثانية ٤)، والعلامات من «نعرف» حتى «الاعتياد» (١١–١٤)", () => {
    expect(String(sceneOf("c1-s1").props.shot)).toBe("checklist-heart"); // owner-pin-ok: اللقطة التي يصلحها الاختبار
    const [b0, b1] = span("c1-s1", "boxes");
    expect(b0).toBeLessThan(1.2);
    expect(b1).toBeGreaterThan(4.6);
    const [c0, c1] = span("c1-s1", "checks");
    expect(c0).toBeLessThan(10.6);
    expect(c1).toBeGreaterThan(14.0);
    expect(NB_SLOW.checks).toBeGreaterThanOrEqual(4);
  });

  it("c1-s2: الخط تحت العنوان من «تثبت» يمتد في الثانيتين ٤–٦", () => {
    const [a, b] = span("c1-s2", "steady");
    expect(a).toBeLessThan(3.5);
    expect(b).toBeGreaterThan(6.2);
  });

  it("c1-s6: الورقة تُرسم من «تأمل» ثانيتين، وخطوط الانشغال من «العمل» حتى «هنا» (٥–٨)", () => {
    const [s0, s1] = span("c1-s6", "sheet");
    expect(s0).toBeLessThan(0.3);
    expect(s1).toBeGreaterThan(1.8);
    const [n0, n1] = span("c1-s6", "nag");
    expect(n0).toBeLessThan(5.8);
    expect(n1).toBeGreaterThan(8.2);
  });
});

const ink = (id: string, t: number) => {
  const s = sceneOf(id), v = VOICE[id]!;
  clock.duration = Math.round(v.dur * FPS);
  clock.frame = Math.round(t * FPS);
  const props = { ...s.props, narration: s.narration, narrationTimings: timings(id), themeId: plan.themeId ?? "ink", orientation: "landscape" } as never;
  return renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}><InkShot {...(props as InkShotProps)} /></Providers>);
};

describe("D291: لقطات الحبر — حبر جديد على كلمته في الثانية الساكنة", () => {
  it("c1-s9: الشخص (نحن) يُرسم بين «نعرف» و«الشعور» (الثواني ٠–٣)", () => {
    expect(ink("c1-s9", 0.5)).not.toEqual(ink("c1-s9", 1.5));
    expect(ink("c1-s9", 1.5)).not.toEqual(ink("c1-s9", 2.6));
  });

  it("c1-s17: خط القلب يُرسم بين «يتضح» و«الخشوع» (الثانية ٢)", () => {
    expect(ink("c1-s17", 2.0)).not.toEqual(ink("c1-s17", 2.7));
  });

  it("c1-s20: سهما «حركتان» يُرسمان (الثانية ٢)", () => {
    expect(ink("c1-s20", 2.1)).not.toEqual(ink("c1-s20", 2.9));
  });

  it("c1-s21: شطب «مجرد إشارة» يمتد من «لبداية» إلى ما بعد «الصلاة» (١٠–١٢)، ولا تغيّر داخل سكون «الله أكبر» الثاني", () => {
    expect(ink("c1-s21", 10.6)).not.toEqual(ink("c1-s21", 11.4));
    expect(ink("c1-s21", 13.4)).toEqual(ink("c1-s21", 13.9));
  });

  it("c1-end: المهمة تُكتب على الورقة ثم يُرسم مربعها (الثانيتان ٤–٦)", () => {
    expect(ink("c1-end", 4.4)).not.toEqual(ink("c1-end", 4.9));
    expect(ink("c1-end", 5.3)).not.toEqual(ink("c1-end", 5.8));
  });
});
