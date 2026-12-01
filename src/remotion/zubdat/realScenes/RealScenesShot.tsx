/**
 * D281: المشهد المتحرك لقالب «zubdat-real-scenes» (D228؛ النماذج التي اختارها المالك من ستوري بورد «زبدة-مشاهد-حقيقية»،
 * shots.ts): ١أ و٢أ و٥أ و٦أ «المكان والضوء» (الأساس)، و٣ج (المكتب من فوق) و٤ج (المكتب ثلاثة أرباع) للحظات الكتاب والمثل.
 *
 * - كل عنصر يظهر لحظة نطق كلمته (anchorAt بالزمن الفعّال)، والمكان حاضر من أول إطار، والكاميرا تتحرك بقصد (تنزل من ساعة
 *   الحائط إلى السجادة، وتمشي في الممر حتى الباب وتقف عنده، وتذهب إلى الركن «وحدك»، وتقترب من الرسالة عند «مقامنا»).
 * - ملاحظات المالك على اللوحات: ضوء صبح أدفأ وأوضح وتباين أعلى في المسجد (لا رمادي على رمادي)، و«توقفنا» لا تطفو
 *   كلمةً في ١أ (يقف الغبار في الضوء عندها، وهي الحركة التي تعني الكلمة).
 * - هوية «القلم المميِّز»: الفسفوري #E8F542 تحت كلمة الفكرة وحدها (يُسحب عند كلمتها)، ولاله زار للعناوين وتجوال للنص،
 *   والأميري لنص الحديث. لا شخص ولا يد ولا هيئة مصلٍّ ولا ما ينوب عن نبي أو صحابي، ولا تاج ولا عرش (D253، research S04).
 * - بطاقة الحديث (٥ و٦) تظهر كاملة دفعة واحدة عند جملة الحديث، ساكنة حتى آخر المشهد: الزمن الفعّال لا يتقدم بعدها
 *   فلا كاميرا ولا ضوء ولا عنصر يتحرك (D214)، ولا رمز ولا فقاعة قرب ذكر الله، وكل ذكر لله ساكن (ربع ثانية قبله وبعده).
 * - الترجمة جملة جملة في شريط حبر أسفل الكادر (كاللوحات)، ولا عنصر تحت REAL_CAPTION_TOP إلا هي.
 * - المحتوى (الكلمات والنصوص وكلمة الفكرة والحديث) من `rsContent` (props.content، shots.ts): لوحات 002 أصلًا، أو محتوى حلقة
 *   مراجَع (الدقيقة من 001، minute001.ts). ما لا كلمة له في المحتوى لا يظهر (الساعة لا تدور، والحوض والختم لا يُرسمان).
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { anchorAt, captionLine, effectiveTime, sceneWords, stillWindows, type TimedWord } from "../../three/anchors";
import type { Window } from "../../three/time";
import type { SceneBase } from "../../scenes/types";
import { SceneShell } from "../../scenes/SceneShell";
import { measure } from "../inkKit";
import { normalizeArabic } from "../../../script/quranMeta";
import { Desk } from "../desk/ReaderDeskBoard";
import { Arcade, C, Check, F, OnDesk, Rug, Txt, proj } from "./RealScenesBoard";
import { REAL_SCENES } from "./boards";
import { RS_SHOTS, rsContent, rsHadithRange, rsShot, type RsContent, type RsShot } from "./shots";

const W = 1920, H = 1080;

/** ضوء صبح دافئ واضح بتباين أعلى (ملاحظة المالك على ١أ و٢أ و٥أ و٦أ) */
export const WARM = {
  wallTop: "#E2C59A", wallBot: "#F7E9CC", arch: "#B58552", archDeep: "#6E4A2A", column: "#FCF3E1",
  floorTop: "#C08F57", floorBot: "#F2DDB4", seam: "#9C6E3E", window: "#FFF7E0", beam: "#FFE3A0", shade: "#4A2E14",
} as const;

// ───────────────────────── الزمن ─────────────────────────
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export type RsAnim = { t: number; te: number; end: number; start: (k: string) => number | null; cue: (k: string, d?: number) => number; hadith: boolean };

/** «رب» في وسط كلمة ليست ذكرًا («يقربه» فيها «ربه»)، كما في «التاريخ بالشخصيات» (D271) */
const RAB_ONLY = /ربنا|ربه|ربك/;
const TRULY_SACRED = /الله|لله|سبحانه|تعالي|تعالى|^(?:[وفبل]|ول|فل|وب|فب)?رب(?:نا|ه|ك)/;
export const rsFalseSacred = (w: string) => { const n = normalizeArabic(w).replace(/[،,.:؛؟!«»"()]/g, ""); return RAB_ONLY.test(n) && !TRULY_SACRED.test(n); };
/** نوافذ السكون: كل ذكر لله (ربع ثانية قبله وبعده)، ومن جملة الحديث إلى آخر المشهد (البطاقة ساكنة) */
export const rsStillWindows = (shotId: string | undefined, narration: string, words: TimedWord[], dur: number, contentId?: string): Window[] => {
  const out = stillWindows(narration, words.map((x) => (rsFalseSacred(x.w) ? { ...x, w: "—" } : x)), false);
  const r = rsHadithRange(shotId, words.map((w) => w.w), contentId);
  if (r) out.push([words[r[0]]!.s - 0.05, dur + 1]);
  return out;
};
/** بداية كل عنصر بالزمن الفعّال (الزمن الذي يتحرك به الرسم)؛ كلمة لا تُوجد = null (العنصر لا يظهر) */
export const rsCueStarts = (cues: Record<string, string>, words: TimedWord[], still: Window[]) =>
  Object.fromEntries(Object.entries(cues).map(([k, w]) => { const s = anchorAt(words, w); return [k, s === null ? null : effectiveTime(s, still)]; })) as Record<string, number | null>;

// ───────────────────────── أدوات ─────────────────────────
const WarmDefs: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={24} /></filter>
    <filter id={`${id}-far`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={2.6} /></filter>
    <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx={0} dy={14} stdDeviation={14} floodColor="#2A1A0A" floodOpacity={0.4} /></filter>
    <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WARM.wallTop} /><stop offset="1" stopColor={WARM.wallBot} /></linearGradient>
    <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WARM.floorTop} /><stop offset="1" stopColor={WARM.floorBot} /></linearGradient>
    <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WARM.beam} stopOpacity={0.95} /><stop offset="1" stopColor={WARM.beam} stopOpacity={0.15} /></linearGradient>
    <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#FFF1C8" stopOpacity={0.95} /><stop offset="1" stopColor="#FFF1C8" stopOpacity={0} /></radialGradient>
    <radialGradient id={`${id}-vig`} cx="0.5" cy="0.45" r="0.8"><stop offset="0.55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#2A1606" stopOpacity={0.42} /></radialGradient>
  </defs>
);

