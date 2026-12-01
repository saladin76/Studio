/**
 * لوحات ستوري بورد «شخصيات بالإسلام المشبعة» (D278، قاعدة D228) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 * لا يُسجَّل في sceneCatalog ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247)، والماك لا يرندر.
 * ضوابط D248 في الرسم: الشخصيات من Figure.tsx (بلا ملامح من الأصل، لباس ساتر، ألوان نهار)، ولا شخصية في مشهد
 * الحديث (٣) ولا مشهد الآية (٦)، ولا عنصر بجوار نص الآية، ولا موجات صوت للأذان (المئذنة مكان وحده).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { FINISH_AR, FINISH_NAME, HADITH_LINES, HADITH_NARRATOR, HADITH_SOURCE, KAHF_28_LINES, SAT_BOARDS, satRole, satScene, type SatBoard } from "./boards";
import { DIM, Figure, LEGS, Paint, ellipse, hipHeight, smoothClosed, type Carry, type Pose, type V2 } from "./Figure";
import { FRIEND_OUTFITS, OUTFITS, SMITH_OUTFIT, WORLD, skin, type Finish, type Outfit, type Ramp, type RoleKey, type World } from "./palette";

const W = 1920, H = 1080;
/** أسماء الخطوط صريحة (لا var(...)): القياس بـcanvas يرفض var فيرجع إلى خط بديل ويخطئ العرض (خطأ شريط الترجمة في ستوري بورد D248) */
const FONT = { head: "'El Messiri', serif", body: "'IBM Plex Sans Arabic', sans-serif", hadith: "'Amiri', serif", quran: "'Amiri Quran', 'Amiri', serif" } as const;

let ctx: CanvasRenderingContext2D | null = null;
const measure = (text: string, size: number, family: string, weight = 500) => {
  if (typeof document === "undefined") return text.length * size * 0.52;
  ctx = ctx ?? document.createElement("canvas").getContext("2d");
  if (!ctx) return text.length * size * 0.52;
  ctx.font = `${weight} ${size}px ${family}`;
  return ctx.measureText(text).width;
};
/** أكبر مقاس يدخل في العرض، بهامش أمان ٨٪ */
const fit = (text: string, size: number, family: string, max: number, weight = 500) => {
  const w = measure(text, size, family, weight) * 1.08;
  return w > max ? Math.floor((size * max) / w) : size;
};

type C = { f: Finish; w: World; uid: string };
const P = (c: C, id: string, d: string, r: Ramp, s = 9, children?: React.ReactNode) => (
  <Paint id={`${c.uid}-${id}`} d={d} r={r} f={c.f} ink={c.w.ink} s={s} big line={3}>{children}</Paint>
);
const rect = (x: number, y: number, w: number, h: number, r = 0) =>
  r ? `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
    : `M${x} ${y} H${x + w} V${y + h} H${x} Z`;

// ───────────────────────── المرشحات ─────────────────────────
const Defs: React.FC<{ f: Finish }> = ({ f }) => (
  <defs>
    <filter id="sat-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.25" /></filter>
    <filter id="sat-soft-lg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
    <filter id="sat-card" x="-10%" y="-10%" width="125%" height="135%"><feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#4A2A10" floodOpacity="0.22" /></filter>
    {f === "b" ? (
      <>
        <filter id="sat-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="5" />
          <feColorMatrix values="0 0 0 0 0.32  0 0 0 0 0.2  0 0 0 0 0.08  0 0 0 0.11 0" />
        </filter>
        <filter id="sat-paper" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="9" />
          <feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.3  0 0 0 0 0.12  0 0 0 0.09 0" />
        </filter>
      </>
    ) : null}
  </defs>
);

// ───────────────────────── عناصر المكان ─────────────────────────
const Sky: React.FC<C & { h: number }> = ({ w, uid, h }) => (
  <g>
    <defs>
      <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={w.sky[0]} />
        <stop offset="1" stopColor={w.sky[1]} />
      </linearGradient>
    </defs>
    <rect x={0} y={0} width={W} height={h} fill={`url(#${uid}-sky)`} />
  </g>
);

const Sun: React.FC<C & { x: number; y: number }> = ({ w, x, y }) => (
  <g>
    <circle cx={x} cy={y} r={130} fill={w.sun} opacity={0.22} />
    <circle cx={x} cy={y} r={78} fill={w.sun} opacity={0.45} />
    <circle cx={x} cy={y} r={56} fill={w.sun} />
  </g>
);

const Cloud: React.FC<{ x: number; y: number; k?: number; color: string }> = ({ x, y, k = 1, color }) => (
  <path d={`M${x} ${y} c${-10 * k} ${-36 * k} ${50 * k} ${-50 * k} ${64 * k} ${-22 * k} c${16 * k} ${-38 * k} ${86 * k} ${-30 * k} ${82 * k} ${12 * k} c${40 * k} ${-4 * k} ${52 * k} ${40 * k} ${16 * k} ${48 * k} H${x - 6 * k} c${-34 * k} ${0} ${-38 * k} ${-36 * k} ${-10 * k} ${-38 * k} Z`} fill={color} opacity={0.9} />
);

/** أفق مدينة نهارًا، ومسجد بقبة ومئذنة (مكان وحده، بلا أي رمز صوت) */
const Skyline: React.FC<C & { base: number; minaretX: number; k?: number }> = (c) => {
  const { w, base, minaretX: mx, k = 1 } = c;
  const bldg: [number, number, number, Ramp][] = [
    [0, 150, 170, w.cream], [150, 120, 120, w.gold], [270, 180, 200, w.rose], [450, 140, 140, w.cream], [590, 200, 110, w.turq],
    [790, 130, 190, w.gold], [920, 170, 130, w.cream], [1520, 160, 170, w.rose], [1680, 120, 120, w.gold], [1800, 140, 190, w.cream],
  ];
  return (
    <g opacity={0.92}>
      {bldg.map(([x, bw, bh, r], i) => (
        <g key={i}>
          <rect x={x} y={base - bh} width={bw} height={bh} fill={r.light} />
          <rect x={x + bw * 0.62} y={base - bh} width={bw * 0.38} height={bh} fill={r.base} opacity={0.35} />
          {Array.from({ length: Math.floor(bh / 46) }, (_, j) => (
            <rect key={j} x={x + 18} y={base - bh + 22 + j * 46} width={bw - 36} height={14} rx={4} fill={r.shade} opacity={0.28} />
          ))}
        </g>
      ))}
      {/* المسجد: جدار، قبة، مئذنة بشرفة */}
      <g transform={`translate(${mx} ${base}) scale(${k})`}>
        {P(c, "mosque", rect(-260, -150, 300, 150, 6), w.cream, 8)}
        {P(c, "dome", `M-200 -150 C-200 -250 -20 -250 -20 -150 Z`, w.emerald, 10)}
        <rect x={-114} y={-276} width={8} height={30} rx={3} fill={w.gold.base} />
        {P(c, "minaret", rect(40, -380, 44, 380, 6), w.cream, 7)}
        {P(c, "balcony", rect(28, -300, 68, 16, 5), w.gold, 4)}
        {P(c, "mtop", `M40 -380 L62 -440 L84 -380 Z`, w.emerald, 5)}
        {[-230, -170, -110, -50].map((x) => <path key={x} d={`M${x} -40 V-90 Q${x + 18} -112 ${x + 36} -90 V-40 Z`} fill={w.turq.shade} opacity={0.55} />)}
      </g>
    </g>
  );
};

