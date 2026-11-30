/**
 * D274 — «التاريخ بالشخصيات» اعتمده المالك لحلقات التاريخ العام (٣٠ نوفمبر، بعد الدقيقة المصوَّتة من 024)، بأربعة إصلاحات:
 * ١) السفن على «اضطراب» طافية منفصلة تميل وتستدير وتتزاحم ولا تتكوّم؛ ٢) ذراع هيرودوت المرفوعة في أرغوس منحنية لينة؛
 * ٣) الترجمة بمقاس 001 المنشورة حرفًا؛ ٤) الصمت بين المشاهد ~٠٫٥ ث.
 */
import React from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const clock = vi.hoisted(() => ({ frame: 0, duration: 300 }));
vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));
vi.mock("remotion", async (orig) => ({ ...(await orig<typeof import("remotion")>()), useCurrentFrame: () => clock.frame, useVideoConfig: () => ({ fps: 30, durationInFrames: clock.duration, width: 1920, height: 1080, id: "x", defaultProps: {}, props: {}, defaultCodec: null }) }));

const { straitLayout, STRAIT_ROWS, GALLEY_HALF, HistoryCharsBody } = await import("../src/remotion/dafatir/historyChars/HistoryCharsBoard");
const { smoother, GESTURE_SEC } = await import("../src/remotion/dafatir/historyChars/anim");
const { ERA_POSES, eraHand } = await import("../src/remotion/dafatir/characters/EraFigure");
const { HistoryCharsShot } = await import("../src/remotion/dafatir/historyChars/HistoryCharsShot");
const { HC_SCENE_GAP, HC_SCENE_TAIL, HC_TEMPLATE, minutePlan } = await import("../src/remotion/dafatir/historyChars/shots");
const { MINUTE_LEAD, MINUTE_TAIL } = await import("../src/render/worker/historyMinuteVoice");
const { sceneSeconds } = await import("../src/plan/duration");
const { Providers } = await import("../src/remotion/Providers");
const { loadChannel, loadChannelIdentity } = await import("../src/channel");
const { channelInfo } = await import("../src/channel/types");
const { CAPTION_MAX_WORDS, captionLines } = await import("../src/remotion/scenes/CaptionBar");

const root = path.resolve(__dirname, "..");
const src = (f: string) => readFileSync(path.join(root, f), "utf8");
type Ship = ReturnType<typeof straitLayout>[number];
const OARS = /stroke-width="2.4" stroke-linecap="round" opacity="0.85"/;