/** نص في المنتصف والفسفوري يُسحب تحت كلمة الفكرة وحدها من اليمين (p: ٠…١) */
const MarkedP: React.FC<{ x: number; y: number; size: number; text: string; mark?: string; p?: number; font?: keyof typeof F; fill?: string; halo?: boolean }> = ({ x, y, size, text, mark, p = 0, font = "title", fill = C.ink, halo }) => {
  const fam = F[font];
  const i = mark ? text.indexOf(mark) : -1;
  const parts = i < 0 ? [{ t: text, m: false }] : [{ t: text.slice(0, i), m: false }, { t: mark!, m: true }, { t: text.slice(i + mark!.length), m: false }].filter((q) => q.t);
  const ws = parts.map((q) => measure(q.t, size, fam));
  let right = x + ws.reduce((a, b) => a + b, 0) / 2;
  return (
    <g>
      {parts.map((q, k) => {
        const w = ws[k]!; const cx = right - w / 2; right -= w;
        const full = w + 20, x1 = cx + w / 2 + 10;
        return (
          <g key={k}>
            {q.m && p > 0 ? <rect data-hl="1" x={x1 - full * p} y={y - size * 0.42} width={full * p} height={size * 0.56} rx={size * 0.08} fill={C.hl} transform={`rotate(-1.2 ${cx} ${y})`} /> : null}
            <text x={cx} y={y} textAnchor="middle" direction="rtl" style={{ fontFamily: fam, fontSize: size, fill, whiteSpace: "pre", ...(halo ? { paintOrder: "stroke", stroke: "rgba(255,247,224,0.85)", strokeWidth: size * 0.12 } : {}) }}>{q.t}</text>
          </g>
        );
      })}
    </g>
  );
};

/** يظهر العنصر عند كلمته: تلاشٍ وصعود قصير، ثم يبقى ثابتًا */
const Rise: React.FC<{ p: number; dy?: number; children: React.ReactNode }> = ({ p, dy = 18, children }) =>
  p <= 0 ? null : p >= 1 ? <>{children}</> : <g opacity={p} transform={`translate(0 ${(1 - p) * dy})`}>{children}</g>;
/** ينطبع العنصر (ورقة لاصقة): من أكبر قليلًا إلى مكانه */
const Stamp: React.FC<{ p: number; x: number; y: number; children: React.ReactNode }> = ({ p, x, y, children }) =>
  p <= 0 ? null : <g opacity={Math.min(1, p * 1.6)} transform={`translate(${x} ${y}) scale(${1.14 - 0.14 * p}) translate(${-x} ${-y})`}>{children}</g>;

const Plaque: React.FC<{ x: number; y: number; text: string; size?: number; lit?: number; dim?: number; check?: number; markP?: number }> = ({ x, y, text, size = 34, lit = 1, dim = 0, check = 0, markP }) => {
  const w = measure(text, size, F.title) + 48;
  return (
    <g opacity={1 - 0.45 * dim}>
      {lit > 0 ? <rect x={x - w / 2 - 18} y={y - size * 1.3} width={w + 36} height={size * 2.1} rx={18} fill="#FFF1C8" opacity={0.55 * lit * (1 - dim)} /> : null}
      <rect x={x - w / 2} y={y - size * 0.95} width={w} height={size * 1.45} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />
      {markP !== undefined ? <MarkedP x={x} y={y} size={size} text={text} mark={text} p={markP} /> : <Txt x={x} y={y} size={size}>{text}</Txt>}
      {check > 0 ? <g opacity={check}><Check x={x + w / 2 + 26} y={y - size * 0.3} s={0.9} /></g> : null}
    </g>
  );
};

