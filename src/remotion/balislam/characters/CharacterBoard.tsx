/**
 * لوحات ستوري بورد شخصيات «بالإسلام» (D248/D250/D252، قاعدة D228) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 * ثلاثة أساليب (boards.ts): أ «ناعم هندسي»، ب «ورق مقصوص»، ج «خط نظيف»؛ والهيكل واحد في الثلاثة: شخصية بعظام
 * (ورك، جذع، رقبة، رأس، كتف، مرفق، يد، ركبة، قدم) تُحسب مفاصلها من زوايا الوضعية، كما سيعمل هيكل Rive لاحقًا.
 *
 * ضوابط D248 في الرسم نفسه (لا في الإعلان وحده):
 * - الرأس شكل بيضاوي واحد **بلا عينين ولا فم ولا أنف من الأصل**؛ لا شيء مرسوم فيه ثم يُغطّى، ولا ضوء ولا توهّج عليه.
 *   الاتجاه يُفهم من الشعر (أعلى الرأس وخلفه) ومن الجسد، والإحساس من الوضعية والكتفين واليدين وميل الرأس.
 * - الرجل: قميص طويل ساتر وبنطال؛ المرأة: ثوب واسع إلى الكعبين وخمار ساتر إلى الصدر، بلا تفصيل لشكل الجسد؛
 *   الطفل: قميص وبنطال عاديان. لا لقطة تُبرز الجسد.
 * - ألوان الشخصيات من اللوحة النهارية وحدها (كريمي، ذهبي، أخضر هادئ، فيروزي) ودرجاتها؛ ولون السلسلة (ورد) للبطاقات.
 * - لا شخصية في مشهد الآية (المشهد ٣)، ولا حركة فيه.
 * لا يُسجَّل في sceneCatalog ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { fontFamilies } from "../../../../brand/fonts";
import { CHARACTER_PALETTE } from "../../../plan/characterPolicy";
import { useBrandFonts } from "../../useBrandFonts";
import { CHAR_BOARDS, SAFF_2, SAFF_3, SERIES_FAMILY, charScene, type CharVariant } from "./boards";

const W = 1920, H = 1080;
const GROUND = 800;

// ───────────────────────── الألوان ─────────────────────────
const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const dark = (c: string, t: number) => mix(c, "#2A1E14", t);
const light = (c: string, t: number) => mix(c, "#FFFFFF", t);

const K = {
  cream: CHARACTER_PALETTE.cream,
  gold: CHARACTER_PALETTE.gold,
  green: CHARACTER_PALETTE["calm-green"],
  turq: CHARACTER_PALETTE.turquoise,
  rose: SERIES_FAMILY,
  ink: "#5A4636",
  text: "#3B2F25",
  skin: "#D9A880",
  hair: "#4E3B2E",
} as const;
const WALL = light(K.cream, 0.25);
const FLOOR = mix(K.cream, K.gold, 0.28);

const BODY = fontFamilies.body, HEAD = fontFamilies.heading, QURAN = fontFamilies.quran;

// ───────────────────────── قياس النص ─────────────────────────
let ctx: CanvasRenderingContext2D | null = null;
const measure = (text: string, size: number, family: string, weight = 500) => {
  if (typeof document === "undefined") return text.length * size * 0.5;
  ctx = ctx ?? document.createElement("canvas").getContext("2d");
  if (!ctx) return text.length * size * 0.5;
  ctx.font = `${weight} ${size}px ${family}`;
  return ctx.measureText(text).width;
};
const fit = (text: string, size: number, family: string, max: number, weight = 500) => {
  const w = measure(text, size, family, weight);
  return w > max ? Math.floor((size * max) / w) : size;
};

// ───────────────────────── الأسلوب ─────────────────────────
type St = CharVariant;
type Ctx = { st: St; uid: string };

/** مستطيل بيئة بلغة الأسلوب: أ مستدير بلا خط وظل طويل مسطح، ب ورقة مقصوصة بظل، ج خط دافئ وتظليل */
const Box: React.FC<Ctx & { x: number; y: number; w: number; h: number; fill: string; r?: number; shadow?: boolean }> = ({ st, uid, x, y, w, h, fill, r, shadow = true }) => {
  if (st === "a") return (
    <g>
      {shadow ? <rect x={x + 16} y={y + 12} width={w} height={h} rx={r ?? 18} fill={dark(K.gold, 0.35)} opacity={0.13} /> : null}
      <rect x={x} y={y} width={w} height={h} rx={r ?? 18} fill={fill} />
    </g>
  );
  if (st === "b") return <rect x={x} y={y} width={w} height={h} rx={3} fill={fill} filter={`url(#${uid}-penv)`} />;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={r === undefined ? 8 : Math.min(r, 10)} fill={fill} />
      <rect x={x} y={y + h * 0.58} width={w} height={h * 0.42} rx={r === undefined ? 8 : Math.min(r, 10)} fill={dark(fill, 0.5)} opacity={0.1} />
      <rect x={x} y={y} width={w} height={h} rx={r === undefined ? 8 : Math.min(r, 10)} fill="none" stroke={K.ink} strokeWidth={3} />
    </g>
  );
};