describe("D274: السفن على «اضطراب» طافية منفصلة لا كومة", () => {
  // امتداد البدن أفقيًا بعد الميل (مع تأرجح Galley ±١٫٨°) والاستدارة، ونصف ارتفاع البدن ~٤٠ بمقياس ١
  const extent = (s: Ship) => {
    const r = ((Math.abs(s.tilt) + 1.8) * Math.PI) / 180;
    return s.yaw * s.k * (GALLEY_HALF * Math.cos(r) + 40 * Math.sin(r));
  };
  it("في كل إطار: لا يتراكب بدنان في صف، والميل ≤ ٢٠°، والاستدارة لا تقلب البدن ولا تجعله لوحًا", () => {
    for (const chaos of [0.12, 0.5, 1]) {
      for (let t = 0; t <= 24; t += 0.1) {
        const ships = straitLayout(STRAIT_ROWS, chaos, t);
        expect(ships).toHaveLength(STRAIT_ROWS.reduce((n, r) => n + r.n, 0));
        for (const s of ships) {
          expect(Math.abs(s.tilt) + 1.8).toBeLessThanOrEqual(20);
          expect(s.yaw).toBeGreaterThanOrEqual(0.6);
          expect(s.yaw).toBeLessThanOrEqual(1);
          expect(s.y).toBeGreaterThan(470 + 20); // على الماء تحت الأفق
        }
        for (let j = 0; j < STRAIT_ROWS.length; j++) {
          const row = ships.filter((s) => s.j === j).sort((a, b) => a.x - b.x);
          for (let i = 1; i < row.length; i++)
            expect(row[i]!.x - row[i - 1]!.x, `صف ${j} عند ${t.toFixed(1)}: ${i - 1}/${i}`).toBeGreaterThan(extent(row[i]!) + extent(row[i - 1]!));
        }
      }
    }
  });
  it("الاضطراب حركة حقيقية: السفن تنجرف وتميل وتستدير أكثر مما قبل «اضطراب»", () => {
    const spread = (chaos: number, f: (s: Ship) => number) => {
      let m = 0;
      for (let t = 0; t < 8; t += 0.25) {
        const a = straitLayout(STRAIT_ROWS, chaos, t), b = straitLayout(STRAIT_ROWS, chaos, t + 0.5);
        a.forEach((s) => { const q = b.find((x) => x.j === s.j && x.i === s.i)!; m = Math.max(m, Math.abs(f(q) - f(s))); });
      }
      return m;
    };
    expect(spread(1, (s) => s.x)).toBeGreaterThan(spread(0.12, (s) => s.x) * 2);
    expect(spread(1, (s) => s.tilt)).toBeGreaterThan(spread(0.12, (s) => s.tilt) * 2);
    expect(Math.min(...straitLayout(STRAIT_ROWS, 1, 3).map((s) => s.yaw))).toBeLessThan(0.9);
  });
  it("المجاديف تتخبط في الحركة، ولا مجاديف في الصورة الثابتة", () => {
    const s3 = minutePlan().chapters[0]!.scenes[2]!;
    clock.duration = Math.round(s3.durationSec! * 30);
    clock.frame = clock.duration - 10;
    const live = renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s3.narration} shot="s3-b" captions={false} />);
    expect(live).not.toMatch(/NaN|Infinity/);
    expect(live).toMatch(OARS);
    const still = renderToStaticMarkup(<svg><HistoryCharsBody scene={3} variant="b" uid="t" /></svg>);
    expect(still).not.toMatch(OARS);
  });
});

