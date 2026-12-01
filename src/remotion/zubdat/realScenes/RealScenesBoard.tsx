/**
 * D277: لوحات ستوري بورد «مشاهد حقيقية وحركة» (زبدة الكتب) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 * ثلاثة مناهج لكل مشهد (boards.ts): أ «المكان والضوء»، ب «إنفوجرافيك حي»، ج «مكتب القارئ بلا يد» (من أعلى أو ثلاثة أرباع).
 *
 * - هوية «القلم المميِّز»: أبيض وأسود، والفسفوري #E8F542 تحت كلمة الفكرة وحدها، ولاله زار للعناوين وتجوال للنص،
 *   والأميري لنص الحديث. الأماكن بدرجات الحبر الرمادية وضوء صبح دافئ خفيف، فلا تتسرب ألوان قناة أخرى.
 * - لا شخص ولا يد ولا هيئة مصلٍّ ولا ما ينوب عن نبي أو صحابي (D253)، ولا تاج ولا عرش (research.md S04)،
 *   ولا فقاعة كلام قرب ذكر الله؛ وبطاقة الحديث ساكنة كاملة بلا عنصر متحرك ولا فسفور حولها.
 * - كل نص على الشاشة من labels المشهد (منطوق كله)، ولا عنصر تحت REAL_CAPTION_TOP إلا الترجمة.
 * - لا يُسجَّل في الكتالوج ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247).
 */
import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { fontFamilies } from "../../../../brand/fonts";
import { useBrandFonts } from "../../useBrandFonts";
import { measure } from "../inkKit";
import { Desk } from "../desk/ReaderDeskBoard";
import { HADITH_FATIHA_REF, REAL_BOARDS, REAL_SCENES, type RealScene, type RealVariant } from "./boards";

const W = 1920, H = 1080;
/** أعلى نطاق الترجمة: لا عنصر تحته إلا الترجمة */
export const REAL_CAPTION_TOP = 900;

export const C = {
  ink: "#111111", paper: "#FFFEFA", hl: "#E8F542", alert: "#FF6B4A", grey: "#6E6A64",
  wall: "#E9E4DA", wallDark: "#CFC8BB", stone: "#BDB5A7", floor: "#D9D2C4", shadow: "#2A2620",
  rug: "#2B2925", rugLine: "#E9E2D2", light: "rgba(255,240,205,0.55)",
} as const;
export const F = { title: fontFamilies.bold, body: fontFamilies.clean, hadith: fontFamilies.scripture } as const;

// ───────────────────────── أدوات عامة ─────────────────────────
const Defs: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={26} /></filter>
    <filter id={`${id}-dof`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={3.2} /></filter>
    <filter id={`${id}-far`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={2.6} /></filter>
    <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="160%">
      <feDropShadow dx={0} dy={14} stdDeviation={14} floodColor="#2A1A0A" floodOpacity={0.38} />
    </filter>
    <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={5} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.28  0 0 0 0 0.25  0 0 0 -1.2 0.6" />
    </filter>
    <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#D9D3C7" /><stop offset="1" stopColor={C.wall} />
    </linearGradient>
    <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#C9C1B2" /><stop offset="1" stopColor="#E6E0D4" />
    </linearGradient>
    <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#FFF3D6" stopOpacity={0.75} /><stop offset="1" stopColor="#FFF3D6" stopOpacity={0.12} />
    </linearGradient>
    <radialGradient id={`${id}-vig`} cx="0.5" cy="0.45" r="0.78">
      <stop offset="0.58" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#1B140C" stopOpacity={0.34} />
    </radialGradient>
    <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stopColor="#FFF4D8" stopOpacity={0.9} /><stop offset="1" stopColor="#FFF4D8" stopOpacity={0} />
    </radialGradient>
  </defs>
);

type TxtProps = { x: number; y: number; size: number; font?: keyof typeof F; fill?: string; weight?: number; anchor?: "start" | "middle" | "end"; opacity?: number; children: string };
export const Txt: React.FC<TxtProps> = ({ x, y, size, font = "title", fill = C.ink, weight = 400, anchor = "middle", opacity = 1, children }) => (
  <text x={x} y={y} textAnchor={anchor} direction="rtl" opacity={opacity} style={{ fontFamily: F[font], fontSize: size, fontWeight: weight, fill }}>{children}</text>
);

/** نص في المنتصف يأخذ الفسفوري تحت كلمة الفكرة وحدها (تُقسم الجملة عند الكلمة فتُقاس أجزاؤها من اليمين) */
const Marked: React.FC<{ x: number; y: number; size: number; text: string; mark?: string; font?: keyof typeof F; fill?: string; weight?: number }> = ({ x, y, size, text, mark, font = "title", fill = C.ink, weight = 400 }) => {
  const fam = F[font];
  const i = mark ? text.indexOf(mark) : -1;
  const parts = i < 0 ? [{ t: text, m: false }] : [{ t: text.slice(0, i), m: false }, { t: mark!, m: true }, { t: text.slice(i + mark!.length), m: false }].filter((p) => p.t);
  const ws = parts.map((p) => measure(p.t, size, fam, weight));
  const total = ws.reduce((a, b) => a + b, 0);
  let right = x + total / 2;
  return (
    <g>
      {parts.map((p, k) => {
        const w = ws[k]!; const cx = right - w / 2; right -= w;
        return (
          <g key={k}>
            {p.m ? <rect x={cx - w / 2 - 10} y={y - size * 0.42} width={w + 20} height={size * 0.56} rx={size * 0.08} fill={C.hl} transform={`rotate(-1.2 ${cx} ${y})`} /> : null}
            <text x={cx} y={y} textAnchor="middle" direction="rtl" style={{ fontFamily: fam, fontSize: size, fontWeight: weight, fill, whiteSpace: "pre" }}>{p.t}</text>
          </g>
        );
      })}
    </g>
  );
};

export const Check: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = C.ink }) => (
  <path d={`M${x - 14 * s} ${y} L${x - 4 * s} ${y + 11 * s} L${x + 16 * s} ${y - 13 * s}`} stroke={c} strokeWidth={6 * s} fill="none" strokeLinecap="round" strokeLinejoin="round" />
);

const Caption: React.FC<{ text: string }> = ({ text }) => {
  const size = 46;
  const w = measure(text, size, F.body, 700) * 1.06 + 70;
  const y = Math.round((REAL_CAPTION_TOP + H) / 2) + 16;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
      <rect x={W / 2 - w / 2} y={y - size * 1.05} width={w} height={size * 1.55} rx={14} fill={C.ink} opacity={0.9} />
      <text x={W / 2} y={y} textAnchor="middle" direction="rtl" style={{ fontFamily: F.body, fontWeight: 700, fontSize: size, fill: C.paper }}>{text}</text>
    </svg>
  );
};