const Defs: React.FC<Ctx> = ({ st, uid }) => (
  <defs>
    {st === "b" ? (
      <>
        {/* حواف الورق المقصوص (إزاحة خفيفة) وظل بين الطبقات */}
        <filter id={`${uid}-penv`} x="-5%" y="-5%" width="115%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feDropShadow in="d" dx="5" dy="7" stdDeviation="5" floodColor="#5A3E1C" floodOpacity="0.28" />
        </filter>
        <filter id={`${uid}-pfig`} x="-20%" y="-20%" width="150%" height="150%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="0.45" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feDropShadow in="d" dx="0.7" dy="1" stdDeviation="0.7" floodColor="#4A3418" floodOpacity="0.32" />
        </filter>
        <filter id={`${uid}-pcard`} x="-10%" y="-10%" width="125%" height="135%">
          <feDropShadow dx="6" dy="9" stdDeviation="7" floodColor="#5A3E1C" floodOpacity="0.25" />
        </filter>
        <filter id={`${uid}-tex`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="11" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.09 0" />
        </filter>
        <filter id={`${uid}-far`}><feGaussianBlur stdDeviation="2.4" /></filter>
      </>
    ) : null}
  </defs>
);

// ───────────────────────── الشخصية بعظامها ─────────────────────────
type Kind = "man" | "woman" | "child";
type Legs = "stand" | "step" | "kneel" | "sit";
/** زوايا بالدرجات في إطار الشخصية (الأمام = +x): الجذع والرأس يميلان للأمام موجبًا؛ الذراع [الكتف من الأسفل نحو الأمام، ثني المرفق] */
type Pose = { lean: number; head: number; near: [number, number]; far: [number, number]; legs: Legs };
type Dims = { hip: number; torso: number; neck: number; r: number; upper: number; fore: number; legW: number; armW: number; sh: number; k: number };
const DIMS: Record<Kind, Dims> = {
  man: { hip: 50, torso: 32, neck: 9.5, r: 7.4, upper: 17, fore: 15, legW: 8.4, armW: 6.2, sh: 8.6, k: 1 },
  woman: { hip: 48, torso: 30, neck: 9.2, r: 7.1, upper: 16, fore: 14.5, legW: 8, armW: 6, sh: 8, k: 0.96 },
  child: { hip: 30, torso: 20, neck: 7.6, r: 6.6, upper: 10.5, fore: 9.5, legW: 6, armW: 4.8, sh: 6, k: 0.6 },
};
type Pt = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const add = (p: Pt, len: number, ang: number): Pt => [p[0] + len * Math.sin(rad(ang)), p[1] + len * Math.cos(rad(ang))];
const up = (p: Pt, len: number, ang: number): Pt => [p[0] + len * Math.sin(rad(ang)), p[1] - len * Math.cos(rad(ang))];
const pts = (...p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(" ");

type Outfit = { top: string; bottom: string; shoes: string; scarf?: string };
const OUTFITS: Record<Kind, Outfit> = {
  man: { top: K.green, bottom: dark(K.green, 0.42), shoes: dark(K.gold, 0.55) },
  woman: { top: K.turq, bottom: K.turq, shoes: dark(K.gold, 0.55), scarf: K.gold },
  child: { top: K.gold, bottom: dark(K.turq, 0.25), shoes: dark(K.gold, 0.55) },
};

/** مفاصل الساقين من الورك؛ الورك نفسه يتغير بالوضعية */
const legJoints = (d: Dims, legs: Legs) => {
  const k = d.k;
  if (legs === "kneel") {
    const hip: Pt = [0, -33 * k];
    return { hip, near: [hip, [18 * k, -24 * k], [19 * k, 0]] as Pt[], far: [hip, [-3 * k, -1.8 * k], [-22 * k, -1.2 * k]] as Pt[] };
  }
  if (legs === "sit") {
    const hip: Pt = [0, -27 * k];
    return { hip, near: [hip, [20 * k, -28 * k], [21 * k, 0]] as Pt[], far: [[-1.5, hip[1]], [18 * k, -27 * k], [18.5 * k, 0]] as Pt[] };
  }
  const hip: Pt = [0, -d.hip];
  if (legs === "step") return { hip, near: [[1.5, hip[1]], [5 * k, hip[1] / 2], [8.5 * k, 0]] as Pt[], far: [[-1.5, hip[1]], [-2.5 * k, hip[1] / 2], [-6.5 * k, 0]] as Pt[] };
  return { hip, near: [[1.8, hip[1]], [2.2, hip[1] / 2], [2.6, 0]] as Pt[], far: [[-1.8, hip[1]], [-1.8, hip[1] / 2], [-2.2, 0]] as Pt[] };
};

const Figure: React.FC<Ctx & { kind: Kind; pose: Pose; x: number; s: number; facing: 1 | -1; id: string; ground?: number }> = ({ st, uid, kind, pose, x, s, facing, id, ground = GROUND }) => {
  const d = DIMS[kind];
  const o = OUTFITS[kind];
  const L = legJoints(d, pose.legs);
  const hip = L.hip;
  const neck = up(hip, d.torso, pose.lean);
  const shoulder = add(neck, 2.6, pose.lean);
  const headC = up(neck, d.neck, pose.lean + pose.head);
  const arm = (a: [number, number]) => {
    const A = a[0] + pose.lean;
    const e = add(shoulder, d.upper, A);
    return [shoulder, e, add(e, d.fore, A + a[1])] as Pt[];
  };
  const nearArm = arm(pose.near), farArm = arm(pose.far);
  const fid = `${uid}-${id}`;
  const farShade = 0.14;
  const ink = st === "c";
  const pf = st === "b" ? `url(#${uid}-pfig)` : undefined;

  const limb = (p: Pt[], w: number, color: string, key: string) => (
    <g key={key} filter={pf}>
      {ink ? <path d={pts(...p)} stroke={K.ink} strokeWidth={w + 1.1} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      <path d={pts(...p)} stroke={color} strokeWidth={w} fill="none" strokeLinecap={st === "b" ? "butt" : "round"} strokeLinejoin="round" />
    </g>
  );
  const blob = (el: React.ReactElement, key: string) => <g key={key} filter={pf}>{el}</g>;
  const strokeProps = ink ? { stroke: K.ink, strokeWidth: 0.55 } : {};
  const hand = (p: Pt[], far: boolean, key: string) => blob(<circle cx={p[2]![0]} cy={p[2]![1]} r={kind === "child" ? 2.4 : 3} fill={far ? dark(K.skin, farShade) : K.skin} {...strokeProps} />, key);
  const foot = (p: Pt[], far: boolean, key: string) => {
    const f = p[2]!;
    const flat = pose.legs === "kneel" && far;
    return blob(<ellipse cx={f[0] + (flat ? -1.5 : 2.6 * d.k)} cy={f[1] - 1.5 * d.k} rx={flat ? 2.6 * d.k : 4.4 * d.k} ry={1.9 * d.k} fill={far ? dark(o.shoes, 0.15) : o.shoes} {...strokeProps} />, key);
  };

  // ── الجذع واللباس (في إطار الجذع: الورك عند الأصل) ──
  const T = d.torso;
  const hem = kind === "man" ? 8 : kind === "child" ? 4 : -hip[1] - 2.5;
  let garment: React.ReactNode;
  if (kind === "woman" && pose.legs !== "sit") {
    garment = <path d={`M${-d.sh} ${-T + 2} Q0 ${-T - 1.5} ${d.sh} ${-T + 2} C${d.sh + 3} -8 ${d.sh + 6} ${hem * 0.5} ${d.sh + 8} ${hem} Q0 ${hem + 2} ${-d.sh - 8} ${hem} C${-d.sh - 6} ${hem * 0.5} ${-d.sh - 3} -8 ${-d.sh} ${-T + 2} Z`} fill={o.top} {...strokeProps} />;
  } else {
    const hw = kind === "woman" ? d.sh + 3 : d.sh + 1.4;
    const hy = kind === "woman" ? 5 : hem;
    garment = <path d={`M${-d.sh} ${-T + 2} Q0 ${-T - 1.5} ${d.sh} ${-T + 2} L${hw} ${hy} Q0 ${hy + 2} ${-hw} ${hy} Z`} fill={o.top} {...strokeProps} />;
  }
  const shading = ink ? <path d={`M${-d.sh} ${-T + 3} L${-d.sh - 1} ${Math.min(hem, 8)} L${-d.sh * 0.15} ${Math.min(hem, 8)} L${-d.sh * 0.2} ${-T + 3} Z`} fill="#2A1E14" opacity={0.12} /> : null;

  // ── الرأس: شكل واحد بلا ملامح؛ الشعر أعلاه وخلفه يدل على الاتجاه ──
  const r = d.r;
  const headRot = pose.lean + pose.head;
  const clip = `${fid}-clip`;
  const plainHead = (
    <g transform={`translate(${headC[0]} ${headC[1]}) rotate(${headRot})`}>
      <clipPath id={clip}><ellipse cx={0} cy={0} rx={r * 0.9} ry={r} /></clipPath>
      <ellipse cx={0} cy={0} rx={r * 0.9} ry={r} fill={K.skin} />
      <g clipPath={`url(#${clip})`}>
        <path d={`M${-r * 1.2} ${r * (kind === "child" ? 0.25 : 0.4)} L${-r * 1.2} ${-r * 1.3} L${r * 1.2} ${-r * 1.3} L${r * 1.2} ${-r * 0.42} C${r * 0.6} ${-r * 0.66} ${-r * 0.05} ${-r * 0.6} ${-r * 0.38} ${r * 0.05} C${-r * 0.5} ${r * 0.3} ${-r * 0.7} ${r * 0.4} ${-r * 1.2} ${r * 0.4} Z`} fill={K.hair} />
        {ink ? <ellipse cx={-r * 0.35} cy={r * 0.2} rx={r * 0.6} ry={r} fill="#2A1E14" opacity={0.1} /> : null}
      </g>
      {ink ? <ellipse cx={0} cy={0} rx={r * 0.9} ry={r} fill="none" stroke={K.ink} strokeWidth={0.55} /> : null}
    </g>
  );
  // المرأة: خمار ساتر من أعلى الرأس إلى الصدر، والوجه بيضاوي بلا ملامح
  const hc: Pt = [0, -T - d.neck];
  const scarf = o.scarf ?? K.gold;
  const womanHead = (
    <g>
      <path d={`M${-r - 2.4} ${hc[1] + 0.5} A${r + 2.4} ${r + 2.6} 0 0 1 ${r + 2.4} ${hc[1] + 0.5} C${r + 3.4} ${hc[1] + 6} ${r + 5} ${-T + 6} ${d.sh + 2.5} ${-T + 12} Q0 ${-T + 15.5} ${-d.sh - 2.5} ${-T + 12} C${-r - 5} ${-T + 6} ${-r - 3.4} ${hc[1] + 6} ${-r - 2.4} ${hc[1] + 0.5} Z`} fill={scarf} {...strokeProps} />
      {ink ? <path d={`M${-r - 2} ${hc[1] + 2} C${-r - 3} ${hc[1] + 8} ${-r - 4} ${-T + 6} ${-d.sh - 2} ${-T + 11} L${-d.sh * 0.3} ${-T + 13} C${-r * 0.6} ${-T + 4} ${-r * 0.8} ${hc[1] + 6} ${-r * 0.7} ${hc[1] + 1} Z`} fill="#2A1E14" opacity={0.1} /> : null}
      <g transform={`rotate(${pose.head} 0 ${-T})`}>
        <ellipse cx={1.9} cy={hc[1] + 1} rx={r * 0.66} ry={r * 0.84} fill={K.skin} {...strokeProps} />
      </g>
    </g>
  );

  const nearLegColor = kind === "woman" ? o.top : o.bottom;
  const shadowW = kind === "child" ? 14 : 22;
  return (
    <g transform={`translate(${x} ${ground}) scale(${s * facing} ${s})`}>
      {/* ظل على الأرض */}
      {st === "a" ? <ellipse cx={8} cy={0.6} rx={shadowW + 8} ry={2.6} fill={dark(K.gold, 0.4)} opacity={0.18} /> : null}
      {st === "c" ? <ellipse cx={2} cy={0.5} rx={shadowW * 0.75} ry={1.8} fill="#2A1E14" opacity={0.12} /> : null}
      {/* الخلف: الذراع والساق البعيدتان */}
      {limb(farArm, d.armW, dark(o.top, farShade), "fa")}
      {hand(farArm, true, "fh")}
      {kind === "woman" && pose.legs !== "sit" ? null : limb(L.far, d.legW, dark(nearLegColor, farShade), "fl")}
      {kind === "woman" && pose.legs !== "sit" ? null : foot(L.far, true, "ff")}
      {/* الساق القريبة */}
      {kind === "woman" && pose.legs === "sit" ? (
        <g filter={pf}>
          {ink ? <path d={pts(L.near[0]!, L.near[1]!)} stroke={K.ink} strokeWidth={16.2} strokeLinecap="round" fill="none" /> : null}
          <path d={pts(L.near[0]!, L.near[1]!)} stroke={o.top} strokeWidth={15} strokeLinecap="round" fill="none" />
          <path d={`M${L.near[1]![0] - 7} ${L.near[1]![1] - 1} L${L.near[1]![0] + 7} ${L.near[1]![1] - 1} L${L.near[2]![0] + 8.5} ${-2.2} L${L.near[2]![0] - 9} ${-2.2} Z`} fill={o.top} {...strokeProps} />
        </g>
      ) : kind === "woman" ? null : limb(L.near, d.legW, o.bottom, "nl")}
      {kind === "woman" && pose.legs !== "sit" ? <>{foot(L.far, true, "ff2")}{foot(L.near, false, "nf2")}</> : foot(L.near, false, "nf")}
      {/* الرقبة والجذع */}
      {kind === "woman" ? null : limb([shoulder, up(neck, d.neck * 0.55, pose.lean + pose.head)], kind === "child" ? 3 : 3.6, K.skin, "neck")}
      <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${pose.lean})`}>
        <g filter={pf}>{garment}</g>
        {shading}
      </g>
      {kind === "woman" ? null : blob(plainHead, "head")}
      {/* الأمام: الذراع القريبة؛ وخمار المرأة فوق كتفيها */}
      {limb(nearArm, d.armW, o.top, "na")}
      {hand(nearArm, false, "nh")}
      {kind === "woman" ? <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${pose.lean})`}><g filter={pf}>{womanHead}</g></g> : null}
    </g>
  );
};