describe("D274: ذراع هيرودوت المرفوعة في أرغوس منحنية لينة", () => {
  it("الوضعية: المرفق منثنٍ والساعد إلى أعلى، والكف عند الرأس (لا ذراع ممدودة كالعصا)", () => {
    const o = ERA_POSES.offer;
    expect(Math.abs(o.far[1])).toBeGreaterThanOrEqual(35);
    expect(Math.abs(o.far[0] + o.far[1])).toBeGreaterThan(150); // الساعد يقارب العمودي إلى أعلى
    const hand = eraHand("greek-historian", 1, o, 0, 0, 1, 1, "far");
    expect(hand[1]).toBeLessThan(-5.6); // فوق الكتف (~-٤٫١ جالسًا) وعند الرأس
    expect(src("src/remotion/dafatir/historyChars/HistoryCharsBoard.tsx")).toMatch(/pose: PO\.offer, rest: PO\.write, gest: "belief"/);
  });
  it("الحركة: منحنى بلا قفزة ولا توقف حاد في ~١ ث، والساعد يتبع العضد، والطرف منحنى واحد (D271)", () => {
    expect(GESTURE_SEC).toBeGreaterThanOrEqual(0.9);
    const d = (x: number) => (smoother(x + 1e-4) - smoother(x)) / 1e-4;
    expect(d(0)).toBeLessThan(0.01);
    expect(d(1 - 1e-4)).toBeLessThan(0.01);
    expect(smoother(0.5)).toBeCloseTo(0.5, 6);
    const board = src("src/remotion/dafatir/historyChars/HistoryCharsBoard.tsx");
    expect(board).toMatch(/a\.cue\(u0\.gest, GESTURE_SEC\)/);
    expect(board).toMatch(/gFore = smoother\(/);
    expect(src("src/remotion/dafatir/characters/EraFigure.tsx")).toMatch(/منحنى بيزييه واحد من الكتف إلى الرسغ/);
  });
  it("الكف ترتفع بعد «وتصديقه» بنعومة: الصورة تتغير تدريجيًا بلا قيم فاسدة", () => {
    const s4 = minutePlan().chapters[0]!.scenes[3]!;
    clock.duration = Math.round(s4.durationSec! * 30);
    const at = (f: number) => { clock.frame = f; return renderToStaticMarkup(<HistoryCharsShot themeId="warm" orientation="landscape" narration={s4.narration} shot="s4-c" captions={false} />); };
    const frames = Array.from({ length: 12 }, (_, i) => at(clock.duration - 60 + i * 4));
    for (const m of frames) expect(m).not.toMatch(/NaN|Infinity/);
    expect(new Set(frames).size).toBeGreaterThan(6);
  });
});

describe("D274: الترجمة بمقاس 001 المنشورة حرفًا", () => {
  it("شريط 001 نفسه: CaptionBar في SceneShell بالمزج المتكيف، بمقاس هوية القناة (٤٤ بكسل في 1920×1080، و٨٨ في 4K)", () => {
    const id = loadChannelIdentity("dafatir-alzaman");
    expect(id.typography.caption.landscape).toBe(44);
    const q = JSON.parse(src("config.json")).video.quality;
    expect(q.master.scale * id.typography.caption.landscape).toBe(88);
    expect(src("src/remotion/scenes/HorizonShot.tsx")).toMatch(/<SceneShell [^>]*frameless captionVariant="adaptive">/);
    expect(src("src/remotion/dafatir/historyChars/HistoryCharsShot.tsx")).toMatch(/<SceneShell [^>]*frameless captionVariant="adaptive">/);
    const s1 = minutePlan().chapters[0]!.scenes[0]!;
    clock.duration = Math.round(s1.durationSec! * 30);
    clock.frame = 40;
    const html = renderToStaticMarkup(
      <Providers identity={id} channel={channelInfo(loadChannel("dafatir-alzaman"))}>
        <HistoryCharsShot themeId="warm" orientation="landscape" narration={s1.narration} shot="s1-a" />
      </Providers>,
    );
    const box = html.slice(html.indexOf('data-caption-box="landscape"'));
    expect(box).toMatch(/font-size:44px/);
  });
  it("الأسطر القصيرة كما هي: حد ١٠ كلمات، والجملة تُقطع عند الوقف", () => {
    expect(CAPTION_MAX_WORDS.landscape).toBe(10);
    const w = minutePlan().chapters[0]!.scenes[0]!.narration.split(/\s+/);
    for (const l of captionLines(w, CAPTION_MAX_WORDS.landscape)) expect(l.length).toBeLessThanOrEqual(10);
  });
});

describe("D274: الصمت بين المشاهد ~٠٫٥ ث", () => {
  it("الدقيقة: رأس + ذيل ≤ ٠٫٣٥ ث (كان ٠٫٩ + تقريب ٠٫٠٥)", () => {
    expect(MINUTE_LEAD + MINUTE_TAIL).toBeLessThanOrEqual(0.35);
    expect(HC_SCENE_GAP).toBe(0.5);
  });
  it("الحلقة كاملة: مدة المشهد = آخر كلام + ذيل قصير، فالصمت حتى أول كلمة في التالي ~٠٫٥ ث", () => {
    const scene = { id: "c1-s1", template: HC_TEMPLATE, narration: "يصف هيرودوت قتالًا التقت فيه سفن كثيرة قبالة سالاميس، ثم اضطربت صفوف الفرس في الماء الضيق.", line: 0, props: { shot: "s3-b" }, sfx: [] };
    const words = scene.narration.split(" ").map((w, i) => ({ word: w, start: 0.06 + i * 0.4, end: 0.06 + i * 0.4 + 0.35 }));
    const last = words.at(-1)!.end;
    const clip = { file: "x.wav", hash: "h", text: scene.narration, duration: last + 0.25, words };
    const media = { voice: { "c1-s1": clip }, recitations: {} } as never;
    const S = sceneSeconds(scene as never, media);
    expect(S).toBeCloseTo(last + HC_SCENE_TAIL, 3);
    // الذيل + رأس الملف التالي (~٠٫٠٦ من القص) حول ٠٫٥ ث (كان ذيل الملف ٠٫٢٥ + tailSeconds ٠٫٣٥ + الرأس)
    expect(S - last + 0.06).toBeLessThanOrEqual(HC_SCENE_GAP);
    expect(S - last + 0.06).toBeGreaterThanOrEqual(0.35);
    // قالب آخر لا يتغير
    expect(sceneSeconds({ ...scene, template: "ink-meaning" } as never, media)).toBeGreaterThan(S);
  });
});