const Floor: React.FC<C & { y: number; tiles?: boolean }> = ({ w, y, tiles = true }) => (
  <g>
    <rect x={0} y={y} width={W} height={H - y} fill={w.floor} />
    {tiles ? (
      <g stroke={w.floorLine} strokeWidth={3} opacity={0.6}>
        {[0.12, 0.3, 0.55, 0.85].map((t) => <line key={t} x1={0} x2={W} y1={y + (H - y) * t} y2={y + (H - y) * t} />)}
        {Array.from({ length: 13 }, (_, i) => { const x = -480 + i * 240; return <line key={i} x1={960 + (x - 960) * 0.45} y1={y} x2={x} y2={H} />; })}
      </g>
    ) : null}
  </g>
);

const Awning: React.FC<C & { y?: number; a: Ramp; b: Ramp; x0?: number; x1?: number }> = ({ y = 0, a, b, x0 = 0, x1 = W }) => {
  const n = Math.round((x1 - x0) / 96);
  const sw = (x1 - x0) / n;
  return (
    <g>
      <rect x={x0} y={y} width={x1 - x0} height={64} fill={a.base} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <rect x={x0 + i * sw} y={y} width={sw / 2} height={64} fill={b.base} />
          <path d={`M${x0 + i * sw} ${y + 64} h${sw / 2} q${-sw / 4} ${40} ${-sw / 2} 0 Z`} fill={b.base} />
          <path d={`M${x0 + i * sw + sw / 2} ${y + 64} h${sw / 2} q${-sw / 4} ${40} ${-sw / 2} 0 Z`} fill={a.base} />
        </g>
      ))}
      <rect x={x0} y={y + 56} width={x1 - x0} height={8} fill={a.shade} opacity={0.5} />
    </g>
  );
};

const Bush: React.FC<C & { x: number; y: number; k?: number; id: string }> = (c) => {
  const { x, y, k = 1, w } = c;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      {P(c, `${c.id}-pot`, `M-46 -70 H46 L36 0 H-36 Z`, w.copper, 6)}
      {P(c, `${c.id}-leaf`, smoothClosed([[-70, -76], [-60, -140], [-10, -176], [44, -160], [74, -110], [60, -74]], 1), { ...w.emerald, base: w.emerald.light, shade: w.emerald.base }, 10)}
    </g>
  );
};

/** كرسي جانبي: المقعد عند seatY، والظهر خلف الجالس (عكس اتجاهه) */
const Chair: React.FC<C & { x: number; seatY: number; ground: number; facing: 1 | -1; id: string; r: Ramp; k?: number }> = (c) => {
  const { x, seatY, ground, facing, r, k = 1 } = c;
  const bx = x - facing * 34 * k;
  return (
    <g>
      {P(c, `${c.id}-back`, rect(Math.min(bx, bx - facing * 10 * k), seatY - 150 * k, 10 * k, 150 * k, 4), r, 3)}
      {P(c, `${c.id}-leg1`, rect(bx - 4 * k, seatY, 9 * k, ground - seatY, 3), r, 3)}
      {P(c, `${c.id}-leg2`, rect(x + facing * 30 * k - 4 * k, seatY, 9 * k, ground - seatY, 3), r, 3)}
      {P(c, `${c.id}-seat`, rect(x - 46 * k, seatY - 6, 92 * k, 16 * k, 6), r, 4)}
      {P(c, `${c.id}-rail`, rect(Math.min(bx, bx - facing * 10 * k) - (facing > 0 ? 0 : 0), seatY - 150 * k, 10 * k, 12 * k, 4), r, 2)}
    </g>
  );
};

const CafeTable: React.FC<C & { cx: number; top: number; ground: number; rx: number; id: string; tea?: boolean }> = (c) => {
  const { cx, top, ground, rx, w, tea = true } = c;
  const amber: Ramp = { base: "#E9A23B", shade: "#B86A1E", deep: "#7A4012", light: "#F7CE7A", token: "neutral" };
  return (
    <g>
      {P(c, `${c.id}-ped`, rect(cx - 10, top + 10, 20, ground - top - 14, 4), w.copper, 4)}
      {P(c, `${c.id}-base`, ellipse(cx, ground - 6, 60, 9), w.copper, 4)}
      {P(c, `${c.id}-top`, ellipse(cx, top, rx, 22), w.copper, 8)}
      <path d={ellipse(cx, top - 3, rx - 10, 15)} fill={w.copper.light} opacity={0.45} />
      {tea ? (
        <g>
          {[-70, 64].map((dx) => <g key={dx}>{P(c, `${c.id}-g${dx}`, `M${cx + dx - 9} ${top - 34} H${cx + dx + 9} C${cx + dx + 5} ${top - 22} ${cx + dx + 8} ${top - 12} ${cx + dx + 6} ${top - 4} H${cx + dx - 6} C${cx + dx - 8} ${top - 12} ${cx + dx - 5} ${top - 22} ${cx + dx - 9} ${top - 34} Z`, amber, 2)}</g>)}
          {P(c, `${c.id}-pot`, `M${cx - 26} ${top - 6} C${cx - 34} ${top - 40} ${cx + 34} ${top - 40} ${cx + 26} ${top - 6} Z`, w.turq, 4)}
          <path d={`M${cx + 24} ${top - 26} q24 -6 30 -22`} stroke={w.turq.shade} strokeWidth={6} fill="none" strokeLinecap="round" />
          <circle cx={cx} cy={top - 38} r={6} fill={w.turq.shade} />
        </g>
      ) : null}
    </g>
  );
};

const Window: React.FC<C & { x: number; y: number; w2: number; h2: number; id: string }> = (c) => {
  const { x, y, w2, h2, w, uid } = c;
  return (
    <g>
      <path d={`M${x + 20} ${y + h2} L${x + w2 - 20} ${y + h2} L${x + w2 + 140} ${y + h2 + 330} L${x + 120} ${y + h2 + 330} Z`} fill="#FFFBEA" opacity={0.35} />
      {P(c, `${c.id}-frame`, rect(x - 20, y - 20, w2 + 40, h2 + 40, c.f === "a" ? 18 : 6), w.cream, 8)}
      <defs>
        <linearGradient id={`${uid}-${c.id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={w.turq.light} /><stop offset="1" stopColor={w.cream.base} /></linearGradient>
      </defs>
      <rect x={x} y={y} width={w2} height={h2} rx={c.f === "a" ? 10 : 2} fill={`url(#${uid}-${c.id}-sky)`} />
      <circle cx={x + w2 * 0.7} cy={y + h2 * 0.3} r={h2 * 0.11} fill={w.sun} />
      <path d={`M${x} ${y + h2 * 0.78} Q${x + w2 * 0.3} ${y + h2 * 0.6} ${x + w2 * 0.55} ${y + h2 * 0.74} T${x + w2} ${y + h2 * 0.7} V${y + h2} H${x} Z`} fill={w.emerald.light} />
      <rect x={x + w2 / 2 - 7} y={y} width={14} height={h2} fill={w.cream.base} />
      <rect x={x} y={y + h2 * 0.46} width={w2} height={12} fill={w.cream.base} />
      {c.f === "c" ? <rect x={x} y={y} width={w2} height={h2} fill="none" stroke={w.ink} strokeWidth={3} /> : null}
    </g>
  );
};

const Clock: React.FC<C & { x: number; y: number; r: number; h: number; m: number; id: string }> = (c) => {
  const { x, y, r, h, m, w } = c;
  const ha = ((h % 12) + m / 60) * 30, ma = m * 6;
  const hand = (a: number, len: number, wd: number) => <line x1={x} y1={y} x2={x + Math.sin((a * Math.PI) / 180) * len} y2={y - Math.cos((a * Math.PI) / 180) * len} stroke={w.ink} strokeWidth={wd} strokeLinecap="round" />;
  return (
    <g>
      {P(c, `${c.id}-rim`, ellipse(x, y, r, r), w.copper, 5)}
      <circle cx={x} cy={y} r={r * 0.84} fill={w.cream.base} />
      {Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return <line key={i} x1={x + Math.sin(a) * r * 0.7} y1={y - Math.cos(a) * r * 0.7} x2={x + Math.sin(a) * r * 0.78} y2={y - Math.cos(a) * r * 0.78} stroke={w.ink} strokeWidth={i % 3 === 0 ? 4 : 2} />; })}
      {hand(ha, r * 0.42, 6)}
      {hand(ma, r * 0.62, 4)}
      <circle cx={x} cy={y} r={5} fill={w.rose.base} />
    </g>
  );
};