// ───────────────────────── عناصر المكان ─────────────────────────
const Window: React.FC<Ctx & { x: number; y: number; w: number; h: number }> = ({ st, uid, x, y, w, h }) => (
  <g>
    {/* بقعة ضوء النهار على الأرض */}
    <path d={`M${x + 20} ${GROUND} L${x + w - 20} ${GROUND} L${x + w + 160} ${H} L${x + 140} ${H} Z`} fill="#FFF7E2" opacity={st === "b" ? 0.5 : 0.45} />
    {st === "c" ? <path d={`M${x} ${y + h} L${x + w} ${y + h} L${x + w + 120} ${GROUND} L${x + 80} ${GROUND} Z`} fill="#FFF5DA" opacity={0.25} /> : null}
    <Box st={st} uid={uid} x={x - 18} y={y - 18} w={w + 36} h={h + 36} fill={light(K.cream, 0.6)} />
    <rect x={x} y={y} width={w} height={h} rx={st === "a" ? 10 : 2} fill={light(K.turq, 0.55)} />
    <circle cx={x + w * 0.72} cy={y + h * 0.3} r={h * 0.12} fill={light(K.gold, 0.45)} opacity={0.9} />
    <path d={`M${x} ${y + h * 0.78} Q${x + w * 0.3} ${y + h * 0.62} ${x + w * 0.55} ${y + h * 0.74} T${x + w} ${y + h * 0.7} L${x + w} ${y + h} L${x} ${y + h} Z`} fill={light(K.green, 0.35)} />
    <rect x={x + w / 2 - 7} y={y} width={14} height={h} fill={light(K.cream, 0.6)} />
    <rect x={x} y={y + h * 0.45} width={w} height={12} fill={light(K.cream, 0.6)} />
    {st === "c" ? <rect x={x} y={y} width={w} height={h} fill="none" stroke={K.ink} strokeWidth={3} /> : null}
  </g>
);

