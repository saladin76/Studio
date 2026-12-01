/**
 * D273 (رندر «دفاتر الزمن» على الويندوز، ٣٠ نوفمبر): خمسة مشاهد تحت حد القناة (٩٥٪) بعد إصلاحَي D261 وD270.
 * - 006 c1-s28 (٧٣٪) وc2-s33 (٩٢٪) وc1-s30 (٨٦٪): النسب نفسها قبل D261 وبعده، والرندر بكود D261 فعلًا (المهام على 6d2e5e12
 *   و48795193 و0ed33f57، وخصائص الخطة الجديدة فيها). السبب أن ما أضافه D261 لأول المشهد رُسم أعلى الصفحة (سطور التمهيد y ١٤٨–٢١٠،
 *   وختم المرجع y ٢٣٠): بكادر المكتبة المقرَّب يقع عند حافة الإطار العليا مقصوصًا، وفي الشريط الذي لا يقيسه مقياس الحركة (أعلى ١٢٪).
 * - 002 c1-s10 وc1-s11 (٤٠٪): بطاقة «المائدة ٢٧» المستمرة تثبّت الكاميرا على الدفتر كله (D217)، والحبر الرفيع وحده لا يُرى.
 * هنا يُرسم HorizonShot كاملًا (renderToStaticMarkup بإطار محدد، بلا رندر فيديو) بخصائص الخطة المتتبَّعة وتوقيت صوت الراوي الفعلي
 * (كلمات المقاطع المرسلة إلى جهاز الرندر)، فيُفحص أن العنصر الجديد يظهر في ثانيته وفي موضع داخل الكادر والمساحة المقيسة.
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
import { COMPARE_LEAD_Y, compareLeadY, leadLines } from "../src/remotion/dafatir/lib/scenes";
import { DUSUR_REF_S30 } from "../src/remotion/dafatir/bidayat/ep06";
import { OFFERINGS_ONE_RING, OFFERINGS_TEXT, ONE_RING_W } from "../src/remotion/dafatir/bidayat/ep02";
import type { Plan } from "../src/plan/types";

const FPS = 30;
const CH = "dafatir-alzaman";
const load = (ep: string) => JSON.parse(readFileSync(`channels/${CH}/episodes/${ep}/plan.json`, "utf8")) as Plan;
const within = (node: React.ReactNode) => renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}>{node}</Providers>);

/** كلمات صوت الراوي الفعلية (ثوانٍ) كما أُرسلت مع مهام الرندر */
type W = [string, number, number];
const VOICE: Record<string, { dur: number; words: W[] }> = {
  "002/c1-s10": { dur: 6.567, words: [["ابنان", 0.08, 0.48], ["من", 0.56, 0.72], ["أبناء", 0.76, 1.2], ["آدم،", 1.36, 1.92], ["قرّب", 2.16, 2.48], ["كل", 2.56, 2.88], ["واحد", 2.96, 3.36], ["منهما", 3.44, 3.92], ["قربانًا", 4.08, 4.72], ["إلى", 4.8, 4.88], ["الله.", 4.96, 5.52]] },
  "002/c1-s11": { dur: 6.6, words: [["فتقبّل", 0.07, 0.71], ["الله", 0.79, 1.19], ["قربان", 1.27, 1.83], ["أحدهما،", 1.91, 3.03], ["ولم", 3.07, 3.32], ["يتقبّل", 3.35, 3.99], ["قربان", 4.07, 4.51], ["الآخر.", 4.55, 5.35]] },
  "006/c1-s28": { dur: 14.933, words: [["ولهذا", 0.08, 0.72], ["نقتصر", 0.8, 1.36], ["في", 1.52, 1.64], ["وصف", 1.68, 2], ["السفينة", 2.08, 2.88], ["على", 2.96, 3.2], ["ما", 3.28, 3.36], ["ثبت.", 3.44, 4.32], ["لا", 4.4, 4.48], ["نصدّق", 4.56, 5.12], ["تلك", 5.2, 5.44], ["الأرقام", 5.52, 6.16], ["فنبني", 6.24, 6.8], ["عليها،", 6.88, 7.72], ["ولا", 7.76, 8], ["نكذّبها", 8.08, 9.12], ["فننفيها.", 9.2, 10.36], ["نتركها", 10.4, 11.28], ["حيث", 11.36, 11.76], ["هي:", 11.84, 12.48], ["رواية.", 12.56, 13.6]] },
  "006/c1-s30": { dur: 6.833, words: [["وصف", 0.38, 0.4], ["القرآن", 0.48, 0.96], ["السفينة", 1.04, 1.84], ["بالألواح", 2, 2.72], ["والدُّسُر،", 2.8, 3.84], ["وهذا", 4, 4.32], ["ما", 4.4, 4.48], ["نعرفه.", 4.56, 5.6]] },
  "006/c2-s33": { dur: 13.1, words: [["هذه", 0.08, 0.56], ["مسألة", 0.64, 1.44], ["اختلف", 1.52, 2.08], ["فيها", 2.16, 2.56], ["أهل", 2.64, 2.88], ["العلم.", 2.96, 3.84], ["فمنهم", 3.89, 4.37], ["من", 4.4, 4.64], ["قال", 4.69, 4.96], ["إنه", 5.04, 5.52], ["عمّ", 5.6, 5.92], ["الأرض،", 6, 6.8], ["ومنهم", 6.88, 7.28], ["من", 7.33, 7.52], ["قال", 7.6, 8.16], ["إنه", 8.24, 8.72], ["كان", 8.77, 9.04], ["في", 9.12, 9.2], ["الأرض", 9.28, 9.68], ["التي", 9.72, 10.12], ["سكنها", 10.16, 10.8], ["قومه.", 10.88, 11.76]] },
};
const PLANS: Record<string, Plan> = { "002": load("002-ibna-adam"), "006": load("006-al-safina") };
const scene = (key: string) => {
  const [ep, id] = key.split("/") as [string, string];
  return { plan: PLANS[ep]!, s: PLANS[ep]!.chapters.flatMap((c) => c.scenes).find((x) => x.id === id)! };
};
const at = (key: string, t: number) => {
  const { plan, s } = scene(key);
  const v = VOICE[key]!;
  expect(v.words.map((w) => w[0]).join(" ")).toBe(s.narration.trim());
  clock.duration = Math.round(v.dur * FPS);
  clock.frame = Math.round(t * FPS);
  const narrationTimings = v.words.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
  const props = { ...s.props, narration: s.narration, narrationTimings, themeId: plan.themeId ?? "warm", orientation: "landscape" } as unknown as HorizonShotProps;
  return within(<HorizonShot {...props} />);
};
/** مستطيل قص الكتابة بالحبر (WriteIn) لمعرّف: موجود ⇐ الكتابة بدأت؛ y أعلى السطر */
const writeClip = (html: string, id: string) => {
  const m = html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="([\\d.-]+)" y="([\\d.-]+)" width="([\\d.-]+)"`));
  return m ? { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]) } : null;
};

/**
 * موضع y من عالم الدفتر على الشاشة في هذا الإطار: كاميرا الدفتر (Camera: translate ثم scale من 0 0) داخل الكاميرا الحية
 * (HorizonShot: translate ثم scale من المنتصف). مساحة المقياس الرأسية [١٢٪، ٧٦٪] من ١٠٨٠ (motionMeter: بلا عنوان الفصل والترجمة).
 */
const BAND = [0.12 * 1080, 0.76 * 1080] as const;
const screenY = (html: string) => {
  const live = html.match(/transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\);transform-origin:50% 50%/)!;
  const cam = html.match(/transform-origin:0 0;transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\)/)!;
  const [ly, ls, ty, cs] = [Number(live[2]), Number(live[3]), Number(cam[2]), Number(cam[3])];
  return (y: number) => (ty + y * cs - 540) * ls + 540 + ly;
};
/** الكتابة بالحبر (id) كلها داخل مساحة المقياس على الشاشة في الزمن t */
const inBand = (key: string, t: number, id: string) => {
  const html = at(key, t);
  const m = html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="[\\d.-]+" y="([\\d.-]+)" width="[\\d.-]+" height="([\\d.-]+)"`))!;
  const sy = screenY(html);
  const [top, bottom] = [sy(Number(m[1])), sy(Number(m[1]) + Number(m[2]))];
  expect(top, `${key} ${id} @${t}`).toBeGreaterThanOrEqual(BAND[0]);
  expect(bottom, `${key} ${id} @${t}`).toBeLessThanOrEqual(BAND[1]);
};

