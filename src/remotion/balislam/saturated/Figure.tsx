/**
 * شخصية «بالإسلام» المشبعة (D278، ستوري بورد مقترح وحده، لا قالب إنتاج).
 * ما الذي تغيّر عن ستوري بورد D248 الأول (الأشكال من خطوط عريضة ونقاط مستديرة):
 * - **الأطراف قطع مدبَّبة** تضيق من الكتف إلى الرسغ ومن الورك إلى الكاحل بمرفق وركبة منحنيين، لا خطوط بعرض واحد؛
 *   واليد كف مرسومة (مرتخية أو مفتوحة بإبهام) في اتجاه الساعد، والقدم حذاء له كعب ومقدمة.
 * - **اللباس صورة ظلية واحدة ناعمة** (منحنى Catmull-Rom مغلق) محسوبة من الهيكل: الثوب والعباءة يتسعان مع الخطوة
 *   ويغطيان الساقين حتى الكاحل، والخمار من أعلى الرأس إلى ما تحت الصدر يغطي الكتفين والعضدين.
 * - **تظليل بالشكل نفسه:** هلال ظل على الجانب الخلفي من كل قطعة (الشكل مزاحًا نحو الضوء داخل حدوده)، وثنيات القماش
 *   عند الخصر والركبة والمرفق؛ ثلاث نهايات: أ ظل ناعم، ب ظل حاد مع ملمس، ج خط عريض بعرض ثابت على كل الأحجام وتدرّج.
 * - **نِسَب أوضح:** البالغ نحو سبعة رؤوس، والطفل نحو خمسة، والرجل الكبير بانحناءة خفيفة وعصا.
 * ضوابط D248 في الرسم نفسه: الرأس بيضاوي واحد **بلا عينين ولا فم ولا أنف من الأصل** (لا شيء مرسوم ثم مغطى، ولا ضوء
 * عليه)؛ الاتجاه من الشعر والطاقية والخمار والجسد؛ لباس الرجل ساتر (قميص طويل فوق بنطال، أو ثوب)، والمرأة عباءة واسعة
 * إلى الكعبين وخمار ساتر، والطفل لباس عادي؛ لا لقطة تُبرز شكل الجسد.
 */
import React from "react";
import { skin as SKIN, type Finish, type Outfit, type Ramp, type RoleKey } from "./palette";

export type V2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
/** اتجاه من زاوية: ٠ = إلى أسفل، والموجب نحو الأمام (+x) */
const down = (a: number): V2 => [Math.sin(rad(a)), Math.cos(rad(a))];
const up = (a: number): V2 => [Math.sin(rad(a)), -Math.cos(rad(a))];
const add = (p: V2, v: V2, k = 1): V2 => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const f2 = (n: number) => n.toFixed(2);

// ───────────────────────── أدوات الأشكال ─────────────────────────

/** منحنى مغلق ناعم يمر بالنقاط (Catmull-Rom إلى Bézier) */
export const smoothClosed = (p: V2[], t = 1): string => {
  const n = p.length;
  const at = (i: number) => p[((i % n) + n) % n]!;
  let d = `M${f2(at(0)[0])} ${f2(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1: V2 = [p1[0] + ((p2[0] - p0[0]) / 6) * t, p1[1] + ((p2[1] - p0[1]) / 6) * t];
    const c2: V2 = [p2[0] - ((p3[0] - p1[0]) / 6) * t, p2[1] - ((p3[1] - p1[1]) / 6) * t];
    d += ` C${f2(c1[0])} ${f2(c1[1])} ${f2(c2[0])} ${f2(c2[1])} ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return `${d} Z`;
};

/** الغلاف المحدب (سلسلة رتيبة) */
export const hull = (pts: V2[]): V2[] => {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop(); lower.push(q); }
  const upper: V2[] = [];
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
};

/** طرف مدبَّب يمر بالنقاط بعرض لكل نقطة: مفصل مستدير منحنٍ وطرفان مستديران */
export const taper = (P: V2[], W: number[]): string => {
  const n = P.length;
  const nor = P.map((_, i) => {
    const a = P[Math.max(0, i - 1)]!, b = P[Math.min(n - 1, i + 1)]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L] as V2;
  });
  const Lp = P.map((p, i) => add(p, nor[i]!, W[i]! / 2));
  const Rp = P.map((p, i) => add(p, nor[i]!, -W[i]! / 2));
  const side = (S: V2[]) => {
    let d = "";
    for (let i = 1; i < n; i++) {
      if (i < n - 1) {
        const a = lerp(S[i - 1]!, S[i]!, 0.72), b = lerp(S[i]!, S[i + 1]!, 0.28);
        d += ` L${f2(a[0])} ${f2(a[1])} Q${f2(S[i]![0])} ${f2(S[i]![1])} ${f2(b[0])} ${f2(b[1])}`;
      } else d += ` L${f2(S[i]![0])} ${f2(S[i]![1])}`;
    }
    return d;
  };
  const dir = (a: V2, b: V2): V2 => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const de = dir(P[n - 2]!, P[n - 1]!), ds = dir(P[1]!, P[0]!);
  const we = W[n - 1]! * 0.62, ws = W[0]! * 0.62;
  const e1 = add(Lp[n - 1]!, de, we), e2 = add(Rp[n - 1]!, de, we);
  const s1 = add(Rp[0]!, ds, ws), s2 = add(Lp[0]!, ds, ws);
  const rev = [...Rp].reverse();
  return `M${f2(Lp[0]![0])} ${f2(Lp[0]![1])}${side(Lp)} C${f2(e1[0])} ${f2(e1[1])} ${f2(e2[0])} ${f2(e2[1])} ${f2(Rp[n - 1]![0])} ${f2(Rp[n - 1]![1])}${side(rev)} C${f2(s1[0])} ${f2(s1[1])} ${f2(s2[0])} ${f2(s2[1])} ${f2(Lp[0]![0])} ${f2(Lp[0]![1])} Z`;
};