const Cup: React.FC<Ctx & { x: number; y: number; color: string; scale?: number }> = ({ st, x, y, color, scale = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-22 -50 L22 -50 L17 0 L-17 0 Z" fill={color} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} />
    <path d="M21 -40 C40 -40 40 -14 19 -14" fill="none" stroke={st === "c" ? K.ink : color} strokeWidth={st === "c" ? 8 : 7} strokeLinecap="round" />
    {st === "c" ? <path d="M21 -40 C40 -40 40 -14 19 -14" fill="none" stroke={color} strokeWidth={4} strokeLinecap="round" /> : null}
  </g>
);

/** قطع الكوب المكسور على الأرض (لا يد تلمسها) */
const Shards: React.FC<Ctx & { x: number; y: number; scale?: number }> = ({ st, uid, x, y, scale = 1 }) => {
  const c = K.turq;
  const sp = st === "c" ? { stroke: K.ink, strokeWidth: 2.5 } : {};
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} filter={st === "b" ? `url(#${uid}-penv)` : undefined}>
      {st === "a" ? <ellipse cx={10} cy={8} rx={110} ry={12} fill={dark(K.gold, 0.35)} opacity={0.12} /> : null}
      <path d="M-60 0 L-30 -14 L-22 2 Z" fill={c} {...sp} />
      <path d="M-10 4 L14 -22 L30 -6 L22 6 Z" fill={dark(c, 0.15)} {...sp} />
      <path d="M44 2 L58 -10 L74 4 Z" fill={c} {...sp} />
      <path d="M-84 6 L-74 -2 L-66 8 Z" fill={dark(c, 0.1)} {...sp} />
      <path d="M86 -6 C104 -8 104 10 88 10" fill="none" stroke={st === "c" ? K.ink : c} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
};