describe("D273: lib-compare — سطور التمهيد داخل الكادر والمساحة المقيسة", () => {
  it("مكانها وسط إطار الطرف الأول [٣٠٠، ٥٨٠] لأي عدد من السطور حتى ثلاثة، لا أعلى الصفحة", () => {
    for (const n of [1, 2, 3])
      for (let i = 0; i < n; i++) {
        const y = compareLeadY(i, n);
        expect(y - 48 * 1.25).toBeGreaterThanOrEqual(300);
        expect(y).toBeLessThanOrEqual(580);
      }
    expect(COMPARE_LEAD_Y).toBe(440);
  });

  it("006 c1-s28: ثلاثة سطور على كلماتها تملأ الثواني الأربع الأولى، ثم تخفت مع إطار الطرف الأول", () => {
    expect(leadLines(scene("006/c1-s28").s.props).map((l) => l.anchor)).toEqual(["ولهذا", "في", "على"]);
    // الثانية ٠ (نافذة المقياس ٠٫٥–١٫٠): السطر الأول يُكتب
    const a = writeClip(at("006/c1-s28", 0.6), "lcl0");
    const b = writeClip(at("006/c1-s28", 0.95), "lcl0");
    expect(a && b && b.w > a.w).toBe(true);
    expect(a!.y).toBeGreaterThan(300 - 48 * 1.25 - 1);
    // الثانيتان ١ و٢: السطر الثاني؛ الثالثة: السطر الثالث «على ما ثبت»
    expect(writeClip(at("006/c1-s28", 1.9), "lcl1")).not.toBeNull();
    expect(writeClip(at("006/c1-s28", 2.6), "lcl1")!.w).toBeGreaterThan(writeClip(at("006/c1-s28", 2.0), "lcl1")!.w);
    expect(writeClip(at("006/c1-s28", 2.85), "lcl2")).toBeNull();
    expect(writeClip(at("006/c1-s28", 3.6), "lcl2")!.w).toBeGreaterThan(writeClip(at("006/c1-s28", 3.1), "lcl2")!.w);
    // بعد بدء إطار الطرف الأول («لا» ٤٫٤) تخفت السطور كلها
    expect(writeClip(at("006/c1-s28", 5.2), "lcl0")).toBeNull();
    // وكل سطر داخل مساحة المقياس على الشاشة في ثانيته (كان السطران فوقها: أعلى ١٢٪، مقصوصين عند حافة الإطار)
    inBand("006/c1-s28", 0.75, "lcl0");
    inBand("006/c1-s28", 1.75, "lcl1");
    inBand("006/c1-s28", 3.5, "lcl2");
  });

  it("006 c2-s33: «هذه مسألة» يُكتب في الثانية الأولى", () => {
    expect(leadLines(scene("006/c2-s33").s.props).map((l) => l.anchor)).toEqual(["هذه", "اختلف"]);
    const a = writeClip(at("006/c2-s33", 0.55), "lcl0");
    const b = writeClip(at("006/c2-s33", 0.9), "lcl0");
    expect(a && b && b.w > a.w).toBe(true);
    expect(writeClip(at("006/c2-s33", 2.0), "lcl1")).not.toBeNull();
    inBand("006/c2-s33", 0.75, "lcl0");
    inBand("006/c2-s33", 2.0, "lcl1");
  });
});

