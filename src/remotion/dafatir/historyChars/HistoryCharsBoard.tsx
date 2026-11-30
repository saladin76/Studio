/**
 * لوحات ستوري بورد «التاريخ بالشخصيات» لحلقات التاريخ العام في «دفاتر الزمن» (D256، قاعدة D228) — صور ثابتة للمراجعة
 * وحدها، لا قالب إنتاج.
 *
 * مشاهد حقيقية لا صفحات دفتر: الأرض الحقيقية (سواحل Natural Earth بإسقاط مركاتور ومنظور مائل، كـ«الخريطة الحيّة») وطبقات
 * الضوء والعمق (كـ«المكان والنور»)، والشخصيات بلا ملامح بأسلوب «أ» (حبر على الصفحة) تمثّل فيها. الشخصية نفسها مرسومة
 * بالهيكل نفسه من characters/FeaturelessBoard.tsx (Figure بالنموذج "a")، فلا رسم ثانٍ لها هنا: الرأس بيضاوي سادة من الأصل.
 *
 * - السواحل: land-50m للعالم، وفي خليج سارونيك (سالاميس وإيجينا وأتيكا وأرغوليدا) قطعة من land-10m (saronic.json، مقصوصة
 *   على [22.3,37.2]–[24.3,38.4] من world-atlas، ملكية عامة) لأن 50m تُسقط إيجينا وتسدّ المضيق.
 * - التضاريس: قمم مرسومة على خطوط السلاسل الحقيقية بإحداثياتها (إيجاليو، بارنيثا، إيميتوس، جبل إيجينا، كوه رحمت…)،
 *   بوجه مضاء من جهة الغروب ووجه في الظل.
 * - لا مسار ولا سهم لأسطول، والطريق الملكي نقطتان وحدهما (royalRoadDrawing: لا خط ولا علامة تتحرك).
 * - لا اسم على شخصية، ولا قول لها؛ أسماء المدن والأماكن وحدها كما يقولها الراوي.
 * - الدفتر توقيع صغير في الزاوية (ركن ورق وشريط أحمر بلا نص)، لا مسرح.
 * لا يُسجَّل في sceneCatalog ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247).
 */
import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { geoContains, geoMercator, geoPath, geoTransform, type GeoProjection, type GeoStream } from "d3-geo";
import { feature } from "topojson-client";
import land50 from "world-atlas/land-50m.json";
import saronicJson from "./saronic.json";
import { useBrandFonts } from "../../useBrandFonts";
import { rivers as RIVERS } from "../../../geo/places";
import { C, Caption, Tag, rng } from "../horizon/kit";
import { DAFATIR_GLOBE } from "../geo/look";
import { ERA_POSES, EraFigure, eraHand, type EraPose, type EraProp } from "../characters/EraFigure";
import { GESTURE_SEC, Reveal, smoother, useHcAnim } from "./anim";
import type { CostumeId } from "../characters/costumes";
import { HC_BOARDS, HC_PLACES, HC_STYLE_NAME, HC_VARIANT_AR, hcScene, royalRoadDrawing, type HcPlace, type HcVariant } from "./boards";

const W = 1920, H = 1080;
const AMIRI = "'Amiri', serif";
type LL = [number, number];
type Pt = [number, number];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LAND50 = feature(land50 as any, (land50 as any).objects.land) as unknown as GeoJSON.FeatureCollection;
const SARONIC = saronicJson as unknown as GeoJSON.Feature;
const SARONIC_BOX: [number, number, number, number] = [22.3, 37.2, 24.3, 38.4];

const K = {
  sea: DAFATIR_GLOBE.sea,
  land: "#EAD7B4",
  lit: "#F6E7C8",
  shade: "#8E6E58",
  shadeDeep: "#5E4535",
  river: "#5B5287",
  hull: "#5A3A26",
  earth: "#3A2A26",
  earthLit: "#7A5642",
} as const;