/** خيط رائحة (ذهبي) أو دخان (رمادي): منحنى ناعم بعرض يقل */
const Wisp: React.FC<{ d: string; color: string; w?: number; o?: number }> = ({ d, color, w = 10, o = 0.75 }) => (
  <g fill="none" strokeLinecap="round">
    <path d={d} stroke={color} strokeWidth={w} opacity={o * 0.35} />
    <path d={d} stroke={color} strokeWidth={w * 0.45} opacity={o} />
  </g>
);

const Caption: React.FC<{ text: string; w: World }> = ({ text, w }) => {
  const max = 1640;
  const fs = fit(text, 40, FONT.body, max - 80, 600);
  const tw = Math.min(max, measure(text, fs, FONT.body, 600) * 1.08 + 90);
  return (
    <g>
      <rect x={W / 2 - tw / 2} y={952} width={tw} height={fs + 40} rx={20} fill={w.cream.base} opacity={0.94} />
      <text x={W / 2} y={952 + 20 + fs * 0.8} direction="rtl" textAnchor="middle" style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: fs, fill: w.text }}>{text}</text>
    </g>
  );
};

// ───────────────────────── الشخصيات في المشهد ─────────────────────────
type Fig = { id: string; role: RoleKey; o: Outfit; pose: Pose; x: number; facing: 1 | -1; carry?: Carry; apron?: boolean; opacity?: number };
const person = (c: C, g: number, s: number, q: Fig) => (
  <Figure key={q.id} id={`${c.uid}-${q.id}`} role={q.role} outfit={q.o} f={c.f} pose={q.pose} x={q.x} y={g} s={s} facing={q.facing} ink={c.w.ink} carry={q.carry} apron={q.apron} opacity={q.opacity} shadow={c.w.floorLine} />
);
/** ارتفاع مقعد الجالس بالبكسل */
const seatY = (g: number, s: number, role: RoleKey) => g - (hipHeight(role, LEGS.sit) - 5) * s;

const SIT: Pose = { lean: 4, head: 4, near: [12, 46], far: [8, 50], legs: LEGS.sit };
const RISE: Pose = { lean: 18, head: -6, near: [18, 24], far: [-8, 18], legs: LEGS.rise };

// ───────────────────────── المشهد ١: الخطاف ─────────────────────────
const Terrace: React.FC<C & { g: number; minaretX: number; k?: number; horizon?: number }> = (c) => {
  const hz = c.horizon ?? 600;
  return (
    <g>
      <Sky {...c} h={hz} />
      <Sun {...c} x={290} y={170} />
      <Cloud x={620} y={150} color={c.w.cream.base} />
      <Cloud x={1500} y={110} k={0.8} color={c.w.cream.base} />
      <Skyline {...c} base={hz} minaretX={c.minaretX} k={c.k} />
      {P(c, "parapet", rect(0, hz - 12, W, 70), c.w.cream, 8)}
      <rect x={0} y={hz - 22} width={W} height={14} fill={c.w.copper.base} />
      <Floor {...c} y={hz + 58} />
      <Awning {...c} a={c.w.rose} b={c.w.cream} />
    </g>
  );
};

const Scene1: React.FC<C> = (c) => {
  const { f } = c;
  const fr = FRIEND_OUTFITS[f];
  const hero = OUTFITS[f].young;
  if (f === "b") {
    const g = 1010, s = 3.3;
    return (
      <g>
        <Terrace {...c} g={g} minaretX={1060} k={1.05} horizon={620} />
        <Bush {...c} id="bush1" x={150} y={700} k={1.1} />
        <Chair {...c} id="ch1" x={430} seatY={seatY(g, s, "young")} ground={g} facing={1} r={c.w.emerald} k={1.3} />
        {person(c, g, s, { id: "friend", role: "young", o: fr[0], x: 430, facing: 1, pose: { ...SIT, lean: 8, near: [64, 24], nearHand: "open" } })}
        <CafeTable {...c} id="tbl" cx={760} top={g - 66 * s} ground={g} rx={190} />
        <Chair {...c} id="ch2" x={1200} seatY={seatY(g, s, "young")} ground={g} facing={1} r={c.w.emerald} k={1.3} />
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1290, facing: 1, pose: RISE })}
      </g>
    );
  }
  const g = 905, s = 2.5;
  const heroPose: Pose = f === "c" ? { lean: 2, head: 14, near: [40, 0], far: [-4, 10], legs: LEGS.stand } : RISE;
  return (
    <g>
      <Terrace {...c} g={g} minaretX={f === "c" ? 1500 : 1430} />
      <Bush {...c} id="bush1" x={110} y={658} />
      <Bush {...c} id="bush2" x={1830} y={658} k={0.9} />
      <Chair {...c} id="ch1" x={640} seatY={seatY(g, s, "young")} ground={g} facing={1} r={c.w.emerald} />
      {person(c, g, s, { id: "friend1", role: "young", o: fr[0], x: 640, facing: 1, pose: { ...SIT, lean: 8, near: [64, 24], nearHand: "open" } })}
      <Chair {...c} id="ch2" x={1150} seatY={seatY(g, s, "young")} ground={g} facing={-1} r={c.w.emerald} />
      {person(c, g, s, { id: "friend2", role: "young", o: fr[1], x: 1150, facing: -1, pose: { ...SIT, head: 8, near: [10, 120] }, carry: "tea" })}
      <CafeTable {...c} id="tbl" cx={900} top={g - 66 * s} ground={g} rx={150} />
      {f === "c" ? (
        <>
          <Chair {...c} id="ch3" x={1330} seatY={seatY(g, s, "young")} ground={g} facing={-1} r={c.w.emerald} />
          {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1440, facing: -1, pose: heroPose })}
        </>
      ) : (
        <>
          <Chair {...c} id="ch3" x={1340} seatY={seatY(g, s, "young")} ground={g} facing={1} r={c.w.emerald} />
          {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1420, facing: 1, pose: RISE })}
        </>
      )}
    </g>
  );
};

// ───────────────────────── المشهد ٢: كيف صارت عادة ─────────────────────────
const Room: React.FC<C & { g: number; windowX?: number }> = (c) => (
  <g>
    <rect x={0} y={0} width={W} height={c.g} fill={c.w.wall} />
    <rect x={0} y={c.g - 120} width={W} height={120} fill={c.w.wallShade} opacity={0.6} />
    <rect x={0} y={c.g - 132} width={W} height={12} fill={c.w.copper.light} />
    <Floor {...c} y={c.g} tiles={false} />
    <rect x={0} y={c.g} width={W} height={10} fill={c.w.copper.base} opacity={0.5} />
    {c.windowX !== undefined ? <Window {...c} id="win" x={c.windowX} y={170} w2={300} h2={320} /> : null}
  </g>
);