describe("D273: 006 c1-s30 — ختم المرجع داخل الكادر", () => {
  it("«القرآن» ← ختم «القمر ١٣» على (١٦٦٠، ٤٠٠) (كان ١٦٢٠، ٢٣٠ عند حافة الإطار العليا)، وc1-s19a كما هي", () => {
    expect(DUSUR_REF_S30).toEqual({ x: 1660, y: 400 });
    const html = at("006/c1-s30", 0.8);
    expect(html).toContain("القمر ١٣");
    expect(html).toMatch(/translate\(1660 400\) scale/);
    expect(html).not.toMatch(/translate\(1620 230\) scale/);
    // الختم (نصف قطره ٣٢ بمقياسه) داخل مساحة المقياس على الشاشة طوال نافذة الثانية الأولى
    for (const t of [0.5, 0.75, 1.0]) {
      const h = at("006/c1-s30", t);
      const sy = screenY(h);
      expect(sy(DUSUR_REF_S30.y - 32), `@${t}`).toBeGreaterThanOrEqual(BAND[0]);
    }
  });
});

describe("D273: 002 c1-s10/c1-s11 — كلمات الجملة على اليمنى والكاميرا ثابتة تحت البطاقة", () => {
  it("c1-s10: «ابنان» في الثانية ٠، و«من أبناء آدم عليه السلام» في الثانية ١، على الصفحة اليمنى (البطاقة على اليسرى)", () => {
    expect(scene("002/c1-s10").s.props.carrySide).toBe("l");
    const two = [writeClip(at("002/c1-s10", 0.55), "b2o-two"), writeClip(at("002/c1-s10", 0.95), "b2o-two")];
    expect(two[0] && two[1] && two[1].w >= two[0].w).toBe(true);
    const adam = [writeClip(at("002/c1-s10", 1.1), "b2o-adam"), writeClip(at("002/c1-s10", 1.8), "b2o-adam")];
    expect(adam[0] && adam[1] && adam[1].w > adam[0].w).toBe(true);
    for (const c of [...two, ...adam]) expect(c!.x).toBeGreaterThan(960);
    expect(OFFERINGS_TEXT.s10.every((y) => y > 300 && y < 600)).toBe(true);
    expect(at("002/c1-s10", 1.5)).toContain("من أبناء آدم عليه السلام");
    inBand("002/c1-s10", 0.75, "b2o-two");
    inBand("002/c1-s10", 1.5, "b2o-adam");
  });

  it("c1-s10: الحجر الأيمن على «قرّب» والأيسر على «واحد» (كل واحد منهما)", () => {
    const stones = (html: string) => (html.match(/<ellipse[^>]*>/g) ?? []).length;
    const before = stones(at("002/c1-s10", 2.0));
    const one = stones(at("002/c1-s10", 2.8));
    const both = stones(at("002/c1-s10", 3.6));
    expect(one).toBeGreaterThan(before);
    expect(both).toBeGreaterThan(one);
  });

  it("c1-s11: «قربان أحدهما» بعد سكون «الله» (الثانيتان ١ و٢)، و«ولم يتقبّل قربان الآخر» في الثالثة", () => {
    expect(writeClip(at("002/c1-s11", 1.0), "b2o-one")).toBeNull(); // سكون «الله» (٠٫٥٤–١٫٤٤)
    const one = [writeClip(at("002/c1-s11", 1.7), "b2o-one"), writeClip(at("002/c1-s11", 2.6), "b2o-one")];
    expect(one[0] && one[1] && one[1].w > one[0].w).toBe(true);
    const oth = [writeClip(at("002/c1-s11", 3.2), "b2o-oth"), writeClip(at("002/c1-s11", 3.9), "b2o-oth")];
    expect(oth[0] && oth[1] && oth[1].w > oth[0].w).toBe(true);
    expect(OFFERINGS_TEXT.s11.every((y) => y > 300 && y < 600)).toBe(true);
    inBand("002/c1-s11", 1.75, "b2o-one");
    inBand("002/c1-s11", 3.5, "b2o-oth");
  });
});