// ───────────────────────── أدوات ─────────────────────────
const mixHex = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const poly = (pts: Pt[]) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")} Z`;
const line = (pts: Pt[]) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")}`;
const ridgeLine = (seed: number, y: number, amp: number, freq: number, x0 = -40, x1 = W + 40): Pt[] => {
  const r = rng(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const pts: Pt[] = [];
  for (let x = x0; x <= x1; x += 16) pts.push([x, y - amp * (0.55 * Math.sin(x * freq + ph[0]!) + 0.3 * Math.sin(x * freq * 2.3 + ph[1]!) + 0.15 * Math.sin(x * freq * 5.1 + ph[2]!))]);
  return pts;
};
const fillDown = (pts: Pt[], bottom = H + 10) => `${line(pts)} L${pts[pts.length - 1]![0]} ${bottom} L${pts[0]![0]} ${bottom} Z`;

// ───────────────────────── الضوء ─────────────────────────
type Light = "dusk" | "dawn" | "night";
const SKY: Record<Light, string[]> = {
  dusk: ["#171127", C.dusk, "#5A3550", "#B4604A", C.ember],
  night: ["#0D0A14", "#171127", "#231A38", "#3B2A4E", "#7A4E5E"],
  dawn: ["#1F1A3C", "#433764", "#8E6278", "#D79A86", C.sand],
};
/** تدرّج لوني يُدخل الشخصية في ضوء المشهد (الغسق يدفئ ويخفض، والفجر يورّد، والسراج يدفئ بقوة) */
const GRADE: Record<Light | "lamp", string> = {
  dusk: "0.84 0.08 0 0 0.03  0.02 0.72 0.04 0 0  0.02 0.05 0.78 0 0.04  0 0 0 1 0",
  dawn: "0.92 0.06 0 0 0.03  0.03 0.82 0.04 0 0.01  0.03 0.05 0.86 0 0.04  0 0 0 1 0",
  night: "0.6 0.06 0.02 0 0.01  0.02 0.55 0.06 0 0.01  0.04 0.08 0.72 0 0.04  0 0 0 1 0",
  lamp: "0.95 0.12 0 0 0.04  0.04 0.74 0.02 0 0.01  0 0.02 0.55 0 0  0 0 0 1 0",
};

/** المرشّحات المشتركة لكل لوحة */
const Defs: React.FC<{ uid: string; light: Light | "lamp" }> = ({ uid, light }) => (
  <defs>
    <filter id={`${uid}-grade`} x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix type="matrix" values={GRADE[light]} /></filter>
    <filter id={`${uid}-dof`} x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix type="matrix" values={GRADE[light]} result="g" /><feGaussianBlur in="g" stdDeviation="5" /></filter>
    <filter id={`${uid}-dof2`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11" /></filter>
    <filter id={`${uid}-soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" /></filter>
    <filter id={`${uid}-mist`} x="-0.3" y="-2" width="1.6" height="5"><feGaussianBlur stdDeviation="26" /></filter>
    <filter id={`${uid}-bloom`} x="-0.3" y="-0.5" width="1.6" height="2"><feGaussianBlur stdDeviation="10" /></filter>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#F7DFA0" />
      <stop offset="0.6" stopColor={C.gold} />
      <stop offset="1" stopColor="#A47B35" />
    </linearGradient>
    <radialGradient id={`${uid}-vig`} cx="0.5" cy="0.45" r="0.75">
      <stop offset="0.62" stopColor="#000" stopOpacity="0" />
      <stop offset="1" stopColor="#000" stopOpacity="0.5" />
    </radialGradient>
    <radialGradient id={`${uid}-fire`}>
      <stop offset="0" stopColor="#FFD9A0" stopOpacity="0.9" />
      <stop offset="0.3" stopColor={C.ember} stopOpacity="0.45" />
      <stop offset="1" stopColor={C.ember} stopOpacity="0" />
    </radialGradient>
  </defs>
);

// ───────────────────────── الأرض الحقيقية بمنظور مائل ─────────────────────────
type Cam = { tilt: number; dist: number; f: number; x0: number; y0: number; yaw?: number };
type P3 = (x: number, y: number, z?: number) => [number, number, number];
const camera = (c: Cam): P3 => {
  const t = (c.tilt * Math.PI) / 180, st = Math.sin(t), ct = Math.cos(t);
  const yw = ((c.yaw ?? 0) * Math.PI) / 180, cy = Math.cos(yw), sy = Math.sin(yw);
  return (x, y, z = 0) => {
    const X = x * cy - y * sy, Y = x * sy + y * cy;
    const yc = -ct * Y + st * z, zc = -st * Y - ct * z + c.dist;
    return [c.x0 + (c.f * X) / zc, c.y0 - (c.f * yc) / zc, zc];
  };
};
const perspectivePath = (merc: GeoProjection, p3: P3) => {
  const t = geoTransform({ point(x, y) { const q = p3(x, y, 0); this.stream.point(q[0], q[1]); } });
  return geoPath({ stream: (s: GeoStream) => merc.stream(t.stream(s)) });
};

type Ridge = { pts: LL[]; h: number };
/** سلاسل حقيقية بخطوط قممها التقريبية (خط الطول، خط العرض) */
const GREEK_RIDGES: Ridge[] = [
  { pts: [[23.62, 37.99], [23.65, 38.02], [23.68, 38.05]], h: 30 }, // إيجاليو
  { pts: [[23.58, 38.16], [23.68, 38.18], [23.8, 38.17]], h: 52 }, // بارنيثا
  { pts: [[23.79, 37.9], [23.81, 37.95], [23.83, 38.0]], h: 40 }, // إيميتوس
  { pts: [[23.83, 38.06], [23.9, 38.09]], h: 42 }, // بنتيلي
  { pts: [[23.43, 37.915], [23.47, 37.94], [23.51, 37.935]], h: 20 }, // تلال سالاميس
  { pts: [[23.475, 37.7], [23.49, 37.712]], h: 34 }, // جبل إيجينا
  { pts: [[23.05, 37.98], [23.18, 38.03], [23.28, 38.06]], h: 44 }, // جيرانيا
  { pts: [[22.95, 37.62], [23.1, 37.63], [23.25, 37.6]], h: 40 }, // جبال أرغوليدا الشرقية
  { pts: [[22.5, 37.7], [22.58, 37.76], [22.66, 37.8]], h: 50 }, // أرتيميسيو
  { pts: [[22.705, 37.628], [22.715, 37.638]], h: 16 }, // تل لاريسا فوق أرغوس
  { pts: [[22.4, 37.4], [22.5, 37.5], [22.55, 37.6]], h: 48 }, // بارنون الشمالي
];
const PERSIS_RIDGES: Ridge[] = [
  { pts: [[52.905, 29.9], [52.92, 29.935], [52.925, 29.97], [52.915, 30.0]], h: 62 }, // كوه رحمت (شرق المصطبة)
  { pts: [[52.94, 30.01], [52.98, 30.03], [53.02, 30.04]], h: 52 }, // كوه حسين
  { pts: [[52.62, 29.82], [52.66, 29.92], [52.69, 30.04]], h: 46 }, // تلال غرب السهل
  { pts: [[53.0, 29.8], [53.06, 29.9], [53.1, 30.0]], h: 58 },
];
const NEAR_EAST_RIDGES: Ridge[] = [
  { pts: [[30.5, 37.1], [32.5, 37.1], [34.5, 37.3], [36.5, 37.9], [38.5, 38.2], [40.5, 38.5], [42.5, 38.2]], h: 54 }, // طوروس
  { pts: [[45.4, 36.6], [46.5, 35.1], [47.5, 33.8], [48.8, 32.6], [50.5, 30.8], [52, 29.6], [54, 28.4]], h: 52 }, // زاغروس
  { pts: [[40, 40.1], [42, 40.2], [44.3, 39.8]], h: 64 }, // الهضبة الأرمنية
  { pts: [[35.6, 33.0], [36.0, 33.8], [36.4, 34.6]], h: 44 }, // لبنان
  { pts: [[27.5, 38.7], [28.2, 38.4], [29, 38.3]], h: 30 }, // تمولوس فوق سارديس
  { pts: [[48.5, 37.6], [51, 36.2], [54, 36.7]], h: 60 }, // البرز
];

/**
 * كتلة كل سلسلة بالضوء والظل، حادة الحواف (لا قمم مسننة ولا بقع مغبشة): خط القمم مرفوع بارتفاع يتغير بنعومة ويتلاشى عند
 * الطرفين، ووجهان إلى قاعدتين على جانبيه؛ الوجه الذي يلي يسار الشاشة (جهة الغروب) مضاء، والآخر في الظل، وخطوط مسيل خفيفة
 * على وجه الظل.
 */
type Massif = { depth: number; lit: string; shade: string; crest: string; gullies: string[] };
const buildMassifs = (ridges: Ridge[], merc: GeoProjection, p3: P3, scale: number): Massif[] => ridges.flatMap((ridge, ri) => {
  const raw = ridge.pts.map((ll) => merc(ll) as Pt);
  const dense: Pt[] = [];
  for (let i = 1; i < raw.length; i++) {
    const [a, b] = [raw[i - 1]!, raw[i]!];
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const pts = dense.filter((q) => p3(q[0], q[1])[2] > 160);
  if (pts.length < 3) return [];
  const N = pts.length;
  const crest: Pt[] = [], A: Pt[] = [], B: Pt[] = [];
  pts.forEach((q, i) => {
    const prev = pts[Math.max(0, i - 1)]!, next = pts[Math.min(N - 1, i + 1)]!;
    const dx = next[0] - prev[0], dy = next[1] - prev[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const env = Math.sin((Math.PI * (i + 0.5)) / N) ** 0.6;
    const h = ridge.h * scale * env * (0.78 + 0.22 * Math.sin(i * 0.9 + ri * 1.7) * Math.cos(i * 0.37));
    const w = ridge.h * scale * 2.4 * (0.4 + 0.6 * env);
    const c = p3(q[0], q[1], h), a = p3(q[0] + nx * w, q[1] + ny * w), b = p3(q[0] - nx * w, q[1] - ny * w);
    crest.push([c[0], c[1]]); A.push([a[0], a[1]]); B.push([b[0], b[1]]);
  });
  const avgX = (xs: Pt[]) => xs.reduce((s2, q) => s2 + q[0], 0) / xs.length;
  const [litBase, shadeBase] = avgX(A) < avgX(B) ? [A, B] : [B, A];
  const face = (base: Pt[]) => poly([...base, ...[...crest].reverse()]);
  const gullies = crest.filter((_, i) => i % 3 === 1).map((cq, k) => { const bq = shadeBase[k * 3 + 1]!; return line([cq, [cq[0] + (bq[0] - cq[0]) * 0.7, cq[1] + (bq[1] - cq[1]) * 0.7]]); });
  const mid = pts[Math.floor(N / 2)]!;
  return [{ depth: p3(mid[0], mid[1])[2], lit: face(litBase), shade: face(shadeBase), crest: line(crest), gullies }];
}).sort((a, b) => b.depth - a.depth);

type TerrainSpec = {
  center: LL; scale: number; cam: Cam;
  /** دوران المستوى حول المركز (درجات، d3 angle): جهة النظر إلى أعلى الشاشة */
  angle?: number;
  /** حدود المستوى بوحدات مركاتور (القريب أقل من dist/sin(tilt)) */
  ext: [number, number, number, number];
  ridges: Ridge[]; reliefScale: number;
  /** قطعة 10m لخليج سارونيك */
  detail: boolean;
  rivers?: boolean;
  light: Light;
};
type Terrain = ReturnType<typeof useTerrain>;
const useTerrain = (spec: TerrainSpec, seed: number) => useMemo(() => {
  const [x0, y0, x1, y1] = spec.ext;
  const merc = geoMercator().center(spec.center).scale(spec.scale).translate([0, 0]).angle(spec.angle ?? 0).clipExtent([[x0, y0], [x1, y1]]);
  const p3 = camera(spec.cam);
  const path = perspectivePath(merc, p3);
  const P = (x: number, y: number): Pt => { const q = p3(x, y); return [q[0], q[1]]; };
  const plane = poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]);
  // مستطيل قطعة 10m داخل حدود المستوى (لتُحجب سواحل 50m تحته)
  let box = "";
  if (spec.detail) {
    const a = merc([SARONIC_BOX[0], SARONIC_BOX[3]]) as Pt, b = merc([SARONIC_BOX[2], SARONIC_BOX[1]]) as Pt;
    const bx0 = Math.max(x0, a[0]), by0 = Math.max(y0, a[1]), bx1 = Math.min(x1, b[0]), by1 = Math.min(y1, b[1]);
    if (bx1 > bx0 && by1 > by0) box = poly([P(bx0, by0), P(bx1, by0), P(bx1, by1), P(bx0, by1)]);
  }
  const massifs = buildMassifs(spec.ridges, merc, p3, spec.reliefScale);
  const rivers = spec.rivers ? RIVERS.map((rv) => path({ type: "LineString", coordinates: rv.points }) ?? "") : [];
  const t = (spec.cam.tilt * Math.PI) / 180;
  const horizon = spec.cam.y0 - spec.cam.f * Math.cos(t) / Math.sin(t);
  /** موضع مكان على الشاشة ومقياس القرب */
  const at = (ll: LL): [number, number, number] => { const m = merc(ll) as Pt; const q = p3(m[0], m[1]); return [q[0], q[1], spec.cam.f / q[2]]; };
  const quad = (ll: LL, dlon: number, dlat: number) => {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const m = merc([ll[0] + i! * dlon, ll[1] + j! * dlat]) as Pt; return P(m[0], m[1]); });
    return poly(c);
  };
  return { land50: path(LAND50) ?? "", land10: spec.detail ? path(SARONIC) ?? "" : "", plane, box, massifs, rivers, horizon, at, quad };
}, [spec, seed]);

const TerrainLayer: React.FC<{ uid: string; spec: TerrainSpec; g: Terrain }> = ({ uid, spec, g }) => {
  const sky = SKY[spec.light];
  const hz = g.horizon;
  const landTone = mixHex(K.land, C.dusk, spec.light === "dawn" ? 0.12 : 0.2);
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-tsky`} x1="0" y1="0" x2="0" y2={Math.max(0.05, hz / H)}>
          {sky.map((c, i) => <stop key={i} offset={i / (sky.length - 1)} stopColor={c} />)}
        </linearGradient>
        <linearGradient id={`${uid}-tsea`} gradientUnits="userSpaceOnUse" x1="0" y1={hz} x2="0" y2={H}>
          <stop offset="0" stopColor={mixHex(K.sea, sky[4]!, 0.35)} />
          <stop offset="1" stopColor={mixHex(K.sea, C.dusk, 0.45)} />
        </linearGradient>
        <linearGradient id={`${uid}-thaze`} gradientUnits="userSpaceOnUse" x1="0" y1={hz} x2="0" y2={hz + 300}>
          <stop offset="0" stopColor={sky[3]!} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={sky[3]!} stopOpacity="0.35" />
          <stop offset="1" stopColor={sky[3]!} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-tside`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" stopColor={C.ember} stopOpacity="0.26" />
          <stop offset="0.5" stopColor={C.sand} stopOpacity="0.04" />
          <stop offset="1" stopColor={C.night} stopOpacity="0.34" />
        </linearGradient>
        <clipPath id={`${uid}-tplane`}><path d={g.plane} /></clipPath>
        {g.box ? <mask id={`${uid}-tout`}><rect width={W} height={H} fill="#fff" /><path d={g.box} fill="#000" /></mask> : null}
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}-tsky)`} />
      <rect x={0} y={hz - 120} width={W} height={160} fill={spec.light === "dawn" ? C.sand : C.ember} opacity={0.22} filter={`url(#${uid}-mist)`} />
      <g clipPath={`url(#${uid}-tplane)`}>
        <path d={g.plane} fill={`url(#${uid}-tsea)`} />
        <path d={g.land50} fill={landTone} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" mask={g.box ? `url(#${uid}-tout)` : undefined} />
        {g.land10 ? <path d={g.land10} fill={landTone} stroke={C.ink} strokeWidth={2.4} strokeLinejoin="round" /> : null}
        {/* الأنهار خطوط رفيعة باهتة (لا تُقرأ طريقًا) */}
        {g.rivers.map((d, i) => <path key={i} d={d} stroke={K.river} strokeWidth={1.6} fill="none" strokeLinecap="round" opacity={0.45} />)}
        {g.massifs.map((m, i) => (
          <g key={`m${i}`}>
            <path d={m.shade} fill={K.shade} stroke={C.ink} strokeWidth={1.1} strokeOpacity={0.45} strokeLinejoin="round" />
            <path d={m.lit} fill={K.lit} stroke={C.ink} strokeWidth={1.1} strokeOpacity={0.45} strokeLinejoin="round" />
            {m.gullies.map((d, k) => <path key={k} d={d} stroke={K.shadeDeep} strokeWidth={1.4} opacity={0.4} strokeLinecap="round" />)}
            <path d={m.crest} stroke={C.ink} strokeWidth={1.6} fill="none" opacity={0.55} strokeLinejoin="round" />
          </g>
        ))}
      </g>
      <rect x={0} y={hz} width={W} height={320} fill={`url(#${uid}-thaze)`} />
      <rect width={W} height={H} fill={`url(#${uid}-tside)`} />
    </g>
  );
};

/** اسم مكان قائم على الأرض بدبوس ذهبي (اسم كما يقوله الراوي) */
const PlaceLabel: React.FC<{ uid: string; x: number; y: number; text: string; size: number; pin?: boolean }> = ({ uid, x, y, text, size, pin = true }) => (
  <g>
    {pin ? (
      <g>
        <ellipse cx={x} cy={y + 2} rx={16} ry={5} fill="#000" opacity={0.3} />
        <path d={`M${x} ${y} L${x} ${y - 34}`} stroke={C.ink} strokeWidth={3} />
        <circle cx={x} cy={y - 40} r={11} fill={`url(#${uid}-gold)`} stroke={C.ink} strokeWidth={2.5} />
      </g>
    ) : null}
    <text x={x} y={y - (pin ? 62 : 0)} direction="rtl" textAnchor="middle" paintOrder="stroke" stroke="#2B1E14" strokeWidth={size * 0.12} strokeOpacity={0.75}
      style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: size }} fill={`url(#${uid}-gold)`}>{text}</text>
  </g>
);