const Clock: React.FC<{ x: number; y: number; r: number; turn: number }> = ({ x, y, r, turn }) => {
  const m = (-40 + turn * 360) * (Math.PI / 180), hh = (35 + turn * 30) * (Math.PI / 180);
  return (
    <g>
      <circle cx={x} cy={y + 6} r={r} fill={WARM.shade} opacity={0.2} />
      <circle cx={x} cy={y} r={r} fill={C.paper} stroke={C.ink} strokeWidth={r * 0.09} />
      {Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return <line key={k} x1={x + Math.sin(a) * r * 0.78} y1={y - Math.cos(a) * r * 0.78} x2={x + Math.sin(a) * r * 0.9} y2={y - Math.cos(a) * r * 0.9} stroke={C.ink} strokeWidth={k % 3 ? 2 : 4} />; })}
      <line x1={x} y1={y} x2={x + Math.sin(hh) * r * 0.45} y2={y - Math.cos(hh) * r * 0.45} stroke={C.ink} strokeWidth={r * 0.08} strokeLinecap="round" />
      <line x1={x} y1={y} x2={x + Math.sin(m) * r * 0.7} y2={y - Math.cos(m) * r * 0.7} stroke={C.ink} strokeWidth={r * 0.05} strokeLinecap="round" />
      <circle cx={x} cy={y} r={r * 0.06} fill={C.ink} />
    </g>
  );
};

const WarmFloor: React.FC<{ id: string; y: number; rows?: number }> = ({ id, y, rows = 7 }) => (
  <g>
    <rect x={0} y={y} width={W} height={H - y} fill={`url(#${id}-floor)`} />
    {Array.from({ length: rows }, (_, k) => { const t = (k + 1) / rows, yy = y + (H - y) * t * t; return <line key={k} x1={0} x2={W} y1={yy} y2={yy} stroke={WARM.seam} strokeWidth={1.5 + t * 2} opacity={0.45} />; })}
    {Array.from({ length: 13 }, (_, k) => { const xb = -600 + k * 260; return <line key={`v${k}`} x1={960 + (xb - 960) * 0.02} y1={y} x2={xb} y2={H} stroke={WARM.seam} strokeWidth={1.4} opacity={0.3} />; })}
  </g>
);