/** بطاقة الحديث: ورق أبيض بإطار حبر، نص الحديث بالأميري، ساكنة كاملة (لا فسفور ولا عنصر متحرك حولها) */
const HadithCard: React.FC<{ x: number; y: number; w: number; s: RealScene; id: string; tilt?: number }> = ({ x, y, w, s, id, tilt = 0 }) => {
  const h = 330;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill={C.paper} filter={`url(#${id}-shadow)`} />
      <rect x={-w / 2 + 18} y={-h / 2 + 18} width={w - 36} height={h - 36} rx={6} fill="none" stroke={C.ink} strokeWidth={3} />
      <Txt x={0} y={-h / 2 + 82} size={40} font="body" weight={700}>{s.labels.head!}</Txt>
      <Txt x={0} y={22} size={70} font="hadith" weight={700}>{`«${s.labels.hadith!}»`}</Txt>
      <line x1={-150} x2={150} y1={70} y2={70} stroke={C.ink} strokeWidth={2} opacity={0.4} />
      <Txt x={0} y={124} size={30} font="body" fill={C.grey} weight={500}>{HADITH_FATIHA_REF}</Txt>
    </g>
  );
};

// ───────────────────────── «المكان والضوء» (أ) ─────────────────────────
/** أقواس حائط القبلة أو القاعة: صف أقواس بأعمدة، على خط أرضية */
export const Arcade: React.FC<{ x0: number; x1: number; base: number; top: number; n: number; fill?: string; mihrab?: boolean; dark?: string }> = ({ x0, x1, base, top, n, fill = C.wallDark, mihrab, dark = "#B9B1A2" }) => {
  const step = (x1 - x0) / n, col = step * 0.14;
  return (
    <g>
      {Array.from({ length: n }, (_, k) => {
        const a = x0 + k * step + col / 2, b = a + step - col, mid = (a + b) / 2, sh = top + (b - a) * 0.55;
        const isMihrab = mihrab && k === Math.floor(n / 2);
        return (
          <g key={k}>
            <path d={`M${a} ${base} L${a} ${sh} Q${a} ${top} ${mid} ${top - (b - a) * 0.12} Q${b} ${top} ${b} ${sh} L${b} ${base} Z`} fill={isMihrab ? dark : fill} />
            {isMihrab ? <path d={`M${a + 24} ${base} L${a + 24} ${sh + 10} Q${a + 24} ${top + 30} ${mid} ${top + 6} Q${b - 24} ${top + 30} ${b - 24} ${sh + 10} L${b - 24} ${base} Z`} fill="none" stroke={C.paper} strokeWidth={3} opacity={0.55} /> : null}
          </g>
        );
      })}
      {Array.from({ length: n + 1 }, (_, k) => <rect key={`c${k}`} x={x0 + k * step - col / 2} y={top - 30} width={col} height={base - top + 30} fill="#F1ECE2" opacity={0.6} />)}
    </g>
  );
};

/** نوافذ عالية وأشعة ضوء الصبح المائلة إلى الأرض */
const Beams: React.FC<{ id: string; xs: number[]; y0: number; drop: number; w?: number; slant?: number; o?: number }> = ({ id, xs, y0, drop, w = 70, slant = -260, o = 1 }) => (
  <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`} opacity={o}>
    {xs.map((x, k) => <polygon key={k} points={`${x},${y0} ${x + w},${y0} ${x + w * 2.4 + slant},${y0 + drop} ${x + slant},${y0 + drop}`} fill={`url(#${id}-beam)`} />)}
  </g>
);

/** سجادة صلاة فارغة بمنظور (رأسها بقوس المحراب)، بدرجات الحبر */
export const Rug: React.FC<{ cx: number; cy: number; w: number; h: number; k?: number; o?: number }> = ({ cx, cy, w, h, k = 0.8, o = 1 }) => {
  const tw = w * k, top = cy - h / 2, bot = cy + h / 2;
  const P = (fx: number, fy: number) => { const ww = tw + (w - tw) * fy; return `${cx + (fx - 0.5) * ww} ${top + h * fy}`; };
  const quad = (a: number, b: number, c: number, d: number) => `M${P(a, c)} L${P(b, c)} L${P(b, d)} L${P(a, d)} Z`;
  return (
    <g opacity={o}>
      <ellipse cx={cx} cy={bot + 8} rx={w * 0.56} ry={16} fill={C.shadow} opacity={0.18} />
      <path d={quad(0, 1, 0, 1)} fill={C.rug} />
      <path d={quad(0.07, 0.93, 0.05, 0.95)} fill="none" stroke={C.rugLine} strokeWidth={3} opacity={0.8} />
      <path d={quad(0.13, 0.87, 0.1, 0.9)} fill="none" stroke={C.rugLine} strokeWidth={1.6} opacity={0.5} />
      <path d={`M${P(0.22, 0.42)} L${P(0.22, 0.22)} Q${P(0.5, 0.06)} ${P(0.78, 0.22)} L${P(0.78, 0.42)}`} fill="none" stroke={C.rugLine} strokeWidth={3} opacity={0.75} />
      {[0.2, 0.35, 0.5, 0.65, 0.8].map((fx) => <line key={fx} x1={Number(P(fx, 1).split(" ")[0])} y1={bot} x2={Number(P(fx, 1).split(" ")[0])} y2={bot + 12} stroke={C.rugLine} strokeWidth={2} />)}
    </g>
  );
};

/** أرضية بمنظور: خطوط الصفوف إلى نقطة التلاشي */
const Floor: React.FC<{ id: string; y: number; vx?: number; rows?: number }> = ({ id, y, vx = 960, rows = 7 }) => (
  <g>
    <rect x={0} y={y} width={W} height={H - y} fill={`url(#${id}-floor)`} />
    {Array.from({ length: rows }, (_, k) => { const t = (k + 1) / rows, yy = y + (H - y) * t * t; return <line key={k} x1={0} x2={W} y1={yy} y2={yy} stroke={C.stone} strokeWidth={1.5 + t * 2} opacity={0.5} />; })}
    {Array.from({ length: 13 }, (_, k) => { const xb = -600 + k * 260; return <line key={`v${k}`} x1={vx + (xb - vx) * 0.02} y1={y} x2={xb} y2={H} stroke={C.stone} strokeWidth={1.4} opacity={0.35} />; })}
  </g>
);

const Lamp: React.FC<{ x: number; y: number; len: number; lit?: boolean; id: string; s?: number }> = ({ x, y, len, lit, id, s = 1 }) => (
  <g>
    <line x1={x} y1={0} x2={x} y2={y + len - 30 * s} stroke={C.shadow} strokeWidth={2} opacity={0.6} />
    {lit ? <circle cx={x} cy={y + len} r={110 * s} fill={`url(#${id}-glow)`} /> : null}
    <path d={`M${x - 22 * s} ${y + len - 28 * s} L${x + 22 * s} ${y + len - 28 * s} L${x + 30 * s} ${y + len + 14 * s} Q${x} ${y + len + 44 * s} ${x - 30 * s} ${y + len + 14 * s} Z`} fill={lit ? "#FFF6DD" : "#8F887C"} stroke={C.shadow} strokeWidth={2} />
  </g>
);

const WallClock: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g>
    <circle cx={x} cy={y + 6} r={r} fill={C.shadow} opacity={0.15} />
    <circle cx={x} cy={y} r={r} fill={C.paper} stroke={C.ink} strokeWidth={r * 0.09} />
    {Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return <line key={k} x1={x + Math.sin(a) * r * 0.78} y1={y - Math.cos(a) * r * 0.78} x2={x + Math.sin(a) * r * 0.9} y2={y - Math.cos(a) * r * 0.9} stroke={C.ink} strokeWidth={k % 3 ? 2 : 4} />; })}
    <line x1={x} y1={y} x2={x + r * 0.42} y2={y - r * 0.32} stroke={C.ink} strokeWidth={r * 0.08} strokeLinecap="round" />
    <line x1={x} y1={y} x2={x - r * 0.12} y2={y - r * 0.68} stroke={C.ink} strokeWidth={r * 0.05} strokeLinecap="round" />
    <circle cx={x} cy={y} r={r * 0.06} fill={C.ink} />
  </g>
);

