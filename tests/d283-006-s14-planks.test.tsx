/**
 * D283 (رندر الويندوز ١ ديسمبر، المهمة dafatir-alzaman-006-scene-c1-s14-63413f0d7ea5: الحركة ٠٪ والحد ٩٥٪):
 * «هود ٣٧–٣٩» المستمرة من c1-s11 على الصفحة اليمنى طوال c1-s14 (carrySide «r»، ٧٫٧ من ٨٫٢ ث) والكاميرا على الدفتر كله (D217)،
 * وكانت كومة الألواح كلها على اليمنى تحت البطاقة، فلم يبقَ إلا طريق منقّط باهت على اليسرى.
 * هنا يُرسم HorizonShot كاملًا (renderToStaticMarkup بإطار محدد، بلا رندر فيديو) بخصائص الخطة الحية وتوقيت صوت الراوي الفعلي
 * (من job.json للمهمة: ٧٫٢٤ ث، والمقطع ٨٫٢٣ ث)، فيُفحص أن كل ما يُرسم على اليسرى لا تحت البطاقة، وأن في كل ثانية حدثًا على كلمته
 * داخل مساحة المقياس [١٢٪، ٧٦٪]، ولا هيئة لنوح عليه السلام (D253: اسمه مكتوبًا وحده).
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
import { PLANKS_RISE_LAYOUT as LY } from "../src/remotion/dafatir/bidayat/ep06";

const FPS = 30;
const CH = "dafatir-alzaman";
const EP = `channels/${CH}/episodes/006-al-safina`;
const plan = JSON.parse(readFileSync(`${EP}/plan.json`, "utf8")) as Plan;
const live = plan.chapters.flatMap((c) => c.scenes).find((x) => x.id === "c1-s14")!;
/** خصائص المشهد كما في مهمة الرندر (البطاقة المستمرة على اليمنى)، مثبّتة هنا لا من plan.json الذي يحرّره المالك (KI-068) */
const PROPS: Record<string, string> = {
  shot: "bd06-planks-rise",
  carryAllowed: "1",
  carryAuto: "1",
  carryKind: "verse",
  carryText: String(live.props.carryText ?? "وَيَصْنَعُ ٱلْفُلْكَ"),
  carryRef: "11:37-39",
  carryFrom: "c1-s11",
  carrySide: "r",
  carrySeconds: "7.7",
  quoteCarried: "c1-s13",
};
const NARRATION = "كان نوح عليه السلام يصنع السفينة، وكان الملأ من قومه يمرّون به فيسخرون.";
type W = [string, number, number];
const WORDS: W[] = [["كان", 0.08, 0.32], ["نوح", 0.4, 0.72], ["عليه", 0.8, 1.12], ["السلام", 1.2, 1.84], ["يصنع", 1.92, 2.32], ["السفينة،", 2.4, 3.2], ["وكان", 3.44, 3.84], ["الملأ", 3.92, 4.32], ["من", 4.4, 4.56], ["قومه", 4.64, 5.2], ["يمرّون", 5.28, 5.92], ["به", 6, 6.24], ["فيسخرون.", 6.32, 7.28]];
const DUR = 8.233;
const at = (t: number) => {
  clock.duration = Math.round(DUR * FPS);
  clock.frame = Math.round(t * FPS);
  const narrationTimings = WORDS.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
  const props = { ...PROPS, narration: NARRATION, narrationTimings, themeId: "warm", orientation: "landscape" } as unknown as HorizonShotProps;
  return renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}><HorizonShot {...props} /></Providers>);
};