/** الاسم مكتوبًا في المكان نفسه (على سفح أو صخر)، والضباب يمر أمام أسفله */
const PlaceName: React.FC<{ uid: string; x: number; y: number; text: string; size: number; o?: number; outline?: boolean }> = ({ uid, x, y, text, size, o = 1, outline }) => (
  <g opacity={o}>
    <text x={x} y={y} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: size, fill: C.gold }} opacity={0.5} filter={`url(#${uid}-bloom)`}>{text}</text>
    <text x={x} y={y} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: size }} fill={`url(#${uid}-gold)`}
      {...(outline ? { stroke: "#2B1E14", strokeWidth: size * 0.12, strokeOpacity: 0.8, paintOrder: "stroke" } : { stroke: "#5E4535", strokeWidth: 1.2, strokeOpacity: 0.4 })}>{text}</text>
    <ellipse cx={x} cy={y + size * 0.06} rx={size * 2.2} ry={size * 0.2} fill="#E9D8C4" opacity={0.3} filter={`url(#${uid}-mist)`} />
  </g>
);

// ───────────────────────── الأشياء ─────────────────────────
/** سفينة حربية بمجاديف (بلا شراع: الأشرعة تُترك على البر قبل القتال)، المقدّمة إلى +x */
/**
 * سفينة حربية: البدن هو الغالب (عميق بمقدّمة الكبش ومؤخّرة مقوّسة)، وفتحات المجاديف نقاط على جانبه بلا مجاديف ممدودة
 * (فلا تُقرأ حشرة)، وبلا شراع (الأشرعة تُترك على البر قبل القتال). المقدّمة إلى +x.
 */
/**
 * oars (في الحركة وحدها، فلا تتغير صور الستوري بورد): مجاديف الجانب القريب تجدّف في الماء بإيقاع واحد؛ ومع clash (٠…١،
 * الاضطراب) يختل إيقاعها ويتسع ضربها فتتصادم المجاديف المتجاورة — والسفينة طافية كما هي.
 */
const Galley: React.FC<{ x: number; y: number; k: number; tilt?: number; flip?: boolean; tone?: string; oarsUp?: boolean; oars?: boolean; clash?: number; ph?: number }> = ({ x, y, k, tilt = 0, flip, tone = K.hull, oars, clash = 0, ph = 0 }) => {
  const a = useHcAnim();
  const oarLines = a.live && oars ? Array.from({ length: 9 }, (_, i) => {
    const px = -70 + i * 17;
    const q = a.t * 2.6 + ph + clash * Math.sin(i * 2.7 + ph) * 2.4;
    const sweep = Math.sin(q) * (12 + 14 * clash), lift = Math.max(0, Math.cos(q)) * 6;
    return `M${px} 0 L${(px + sweep).toFixed(1)} ${(34 - lift).toFixed(1)}`;
  }).join(" ") : "";
  // تتأرجح السفينة على الموج (في الحركة وحدها)
  const bob = a.live ? Math.sin(a.t * 1.7 + x * 0.013) * 2.6 * Math.max(0.4, k) : 0;
  const rock = a.live ? Math.sin(a.t * 1.3 + x * 0.021) * 1.8 : 0;
  return (
  <g transform={`translate(${x} ${y + bob}) rotate(${tilt + rock}) scale(${flip ? -k : k} ${k})`}>
    <ellipse cx={0} cy={14} rx={138} ry={10} fill="#000" opacity={0.2} />
    {oarLines ? <path d={oarLines} stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" opacity={0.85} /> : null}
    <path d="M-112 -14 C-124 -32 -122 -54 -104 -68 L-97 -62 C-108 -48 -106 -32 -93 -24 L94 -24 L114 -18 L140 -4 L114 2 L96 13 L-90 13 C-103 11 -110 2 -112 -14 Z" fill={tone} stroke={C.ink} strokeWidth={2.6} strokeLinejoin="round" />
    <path d="M-94 -16 H104" stroke={C.gold} strokeWidth={3} opacity={0.8} />
    {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={-78 + i * 17} cy={-4} r={2.6} fill={mixHex(tone, "#000000", 0.45)} />)}
    <path d="M-96 6 H94" stroke={mixHex(tone, "#000000", 0.3)} strokeWidth={1.8} />
    {/* سارية قصيرة بشراع مطوي على عارضته، ومجداف التوجيه عند المؤخّرة: تُقرأ سفينةً من أول نظرة */}
    <path d="M6 -24 V-78" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
    <path d="M-34 -72 Q6 -80 46 -72" stroke={C.ink} strokeWidth={3} fill="none" />
    <path d="M-30 -72 Q6 -64 42 -72 Q6 -70 -30 -72 Z" fill="#E6D3B0" stroke={C.ink} strokeWidth={1.6} />
    <path d="M-92 -20 L-118 22" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
    <path d="M-120 18 l-6 12 l10 -2 Z" fill={tone} stroke={C.ink} strokeWidth={1.4} />
    <path d="M-120 14 q 14 -5 28 0 t 28 0 M100 14 q 14 -5 28 0" stroke="#F7E6C8" strokeWidth={2} fill="none" opacity={0.45} />
  </g>
  );
};
const Ripples: React.FC<{ x0: number; x1: number; y0: number; rows: number; gap: number; seed: number; c: string; o?: number }> = ({ x0, x1, y0, rows, gap, seed, c, o = 0.5 }) => {
  const R = rng(seed);
  const a = useHcAnim();
  const drift = a.live ? (a.t * 16) % 140 : 0;
  return (
    <g opacity={o} transform={drift ? `translate(${-drift} 0)` : undefined}>
      {Array.from({ length: rows }, (_, i) => {
        const y = y0 + i * gap * (1 + i * 0.12);
        const segs: string[] = [];
        for (let x = x0 + R() * 60; x < x1 + (a.live ? 140 : -40); x += 80 + R() * 90 + i * 14) segs.push(`M${x.toFixed(0)} ${y.toFixed(0)} q ${12 + i * 3} ${-(3 + i)} ${24 + i * 6} 0`);
        return <path key={i} d={segs.join(" ")} stroke={c} strokeWidth={1.6 + i * 0.35} fill="none" strokeLinecap="round" />;
      })}
    </g>
  );
};
/** ورقة رواية تُرفع (اسم المدينة كما يقوله الراوي) */
const PaperCard: React.FC<{ x: number; y: number; w?: number; h?: number; text: string; size?: number; blank?: boolean; pin?: boolean; rot?: number; k?: number }> = ({ x, y, w = 220, h = 110, text, size = 50, blank, pin, rot = 0, k = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}>
    <rect x={-w / 2 + 8} y={-h / 2 + 10} width={w} height={h} rx={6} fill="#000" opacity={0.28} />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={6} fill={C.page} stroke={C.ink} strokeWidth={3} />
    <rect x={-w / 2 + 9} y={-h / 2 + 9} width={w - 18} height={h - 18} rx={4} fill="none" stroke={C.gold} strokeWidth={2} opacity={0.85} />
    {pin ? <circle cx={0} cy={-h / 2 + 14} r={8} fill={C.ribbon} stroke={C.ink} strokeWidth={2} /> : null}
    {blank ? [0, 1].map((i) => <path key={i} d={`M${-w * 0.32} ${8 + i * 24} H${w * 0.32}`} stroke={C.inkSoft} strokeWidth={2} opacity={0.3} strokeDasharray="6 8" />) : null}
    <text x={0} y={blank ? -h * 0.14 : size * 0.34} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: size, fill: C.inkText }}>{text}</text>
  </g>
);
const Desk: React.FC<{ x: number; top: number; ground: number; w: number; k?: number }> = ({ x, top, ground, w, k = 1 }) => (
  <g>
    <path d={`M${x - w / 2} ${top} H${x + w / 2} V${top + 16 * k} H${x - w / 2} Z`} fill="#7A5A40" stroke={C.ink} strokeWidth={3 * k} />
    <path d={`M${x - w / 2 + 16 * k} ${top + 16 * k} V${ground} M${x + w / 2 - 16 * k} ${top + 16 * k} V${ground}`} stroke={C.ink} strokeWidth={9 * k} />
    <path d={`M${x - w * 0.32} ${top} L${x} ${top - 12 * k} L${x + w * 0.34} ${top} Z`} fill={C.page} stroke={C.ink} strokeWidth={2 * k} />
  </g>
);
const Hearth: React.FC<{ uid: string; x: number; y: number; k: number }> = ({ uid, x, y, k }) => {
  const a = useHcAnim();
  const fl = a.live ? 1 + 0.07 * Math.sin(a.t * 9.3) + 0.04 * Math.sin(a.t * 17.1) : 1;
  return (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle cx={0} cy={-20} r={170 * fl} fill={`url(#${uid}-fire)`} />
    {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <ellipse key={i} cx={Math.cos(a) * 30} cy={Math.sin(a) * 10 + 4} rx={9} ry={6} fill={i < 4 ? "#3A2A2A" : "#6E4A3A"} />; })}
    <path d="M0 -46 C10 -30 16 -16 12 -4 C9 4 -9 4 -12 -4 C-16 -16 -8 -28 0 -46 Z" fill={C.ember} transform={`scale(1 ${fl.toFixed(3)})`} />
    <path d="M2 -28 C7 -18 8 -10 5 -4 C2 0 -4 0 -5 -4 C-7 -10 -3 -18 2 -28 Z" fill="#FFF1C9" opacity={0.9} />
  </g>
  );
};
const Lamp: React.FC<{ uid: string; x: number; y: number; k: number }> = ({ uid, x, y, k }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <circle cx={0} cy={-26} r={230} fill={`url(#${uid}-fire)`} opacity={0.85} />
    <path d="M-30 0 Q-34 -14 -14 -16 L22 -16 Q36 -12 40 -22 Q38 -2 20 0 Z" fill="#8C5A34" stroke={C.ink} strokeWidth={2} />
    <path d="M30 -20 C34 -30 37 -38 34 -46 C30 -38 27 -30 30 -20 Z" fill={C.sand} />
  </g>
);
const Dust: React.FC<{ seed: number; n: number; y0: number; y1: number; o?: number; c?: string }> = ({ seed, n, y0, y1, o = 1, c = C.sand }) => {
  const r = rng(seed);
  const a = useHcAnim();
  const span = Math.max(1, y1 - y0);
  return <g>{Array.from({ length: n }, (_, i) => {
    const x = r() * W, y = r() * span, rr = 0.8 + r() * 2.2, op = (0.15 + r() * 0.45) * o;
    // غبار في الضوء يصعد ببطء وينجرف (في الحركة وحدها)
    const yy = a.live ? y0 + ((((y - a.t * (8 + rr * 4)) % span) + span) % span) : y0 + y;
    const xx = a.live ? x + Math.sin(a.t * 0.7 + i) * 6 : x;
    return <circle key={i} cx={xx} cy={yy} r={rr} fill={c} opacity={op} />;
  })}</g>;
};
/** أعمدة برسبوليس: عمود طويل محزز بقاعدة جرسية وتاج بثورين متدابرين (شكل عام بلا تفاصيل وجه) */
const Column: React.FC<{ x: number; base: number; top: number; w: number; c: string; lit: string }> = ({ x, base, top, w, c, lit }) => (
  <g>
    <path d={`M${x - w * 1.3} ${base} Q${x - w * 1.4} ${base - w * 0.9} ${x - w * 0.6} ${base - w * 1.1} H${x + w * 0.6} Q${x + w * 1.4} ${base - w * 0.9} ${x + w * 1.3} ${base} Z`} fill={c} />
    <rect x={x - w * 0.55} y={top + w * 1.6} width={w * 1.1} height={base - top - w * 2.7} fill={c} />
    {[-0.3, 0, 0.3].map((o) => <path key={o} d={`M${x + o * w} ${top + w * 1.8} V${base - w * 1.2}`} stroke={lit} strokeWidth={1.4} opacity={0.35} />)}
    <rect x={x - w * 0.55} y={top + w * 1.6} width={w * 0.35} height={base - top - w * 2.7} fill={lit} opacity={0.25} />
    {/* التاج: كتلتان متدابرتان وسرج بينهما */}
    <path d={`M${x - w * 2.2} ${top + w * 0.6} Q${x - w * 2.4} ${top + w * 1.4} ${x - w * 1.6} ${top + w * 1.7} H${x - w * 0.3} V${top} H${x - w * 1.5} Q${x - w * 2.1} ${top} ${x - w * 2.2} ${top + w * 0.6} Z`} fill={c} />
    <path d={`M${x + w * 2.2} ${top + w * 0.6} Q${x + w * 2.4} ${top + w * 1.4} ${x + w * 1.6} ${top + w * 1.7} H${x + w * 0.3} V${top} H${x + w * 1.5} Q${x + w * 2.1} ${top} ${x + w * 2.2} ${top + w * 0.6} Z`} fill={c} />
    <path d={`M${x - w * 2.2} ${top + w * 0.6} Q${x - w * 2.4} ${top + w * 1.4} ${x - w * 1.6} ${top + w * 1.7}`} stroke={lit} strokeWidth={2} fill="none" opacity={0.5} />
  </g>
);
/** لوح طين بعلامات مسمارية عامة (لا أرقام ولا نص مخترع) */
const Tablet: React.FC<{ x: number; y: number; k: number; rot?: number }> = ({ x, y, k, rot = -8 }) => {
  const R = rng(7);
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}>
      <rect x={-62} y={-44} width={124} height={88} rx={18} fill="#B88A5E" stroke={C.ink} strokeWidth={3} />
      <rect x={-56} y={-38} width={60} height={76} rx={14} fill="#C99B6C" opacity={0.5} />
      {Array.from({ length: 4 }, (_, row) => Array.from({ length: row === 3 ? 3 : 6 }, (_, i) => {
        const a = -46 + i * 17 + R() * 4, b = -26 + row * 18;
        return <path key={`${row}-${i}`} d={`M${a} ${b} l10 -4 l-2 9 Z`} fill="#6E4A2E" />;
      }))}
    </g>
  );
};