const Shelf: React.FC<Ctx & { x: number; y: number; w: number; far?: boolean }> = ({ st, uid, x, y, w, far }) => (
  <g filter={far && st === "b" ? `url(#${uid}-far)` : undefined}>
    <Box st={st} uid={uid} x={x} y={y} w={w} h={18} fill={dark(K.gold, 0.15)} r={6} />
    <rect x={x + 24} y={y + 18} width={12} height={34} fill={dark(K.gold, 0.3)} rx={3} />
    <rect x={x + w - 36} y={y + 18} width={12} height={34} fill={dark(K.gold, 0.3)} rx={3} />
  </g>
);

const Jar: React.FC<Ctx & { x: number; y: number; color: string }> = ({ st, x, y, color }) => (
  <g>
    <rect x={x - 26} y={y - 70} width={52} height={70} rx={st === "a" ? 14 : 8} fill={color} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} />
    <rect x={x - 22} y={y - 82} width={44} height={14} rx={5} fill={dark(K.gold, 0.25)} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} />
  </g>
);

const Plant: React.FC<Ctx & { x: number; y: number; scale?: number }> = ({ st, uid, x, y, scale = 1 }) => {
  const sp = st === "c" ? { stroke: K.ink, strokeWidth: 3 } : {};
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} filter={st === "b" ? `url(#${uid}-penv)` : undefined}>
      <path d="M0 -60 C-40 -110 -70 -120 -80 -170 C-30 -160 -10 -110 0 -60 Z" fill={K.green} {...sp} />
      <path d="M0 -60 C30 -120 60 -130 70 -185 C20 -170 4 -120 0 -60 Z" fill={dark(K.green, 0.15)} {...sp} />
      <path d="M0 -60 C-6 -120 6 -160 0 -210 C18 -160 12 -110 0 -60 Z" fill={light(K.green, 0.15)} {...sp} />
      <path d="M-42 -62 L42 -62 L32 0 L-32 0 Z" fill={K.turq} {...sp} />
    </g>
  );
};

/** المطبخ: الجدار والأرض والشباك والباب والدولاب ورف علوي */
const Kitchen: React.FC<Ctx & { door?: boolean; highShelf?: boolean; blur?: boolean; windowX?: number }> = ({ st, uid, door = true, highShelf = true, blur, windowX = 1150 }) => (
  <g filter={blur && st === "b" ? `url(#${uid}-far)` : undefined}>
    <rect x={0} y={0} width={W} height={GROUND} fill={WALL} />
    <rect x={0} y={GROUND} width={W} height={H - GROUND} fill={FLOOR} />
    {st === "c" ? Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 240} y1={GROUND} x2={i * 240 - 120} y2={H} stroke={dark(FLOOR, 0.25)} strokeWidth={2} opacity={0.5} />) : null}
    {st === "c" ? <line x1={0} y1={GROUND} x2={W} y2={GROUND} stroke={K.ink} strokeWidth={3} /> : null}
    {/* شريط بلاط بلون السلسلة الهادئ */}
    <rect x={1480} y={420} width={440} height={140} fill={light(K.turq, 0.7)} />
    <Window st={st} uid={uid} x={windowX} y={170} w={290} h={300} />
    {door ? (
      <g>
        <Box st={st} uid={uid} x={150} y={210} w={300} h={GROUND - 210} fill={light(K.cream, 0.55)} shadow={false} r={st === "a" ? 26 : undefined} />
        <rect x={182} y={240} width={236} height={GROUND - 240} rx={st === "a" ? 18 : 2} fill={mix(K.cream, K.gold, 0.45)} />
        <rect x={182} y={240} width={236} height={GROUND - 240} rx={st === "a" ? 18 : 2} fill={dark(K.cream, 0.15)} opacity={0.35} />
        <rect x={150} y={GROUND - 8} width={300} height={14} rx={4} fill={dark(K.gold, 0.2)} />
      </g>
    ) : null}
    {highShelf ? (
      <g>
        {/* الرف العالي الذي حاول الطفل أن يضع عليه الكوب: مكانه فارغ بين البرطمانين */}
        <Shelf st={st} uid={uid} x={560} y={330} w={320} />
        <Jar st={st} uid={uid} x={615} y={330} color={light(K.gold, 0.35)} />
        <Jar st={st} uid={uid} x={820} y={330} color={light(K.green, 0.2)} />
      </g>
    ) : null}
    {/* الدولاب والرخامة */}
    <Box st={st} uid={uid} x={1500} y={560} w={440} h={GROUND - 560} fill={K.turq} />
    <Box st={st} uid={uid} x={1480} y={540} w={460} h={30} fill={light(K.cream, 0.5)} shadow={false} r={8} />
    <rect x={1530} y={600} width={170} height={170} rx={st === "a" ? 14 : 3} fill={dark(K.turq, 0.12)} />
    <rect x={1730} y={600} width={170} height={170} rx={st === "a" ? 14 : 3} fill={dark(K.turq, 0.12)} />
    <Plant st={st} uid={uid} x={1820} y={540} scale={0.8} />
  </g>
);