const WarmBeams: React.FC<{ id: string; xs: number[]; y0: number; drop: number; w?: number; slant?: number; o?: number }> = ({ id, xs, y0, drop, w = 70, slant = -260, o = 1 }) => (
  <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`} opacity={Math.min(1, o)}>
    {xs.map((x, k) => <polygon key={k} points={`${x},${y0} ${x + w},${y0} ${x + w * 2.4 + slant},${y0 + drop} ${x + slant},${y0 + drop}`} fill={`url(#${id}-beam)`} />)}
  </g>
);

/** غبار في الضوء: ينجرف ببطء، ويقف في الهواء من لحظة `freezeAt` (١أ: «توقفنا») */
const Dust: React.FC<{ te: number; freezeAt: number | null; seed?: number; box: [number, number, number, number] }> = ({ te, freezeAt, seed = 3, box }) => {
  const tt = freezeAt === null ? te : Math.min(te, freezeAt);
  const [x0, y0, x1, y1] = box;
  return (
    <g>
      {Array.from({ length: 28 }, (_, k) => {
        const a = Math.sin(k * 12.9898 + seed) * 43758.5453, r1 = a - Math.floor(a), b = Math.sin(k * 78.233 + seed) * 12345.678, r2 = b - Math.floor(b);
        const x = x0 + (x1 - x0) * r1 + Math.sin(tt * 0.7 + k) * 14, y = y0 + (((y1 - y0) * r2 + tt * (10 + 8 * r1)) % (y1 - y0));
        return <circle key={k} cx={x} cy={y} r={1.6 + 2.2 * r2} fill="#FFF6DA" opacity={0.75} />;
      })}
    </g>
  );
};

/** بطاقة الحديث: ورق أبيض بإطار حبر، النص كاملًا بالأميري (سطر أو سطران)، والمرجع؛ بلا فسفور ولا عنصر متحرك حولها */
const HadithCardFull: React.FC<{ x: number; y: number; w: number; head: string; text: string; refText: string; id: string }> = ({ x, y, w, head, text, refText, id }) => {
  const size = 64;
  const lines = measure(`«${text}»`, size, F.hadith, 700) > w - 140 && text.includes("، ") ? [`«${text.split("، ")[0]}،`, `${text.split("، ").slice(1).join("، ")}»`] : [`«${text}»`];
  const h = 250 + lines.length * 86;
  return (
    <g data-hadith-card="1" transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill={C.paper} filter={`url(#${id}-shadow)`} />
      <rect x={-w / 2 + 18} y={-h / 2 + 18} width={w - 36} height={h - 36} rx={6} fill="none" stroke={C.ink} strokeWidth={3} />
      <Txt x={0} y={-h / 2 + 84} size={40} font="body" weight={700}>{head}</Txt>
      {lines.map((l, k) => <Txt key={k} x={0} y={-h / 2 + 180 + k * 86} size={size} font="hadith" weight={700}>{l}</Txt>)}
      <line x1={-150} x2={150} y1={h / 2 - 92} y2={h / 2 - 92} stroke={C.ink} strokeWidth={2} opacity={0.4} />
      <Txt x={0} y={h / 2 - 46} size={30} font="body" fill={C.grey} weight={500}>{refText}</Txt>
    </g>
  );
};

// ───────────────────────── الكاميرا ─────────────────────────
type Cam = { cx: number; cy: number; z: number };
/** لا يخرج الكادر عن المشهد المرسوم */
const fit = (c: Cam): Cam => {
  const hw = W / 2 / c.z, hh = H / 2 / c.z;
  return { z: c.z, cx: Math.max(hw, Math.min(W - hw, c.cx)), cy: Math.max(hh, Math.min(H - hh, c.cy)) };
};
const camBetween = (a: Cam, b: Cam, k: number): Cam => ({ cx: lerp(a.cx, b.cx, k), cy: lerp(a.cy, b.cy, k), z: lerp(a.z, b.z, k) });

type Draw = (a: RsAnim, id: string, c: RsContent) => { cam: Cam; body: React.ReactNode; overlay?: React.ReactNode };

// ───────────────────────── ١أ: سجادة واحدة في ضوء الصبح ─────────────────────────
const s1a: Draw = (a, id, c) => {
  const l = c.labels;
  // الكاميرا تنزل من ساعة الحائط إلى السجادة عند كلمتها («اليوم» في 002، «ماذا» في 001)
  const today = a.start("down");
  const down = today === null ? 0 : smooth((a.te - today) / 3.4);
  const tail = clamp01(a.te / Math.max(1, a.end));
  const cam = fit(camBetween({ cx: 1560, cy: 230, z: 1.5 + 0.04 * clamp01(a.te / 1.5) }, { cx: 960, cy: 560, z: 1.0 + 0.06 * tail }, down));
  const many = a.start("many");
  // «مرات كثيرة»: خطوط الضوء تنبض ثلاث نبضات متتالية
  const pulse = many === null ? 0 : [0, 0.4, 0.8].reduce((n, d) => { const x = (a.te - many - d) / 0.35; return n + (x > 0 && x < 2 ? Math.sin((x / 2) * Math.PI) : 0); }, 0);
  return {
    cam,
    body: (
      <g>
        <rect width={W} height={600} fill={`url(#${id}-wall)`} />
        <Arcade x0={160} x1={1760} base={600} top={250} n={5} mihrab fill={WARM.arch} dark={WARM.archDeep} />
        {[300, 620, 940, 1260, 1580].map((x) => <g key={x}><circle cx={x + 60} cy={125} r={90} fill={`url(#${id}-glow)`} opacity={0.7} /><rect x={x + 30} y={70} width={60} height={110} rx={30} fill={WARM.window} /></g>)}
        <WarmFloor id={id} y={600} />
        <Clock x={1640} y={150} r={58} turn={a.cue("today", 1.6)} />
        {l.today ? <Rise p={a.cue("today")}><Txt x={1640} y={250} size={34}>{l.today}</Txt></Rise> : null}
        <Rug cx={960} cy={760} w={300} h={210} k={0.72} />
        <ellipse cx={960} cy={770} rx={240} ry={90} fill={`url(#${id}-glow)`} opacity={0.35 + 0.25 * Math.min(1, pulse)} />
        <WarmBeams id={id} xs={[330, 650, 970, 1290]} y0={70} drop={720} o={0.8 + 0.45 * Math.min(1, pulse)} />
        <Dust te={a.te} freezeAt={a.start("stop")} box={[420, 160, 1500, 820]} />
        <Rise p={a.cue("q")}><MarkedP x={960} y={470} size={104} text={l.q!} mark={c.idea} p={a.cue("idea", 0.6)} halo /></Rise>
      </g>
    ),
  };
};

// ───────────────────────── ٢أ: ممر الأقواس وباب القراءة ─────────────────────────
const s2a: Draw = (a, id, c) => {
  const l = c.labels;
  const door = a.start("door");
  // الكاميرا تمشي في الممر حتى «باب القراءة» وتقف عنده، ثم تدخل قليلًا في النور بعد «نعبر»
  const walkEnd = door ?? a.end;
  const walk = clamp01(Math.min(a.te, walkEnd) / Math.max(1, walkEnd));
  const cross = a.cue("cross", 1.2);
  const cam = fit({ cx: 960, cy: 540, z: 1 + 0.3 * smooth(walk) + 0.12 * ease(cross) });
  const frames = [0, 1, 2, 3].map((k) => { const t = Math.pow(0.68, k); return { t, x0: 960 - 820 * t, x1: 960 + 820 * t, top: 540 - 470 * t, base: 540 + 360 * t }; });
  const keys = ["s1", "s2", "s3", "s4"] as const;
  const pos = [[250, 300], [1670, 300], [420, 430], [1500, 430]] as const;
  const open = ease(cross);
  return {
    cam,
    body: (
      <g>
        <rect width={W} height={H} fill={WARM.arch} />
        <polygon points={`0,${H} ${W},${H} 1140,640 780,640`} fill={`url(#${id}-floor)`} />
        {frames.map((f, k) => (
          <path key={k} d={`M${f.x0} ${f.base} L${f.x0} ${f.top} L${f.x1} ${f.top} L${f.x1} ${f.base} L${f.x1 - 90 * f.t} ${f.base} L${f.x1 - 90 * f.t} ${f.top + 260 * f.t} Q960 ${f.top + 10 * f.t} ${f.x0 + 90 * f.t} ${f.top + 260 * f.t} L${f.x0 + 90 * f.t} ${f.base} Z`} fill={k % 2 ? WARM.wallBot : WARM.wallTop} stroke={WARM.seam} strokeWidth={2} />
        ))}
        {/* الباب في آخر الممر: مغلق حتى «نعبر»، ثم ينفتح والنور يدخل */}
        <rect x={860} y={420} width={200} height={232} fill={WARM.window} opacity={0.35 + 0.65 * open} />
        <circle cx={960} cy={540} r={200 + 120 * open} fill={`url(#${id}-glow)`} opacity={0.25 + 0.75 * open} />
        <polygon points={`860,420 ${960 - 35 * open},${420 + 18 * open} ${960 - 35 * open},${652 - 12 * open} 860,652`} fill="#5B3A1E" />
        <polygon points={`1060,420 ${960 + 35 * open},${420 + 18 * open} ${960 + 35 * open},${652 - 12 * open} 1060,652`} fill="#5B3A1E" />
        {open < 0.05 ? <line x1={960} x2={960} y1={424} y2={648} stroke="#2E1C0C" strokeWidth={4} /> : null}
        <polygon points="925,652 995,652 1180,900 740,900" fill="#FFF0C4" opacity={0.6 * open} />
        <Rise p={a.cue("door")}><Plaque x={960} y={395} text={l.door!} size={40} markP={a.cue("door", 0.7)} /></Rise>
        {/* لوحات الأقواس: تنير على كلمتها وتبهت بعد عبورها */}
        {keys.filter((k) => l[k]).map((k, i, ks) => {
          // تبهت اللوحة وتأخذ ✓ عند التي بعدها، والأخيرة عند الباب (أو عند انفتاحه إن سبق الباب لوحاته، كما في 001)
          const p = a.cue(k), next = i < ks.length - 1 ? a.cue(ks[i + 1]!) : (a.start("door") ?? Infinity) > (a.start(k) ?? -1) ? a.cue("door") : a.cue("cross");
          return <Rise key={k} p={p} dy={10}><Plaque x={pos[i]![0]} y={pos[i]![1]} text={l[k]!} size={i < 2 ? 34 : 30} lit={1} dim={next} check={next} /></Rise>;
        })}
        {/* حوض الوضوء عند القوس الأول، مع «الوضوء» وحدها (لا يُرسم في محتوى بلا كلمته) */}
        <Rise p={a.cue("basin")}><g transform="translate(250 760)"><rect x={-90} y={-24} width={180} height={60} rx={10} fill="#C9A274" stroke={WARM.shade} strokeWidth={2} /><path d="M-10 -24 L-10 -70 Q-10 -88 10 -88 L30 -88" stroke={WARM.shade} strokeWidth={8} fill="none" /><path d="M30 -80 Q32 -60 30 -40" stroke="#7FA6C4" strokeWidth={4} fill="none" strokeDasharray="8 6" strokeDashoffset={-a.te * 40} /></g></Rise>
      </g>
    ),
  };
};

// ───────────────────────── ٣ج: المكتب من فوق، الكتاب وثلاث ورقات ─────────────────────────
const BookCardP: React.FC<{ x: number; y: number; rot: number; author: number; id: string; l: Record<string, string> }> = ({ x, y, rot, author, id, l }) => {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(1.05)`}>
      <rect x={-150} y={-210} width={300} height={420} rx={8} fill={C.ink} filter={`url(#${id}-shadow)`} />
      <rect x={-150} y={-210} width={22} height={420} fill="#000" opacity={0.5} />
      <rect x={-150} y={40} width={300} height={34} fill={C.paper} opacity={0.9} />
      <Txt x={8} y={-70} size={58} fill={C.paper}>{l.title!.split(" ").slice(0, 2).join(" ")}</Txt>
      <Txt x={8} y={-8} size={58} fill={C.paper}>{l.title!.split(" ").slice(2).join(" ")}</Txt>
      <Txt x={8} y={140} size={26} font="body" weight={700} fill={C.paper} opacity={author}>{l.author!}</Txt>
    </g>
  );
};
const StickyP: React.FC<{ x: number; y: number; w: number; h: number; rot: number; text: string; id: string; fill?: string }> = ({ x, y, w, h, rot, text, id, fill = "#FFFFFF" }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={fill} filter={`url(#${id}-shadow)`} />
    <rect x={-w / 2} y={-h / 2} width={w} height={22} fill="#000" opacity={0.06} />
    <Txt x={0} y={18} size={50}>{text}</Txt>
  </g>
);
const s3c: Draw = (a, id, c) => {
  const l = c.labels;
  const k = clamp01(a.te / Math.max(1, a.end));
  const book = a.cue("book", 0.9);
  return {
    cam: fit({ cx: 960 + 24 * Math.sin(k * Math.PI), cy: 540 - 10 * k, z: 1.0 + 0.06 * smooth(k) }),
    body: (
      <g>
        <Desk seed={44} x0={0} y0={0} x1={W} y1={H} />
        {book > 0 ? <BookCardP x={lerp(2250, 1500, book)} y={420} rot={lerp(18, 6, book)} author={a.cue("author")} id={id} l={l} /> : null}
        <Rise p={a.cue("three")}><MarkedP x={760} y={190} size={70} text={l.three!} mark={c.idea} p={a.cue("three", 0.8)} /></Rise>
        {(["m1", "m2", "m3"] as const).filter((m) => l[m]).map((m, i) => (
          <Stamp key={m} p={a.cue(m, 0.35)} x={[1060, 760, 460][i]!} y={420}>
            <StickyP x={[1060, 760, 460][i]!} y={420} w={260} h={220} rot={[-3, 2, -1][i]!} text={l[m]!} id={id} fill={i === 0 ? "#FFFFFF" : "#F4F4F1"} />
          </Stamp>
        ))}
        <Rise p={a.cue("said", 0.6)} dy={70}><g transform="translate(980 700) rotate(-2)"><rect x={-200} y={-46} width={400} height={84} rx={6} fill={C.ink} filter={`url(#${id}-shadow)`} /><Txt x={0} y={14} size={36} fill={C.paper}>{l.said!}</Txt></g></Rise>
        <Rise p={a.cue("ours", 0.6)} dy={70}><g transform="translate(520 710) rotate(2)"><rect x={-220} y={-46} width={440} height={84} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={4} strokeDasharray="14 8" filter={`url(#${id}-shadow)`} /><Txt x={0} y={14} size={34}>{l.ours!}</Txt></g></Rise>
        <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`} transform={`translate(${-30 * k} 0)`}>
          <polygon points="1180,0 1480,0 900,1080 600,1080" fill="rgba(255,236,196,0.30)" />
          <polygon points="1570,0 1740,0 1160,1080 990,1080" fill="rgba(255,236,196,0.22)" />
        </g>
      </g>
    ),
  };
};

// ───────────────────────── ٤ج: المكتب ثلاثة أرباع، الرسالة التي لم تُقرأ ─────────────────────────
const s4c: Draw = (a, id, c) => {
  const l = c.labels;
  const back = proj(0, 5).y;
  const seams = Array.from({ length: 15 }, (_, k) => -5600 + k * 800);
  const near = a.cue("near", 1.1);
  const z = lerp(3.6, 2.1, near);
  const letter = proj(0, z), phone = proj(1500, 2.5), papers = proj(-1650, 2.7);
  const focus = a.cue("focus", 1.4);
  const lost = a.cue("lost", 0.8);
  const k = clamp01(a.te / Math.max(1, a.end));
  const right = a.start("right");
  const buzz = right === null || a.te < right || a.te > right + 1.4 ? 0 : Math.sin((a.te - right) * 46) * 5 * (1 - (a.te - right) / 1.4);
  const fan = a.cue("left", 0.8);
  const arrowR = a.cue("right", 0.7), arrowL = a.cue("left", 0.7);
  const distract = 1 - 0.65 * focus;
  const cam = fit(camBetween({ cx: 900 + 120 * k, cy: 560, z: 1.03 + 0.03 * k }, { cx: letter.x, cy: letter.y - 40, z: 1.16 }, smooth(focus)));
  const sealP = a.cue("seal", 0.45);
  return {
    cam,
    body: (
      <g>
        <rect width={W} height={back} fill="#E6D3B3" />
        <rect x={1240} y={30} width={420} height={back - 80} rx={8} fill={WARM.window} />
        <path d={`M1450 30 L1450 ${back - 50} M1240 ${(back - 50) / 2 + 15} L1660 ${(back - 50) / 2 + 15}`} stroke="#D9C29C" strokeWidth={10} />
        <rect x={0} y={back - 12} width={W} height={14} fill="#7C5A3A" />
        <polygon points={`0,${back} ${W},${back} ${W},${H} 0,${H}`} fill="#B98A5E" />
        {seams.map((X, i) => { const p0 = proj(X, 5), p1 = proj(X, 1.1); return <line key={i} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="rgba(92,56,26,0.28)" strokeWidth={2.5} />; })}
        <g filter={`url(#${id}-far)`} transform={`translate(${proj(2400, 4.7).x} ${proj(2400, 4.7).y})`}>
          <ellipse cx={0} cy={0} rx={50} ry={10} fill={C.ink} />
          <path d="M0 0 L-30 -110 L30 -170" stroke={C.ink} strokeWidth={9} fill="none" strokeLinecap="round" />
          <path d="M10 -190 L70 -150 L40 -120 Z" fill={C.ink} />
        </g>
        <rect x={0} y={back} width={W} height={120} fill="#3A2410" opacity={0.18} />
        {/* «ماذا نظن بالملك حينها؟»: ورقة تتعلق على الحائط */}
        <Rise p={a.cue("q", 0.6)} dy={-60}>
          <g transform={`translate(560 150) rotate(${-2 + 3 * (1 - a.cue("q", 1.2))})`}>
            <rect x={-300} y={-62} width={600} height={124} fill={C.paper} filter={`url(#${id}-shadow)`} />
            <circle cx={0} cy={-46} r={9} fill={C.alert} />
            <Txt x={0} y={20} size={46}>{l.q!}</Txt>
          </g>
        </Rise>
        {/* يسارًا: ورق الشغل يتفرد */}
        <g opacity={distract}>
          <OnDesk X={-1650} z={2.7} id={id} rot={8}>
            {[0, 1, 2].map((i) => <rect key={i} x={-200 + i * 26} y={-140 + i * 18} width={400} height={280} fill={i === 2 ? C.paper : "#EEEAE2"} filter={`url(#${id}-shadow)`} transform={`rotate(${(i - 1) * 14 * fan})`} />)}
            {[0, 1, 2, 3].map((i) => <line key={i} x1={-120} x2={180} y1={-60 + i * 40} y2={-60 + i * 40} stroke={C.grey} strokeWidth={6} transform={`rotate(${14 * fan})`} />)}
          </OnDesk>
          {/* يمينًا: الهاتف ينير ويهتز */}
          <g transform={`translate(${buzz} 0)`}>
            <OnDesk X={1500} z={2.5} id={id} rot={-12}>
              <rect x={-90} y={-170} width={180} height={340} rx={26} fill={C.ink} filter={`url(#${id}-shadow)`} />
              <rect x={-74} y={-146} width={148} height={292} rx={14} fill={a.cue("right") > 0 ? "#F4F4F1" : "#2B2B2B"} />
              <circle cx={0} cy={-40} r={30} fill={C.alert} opacity={0.9 * a.cue("right")} />
            </OnDesk>
          </g>
        </g>
        {/* الرسالة: تقترب على «فأدناه»، وختمها على «أكرمه»، وسطورها تُكتب على «يخاطبه» وتبهت على «ولا يفهم» */}
        <OnDesk X={0} z={z} id={id} rot={-2}>
          <rect x={-300} y={-200} width={600} height={400} rx={6} fill={C.paper} filter={`url(#${id}-shadow)`} />
          {[0, 1, 2, 3, 4].map((i) => { const len = 440 - (i % 2) * 60; const p = clamp01(a.cue("speaks", 1.2) * 5 - i); return <line key={i} x1={220} x2={220 - len * p} y1={-110 + i * 48} y2={-110 + i * 48} stroke="#8F7E66" strokeWidth={8} strokeLinecap="round" opacity={1 - 0.7 * lost} />; })}
          {sealP > 0 ? <g transform={`translate(0 150) scale(${1.3 - 0.3 * sealP})`} opacity={sealP}><circle r={46} fill="#7D2A20" /><circle r={30} fill="none" stroke="#5A1D16" strokeWidth={5} /></g> : null}
        </OnDesk>
        <Rise p={a.cue("speaks")}><Txt x={letter.x} y={letter.y + 150} size={50}>{l.speaks!}</Txt></Rise>
        <g opacity={distract}>
          {arrowR > 0 ? <path d={`M${letter.x + 200} ${letter.y - 40} C${letter.x + 380} ${letter.y - 160} ${phone.x - 260} ${phone.y - 200} ${phone.x - 90} ${phone.y - 150}`} stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="14 12" opacity={arrowR} /> : null}
          {arrowL > 0 ? <path d={`M${letter.x - 200} ${letter.y - 40} C${letter.x - 380} ${letter.y - 160} ${papers.x + 260} ${papers.y - 200} ${papers.x + 110} ${papers.y - 140}`} stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="14 12" opacity={arrowL} /> : null}
          <Rise p={a.cue("right")}><MarkedP x={phone.x} y={phone.y - 220} size={56} text={l.right!} /></Rise>
          <Rise p={a.cue("left")}><MarkedP x={papers.x + 40} y={papers.y - 200} size={56} text={l.left!} /></Rise>
        </g>
        <Rise p={a.cue("turn")}><MarkedP x={letter.x} y={letter.y - 230} size={72} text={l.turn!} mark={c.idea} p={a.cue("turn", 0.7)} /></Rise>
        <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`}><polygon points={`1260,${back} 1640,${back} 1300,${H} 700,${H}`} fill="rgba(255,236,196,0.32)" /></g>
      </g>
    ),
  };
};

// ───────────────────────── ٥أ: ركن وحدك، والحديث ساكن ─────────────────────────
const s5a: Draw = (a, id, c) => {
  const l = c.labels;
  const h = c.hadith;
  const alone = a.cue("alone", 1.8);
  const k = clamp01(a.te / Math.max(1, a.end));
  const care = a.cue("care", 1.0);
  const cam = fit(camBetween({ cx: 960, cy: 540, z: 1.0 + 0.04 * k }, { cx: 1150, cy: 640, z: 1.26 + 0.04 * care }, smooth(alone)));
  return {
    cam,
    body: (
      <g>
        <rect width={W} height={H} fill={`url(#${id}-wall)`} />
        <Arcade x0={60} x1={1160} base={720} top={330} n={3} fill={WARM.arch} dark={WARM.archDeep} />
        <circle cx={1450} cy={330} r={260} fill={`url(#${id}-glow)`} opacity={0.6} />
        <rect x={1300} y={140} width={300} height={430} rx={150} fill={WARM.window} />
        <path d="M1450 140 L1450 570 M1300 360 L1600 360" stroke="#D9C29C" strokeWidth={10} />
        <WarmFloor id={id} y={720} rows={5} />
        <WarmBeams id={id} xs={[1320]} y0={160} drop={760} w={260} slant={-420} o={0.85 + 0.3 * care} />
        <Rug cx={1180} cy={850} w={330} h={120} k={0.85} />
        <ellipse cx={1180} cy={850} rx={260} ry={80} fill={`url(#${id}-glow)`} opacity={0.15 + 0.6 * care} />
        <Rise p={a.cue("care")}><MarkedP x={1100} y={500} size={58} text={l.care!} mark={c.idea} p={a.cue("care", 0.7)} halo /></Rise>
      </g>
    ),
    overlay: a.hadith && h ? <HadithCardFull x={960} y={440} w={1300} head={h.head} text={h.text} refText={h.ref} id={id} /> : null,
  };
};

// ───────────────────────── ٦أ: «إنها حوار» على حائط القبلة ─────────────────────────
const s6a: Draw = (a, id, c) => {
  const l = c.labels;
  const h = c.hadith;
  const k = clamp01(a.te / Math.max(1, a.end));
  // الدائرة تدور من كلمتها («لتتكرر» في 002، «نسابق» في 001)، وتقف عند «calm» إن كان لها كلمة («السكينة» في 001)
  const loop = a.start("ring"), calm = a.start("calm");
  const spin = loop === null ? 0 : Math.max(0, (calm === null ? a.te : Math.min(a.te, calm)) - loop);
  return {
    cam: fit({ cx: 960, cy: 470, z: 1.0 + 0.1 * smooth(k) }),
    body: (
      <g>
        <rect width={W} height={620} fill={`url(#${id}-wall)`} />
        <Arcade x0={120} x1={1800} base={620} top={300} n={7} mihrab fill={WARM.arch} dark={WARM.archDeep} />
        <WarmFloor id={id} y={620} rows={6} />
        {[0, 1, 2].map((r) => Array.from({ length: 6 - r }, (_, i) => {
          const y = 680 + r * 80, w = 150 + r * 40, n = 6 - r, x = 960 + (i - (n - 1) / 2) * (w + 30);
          return <Rug key={`${r}-${i}`} cx={x} cy={y} w={w} h={50 + r * 16} k={0.8} o={0.95} />;
        }))}
        <WarmBeams id={id} xs={[400, 900, 1400]} y0={80} drop={640} o={0.9} />
        {/* «لتتكرر في كل ركعة»: دائرة ضوء تلف على الأقواس لفة بعد لفة */}
        <Rise p={a.cue("ring", 0.8)}><ellipse cx={960} cy={360} rx={760} ry={120} fill="none" stroke="#FFF3CF" strokeWidth={10} strokeDasharray="60 30" strokeDashoffset={-spin * 140} /></Rise>
        <Rise p={a.cue("why")}><Txt x={960} y={110} size={44}>{l.why!}</Txt></Rise>
        <Rise p={a.cue("loop")}><Txt x={960} y={180} size={44}>{l.loop!}</Txt></Rise>
        <Rise p={a.cue("idea")}><MarkedP x={960} y={430} size={130} text={l.idea!} mark={c.idea} p={a.cue("word", 0.7)} halo /></Rise>
      </g>
    ),
    overlay: a.hadith && h ? <HadithCardFull x={960} y={440} w={1500} head={h.head} text={h.text} refText={h.ref} id={id} /> : null,
  };
};

const DRAW: Record<string, Draw> = { "s1-a": s1a, "s2-a": s2a, "s3-c": s3c, "s4-c": s4c, "s5-a": s5a, "s6-a": s6a };

export type RealScenesShotProps = SceneBase & { shot?: string; /** محتوى حلقة مراجَع (RS_CONTENT، مثل «001-1»)؛ بدونه محتوى اللقطة الأصلي */ content?: string };

export const RealScenesShot: React.FC<RealScenesShotProps> = (props) => {
  useBrandFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const shot: RsShot = rsShot(props.shot);
  const content = React.useMemo(() => rsContent(shot.id, props.content), [shot.id, props.content]);
  const narration = props.narration ?? "";
  const t = frame / fps, dur = durationInFrames / fps;
  const words = React.useMemo(() => sceneWords(narration, props.narrationTimings, fps, durationInFrames), [narration, props.narrationTimings, fps, durationInFrames]);
  const still = React.useMemo(() => rsStillWindows(shot.id, narration, words, dur, props.content), [shot.id, narration, words, dur, props.content]);
  const starts = React.useMemo(() => rsCueStarts(content.cues, words, still), [content, words, still]);
  const range = React.useMemo(() => rsHadithRange(shot.id, words.map((w) => w.w), props.content), [shot.id, words, props.content]);
  const te = effectiveTime(t, still);
  const end = Math.max(1, effectiveTime(dur, still));
  // عنصر لم تُوجد كلمته لا يظهر (الفراغ أفضل من عنصر خاطئ)
  const anim: RsAnim = {
    t, te, end, hadith: range !== null && t >= words[range[0]]!.s - 0.05,
    start: (k) => starts[k] ?? null,
    cue: (k, d = 0.55) => { const s = starts[k]; return s === null || s === undefined ? 0 : ease((te - s) / d); },
  };
  const id = `rsx${shot.id.replace("-", "")}`;
  const { cam, body, overlay } = DRAW[shot.id]!(anim, id, content);
  const portrait = props.orientation === "portrait";
  const line = props.captions === false || !words.length ? null : captionLine(narration, words, t);
  const fontVars = { "--bal-heading": "'Lalezar'", "--bal-body": "'Tajawal'", "--bal-wordmark": "'Lalezar'" } as React.CSSProperties;
  return (
    <SceneShell {...props} captions={false} eyebrow={undefined} motif={false} watermark={false} background={C.paper} durationInFrames={durationInFrames} exitFrames={0} frameless>
      <AbsoluteFill style={{ background: C.paper, direction: "rtl", ...fontVars }}>
        <svg width={width} height={height} viewBox={portrait ? "420 0 1080 1920" : `0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0 }}>
          <WarmDefs id={id} />
          <g transform={`translate(960 540) scale(${cam.z.toFixed(4)}) translate(${(-cam.cx).toFixed(2)} ${(-cam.cy).toFixed(2)})`}>{body}</g>
          <rect width={W} height={H} fill={`url(#${id}-vig)`} />
          {overlay ? <g>{overlay}</g> : null}
        </svg>
        {line ? (
          <div style={{ position: "absolute", bottom: portrait ? 460 : 34, left: 80, right: 80, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <div data-caption="1" style={{ opacity: line.fade, background: "rgba(17,17,17,0.9)", color: C.paper, borderRadius: 14, padding: "8px 34px", fontFamily: F.body, fontWeight: 700, fontSize: 42, lineHeight: "60px", direction: "rtl", textAlign: "center", maxWidth: 1640 }}>{line.text}</div>
          </div>
        ) : null}
      </AbsoluteFill>
    </SceneShell>
  );
};

/** نموذج المعاينة (محتوى «زبدة الكتب» 002 نفسه، لا يُنشر) */
export const realScenesShotSample: Omit<RealScenesShotProps, "themeId" | "orientation"> = {
  shot: RS_SHOTS[0]!.id,
  narration: REAL_SCENES[0]!.narration,
};
export const realScenesShotSampleEn = realScenesShotSample;
export const realScenesShotSeconds = 10;