export const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f2(cx - rx)} ${f2(cy)} A${f2(rx)} ${f2(ry)} 0 1 0 ${f2(cx + rx)} ${f2(cy)} A${f2(rx)} ${f2(ry)} 0 1 0 ${f2(cx - rx)} ${f2(cy)} Z`;

// ───────────────────────── الطلاء بالنهايات الثلاث ─────────────────────────

/**
 * قطعة ملوّنة بنهاية اللوحة:
 * - أ: الأساس مزاحًا نحو الضوء فوق الظل داخل حدود القطعة، بحافة ناعمة (هلال ظل ناعم).
 * - ب: الهلال نفسه بحافة حادة (الملمس يُضاف على الطبقة كلها في اللوحة).
 * - ج: تدرّج من الضوء أعلى الأمام إلى الظل أسفل الخلف، وخط محيط عريض بعرض ثابت على الشاشة مهما كان الحجم.
 */
export const Paint: React.FC<{ d: string; r: Ramp; f: Finish; id: string; s?: number; ink: string; big?: boolean; children?: React.ReactNode; line?: number }> = ({ d, r, f, id, s = 3.2, ink, big, children, line = 3.4 }) => {
  const clip = `${id}-c`;
  if (f === "c") {
    const g = `${id}-g`;
    return (
      <g>
        <defs>
          <linearGradient id={g} x1="1" y1="0" x2="0.15" y2="1">
            <stop offset="0" stopColor={r.light} />
            <stop offset="0.48" stopColor={r.base} />
            <stop offset="1" stopColor={r.shade} />
          </linearGradient>
          <clipPath id={clip}><path d={d} /></clipPath>
        </defs>
        <path d={d} fill={`url(#${g})`} />
        {children ? <g clipPath={`url(#${clip})`}>{children}</g> : null}
        <path d={d} fill="none" stroke={ink} strokeWidth={line} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      <defs><clipPath id={clip}><path d={d} /></clipPath></defs>
      <path d={d} fill={r.shade} />
      <g clipPath={`url(#${clip})`}>
        <path d={d} fill={r.base} transform={`translate(${f2(s)} ${f2(-s * 0.4)})`} filter={f === "a" ? `url(#${big ? "sat-soft-lg" : "sat-soft"})` : undefined} />
        {children}
      </g>
    </g>
  );
};

/** خط ثنية داخل قطعة (لون الظل أو العميق) */
const Fold: React.FC<{ d: string; r: Ramp; f: Finish; w?: number; o?: number }> = ({ d, r, f, w = 1.1, o = 0.85 }) => (
  <path d={d} fill="none" stroke={f === "c" ? r.deep : r.shade} strokeWidth={w} strokeLinecap="round" opacity={f === "c" ? 0.7 : o} />
);

// ───────────────────────── الهيكل والنِّسَب ─────────────────────────

type Dim = {
  torso: number; neck: number; hr: V2; upper: number; fore: number; hand: number; thigh: number; shin: number;
  /** عرض الجذع (معامل) */
  wf: number; armW: [number, number, number]; legW: [number, number, number]; foot: number; neckW: number;
};
/** البالغ ≈ ٧ رؤوس، والطفل ≈ ٥ */
export const DIM: Record<RoleKey, Dim> = {
  young: { torso: 50, neck: 7, hr: [10.3, 12.6], upper: 30, fore: 26, hand: 9, thigh: 46, shin: 45, wf: 1, armW: [11, 8.8, 7.4], legW: [16, 12.2, 10.6], foot: 13.5, neckW: 7.2 },
  elder: { torso: 48, neck: 6, hr: [10.3, 12.4], upper: 29, fore: 25.5, hand: 9, thigh: 44.5, shin: 44, wf: 1.06, armW: [12, 10, 8.6], legW: [19, 17, 16], foot: 13.5, neckW: 7.2 },
  woman: { torso: 46, neck: 6, hr: [9.7, 11.8], upper: 28, fore: 24.5, hand: 8.4, thigh: 43, shin: 43, wf: 1.02, armW: [10.8, 9, 7.6], legW: [19, 17, 16], foot: 12.5, neckW: 6.6 },
  child: { torso: 31, neck: 4, hr: [9.6, 11.2], upper: 17.5, fore: 15.5, hand: 6.4, thigh: 27, shin: 26.5, wf: 0.66, armW: [8, 6.6, 5.8], legW: [10.8, 8.6, 7.8], foot: 9.5, neckW: 5.4 },
};
const FOOT_H = 3;