const Plaque: React.FC<{ x: number; y: number; text: string; size?: number; dim?: boolean; mark?: boolean; check?: boolean }> = ({ x, y, text, size = 34, dim, mark, check }) => {
  const w = measure(text, size, F.title) + 48;
  return (
    <g opacity={dim ? 0.55 : 1}>
      <rect x={x - w / 2} y={y - size * 0.95} width={w} height={size * 1.45} rx={6} fill={mark ? C.hl : C.paper} stroke={C.ink} strokeWidth={2.5} />
      <Txt x={x} y={y} size={size}>{text}</Txt>
      {check ? <Check x={x + w / 2 + 26} y={y - size * 0.3} s={0.9} /> : null}
    </g>
  );
};

/** بطاقة الكتاب (هوية القناة): غلاف أسود بشريط فسفوري، العنوان واسم المؤلف */
const BookCard: React.FC<{ x: number; y: number; s: RealScene; k?: number; rot?: number; id: string; author?: boolean }> = ({ x, y, s, k = 1, rot = 0, id, author = true }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}>
    <rect x={-150} y={-210} width={300} height={420} rx={8} fill={C.ink} filter={`url(#${id}-shadow)`} />
    <rect x={-150} y={-210} width={22} height={420} fill="#000" opacity={0.5} />
    <rect x={-150} y={40} width={300} height={34} fill={C.hl} />
    <Txt x={8} y={-70} size={58} fill={C.paper}>{s.labels.title!.split(" ").slice(0, 2).join(" ")}</Txt>
    <Txt x={8} y={-8} size={58} fill={C.paper}>{s.labels.title!.split(" ").slice(2).join(" ")}</Txt>
    {author ? <Txt x={8} y={140} size={26} font="body" weight={700} fill={C.paper}>{s.labels.author!}</Txt> : null}
  </g>
);