const Living: React.FC<Ctx> = ({ st, uid }) => (
  <g>
    <rect x={0} y={0} width={W} height={GROUND} fill={WALL} />
    <rect x={0} y={GROUND} width={W} height={H - GROUND} fill={FLOOR} />
    {st === "c" ? <line x1={0} y1={GROUND} x2={W} y2={GROUND} stroke={K.ink} strokeWidth={3} /> : null}
    <Window st={st} uid={uid} x={1450} y={170} w={300} h={310} />
    <ellipse cx={980} cy={850} rx={560} ry={52} fill={light(K.turq, 0.45)} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} filter={st === "b" ? `url(#${uid}-penv)` : undefined} />
    <Plant st={st} uid={uid} x={1820} y={GROUND} scale={1.1} />
    {/* كرسي واطٍ */}
    <Box st={st} uid={uid} x={1100} y={470} w={250} h={260} fill={K.gold} r={30} />
    <Box st={st} uid={uid} x={1060} y={690} w={330} h={70} fill={light(K.gold, 0.2)} r={22} shadow={false} />
    <rect x={1085} y={760} width={20} height={40} fill={dark(K.gold, 0.4)} rx={4} />
    <rect x={1345} y={760} width={20} height={40} fill={dark(K.gold, 0.4)} rx={4} />
  </g>
);

// ───────────────────────── البطاقات والترجمة ─────────────────────────
const Card: React.FC<Ctx & { cx: number; cy: number; w: number; h: number; text: string; size?: number; dim?: boolean; rot?: number; pin?: boolean; dashed?: boolean }> = ({ st, uid, cx, cy, w, h, text, size = 52, dim, rot = 0, pin, dashed }) => {
  const fs = fit(text, size, HEAD, w - 70, 700);
  const x = cx - w / 2, y = cy - h / 2;
  return (
    <g transform={`rotate(${rot} ${cx} ${cy})`} opacity={dim ? 0.42 : 1}>
      {st === "a" ? <rect x={x + 12} y={y + 12} width={w} height={h} rx={26} fill={dark(K.gold, 0.4)} opacity={0.12} /> : null}
      <rect x={x} y={y} width={w} height={h} rx={st === "a" ? 26 : st === "b" ? 3 : 12} fill={light(K.cream, 0.7)}
        filter={st === "b" ? `url(#${uid}-pcard)` : undefined} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} strokeDasharray={dashed ? "14 10" : undefined} />
      <rect x={x + w - (st === "c" ? 16 : 14)} y={y + (st === "a" ? 18 : 10)} width={st === "c" ? 6 : 10} height={h - (st === "a" ? 36 : 20)} rx={4} fill={K.rose} />
      {pin ? <circle cx={cx} cy={y + 4} r={11} fill={K.rose} filter={st === "b" ? `url(#${uid}-pcard)` : undefined} /> : null}
      <text x={cx - 6} y={cy + fs * 0.34} direction="rtl" textAnchor="middle" style={{ fontFamily: HEAD, fontWeight: 700, fontSize: fs, fill: K.text }}>{text}</text>
    </g>
  );
};

const Caption: React.FC<{ text: string }> = ({ text }) => {
  const fs = fit(text, 40, BODY, 1640, 600);
  const w = Math.min(1760, measure(text, fs, BODY, 600) + 80);
  return (
    <g>
      <rect x={W / 2 - w / 2} y={928} width={w} height={fs + 36} rx={18} fill={light(K.cream, 0.6)} opacity={0.9} />
      <text x={W / 2} y={928 + 18 + fs * 0.82} direction="rtl" textAnchor="middle" style={{ fontFamily: BODY, fontWeight: 600, fontSize: fs, fill: K.text }}>{text}</text>
    </g>
  );
};

// ───────────────────────── المشاهد ─────────────────────────
const S = 5.2;

const Scene1: React.FC<Ctx> = (c) => (
  <g>
    <Kitchen {...c} />
    <Shards {...c} x={720} y={GROUND + 40} />
    <Figure {...c} id="child" kind="child" x={300} s={S} facing={1} pose={{ lean: 5, head: 30, near: [-30, -40], far: [-24, -44], legs: "stand" }} />
    <Figure {...c} id="father" kind="man" x={1060} s={S} facing={-1}
      pose={c.st === "c" ? { lean: 2, head: 8, near: [22, 16], far: [6, 10], legs: "stand" } : c.st === "b" ? { lean: 2, head: 14, near: [40, 36], far: [6, 10], legs: "stand" } : { lean: 3, head: 8, near: [44, 40], far: [6, 10], legs: "stand" }} />
  </g>
);