export type LegPose = { near: [number, number]; far: [number, number] };
export const LEGS = {
  stand: { near: [3, 0], far: [-3, 0] },
  wide: { near: [9, 0], far: [-7, 0] },
  walk: { near: [22, 4], far: [-14, -30] },
  sit: { near: [86, -4], far: [82, 2] },
  rise: { near: [48, -10], far: [44, -4] },
} satisfies Record<string, LegPose>;

export type Hand = "relaxed" | "open" | "hidden";
export type Pose = {
  /** ميل الجذع (الموجب للأمام) */
  lean: number;
  /** ميل الرأس فوق الجذع (الموجب للأمام/لأسفل) */
  head: number;
  /** [الكتف من الأسفل نحو الأمام، ثني المرفق] */
  near: [number, number];
  far: [number, number];
  legs: LegPose;
  nearHand?: Hand;
  farHand?: Hand;
};

const legHeight = (d: Dim, a: [number, number]) => d.thigh * Math.cos(rad(a[0])) + d.shin * Math.cos(rad(a[1]));
/** ارتفاع الورك عن الأرض (لمقعد الكرسي في المشهد: المقعد ≈ الورك − ٤) */
export const hipHeight = (role: RoleKey, legs: LegPose) => Math.max(legHeight(DIM[role], legs.near), legHeight(DIM[role], legs.far)) + FOOT_H;

export type Carry = "cane" | "tea" | "vial" | "none";
export type FigureProps = {
  id: string; role: RoleKey; outfit: Outfit; f: Finish; pose: Pose;
  x: number; y: number; s: number; facing: 1 | -1; ink: string;
  carry?: Carry; apron?: boolean; opacity?: number; shadow?: string;
};

// ───────────────────────── الشعر وما فوق الرأس (إطار الرأس: المركز عند الأصل، والأمام +x) ─────────────────────────
const hairYoung = (rx: number, ry: number) =>
  `M${f2(0.6 * rx)} ${f2(-0.8 * ry)} C${f2(0.15 * rx)} ${f2(-1.16 * ry)} ${f2(-0.95 * rx)} ${f2(-1.08 * ry)} ${f2(-1.07 * rx)} ${f2(-0.12 * ry)} `
  + `C${f2(-1.1 * rx)} ${f2(0.36 * ry)} ${f2(-0.86 * rx)} ${f2(0.64 * ry)} ${f2(-0.55 * rx)} ${f2(0.72 * ry)} L${f2(-0.32 * rx)} ${f2(0.26 * ry)} `
  + `C${f2(-0.16 * rx)} ${f2(0.06 * ry)} ${f2(-0.02 * rx)} ${f2(-0.08 * ry)} ${f2(0.16 * rx)} ${f2(-0.34 * ry)} `
  + `C${f2(0.36 * rx)} ${f2(-0.52 * ry)} ${f2(0.76 * rx)} ${f2(-0.5 * ry)} ${f2(1.0 * rx)} ${f2(-0.4 * ry)} `
  + `C${f2(1.04 * rx)} ${f2(-0.62 * ry)} ${f2(0.86 * rx)} ${f2(-0.78 * ry)} ${f2(0.6 * rx)} ${f2(-0.8 * ry)} Z`;
const hairChild = (rx: number, ry: number) =>
  `M${f2(0.55 * rx)} ${f2(-0.84 * ry)} C${f2(0.3 * rx)} ${f2(-1.12 * ry)} ${f2(0.05 * rx)} ${f2(-1.06 * ry)} ${f2(-0.1 * rx)} ${f2(-1.18 * ry)} `
  + `C${f2(-0.3 * rx)} ${f2(-1.02 * ry)} ${f2(-1.02 * rx)} ${f2(-0.98 * ry)} ${f2(-1.08 * rx)} ${f2(-0.1 * ry)} `
  + `C${f2(-1.1 * rx)} ${f2(0.34 * ry)} ${f2(-0.86 * rx)} ${f2(0.6 * ry)} ${f2(-0.56 * rx)} ${f2(0.66 * ry)} L${f2(-0.34 * rx)} ${f2(0.2 * ry)} `
  + `C${f2(-0.12 * rx)} ${f2(-0.1 * ry)} ${f2(0.1 * rx)} ${f2(-0.3 * ry)} ${f2(0.4 * rx)} ${f2(-0.44 * ry)} `
  + `C${f2(0.7 * rx)} ${f2(-0.52 * ry)} ${f2(0.92 * rx)} ${f2(-0.46 * ry)} ${f2(1.02 * rx)} ${f2(-0.36 * ry)} `
  + `C${f2(1.02 * rx)} ${f2(-0.62 * ry)} ${f2(0.82 * rx)} ${f2(-0.8 * ry)} ${f2(0.55 * rx)} ${f2(-0.84 * ry)} Z`;