const placeA = (s: RealScene, id: string): React.ReactNode => {
  const L = s.labels;
  switch (s.scene) {
    case 1:
      return (
        <g>
          <rect width={W} height={600} fill={`url(#${id}-wall)`} />
          <Arcade x0={160} x1={1760} base={600} top={250} n={5} mihrab />
          {[300, 620, 940, 1260, 1580].map((x) => <rect key={x} x={x + 30} y={70} width={60} height={110} rx={30} fill="#FFF6DE" />)}
          <Floor id={id} y={600} />
          <WallClock x={1640} y={150} r={58} />
          <Txt x={1640} y={250} size={34} opacity={0.8}>{L.today!}</Txt>
          <Rug cx={960} cy={760} w={300} h={210} k={0.72} />
          <Beams id={id} xs={[330, 650, 970, 1290]} y0={70} drop={720} />
          <Marked x={960} y={470} size={104} text={L.q!} mark={s.idea} />
          <Txt x={960} y={350} size={40} fill={C.alert}>{L.stop!}</Txt>
        </g>
      );
    case 2: {
      // ممر أقواس بمنظور مركزي، وباب القراءة في آخره
      const frames = [0, 1, 2, 3].map((k) => { const t = Math.pow(0.68, k); return { t, x0: 960 - 820 * t, x1: 960 + 820 * t, top: 540 - 470 * t, base: 540 + 360 * t }; });
      return (
        <g>
          <rect width={W} height={H} fill="#CFC8BB" />
          <polygon points={`0,${H} ${W},${H} 1140,640 780,640`} fill={`url(#${id}-floor)`} />
          {frames.map((f, k) => (
            <path key={k} d={`M${f.x0} ${f.base} L${f.x0} ${f.top} L${f.x1} ${f.top} L${f.x1} ${f.base} L${f.x1 - 90 * f.t} ${f.base} L${f.x1 - 90 * f.t} ${f.top + 260 * f.t} Q${960} ${f.top + 10 * f.t} ${f.x0 + 90 * f.t} ${f.top + 260 * f.t} L${f.x0 + 90 * f.t} ${f.base} Z`} fill={k % 2 ? "#E6E0D4" : "#DDD6C9"} stroke="#B3AB9C" strokeWidth={2} />
          ))}
          {/* الباب في آخر الممر، منفتح والنور يدخل */}
          <rect x={860} y={420} width={200} height={232} fill="#FFF6DE" />
          <circle cx={960} cy={540} r={260} fill={`url(#${id}-glow)`} />
          <polygon points="860,420 925,438 925,640 860,652" fill="#5B4632" />
          <polygon points="1060,420 995,438 995,640 1060,652" fill="#5B4632" />
          <polygon points="925,652 995,652 1180,900 740,900" fill="#FFF3D6" opacity={0.55} />
          <Plaque x={960} y={395} text={L.door!} size={40} mark />
          {/* لوحات الأقواس السابقة: على أطراف الممر، تبهت بعد عبورها */}
          <Plaque x={250} y={300} text={L.s1!} dim check />
          <Plaque x={1670} y={300} text={L.s2!} dim check />
          <Plaque x={420} y={430} text={L.s3!} size={30} dim check />
          <Plaque x={1500} y={430} text={L.s4!} size={30} dim check />
          {/* حوض الوضوء عند القوس الأول */}
          <g transform="translate(250 760)"><rect x={-90} y={-24} width={180} height={60} rx={10} fill="#BDB5A7" stroke={C.shadow} strokeWidth={2} /><path d="M-10 -24 L-10 -70 Q-10 -88 10 -88 L30 -88" stroke={C.shadow} strokeWidth={8} fill="none" /><path d="M30 -80 Q32 -60 30 -40" stroke="#9FB6C8" strokeWidth={4} fill="none" /></g>
        </g>
      );
    }
    case 3:
      return (
        <g>
          <rect width={W} height={H} fill={`url(#${id}-wall)`} />
          {/* مكتبة خشب يمين الكادر */}
          <g>
            <rect x={1280} y={90} width={520} height={720} fill="#6B5743" />
            {[0, 1, 2, 3].map((r) => (
              <g key={r}>
                <rect x={1300} y={110 + r * 175} width={480} height={150} fill="#3E3226" />
                {Array.from({ length: 12 }, (_, k) => <rect key={k} x={1310 + k * 39} y={128 + r * 175 + (k % 3) * 8} width={30 + (k % 2) * 4} height={132 - (k % 3) * 8} fill={k % 4 === 0 ? "#D8D1C4" : k % 4 === 1 ? "#8E8678" : k % 4 === 2 ? "#4A453E" : "#B7AE9F"} />)}
              </g>
            ))}
          </g>
          <Floor id={id} y={760} rows={5} />
          {/* كرسي القراءة (رحل) في شعاع الضوء، وعليه بطاقة الكتاب */}
          <g transform="translate(760 800)"><path d="M-170 0 L170 -170 M170 0 L-170 -170" stroke="#5B4632" strokeWidth={22} strokeLinecap="round" /></g>
          <Beams id={id} xs={[560, 760]} y0={0} drop={900} w={110} slant={-120} />
          <BookCard x={760} y={470} s={s} k={0.95} rot={-3} id={id} />
          {/* ثلاثة قناديل بأسماء المحطات، الأول مضاء */}
          {[{ x: 1090, lit: true, t: L.m1! }, { x: 520, lit: false, t: L.m2! }, { x: 300, lit: false, t: L.m3! }].map((m, k) => (
            <g key={k}><Lamp x={m.x} y={120} len={110 + (k % 2) * 40} lit={m.lit} id={id} /><Plaque x={m.x} y={340 + (k % 2) * 40} text={m.t} size={32} /></g>
          ))}
          <Marked x={420} y={560} size={64} text={L.three!} mark={s.idea} />
          <Plaque x={1180} y={860} text={L.said!} size={28} />
          <Plaque x={1560} y={860} text={L.ours!} size={28} />
        </g>
      );
    case 4:
      return (
        <g>
          <rect width={W} height={H} fill="#D4CDBF" />
          {/* قاعة واسعة: نوافذ جانبية، وسجادة طويلة إلى قوس عالٍ فارغ في آخرها (بلا تاج ولا عرش ولا شخص) */}
          <polygon points="0,0 560,250 560,640 0,1080" fill="#C5BDAE" />
          <polygon points="1920,0 1360,250 1360,640 1920,1080" fill="#C5BDAE" />
          <polygon points="0,1080 560,640 1360,640 1920,1080" fill={`url(#${id}-floor)`} />
          <rect x={560} y={250} width={800} height={390} fill="#E3DDD1" />
          <path d="M840 640 L840 400 Q840 300 960 290 Q1080 300 1080 400 L1080 640 Z" fill="#B7AE9F" stroke="#9C9384" strokeWidth={3} />
          <polygon points="900,640 1020,640 1120,1080 800,1080" fill="#4A453E" />
          <polygon points="912,640 1008,640 1094,1080 826,1080" fill="none" stroke={C.rugLine} strokeWidth={3} opacity={0.6} />
          {/* نافذتان: يمين ويسار، وسهما الالتفات */}
          <polygon points="160,260 360,330 360,560 160,560" fill="#FFF6DE" opacity={0.9} />
          <polygon points="1760,260 1560,330 1560,560 1760,560" fill="#FFF6DE" opacity={0.9} />
          <Beams id={id} xs={[180, 1600]} y0={260} drop={500} w={160} slant={60} o={0.8} />
          {/* موجات الخطاب من القوس إلى الوسادة المقرَّبة، تتفرط قبل وصولها */}
          {[0, 1, 2].map((k) => <path key={k} d={`M${900 + k * 5} ${560 + k * 34} Q960 ${600 + k * 34} ${1020 - k * 5} ${560 + k * 34}`} stroke={C.ink} strokeWidth={5 - k} fill="none" opacity={0.75 - k * 0.15} />)}
          {[0, 1, 2, 3, 4].map((k) => <circle key={k} cx={930 + k * 15} cy={690 + (k % 2) * 8} r={4} fill={C.ink} opacity={0.5} />)}
          <g transform="translate(960 770)"><ellipse cx={0} cy={18} rx={120} ry={18} fill={C.shadow} opacity={0.2} /><path d="M-110 0 Q-110 -40 0 -44 Q110 -40 110 0 Q110 30 0 32 Q-110 30 -110 0 Z" fill="#E9E2D2" stroke={C.ink} strokeWidth={3} /><path d="M-70 -6 Q0 12 70 -6" stroke={C.ink} strokeWidth={2} fill="none" opacity={0.4} /></g>
          <path d="M1050 740 C1250 700 1400 560 1500 470" stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="16 14" markerEnd="" />
          <path d="M1480 455 L1510 462 L1500 492" stroke={C.ink} strokeWidth={5} fill="none" />
          <path d="M870 740 C670 700 520 560 420 470" stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="16 14" />
          <path d="M440 455 L410 462 L420 492" stroke={C.ink} strokeWidth={5} fill="none" />
          <Marked x={1500} y={640} size={60} text={L.right!} />
          <Marked x={420} y={640} size={60} text={L.left!} />
          <Marked x={960} y={180} size={84} text={`${L.turn!} ${L.right!} ${L.left!}`} mark={s.idea} />
        </g>
      );
    case 5:
      return (
        <g>
          <rect width={W} height={H} fill={`url(#${id}-wall)`} />
          <rect x={1300} y={140} width={300} height={430} rx={150} fill="#FFF6DE" />
          <path d="M1450 140 L1450 570 M1300 360 L1600 360" stroke="#CFC8BB" strokeWidth={10} />
          <Floor id={id} y={720} rows={5} />
          <Beams id={id} xs={[1320]} y0={160} drop={760} w={260} slant={-420} />
          <Rug cx={1180} cy={850} w={330} h={120} k={0.85} />
          <HadithCard x={760} y={420} w={1180} s={s} id={id} />
        </g>
      );
    default: {
      // المشهد ٦: صفوف سجاد فارغة إلى حائط القبلة، ودائرة ضوء على الأقواس، و«إنها حوار» في الضوء
      return (
        <g>
          <rect width={W} height={620} fill={`url(#${id}-wall)`} />
          <Arcade x0={120} x1={1800} base={620} top={300} n={7} mihrab />
          <Floor id={id} y={620} rows={6} />
          {[0, 1, 2].map((r) => Array.from({ length: 6 - r }, (_, k) => {
            const y = 680 + r * 80, w = 150 + r * 40, gap = w + 30, n = 6 - r, x = 960 + (k - (n - 1) / 2) * gap;
            return <Rug key={`${r}-${k}`} cx={x} cy={y} w={w} h={50 + r * 16} k={0.8} o={0.92} />;
          }))}
          <ellipse cx={960} cy={360} rx={760} ry={120} fill="none" stroke="#FFF6DE" strokeWidth={10} opacity={0.75} strokeDasharray="60 30" />
          <Beams id={id} xs={[400, 900, 1400]} y0={80} drop={640} o={0.8} />
          <Txt x={960} y={170} size={48} opacity={0.75}>{L.loop!}</Txt>
          <Marked x={960} y={430} size={130} text={L.idea!} mark={s.idea} />
        </g>
      );
    }
  }
};