const Sofa: React.FC<C & { x: number; g: number; wd: number; id: string; s: number }> = (c) => {
  const { x, g, wd, w, s } = c;
  const seat = seatY(g, s, "young");
  return (
    <g>
      {P(c, `${c.id}-back`, rect(x - wd / 2, seat - 190, wd, 200, 40), w.turq, 12)}
      {P(c, `${c.id}-seat`, rect(x - wd / 2 - 20, seat - 10, wd + 40, 70, 26), { ...w.turq, base: w.turq.light, shade: w.turq.base }, 10)}
      {P(c, `${c.id}-armL`, rect(x - wd / 2 - 50, seat - 70, 70, 130, 30), w.turq, 8)}
      {P(c, `${c.id}-armR`, rect(x + wd / 2 - 20, seat - 70, 70, 130, 30), w.turq, 8)}
      <rect x={x - wd / 2} y={seat + 60} width={16} height={g - seat - 60} fill={w.copper.shade} />
      <rect x={x + wd / 2 - 16} y={seat + 60} width={16} height={g - seat - 60} fill={w.copper.shade} />
    </g>
  );
};

const Calendar: React.FC<C & { x: number; y: number }> = (c) => {
  const { x, y, w } = c;
  return (
    <g>
      {[2, 1, 0].map((i) => (
        <g key={i} transform={`translate(${x + i * 14} ${y + i * 10}) rotate(${(i - 1) * 3})`}>
          {P(c, `cal${i}`, rect(-110, 0, 220, 250, 10), w.cream, 6)}
          <rect x={-110} y={0} width={220} height={56} rx={10} fill={i === 0 ? w.rose.base : w.rose.light} />
          {i === 0 ? Array.from({ length: 20 }, (_, j) => (
            <rect key={j} x={-90 + (j % 5) * 38} y={76 + Math.floor(j / 5) * 40} width={26} height={24} rx={5} fill={j < 13 ? w.gold.light : w.cream.shade} opacity={0.85} />
          )) : null}
        </g>
      ))}
      <circle cx={x} cy={y - 12} r={9} fill={w.copper.base} />
    </g>
  );
};

const Scene2: React.FC<C> = (c) => {
  const { f, w } = c;
  const hero = OUTFITS[f].young;
  const fr = FRIEND_OUTFITS[f];
  if (f === "a") {
    const times: [number, number][] = [[1, 5], [1, 35], [2, 15]];
    return (
      <g>
        <rect x={0} y={0} width={W} height={H} fill={w.wall} />
        <circle cx={260} cy={140} r={300} fill={w.gold.light} opacity={0.35} />
        <circle cx={1700} cy={900} r={340} fill={w.turq.light} opacity={0.3} />
        {times.map(([hh, mm], i) => {
          const px = 110 + i * 590, py = 150, pw = 520, ph = 700;
          const g = py + ph - 46, s = 1.95;
          const cid = `p${i}`;
          return (
            <g key={i}>
              <defs><clipPath id={`${c.uid}-${cid}`}><rect x={px} y={py} width={pw} height={ph} rx={28} /></clipPath></defs>
              <rect x={px + 10} y={py + 14} width={pw} height={ph} rx={28} fill={w.copper.shade} opacity={0.18} />
              <g clipPath={`url(#${c.uid}-${cid})`}>
                <rect x={px} y={py} width={pw} height={ph} fill={w.sky[1]} />
                <rect x={px} y={py + ph - 250} width={pw} height={250} fill={w.floor} />
                <rect x={px} y={py + ph - 262} width={pw} height={14} fill={w.copper.base} />
                <Chair {...c} id={`${cid}-c1`} x={px + 110} seatY={seatY(g, s, "young")} ground={g} facing={1} r={w.emerald} k={0.8} />
                {person(c, g, s, { id: `${cid}-hero`, role: "young", o: hero, x: px + 110, facing: 1, pose: { ...SIT, near: [40, 60], lean: 2 + i * 3, head: 4 + i * 2 } })}
                <Chair {...c} id={`${cid}-c2`} x={px + 410} seatY={seatY(g, s, "young")} ground={g} facing={-1} r={w.emerald} k={0.8} />
                {person(c, g, s, { id: `${cid}-fr`, role: "young", o: fr[0], x: px + 410, facing: -1, pose: { ...SIT, near: [60, 30], nearHand: "open" } })}
                <CafeTable {...c} id={`${cid}-t`} cx={px + 260} top={g - 66 * s} ground={g} rx={95} />
              </g>
              {c.f === "c" ? <rect x={px} y={py} width={pw} height={ph} rx={28} fill="none" stroke={w.ink} strokeWidth={4} /> : null}
              <Clock {...c} id={`${cid}-clk`} x={px + pw / 2} y={py + 100} r={62} h={hh} m={mm} />
              {i < 2 ? <path d={`M${px + pw + 22} ${py + ph / 2 - 26} l26 26 l-26 26`} stroke={w.copper.base} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
            </g>
          );
        })}
      </g>
    );
  }
  const g = 900, s = 2.5;
  if (f === "b") {
    return (
      <g>
        <Room {...c} g={g} windowX={1480} />
        <Clock {...c} id="clk" x={960} y={230} r={76} h={2} m={20} />
        <Sofa {...c} id="sofa" x={900} g={g} wd={900} s={s} />
        {person(c, g, s, { id: "ghost1", role: "young", o: fr[0], x: 590, facing: 1, opacity: 0.3, pose: { ...SIT, near: [60, 26], nearHand: "open" } })}
        {person(c, g, s, { id: "ghost2", role: "young", o: fr[1], x: 1250, facing: -1, opacity: 0.3, pose: { ...SIT, near: [10, 120] }, carry: "tea" })}
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 860, facing: 1, pose: { ...SIT, lean: 10, head: 16 } })}
        <Bush {...c} id="pl" x={1840} y={g} k={1.1} />
      </g>
    );
  }
  return (
    <g>
      <Room {...c} g={g} windowX={1500} />
      <Calendar {...c} x={520} y={250} />
      <Clock {...c} id="clk" x={860} y={300} r={70} h={2} m={20} />
      {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1130, facing: -1, pose: { lean: 0, head: 6, near: [25, 140], far: [-4, 10], legs: LEGS.stand } })}
      <Bush {...c} id="pl" x={1830} y={g} k={1.1} />
    </g>
  );
};

// ───────────────────────── بطاقة الحديث والآية (بلا شخصية، ساكنة) ─────────────────────────
const CardBack: React.FC<C & { band: Ramp }> = ({ f, w, band }) => (
  <g>
    <rect x={0} y={0} width={W} height={H} fill={f === "c" ? band.base : w.wall} />
    {f === "a" ? (
      <g opacity={0.5}>
        <circle cx={240} cy={160} r={260} fill={w.gold.light} />
        <circle cx={1700} cy={900} r={300} fill={w.turq.light} />
      </g>
    ) : null}
    {f === "c" ? <rect x={0} y={0} width={W} height={H} fill={band.light} opacity={0.25} /> : null}
  </g>
);