const hairElder = (rx: number, ry: number) =>
  `M${f2(-0.1 * rx)} ${f2(-0.6 * ry)} C${f2(-0.62 * rx)} ${f2(-0.66 * ry)} ${f2(-1.06 * rx)} ${f2(-0.36 * ry)} ${f2(-1.06 * rx)} ${f2(0.06 * ry)} `
  + `C${f2(-1.04 * rx)} ${f2(0.46 * ry)} ${f2(-0.8 * rx)} ${f2(0.66 * ry)} ${f2(-0.5 * rx)} ${f2(0.72 * ry)} L${f2(-0.24 * rx)} ${f2(0.3 * ry)} `
  + `C${f2(-0.3 * rx)} ${f2(0.02 * ry)} ${f2(-0.24 * rx)} ${f2(-0.3 * ry)} ${f2(-0.1 * rx)} ${f2(-0.6 * ry)} Z`;
/** لحية قصيرة رمادية على خط الفك (شعر لا ملامح) */
const beard = (rx: number, ry: number) =>
  `M${f2(-0.2 * rx)} ${f2(0.12 * ry)} C${f2(-0.18 * rx)} ${f2(0.62 * ry)} ${f2(0.1 * rx)} ${f2(1.12 * ry)} ${f2(0.6 * rx)} ${f2(1.12 * ry)} `
  + `C${f2(0.92 * rx)} ${f2(1.1 * ry)} ${f2(1.04 * rx)} ${f2(0.8 * ry)} ${f2(1.0 * rx)} ${f2(0.42 * ry)} `
  + `C${f2(0.7 * rx)} ${f2(0.5 * ry)} ${f2(0.3 * rx)} ${f2(0.36 * ry)} ${f2(-0.2 * rx)} ${f2(0.12 * ry)} Z`;
const kufi = (rx: number, ry: number) =>
  `M${f2(-1.0 * rx)} ${f2(-0.36 * ry)} C${f2(-0.94 * rx)} ${f2(-1.14 * ry)} ${f2(0.9 * rx)} ${f2(-1.14 * ry)} ${f2(1.0 * rx)} ${f2(-0.42 * ry)} `
  + `C${f2(0.4 * rx)} ${f2(-0.54 * ry)} ${f2(-0.4 * rx)} ${f2(-0.5 * ry)} ${f2(-1.0 * rx)} ${f2(-0.36 * ry)} Z`;

/** الكف في إطار اليد: الأصل عند الرسغ و+x على امتداد الساعد؛ المفتوحة بإبهام إلى الأمام */
const handPath = (len: number, open: boolean) => {
  const palm = `M0 ${f2(-0.36 * len)} C${f2(0.55 * len)} ${f2(-0.52 * len)} ${f2(1.08 * len)} ${f2(-0.34 * len)} ${f2(1.08 * len)} 0 `
    + `C${f2(1.08 * len)} ${f2(0.34 * len)} ${f2(0.55 * len)} ${f2(0.48 * len)} 0 ${f2(0.34 * len)} Z`;
  if (!open) return palm;
  return `${palm} M${f2(0.12 * len)} ${f2(-0.3 * len)} C${f2(0.26 * len)} ${f2(-0.8 * len)} ${f2(0.56 * len)} ${f2(-0.86 * len)} ${f2(0.62 * len)} ${f2(-0.58 * len)} `
    + `C${f2(0.6 * len)} ${f2(-0.4 * len)} ${f2(0.46 * len)} ${f2(-0.3 * len)} ${f2(0.32 * len)} ${f2(-0.22 * len)} Z`;
};
/** الحذاء في إطار الكاحل: الأرض عند y = +FOOT_H، والمقدمة إلى +x */
const shoePath = (k: number) =>
  `M${f2(-4 * k)} ${f2(-2 * k)} C${f2(-4 * k)} ${f2(-4.6 * k)} ${f2(2 * k)} ${f2(-4.6 * k)} ${f2(5 * k)} ${f2(-3 * k)} `
  + `C${f2(9 * k)} ${f2(-2.2 * k)} ${f2(11 * k)} ${f2(-0.8 * k)} ${f2(11 * k)} ${f2(1.2 * k)} C${f2(11 * k)} ${f2(2.8 * k)} ${f2(9.6 * k)} ${f2(3 * k)} ${f2(8 * k)} ${f2(3 * k)} `
  + `L${f2(-3.4 * k)} ${f2(3 * k)} C${f2(-4.6 * k)} ${f2(3 * k)} ${f2(-4.6 * k)} ${f2(1 * k)} ${f2(-4 * k)} ${f2(-2 * k)} Z`;