const Q1 = "ما الذي وقع؟";
const Q2 = "لماذا لم يقل ذلك من أول مرة؟";
const Scene2: React.FC<Ctx> = (c) => (
  <g>
    <Kitchen {...c} />
    <Shards {...c} x={760} y={GROUND + 44} scale={0.8} />
    {c.st === "b" ? (
      <g>
        <line x1={760} y1={0} x2={760} y2={112} stroke={dark(K.cream, 0.3)} strokeWidth={2} />
        <line x1={1560} y1={0} x2={1560} y2={50} stroke={dark(K.cream, 0.3)} strokeWidth={2} opacity={0.5} />
      </g>
    ) : null}
    {c.st === "c" ? (
      <g fill="none" strokeLinecap="round">
        <path d="M1120 300 C1090 230 1060 190 990 175" stroke={K.rose} strokeWidth={4} />
        <path d="M600 235 C540 300 500 380 475 430" stroke={K.rose} strokeWidth={4} />
        <path d="M1200 290 C1250 200 1290 130 1325 105" stroke={K.rose} strokeWidth={4} strokeDasharray="10 16" opacity={0.45} />
      </g>
    ) : null}
    <Card {...c} cx={c.st === "c" ? 730 : 760} cy={c.st === "b" ? 172 : 170} w={520} h={120} text={Q1} rot={c.st === "b" ? 1.5 : 0} />
    <Card {...c} cx={c.st === "c" ? 1605 : 1560} cy={c.st === "b" ? 98 : 95} w={560} h={96} size={40} text={Q2} dim rot={c.st === "b" ? -5 : 0} dashed={c.st === "c"} />
    <Figure {...c} id="child" kind="child" x={430} s={S} facing={1} pose={{ lean: 2, head: 14, near: [6, 6], far: [-6, 8], legs: "step" }} />
    <Figure {...c} id="father" kind="man" x={1180} s={S} facing={-1}
      pose={c.st === "b" ? { lean: 4, head: 10, near: [22, 118], far: [5, 8], legs: "stand" } : c.st === "c" ? { lean: 9, head: 12, near: [10, 10], far: [4, 8], legs: "stand" } : { lean: 5, head: 10, near: [58, 48], far: [5, 8], legs: "stand" }} />
  </g>
);

/** مشهد الآية: لا شخصية ولا حركة؛ نص الصف ٢–٣ من Tanzil حرفًا بخط Amiri Quran */
const Scene3: React.FC<Ctx> = ({ st, uid }) => {
  const cw = 1440, ch = 500, cx = W / 2, cy = 450;
  const x = cx - cw / 2, y = cy - ch / 2;
  const line1 = `﴿ ${SAFF_2}`;
  const line2 = `${SAFF_3} ﴾`;
  const fs = Math.min(fit(line1, 64, QURAN, cw - 200, 400), fit(line2, 64, QURAN, cw - 200, 400));
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill={WALL} />
      {st === "a" ? (
        <g opacity={0.5}>
          <circle cx={260} cy={180} r={220} fill={light(K.gold, 0.55)} />
          <circle cx={1700} cy={880} r={260} fill={light(K.green, 0.55)} />
        </g>
      ) : null}
      {st === "b" ? (
        <g>
          <rect x={x - 26} y={y + 22} width={cw} height={ch} rx={3} fill={K.rose} filter={`url(#${uid}-pcard)`} transform={`rotate(-1.2 ${cx} ${cy})`} />
          <rect x={x} y={y} width={cw} height={ch} rx={3} fill={light(K.cream, 0.7)} filter={`url(#${uid}-pcard)`} />
        </g>
      ) : st === "a" ? (
        <g>
          <rect x={x + 18} y={y + 18} width={cw} height={ch} rx={36} fill={dark(K.gold, 0.4)} opacity={0.12} />
          <rect x={x} y={y} width={cw} height={ch} rx={36} fill={light(K.cream, 0.7)} />
          <rect x={x + cw - 30} y={y + 40} width={12} height={ch - 80} rx={6} fill={K.rose} />
        </g>
      ) : (
        <g>
          <rect x={x} y={y} width={cw} height={ch} rx={14} fill={light(K.cream, 0.7)} stroke={K.ink} strokeWidth={3} />
          <rect x={x + 18} y={y + 18} width={cw - 36} height={ch - 36} rx={8} fill="none" stroke={K.rose} strokeWidth={3} />
        </g>
      )}
      <text x={cx} y={y + 120} direction="rtl" textAnchor="middle" style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 40, fill: K.rose }}>سورة الصف</text>
      <text x={cx} y={y + 250} direction="rtl" textAnchor="middle" style={{ fontFamily: QURAN, fontSize: fs, fill: K.text }}>{line1}</text>
      <text x={cx} y={y + 250 + fs * 1.65} direction="rtl" textAnchor="middle" style={{ fontFamily: QURAN, fontSize: fs, fill: K.text }}>{line2}</text>
      <text x={cx} y={y + ch - 40} direction="rtl" textAnchor="middle" style={{ fontFamily: BODY, fontWeight: 500, fontSize: 30, fill: dark(K.cream, 0.55) }}>الآيتان ٢–٣</text>
    </g>
  );
};

const Scene4: React.FC<Ctx> = (c) => {
  const close = c.st === "b";
  const s = close ? 6.0 : S;
  return (
    <g>
      <Kitchen {...c} blur={close} highShelf={false} />
      {close ? <rect x={0} y={0} width={W} height={H} fill={WALL} opacity={0.18} /> : null}
      <Shards {...c} x={c.st === "c" ? 1330 : 1420} y={GROUND + 36} scale={close ? 0.9 : 0.85} />
      <Figure {...c} id="father" kind="man" x={close ? 760 : 800} s={s} facing={1}
        pose={c.st === "c" ? { lean: 8, head: 4, near: [22, 12], far: [48, 8], legs: "kneel" } : { lean: 6, head: 2, near: [22, 12], far: [36, 30], legs: "kneel" }} />
      <Figure {...c} id="child" kind="child" x={close ? 1110 : 1090} s={s} facing={-1}
        pose={c.st === "b" ? { lean: -2, head: -6, near: [-14, -18], far: [-10, -14], legs: "stand" } : c.st === "c" ? { lean: -2, head: -4, near: [8, 6], far: [-4, 8], legs: "step" } : { lean: -3, head: -8, near: [6, 6], far: [-4, 8], legs: "stand" }} />
    </g>
  );
};