const Card: React.FC<C & { band: Ramp; title: string; sub?: string; lines: string[]; family: string; maxSize: number; lh: number; cy?: number; ch?: number }> = (c) => {
  const { f, w, band, lines, family, maxSize, lh, uid } = c;
  const cw = 1560, ch = c.ch ?? 640, cx = W / 2, cy = c.cy ?? 470;
  const x = cx - cw / 2, y = cy - ch / 2;
  const fs = Math.min(...lines.map((l) => fit(l, maxSize, family, cw - 220, 400)));
  const top = y + 150 + (ch - 210 - (lines.length - 1) * fs * lh) / 2;
  return (
    <g>
      {f === "b" ? <rect x={x - 28} y={y + 26} width={cw} height={ch} rx={4} fill={band.base} transform={`rotate(-1.2 ${cx} ${cy})`} filter="url(#sat-card)" /> : null}
      <rect x={x} y={y} width={cw} height={ch} rx={f === "a" ? 40 : f === "b" ? 4 : 18} fill={w.cream.base} filter="url(#sat-card)" />
      {f === "a" ? <rect x={x + cw - 34} y={y + 50} width={14} height={ch - 100} rx={7} fill={band.base} /> : null}
      {f === "c" ? (
        <g fill="none">
          <rect x={x} y={y} width={cw} height={ch} rx={18} stroke={w.ink} strokeWidth={4} />
          <rect x={x + 22} y={y + 22} width={cw - 44} height={ch - 44} rx={10} stroke={w.gold.base} strokeWidth={5} />
          <rect x={x + 34} y={y + 34} width={cw - 68} height={ch - 68} rx={6} stroke={w.gold.shade} strokeWidth={2} />
        </g>
      ) : null}
      <text x={cx} y={y + 92} direction="rtl" textAnchor="middle" style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 42, fill: band.shade }}>{c.title}</text>
      {lines.map((l, i) => (
        <text key={i} x={cx} y={top + i * fs * lh} direction="rtl" textAnchor="middle" style={{ fontFamily: family, fontSize: fs, fill: w.text }}>{l}</text>
      ))}
      {c.sub ? <text x={cx} y={y + ch - 46} direction="rtl" textAnchor="middle" style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 30, fill: w.copper.shade }}>{c.sub}</text> : null}
      <g id={`${uid}-card-end`} />
    </g>
  );
};

/** قارورة المسك والكير (كلمتا الحديث نفسه) — ثابتتان تحت البطاقة في النموذج «ب» */
const MuskVial: React.FC<C & { x: number; y: number; k?: number; id: string }> = (c) => {
  const { x, y, k = 1, w } = c;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      {P(c, `${c.id}-body`, `M-20 -96 H20 V-80 C58 -70 62 -10 30 0 H-30 C-62 -10 -58 -70 -20 -80 Z`, w.gold, 8)}
      {P(c, `${c.id}-cap`, rect(-16, -126, 32, 32, 8), w.copper, 4)}
      <path d="M-30 -50 Q0 -64 30 -50" stroke={w.gold.light} strokeWidth={6} fill="none" opacity={0.8} />
    </g>
  );
};
const Bellows: React.FC<C & { x: number; y: number; k?: number; id: string; flip?: boolean }> = (c) => {
  const { x, y, k = 1, w } = c;
  return (
    <g transform={`translate(${x} ${y}) scale(${c.flip ? -k : k} ${k})`}>
      {P(c, `${c.id}-board1`, `M-110 -70 L60 -36 L60 -26 L-110 -56 Z`, w.copper, 4)}
      {P(c, `${c.id}-leather`, `M-100 -60 C-90 -110 30 -60 56 -32 C30 -6 -90 -10 -100 -20 Z`, { ...w.copper, base: w.copper.light, shade: w.copper.base }, 8)}
      {P(c, `${c.id}-board2`, `M-110 -24 L60 -30 L60 -20 L-110 -10 Z`, w.copper, 4)}
      {P(c, `${c.id}-nozzle`, `M56 -36 L120 -30 L120 -24 L56 -22 Z`, { ...w.cream, base: "#9AA3A8", shade: "#6F777C", deep: "#4A5054", light: "#C9D0D4" }, 3)}
      {P(c, `${c.id}-h1`, rect(-150, -74, 44, 14, 6), w.copper, 3)}
      {P(c, `${c.id}-h2`, rect(-150, -22, 44, 14, 6), w.copper, 3)}
      <path d="M-70 -78 q10 22 0 44 M-30 -66 q8 18 0 36 M10 -52 q6 12 0 24" stroke={w.copper.shade} strokeWidth={4} fill="none" opacity={0.7} />
    </g>
  );
};

const Scene3: React.FC<C> = (c) => {
  const band = c.f === "c" ? c.w.emerald : c.w.copper;
  return (
    <g>
      <CardBack {...c} band={band} />
      <Card {...c} band={band} title={HADITH_SOURCE} sub={HADITH_NARRATOR} lines={HADITH_LINES} family={FONT.hadith} maxSize={50} lh={1.75} cy={c.f === "b" ? 430 : 470} ch={c.f === "b" ? 600 : 640} />
      {c.f === "b" ? (
        <g>
          <MuskVial {...c} id="musk" x={1640} y={900} k={0.9} />
          <Bellows {...c} id="kir" x={330} y={905} k={0.95} />
        </g>
      ) : null}
    </g>
  );
};

const Scene6: React.FC<C> = (c) => {
  const band = c.f === "b" ? c.w.rose : c.w.emerald;
  const lines = [`﴿ ${KAHF_28_LINES[0]}`, ...KAHF_28_LINES.slice(1, -1), `${KAHF_28_LINES[KAHF_28_LINES.length - 1]} ﴾`];
  return (
    <g>
      <CardBack {...c} band={band} />
      <Card {...c} band={band} title="سورة الكهف" sub="الآية ٢٨" lines={lines} family={FONT.quran} maxSize={56} lh={1.72} />
    </g>
  );
};