// ───────────────────────── «إنفوجرافيك حي» (ب) ─────────────────────────
const Grid: React.FC = () => (
  <g opacity={0.5}>
    {Array.from({ length: 33 }, (_, k) => <line key={k} x1={k * 60} x2={k * 60} y1={0} y2={H} stroke="#ECEAE4" strokeWidth={1.4} />)}
    {Array.from({ length: 19 }, (_, k) => <line key={`h${k}`} y1={k * 60} y2={k * 60} x1={0} x2={W} stroke="#ECEAE4" strokeWidth={1.4} />)}
  </g>
);
const Counter: React.FC<{ n: string }> = ({ n }) => (
  <g transform="translate(1760 120)"><rect x={-56} y={-56} width={112} height={112} rx={20} fill={C.ink} /><Txt x={0} y={26} size={78} fill={C.hl}>{n}</Txt></g>
);
const LoopArrow: React.FC<{ cx: number; cy: number; r: number; w?: number; ticks?: number }> = ({ cx, cy, r, w = 10, ticks = 0 }) => {
  const a0 = -Math.PI * 0.42, a1 = Math.PI * 1.32;
  const p = (a: number, rr = r) => `${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr}`;
  const tip = a1;
  return (
    <g>
      <path d={`M${p(a0)} A${r} ${r} 0 1 1 ${p(a1)}`} stroke={C.ink} strokeWidth={w} fill="none" strokeLinecap="round" />
      <path d={`M${p(tip - 0.22, r - 26)} L${p(tip + 0.06)} L${p(tip - 0.22, r + 26)}`} stroke={C.ink} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {Array.from({ length: ticks }, (_, k) => { const a = a0 + ((a1 - a0) * (k + 0.5)) / ticks; return <line key={k} x1={cx + Math.cos(a) * (r - 22)} y1={cy + Math.sin(a) * (r - 22)} x2={cx + Math.cos(a) * (r + 22)} y2={cy + Math.sin(a) * (r + 22)} stroke={C.ink} strokeWidth={4} />; })}
    </g>
  );
};

const infoB = (s: RealScene, id: string): React.ReactNode => {
  const L = s.labels;
  switch (s.scene) {
    case 1: {
      // صف شرائح مجردة (لا نص قرآني)، والفاصل بعد الأولى، ومربع الجواب الفارغ
      const xs = [1500, 1150, 870, 610, 370];
      return (
        <g>
          <LoopArrow cx={960} cy={190} r={70} w={8} ticks={6} />
          <Txt x={960} y={330} size={42} font="body" weight={700} fill={C.grey}>{L.many!}</Txt>
          {xs.map((x, k) => <rect key={k} x={x - (k === 0 ? 150 : 110)} y={430} width={k === 0 ? 300 : 220} height={70} rx={35} fill={k === 0 ? C.ink : "#3A3A3A"} opacity={k === 0 ? 1 : 0.55 - k * 0.07} />)}
          <rect x={1305} y={392} width={12} height={150} rx={6} fill={C.hl} stroke={C.ink} strokeWidth={2} />
          <Txt x={1311} y={372} size={36} fill={C.alert}>{L.stop!}</Txt>
          <g transform="translate(1311 660)"><rect x={-90} y={-70} width={180} height={140} rx={16} fill="none" stroke={C.ink} strokeWidth={6} strokeDasharray="18 12" /><Txt x={0} y={34} size={96}>؟</Txt></g>
          <path d="M1311 545 L1311 585" stroke={C.ink} strokeWidth={5} />
          <Marked x={760} y={700} size={96} text={L.q!} mark={s.idea} />
        </g>
      );
    }
    case 2: {
      const pts = [1640, 1380, 1120, 860];
      const lab = [L.s1!, L.s2!, L.s3!, L.s4!];
      return (
        <g>
          <line x1={1700} x2={330} y1={480} y2={480} stroke={C.ink} strokeWidth={8} strokeLinecap="round" />
          {pts.map((x, k) => (
            <g key={k}>
              <circle cx={x} cy={480} r={34} fill={C.paper} stroke={C.ink} strokeWidth={7} />
              <Check x={x} y={482} s={1} />
              <Txt x={x} y={580} size={44}>{lab[k]!}</Txt>
            </g>
          ))}
          <path d="M1680 380 Q1680 350 1650 350 L850 350 Q820 350 820 380" stroke={C.grey} strokeWidth={4} fill="none" strokeDasharray="12 10" />
          <Txt x={1250} y={320} size={40} font="body" weight={700} fill={C.grey}>{L.past!}</Txt>
          {/* باب القراءة */}
          <g transform="translate(560 480)">
            <rect x={-80} y={-120} width={160} height={240} rx={12} fill={C.hl} stroke={C.ink} strokeWidth={7} />
            <path d="M-80 -120 L-20 -100 L-20 140 L-80 120 Z" fill={C.ink} opacity={0.85} />
            <circle cx={40} cy={10} r={9} fill={C.ink} />
          </g>
          <Txt x={560} y={680} size={54}>{L.door!}</Txt>
          <path d="M470 760 C380 800 300 800 230 760" stroke={C.ink} strokeWidth={7} fill="none" strokeLinecap="round" />
          <path d="M255 738 L228 760 L262 776" stroke={C.ink} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Txt x={350} y={850} size={40} font="body" weight={700}>{L.cross!}</Txt>
          <Txt x={250} y={490} size={48} fill={C.ink}>{L.today!}</Txt>
        </g>
      );
    }
    case 3:
      return (
        <g>
          <Counter n="٢" />
          <BookCard x={1520} y={450} s={s} k={0.9} rot={0} id={id} />
          <Txt x={1520} y={760} size={44}>{L.second!}</Txt>
          <Marked x={800} y={230} size={80} text={L.three!} mark={s.idea} />
          {[{ x: 1110, t: L.m1!, n: "١" }, { x: 800, t: L.m2!, n: "٢" }, { x: 490, t: L.m3!, n: "٣" }].map((m, k) => (
            <g key={k}>
              <circle cx={m.x} cy={420} r={70} fill={k === 0 ? C.ink : C.paper} stroke={C.ink} strokeWidth={7} />
              <Txt x={m.x} y={448} size={78} fill={k === 0 ? C.hl : C.ink}>{m.n}</Txt>
              <Txt x={m.x} y={560} size={48}>{m.t}</Txt>
              {k < 2 ? <line x1={m.x - 90} x2={m.x - 220} y1={420} y2={420} stroke={C.ink} strokeWidth={6} strokeDasharray="14 12" /> : null}
            </g>
          ))}
          <g transform="translate(980 720)"><rect x={-190} y={-44} width={380} height={80} rx={12} fill={C.ink} /><Txt x={0} y={14} size={36} fill={C.paper}>{L.said!}</Txt></g>
          <g transform="translate(560 720)"><rect x={-210} y={-44} width={420} height={80} rx={12} fill={C.paper} stroke={C.hl} strokeWidth={8} /><rect x={-210} y={-44} width={420} height={80} rx={12} fill="none" stroke={C.ink} strokeWidth={2} /><Txt x={0} y={14} size={34}>{L.ours!}</Txt></g>
        </g>
      );
    case 4:
      return (
        <g>
          <circle cx={1560} cy={380} r={56} fill={C.ink} />
          <Txt x={1560} y={500} size={44}>{L.speaks!}</Txt>
          {/* الموجة: سليمة في أولها ثم تتقطع بالبرتقالي */}
          <path d="M1500 380 Q1470 330 1440 380 T1380 380 T1320 380 T1260 380 T1200 380" stroke={C.ink} strokeWidth={7} fill="none" />
          <path d="M1180 380 Q1160 350 1140 380 M1110 380 Q1095 360 1080 380 M1050 380 L1040 380" stroke={C.alert} strokeWidth={7} fill="none" strokeLinecap="round" />
          <Txt x={1120} y={300} size={42} fill={C.alert}>{L.lost!}</Txt>
          {/* مؤشر الانتباه: قوس من «يمينًا» إلى «ويسارًا» والإبرة مائلة */}
          <g transform="translate(700 470)">
            <path d="M-240 0 A240 240 0 0 1 240 0" stroke={C.ink} strokeWidth={8} fill="none" />
            {Array.from({ length: 9 }, (_, k) => { const a = Math.PI + (Math.PI * k) / 8; return <line key={k} x1={Math.cos(a) * 210} y1={Math.sin(a) * 210} x2={Math.cos(a) * 240} y2={Math.sin(a) * 240} stroke={C.ink} strokeWidth={4} />; })}
            <line x1={0} y1={0} x2={-170} y2={-130} stroke={C.ink} strokeWidth={10} strokeLinecap="round" />
            <path d="M0 0 L150 -150" stroke={C.ink} strokeWidth={6} strokeDasharray="10 12" opacity={0.35} />
            <circle cx={0} cy={0} r={22} fill={C.ink} />
            <Txt x={300} y={30} size={46}>{L.right!}</Txt>
            <Txt x={-310} y={30} size={46}>{L.left!}</Txt>
          </g>
          <Marked x={700} y={620} size={66} text={L.turn!} mark={s.idea} />
          <Txt x={960} y={790} size={64}>{L.q!}</Txt>
        </g>
      );
    case 5:
      // لحظة الحديث: ما قبله باهت ساكن، والبطاقة ساكنة كاملة في المنتصف
      return (
        <g>
          <g opacity={0.22}>
            <circle cx={1640} cy={200} r={22} fill={C.ink} />
            <Txt x={1640} y={290} size={44}>{L.alone!}</Txt>
            <Txt x={560} y={220} size={50}>{L.care!}</Txt>
            <Check x={900} y={204} s={1.2} />
          </g>
          <HadithCard x={960} y={540} w={1260} s={s} id={id} />
        </g>
      );
    default:
      return (
        <g>
          <Txt x={960} y={150} size={58}>{`${L.why!}؟`}</Txt>
          <LoopArrow cx={960} cy={500} r={250} w={12} ticks={10} />
          <Txt x={960} y={835} size={46} font="body" weight={700} fill={C.grey}>{L.loop!}</Txt>
          <Marked x={960} y={540} size={150} text={L.idea!} mark={s.idea} />
        </g>
      );
  }
};