// ───────────────────────── الشخصيات ─────────────────────────
/**
 * الشخصية في المشهد: زيّ حضارتها، ووضعيتها، ومقياسها (s ≈ ارتفاع الشخصية ÷ ١٠٠ بكسل؛ الرأس = s × ١٤).
 * gest: كلمة الإيماءة (مفتاح cue): الشخصية حاضرة من أول إطار بذراعين مسترخيتين (rest، وإلا متدليتان)، وعند كلمتها
 * تنتقل ذراعاها بنعومة إلى الوضعية (رفع الورقة، الإشارة، الصب) — فلا ثانية فارغة، ولا إيماءة قبل كلمتها.
 */
type Use = { id: CostumeId; pose: EraPose; prop?: EraProp; x: number; ground: number; s: number; facing: 1 | -1; turn?: number; rest?: EraPose; gest?: string;
  /** كلمة الكتابة: بعدها تتحرك اليد الكاتبة حركة كتابة قصيرة متصلة */ writes?: string };
const PO = ERA_POSES;
const unit = (u: Use) => u.s * 14;
const handOf = (u: Use, far = false): Pt => eraHand(u.id, u.turn ?? 1, u.pose, u.x, u.ground, unit(u), u.facing, far ? "far" : "near");
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const smoothStep = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** الوضعية الحية: الإيماءة عند كلمتها، وتأرجح خفيف دائم للذراعين والرأس (تنفس)، والماشي يتقدم وتتأرجح ذراعاه */
const liveUse = (u0: Use, a: ReturnType<typeof useHcAnim>): Use => {
  if (!a.live) return u0;
  const target = u0.pose;
  const rest: EraPose = u0.rest ?? { ...target, near: [8, 6], far: [-6, 6], head: 0 };
  // D274: الإيماءة لينة — العضد يقود والساعد يتبعه متأخرًا قليلًا (لا تتحرك الذراع قطعة واحدة كالعصا)، في ~١ ث
  // بمنحنى بلا قفزة أول الحركة ولا توقف حاد آخرها
  const raw = u0.gest ? a.cue(u0.gest, GESTURE_SEC) : 1;
  const g = smoother(raw), gFore = smoother(Math.max(0, Math.min(1, raw * 1.18 - 0.18)));
  const mix = (r: readonly [number, number], q: readonly [number, number]): [number, number] => [lerp(r[0], q[0], g), lerp(r[1], q[1], gFore)];
  const ph = u0.x * 0.013;
  let near = mix(rest.near, target.near), far = mix(rest.far, target.far);
  const head = lerp(rest.head ?? 0, target.head ?? 0, g);
  if (target.legs === "stride") {
    near = [near[0] + Math.sin(a.t * 5) * 16, near[1] + 6 + Math.sin(a.t * 5 + 0.6) * 6];
    far = [far[0] - Math.sin(a.t * 5) * 14, far[1] + 6 - Math.sin(a.t * 5 + 0.6) * 6];
    return { ...u0, x: u0.x + u0.facing * a.t * 20, pose: { ...target, near, far, head } };
  }
  near = [near[0] + Math.sin(a.t * 1.15 + ph) * 3, near[1] + Math.sin(a.t * 1.6 + ph) * 4];
  if (u0.writes) { const w = a.cue(u0.writes); near = [near[0] + w * Math.sin(a.t * 7.5) * 4, near[1] + w * Math.sin(a.t * 3.7) * 5]; }
  far = [far[0] + Math.sin(a.t * 1.05 + ph + 1.3) * 2.5, far[1] + Math.sin(a.t * 1.45 + ph + 0.7) * 3.5];
  return { ...u0, pose: { ...target, near, far, head: head + Math.sin(a.t * 1.4 + u0.x * 0.01) * 3 } };
};
/** الشخصية بنِسَب سبعة رؤوس وزيّ حضارتها في ضوء المشهد، وظلها على الأرض بعيدًا عن جهة الضوء */
const Actor: React.FC<{ uid: string; u: Use; fid: string; focus?: "sharp" | "soft" | "far"; shadow?: 1 | -1 | 0 }> = ({ uid, u: u0, fid, focus = "sharp", shadow = 1 }) => {
  const u = liveUse(u0, useHcAnim());
  return (
  <g>
    {shadow ? (
      <ellipse cx={u.x + shadow * u.s * 30} cy={u.ground + 2} rx={u.s * 36} ry={u.s * 3.2} fill="#000" opacity={0.34} filter={`url(#${uid}-soft)`} />
    ) : null}
    <g filter={`url(#${uid}-${focus === "sharp" ? "grade" : focus === "soft" ? "dof" : "dof2"})`}>
      <EraFigure uid={uid} id={u.id} turn={u.turn ?? 1} pose={u.pose} prop={u.prop} x={u.x} ground={u.ground} u={unit(u)} facing={u.facing} fid={fid} />
    </g>
  </g>
  );
};
/** ورقة في اليد: حافتها عند اليد وتمتد إلى الأمام، ترتفع مع اليد عند كلمتها وتبقى داخل الإطار */
const HeldCard: React.FC<{ u: Use; text: string; k?: number; above?: boolean }> = ({ u: u0, text, k = 1, above }) => {
  const a = useHcAnim();
  const u = liveUse(u0, a);
  const h = handOf(u);
  const p = u0.gest ? smoothStep(a.cue(u0.gest) * 1.25 - 0.25) : 1;
  if (p <= 0) return null;
  const w = 220 * k, hh = 110 * k;
  // above: الورقة فوق اليد المرفوعة مائلة إلى الخارج (لا تغطي أسماء الأماكن في وسط الأرض)
  const x0 = above ? h[0] - u.facing * 40 * k : h[0] + u.facing * 100 * k, y0 = above ? h[1] - 82 * k : h[1] - 24 * k;
  const x = Math.min(W - w / 2 - 30, Math.max(w / 2 + 30, x0)), y = Math.max(hh / 2 + 30, y0);
  return <g opacity={p}><PaperCard x={x} y={y} text={text} k={k} /></g>;
};
const heldCard = (u: Use, text: string, k = 1, above = false) => <HeldCard u={u} text={text} k={k} above={above} />;
/** الماشي بظله الطويل أمامه (ضوء الفجر من خلفه)، يتقدم من أول إطار */
const Walker: React.FC<{ uid: string; u: Use; fid: string }> = ({ uid, u: u0, fid }) => {
  const u = liveUse(u0, useHcAnim());
  return (
    <g>
      <ellipse cx={u.x - u.s * 70} cy={u.ground + 4} rx={u.s * 64} ry={u.s * 3} fill="#000" opacity={0.3} filter={`url(#${uid}-soft)`} />
      <Actor uid={uid} u={u0} fid={fid} shadow={0} />
    </g>
  );
};
/** المشهد ٤: «رواية الخبر» عند اليد الكاتبة، و«تصديقه» فوق الكف المفتوحة — كل منهما عند كلمته، وداخل الإطار كله دائمًا
 *  (بهامش يتسع لاقتراب الكاميرا ٦٪)، ويتبعان اليدين الحيتين */
const SAFE_X = 110, SAFE_TOP = 70, SAFE_BOTTOM = H * (1 - 0.22) - 20;
const inFrame = (x: number, y: number, w: number, h: number): Pt =>
  [Math.min(W - SAFE_X - w / 2, Math.max(SAFE_X + w / 2, x)), Math.min(SAFE_BOTTOM - h / 2, Math.max(SAFE_TOP + h / 2, y))];
const ArgosCards: React.FC<{ u: Use; k: number }> = ({ u: u0, k }) => {
  const u = liveUse(u0, useHcAnim());
  const h = handOf(u), f = handOf(u, true);
  const story = inFrame(h[0] + 40 * k, h[1] - 120 * k, 250 * k, 110 * k);
  // فوق الكف المفتوحة (لا إلى جانبها، فلا تخرج من يسار الإطار في اللقطة القريبة)
  const belief = inFrame(f[0] + 10 * k, f[1] - 120 * k, 230 * k, 150 * k);
  return (
    <g>
      <Reveal k="story"><PaperCard x={story[0]} y={story[1]} w={250} h={110} text="رواية الخبر" size={42} pin k={k} rot={-3} /></Reveal>
      <Reveal k="belief"><PaperCard x={belief[0]} y={belief[1]} w={230} h={150} text="تصديقه" size={42} blank k={k} rot={4} /></Reveal>
    </g>
  );
};

/** طرف الأرض القريب الذي تقف عليه الشخصيات (صخر أو تراب) */
const Ledge: React.FC<{ uid: string; y: number; seed: number; x0?: number; x1?: number; tone?: string }> = ({ uid, y, seed, x0 = -40, x1 = W + 40, tone = K.earth }) => {
  const pts = ridgeLine(seed, y, 26, 0.006, x0, x1);
  return (
    <g>
      <path d={fillDown(pts)} fill={tone} />
      <path d={line(pts)} stroke={K.earthLit} strokeWidth={5} fill="none" opacity={0.7} />
      <path d={fillDown(pts.map(([x, yy]) => [x, yy + 40] as Pt))} fill="#000" opacity={0.18} filter={`url(#${uid}-soft)`} />
    </g>
  );
};