// ───────────────────────── المشهد ٤: حامل المسك ─────────────────────────
const BOTTLE_COLORS = (w: World): Ramp[] => [w.turq, w.gold, w.rose, w.emerald, w.copper];
const Bottle: React.FC<C & { x: number; y: number; k: number; r: Ramp; id: string; kind: number }> = (c) => {
  const { x, y, k, r, kind } = c;
  const d = kind === 0
    ? `M${x - 8 * k} ${y - 60 * k} H${x + 8 * k} V${y - 44 * k} C${x + 26 * k} ${y - 38 * k} ${x + 28 * k} ${y - 4 * k} ${x + 18 * k} ${y} H${x - 18 * k} C${x - 28 * k} ${y - 4 * k} ${x - 26 * k} ${y - 38 * k} ${x - 8 * k} ${y - 44 * k} Z`
    : kind === 1
      ? `M${x - 6 * k} ${y - 70 * k} H${x + 6 * k} V${y - 50 * k} L${x + 18 * k} ${y - 36 * k} V${y} H${x - 18 * k} V${y - 36 * k} L${x - 6 * k} ${y - 50 * k} Z`
      : `M${x - 7 * k} ${y - 54 * k} H${x + 7 * k} V${y - 42 * k} C${x + 30 * k} ${y - 40 * k} ${x + 30 * k} ${y} ${x} ${y} C${x - 30 * k} ${y} ${x - 30 * k} ${y - 40 * k} ${x - 7 * k} ${y - 42 * k} Z`;
  return (
    <g>
      {P(c, c.id, d, r, 3 * k)}
      <path d={`M${x - 10 * k} ${y - 30 * k} q4 -10 8 -12`} stroke="#FFFFFF" strokeWidth={3 * k} opacity={0.6} fill="none" strokeLinecap="round" />
      <rect x={x - 5 * k} y={y - (kind === 1 ? 80 : 66) * k} width={10 * k} height={10 * k} rx={2} fill={c.w.copper.shade} />
    </g>
  );
};
const Shelves: React.FC<C & { x0: number; x1: number; ys: number[]; k?: number }> = (c) => {
  const cols = BOTTLE_COLORS(c.w);
  const k = c.k ?? 1;
  return (
    <g>
      {c.ys.map((y, row) => (
        <g key={row}>
          {Array.from({ length: Math.floor((c.x1 - c.x0) / (62 * k)) }, (_, i) => (
            <Bottle key={i} {...c} id={`b${row}-${i}`} x={c.x0 + 40 * k + i * 62 * k} y={y} k={k * (0.8 + ((i * 7 + row * 3) % 4) * 0.1)} r={cols[(i + row * 2) % cols.length]!} kind={(i + row) % 3} />
          ))}
          {P(c, `shelf${row}`, rect(c.x0, y, c.x1 - c.x0, 16, 4), c.w.copper, 4)}
        </g>
      ))}
    </g>
  );
};
const ShopWall: React.FC<C & { g: number }> = (c) => (
  <g>
    <rect x={0} y={0} width={W} height={c.g} fill={c.w.wall} />
    {[0, 1, 2].map((i) => <path key={i} d={`M${140 + i * 340} ${c.g - 330} V${190} Q${140 + i * 340 + 150} ${60} ${140 + i * 340 + 300} ${190} V${c.g - 330} Z`} fill={c.w.wallShade} opacity={0.7} />)}
    <Floor {...c} y={c.g} />
  </g>
);
const Counter: React.FC<C & { x0: number; x1: number; top: number; g: number }> = (c) => (
  <g>
    {P(c, "counter", rect(c.x0, c.top, c.x1 - c.x0, c.g - c.top, 8), c.w.copper, 12,
      <g>{Array.from({ length: Math.floor((c.x1 - c.x0) / 120) }, (_, i) => <rect key={i} x={c.x0 + 30 + i * 120} y={c.top + 50} width={80} height={c.g - c.top - 90} rx={8} fill={c.w.copper.shade} opacity={0.35} />)}</g>)}
    {P(c, "ctop", rect(c.x0 - 20, c.top - 18, c.x1 - c.x0 + 40, 26, 8), c.w.gold, 6)}
  </g>
);
const DoorLight: React.FC<C & { x: number; g: number; wd: number }> = (c) => (
  <g>
    {P(c, "doorframe", `M${c.x - 24} ${c.g} V${300} Q${c.x + c.wd / 2} ${160} ${c.x + c.wd + 24} ${300} V${c.g} Z`, c.w.cream, 10)}
    <defs><linearGradient id={`${c.uid}-out`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.w.sky[0]} /><stop offset="1" stopColor={c.w.sky[1]} /></linearGradient></defs>
    <path d={`M${c.x} ${c.g} V${310} Q${c.x + c.wd / 2} ${190} ${c.x + c.wd} ${310} V${c.g} Z`} fill={`url(#${c.uid}-out)`} />
    <path d={`M${c.x} ${c.g - 150} Q${c.x + c.wd * 0.4} ${c.g - 210} ${c.x + c.wd} ${c.g - 170} V${c.g} H${c.x} Z`} fill={c.w.emerald.light} opacity={0.8} />
    <path d={`M${c.x} ${c.g} L${c.x + c.wd} ${c.g} L${c.x + c.wd - 260} ${H} L${c.x - 330} ${H} Z`} fill="#FFFBEA" opacity={0.4} />
  </g>
);

const Scene4: React.FC<C> = (c) => {
  const { f, w } = c;
  const seller = OUTFITS[f].elder, hero = OUTFITS[f].young;
  const scent = w.gold.base, scent2 = w.rose.light;
  if (f === "c") {
    const g = 900, s = 2.4;
    return (
      <g>
        <Sky {...c} h={g} />
        <Sun {...c} x={1650} y={150} />
        <rect x={0} y={170} width={1260} height={g - 170} fill={w.rose.light} />
        <rect x={0} y={170} width={1260} height={30} fill={w.rose.base} />
        <DoorLight {...c} x={230} g={g} wd={300} />
        <Awning {...c} y={200} a={w.turq} b={w.cream} x0={60} x1={1200} />
        {P(c, "vitrine", rect(640, 360, 480, 380, 14), w.cream, 8)}
        <rect x={664} y={384} width={432} height={332} rx={8} fill={w.turq.light} opacity={0.55} />
        <Shelves {...c} x0={670} x1={1090} ys={[520, 700]} k={0.9} />
        {person(c, g, s, { id: "seller", role: "elder", o: seller, x: 380, facing: 1, pose: { lean: 6, head: 8, near: [-22, 144], far: [-4, 12], legs: LEGS.stand } })}
        <Floor {...c} y={g} />
        <Wisp d="M980 500 C1100 420 1180 560 1290 470 S1460 420 1530 500" color={scent} w={12} />
        <Wisp d="M900 560 C1040 600 1150 470 1300 540 S1480 560 1560 470" color={scent2} w={10} o={0.7} />
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1560, facing: 1, pose: { lean: 4, head: -2, near: [-22, 12], far: [26, 16], legs: LEGS.walk } })}
      </g>
    );
  }
  if (f === "b") {
    const g = 980, s = 3.05;
    return (
      <g>
        <ShopWall {...c} g={g} />
        <Shelves {...c} x0={120} x1={1180} ys={[290, 470]} k={1.1} />
        {person(c, g, s, { id: "seller", role: "elder", o: seller, x: 700, facing: 1, pose: { lean: 8, head: 10, near: [74, 8], far: [16, 40], legs: LEGS.stand }, carry: "vial" })}
        <Counter {...c} x0={320} x1={1060} top={g - 250} g={g + 14} />
        <Wisp d="M890 540 C960 470 1040 560 1110 500 S1200 460 1240 540" color={scent} w={12} />
        <Wisp d="M900 560 C980 610 1080 520 1190 580" color={scent2} w={9} o={0.65} />
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1390, facing: -1, pose: { lean: 4, head: 6, near: [62, 18], nearHand: "open", far: [-2, 12], legs: LEGS.stand } })}
      </g>
    );
  }
  const g = 900, s = 2.45;
  return (
    <g>
      <ShopWall {...c} g={g} />
      <Shelves {...c} x0={130} x1={1130} ys={[300, 450]} />
      <DoorLight {...c} x={1500} g={g} wd={330} />
      {person(c, g, s, { id: "seller", role: "elder", o: seller, x: 600, facing: 1, pose: { lean: 6, head: 8, near: [-22, 144], far: [-4, 12], legs: LEGS.stand } })}
      <Counter {...c} x0={260} x1={1040} top={g - 190} g={g + 14} />
      <Wisp d="M960 420 C1080 340 1130 500 1250 420 S1380 330 1460 430" color={scent} w={12} />
      <Wisp d="M900 470 C1040 520 1150 400 1280 470 S1420 500 1500 420" color={scent2} w={10} o={0.7} />
      {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1420, facing: 1, pose: { lean: 4, head: -2, near: [-22, 12], far: [26, 16], legs: LEGS.walk } })}
    </g>
  );
};