// ───────────────────────── «مكتب القارئ بلا يد» (ج) ─────────────────────────
const Sticky: React.FC<{ x: number; y: number; w: number; h: number; rot?: number; text: string; mark?: string; size?: number; id: string; fill?: string }> = ({ x, y, w, h, rot = 0, text, mark, size = 50, id, fill = "#FFFFFF" }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={fill} filter={`url(#${id}-shadow)`} />
    <rect x={-w / 2} y={-h / 2} width={w} height={22} fill="#000" opacity={0.06} />
    <Marked x={0} y={size * 0.35} size={size} text={text} mark={mark} />
  </g>
);
const DeskClock: React.FC<{ x: number; y: number; r: number; id: string }> = ({ x, y, r, id }) => (
  <g filter={`url(#${id}-shadow)`}><circle cx={x} cy={y} r={r + 12} fill={C.ink} /><WallClock x={x} y={y} r={r} /></g>
);
const TallyCard: React.FC<{ x: number; y: number; rot?: number; text: string; id: string }> = ({ x, y, rot = 0, text, id }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-170} y={-110} width={340} height={220} rx={6} fill={C.paper} filter={`url(#${id}-shadow)`} />
    {[0, 1].map((g) => (
      <g key={g} transform={`translate(${-110 + g * 120} -40)`}>
        {[0, 1, 2, 3].map((k) => <line key={k} x1={k * 18} x2={k * 18 + 2} y1={-30} y2={30} stroke={C.ink} strokeWidth={6} strokeLinecap="round" />)}
        <line x1={-10} x2={66} y1={22} y2={-22} stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
      </g>
    ))}
    <Txt x={0} y={78} size={42}>{text}</Txt>
  </g>
);