// ───────────────────────── المكان والنور ─────────────────────────
const Landscape: React.FC<{ uid: string; light: Light; hz: number; seed: number; n?: number; amp?: number; spread?: number; ground?: boolean }> = ({ uid, light, hz, seed, n = 5, amp = 34, spread = 28, ground = true }) => {
  const sky = SKY[light];
  const far = sky[3]!, nearDark = light === "dawn" ? "#2A2038" : "#120D1C";
  const layers = Array.from({ length: n }, (_, i) => {
    const t = i / Math.max(1, n - 1);
    const y = hz + i * spread;
    return { d: fillDown(ridgeLine(seed + i * 13, y, amp * (1 - t * 0.4), 0.004 + i * 0.0012)), c: mixHex(mixHex(far, sky[1]!, 0.35), nearDark, 0.25 + t * 0.6), y };
  });
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-lsky`} x1="0" y1="0" x2="0" y2={hz / H}>
          {sky.map((c, i) => <stop key={i} offset={i / (sky.length - 1)} stopColor={c} />)}
        </linearGradient>
        <linearGradient id={`${uid}-lhaze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={far} stopOpacity="0" />
          <stop offset="0.5" stopColor={far} stopOpacity="0.42" />
          <stop offset="1" stopColor={far} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}-lsky)`} />
      <rect x={0} y={hz - 140} width={W} height={180} fill={light === "dawn" ? C.sand : C.ember} opacity={light === "night" ? 0.1 : 0.24} filter={`url(#${uid}-mist)`} />
      {ground ? layers.map((l, i) => (
        <g key={i}>
          <path d={l.d} fill={l.c} />
          {i < n - 1 ? <rect x={0} y={l.y - 40} width={W} height={70} fill={`url(#${uid}-lhaze)`} /> : null}
        </g>
      )) : null}
    </g>
  );
};
/** ماء بين الأفق والشاطئ يعكس السماء */
const Water: React.FC<{ uid: string; light: Light; y0: number; y1: number; seed: number }> = ({ uid, light, y0, y1, seed }) => {
  const sky = SKY[light];
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(sky[4]!, K.sea, 0.45)} />
          <stop offset="1" stopColor={mixHex(sky[1]!, "#000000", 0.2)} />
        </linearGradient>
      </defs>
      <rect x={0} y={y0} width={W} height={y1 - y0} fill={`url(#${uid}-water)`} />
      <Ripples x0={0} x1={W} y0={y0 + 14} rows={7} gap={(y1 - y0) / 10} seed={seed} c={mixHex(sky[4]!, "#FFFFFF", 0.3)} o={0.45} />
    </g>
  );
};
/** جزيرة أو رأس بري مظلل على الأفق */
const Headland: React.FC<{ x0: number; x1: number; base: number; peak: number; seed: number; c: string }> = ({ x0, x1, base, peak, seed, c }) => {
  const r = rng(seed);
  const pts: Pt[] = [[x0, base]];
  const n = 26;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const env = Math.sin(t * Math.PI) ** 0.7;
    pts.push([x0 + (x1 - x0) * t, base - (base - peak) * env * (0.8 + r() * 0.2)]);
  }
  pts.push([x1, base]);
  return <path d={`${line(pts)} Z`} fill={c} />;
};