// ───────────────────────── المشهد ٥: نافخ الكير ─────────────────────────
const Forge: React.FC<C & { x: number; g: number }> = (c) => {
  const { x, g, w } = c;
  const brick: Ramp = { ...w.copper, base: w.copper.base, shade: w.copper.shade };
  return (
    <g>
      {P(c, "hood", `M${x - 40} ${g - 360} L${x + 60} ${g - 620} H${x + 260} L${x + 360} ${g - 360} Z`, brick, 12)}
      {P(c, "hearth", rect(x - 60, g - 380, 440, 380, 14), brick, 14,
        <g>{Array.from({ length: 6 }, (_, i) => Array.from({ length: 5 }, (_, j) => <rect key={`${i}-${j}`} x={x - 50 + j * 90 + (i % 2) * 45} y={g - 370 + i * 62} width={80} height={52} rx={6} fill={w.copper.shade} opacity={0.3} />))}</g>)}
      <path d={`M${x + 20} ${g - 300} H${x + 300} V${g - 200} H${x + 20} Z`} fill={w.copper.deep} />
      <path d={`M${x + 50} ${g - 205} C${x + 60} ${g - 290} ${x + 110} ${g - 250} ${x + 120} ${g - 330} C${x + 150} ${g - 260} ${x + 190} ${g - 300} ${x + 200} ${g - 350} C${x + 230} ${g - 280} ${x + 280} ${g - 270} ${x + 270} ${g - 205} Z`} fill={w.gold.base} />
      <path d={`M${x + 90} ${g - 205} C${x + 100} ${g - 250} ${x + 140} ${g - 240} ${x + 150} ${g - 290} C${x + 175} ${g - 245} ${x + 220} ${g - 250} ${x + 230} ${g - 205} Z`} fill={w.rose.base} />
      <path d={`M${x + 130} ${g - 205} C${x + 140} ${g - 230} ${x + 165} ${g - 230} ${x + 175} ${g - 255} C${x + 185} ${g - 230} ${x + 200} ${g - 225} ${x + 205} ${g - 205} Z`} fill={w.cream.base} />
      {[[60, -380, 6], [140, -420, 5], [220, -400, 7], [300, -440, 4], [180, -470, 5]].map(([dx, dy, r], i) => <circle key={i} cx={x + dx!} cy={g + dy!} r={r} fill={w.gold.light} />)}
    </g>
  );
};
/** دخان: نفخات رمادية ناعمة على امتداد المسار (لا خطوط كالأسلاك) */
const Smoke: React.FC<{ d: string; color: string; o?: number }> = ({ d, color, o = 0.55 }) => {
  const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i]!, nums[i + 1]!]);
  const a = pts[0]!, b = pts[pts.length - 1]!;
  const n = 9;
  return (
    <g opacity={o} filter="url(#sat-soft-lg)">
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        const k = pts[Math.min(pts.length - 1, Math.round(t * (pts.length - 1)))]!;
        const x = k[0] * 0.5 + (a[0] + (b[0] - a[0]) * t) * 0.5;
        const y = k[1] * 0.5 + (a[1] + (b[1] - a[1]) * t) * 0.5;
        const r = 22 + 18 * Math.sin(t * Math.PI) + (i % 3) * 6;
        return <circle key={i} cx={x} cy={y} r={r} fill={color} />;
      })}
    </g>
  );
};

const Scene5: React.FC<C> = (c) => {
  const { f, w } = c;
  const hero = OUTFITS[f].young, smith = SMITH_OUTFIT[f];
  const grey = "#8E9499";
  if (f === "b") {
    const g = 905, s = 2.5;
    const fr = FRIEND_OUTFITS[f];
    return (
      <g>
        <Terrace {...c} g={g} minaretX={1500} />
        <Bush {...c} id="bush1" x={110} y={658} />
        <Chair {...c} id="ch1" x={700} seatY={seatY(g, s, "young")} ground={g} facing={1} r={w.emerald} />
        {person(c, g, s, { id: "friend1", role: "young", o: fr[0], x: 700, facing: 1, pose: { ...SIT, near: [60, 40], nearHand: "open" } })}
        <Chair {...c} id="ch2" x={1200} seatY={seatY(g, s, "young")} ground={g} facing={-1} r={w.emerald} />
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1200, facing: -1, pose: { ...SIT, lean: 6, head: 10 } })}
        <CafeTable {...c} id="tbl" cx={950} top={g - 66 * s} ground={g} rx={150} />
        <Smoke d="M1110 660 C1150 610 1260 650 1270 590 S1220 530 1260 490" color={grey} o={0.45} />
        <Smoke d="M1290 690 C1330 650 1280 600 1320 560" color={grey} o={0.35} />
      </g>
    );
  }
  if (f === "c") {
    const g = 900, s = 2.7;
    return (
      <g>
        <Room {...c} g={g} windowX={260} />
        <Bush {...c} id="pl" x={1780} y={g} k={1.1} />
        {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1000, facing: 1, pose: { lean: 4, head: 22, near: [92, 34], far: [40, 70], legs: LEGS.stand } })}
        <Smoke d="M1120 520 C1170 470 1230 500 1250 440 S1210 370 1260 330" color={grey} o={0.5} />
        <Smoke d="M1180 560 C1240 540 1260 480 1300 470" color={grey} o={0.35} />
      </g>
    );
  }
  const g = 900, s = 2.45;
  return (
    <g>
      <rect x={0} y={0} width={W} height={g} fill={w.wallShade} />
      <rect x={0} y={0} width={W} height={g} fill={w.copper.light} opacity={0.25} />
      <DoorLight {...c} x={1440} g={g} wd={360} />
      <Floor {...c} y={g} tiles={false} />
      <Forge {...c} x={120} g={g} />
      {P(c, "anvil", `M1120 ${g - 170} H1320 C1310 ${g - 140} 1270 ${g - 130} 1250 ${g - 120} V${g - 40} H1290 V${g} H1150 V${g - 40} H1190 V${g - 120} C1160 ${g - 130} 1130 ${g - 140} 1120 ${g - 170} Z`, { ...w.cream, base: "#7D868C", shade: "#5A6268", deep: "#3B4146", light: "#A9B2B8" }, 6)}
      {P(c, "stand1", rect(520, g - 262, 14, 262, 4), w.copper, 3)}
      {P(c, "stand2", rect(690, g - 262, 14, 262, 4), w.copper, 3)}
      {P(c, "standbar", rect(505, g - 120, 215, 14, 4), w.copper, 3)}
      <Bellows {...c} id="kir" x={600} y={g - 250} k={1.1} flip />
      {person(c, g, s, { id: "smith", role: "young", o: smith, x: 900, facing: -1, apron: true, pose: { lean: 18, head: 6, near: [60, 16], far: [54, 24], legs: LEGS.wide } })}
      <Smoke d="M380 400 C520 330 700 420 900 360 S1200 380 1380 440" color={grey} o={0.45} />
      <Smoke d="M440 330 C640 260 860 330 1080 300 S1300 340 1440 400" color={grey} o={0.35} />
      {person(c, g, s, { id: "hero", role: "young", o: hero, x: 1560, facing: -1, pose: { lean: 2, head: 6, near: [8, 12], far: [-6, 10], legs: LEGS.stand } })}
      <Smoke d="M1480 520 C1520 470 1600 500 1620 440 S1580 380 1630 350" color={grey} o={0.4} />
    </g>
  );
};