const Scene5: React.FC<Ctx> = (c) => (
  <g>
    <Kitchen {...c} door={false} highShelf={false} windowX={190} />
    {/* الرف العالي فارغ (حيث كان الكوب)، والرف الواطي في متناول الطفل */}
    <Shelf {...c} x={960} y={300} w={320} far />
    <Shelf {...c} x={980} y={575} w={280} />
    <Cup {...c} x={1150} y={575} color={K.gold} />
    {c.st === "c" ? (
      <g>
        <line x1={720} y1={GROUND} x2={720} y2={420} stroke={K.ink} strokeWidth={4} />
        {Array.from({ length: 16 }, (_, i) => <line key={i} x1={720} y1={GROUND - i * 24} x2={i % 4 === 0 ? 750 : 736} y2={GROUND - i * 24} stroke={K.ink} strokeWidth={3} />)}
        <path d="M705 465 L760 465" stroke={K.rose} strokeWidth={6} strokeLinecap="round" />
        <path d="M705 583 L960 583" stroke={K.rose} strokeWidth={4} strokeDasharray="10 12" />
      </g>
    ) : null}
    {c.st === "a" ? <path d="M985 562 C1020 520 1080 515 1110 530" fill="none" stroke={K.rose} strokeWidth={6} strokeDasharray="2 16" strokeLinecap="round" /> : null}
    <Figure {...c} id="child" kind="child" x={860} s={S} facing={1} pose={{ lean: 4, head: -6, near: [76, -4], far: [-4, 8], legs: "step" }} />
    <Figure {...c} id="father" kind="man" x={1340} s={S} facing={-1} pose={{ lean: 10, head: 14, near: [45, 25], far: [10, 30], legs: "kneel" }} />
  </g>
);

const STEP = "اسمع جوابه كاملًا قبل أن ترد";
const STEP_SUB = "إذا سكت قليلًا، اترك له وقتًا كي يكمل";
const Scene6: React.FC<Ctx> = (c) => {
  const { st, uid } = c;
  // البطاقة أعرض، وهامش أمان للقياس: خط العرض قد يكون أعرض من تقدير القياس فيخرج النص من البطاقة والإطار
  const x = 140, y = 120, w = 900, h = 230;
  const fs = fit(STEP, 54, HEAD, (w - 100) * 0.8, 700);
  return (
    <g>
      <Living {...c} />
      {st === "c" ? (
        <g fill="none" strokeLinecap="round">
          <path d="M880 470 C960 400 1030 400 1100 430" stroke={K.gold} strokeWidth={6} />
          <circle cx={990} cy={412} r={11} fill={light(K.cream, 0.6)} stroke={K.gold} strokeWidth={5} />
        </g>
      ) : null}
      {/* بطاقة الخطوة */}
      <g transform={st === "b" ? `rotate(-2 ${x + w / 2} ${y + h / 2})` : undefined}>
        {st === "a" ? <rect x={x + 14} y={y + 14} width={w} height={h} rx={30} fill={dark(K.gold, 0.4)} opacity={0.12} /> : null}
        <rect x={x} y={y} width={w} height={h} rx={st === "a" ? 30 : st === "b" ? 3 : 12} fill={light(K.cream, 0.75)} filter={st === "b" ? `url(#${uid}-pcard)` : undefined} stroke={st === "c" ? K.ink : "none"} strokeWidth={3} />
        <rect x={x + w - 16} y={y + 22} width={10} height={h - 44} rx={5} fill={K.rose} />
        {st === "b" ? <circle cx={x + w / 2} cy={y + 8} r={13} fill={K.rose} filter={`url(#${uid}-pcard)`} /> : null}
        <text x={x + w - 48} y={y + 62} direction="rtl" textAnchor="start" style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 32, fill: K.rose }}>الخطوة</text>
        <text x={x + w - 48} y={y + 132} direction="rtl" textAnchor="start" style={{ fontFamily: HEAD, fontWeight: 700, fontSize: fs, fill: K.text }}>{STEP}</text>
        <text x={x + w - 48} y={y + 190} direction="rtl" textAnchor="start" style={{ fontFamily: BODY, fontWeight: 500, fontSize: 32, fill: dark(K.cream, 0.6) }}>{STEP_SUB}</text>
      </g>
      <Figure {...c} id="child" kind="child" x={770} s={S} facing={1} pose={{ lean: 2, head: -4, near: st === "c" ? [40, 50] : [62, 58], far: [22, 40], legs: "stand" }} />
      <Figure {...c} id="mother" kind="woman" x={1180} s={S} facing={-1} pose={{ lean: st === "b" ? 10 : 8, head: st === "b" ? 10 : 5, near: [12, 40], far: [16, 38], legs: "sit" }} />
    </g>
  );
};

const SCENES: Record<number, React.FC<Ctx>> = { 1: Scene1, 2: Scene2, 3: Scene3, 4: Scene4, 5: Scene5, 6: Scene6 };

export type CharacterBoardProps = { scene: number; variant: CharVariant };

export const CharacterBoard: React.FC<CharacterBoardProps> = ({ scene, variant }) => {
  useBrandFonts();
  const def = charScene(scene);
  const Scene = SCENES[scene]!;
  const uid = `cb${scene}${variant}`;
  return (
    <AbsoluteFill style={{ background: WALL, direction: "rtl" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs st={variant} uid={uid} />
        <Scene st={variant} uid={uid} />
        {variant === "b" ? <rect x={0} y={0} width={W} height={H} filter={`url(#${uid}-tex)`} /> : null}
        <Caption text={def.caption} />
      </svg>
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const CHAR_STILLS = CHAR_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as CharacterBoardProps }));