/** المكتب من أعلى (زاوية «أ» التي طلبها المالك)، بلا يد */
const deskTop = (s: RealScene, id: string): React.ReactNode => {
  const L = s.labels;
  const top = (children: React.ReactNode) => (
    <g>
      <Desk seed={41 + s.scene} x0={0} y0={0} x1={W} y1={H} />
      {children}
      <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`}>
        <polygon points="1180,0 1480,0 900,1080 600,1080" fill="rgba(255,236,196,0.30)" />
        <polygon points="1570,0 1740,0 1160,1080 990,1080" fill="rgba(255,236,196,0.22)" />
      </g>
    </g>
  );
  if (s.scene === 1) return top(<>
    <DeskClock x={1560} y={260} r={110} id={id} />
    <Txt x={1560} y={460} size={44} fill={C.paper}>{L.today!}</Txt>
    <TallyCard x={420} y={300} rot={-6} text={L.many!} id={id} />
    <Sticky x={960} y={560} w={720} h={300} rot={-2} text={L.q!} mark={s.idea} size={86} id={id} />
  </>);
  if (s.scene === 3) return top(<>
    <BookCard x={1500} y={420} s={s} k={1.05} rot={6} id={id} />
    <Marked x={760} y={190} size={70} text={L.three!} mark={s.idea} />
    {[{ x: 1060, t: L.m1! }, { x: 760, t: L.m2! }, { x: 460, t: L.m3! }].map((m, k) => (
      <Sticky key={k} x={m.x} y={420} w={260} h={220} rot={[-3, 2, -1][k]} text={m.t} size={50} id={id} fill={k === 0 ? "#FFFFFF" : "#F4F4F1"} />
    ))}
    <g transform="translate(980 700) rotate(-2)"><rect x={-200} y={-46} width={400} height={84} rx={6} fill={C.ink} filter={`url(#${id}-shadow)`} /><Txt x={0} y={14} size={36} fill={C.paper}>{L.said!}</Txt></g>
    <g transform="translate(520 710) rotate(2)"><rect x={-220} y={-46} width={440} height={84} rx={6} fill={C.paper} stroke={C.hl} strokeWidth={8} filter={`url(#${id}-shadow)`} /><Txt x={0} y={14} size={34}>{L.ours!}</Txt></g>
  </>);
  // المشهد ٥: بطاقة الحديث على المكتب، ولا شيء متحرك قربها
  return top(<>
    <Sticky x={1600} y={720} w={420} h={170} rot={3} text={L.care!} size={42} id={id} />
    <HadithCard x={860} y={440} w={1180} s={s} id={id} tilt={-1.5} />
  </>);
};

/** إسقاط المكتب بزاوية ثلاثة أرباع: X عرضي، وz عمق (١٫٨ قريب … ٥ آخر المكتب) */
const YH = 160, KK = 1100;
export const proj = (X: number, z: number) => ({ x: 960 + X / z, y: YH + KK / z, s: 1.6 / z });
export const OnDesk: React.FC<{ X: number; z: number; rot?: number; id: string; children: React.ReactNode; stand?: boolean }> = ({ X, z, rot = 0, id, children, stand }) => {
  const p = proj(X, z);
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${p.s} ${stand ? p.s : p.s * 0.62}) rotate(${rot})`} filter={z > 3 ? `url(#${id}-far)` : undefined}>
      {children}
    </g>
  );
};
const deskThreeQuarter = (s: RealScene, id: string): React.ReactNode => {
  const L = s.labels;
  const back = proj(0, 5).y;
  const seams = Array.from({ length: 15 }, (_, k) => -5600 + k * 800);
  const desk = (
    <g>
      {/* الحائط والشباك خلف المكتب */}
      <rect width={W} height={back} fill="#DCD5C8" />
      <rect x={1240} y={30} width={420} height={back - 80} rx={8} fill="#FFF6DE" />
      <path d={`M1450 30 L1450 ${back - 50} M1240 ${(back - 50) / 2 + 15} L1660 ${(back - 50) / 2 + 15}`} stroke="#CFC8BB" strokeWidth={10} />
      <rect x={0} y={back - 12} width={W} height={14} fill="#7C5A3A" />
      <polygon points={`0,${back} ${W},${back} ${W},${H} 0,${H}`} fill="#B98A5E" />
      {seams.map((X, k) => { const a = proj(X, 5), b = proj(X, 1.1); return <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(92,56,26,0.28)" strokeWidth={2.5} />; })}
      {seams.map((X, k) => [0.3, 0.55, 0.8].map((f, j) => { const xx = X + 800 * f, a = proj(xx, 5), b = proj(xx + (j - 1) * 60, 1.1); return <path key={`w${k}-${j}`} d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2 + (j - 1) * 14} ${(a.y + b.y) / 2} ${b.x} ${b.y}`} stroke="rgba(92,56,26,0.12)" strokeWidth={1.4} fill="none" />; }))}
      {/* على الحافة الخلفية: كتب واقفة ومصباح مكتب (بعيدة، بعمق ميدان) */}
      <g filter={`url(#${id}-far)`}>
        {/* في المشهد ٤ مكانها لكلمة «ويسارًا» فوق ورق الشغل، فلا كتب */}
        <g transform={`translate(${proj(-2700, 4.6).x} ${proj(-2700, 4.6).y})`} opacity={s.scene === 4 ? 0 : 1}>
          {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={k * 30} y={-130 + (k % 2) * 14} width={26} height={130 - (k % 2) * 14} fill={["#1A1A1A", "#D8D1C4", "#4A453E", "#F2EEE6", "#7A7268"][k]} />)}
        </g>
        <g transform={`translate(${proj(2400, 4.7).x} ${proj(2400, 4.7).y})`}>
          <ellipse cx={0} cy={0} rx={50} ry={10} fill={C.ink} />
          <path d="M0 0 L-30 -110 L30 -170" stroke={C.ink} strokeWidth={9} fill="none" strokeLinecap="round" />
          <path d="M10 -190 L70 -150 L40 -120 Z" fill={C.ink} />
        </g>
      </g>
      <rect x={0} y={back} width={W} height={120} fill="#3A2410" opacity={0.18} />
    </g>
  );
  const light = (
    <g style={{ mixBlendMode: "screen" }} filter={`url(#${id}-soft)`}>
      <polygon points={`1260,${back} 1640,${back} 1300,${H} 700,${H}`} fill="rgba(255,236,196,0.32)" />
    </g>
  );
  let items: React.ReactNode;
  if (s.scene === 2) {
    const cards = [{ X: 1500, z: 2.1, t: L.s1! }, { X: 1250, z: 2.9, t: L.s2! }, { X: 1050, z: 3.7, t: L.s3! }, { X: 880, z: 4.5, t: L.s4! }];
    items = <>
      {cards.slice().reverse().map((c, k) => (
        <OnDesk key={k} X={c.X} z={c.z} id={id} rot={-4}>
          <rect x={-170} y={-110} width={340} height={220} rx={6} fill={C.paper} filter={`url(#${id}-shadow)`} />
          <Txt x={20} y={18} size={54}>{c.t}</Txt>
          <Check x={-120} y={6} s={1.4} />
        </OnDesk>
      ))}
      {/* البطاقة الباب واقفة ومنفتحة، والضوء يعبر منها */}
      <OnDesk X={-700} z={2.3} id={id} stand>
        <rect x={-150} y={-420} width={300} height={420} rx={10} fill="#FFF6DE" />
        <path d="M-150 -420 L-30 -380 L-30 30 L-150 0 Z" fill={C.ink} />
        <rect x={-170} y={-500} width={340} height={70} rx={8} fill={C.hl} stroke={C.ink} strokeWidth={4} />
        <Txt x={0} y={-450} size={48}>{L.door!}</Txt>
      </OnDesk>
      <polygon points={`${proj(-700, 2.3).x - 40},${proj(-700, 2.3).y} ${proj(-700, 2.3).x + 70},${proj(-700, 2.3).y} ${proj(-300, 1.5).x},${proj(-300, 1.5).y} ${proj(-1300, 1.5).x},${proj(-1300, 1.5).y}`} fill="#FFF3D6" opacity={0.4} />
      <Txt x={proj(-700, 2.3).x} y={proj(-700, 2.3).y + 90} size={44} fill={C.paper}>{L.cross!}</Txt>
    </>;
  } else if (s.scene === 4) {
    const letter = proj(0, 2.1), phone = proj(1500, 2.5), papers = proj(-1650, 2.7);
    items = <>
      <g transform="translate(560 150) rotate(-2)">
        <rect x={-300} y={-62} width={600} height={124} fill={C.paper} filter={`url(#${id}-shadow)`} />
        <circle cx={0} cy={-46} r={9} fill={C.alert} />
        <Txt x={0} y={20} size={46}>{L.q!}</Txt>
      </g>
      <OnDesk X={-1650} z={2.7} id={id} rot={8}>
        {[0, 1, 2].map((k) => <rect key={k} x={-200 + k * 26} y={-140 + k * 18} width={400} height={280} fill={k === 2 ? C.paper : "#EEEAE2"} filter={`url(#${id}-shadow)`} />)}
        {[0, 1, 2, 3].map((k) => <line key={k} x1={-120} x2={180} y1={-60 + k * 40} y2={-60 + k * 40} stroke={C.grey} strokeWidth={6} />)}
      </OnDesk>
      <OnDesk X={1500} z={2.5} id={id} rot={-12}>
        <rect x={-90} y={-170} width={180} height={340} rx={26} fill={C.ink} filter={`url(#${id}-shadow)`} />
        <rect x={-74} y={-146} width={148} height={292} rx={14} fill="#F4F4F1" />
        <circle cx={0} cy={-40} r={30} fill={C.alert} opacity={0.9} />
      </OnDesk>
      {[1, 2].map((k) => <path key={k} d={`M${phone.x - 70 - k * 18} ${phone.y - 70 - k * 14} q-14 30 0 60 M${phone.x + 70 + k * 18} ${phone.y - 70 - k * 14} q14 30 0 60`} stroke={C.ink} strokeWidth={4} fill="none" opacity={0.6} />)}
      <OnDesk X={0} z={2.1} id={id} rot={-2}>
        <rect x={-300} y={-200} width={600} height={400} rx={6} fill={C.paper} filter={`url(#${id}-shadow)`} />
        {[0, 1, 2, 3, 4].map((k) => <line key={k} x1={-220} x2={220 - (k % 2) * 60} y1={-110 + k * 48} y2={-110 + k * 48} stroke="#BDB5A7" strokeWidth={8} strokeLinecap="round" />)}
        <circle cx={0} cy={150} r={46} fill="#7D2A20" /><circle cx={0} cy={150} r={30} fill="none" stroke="#5A1D16" strokeWidth={5} />
      </OnDesk>
      <Txt x={letter.x} y={letter.y + 150} size={50}>{L.speaks!}</Txt>
      <path d={`M${letter.x + 200} ${letter.y - 40} C${letter.x + 380} ${letter.y - 160} ${phone.x - 260} ${phone.y - 200} ${phone.x - 90} ${phone.y - 150}`} stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="14 12" />
      <path d={`M${phone.x - 118} ${phone.y - 170} L${phone.x - 88} ${phone.y - 150} L${phone.x - 122} ${phone.y - 134}`} stroke={C.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
      <path d={`M${letter.x - 200} ${letter.y - 40} C${letter.x - 380} ${letter.y - 160} ${papers.x + 260} ${papers.y - 200} ${papers.x + 110} ${papers.y - 140}`} stroke={C.ink} strokeWidth={5} fill="none" strokeDasharray="14 12" />
      <path d={`M${papers.x + 138} ${papers.y - 162} L${papers.x + 108} ${papers.y - 140} L${papers.x + 142} ${papers.y - 124}`} stroke={C.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Marked x={phone.x} y={phone.y - 220} size={56} text={L.right!} />
      <Marked x={papers.x + 40} y={papers.y - 200} size={56} text={L.left!} />
      <Marked x={letter.x} y={letter.y - 230} size={72} text={L.turn!} mark={s.idea} />
    </>;
  } else {
    // المشهد ٦: الكتاب مفتوح، وكارت الحلقة الدائرية، والورقة اللاصقة «إنها حوار»
    items = <>
      <OnDesk X={-300} z={3.4} id={id} rot={3}>
        <path d="M-420 -260 Q-210 -300 0 -250 Q210 -300 420 -260 L420 260 Q210 220 0 270 Q-210 220 -420 260 Z" fill={C.paper} filter={`url(#${id}-shadow)`} />
        <line x1={0} x2={0} y1={-250} y2={270} stroke="#BDB5A7" strokeWidth={4} />
        {Array.from({ length: 8 }, (_, k) => <g key={k}><line x1={40} x2={370} y1={-190 + k * 56} y2={-190 + k * 56} stroke="#C9C1B2" strokeWidth={8} strokeLinecap="round" /><line x1={-370} x2={-40} y1={-190 + k * 56} y2={-190 + k * 56} stroke="#C9C1B2" strokeWidth={8} strokeLinecap="round" /></g>)}
        <rect x={-30} y={-260} width={26} height={600} fill={C.hl} opacity={0.95} />
      </OnDesk>
      <OnDesk X={1300} z={2.5} id={id} rot={-6}>
        <rect x={-220} y={-160} width={440} height={320} rx={6} fill={C.paper} filter={`url(#${id}-shadow)`} />
        <LoopArrow cx={0} cy={-20} r={90} w={9} ticks={6} />
        <Txt x={0} y={130} size={40}>{L.loop!}</Txt>
      </OnDesk>
      <OnDesk X={-200} z={1.95} id={id} rot={-2} stand>
        <rect x={-330} y={-120} width={660} height={240} fill={C.paper} filter={`url(#${id}-shadow)`} />
        <rect x={-330} y={-120} width={660} height={22} fill="#000" opacity={0.06} />
        <Marked x={0} y={36} size={104} text={L.idea!} mark={s.idea} />
      </OnDesk>
    </>;
  }
  return <g>{desk}{items}{light}</g>;
};

const deskC = (s: RealScene, id: string) => (s.deskAngle === "top" ? deskTop(s, id) : deskThreeQuarter(s, id));

export type RealScenesBoardProps = { scene: number; variant: RealVariant };

export const RealScenesBoard: React.FC<RealScenesBoardProps> = ({ scene, variant }) => {
  const ready = useBrandFonts();
  const s = REAL_SCENES[scene - 1];
  const id = `rs${scene}${variant}`;
  const fontVars = { "--bal-heading": "'Lalezar'", "--bal-body": "'Tajawal'", "--bal-wordmark": "'Lalezar'" } as React.CSSProperties;
  const body = useMemo(() => {
    if (!s) return null;
    if (variant === "a") return placeA(s, id);
    if (variant === "b") return <g><rect width={W} height={H} fill={C.paper} /><Grid />{infoB(s, id)}</g>;
    return deskC(s, id);
  }, [s, variant, id]);
  if (!ready || !s) return <AbsoluteFill style={{ background: C.paper }} />;
  return (
    <AbsoluteFill style={{ background: C.paper, direction: "rtl", ...fontVars }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs id={id} />
        {body}
        <rect width={W} height={H} filter={`url(#${id}-grain)`} opacity={0.35} />
        <rect width={W} height={H} fill={`url(#${id}-vig)`} />
      </svg>
      <Caption text={s.caption} />
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const REAL_STILLS = REAL_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as RealScenesBoardProps }));