// ───────────────────────── لوحات الأدوار ─────────────────────────
const ROLE_POSES: Record<RoleKey, { pose: Pose; carry?: Carry; label: string }[]> = {
  elder: [
    { label: "على عصاه", pose: { lean: 7, head: 8, near: [22, 2], far: [-4, 14], legs: LEGS.stand }, carry: "cane" },
    { label: "يعطي", pose: { lean: 5, head: 6, near: [76, 14], nearHand: "open", far: [8, 18], legs: LEGS.stand } },
    { label: "ترحيب", pose: { lean: 9, head: 12, near: [-24, 144], far: [-6, 12], legs: LEGS.stand } },
  ],
  young: [
    { label: "واقف", pose: { lean: 1, head: 2, near: [6, 10], far: [-6, 12], legs: LEGS.stand } },
    { label: "يمشي", pose: { lean: 4, head: -2, near: [-24, 14], far: [28, 18], legs: LEGS.walk } },
    { label: "يشرح", pose: { lean: 2, head: -4, near: [58, 56], nearHand: "open", far: [12, 30], legs: LEGS.wide } },
  ],
  woman: [
    { label: "واقفة", pose: { lean: 1, head: 4, near: [8, 34], far: [6, 36], legs: LEGS.stand } },
    { label: "تتكلم", pose: { lean: 3, head: 0, near: [62, 40], nearHand: "open", far: [16, 50], legs: LEGS.stand } },
    { label: "تمشي", pose: { lean: 3, head: 2, near: [-16, 16], far: [22, 20], legs: LEGS.walk } },
  ],
  child: [
    { label: "مكسوف", pose: { lean: 4, head: 14, near: [-26, 18], far: [-22, 22], legs: LEGS.stand } },
    { label: "يجري", pose: { lean: 10, head: -6, near: [64, 70], nearHand: "open", far: [-44, 30], legs: LEGS.walk } },
    { label: "يسأل", pose: { lean: -2, head: -8, near: [168, 8], nearHand: "open", far: [-4, 14], legs: LEGS.stand } },
  ],
};

const SWATCH_NAMES: Record<RoleKey, [keyof Outfit, string][]> = {
  elder: [["top", "الثوب"], ["over", "الصديري"], ["cap", "الطاقية"], ["hair", "الشعر واللحية"]],
  young: [["top", "القميص"], ["bottom", "البنطال"], ["shoes", "الحذاء"], ["hair", "الشعر"]],
  woman: [["top", "العباءة"], ["over", "الخمار"], ["shoes", "الحذاء"]],
  child: [["top", "القميص"], ["bottom", "البنطال"], ["shoes", "الحذاء"], ["hair", "الشعر"]],
};

const RoleSheet: React.FC<C & { n: number }> = (c) => {
  const { f, w } = c;
  const def = satRole(c.n);
  const o = OUTFITS[f][def.role];
  const g = 880, s = def.role === "child" ? 3.2 : 3.05;
  const xs = [260, 640, 1020];
  const main = o.top;
  return (
    <g>
      <defs>
        <linearGradient id={`${c.uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={w.cream.base} />
          <stop offset="1" stopColor={w.wall} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${c.uid}-bg)`} />
      {xs.map((x, i) => <circle key={i} cx={x} cy={g - 300} r={250} fill={[w.turq, w.gold, w.rose][i]!.light} opacity={0.28} />)}
      <rect x={0} y={g} width={1300} height={H - g} fill={w.floor} opacity={0.55} />
      <line x1={80} x2={1220} y1={g} y2={g} stroke={w.floorLine} strokeWidth={4} />
      {ROLE_POSES[def.role].map((q, i) => (
        <g key={i}>
          <Figure id={`${c.uid}-p${i}`} role={def.role} outfit={o} f={f} pose={q.pose} x={xs[i]!} y={g} s={s} facing={1} ink={w.ink} carry={q.carry} shadow={w.floorLine} />
          <text x={xs[i]} y={g + 76} direction="rtl" textAnchor="middle" style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 34, fill: w.text }}>{q.label}</text>
        </g>
      ))}
      {/* لوحة المعلومات (يمين، RTL) */}
      <g>
        <rect x={1340} y={110} width={500} height={820} rx={f === "a" ? 36 : f === "b" ? 6 : 18} fill={w.cream.base} filter="url(#sat-card)" stroke={f === "c" ? w.ink : "none"} strokeWidth={4} />
        <rect x={1800} y={150} width={14} height={740} rx={7} fill={main.base} />
        <text x={1770} y={230} direction="rtl" textAnchor="start" style={{ fontFamily: FONT.head, fontWeight: 700, fontSize: 76, fill: w.text }}>{def.voiceKey}</text>
        <text x={1770} y={292} direction="rtl" textAnchor="start" style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 32, fill: main.shade }}>{`النموذج ${FINISH_AR[f]}: ${FINISH_NAME[f]}`}</text>
        {SWATCH_NAMES[def.role].map(([k, label], i) => {
          const r = o[k] as Ramp | undefined;
          if (!r) return null;
          const y = 380 + i * 110;
          return (
            <g key={k}>
              <circle cx={1730} cy={y} r={36} fill={r.base} stroke={f === "c" ? w.ink : "none"} strokeWidth={3} />
              <path d={`M${1730 - 36} ${y} A36 36 0 0 0 ${1730 + 36} ${y} Z`} fill={r.shade} opacity={f === "c" ? 0 : 1} />
              <circle cx={1660} cy={y} r={20} fill={r.light} />
              <text x={1620} y={y + 12} direction="rtl" textAnchor="start" style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 32, fill: w.text }}>{label}</text>
            </g>
          );
        })}
        <circle cx={1730} cy={380 + SWATCH_NAMES[def.role].length * 110} r={36} fill={skin.base} />
        <text x={1620} y={392 + SWATCH_NAMES[def.role].length * 110} direction="rtl" textAnchor="start" style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 32, fill: w.text }}>البشرة</text>
        <text x={1590} y={880} direction="rtl" textAnchor="middle" style={{ fontFamily: FONT.body, fontWeight: 500, fontSize: 26, fill: w.copper.shade }}>بلا ملامح من الأصل · لباس ساتر · نهار</text>
      </g>
    </g>
  );
};

// ───────────────────────── اللوحة ─────────────────────────
const SCENES: Record<number, React.FC<C>> = { 1: Scene1, 2: Scene2, 3: Scene3, 4: Scene4, 5: Scene5, 6: Scene6 };

export type SaturatedBoardProps = { kind: SatBoard["kind"]; scene: number; variant: Finish };

export const SaturatedBoard: React.FC<SaturatedBoardProps> = ({ kind, scene, variant }) => {
  useBrandFonts();
  const w = WORLD[variant];
  const c: C = { f: variant, w, uid: `sb${kind}${scene}${variant}` };
  const Scene = kind === "scene" ? SCENES[scene]! : null;
  return (
    <AbsoluteFill style={{ background: w.wall, direction: "rtl" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs f={variant} />
        {Scene ? <Scene {...c} /> : <RoleSheet {...c} n={scene} />}
        {variant === "b" ? (
          <g style={{ mixBlendMode: "multiply" }}>
            <rect x={0} y={0} width={W} height={H} filter="url(#sat-paper)" />
            <rect x={0} y={0} width={W} height={H} filter="url(#sat-grain)" />
          </g>
        ) : null}
        {Scene ? <Caption text={satScene(scene).caption} w={w} /> : null}
      </svg>
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const SAT_STILLS = SAT_BOARDS.map((b) => ({ id: b.composition, props: { kind: b.kind, scene: b.scene, variant: b.variant } as SaturatedBoardProps }));

/** للاختبار: أدوار الصور الثابتة كلها من DIM (لا شخصية بلا هيكل) */
export const SAT_ROLE_KEYS = Object.keys(DIM) as RoleKey[];
export type { V2 };