describe("D279/D285: 002 c1-s11 — دائرة القربان المقبول على «فتقبّل» ونبضتها على «قربان»", () => {
  const E = OFFERINGS_ONE_RING;
  /** تقدّم رسم الدائرة (1 - strokeDashoffset) وشفافيتها، أو null إن لم تُرسم */
  const ring = (html: string) => {
    const i = html.indexOf(`d="M${E.x} ${E.y - E.ry} a${E.rx} ${E.ry} 0 1 1 -0.1 0"`);
    if (i < 0) return null;
    const tag = html.slice(html.lastIndexOf("<g", i), html.indexOf("/>", i));
    const off = Number(/stroke-dashoffset="([\d.e-]+)"/.exec(tag)?.[1] ?? 1);
    const op = Number(/<g opacity="([\d.e-]+)"/.exec(tag)?.[1] ?? 1);
    return { p: 1 - off, o: op };
  };

  it("D285: تُرسم على «فتقبّل» وتكتمل قبل نافذة «الله» (٠٫٥٤)، ولا تتحرك داخلها، ثم تنبض على «قربان» داخل الثانية ١", () => {
    expect(ring(at("002/c1-s11", 0.0))).toBeNull();
    const a = ring(at("002/c1-s11", 0.2));
    const b = ring(at("002/c1-s11", 0.4));
    expect(a && b && b.p > a.p).toBe(true);
    for (const t of [0.6, 1.0, 1.4]) expect(ring(at("002/c1-s11", t))!.p, `@${t}`).toBe(1);
    const scaleAt = (t: number) => Number(/translate\(1350 692\) scale\(([\d.]+)\)/.exec(at("002/c1-s11", t))?.[1] ?? NaN);
    expect(scaleAt(1.0)).toBe(1); // لا حركة داخل نافذة «الله»
    expect(scaleAt(1.75)).toBeGreaterThan(1.05);
    expect(scaleAt(2.6)).toBe(1);
    expect(ONE_RING_W).toBeGreaterThanOrEqual(16);
  });

  it("«قربان» يُكتب على كلمته داخل الثانية ١، و«أحدهما» على كلمتها بعده", () => {
    expect(writeClip(at("002/c1-s11", 1.4), "b2o-one")).toBeNull();
    const full = writeClip(at("002/c1-s11", 3.5), "b2o-one")!.w;
    const w19 = writeClip(at("002/c1-s11", 1.9), "b2o-one")!.w;
    expect(w19 / full).toBeGreaterThan(0.35); // «قربان» كلها تقريبًا (كان نحو ١٠٪: نقطة القلم)
    expect(w19 / full).toBeLessThan(0.5); // لا «أحدهما» قبل نطقها (١٫٩١)
    expect(writeClip(at("002/c1-s11", 2.6), "b2o-one")!.w).toBeGreaterThan(w19);
  });

  it("تخفت على «ولم» (٣٫٠٧) فلا تمتد إلى القطع ولا إلى c1-s12", () => {
    expect(ring(at("002/c1-s11", 2.9))!.o).toBe(1);
    expect(ring(at("002/c1-s11", 3.6))).toBeNull();
    expect(ring(at("002/c1-s11", 5.5))).toBeNull();
  });

  it("حول القربان الأيمن، بين النقطة والعلامة ✓، وكلها داخل مساحة المقياس على الشاشة", () => {
    expect(E.x - E.rx).toBeGreaterThan(1180 + 11); // يمين النقطة بعد ابتعادها
    expect(E.y + E.ry).toBeLessThan(812 - 20); // فوق العلامة ✓
    expect(E.y - E.ry).toBeLessThan(706 - 88); // فوق رأس القماش
    for (const t of [0.4, 1.75, 2.5]) {
      const sy = screenY(at("002/c1-s11", t));
      expect(sy(E.y - E.ry), `@${t}`).toBeGreaterThanOrEqual(BAND[0]);
      expect(sy(E.y + E.ry), `@${t}`).toBeLessThanOrEqual(BAND[1]);
    }
  });
});
