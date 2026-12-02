/**
 * D285 (بطاقة جودة تجميع «دفاتر الزمن» 002، ١ ديسمبر): «شاشة واقفة أطول من ٣ ث» في سبعة مشاهد، و«سكوت ١٫٦ ث» آخر c2-s39.
 * مقياس البطاقة freezedetect (بعرض ٤٨٠، عتبة ٠٫٠٠٣، في مساحة المشهد) لا يقطعه إلا تغيّر كبير متصل: قيس على مقطع c1-s10 الحقيقي
 * أن ظهور حجر في مكانه ٣٫٣ بالألف (قطعة واحدة بلا فجوة) والقماشين ٣٫١ وسطر «من أبناء آدم» كله ١٫٩٥. لذا كل حدث جديد هنا
 * حركة كبيرة على كلمتها: تقريب الحجرين من طرف الصفحة، ووضع القماشين من أعلى، ودائرة «فتقبّل» قبل نافذة «الله»، وختم «ليس ضعفًا»،
 * وريشة الغراب الأكبر الأسرع، ووهج المواقد على «الناس»، و«بين نوح وآدم» على ورقة الأثر.
 * يُرسم HorizonShot كاملًا (renderToStaticMarkup بإطار محدد، بلا رندر فيديو) بخصائص الخطة وتوقيت صوت الراوي الفعلي (job.json لكل مهمة).
 * الحكم النهائي لبطاقة الجودة على التجميع الجديد بعد رندر المشاهد على جهاز الرندر.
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
import { CROW_ASK, CROW_FEATHER, HALTED_STAMP, OFFER_DROP, OFFER_SLIDE } from "../src/remotion/dafatir/bidayat/ep02";
import { HEARTH_GLOW, MARGIN_ROWS, ONE_UMMA_JOIN, ONE_UMMA_SRC, ONE_UMMA_WORD } from "../src/remotion/dafatir/bidayat/ep03";
import { tailTrimFor } from "../src/studio/assembleScenes";
import type { Plan } from "../src/plan/types";

const FPS = 30;
const CH = "dafatir-alzaman";
const plan = JSON.parse(readFileSync(`channels/${CH}/episodes/002-ibna-adam/plan.json`, "utf8")) as Plan;
const sceneOf = (id: string) => plan.chapters.flatMap((c) => c.scenes).find((x) => x.id === id)!;
const within = (node: React.ReactNode) => renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}>{node}</Providers>);

type W = [string, number, number];
/** كلمات صوت الراوي الفعلية (ثوانٍ) من job.json لآخر مهمة كل مشهد */
const VOICE: Record<string, { dur: number; words: W[] }> = {
  "c1-s10": { dur: 6.567, words: [["ابنان", 0.08, 0.48], ["من", 0.56, 0.72], ["أبناء", 0.76, 1.2], ["آدم،", 1.36, 1.92], ["قرّب", 2.16, 2.48], ["كل", 2.56, 2.88], ["واحد", 2.96, 3.36], ["منهما", 3.44, 3.92], ["قربانًا", 4.08, 4.72], ["إلى", 4.8, 4.88], ["الله.", 4.96, 5.52]] },
  "c1-s22": { dur: 7.767, words: [["ولم", 0.22, 0.44], ["يكن", 0.48, 0.88], ["ذلك", 0.92, 1.36], ["ضعفًا.", 1.44, 2.48], ["فقد", 2.52, 2.85], ["ذكر", 2.88, 3.28], ["علّته:", 3.36, 4.48], ["إنه", 4.56, 5.2], ["يخاف", 5.28, 5.84], ["الله.", 5.92, 6.72]] },
  "c1-s40": { dur: 7.167, words: [["فتساءل", 0, 0.84], ["كيف", 1.26, 1.6], ["عجز", 1.81, 2.02], ["أن", 2.11, 2.19], ["يفعل", 2.27, 2.69], ["مثل", 2.78, 3.12], ["ما", 3.2, 3.28], ["فعل", 3.37, 3.71], ["الغراب،", 3.79, 4.72], ["وغلبه", 4.8, 5.39], ["الندم.", 5.47, 6.15]] },
  "c2-s11": { dur: 6.8, words: [["وأخبرنا", 0.08, 0.8], ["أيضًا", 0.88, 1.44], ["أن", 1.52, 1.76], ["الناس", 1.8, 2.16], ["كانوا", 2.24, 2.64], ["في", 2.72, 2.88], ["أول", 2.96, 3.36], ["أمرهم", 3.44, 4.08], ["أمة", 4.16, 4.64], ["واحدة.", 4.8, 5.76]] },
  "c2-s15": { dur: 12.3, words: [["وجاء", 0.08, 0.48], ["في", 0.56, 0.72], ["أثرٍ", 0.8, 1.2], ["عن", 1.28, 1.36], ["ابن", 1.44, 1.6], ["عباس", 1.68, 2.24], ["رضي", 2.32, 2.56], ["الله", 2.64, 2.96], ["عنهما", 3.04, 3.52], ["أن", 3.92, 4.16], ["بين", 4.32, 4.48], ["نوح", 4.56, 4.88], ["وآدم", 5.04, 5.52], ["عليهما", 5.6, 6], ["السلام", 6.08, 6.8], ["عشرة", 6.88, 7.44], ["قرون،", 7.52, 8.08], ["كانوا", 8.24, 8.64], ["فيها", 8.72, 9.12], ["على", 9.2, 9.44], ["شريعة", 9.52, 10.16], ["من", 10.24, 10.32], ["الحق.", 10.4, 11.28]] },
  "c2-s16": { dur: 9, words: [] },
};
const at = (id: string, t: number) => {
  const s = sceneOf(id);
  const v = VOICE[id]!;
  if (v.words.length) expect(v.words.map((w) => w[0]).join(" ")).toBe(s.narration.trim());
  const words: W[] = v.words.length ? v.words : s.narration.trim().split(/\s+/).map((w, i) => [w, 0.1 + i * 0.4, 0.45 + i * 0.4]);
  clock.duration = Math.round(v.dur * FPS);
  clock.frame = Math.round(t * FPS);
  const narrationTimings = words.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
  const props = { ...s.props, narration: s.narration, narrationTimings, themeId: plan.themeId ?? "warm", orientation: "landscape" } as unknown as HorizonShotProps;
  return within(<HorizonShot {...props} />);
};
const writeW = (html: string, id: string) => Number(html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="[\\d.-]+" y="[\\d.-]+" width="([\\d.-]+)"`))?.[1] ?? 0);
/** مواضع x للحجرين (Stone: g بـ translate ثم ظل ثم المسار M-115 0) */
const stoneXs = (html: string) => [...html.matchAll(/transform="translate\(([\d.-]+) ([\d.-]+)\)"><ellipse[^>]*><\/ellipse><path d="M-115 0 /g)].map((m) => Number(m[1]));
/** إزاحة القماشين (Cloth: g بـ translate ثم المسار M-75 0) */
const clothYs = (html: string) => [...html.matchAll(/transform="translate\(([\d.-]+) ([\d.-]+)\)"><path d="M-75 0 /g)].map((m) => Number(m[2]));

describe("D285: c1-s10 — «قرّب» تقريب الحجرين من طرف الصفحة، و«قربانًا» وضع القماشين من أعلى، قبل نافذة «الله»", () => {
  it("الحجر الأيمن يُقرَّب على «قرّب» أكثر من عرضه في نصف ثانية، والأيسر على «واحد»", () => {
    expect(OFFER_SLIDE).toBeGreaterThan(230); // أكثر من عرض الحجر: حركة لا ظهور في المكان
    const r0 = stoneXs(at("c1-s10", 2.12)), r1 = stoneXs(at("c1-s10", 2.65));
    expect(Math.max(...r0) - Math.max(...r1)).toBeGreaterThan(150);
    expect(Math.max(...r1)).toBeCloseTo(1350, 0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    const l0 = stoneXs(at("c1-s10", 2.92)), l1 = stoneXs(at("c1-s10", 3.45));
    expect(Math.min(...l1) - Math.min(...l0)).toBeGreaterThan(150);
    expect(Math.min(...l1)).toBeCloseTo(570, 0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
  });

  it("القماشان يُوضعان من أعلى على «قربانًا» وينتهيان قبل نافذة «الله» (٤٫٧١)، ولا حركة داخلها", () => {
    expect(OFFER_DROP).toBeGreaterThan(88); // أكثر من ارتفاع القماش
    const y0 = Math.min(...clothYs(at("c1-s10", 4.04))), y1 = Math.min(...clothYs(at("c1-s10", 4.6)));
    expect(y1 - y0).toBeGreaterThan(80);
    expect(y1).toBeCloseTo(706, 0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    expect(clothYs(at("c1-s10", 5.2))).toEqual(clothYs(at("c1-s10", 4.7)));
  });
});

describe("D285: c1-s22 — ختم «ليس ضعفًا» على «ضعفًا» قبل خروج البطاقة", () => {
  it("يُختم على كلمته (يصغر من ١٫٦ إلى ١ في نصف ثانية) على الصفحة اليمنى", () => {
    expect(at("c1-s22", 1.3)).not.toContain("ليس ضعفًا");
    const sc = (t: number) => Number(new RegExp(`translate\\(${HALTED_STAMP.x} ${HALTED_STAMP.y}\\) rotate\\([\\d.-]+\\) scale\\(([\\d.]+)\\)`).exec(at("c1-s22", t))?.[1] ?? NaN);
    expect(sc(1.4)).toBeGreaterThan(1.3);
    expect(sc(2.0)).toBeCloseTo(1, 2); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    expect(at("c1-s22", 2.0)).toContain("ليس ضعفًا");
    expect(HALTED_STAMP.x - HALTED_STAMP.w / 2).toBeGreaterThan(960);
  });
});

describe("D285: c1-s40 — ريشة الغراب أكبر وتسقط على «الغراب»", () => {
  it("تسقط من ٣٨٠ إلى ٧١٦ في أقل من ثانية بمقياس ريشة c1-s1", () => {
    expect(CROW_FEATHER.s).toBeGreaterThanOrEqual(0.5);
    expect(CROW_FEATHER.fall).toBeLessThan(1);
    const y = (t: number) => Number(new RegExp(`translate\\(660 ([\\d.]+)\\) rotate\\(-76\\) scale\\(${CROW_FEATHER.s}\\)`).exec(at("c1-s40", t))?.[1] ?? NaN);
    expect(y(3.95)).toBeLessThan(500);
    expect(y(4.8)).toBeCloseTo(716, 0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
  });
  it("الغراب يطير على «فتساءل» (بداية المشهد)، فلا سكون من أوله", () => {
    expect(at("c1-s40", 0.2)).not.toEqual(at("c1-s40", 0.9));
  });
});

describe("D285: c2-s11 — «الناس» وهج المواقد، و«أمة واحدة» أكبر", () => {
  it("الوهج يتسع ويدفأ في نصف ثانية على «الناس»", () => {
    const r = (t: number) => Math.max(...[...at("c2-s11", t).matchAll(/<circle cx="0" cy="-12" r="([\d.]+)"/g)].map((m) => Number(m[1])));
    expect(r(1.7)).toBeCloseTo(44, 0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    // D289: موجة «كانوا» تبدأ ٢٫٢٤ فوق الوهج، فالأكبر عند ٢٫٣ لا يقل عن وهج «الناس»
    expect(r(2.3)).toBeGreaterThanOrEqual(44 * (1 + HEARTH_GLOW.r) - 0.5);
  });
  it("«أمة واحدة» بحجم ONE_UMMA_WORD تُكتب على «أمة» على اليسرى", () => {
    expect(ONE_UMMA_WORD.size).toBeGreaterThanOrEqual(80);
    expect(writeW(at("c2-s11", 4.1), "b3ou-w")).toBe(0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    expect(writeW(at("c2-s11", 4.6), "b3ou-w")).toBeGreaterThan(writeW(at("c2-s11", 4.3), "b3ou-w"));
  });
});

describe("D285: c2-s15 — «بين نوح وآدم» على ورقة الأثر، و«عشرة قرون» أكبر", () => {
  it("الخط على «بين» والاسمان على كلمتيهما، بلا شيء داخل نافذة «الله»", () => {
    expect(writeW(at("c2-s15", 4.2), "b3mn-n")).toBe(0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    expect(writeW(at("c2-s15", 4.95), "b3mn-n")).toBeGreaterThan(0);
    expect(writeW(at("c2-s15", 4.95), "b3mn-a")).toBe(0); // owner-pin-ok: موضع أو قيمة من كود اللقطة لا من محتوى المالك
    expect(writeW(at("c2-s15", 5.5), "b3mn-a")).toBeGreaterThan(0);
    expect(at("c2-s15", 2.8)).toEqual(at("c2-s15", 3.0)); // نافذة «الله» (٢٫٣٩–٣٫٢١) ساكنة
    expect(MARGIN_ROWS.tenSize).toBeGreaterThanOrEqual(80);
  });
  it("c2-s16 يبدأ بالورقة كما انتهت في c2-s15 (الاسمان والخط و«عشرة قرون» بالحجم نفسه)", () => {
    const html = at("c2-s16", 0.05);
    expect(html).toContain("آدم");
    expect(html).toContain("نوح");
    expect(writeW(html, "b3mn-a")).toBeGreaterThan(0);
  });
});

describe("D286: سكوت آخر الحلقة يُقص في التجميع لا بإعادة رندر c2-s39 (قرار المالك ١ ديسمبر)", () => {
  it("c2-s39 بمدته المعتمدة في الخطة (لا durationSec يدوي)، والتجميع يقص الذيل إلى ٠٫٦ ث بعد آخر كلمة", () => {
    expect(sceneOf("c2-s39").durationSec).toBeUndefined();
    // المقيس على ملف المشهد المعتمد: ١٫٧٠٩ ث سكوت في آخره، فيُقص ١٫١٠٩ ويبقى ٠٫٦
    expect(tailTrimFor(1.709)).toBeCloseTo(1.109, 3); // owner-pin-ok: قيمة محسوبة من سكوت مقيس، لا محتوى المالك
    expect(1.709 - tailTrimFor(1.709)).toBeLessThan(1);
    // ما دون العتبة لا يُمس
    expect(tailTrimFor(0.85)).toBe(0); // owner-pin-ok: عتبة القص
  });
});

describe("D289: c1-s40 و c2-s11 — أحداث أكبر بعد رندر D285 (٧١٪ و٢٩٪)", () => {
  it("c1-s40: «؟» تظهر على «كيف»، وحلقة أثر الحفر تتسع على «مثل»", () => {
    expect(CROW_ASK.size).toBeGreaterThanOrEqual(140);
    const ring = (t: number) => Number(at("c1-s40", t).match(/<circle cx="560" cy="706" r="([\d.]+)"/)?.[1] ?? 0);
    expect(ring(2.7)).toBe(0); // owner-pin-ok: قيمة من كود اللقطة
    expect(ring(3.4)).toBeGreaterThan(ring(2.95));
    expect(at("c1-s40", 1.2)).not.toEqual(at("c1-s40", 1.65));
  });

  it("c2-s11: وهج يمر على المواقد بين «كانوا» و«أمة»، ثم شريط واحد يتسع على «أمة»", () => {
    const glow = (t: number) => [...at("c2-s11", t).matchAll(/<circle cx="0" cy="-12" r="([\d.]+)"/g)].map((m) => Number(m[1]));
    // الموقد الأيسر الظاهر (الأخير) يتوهج بعد الأيمن
    const a = glow(3.2), b = glow(3.9);
    expect(a.join()).not.toEqual(b.join());
    const band = (t: number) => Number(at("c2-s11", t).match(/<rect x="[\d.-]+" y="530" width="([\d.]+)" height="110"/)?.[1] ?? 0);
    expect(band(4.05)).toBe(0); // owner-pin-ok: قيمة من كود اللقطة
    expect(band(4.7)).toBeGreaterThan(1000);
    expect(ONE_UMMA_JOIN.step * 5).toBeLessThan(2); // D290: الموجة على المواقد الخمسة الظاهرة وحدها
  });
});

describe("D290: c2-s11 وc1-s40 — حد القناة ٩٥٪ (رندر D289: ٢٩٪ و٨٦٪)", () => {
  it("c2-s11: شريط «البقرة ٢١٣ (جزء)» يمتد على «وأخبرنا أيضًا»، وكل موقد ظاهر يتوهج كبيرًا بين «كانوا» و«أمة»، والشريط يشتد على «واحدة»", () => {
    const ribbon = (t: number) => Number(at("c2-s11", t).match(new RegExp(`<rect x="${ONE_UMMA_SRC.x}" y="${ONE_UMMA_SRC.y}" width="([\\d.]+)"`))?.[1] ?? 0);
    expect(ribbon(0.5)).toBeGreaterThan(0);
    expect(ribbon(1.5)).toBeCloseTo(ONE_UMMA_SRC.w, 0);
    // المصدر من research.md (البقرة ٢١٣، الدفعة ١٣ البندان ٣٠١ و٣٢٠) لا النساء ١
    expect(at("c2-s11", 1.5)).toContain("البقرة ٢١٣");
    expect(ONE_UMMA_SRC.ref).toContain("البقرة");
    const big = (t: number) => Math.max(...[...at("c2-s11", t).matchAll(/<circle cx="0" cy="-12" r="([\d.]+)"/g)].map((m) => Number(m[1])));
    for (const t of [2.5, 3.0, 3.5, 3.9]) expect(big(t), `@${t}`).toBeGreaterThan(44 * 2.2);
    const op = (t: number) => Number(at("c2-s11", t).match(/height="110" rx="55" fill="[^"]+" opacity="([\d.]+)"/)?.[1] ?? 0);
    expect(op(5.6)).toBeGreaterThan(op(4.8) + 0.2);
    expect(ONE_UMMA_JOIN.flare).toBeGreaterThan(2);
  });
});