// ───────────────────────── عدسة الخريطة ─────────────────────────
const MapLens: React.FC<{ uid: string; cx: number; cy: number; r: number; center: LL; scale: number; detail?: boolean; pins: HcPlace[]; strait?: boolean; rivers?: boolean }> = ({ uid, cx, cy, r, center, scale, detail, pins, strait, rivers }) => {
  const g = useMemo(() => {
    const proj = geoMercator().center(center).scale(scale).translate([cx, cy]).clipExtent([[cx - r, cy - r], [cx + r, cy + r]]);
    const path = geoPath(proj);
    return {
      land: detail ? path(SARONIC) ?? "" : path(LAND50) ?? "",
      rivers: rivers ? RIVERS.map((rv) => path({ type: "LineString", coordinates: rv.points }) ?? "") : [],
      strait: strait ? path({ type: "LineString", coordinates: [[23.545, 37.958], [23.565, 37.948], [23.585, 37.94], [23.6, 37.928]] }) ?? "" : "",
      pins: pins.map((p) => ({ p, q: proj(HC_PLACES[p].at as LL) as Pt })),
    };
  }, [cx, cy, r, center[0], center[1], scale, detail, pins.join(","), strait, rivers]);
  const id = `${uid}-lens`;
  return (
    <g>
      <defs><clipPath id={id}><circle cx={cx} cy={cy} r={r} /></clipPath></defs>
      <circle cx={cx + 8} cy={cy + 12} r={r + 10} fill="#000" opacity={0.35} filter={`url(#${uid}-soft)`} />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={cy} r={r} fill={mixHex(K.sea, C.dusk, 0.15)} />
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${cx - r} ${cy - r + i * (r / 4)} H${cx + r} M${cx - r + i * (r / 4)} ${cy - r} V${cy + r}`} stroke={C.ink} strokeWidth={0.8} opacity={0.15} />)}
        <path d={g.land} fill={K.land} stroke={C.ink} strokeWidth={1.8} strokeLinejoin="round" />
        {g.rivers.map((d, i) => <path key={i} d={d} stroke={K.river} strokeWidth={2} fill="none" />)}
        {g.strait ? <path d={g.strait} stroke={C.sand} strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.8} /> : null}
        {g.pins.map(({ p, q }) => (
          <g key={p}>
            <circle cx={q[0]} cy={q[1]} r={15} fill={C.ember} opacity={0.3} />
            <circle cx={q[0]} cy={q[1]} r={7} fill={C.ribbon} stroke={C.ink} strokeWidth={2} />
            <text x={q[0]} y={q[1] - 16} direction="rtl" textAnchor="middle" paintOrder="stroke" stroke={C.page} strokeWidth={5} style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 30, fill: C.inkText }}>{HC_PLACES[p].ar}</text>
          </g>
        ))}
        <circle cx={cx - r * 0.35} cy={cy - r * 0.4} r={r * 1.1} fill="#FFF4DD" opacity={0.08} />
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.gold} strokeWidth={6} />
      <circle cx={cx} cy={cy} r={r + 9} fill="none" stroke={C.ink} strokeWidth={2} opacity={0.8} />
      {Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; const r0 = r + 9, r1 = r + (i % 6 ? 15 : 22); return <path key={i} d={`M${cx + Math.cos(a) * r0} ${cy + Math.sin(a) * r0} L${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}`} stroke={C.gold} strokeWidth={2} />; })}
    </g>
  );
};

/** توقيع القناة: ركن دفتر صغير بشريط أحمر، بلا نص */
const Signature: React.FC = () => (
  <g transform="translate(1832 958)" opacity={0.92}>
    <path d="M-34 -4 Q-17 -10 0 -4 V30 Q-17 24 -34 30 Z" fill={C.page} stroke={C.ink} strokeWidth={2} />
    <path d="M0 -4 Q17 -10 34 -4 V30 Q17 24 0 30 Z" fill={C.parchment} stroke={C.ink} strokeWidth={2} />
    <path d="M0 -4 V30" stroke={C.gold} strokeWidth={3} />
    <path d="M8 -6 V44 L13 38 L18 44 V-6 Z" fill={C.ribbon} />
  </g>
);

// ───────────────────────── المشاهد ─────────────────────────
type SceneProps = { uid: string; v: HcVariant };

const SARONIC_LENS = { center: [23.56, 37.84] as LL, scale: 52000 };

// ١: سفينتان في روايتين (سالاميس، أثينا، إيجينا)
const T1: TerrainSpec = {
  center: [23.56, 37.74], scale: 200000, cam: { tilt: 72, dist: 1500, f: 1500, x0: 960, y0: 700 }, ext: [-9000, -14000, 9000, 1400],
  ridges: GREEK_RIDGES, reliefScale: 1, detail: true, light: "dusk",
};
const Scene1: React.FC<SceneProps> = ({ uid, v }) => {
  const g = useTerrain(T1, 101);
  if (v === "a") {
    // أكبر لتُقرأ على الجوال (طلب المالك ٣٠ نوفمبر)، وحاضرون من أول إطار؛ كل ورقة ترتفع مع يد صاحبها عند اسم مدينته
    const elder: Use = { id: "greek-elder", pose: PO.raise, x: 210, ground: 940, s: 5.2, facing: 1, gest: "aegina" };
    const hist: Use = { id: "greek-historian", pose: PO.holdScroll, prop: "scroll", x: 960, ground: 940, s: 5, facing: 1 };
    const youth: Use = { id: "greek-youth", pose: PO.raise, x: 1710, ground: 940, s: 5.2, facing: -1, gest: "athens" };
    const ships: LL[] = [[23.572, 37.946], [23.586, 37.938]];
    return (
      <g>
        <TerrainLayer uid={uid} spec={T1} g={g} />
        <Reveal k="ships">{ships.map((ll, i) => { const q = g.at(ll); return <Galley key={i} x={q[0]} y={q[1]} k={0.3 * q[2]} tilt={i ? 4 : -3} flip={i === 1} />; })}</Reveal>
        {(["salamis", "athens", "aegina"] as HcPlace[]).map((p) => { const q = g.at(HC_PLACES[p].at as LL); return <Reveal key={p} k={p}><PlaceLabel uid={uid} x={q[0]} y={q[1]} text={HC_PLACES[p].ar} size={p === "salamis" ? 60 : 52} /></Reveal>; })}
        <Ledge uid={uid} y={850} seed={11} />
        <Actor uid={uid} u={hist} fid="f1" shadow={1} />
        <Actor uid={uid} u={elder} fid="f0" shadow={1} />{heldCard(elder, "إيجينا", 1, true)}
        <Actor uid={uid} u={youth} fid="f2" shadow={1} />{heldCard(youth, "أثينا", 1, true)}
      </g>
    );
  }
  if (v === "b") {
    const hz = 470;
    const elder: Use = { id: "greek-elder", pose: PO.raise, x: 330, ground: 905, s: 4, facing: 1 };
    const hist: Use = { id: "greek-historian", pose: PO.holdScroll, prop: "scroll", x: 900, ground: 905, s: 4, facing: 1 };
    const youth: Use = { id: "greek-youth", pose: PO.raise, x: 1580, ground: 905, s: 4, facing: -1 };
    return (
      <g>
        <Landscape uid={uid} light="dusk" hz={hz} seed={12} ground={false} />
        <Headland x0={560} x1={1820} base={hz + 6} peak={hz - 120} seed={3} c="#3B2A4E" />
        <Headland x0={-80} x1={520} base={hz + 6} peak={hz - 60} seed={4} c="#47324F" />
        <PlaceName uid={uid} x={1200} y={hz - 34} text="سالاميس" size={110} />
        <Water uid={uid} light="dusk" y0={hz} y1={760} seed={13} />
        <Galley x={620} y={600} k={0.9} tilt={-2} />
        <Galley x={1240} y={640} k={1.05} tilt={2} flip />
        <path d={`M-40 ${H} L-40 760 Q480 730 960 752 Q1440 772 1960 744 L1960 ${H} Z`} fill="#4A3530" />
        <path d="M-40 760 Q480 730 960 752 Q1440 772 1960 744" stroke={C.sand} strokeWidth={3} fill="none" opacity={0.45} />
        <Dust seed={14} n={60} y0={300} y1={820} />
        {[elder, hist, youth].map((u, i) => <Actor key={i} uid={uid} u={u} fid={`f${i}`} shadow={1} />)}
        {heldCard(elder, "إيجينا")}
        {heldCard(youth, "أثينا")}
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  const hz = 520;
  const elder: Use = { id: "greek-elder", pose: PO.raise, x: 230, ground: 1240, s: 7, facing: 1 };
  const hist: Use = { id: "greek-historian", pose: PO.holdScroll, prop: "scroll", x: 960, ground: 1190, s: 8.4, facing: 1 };
  const youth: Use = { id: "greek-youth", pose: PO.raise, x: 1700, ground: 1240, s: 7, facing: -1 };
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}>
        <Landscape uid={uid} light="dusk" hz={hz} seed={15} ground={false} />
        <Headland x0={300} x1={1700} base={hz + 6} peak={hz - 110} seed={5} c="#3B2A4E" />
        <Water uid={uid} light="dusk" y0={hz} y1={H} seed={16} />
        <Galley x={700} y={620} k={1.2} />
      </g>
      <Actor uid={uid} u={elder} fid="f0" focus="soft" shadow={0} />
      <Actor uid={uid} u={youth} fid="f2" focus="soft" shadow={0} />
      <g filter={`url(#${uid}-dof)`}>{heldCard(elder, "إيجينا", 1.3)}{heldCard(youth, "أثينا", 1.3)}</g>
      <Actor uid={uid} u={hist} fid="f1" shadow={0} />
      <MapLens uid={uid} cx={250} cy={270} r={160} {...SARONIC_LENS} detail pins={["athens", "aegina"]} />
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};

// ٢: أين اختلف أهل إيجينا معهم؟
const T2: TerrainSpec = {
  center: [23.5, 37.8], scale: 220000, cam: { tilt: 72, dist: 1400, f: 1500, x0: 960, y0: 700 }, ext: [-9000, -14000, 9000, 1300],
  ridges: GREEK_RIDGES, reliefScale: 1, detail: true, light: "dusk",
};
/** ورقة «إيجينا» وحدها (الراوي لا يذكر أثينا في هذا المشهد) */
const AeginaFrame: React.FC<{ y: number; x: number; k?: number }> = ({ y, x, k = 1 }) => <PaperCard x={x} y={y} w={240} h={110} text="إيجينا" k={k} />;
const Scene2: React.FC<SceneProps> = ({ uid, v }) => {
  const g = useTerrain(T2, 202);
  if (v === "a") {
    const woman: Use = { id: "greek-woman", pose: PO.gesture, x: 300, ground: 930, s: 3.6, facing: 1 };
    const elder: Use = { id: "greek-elder", pose: PO.point, x: 560, ground: 930, s: 3.6, facing: 1 };
    const hist: Use = { id: "greek-historian", pose: PO.write, x: 1500, ground: 930, s: 3.6, facing: -1 };
    const hh = handOf(hist);
    const ship = g.at([23.485, 37.77]);
    return (
      <g>
        <TerrainLayer uid={uid} spec={T2} g={g} />
        <Galley x={ship[0]} y={ship[1]} k={0.34 * ship[2]} tilt={-2} />
        <Ledge uid={uid} y={850} seed={21} />
        <PlaceLabel uid={uid} x={1110} y={880} text="إيجينا" size={58} />
        <Desk x={hh[0] - 20} top={hh[1] + 12} ground={930} w={150} />
        {[woman, elder, hist].map((u, i) => <Actor key={i} uid={uid} u={u} fid={`f${i}`} shadow={1} />)}
        <AeginaFrame y={130} x={540} />
      </g>
    );
  }
  if (v === "b") {
    const hz = 540;
    // حاضرون من أول إطار: المرأة تشرح بيدها عند «إيجينا»، والكبير يشير عند «سفينة»، والمؤرخ يكتب عند «فينقل»
    const elder: Use = { id: "greek-elder", pose: PO.point, x: 470, ground: 900, s: 4, facing: 1, gest: "ship" };
    const woman: Use = { id: "greek-woman", pose: PO.gesture, x: 760, ground: 900, s: 4, facing: 1, gest: "aegina" };
    const hist: Use = { id: "greek-historian", pose: PO.write, x: 1240, ground: 900, s: 4, facing: -1, writes: "historian" };
    const hh = handOf(hist);
    return (
      <g>
        <Landscape uid={uid} light="dusk" hz={hz} seed={22} ground={false} />
        <Headland x0={-60} x1={900} base={hz + 4} peak={hz - 170} seed={6} c="#3E2C4C" />
        <Reveal k="aegina"><PlaceName uid={uid} x={420} y={hz - 70} text="إيجينا" size={104} /></Reveal>
        <Water uid={uid} light="dusk" y0={hz} y1={780} seed={23} />
        <path d={`M-40 ${H} L-40 780 Q700 760 1200 772 Q1600 782 1960 770 L1960 ${H} Z`} fill="#4A3530" />
        <Reveal k="ship"><Galley x={1640} y={772} k={1.35} tilt={-5} oarsUp /></Reveal>
        <Hearth uid={uid} x={980} y={900} k={0.9} />
        <Desk x={hh[0] - 20} top={hh[1] + 13} ground={900} w={160} />
        <Actor uid={uid} u={elder} fid="f0" shadow={-1} /><Actor uid={uid} u={woman} fid="f1" shadow={-1} />
        <Actor uid={uid} u={hist} fid="f2" shadow={1} />
        <Dust seed={24} n={50} y0={600} y1={900} c={C.ember} />
        <Reveal k="aegina"><AeginaFrame y={130} x={900} k={0.85} /></Reveal>
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  const elder: Use = { id: "greek-elder", pose: PO.point, x: 470, ground: 960, s: 5, facing: 1 };
  const woman: Use = { id: "greek-woman", pose: PO.gesture, x: 800, ground: 960, s: 5, facing: 1 };
  const hist: Use = { id: "greek-historian", pose: PO.write, prop: "scroll", x: 1640, ground: 1260, s: 8.8, facing: -1 };
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}>
        <Landscape uid={uid} light="dusk" hz={560} seed={25} />
        <Hearth uid={uid} x={640} y={960} k={1} />
      </g>
      <Actor uid={uid} u={elder} fid="f0" focus="soft" shadow={0} />
      <Actor uid={uid} u={woman} fid="f1" focus="soft" shadow={0} />
      <Actor uid={uid} u={hist} fid="f2" shadow={0} />
      <AeginaFrame y={110} x={1000} k={0.85} />
      <MapLens uid={uid} cx={250} cy={290} r={150} {...SARONIC_LENS} detail pins={["aegina"]} />
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};

// ٣: حين يضيق الماء بالسفن (المضيق بين ساحل أتيكا وسالاميس)
const T3: TerrainSpec = {
  center: [23.578, 37.952], scale: 700000, cam: { tilt: 70, dist: 1500, f: 1500, x0: 960, y0: 700 }, angle: -135, ext: [-30000, -30000, 30000, 1450],
  ridges: GREEK_RIDGES, reliefScale: 2.2, detail: true, light: "dusk",
};
/** سفن كثيرة في الماء الضيق، صفوف مضطربة في أماكنها (لا مسار ولا سهم) */
const shipsInStrait = (seed: number): LL[] => {
  const r = rng(seed);
  const out: LL[] = [];
  for (let i = 0; out.length < 18 && i < 400; i++) {
    const ll: LL = [23.545 + r() * 0.06, 37.928 + r() * 0.03];
    if (!geoContains(SARONIC, ll)) out.push(ll);
  }
  return out;
};
/** نصف طول بدن السفينة (Galley) بمقياس ١ */
export const GALLEY_HALF = 136;
export type StraitRow = { y: number; k: number; n: number };
export type StraitShip = { j: number; i: number; x: number; y: number; k: number; tilt: number; yaw: number; flip: boolean; clash: number; ph: number; half: number };
/**
 * سفن المضيق (٣ب) — D274 (ملاحظة المالك على الدقيقة المصوَّتة: كانت تتكوّم كومة كأنها خشب غارق): قبل «اضطراب» صفوف
 * شبه منتظمة تتأرجح على الموج؛ ومعه سفن **طافية منفصلة** تميل وتستدير وتتزاحم وتتأرجح، ومجاديفها تتخبط — لا كومة أبدًا:
 * - كل سفينة في حارتها من صفها: يتقارب الصف نحو وسط المضيق ويتقارب الصفان، لكن الانجراف محدود بالفراغ بين البدنين، فلا
 *   يتراكب بدنان في صف (الاختبار يقيسه في كل إطار).
 * - الميل والتأرجح محدودان (≤ ٢٠°)، فتبقى السفينة على الماء لا مقلوبة.
 * - الاستدارة تغيّر اتجاه البدن إلى قطري (يقصر حتى ٠٫٦٢ من طوله) ولا ينقلب ولا يصير خطًا رفيعًا كاللوح.
 * بلا سهم ولا مسار. ترتيب الرسم بالعمق (الأقرب فوق).
 */
export const straitLayout = (rows: StraitRow[], chaos: number, t: number): StraitShip[] => {
  const R = rng(303);
  const c = Math.max(0, Math.min(1, (chaos - 0.12) / 0.88));
  const CX = 1240, CY = 606, X0 = 640, SPAN = 1240;
  return rows.flatMap((row, j) => {
    const step0 = SPAN / row.n, step = step0 * (1 - 0.1 * c);
    const half = GALLEY_HALF * row.k;
    // الانجراف الأقصى: نصف الفراغ بين بدنين متجاورين بطولهما الكامل، بهامش
    const room = Math.max(0, (step - 2 * half) / 2 - 4);
    const yRow = row.y + (CY - row.y) * 0.25 * c;
    return Array.from({ length: row.n }, (_, i) => {
      const home = X0 + (i + 0.5) * step0;
      const lean = (R() - 0.5) * 2, flip = R() > 0.5, turns = R() < 0.5, ph = R() * 6.28, dy = (R() - 0.5) * 8, clash = 0.5 + R() * 0.5;
      const xc = CX + (home - CX) * (1 - 0.1 * c);
      const drift = (Math.sin(t * 0.9 + ph) * 0.65 + Math.sin(t * 1.7 + ph * 2.3) * 0.35) * Math.min(room, 6 + 40 * c);
      const x = xc + drift;
      const y = yRow + dy + Math.sin(t * 1.3 + ph * 1.7) * (2 + 6 * c);
      const tilt = lean * 8 * c + Math.sin(t * 2.1 + ph) * (2 + 7 * c);
      // الاستدارة: البدن يتجه قطريًا ويعود ببطء، بلا انقلاب
      const yaw = turns ? 1 - 0.38 * c * (0.5 + 0.5 * Math.sin(t * 0.8 + ph)) : 1;
      return { j, i, x, y, k: row.k, tilt, yaw, flip, clash: clash * c, ph, half };
    });
  }).sort((p, q) => p.y - q.y);
};
/** D274: سفن أقل في كل صف بفراغ بين البدنين يتسع لتأرجحها، فلا تتراكب حين تضطرب (الأفق ٤٧٠) */
export const STRAIT_ROWS: StraitRow[] = [{ y: 540, k: 0.45, n: 7 }, { y: 600, k: 0.62, n: 5 }, { y: 680, k: 0.85, n: 4 }];
const StraitShips: React.FC<{ rows: StraitRow[]; chaos: number }> = ({ rows, chaos }) => {
  const a = useHcAnim();
  const placed = straitLayout(rows, chaos, a.live ? a.t : 0);
  return <g>{placed.map((p) => (
    <g key={`${p.j}-${p.i}`} transform={p.yaw < 1 ? `translate(${p.x.toFixed(1)} 0) scale(${p.yaw.toFixed(3)} 1) translate(${(-p.x).toFixed(1)} 0)` : undefined}>
      <Galley x={p.x} y={p.y} k={p.k} tilt={p.tilt} flip={p.flip} oars clash={p.clash} ph={p.ph} />
    </g>
  ))}</g>;
};
const Scene3: React.FC<SceneProps> = ({ uid, v }) => {
  const anim = useHcAnim();
  if (v === "a") return <Scene3a uid={uid} />;
  const R = rng(303);
  if (v === "b") {
    const hz = 470;
    // قبل «اضطراب» الصفوف مستقيمة تقريبًا، وبعدها تميل السفن وتتلخبط في أماكنها (لا مسار ولا سهم)
    // D274: الاضطراب يتصاعد في ~١٫٦ ث (لا قفزة)، والصور الثابتة كما هي (cue = 1)
    const chaos = 0.12 + 0.88 * smoother(anim.cue("disorder", 1.6));
    // حاضر من أول إطار؛ يمد ذراعه نحو السفن عند «اضطراب»
    const cmd: Use = { id: "persian-commander", pose: PO.command, rest: { ...PO.command, near: [34, 26] }, gest: "disorder", x: 300, ground: 880, s: 4.2, facing: 1 };
    const rows = STRAIT_ROWS;
    return (
      <g>
        <Landscape uid={uid} light="dusk" hz={hz} seed={31} ground={false} />
        <Headland x0={760} x1={2000} base={hz + 8} peak={hz - 150} seed={7} c="#3B2A4E" />
        <Reveal k="salamis"><PlaceName uid={uid} x={1420} y={hz - 50} text="سالاميس" size={100} /></Reveal>
        <Water uid={uid} light="dusk" y0={hz} y1={H} seed={32} />
        <Reveal k="ships"><StraitShips rows={rows} chaos={chaos} /></Reveal>
        <Dust seed={33} n={80} y0={500} y1={760} c="#F7E6C8" />
        {/* رأس ساحل أتيكا القريب والصخرة */}
        <path d={`M-40 ${H} L-40 520 Q120 480 260 560 Q420 640 560 760 Q640 860 700 ${H} Z`} fill="#2E2130" />
        <path d={`M120 ${H} Q150 900 260 880 Q400 862 520 900 Q560 980 580 ${H} Z`} fill={K.earth} />
        <Actor uid={uid} u={cmd} fid="f0" shadow={1} />
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  const cmd: Use = { id: "persian-commander", pose: PO.command, x: 620, ground: 1260, s: 8.6, facing: 1 };
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}>
        <Landscape uid={uid} light="dusk" hz={500} seed={34} ground={false} />
        <Headland x0={700} x1={2000} base={508} peak={360} seed={8} c="#3B2A4E" />
        <Water uid={uid} light="dusk" y0={500} y1={H} seed={35} />
        {Array.from({ length: 12 }, (_, i) => <Galley key={i} x={900 + (i % 4) * 260 + R() * 60} y={590 + Math.floor(i / 4) * 90} k={0.7 + Math.floor(i / 4) * 0.2} tilt={(R() - 0.5) * 30} flip={R() > 0.5} />)}
      </g>
      <Actor uid={uid} u={cmd} fid="f0" shadow={0} />
      <MapLens uid={uid} cx={1660} cy={280} r={160} center={[23.56, 37.94]} scale={210000} detail pins={["salamis"]} strait />
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};
const Scene3a: React.FC<{ uid: string }> = ({ uid }) => {
  const g = useTerrain(T3, 303);
  const R = rng(304);
  const cmd: Use = { id: "persian-commander", pose: PO.command, x: 330, ground: 930, s: 4.2, facing: 1 };
  const ships = shipsInStrait(305).map((ll) => ({ q: g.at(ll), t: (R() - 0.5) * 40, f: R() > 0.5 })).sort((a, b) => a.q[1] - b.q[1]);
  const sal = g.at([23.53, 37.945]);
  return (
    <g>
      <TerrainLayer uid={uid} spec={T3} g={g} />
      {ships.map((s, i) => <Galley key={i} x={s.q[0]} y={s.q[1]} k={0.11 * s.q[2]} tilt={s.t} flip={s.f} />)}
      <PlaceLabel uid={uid} x={sal[0]} y={sal[1]} text="سالاميس" size={64} />
      <path d={`M-40 ${H} L-40 700 Q160 660 330 700 Q520 750 640 860 Q690 960 720 ${H} Z`} fill={K.earth} />
      <path d="M-40 700 Q160 660 330 700 Q520 750 640 860" stroke={K.earthLit} strokeWidth={5} fill="none" opacity={0.7} />
      <Actor uid={uid} u={cmd} fid="f0" shadow={1} />
    </g>
  );
};

// ٤: كيف يكتب المؤرخ ما اختلف فيه الناس؟ (أرغوس)
const T4: TerrainSpec = {
  center: [22.76, 37.52], scale: 200000, cam: { tilt: 72, dist: 1500, f: 1500, x0: 1150, y0: 700 }, ext: [-9000, -14000, 9000, 1400],
  ridges: GREEK_RIDGES, reliefScale: 1, detail: true, light: "dusk",
};
const Scene4: React.FC<SceneProps> = ({ uid, v }) => {
  const g = useTerrain(T4, 404);
  const cards = (u: Use, k: number) => <ArgosCards u={u} k={k} />;
  if (v === "a") {
    const hist: Use = { id: "greek-historian", pose: PO.withhold, x: 520, ground: 930, s: 4.6, facing: 1 };
    const hh = handOf(hist);
    const q = g.at(HC_PLACES.argos.at as LL);
    return (
      <g>
        <TerrainLayer uid={uid} spec={T4} g={g} />
        <PlaceLabel uid={uid} x={q[0]} y={q[1]} text="أرغوس" size={72} />
        {/* مصطبة حجر قريبة يجلس عليها المؤرخ (ليست أرغوس: الأرض خلفه موضوع الخبر) */}
        <path d={`M-40 ${H} L-40 860 L1100 860 L1180 ${H} Z`} fill="#3E2E2A" />
        <path d="M-40 860 H1100" stroke={K.earthLit} strokeWidth={5} opacity={0.7} />
        {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${i * 200} 860 L${i * 210 - 20} ${H}`} stroke="#2A1E1C" strokeWidth={3} opacity={0.6} />)}
        <Desk x={hh[0] - 10} top={hh[1] + 14} ground={930} w={170} />
        <Actor uid={uid} u={hist} fid="f0" shadow={1} />
        {cards(hist, 1)}
      </g>
    );
  }
  if (v === "b") {
    const hist: Use = { id: "greek-historian", pose: PO.withhold, x: 560, ground: 900, s: 4.6, facing: 1 };
    const hh = handOf(hist);
    const win = { x: 1080, y: 170, w: 640, h: 470 };
    return (
      <g>
        <rect width={W} height={H} fill="#1A1220" />
        {/* الشباك: تلال سهل أرغوس بضوء الغسق الأخير */}
        <defs><clipPath id={`${uid}-win`}><rect x={win.x} y={win.y} width={win.w} height={win.h} /></clipPath></defs>
        <g clipPath={`url(#${uid}-win)`}>
          <g transform={`translate(${win.x} ${win.y - 260}) scale(${win.w / W})`}>
            <Landscape uid={uid} light="dusk" hz={720} seed={41} spread={40} amp={60} />
          </g>
          <PlaceName uid={uid} x={win.x + win.w / 2} y={win.y + 250} text="أرغوس" size={90} />
        </g>
        <rect x={win.x - 18} y={win.y - 18} width={win.w + 36} height={win.h + 36} fill="none" stroke="#3A2A26" strokeWidth={36} />
        <path d={`M${win.x + win.w / 2} ${win.y} V${win.y + win.h}`} stroke="#3A2A26" strokeWidth={14} />
        <path d={`M${win.x - 40} ${win.y + win.h + 34} H${win.x + win.w + 40}`} stroke="#4E3A32" strokeWidth={20} />
        <path d={`M0 900 H${W} V${H} H0 Z`} fill="#24181C" />
        <Desk x={hh[0] - 10} top={hh[1] + 14} ground={900} w={180} />
        <Lamp uid={uid} x={hh[0] + 70} y={hh[1] + 12} k={1} />
        <Actor uid={uid} u={hist} fid="f0" shadow={-1} />
        {cards(hist, 1)}
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  // حاضر من أول إطار يكتب بيديه، وعند «تصديقه» ترتفع يده الأخرى كفًّا مفتوحًا (يمسك التصديق)
  // D274: الكف ترتفع بذراع منحنية لينة (المرفق منثنٍ والساعد إلى أعلى)، لا ذراع ممدودة كالعصا
  const hist: Use = { id: "greek-historian", pose: PO.offer, rest: PO.write, gest: "belief", writes: "writing", x: 640, ground: 1230, s: 8.6, facing: 1 };
  const hh = handOf(hist);
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}>
        <rect width={W} height={H} fill="#1A1220" />
        <g transform="translate(1100 120) scale(0.4)"><Landscape uid={uid} light="dusk" hz={700} seed={42} spread={40} amp={60} /></g>
        <rect x={1060} y={100} width={820} height={520} fill="none" stroke="#3A2A26" strokeWidth={40} />
      </g>
      <Desk x={hh[0] + 20} top={hh[1] + 22} ground={H + 40} w={420} k={1.8} />
      <Lamp uid={uid} x={hh[0] + 260} y={hh[1] + 20} k={1.6} />
      <Actor uid={uid} u={hist} fid="f0" shadow={0} />
      {cards(hist, 1.5)}
      <Reveal k="argos" scale cx={1680} cy={290}><MapLens uid={uid} cx={1680} cy={290} r={150} center={[22.75, 37.6]} scale={70000} detail pins={["argos"]} /></Reveal>
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};

// ٥: ما الذي حفظه لوح الحصص؟ (برسبوليس)
const T5: TerrainSpec = {
  center: [52.84, 29.935], scale: 300000, cam: { tilt: 72, dist: 1500, f: 1500, x0: 960, y0: 700 }, angle: 90, ext: [-40000, -40000, 40000, 1400],
  ridges: PERSIS_RIDGES, reliefScale: 2.4, detail: false, light: "dusk",
};
const Grain: React.FC<{ a: Pt; b: Pt; n: number }> = ({ a, b, n }) => {
  const R = rng(55);
  return <g>{Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return <circle key={i} cx={a[0] + (b[0] - a[0]) * t + (R() - 0.5) * 8} cy={a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * -20} r={4} fill={C.gold} stroke={C.ink} strokeWidth={1} />; })}</g>;
};
const Jars: React.FC<{ xs: number[]; ground: number; k: number }> = ({ xs, ground, k }) => (
  <g>{xs.map((x, i) => (
    <g key={x} transform={`translate(${x} ${ground}) scale(${k * (i % 2 ? 1.12 : 1)})`}>
      <path d="M-30 -150 Q-48 -90 -36 -30 Q-26 0 0 0 Q26 0 36 -30 Q48 -90 30 -150 L22 -164 H-22 Z" fill="#B06A3C" stroke={C.ink} strokeWidth={3} />
      <path d="M-34 -100 Q0 -92 34 -100" stroke="#7A4524" strokeWidth={3} fill="none" />
    </g>
  ))}</g>
);
const Scene5: React.FC<SceneProps> = ({ uid, v }) => {
  const g = useTerrain(T5, 505);
  // حاضرون من أول إطار: الجرة تميل والكيس يُمدّ عند «توزيع»، والكاتب يدوّن عند «ألواح»
  const trio = (ground: number, s: number, x: [number, number, number]) => {
    const keeper: Use = { id: "persian-man", pose: PO.pour, rest: { ...PO.pour, near: [30, 40], far: [20, 44], head: 4 }, gest: "pour", prop: "jar", x: x[0], ground, s, facing: 1 };
    const youth: Use = { id: "persian-youth", pose: PO.receive, rest: { ...PO.receive, near: [14, 20] }, gest: "pour", prop: "sack", x: x[1], ground, s, facing: -1 };
    const scribe: Use = { id: "persian-scribe", pose: PO.scribe, writes: "tablets", prop: "tablet", x: x[2], ground, s, facing: -1 };
    return { keeper, youth, scribe };
  };
  if (v === "a") {
    const { keeper, youth, scribe } = trio(930, 3.8, [430, 830, 1420]);
    const q = g.at(HC_PLACES.persepolis.at as LL);
    const a = handOf(keeper), b = handOf(youth);
    return (
      <g>
        <TerrainLayer uid={uid} spec={T5} g={g} />
        <path d={g.quad(HC_PLACES.persepolis.at as LL, 0.0035, 0.0025)} fill="#C7A27A" stroke={C.ink} strokeWidth={2} />
        <PlaceLabel uid={uid} x={q[0]} y={q[1]} text="برسبوليس" size={66} />
        <Ledge uid={uid} y={850} seed={51} tone="#4A3628" />
        <Jars xs={[160, 240]} ground={930} k={0.85} />
        {[keeper, youth, scribe].map((u, i) => <Actor key={i} uid={uid} u={u} fid={`f${i}`} shadow={1} />)}
        <Grain a={[a[0] + 50, a[1] + 30]} b={[b[0] - 6, b[1] + 8]} n={7} />
      </g>
    );
  }
  if (v === "b") {
    const hz = 600;
    const { keeper, youth, scribe } = trio(905, 4, [470, 880, 1450]);
    const a = handOf(keeper), b = handOf(youth);
    return (
      <g>
        <Landscape uid={uid} light="dusk" hz={hz} seed={52} ground={false} />
        {/* كوه رحمت خلف المصطبة */}
        <Headland x0={-200} x1={2100} base={hz + 60} peak={170} seed={9} c="#3E2C48" />
        {/* المصطبة وأعمدتها */}
        <rect x={-40} y={hz + 40} width={W + 80} height={70} fill="#5A4250" />
        <path d={`M-40 ${hz + 40} H${W + 40}`} stroke={C.sand} strokeWidth={3} opacity={0.4} />
        {[170, 420, 670, 1250, 1500, 1750].map((x, i) => <Column key={x} x={x} base={hz + 40} top={300 + (i % 2) * 6} w={18} c="#4A3448" lit={C.sand} />)}
        <path d={`M100 296 H760 M1180 296 H1840`} stroke="#4A3448" strokeWidth={22} />
        {/* الاسم على صخر الجبل فوق عوارض الأعمدة (لا يمر خلفها) */}
        <Reveal k="persepolis"><PlaceName uid={uid} x={960} y={238} text="برسبوليس" size={96} outline /></Reveal>
        <path d={`M-40 ${hz + 110} H${W + 40} V${H} H-40 Z`} fill="#3E2C2A" />
        <Jars xs={[200, 290]} ground={905} k={0.9} />
        <Actor uid={uid} u={scribe} fid="f2" shadow={1} />
        <Actor uid={uid} u={keeper} fid="f0" shadow={1} /><Actor uid={uid} u={youth} fid="f1" shadow={1} />
        <Reveal k="grain"><Grain a={[a[0] + 52, a[1] + 32]} b={[b[0] - 6, b[1] + 8]} n={7} /></Reveal>
        <Dust seed={53} n={60} y0={300} y1={800} />
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  const { keeper, youth } = trio(900, 3.4, [300, 640, 0]);
  const scribe: Use = { id: "persian-scribe", pose: PO.scribe, x: 1250, ground: 1280, s: 9, facing: -1 };
  const tf = handOf(scribe, true);
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}>
        <Landscape uid={uid} light="dusk" hz={560} seed={54} />
        {[200, 520, 840].map((x) => <Column key={x} x={x} base={640} top={240} w={16} c="#4A3448" lit={C.sand} />)}
        <Jars xs={[120]} ground={900} k={0.8} />
      </g>
      <Actor uid={uid} u={keeper} fid="f0" focus="far" shadow={0} />
      <Actor uid={uid} u={youth} fid="f1" focus="far" shadow={0} />
      <Actor uid={uid} u={scribe} fid="f2" shadow={0} />
      <Tablet x={tf[0] - 30} y={tf[1] - 40} k={1.5} />
      <MapLens uid={uid} cx={250} cy={290} r={150} center={[52.5, 31.5]} scale={1500} pins={["persepolis"]} rivers />
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};

// ٦: الطريق في كتاب هيرودوت (سارديس وسوسة نقطتان وحدهما)
const T6: TerrainSpec = {
  center: [38.5, 34], scale: 3200, cam: { tilt: 70, dist: 1400, f: 1350, x0: 960, y0: 720 }, ext: [-9000, -9000, 9000, 1300],
  ridges: NEAR_EAST_RIDGES, reliefScale: 0.9, detail: false, rivers: true, light: "dusk",
};
const Scene6: React.FC<SceneProps> = ({ uid, v }) => {
  const g = useTerrain(T6, 606);
  const road = royalRoadDrawing();
  if (road.path || road.mover) throw new Error("D253: الطريق الملكي نقطتان وحدهما.");
  if (v === "a") {
    const merchant: Use = { id: "persian-traveler", pose: PO.walkStaff, prop: "staff", x: 780, ground: 930, s: 3.7, facing: 1 };
    const youth: Use = { id: "elamite-man", pose: PO.walk, prop: "satchel", x: 1090, ground: 930, s: 3.7, facing: 1 };
    return (
      <g>
        <TerrainLayer uid={uid} spec={T6} g={g} />
        {(["sardis", "susa"] as HcPlace[]).map((p) => { const q = g.at(HC_PLACES[p].at as LL); return <PlaceLabel key={p} uid={uid} x={q[0]} y={q[1]} text={HC_PLACES[p].ar} size={62} />; })}
        <Ledge uid={uid} y={860} seed={61} tone="#4A3628" />
        {/* طريق ترابي عرضي تحت أقدامهما (ليس الطريق على الخريطة) */}
        <path d="M-40 905 Q960 890 1960 912 L1960 952 Q960 930 -40 948 Z" fill="#8A6A4C" opacity={0.85} />
        <Dust seed={62} n={30} y0={880} y1={930} />
        {[merchant, youth].map((u, i) => <Actor key={i} uid={uid} u={u} fid={`f${i}`} shadow={-1} />)}
      </g>
    );
  }
  if (v === "b") {
    const hz = 560;
    const merchant: Use = { id: "persian-traveler", pose: PO.walkStaff, prop: "staff", x: 820, ground: 890, s: 4.1, facing: 1 };
    const youth: Use = { id: "elamite-man", pose: PO.walk, prop: "satchel", x: 1120, ground: 890, s: 4.1, facing: 1 };
    return (
      <g>
        <Landscape uid={uid} light="dawn" hz={hz} seed={63} n={6} spread={34} />
        <Reveal k="sardis"><PlaceName uid={uid} x={300} y={hz + 10} text="سارديس" size={82} outline /></Reveal>
        <Reveal k="susa"><PlaceName uid={uid} x={1640} y={hz - 6} text="سوسة" size={68} outline /></Reveal>
        <path d="M-40 880 Q960 860 1960 884 L1960 930 Q960 906 -40 926 Z" fill="#7A5C4A" />
        <Dust seed={64} n={70} y0={420} y1={900} />
        {/* يمشيان من أول إطار (لا أرض فارغة)؛ الاسمان وحدهما عند كلمتيهما */}
        {[merchant, youth].map((u, i) => <Walker key={i} uid={uid} u={u} fid={`f${i}`} />)}
        <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
      </g>
    );
  }
  const merchant: Use = { id: "persian-traveler", pose: PO.walkStaff, prop: "staff", x: 700, ground: 960, s: 9.4, facing: 1 };
  const youth: Use = { id: "elamite-man", pose: PO.walk, prop: "satchel", x: 1380, ground: 980, s: 8.4, facing: 1 };
  return (
    <g>
      <g filter={`url(#${uid}-dof2)`}><Landscape uid={uid} light="dawn" hz={520} seed={65} n={6} spread={40} /></g>
      <path d="M-40 940 Q960 920 1960 946 L1960 1100 L-40 1100 Z" fill="#7A5C4A" />
      <Actor uid={uid} u={youth} fid="f1" focus="soft" shadow={0} />
      <Actor uid={uid} u={merchant} fid="f0" shadow={0} />
      {[[560, 950], [620, 958], [1240, 968]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={60} ry={14} fill={C.sand} opacity={0.35} filter={`url(#${uid}-soft)`} />)}
      <MapLens uid={uid} cx={250} cy={290} r={160} center={[38.2, 35.6]} scale={780} pins={["sardis", "susa"]} rivers />
      <rect width={W} height={H} fill={`url(#${uid}-vig)`} />
    </g>
  );
};

const SCENES: Record<number, React.FC<SceneProps>> = { 1: Scene1, 2: Scene2, 3: Scene3, 4: Scene4, 5: Scene5, 6: Scene6 };
const LIGHT: Record<string, Light | "lamp"> = { "4b": "lamp", "4c": "lamp", "6b": "dawn", "6c": "dawn" };

/** جسم اللوحة (بلا وسم المعاينة ولا الترجمة): تستعمله الصورة الثابتة، والمشهد المتحرك داخل الحلقة (HistoryCharsShot) */
export const HistoryCharsBody: React.FC<{ scene: number; variant: HcVariant; uid: string }> = ({ scene, variant, uid }) => {
  const Body = SCENES[scene]!;
  return (
    <>
      <Defs uid={uid} light={LIGHT[`${scene}${variant}`] ?? "dusk"} />
      <Body uid={uid} v={variant} />
      <Signature />
    </>
  );
};

export type HistoryCharsBoardProps = { scene: number; variant: HcVariant };

export const HistoryCharsBoard: React.FC<HistoryCharsBoardProps> = ({ scene, variant }) => {
  useBrandFonts();
  const def = hcScene(scene);
  const uid = `hc${scene}${variant}`;
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <HistoryCharsBody scene={scene} variant={variant} uid={uid} />
      </svg>
      <Tag text={`${HC_VARIANT_AR[variant]} · ${HC_STYLE_NAME[variant]} — مشهد ${scene} (024، المشهد ${def.episodeScene})`} corner="tl" />
      <Caption text={def.caption} opacity={1} />
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const HC_STILLS = HC_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as HistoryCharsBoardProps }));
