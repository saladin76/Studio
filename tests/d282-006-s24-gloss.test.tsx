/**
 * D282 (ملاحظة المالك على «دفاتر الزمن» 006 c1-s24، ٣٠ نوفمبر: «[الحركة @0:08] الصفحة فارغة»): المقطع كان صفحتين فارغتين
 * طوال المشهد، لأن خطة المشهد (lib-gloss) كانت بلا `tafsir` ولا أصل ولا تعليق: في scenes.md كُتب النص قبل اسم حقله
 * («يُروى عن أهل الكتاب» (`tafsir`))، فلم يلتقطه `plan-from-scenes` (rowFields يقرأ `حقل` «قيمة»)، فلم يُرسم شيء.
 * هنا يُرسم HorizonShot كاملًا (renderToStaticMarkup بإطار محدد، بلا رندر فيديو) بخصائص الخطة وتوقيت صوت الراوي الفعلي
 * (voice/index.json، ٧٫٥٥ ث + ذيل ١٫٤ = ٨٫٩٣ ث المقطع)، فيُفحص أن الصفحة ممتلئة عند ٨ ث، وأن في كل ثانية حدثًا على كلمته
 * داخل مساحة المقياس [١٢٪، ٧٦٪]، وأن الخطة تطابق صف scenes.md.
 */
import { describe, expect, it, vi } from "vitest";
import React from "react";
import { existsSync, readFileSync, readdirSync } from "node:fs";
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
import { parseScenesTable, rowFields } from "../src/plan/fromScenes";
import { glossCardTop, glossLeadY } from "../src/remotion/dafatir/lib/scenes";

const FPS = 30;
const CH = "dafatir-alzaman";
const EP = `channels/${CH}/episodes/006-al-safina`;
const plan = JSON.parse(readFileSync(`${EP}/plan.json`, "utf8")) as Plan;
/**
 * خصائص المشهد كما صُحّحت في D282، مثبّتة هنا (لا من plan.json الذي يحرّره المالك، KI-068): الإطارات تُرسم منها،
 * والعقد على الخطة الحية أدناه (تطابق صف scenes.md، ولا lib-gloss بلا ما يُرسم).
 */
const PROPS: Record<string, string> = {
  shot: "lib-gloss",
  lead: "من أين جاءت هذه الأرقام؟",
  leadWord: "من",
  tafsir: "منها ما يُروى عن أهل الكتاب",
  tafsirWord: "الأرقام",
  tafsirLabel: "نقله بعض المفسرين",
  tafsirLabelWord: "ونقله",
  tafsirSource: "في كتب التفسير",
  tafsirSourceWord: "في",
};
const s = { narration: "من أين جاءت هذه الأرقام؟ منها ما يُروى عن أهل الكتاب، ونقله بعض المفسرين في كتبهم.", props: PROPS };
type W = [string, number, number];
const WORDS: W[] = [["من", 0.08, 0.32], ["أين", 0.36, 0.56], ["جاءت", 0.64, 0.96], ["هذه", 1.04, 1.28], ["الأرقام؟", 1.4, 2.2], ["منها", 2.48, 2.88], ["ما", 2.96, 3.04], ["يُروى", 3.12, 3.44], ["عن", 3.52, 3.68], ["أهل", 3.76, 3.92], ["الكتاب،", 4, 4.8], ["ونقله", 4.92, 5.44], ["بعض", 5.52, 5.76], ["المفسرين", 5.88, 6.56], ["في", 6.64, 6.72], ["كتبهم.", 6.8, 7.52]];
const DUR = 8.933;
const at = (t: number) => {
  clock.duration = Math.round(DUR * FPS);
  clock.frame = Math.round(t * FPS);
  const narrationTimings = WORDS.map(([word, a, b]) => ({ word, start: Math.round(a * FPS), end: Math.round(b * FPS) }));
  const props = { ...s.props, narration: s.narration, narrationTimings, themeId: "warm", orientation: "landscape" } as unknown as HorizonShotProps;
  return renderToStaticMarkup(<Providers identity={loadChannelIdentity(CH)} channel={channelInfo(loadChannel(CH))}><HorizonShot {...props} /></Providers>);
};