// ───────────────────────── الشخصية ─────────────────────────

export const Figure: React.FC<FigureProps> = (p) => {
  const D = DIM[p.role];
  const { pose, outfit: o, f, ink } = p;
  const id = p.id;
  const robe = p.role === "elder" || p.role === "woman";
  const hipH = hipHeight(p.role, pose.legs);
  const H: V2 = [0, -hipH];
  const lean = pose.lean;
  const cs = Math.cos(rad(lean)), sn = Math.sin(rad(lean));
  const tf = (x: number, y: number): V2 => [H[0] + x * cs - y * sn, H[1] + x * sn + y * cs];
  const T = D.torso, wf = D.wf;

  // الساقان
  const leg = (a: [number, number], hx: number): V2[] => {
    const hip: V2 = [hx, H[1]];
    const knee = add(hip, down(a[0]), D.thigh);
    return [hip, knee, add(knee, down(a[1]), D.shin)];
  };
  const LN = leg(pose.legs.near, 2 * wf), LF = leg(pose.legs.far, -2.5 * wf);

  // الذراعان
  const N = tf(0, -T);
  const arm = (a: [number, number], S: V2): V2[] => {
    const e = add(S, down(lean + a[0]), D.upper);
    return [S, e, add(e, down(lean + a[0] + a[1]), D.fore)];
  };
  const AN = arm(pose.near, tf(1.5 * wf, -T + 5.5)), AF = arm(pose.far, tf(-3 * wf, -T + 6));

  // الرأس
  const ha = lean + pose.head;
  const neckTop = add(N, up(ha), D.neck);
  const C = add(add(neckTop, up(ha), D.hr[1] * 0.8), [Math.cos(rad(ha)), Math.sin(rad(ha))], 1.4);
  const [rx, ry] = D.hr;

  const P = (part: string, d: string, r: Ramp, children?: React.ReactNode, s?: number) => (
    <Paint key={part} id={`${id}-${part}`} d={d} r={r} f={f} ink={ink} s={s ?? (p.role === "child" ? 2.4 : 3.2)}>{children}</Paint>
  );

  const shoe = (L: V2[], key: string, r: Ramp) => {
    const a = L[2]!;
    const lift = Math.max(0, -a[1] - FOOT_H);
    const rot = lift > 0.5 ? Math.min(42, (Math.asin(Math.min(1, lift / (D.foot * 0.8))) * 180) / Math.PI) : 0;
    const k = D.foot / 13.5;
    return (
      <g key={key} transform={`translate(${f2(a[0])} ${f2(a[1])}) rotate(${f2(rot)} ${f2(9 * k)} ${f2(3 * k)})`}>
        <Paint id={`${id}-${key}`} d={shoePath(k)} r={r} f={f} ink={ink} s={1.4} />
      </g>
    );
  };

  const hand = (A: V2[], key: string, kind: Hand | undefined) => {
    if (kind === "hidden") return null;
    const w = A[2]!, e = A[1]!;
    const ang = (Math.atan2(w[1] - e[1], w[0] - e[0]) * 180) / Math.PI;
    return (
      <g key={key} transform={`translate(${f2(w[0])} ${f2(w[1])}) rotate(${f2(ang)})`}>
        <Paint id={`${id}-${key}`} d={handPath(D.hand, kind === "open")} r={SKIN} f={f} ink={ink} s={1.2} />
      </g>
    );
  };

  const sleeve = (A: V2[], key: string, r: Ramp) => P(key, taper(A, D.armW),
    r,
    <>
      {/* ثنية المرفق وحافة الكم */}
      <Fold d={`M${f2(lerp(A[0]!, A[1]!, 0.78)[0])} ${f2(lerp(A[0]!, A[1]!, 0.78)[1])} Q${f2(A[1]![0])} ${f2(A[1]![1])} ${f2(lerp(A[1]!, A[2]!, 0.22)[0])} ${f2(lerp(A[1]!, A[2]!, 0.22)[1])}`} r={r} f={f} w={1} />
      <path d={taper([lerp(A[1]!, A[2]!, 0.86), A[2]!], [D.armW[2] + 1, D.armW[2] + 1])} fill={f === "c" ? r.deep : r.shade} opacity={0.55} />
    </>,
    p.role === "child" ? 1.8 : 2.4);

  const trousers = (L: V2[], key: string) => P(key, taper(L, D.legW), o.bottom,
    <Fold d={`M${f2(lerp(L[0]!, L[1]!, 0.7)[0] + 2)} ${f2(lerp(L[0]!, L[1]!, 0.7)[1])} Q${f2(L[1]![0] + 3)} ${f2(L[1]![1])} ${f2(lerp(L[1]!, L[2]!, 0.3)[0] + 2)} ${f2(lerp(L[1]!, L[2]!, 0.3)[1])}`} r={o.bottom} f={f} />,
    2.4);

  // ── اللباس ──
  const shirtPts = (hem: number): V2[] => [
    tf(-7 * wf, -T - 0.5), tf(-14 * wf, -T + 5), tf(-15.4 * wf, -T + 22), tf(-15.8 * wf, hem), tf(0, hem + 1.6), tf(13.8 * wf, hem + 0.6),
    tf(14 * wf, -T + 18), tf(10.6 * wf, -T + 4), tf(3 * wf, -T - 1.2),
  ];
  const robePath = () => {
    const wide = p.role === "woman" ? 1.12 : 1;
    const pts: V2[] = [
      tf(-7 * wf, -T - 0.5), tf(-15 * wf * wide, -T + 5), tf(-16.6 * wf * wide, -T + 24), tf(-17.4 * wf * wide, 4), tf(15 * wf * wide, 2),
      tf(14.6 * wf, -T + 18), tf(10.6 * wf, -T + 4), tf(3 * wf, -T - 1.2),
    ];
    for (const L of [LN, LF]) {
      const kn = L[1]!, an = L[2]!;
      const w = D.legW[1] / 2 + 1;
      pts.push([kn[0] + w, kn[1]], [kn[0] - w, kn[1]], [kn[0], kn[1] - w]);
      pts.push([an[0] + D.legW[2] / 2 + 3.5 * wide, an[1] - 1.2], [an[0] - D.legW[2] / 2 - 2.5 * wide, an[1] - 1.2]);
    }
    return smoothClosed(hull(pts), 0.9);
  };
  const robeFolds = (r: Ramp) => {
    const w1 = tf(5, -4), w2 = tf(-6, -2), w3 = tf(-1, 2);
    const kn = LN[1]!, an = LN[2]!, kf = LF[1]!, af = LF[2]!;
    const mid = lerp(an, af, 0.5);
    return (
      <>
        <Fold d={`M${f2(w1[0])} ${f2(w1[1])} Q${f2(kn[0] - 2)} ${f2(kn[1])} ${f2(an[0] + 1)} ${f2(an[1] - 4)}`} r={r} f={f} w={1.2} />
        <Fold d={`M${f2(w2[0])} ${f2(w2[1])} Q${f2(kf[0] - 3)} ${f2(kf[1])} ${f2(af[0] - 3)} ${f2(af[1] - 4)}`} r={r} f={f} w={1.2} />
        <Fold d={`M${f2(w3[0])} ${f2(w3[1])} Q${f2(mid[0])} ${f2((w3[1] + mid[1]) / 2)} ${f2(mid[0])} ${f2(mid[1] - 4)}`} r={r} f={f} w={0.9} o={0.6} />
        <Fold d={`M${f2(tf(-10, -T + 10)[0])} ${f2(tf(-10, -T + 10)[1])} Q${f2(tf(-12, -T + 30)[0])} ${f2(tf(-12, -T + 30)[1])} ${f2(tf(-9, -6)[0])} ${f2(tf(-9, -6)[1])}`} r={r} f={f} w={1} o={0.6} />
      </>
    );
  };

  const head = () => {
    if (p.role === "woman") return null;
    const hair = p.role === "child" ? hairChild(rx, ry) : p.role === "elder" ? hairElder(rx, ry) : hairYoung(rx, ry);
    return (
      <g key="head" transform={`translate(${f2(C[0])} ${f2(C[1])}) rotate(${f2(ha)})`}>
        {P("face", ellipse(0, 0, rx, ry), SKIN, undefined, 2)}
        {P("hair", hair, o.hair, <Fold d={`M${f2(-0.7 * rx)} ${f2(-0.7 * ry)} Q${f2(-0.2 * rx)} ${f2(-0.9 * ry)} ${f2(0.4 * rx)} ${f2(-0.72 * ry)}`} r={o.hair} f={f} w={0.8} o={0.5} />, 1.6)}
        {p.role === "elder" ? P("beard", beard(rx, ry), o.hair, undefined, 1.4) : null}
        {p.role === "elder" && o.cap ? P("cap", kufi(rx, ry), o.cap, <Fold d={`M${f2(-0.9 * rx)} ${f2(-0.5 * ry)} Q0 ${f2(-0.62 * ry)} ${f2(0.9 * rx)} ${f2(-0.54 * ry)}`} r={o.cap} f={f} w={0.8} />, 1.4) : null}
      </g>
    );
  };

  // الخمار: من أعلى الرأس إلى ما تحت الصدر، يغطي الكتفين والعضدين، والوجه بيضاوي بلا ملامح
  const khimar = () => {
    const circle: V2[] = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return [C[0] + Math.cos(a) * (rx + 3), C[1] + Math.sin(a) * (ry + 2.6)] as V2;
    });
    const cape: V2[] = [tf(-19.5, -T + 8), tf(-20, -T + 26), tf(-15, -T + 40), tf(2, -T + 41), tf(15, -T + 35), tf(17, -T + 18), tf(13.5, -T + 6)];
    const d = smoothClosed(hull([...circle, ...cape]), 0.85);
    const chin = add(C, down(ha), ry * 0.9);
    const b1 = tf(-6, -T + 39), b2 = tf(8, -T + 38), b3 = tf(-14, -T + 37);
    return (
      <g key="khimar">
        {P("khimar", d, o.over, (
          <>
            <Fold d={`M${f2(chin[0])} ${f2(chin[1] + 2)} Q${f2(b1[0] + 2)} ${f2((chin[1] + b1[1]) / 2)} ${f2(b1[0])} ${f2(b1[1])}`} r={o.over} f={f} w={1.2} />
            <Fold d={`M${f2(chin[0] + 3)} ${f2(chin[1] + 1)} Q${f2(b2[0])} ${f2((chin[1] + b2[1]) / 2)} ${f2(b2[0])} ${f2(b2[1])}`} r={o.over} f={f} w={1.1} />
            <Fold d={`M${f2(C[0] - rx * 0.8)} ${f2(C[1] + ry * 0.5)} Q${f2(b3[0] + 1)} ${f2((C[1] + b3[1]) / 2)} ${f2(b3[0])} ${f2(b3[1])}`} r={o.over} f={f} w={1.1} />
          </>
        ), 3)}
        <g transform={`translate(${f2(C[0])} ${f2(C[1])}) rotate(${f2(ha)})`}>
          {/* حافة القماش حول الوجه، ثم الوجه نفسه: شكل واحد بلا ملامح */}
          <path d={ellipse(2.6, 1.6, 7.6, 9.6)} fill={f === "c" ? o.over.deep : o.over.shade} opacity={0.9} />
          {P("face", ellipse(2.8, 1.6, 6.5, 8.6), SKIN, undefined, 1.6)}
        </g>
      </g>
    );
  };

  // ما في اليد
  const carry = () => {
    const w = AN[2]!, e = AN[1]!;
    const dir: V2 = (() => { const L = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1; return [(w[0] - e[0]) / L, (w[1] - e[1]) / L]; })();
    const hc = add(w, dir, D.hand * 0.55);
    if (p.carry === "cane") {
      const d = `M${f2(hc[0] - 1.6)} ${f2(hc[1] - 3)} L${f2(hc[0] + 1.6)} ${f2(hc[1] - 3)} L${f2(hc[0] + 4.4)} -0.5 L${f2(hc[0] + 1.4)} -0.5 Z`;
      return <Paint key="cane" id={`${id}-cane`} d={d} r={o.shoes} f={f} ink={ink} s={0.8} />;
    }
    if (p.carry === "tea") {
      const g = `M${f2(hc[0] - 3.4)} ${f2(hc[1] - 9)} L${f2(hc[0] + 3.4)} ${f2(hc[1] - 9)} C${f2(hc[0] + 2)} ${f2(hc[1] - 4)} ${f2(hc[0] + 3)} ${f2(hc[1] - 1)} ${f2(hc[0] + 2.2)} ${f2(hc[1] + 1.5)} L${f2(hc[0] - 2.2)} ${f2(hc[1] + 1.5)} C${f2(hc[0] - 3)} ${f2(hc[1] - 1)} ${f2(hc[0] - 2)} ${f2(hc[1] - 4)} ${f2(hc[0] - 3.4)} ${f2(hc[1] - 9)} Z`;
      return <Paint key="tea" id={`${id}-tea`} d={g} r={{ base: "#E9A23B", shade: "#B86A1E", deep: "#7A4012", light: "#F7CE7A", token: "neutral" }} f={f} ink={ink} s={1} />;
    }
    if (p.carry === "vial") {
      const v = `M${f2(hc[0] - 2.2)} ${f2(hc[1] - 12)} L${f2(hc[0] + 2.2)} ${f2(hc[1] - 12)} L${f2(hc[0] + 2.2)} ${f2(hc[1] - 9)} C${f2(hc[0] + 5)} ${f2(hc[1] - 8)} ${f2(hc[0] + 5)} ${f2(hc[1] - 1)} ${f2(hc[0])} ${f2(hc[1] - 1)} C${f2(hc[0] - 5)} ${f2(hc[1] - 1)} ${f2(hc[0] - 5)} ${f2(hc[1] - 8)} ${f2(hc[0] - 2.2)} ${f2(hc[1] - 9)} Z`;
      return <Paint key="vial" id={`${id}-vial`} d={v} r={{ base: "#E8B13A", shade: "#B9781B", deep: "#7D4A10", light: "#FFE08A", token: "neutral" }} f={f} ink={ink} s={1} />;
    }
    return null;
  };

  const apron = () => {
    if (!p.apron) return null;
    const d = smoothClosed([tf(-11, -T + 16), tf(-13, 6), tf(-12, 26), tf(0, 28), tf(12.5, 26), tf(13.4, 2), tf(12.6, -T + 14), tf(1, -T + 12)], 0.8);
    const s1 = tf(-6, -T + 13), s2 = N;
    return (
      <g key="apron">
        <path d={`M${f2(s1[0])} ${f2(s1[1])} L${f2(s2[0] - 2)} ${f2(s2[1] + 1)}`} stroke={o.over.deep} strokeWidth={1.4} />
        {P("apron", d, o.over, <Fold d={`M${f2(tf(2, -10)[0])} ${f2(tf(2, -10)[1])} L${f2(tf(3, 24)[0])} ${f2(tf(3, 24)[1])}`} r={o.over} f={f} w={1} />, 2.6)}
      </g>
    );
  };

  // ظل على الأرض تحت القدمين والورك
  const gx = (H[0] + (LN[2]![0] + LF[2]![0]) / 2) / 2;
  const span = Math.abs(LN[2]![0] - LF[2]![0]) / 2 + (p.role === "child" ? 12 : 18);

  const neck = taper([N, add(neckTop, up(ha), 1.5)], [D.neckW, D.neckW * 0.92]);

  return (
    <g transform={`translate(${f2(p.x)} ${f2(p.y)}) scale(${f2(p.s * p.facing)} ${f2(p.s)})`} opacity={p.opacity}>
      <ellipse cx={gx} cy={0.4} rx={span} ry={span * 0.12} fill={p.shadow ?? "#3A2A18"} opacity={0.2} />
      {/* الخلف: الذراع والساق البعيدتان */}
      {robe ? null : shoe(LF, "fshoe", o.shoes)}
      {robe ? null : trousers(LF, "fleg")}
      {sleeve(AF, "farm", robe ? o.top : o.top)}
      {hand(AF, "fhand", pose.farHand)}
      {robe ? <>{shoe(LF, "fshoe", o.shoes)}{shoe(LN, "nshoe", o.shoes)}</> : null}
      {robe ? null : shoe(LN, "nshoe", o.shoes)}
      {robe ? null : trousers(LN, "nleg")}
      {P("neck", neck, SKIN, undefined, 1.2)}
      {robe
        ? P("robe", robePath(), o.top, robeFolds(o.top), 3.4)
        : P("shirt", smoothClosed(shirtPts(p.role === "child" ? 8 : 14), 0.95), o.top, (
          <>
            <Fold d={`M${f2(tf(7 * wf, -T + 1)[0])} ${f2(tf(7 * wf, -T + 1)[1])} L${f2(tf(9 * wf, -T + 16)[0])} ${f2(tf(9 * wf, -T + 16)[1])}`} r={o.top} f={f} w={1} />
            <Fold d={`M${f2(tf(-9 * wf, -T + 12)[0])} ${f2(tf(-9 * wf, -T + 12)[1])} Q${f2(tf(-11 * wf, 0)[0])} ${f2(tf(-11 * wf, 0)[1])} ${f2(tf(-8 * wf, 12)[0])} ${f2(tf(-8 * wf, 12)[1])}`} r={o.top} f={f} w={1} o={0.6} />
            <Fold d={`M${f2(tf(-14 * wf, 2)[0])} ${f2(tf(-14 * wf, 2)[1])} Q${f2(tf(0, 6)[0])} ${f2(tf(0, 6)[1])} ${f2(tf(13 * wf, 1)[0])} ${f2(tf(13 * wf, 1)[1])}`} r={o.top} f={f} w={0.9} o={0.5} />
            <path d={taper([tf(-7 * wf, -T - 0.5), tf(0, -T - 0.2), tf(4 * wf, -T - 1)], [3, 3.4, 2.6])} fill={f === "c" ? o.top.deep : o.top.shade} opacity={0.75} />
          </>
        ), 3)}
      {p.role === "elder" ? P("vest", smoothClosed([tf(-6.5, -T + 0.5), tf(-15.6, -T + 6), tf(-17, -T + 24), tf(-17.2, 7), tf(-4, 9), tf(8.6, 8), tf(7.2, -T + 14), tf(4.4, -T + 3)], 0.85), o.over,
        <Fold d={`M${f2(tf(-12, -T + 12)[0])} ${f2(tf(-12, -T + 12)[1])} Q${f2(tf(-14, -T + 30)[0])} ${f2(tf(-14, -T + 30)[1])} ${f2(tf(-12, 4)[0])} ${f2(tf(-12, 4)[1])}`} r={o.over} f={f} w={1} />, 2.8) : null}
      {apron()}
      {head()}
      {/* الأمام: الذراع القريبة، وما في اليد، والخمار فوق الكتفين */}
      {sleeve(AN, "narm", o.top)}
      {p.carry === "cane" ? carry() : null}
      {hand(AN, "nhand", pose.nearHand)}
      {p.carry && p.carry !== "cane" ? carry() : null}
      {p.role === "woman" ? khimar() : null}
    </g>
  );
};