/** عرض قص الكتابة بالحبر (WriteIn) لمعرّف، و٠ إن لم تبدأ */
const clipW = (html: string, id: string) => {
  const m = html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="([\\d.-]+)" y="([\\d.-]+)" width="([\\d.-]+)" height="([\\d.-]+)"`));
  return m ? { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) } : { x: 0, y: 0, w: 0, h: 0 };
};
/** الألواح المرسومة: [y المزاح للهبوط، الشفافية] لكل لوح (Plank: translate ثم rotate، ولونه #C9A06A) */
const planks = (html: string) =>
  [...html.matchAll(/<g opacity="([\d.]+)" transform="translate\(([\d.-]+) ([\d.-]+)\) rotate\([\d.-]+\)"><rect[^>]*opacity="0.18"[^>]*><\/rect><rect[^>]*fill="#C9A06A"/g)]
    .map((m) => ({ o: Number(m[1]), x: Number(m[2]), y: Number(m[3]) }));
/** شفافية الطريق المنقّط على اليسرى (من الكعب ٩٦٠) */
const roadL = (html: string) => Number(html.match(/<path d="M960 800 C[^"]*" fill="none"[^>]*stroke-dasharray="4 16"[^>]*opacity="([\d.]+)"/)?.[1] ?? 0);
/** كاميرا الدفتر (Camera: translate ثم scale من 0 0) */
const camOf = (html: string) => html.match(/transform-origin:0 0;transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\)/)!.slice(1).map(Number);
const BAND = [0.12 * 1080, 0.76 * 1080] as const;
const screenY = (html: string) => {
  const live = html.match(/transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\);transform-origin:50% 50%/)!;
  const [, ty, cs] = camOf(html);
  const [ly, ls] = [Number(live[2]), Number(live[3])];
  return (y: number) => (ty! + y * cs! - 540) * ls + 540 + ly;
};
const inBand = (html: string, top: number, bottom: number, msg: string) => {
  const sy = screenY(html);
  expect(sy(top), msg).toBeGreaterThanOrEqual(BAND[0]);
  expect(sy(bottom), msg).toBeLessThanOrEqual(BAND[1]);
};

describe("D283: 006 c1-s14 — الألواح على الصفحة اليسرى لا تحت «هود ٣٧–٣٩» المستمرة", () => {
  it("الخطة الحية: المشهد مستمر إليه بطاقة على اليمنى، والتوقيت المثبّت هو نص الجملة", () => {
    expect(live.props.shot).toBe("bd06-planks-rise"); // owner-pin-ok: اللقطة التي يصلحها هذا الاختبار
    expect(live.props.carrySide).toBe("r"); // owner-pin-ok: سبب الإصلاح (البطاقة على اليمنى)
    expect(live.narration).toBe(NARRATION);
    expect(WORDS.map((w) => w[0]).join(" ")).toBe(NARRATION);
  });

  it("البطاقة ظاهرة على اليمنى، وكل ما يُرسم على اليسرى (x < ٩٦٠): الكومة والكلمات", () => {
    const html = at(7.5);
    expect(html).toContain("هود");
    const ps = planks(html);
    expect(ps.length).toBe(5); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    for (const p of ps) expect(p.x + 210, "لوح على اليسرى").toBeLessThan(960);
    for (const id of ["b6pr-n", "b6pr-s", "b6pr-m"]) {
      const c = clipW(html, id);
      expect(c.w, id).toBeGreaterThan(100);
      expect(c.x + c.w, id).toBeLessThanOrEqual(966);
    }
  });

  it("لا هيئة لنوح عليه السلام (D253): اسمه مكتوبًا وحده", () => {
    const html = at(7.5);
    expect(html).toContain("نوح عليه السلام");
    expect(html).not.toMatch(/<(circle|ellipse)[^>]*class="[^"]*figure/);
  });

  it("كل ثانية من ٠ إلى ٧ فيها حدث على كلمته (نافذة المقياس نصف ثانية)", () => {
    const n = (t: number) => clipW(at(t), "b6pr-n").w;
    const s = (t: number) => clipW(at(t), "b6pr-s").w;
    const m = (t: number) => clipW(at(t), "b6pr-m").w;
    const count = (t: number) => planks(at(t)).length;
    // ٠–١: اللوحان الأوّلان يُرصّان على «كان نوح» (رندر e2a992294085: الثانية الأولى ٠٫١ والاسم وحده لا يُلتقط)،
    // و«نوح عليه السلام» يُكتب بالحبر من «نوح» إلى «السلام»
    const base = (t: number) => planks(at(t)).slice(0, 2);
    expect(Math.max(...base(0.0).map((p) => p.o), 0)).toBeLessThan(0.2);
    expect(base(0.95).length).toBe(2); // owner-pin-ok: عدد اللوحين الأوّلين في الإطار المرسوم من PROPS المثبّتة
    expect(Math.min(...base(0.95).map((p) => p.o))).toBeGreaterThan(0.9);
    expect(n(0.3)).toBe(0);
    expect(n(0.9)).toBeGreaterThan(n(0.5));
    expect(n(1.6)).toBeGreaterThan(n(1.1));
    // ١–٢: «يصنع» ← اللوحان الثالث والرابع فوق الأولين
    expect(count(1.8)).toBe(2); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(count(2.2)).toBe(3); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(count(2.8)).toBe(4); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    // ٢–٣: «السفينة» ← الكلمة تُكتب تحت الكومة حتى ما بعد الثانية ٣
    expect(s(2.3)).toBe(0);
    expect(s(3.2)).toBeGreaterThan(s(2.8));
    // ٤–٥: «الملأ من قومه» تُكتب على كلماتها
    expect(m(3.8)).toBe(0);
    expect(m(4.6)).toBeGreaterThan(m(4.1));
    expect(m(5.15)).toBeGreaterThan(m(4.7));
    // ٥–٦: «يمرون» ← الطريق المنقّط على اليسرى
    expect(roadL(at(5.2))).toBe(0);
    expect(roadL(at(5.9))).toBeGreaterThan(roadL(at(5.5)));
    // ٦–٧: «فيسخرون» ← اللوح الخامس يُرصّ ويستقر بعد ٧ ث
    expect(count(6.2)).toBe(4); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    const y5 = (t: number) => planks(at(t))[4]!;
    expect(y5(6.6).o).toBeGreaterThan(0);
    expect(Math.abs(y5(7.2).y - y5(6.7).y)).toBeGreaterThan(1.5);
  });

  it("الكتابة والكومة داخل مساحة المقياس على الشاشة في ثوانيها", () => {
    for (const [id, t] of [["b6pr-n", 1.0], ["b6pr-s", 3.0], ["b6pr-m", 4.8]] as const) {
      const h = at(t);
      const c = clipW(h, id);
      inBand(h, c.y, c.y + c.h, `${id} @${t}`);
    }
    // الكومة من أعلى لوح خامس (٤ × ٣٤ فوقها) إلى ظلها
    for (const t of [2.5, 6.8]) inBand(at(t), LY.pile.y - 4 * 34 - 20, LY.pile.y + 46, `الكومة @${t}`);
  });
});