/** شفافية كلمة في نص يُكتب كلمةً كلمة (Flow) */
const wordOp = (html: string, w: string) => {
  const m = html.match(new RegExp(`opacity:([\\d.]+);transform:translateY\\([\\d.-]+px\\)">${w}</span>`));
  return m ? Number(m[1]) : -1;
};
/** شفافية بطاقة الحاشية */
const cardOp = (html: string) => Number(html.match(/background:#FFFAF0;[^"]*?opacity:([\d.]+)/)![1]);
/** عرض قص الكتابة بالحبر (WriteIn) لمعرّف، و٠ إن لم تبدأ */
const clipW = (html: string, id: string) => {
  const m = html.match(new RegExp(`<clipPath id="wi-${id}"><rect x="[\\d.-]+" y="([\\d.-]+)" width="([\\d.-]+)" height="([\\d.-]+)"`));
  return m ? { y: Number(m[1]), w: Number(m[2]), h: Number(m[3]) } : null;
};
/** كاميرا الدفتر (Camera: translate ثم scale من 0 0) */
const camOf = (html: string) => html.match(/transform-origin:0 0;transform:translate\(([\d.-]+)px, ?([\d.-]+)px\) scale\(([\d.]+)\)/)!.slice(1).map(Number);
/** موضع y من عالم الدفتر على الشاشة: كاميرا الدفتر داخل الكاميرا الحية (كما في D273) */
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

describe("D282: 006 c1-s24 — الحاشية لا تترك الصفحة فارغة", () => {
  it("عقد الخطة الحية: c1-s24 تطابق صف scenes.md (الحقل قبل قيمته)، ولا مشهد lib-gloss في أي حلقة بلا ما يُرسم", () => {
    const live = plan.chapters.flatMap((c) => c.scenes).find((x) => x.id === "c1-s24")!;
    const row = parseScenesTable(readFileSync(`${EP}/scenes.md`, "utf8")).find((r) => r.id === "c1-s24")!;
    const { shot, ...rest } = live.props;
    if (shot === "lib-gloss") expect(rowFields(row, "lib-gloss")).toEqual(rest);
    const empty: string[] = [];
    for (const ep of readdirSync(`channels/${CH}/episodes`)) {
      const f = `channels/${CH}/episodes/${ep}/plan.json`;
      if (!existsSync(f)) continue;
      for (const sc of (JSON.parse(readFileSync(f, "utf8")) as Plan).chapters.flatMap((c) => c.scenes))
        if (sc.props.shot === "lib-gloss" && !["ref", "matn", "tafsir", "note", "lead"].some((k) => sc.props[k]?.trim())) empty.push(`${ep} ${sc.id}`);
    }
    expect(empty).toEqual([]);
    // الخصائص المثبّتة هنا تطابق صف scenes.md وتوقيت الصوت
    expect(rowFields(row, "lib-gloss")).toEqual(Object.fromEntries(Object.entries(PROPS).filter(([k]) => k !== "shot")));
    expect(WORDS.map((w) => w[0]).join(" ")).toEqual(s.narration);
  });

  it("عند ٨ ث (ملاحظة المالك) وحتى آخر المقطع: السؤال والبطاقة بنصها ولسانها ومصدرها كلها ظاهرة", () => {
    for (const t of [7.6, 8.0]) {
      const html = at(t);
      expect(clipW(html, "lgl0")!.w, `@${t}`).toBeGreaterThan(500);
      expect(cardOp(html), `@${t}`).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
      for (const w of ["منها", "يُروى", "الكتاب", "نقله", "المفسرين", "في", "التفسير"]) expect(wordOp(html, w), `${w} @${t}`).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    }
    // بعد ٨ ث تُقلب الصفحة إلى المشهد التالي (خروج «turn» في الذيل) والسؤال باقٍ على اليمنى: انتقال لا صفحة فارغة
    expect(clipW(at(8.5), "lgl0")!.w).toBeGreaterThan(500);
  });

  it("كل ثانية من ٠ إلى ٨ فيها حدث على كلمته (نافذة المقياس نصف ثانية)", () => {
    // ٠: السؤال يُكتب وسط الصفحة اليمنى (بلا أصل عليها)
    expect(glossLeadY(0, false)).toBe(440); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(glossLeadY(0, true)).toBe(250); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    // ٠: السؤال يُكتب بالحبر مع «من أين جاءت»
    expect(clipW(at(0.3), "lgl0")!.w).toBeLessThan(clipW(at(0.9), "lgl0")!.w);
    // ١: «الأرقام» ← البطاقة تدخل والكاميرا تتجه إليها
    expect(cardOp(at(1.2))).toBe(0);
    expect(cardOp(at(1.8))).toBeGreaterThan(0.9);
    expect(camOf(at(1.0))[0]).not.toBeCloseTo(camOf(at(1.8))[0]!, 0);
    // ٢–٤: نص الحاشية كلمةً كلمة لحظة نطقه
    for (const [w, a] of [["منها", 2.48], ["يُروى", 3.12], ["الكتاب", 4.0]] as const) {
      expect(wordOp(at(a - 0.1), w), w).toBe(0);
      expect(wordOp(at(a + 0.4), w), w).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    }
    // ٤–٥: «ونقله» ← اللسان الأحمر، ثم «بعض المفسرين» فيه كلمةً كلمة
    expect(wordOp(at(4.8), "نقله")).toBe(0);
    expect(wordOp(at(5.3), "نقله")).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(wordOp(at(5.4), "بعض")).toBe(0);
    expect(wordOp(at(6.3), "المفسرين")).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    // ٦: «في» ← سطر المصدر
    expect(wordOp(at(6.5), "في")).toBe(0);
    expect(wordOp(at(7.4), "التفسير")).toBe(1); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    // ٧–٨: بعد آخر كلمة ترجع الكاميرا إلى الدفتر كله، والصفحتان ممتلئتان
    const [c75, c80] = [camOf(at(7.5)), camOf(at(8.0))];
    expect(Math.abs(c80[1]! - c75[1]!)).toBeGreaterThan(20);
    expect(c80[2]).toBeLessThan(c75[2]!);
    // ٨: الورقة اليسرى (بالبطاقة) تنقلب إلى المشهد التالي، والقلب يتقدم بين ٨٫٠ و٨٫٥ (خروج «turn» بعد آخر كلمة)
    const leaf = (h: string) => Number(h.match(/translate\(960 80\) skewY\([\d.-]+\) scale\(([\d.-]+) 1\)/)?.[1]);
    expect(leaf(at(8.0))).toBeGreaterThan(0);
    expect(leaf(at(8.5))).toBeLessThan(0);
  });

  it("السؤال والبطاقة داخل مساحة المقياس على الشاشة في ثوانيهما", () => {
    const h0 = at(0.75);
    const lead = clipW(h0, "lgl0")!;
    inBand(h0, lead.y, lead.y + lead.h, "السؤال @0.75");
    // البطاقة وحدها (بلا أصل ولا تعليق) تنزل إلى y ٣٣٠: من لسانها (٤٢ فوقها) إلى سطر المصدر في أسفلها (أدنى ارتفاع ٣٠٠)
    const top = glossCardTop(s.props);
    expect(top).toBe(330); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(glossCardTop({ ref: "x" })).toBe(230); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(glossCardTop({ note: "x" })).toBe(230); // owner-pin-ok: قيمة الإطار المرسوم من PROPS المثبّتة
    expect(at(3)).toContain(`left:250px;top:${top}px;width:620px`);
    for (const t of [2.5, 3.5, 4.5, 5.5, 6.0, 6.9, 7.5]) inBand(at(t), top - 42, top + 300, `البطاقة @${t}`);
  });
});
