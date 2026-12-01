/**
 * 006 c1-s13 (رندر الويندوز ١ ديسمبر، المهمة dafatir-alzaman-006-scene-c1-s13-bc054e2f79c6: الحركة ٥٠٪، ساكن ٠:٠٤–٠:٠٧):
 * الجملة أُعيد صوتها بـ«سَيَعْلَمون» فطالت (٧٫١٩ ث، المقطع ٨٫٢ ث)، و«هود ٣٧–٣٩» مستمرة على اليمنى والكاميرا على الدفتر كله (D217)،
 * وخط الأفق الرفيع وحده على «سيعلمون» لا يلتقطه المقياس، و«على من ينزل العذاب» بلا حدث.
 * يُرسم HorizonShot (بلا رندر فيديو) بخصائص مهمة الرندر وتوقيت صوت الراوي الفعلي من job.json، فيُفحص أن في كل ثانية من ٠ إلى ٦
 * كتابةً على كلمتها داخل الخانة الثانية على اليسرى (لا تحت البطاقة)، داخل مساحة المقياس [١٢٪، ٧٦٪]، ولا هيئة لنوح عليه السلام (D253).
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

import { Providers } from "../src/remotion/Providers";
import { loadChannel, loadChannelIdentity } from "../src/channel";
import { channelInfo } from "../src/channel/types";
import { HorizonShot, type HorizonShotProps } from "../src/remotion/scenes/HorizonShot";
import type { Plan } from "../src/plan/types";

const FPS = 30;
const CH = "dafatir-alzaman";
const EP = `channels/${CH}/episodes/006-al-safina`;
const plan = JSON.parse(readFileSync(`${EP}/plan.json`, "utf8")) as Plan;
const live = plan.chapters.flatMap((c) => c.scenes).find((x) => x.id === "c1-s13")!;
/** خصائص المشهد كما في مهمة الرندر، مثبّتة هنا لا من plan.json الذي يحرّره المالك (KI-068) */
const PROPS: Record<string, string> = {
  shot: "bd06-three-marks",
  carryAllowed: "1",
  carryKind: "verse",
  carryText: String(live.props.carryText ?? "وَيَصْنَعُ ٱلْفُلْكَ"),
  carryRef: "11:37-39",
  carryFrom: "c1-s11",
  carrySide: "r",
  carrySeconds: "7.33",
};
const NARRATION = "فأجابهم نوحٌ عليه السلام، وأنذرهم بأنهم سيعلمون على من ينزل العذاب.";
type W = [string, number, number];
/** توقيت الصوت المعاد اليوم (job.json للمهمة، المقطع 67c2fdfeb446a58f.wav: ٧٫١٩ ث) */
const WORDS: W[] = [["فأجابهم", 0.06, 0.86], ["نوحٌ", 0.9, 1.26], ["عليه", 1.34, 1.66], ["السلام،", 1.74, 2.5], ["وأنذرهم", 2.7, 3.5], ["بأنهم", 3.58, 4.22], ["سيعلمون", 4.3, 5.1], ["على", 5.18, 5.42], ["من", 5.5, 5.66], ["ينزل", 5.74, 6.14], ["العذاب.", 6.22, 6.94]];
const DUR = 8.2;
const at = (t: number) => {
  clock.duration = Math.round(DUR * FPS);
  clock.frame = Math.round(t * FPS);
  const narrationTimings = WORDS.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
  const props = { ...PROPS, narration: NARRATION, narrationTimings, themeId: "warm", orientation: "landscape" } as unknown as HorizonShotProps;
  return renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}><HorizonShot {...props} /></Providers>);
};
const clipW = (html: string, id: string) => {
  const m = html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="([\\d.-]+)" y="([\\d.-]+)" width="([\\d.-]+)" height="([\\d.-]+)"`));
  return m ? { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) } : { x: 0, y: 0, w: 0, h: 0 };
};
const camOf = (html: string) => html.match(/transform-origin:0 0;transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\)/)!.slice(1).map(Number);
const BAND = [0.12 * 1080, 0.76 * 1080] as const;
const screenY = (html: string) => {
  const lv = html.match(/transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\);transform-origin:50% 50%/)!;
  const [, ty, cs] = camOf(html);
  const [ly, ls] = [Number(lv[2]), Number(lv[3])];
  return (y: number) => (ty! + y * cs! - 540) * ls + 540 + ly;
};
const IDS = { name: "b6tm-n", warn: "b6tm-y", know: "b6tm-k", whom: "b6tm-o" } as const;

describe("006 c1-s13 — الخانة الثانية تُكتب على كلمات الجملة كلها تحت «هود ٣٧–٣٩» المستمرة", () => {
  it("الخطة الحية: اللقطة نفسها والبطاقة على اليمنى، والتوقيت المثبّت نص الجملة", () => {
    expect(live.props.shot).toBe("bd06-three-marks"); // owner-pin-ok: اللقطة التي يصلحها هذا الاختبار
    expect(live.props.carrySide).toBe("r"); // owner-pin-ok: سبب الإصلاح (البطاقة على اليمنى)
    expect(live.narration).toBe(NARRATION);
    expect(WORDS.map((w) => w[0]).join(" ")).toBe(NARRATION);
  });

  it("البطاقة ظاهرة، والكتابات الأربع على اليسرى (x < ٩٦٠)، ولا هيئة لنوح عليه السلام", () => {
    const html = at(7.0);
    expect(html).toContain("هود");
    expect(html).toContain("نوح عليه السلام");
    expect(html).toContain("على من ينزل العذاب");
    for (const id of Object.values(IDS)) {
      const c = clipW(html, id);
      expect(c.w, id).toBeGreaterThan(60);
      expect(c.x + c.w, id).toBeLessThanOrEqual(966);
    }
    expect(html).not.toMatch(/<(circle|ellipse)[^>]*class="[^"]*figure/);
  });

  it("كل ثانية من ٠ إلى ٦ فيها كتابة على كلمتها (والثانية ٧ خروج الصفحة)", () => {
    const w = (id: string, t: number) => clipW(at(t), id).w;
    // ٠–١ «فأجابهم» تظهر الخانة؛ ١–٢ «نوحٌ عليه السلام» الاسم يُكتب
    expect(w(IDS.name, 0.7)).toBe(0);
    expect(w(IDS.name, 1.4)).toBeGreaterThan(w(IDS.name, 1.0));
    expect(w(IDS.name, 2.3)).toBeGreaterThan(w(IDS.name, 1.8));
    // ٢–٣ و٣–٤ «وأنذرهم»
    expect(w(IDS.warn, 2.6)).toBe(0);
    expect(w(IDS.warn, 3.3)).toBeGreaterThan(w(IDS.warn, 2.9));
    // ٤–٥ «سيعلمون»
    expect(w(IDS.know, 4.2)).toBe(0);
    expect(w(IDS.know, 4.9)).toBeGreaterThan(w(IDS.know, 4.5));
    // ٥–٦ و٦–٧ «على من ينزل العذاب» على كلماتها
    expect(w(IDS.whom, 5.1)).toBe(0);
    expect(w(IDS.whom, 5.8)).toBeGreaterThan(w(IDS.whom, 5.4));
    expect(w(IDS.whom, 6.8)).toBeGreaterThan(w(IDS.whom, 6.3));
  });

  it("الكتابات داخل مساحة المقياس على الشاشة في ثوانيها", () => {
    for (const [id, t] of [[IDS.name, 2.0], [IDS.warn, 3.3], [IDS.know, 5.0], [IDS.whom, 6.5]] as const) {
      const h = at(t);
      const c = clipW(h, id);
      const sy = screenY(h);
      expect(sy(c.y), `${id} @${t}`).toBeGreaterThanOrEqual(BAND[0]);
      expect(sy(c.y + c.h), `${id} @${t}`).toBeLessThanOrEqual(BAND[1]);
    }
  });
});
