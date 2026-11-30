/**
 * شخصية «دفاتر الزمن» بلا ملامح بأزياء الحضارات (costumes.ts)، بنِسَب النموذج «ب» (سبعة رؤوس: جسد أطول ورأس أصغر)
 * مرسومة بأسلوب «أ» المبسّط (خط حبر وغسل لوني مسطّح) — اعتمدها المالك ٣٠ نوفمبر بأربعة تعديلات طُبّقت هنا:
 * لحى طبيعية مستديرة، ودوران حقيقي في الثلاثة أرباع (الجسد والكتفان والرأس)، ولفّة مميزة لنساء كل حضارة، وطيات
 * هيماتيون مقوّسة لينة.
 *
 * ضوابط D249 في الرسم نفسه: الرأس بيضاوي سادة **بلا عينين ولا أنف ولا فم من الأصل**؛ تبقى اللحية كتلة واحدة وغطاء الرأس
 * والشعر والثياب. المرأة بثوب واسع مستقيم إلى الكعبين بلا حزام ولا خصر، وساتر إلى ما تحت الصدر.
 *
 * الوحدة: ارتفاع الرأس = 1، والأرض y=0 والأعلى سالب، والجهة القريبة (جهة الالتفات) +x. `turn` من 0 (أمامي) إلى 1 (ثلاثة
 * أرباع): يضيق الجسد ويميل خط منتصفه نحو الجهة القريبة، ويختفي الكتف البعيد خلفه، ويلتفت الرأس ويظهر الشعر أو القلنسوة
 * من خلفه. الوضعية: زاويتا الذراعين (من الأسفل نحو +x، ثم ثني المرفق)، والساقان (وقوف، خطوة، مشي، جلوس).
 */
import React from "react";
import { C } from "../horizon/kit";
import { COSTUMES, type Costume, type CostumeId } from "./costumes";

export type EraLegs = "stand" | "step" | "stride" | "sit";
export type EraPose = { near: [number, number]; far: [number, number]; legs: EraLegs; head?: number };
export type EraProp = "scroll" | "tablet" | "jar" | "sack" | "staff" | "satchel";

export const ERA_POSES = {
  stand: { near: [8, 6], far: [-6, 6], legs: "stand" },
  raise: { near: [125, -10], far: [-6, 8], legs: "step", head: -6 },
  holdScroll: { near: [38, 72], far: [28, 80], legs: "stand", head: 10 },
  gesture: { near: [62, 38], far: [44, 44], legs: "step", head: 4 },
  point: { near: [100, -6], far: [-6, 8], legs: "step", head: 2 },
  write: { near: [52, 58], far: [36, 70], legs: "sit", head: 16 },
  withhold: { near: [52, 58], far: [-148, 40], legs: "sit", head: 12 },
  /** D274: كف مفتوحة مرفوعة بذراع منحنية لينة (العضد إلى الخلف وأعلى، والمرفق منثنٍ ~٤٨° والساعد إلى أعلى) */
  offer: { near: [52, 58], far: [-122, -48], legs: "sit", head: 12 },
  command: { near: [88, 0], far: [-12, 74], legs: "step", head: 4 },
  pour: { near: [64, 44], far: [50, 50], legs: "step", head: 12 },
  receive: { near: [44, 28], far: [-6, 10], legs: "step", head: 6 },
  scribe: { near: [48, 60], far: [34, 72], legs: "sit", head: 14 },
  walkStaff: { near: [26, 28], far: [-20, 12], legs: "stride", head: 2 },
  walk: { near: [-22, 16], far: [24, 12], legs: "stride" },
} as const satisfies Record<string, EraPose>;

const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const col = (h: string) => mixHex(h, C.page, 0.1);
const dark = (h: string, t = 0.18) => mixHex(h, "#2B1E14", t);
type Pt = [number, number];
const P = (...p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(3)} ${q[1].toFixed(3)}`).join(" ");
const f = (n: number) => n.toFixed(3);
/** منحنى ناعم يمر بالنقاط (كاتمل-روم إلى بيزييه مكعب)؛ cont: يكمل المسار بلا M */
const smooth = (p: Pt[], cont = false) => {
  let d = `${cont ? "L" : "M"}${f(p[0]![0])} ${f(p[0]![1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c2 = p[i + 1]!, e = p[i + 2] ?? c2;
    d += ` C${f(b[0] + (c2[0] - a[0]) / 6)} ${f(b[1] + (c2[1] - a[1]) / 6)} ${f(c2[0] - (e[0] - b[0]) / 6)} ${f(c2[1] - (e[1] - b[1]) / 6)} ${f(c2[0])} ${f(c2[1])}`;
  }
  return d;
};

const SHY = -5.72, WY = -4.25, L1 = 1.35, L2 = 1.2, SIT_DROP = 1.4, HIP_SIT = -2.15;

/** هندسة الالتفات: عرض الجهة القريبة والبعيدة حول خط منتصف مائل */
const geom = (c: Costume, t: number) => {
  const woman = c.sex === "woman";
  const S = woman ? 0.8 : 0.92;
  const cx = 0.22 * t;
  const nw = (b: number) => cx + b * (1 - 0.06 * t);
  const fw = (b: number) => cx - b * (1 - 0.45 * t);
  return { woman, S, cx, nw, fw, hx: 0.3 * t };
};
const shoulderOf = (g: ReturnType<typeof geom>, up: number, which: "near" | "far"): Pt =>
  which === "near" ? [g.nw(g.S) - 0.1, SHY + 0.14 + up] : [g.fw(g.S) + 0.1, SHY + 0.14 + up + 0.04];
const armPts = (sh: Pt, a: readonly [number, number]): [Pt, Pt, Pt, Pt] => {
  const r = Math.PI / 180;
  const e: Pt = [sh[0] + L1 * Math.sin(a[0] * r), sh[1] + L1 * Math.cos(a[0] * r)];
  const dx = Math.sin((a[0] + a[1]) * r), dy = Math.cos((a[0] + a[1]) * r);
  const w: Pt = [e[0] + L2 * dx, e[1] + L2 * dy];
  return [sh, e, w, [w[0] + 0.13 * dx, w[1] + 0.13 * dy]];
};

/** موضع اليد على الشاشة (لوضع ورقة أو مكتب عندها) */
export const eraHand = (id: CostumeId, turn: number, pose: EraPose, x: number, ground: number, u: number, facing: 1 | -1, which: "near" | "far" = "near"): Pt => {
  const g = geom(COSTUMES[id], turn);
  const up = pose.legs === "sit" ? SIT_DROP : 0;
  const h = armPts(shoulderOf(g, up, which), pose[which])[3];
  return [x + facing * u * h[0], ground + u * h[1]];
};
/** أعلى الرأس على الشاشة */
export const eraTop = (pose: EraPose, ground: number, u: number) => ground - u * (7 - (pose.legs === "sit" ? SIT_DROP : 0));

export const EraFigure: React.FC<{ id: CostumeId; turn?: number; pose?: EraPose; prop?: EraProp; x: number; ground: number; u: number; facing?: 1 | -1; uid: string; fid?: string }> = ({
  id, turn = 0, pose = ERA_POSES.stand as EraPose, prop, x, ground, u, facing = 1, uid, fid = "e",
}) => {
  const c: Costume = COSTUMES[id];
  const t = Math.max(0, Math.min(1, turn));
  const g = geom(c, t);
  const { woman, S, cx, nw, fw, hx } = g;
  const sit = pose.legs === "sit";
  const up = sit ? SIT_DROP : 0;
  const ink = { stroke: C.ink, strokeWidth: 0.035, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const hem = -c.tunic.hem;
  const knee = c.tunic.hem > 1;
  const hw = knee ? 0.95 : woman ? 1.2 : 1.05;
  const sk = pose.legs === "stride" ? 0.3 : pose.legs === "step" ? 0.14 : 0;
  const skin = col(c.skin);
  const tunic = col(c.tunic.color);
  const trim = col(c.tunic.trim);
  const clipId = `${uid}-${fid}-${id}-${t ? "q" : "f"}-t`;
  const hc = col(c.headColor);

  // ── الثوب ──
  const tunicPath = woman || !knee
    ? `M${f(fw(S))} ${SHY} Q${f(cx)} ${SHY - 0.08} ${f(nw(S))} ${SHY} C${f(nw(S) + 0.12)} -4 ${f(nw(hw) + sk)} -1.8 ${f(nw(hw) + sk)} ${f(hem)} Q${f(cx + sk * 0.6)} ${f(hem + 0.06)} ${f(fw(hw) + sk * 0.4)} ${f(hem)} C${f(fw(hw))} -1.8 ${f(fw(S) - 0.12)} -4 ${f(fw(S))} ${SHY} Z`
    : `M${f(fw(S))} ${SHY} Q${f(cx)} ${SHY - 0.08} ${f(nw(S))} ${SHY} L${f(nw(0.74))} ${WY} L${f(nw(hw) + sk)} ${f(hem)} Q${f(cx + sk * 0.6)} ${f(hem + 0.05)} ${f(fw(hw) + sk * 0.4)} ${f(hem)} L${f(fw(0.74))} ${WY} Z`;
  // الجلوس: الجذع إلى الورك، والحِجر فوق الفخذين حتى الركبة ثم إلى الطرف
  const hemS = knee ? -1.3 : -0.25;
  const upperTorso = `M${f(fw(S))} ${SHY} Q${f(cx)} ${SHY - 0.08} ${f(nw(S))} ${SHY} L${f(nw(0.74))} ${WY} L${f(nw(0.8))} -3.45 L${f(fw(0.82))} -3.45 L${f(fw(0.74))} ${WY} Z`;
  const lap = `M${f(fw(0.82))} ${HIP_SIT - 0.35} L${f(nw(0.8))} ${HIP_SIT - 0.35} L1.42 ${HIP_SIT - 0.3} Q1.72 ${HIP_SIT - 0.2} 1.56 ${HIP_SIT + 0.25} L1.6 ${hemS} Q1.3 ${hemS + 0.05} 1.0 ${hemS} L0.95 ${HIP_SIT + 0.3} L${f(fw(0.82))} ${HIP_SIT + 0.3} Z`;

  // ── الساقان والقدمان ──
  const legs = (() => {
    const fx = 0.1 * t;
    const nf = sit ? 1.42 : nw(0.3) + fx + (pose.legs === "stride" ? 0.5 : pose.legs === "step" ? 0.28 : 0);
    const ff = sit ? 1.2 : fw(0.3) + fx + (pose.legs === "stride" ? -0.35 : 0);
    const top = sit ? hemS + 0.05 : hem + 0.05;
    const feet = (
      <g>
        <ellipse cx={ff} cy={-0.06} rx={0.24} ry={0.09} fill={col("#4A3426")} {...ink} />
        <ellipse cx={nf + 0.04} cy={-0.06} rx={0.26} ry={0.1} fill={col("#5A3E2A")} {...ink} />
      </g>
    );
    if (c.legs === "covered" && !sit) return feet;
    const trousers = c.legs === "trousers";
    const bare = c.legs === "bare-sandal";
    const lw = trousers ? 0.3 : 0.22;
    const lc = trousers ? col(c.trousers ?? "#4E6A5A") : bare ? skin : col("#4A3426");
    const startX = (foot: number) => (sit ? foot - 0.12 : (foot + cx) / 2);
    return (
      <g>
        {[ff, nf].map((lx, i) => (
          <g key={i}>
            <path d={P([startX(lx), top], [lx - 0.02, -0.12])} stroke={C.ink} strokeWidth={lw + 0.07} strokeLinecap="round" />
            <path d={P([startX(lx), top], [lx - 0.02, -0.12])} stroke={i ? lc : dark(lc, 0.12)} strokeWidth={lw} strokeLinecap="round" />
            {bare ? [0.18, 0.36].map((yy) => <path key={yy} d={P([lx - 0.13, -yy], [lx + 0.09, -yy - 0.05])} stroke={col("#6B4A2A")} strokeWidth={0.04} />) : null}
          </g>
        ))}
        {feet}
      </g>
    );
  })();

  // ── الذراعان: طرف واحد منحنٍ لين يضيق من الكتف إلى الرسغ (قرار المالك ٣٠ نوفمبر: لا مفاصل مستديرة ظاهرة ولا قطع
  // خشبية) — منحنى بيزييه واحد من الكتف إلى الرسغ يمر قرب المرفق، بحافتين ناعمتين وخط حبر على الجانبين وحدهما، ويد لينة
  // ممدودة في اتجاه الساعد. موضع اليد كما هو (eraHand) فلا تتحرك الأوراق والأدوات عن الأيدي.
  // في الثلاثة أرباع: الذراع البعيدة المتدلية تنزوي خلف الجذع (لا تتدلى خارجه كأن الجسد أمامي)
  const farA: readonly [number, number] = t > 0 && Math.abs(pose.far[0]) < 20 ? [pose.far[0] + 16 * t, pose.far[1]] : pose.far;
  const arms = { near: armPts(shoulderOf(g, up, "near"), pose.near), far: armPts(shoulderOf(g, up, "far"), farA) };
  const long = c.tunic.sleeves === "long";
  const armColor = (far: boolean) => (far ? dark(tunic, 0.12) : tunic);
  const skinOf = (far: boolean) => (far ? dark(skin, 0.1) : skin);
  /** الطرف بين t0 وt1 على منحنى الذراع: مسار الملء، وخطا الحافتين (وقوس الكتف إن بدأ منه) */
  const limb = (which: "near" | "far", t0: number, t1: number, grow = 0) => {
    const [sh, e, w] = arms[which];
    const m: Pt = [(sh[0] + w[0]) / 2, (sh[1] + w[1]) / 2];
    const k = 0.72; // 1 = يمر بالمرفق تمامًا؛ أقل = انحناء ألين
    const cp: Pt = [e[0] + (e[0] - m[0]) * k, e[1] + (e[1] - m[1]) * k];
    const at = (u: number): Pt => [(1 - u) ** 2 * sh[0] + 2 * (1 - u) * u * cp[0] + u * u * w[0], (1 - u) ** 2 * sh[1] + 2 * (1 - u) * u * cp[1] + u * u * w[1]];
    const tan = (u: number): Pt => { const d: Pt = [2 * (1 - u) * (cp[0] - sh[0]) + 2 * u * (w[0] - cp[0]), 2 * (1 - u) * (cp[1] - sh[1]) + 2 * u * (w[1] - cp[1])]; const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
    const half = (u: number) => (long ? 0.165 - 0.05 * u : 0.15 - 0.045 * u) + grow;
    const n = 14;
    const L: Pt[] = [], R: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const u = t0 + ((t1 - t0) * i) / n, p0 = at(u), d = tan(u), hw = half(u);
      L.push([p0[0] - d[1] * hw, p0[1] + d[0] * hw]); R.push([p0[0] + d[1] * hw, p0[1] - d[0] * hw]);
    }
    // الكتف مستدير (منحنى خلف أول النقاط)، وطرف القطعة الداخلي مفتوح بلا خط (يلتقي بما تحته بلا أثر)
    const s0 = at(t0), d0 = tan(t0), hw0 = half(t0);
    const cap = t0 === 0 ? `Q${f(s0[0] - d0[0] * hw0 * 1.5)} ${f(s0[1] - d0[1] * hw0 * 1.5)} ${f(L[0]![0])} ${f(L[0]![1])}` : `L${f(L[0]![0])} ${f(L[0]![1])}`;
    const fill = `${smooth(L)} L${f(R[n]![0])} ${f(R[n]![1])} ${smooth([...R].reverse(), true)} ${cap} Z`;
    const edges = `${smooth(L)} ${smooth(R)}${t0 === 0 ? ` M${f(R[0]![0])} ${f(R[0]![1])} ${cap}` : ""}`;
    return { fill, edges, endLine: `M${f(L[n]![0])} ${f(L[n]![1])} L${f(R[n]![0])} ${f(R[n]![1])}`, dir: tan(t1) };
  };
  const Limb = ({ which, t0, t1, color, grow, hemLine }: { which: "near" | "far"; t0: number; t1: number; color: string; grow?: number; hemLine?: boolean }) => {
    const l = limb(which, t0, t1, grow);
    return <g><path d={l.fill} fill={color} /><path d={hemLine ? `${l.edges} ${l.endLine}` : l.edges} fill="none" {...ink} /></g>;
  };
  const hand = (which: "near" | "far") => {
    const far = which === "far", h = arms[which][3], d = limb(which, 0, 1).dir;
    return <ellipse cx={h[0]} cy={h[1]} rx={0.155} ry={0.118} transform={`rotate(${f((Math.atan2(d[1], d[0]) * 180) / Math.PI)} ${f(h[0])} ${f(h[1])})`} fill={skinOf(far)} {...ink} />;
  };
  /** الذراع كلها قطعة واحدة (العضد بلون الكم القصير فوقها، أو الكم الطويل كله بحافة عند الرسغ) */
  const wholeArm = (which: "near" | "far") => {
    const far = which === "far";
    return (
      <g key={`a${which}`}>
        {Limb({ which, t0: 0, t1: 1, color: long ? armColor(far) : skinOf(far) })}
        {!long ? Limb({ which, t0: 0, t1: 0.4, color: armColor(far), grow: 0.02, hemLine: true }) : Limb({ which, t0: 0.9, t1: 1, color: trim, grow: 0.01 })}
        {hand(which)}
      </g>
    );
  };
  // للمرأة: الذراع كاملة تحت اللفّة، ثم الساعد وحده فوقها (القطعة نفسها على المنحنى نفسه، فلا خط عند الالتقاء)
  const upperArm = (which: "near" | "far") => {
    const far = which === "far";
    return <g key={`u${which}`}>{Limb({ which, t0: 0, t1: 1, color: long ? armColor(far) : skinOf(far) })}</g>;
  };
  const foreArm = (which: "near" | "far") => {
    const far = which === "far";
    return (
      <g key={`f${which}`}>
        {Limb({ which, t0: 0.5, t1: 1, color: long ? armColor(far) : skinOf(far) })}
        {long ? Limb({ which, t0: 0.9, t1: 1, color: trim, grow: 0.01 }) : null}
        {hand(which)}
      </g>
    );
  };
  const farInFront = arms.far[3][0] > cx + 0.15;

  // ── الرداء الخارجي للرجال ──
  const himation = (() => {
    const m = c.mantle;
    if (!m || m.kind === "kandys") return null;
    const mc = col(m.color), fold = dark(mc, 0.32), mt = col(m.trim);
    const full = m.kind === "fringed-shawl";
    if (sit) {
      return (
        <g>
          <path d={`M${f(fw(S) - 0.1)} ${SHY - 0.12 + up} C${f(fw(S) + 0.25)} ${SHY - 0.3 + up} ${f(fw(S) + 0.55)} ${SHY - 0.2 + up} ${f(fw(S) + 0.6)} ${SHY - 0.05 + up} C${f(cx + 0.1)} ${-4.9 + up} ${f(nw(0.55))} ${-4.0 + up} ${f(nw(0.8))} ${-3.45 + up} L${f(fw(0.82))} ${-3.45 + up} C${f(fw(S) - 0.25)} ${-4.2 + up} ${f(fw(S) - 0.25)} ${-5.0 + up} ${f(fw(S) - 0.1)} ${SHY - 0.12 + up} Z`} fill={mc} {...ink} />
          <path d={`M${f(fw(0.82))} ${HIP_SIT - 0.4} C0.4 ${HIP_SIT - 0.55} 1.3 ${HIP_SIT - 0.5} 1.5 ${HIP_SIT - 0.25} C1.7 ${HIP_SIT + 0.3} 1.7 -1.2 1.62 -0.95 C1.3 -0.85 1.1 -1.05 0.98 -1.0 C0.9 -1.5 0.6 ${HIP_SIT + 0.35} ${f(fw(0.82))} ${HIP_SIT + 0.3} Z`} fill={mc} {...ink} />
          {[0.3, 0.6].map((o) => <path key={o} d={`M${f(fw(S) + 0.4 - o * 0.2)} ${SHY + 0.35 + o * 0.5 + up} Q${f(cx + 0.1)} ${-4.6 + o * 0.5 + up} ${f(nw(0.7) - o * 0.1)} ${-3.6 + up}`} stroke={fold} strokeWidth={0.03} fill="none" />)}
          {[0.2, 0.55].map((o) => <path key={`l${o}`} d={`M${f(0.2 + o)} ${HIP_SIT - 0.38} Q${f(0.7 + o)} ${HIP_SIT} ${f(1.0 + o * 0.6)} -1.1`} stroke={fold} strokeWidth={0.03} fill="none" />)}
        </g>
      );
    }
    const bottom = full ? hem - 0.02 : -0.95;
    const d = `M${f(fw(S) - 0.1)} ${SHY - 0.12} C${f(fw(S) + 0.22)} ${SHY - 0.32} ${f(fw(S) + 0.55)} ${SHY - 0.22} ${f(fw(S) + 0.62)} ${SHY - 0.05}`
      + ` C${f(cx + 0.12)} -4.9 ${f(nw(0.6))} -4.05 ${f(nw(0.84))} -3.6`
      + ` C${f(nw(1.08) + sk * 0.4)} -3.2 ${f(nw(1.16) + sk)} -1.9 ${f(nw(1.06) + sk)} ${f(bottom)}`
      + ` C${f(cx + 0.45 + sk)} ${f(bottom + 0.2)} ${f(cx - 0.3)} ${f(bottom - 0.12)} ${f(fw(1.12))} ${f(bottom + 0.05)}`
      + ` C${f(fw(1.22))} -2.2 ${f(fw(S) - 0.32)} -3.8 ${f(fw(S) - 0.1)} ${SHY - 0.12} Z`;
    return (
      <g>
        <path d={d} fill={mc} {...ink} />
        {/* طيات مقوّسة لينة: تنحدر من الكتف البعيد نحو الورك القريب، ثم تتدلى بانحناء */}
        {[0.25, 0.5, 0.78, 1.05].map((o) => (
          <path key={o} d={`M${f(fw(S) + 0.45 - o * 0.28)} ${f(SHY + 0.25 + o * 0.45)} C${f(cx - 0.1 - o * 0.1)} ${f(-4.7 + o * 0.5)} ${f(nw(0.4))} ${f(-3.9 + o * 0.45)} ${f(nw(0.86) - o * 0.08 + sk * 0.3)} ${f(-3.3 + o * 0.5)}`} stroke={fold} strokeWidth={0.032} fill="none" opacity={0.85} />
        ))}
        {[-0.55, -0.1, 0.35, 0.75].map((o, i) => (
          <path key={`v${o}`} d={`M${f(cx + o + sk * 0.3)} ${-2.7 + i * 0.12} C${f(cx + o + 0.12)} -2.0 ${f(cx + o - 0.1)} -1.5 ${f(cx + o * 1.08 + sk * 0.5)} ${f(bottom + 0.1)}`} stroke={fold} strokeWidth={0.03} fill="none" opacity={0.7} />
        ))}
        <path d={`M${f(fw(S) + 0.62)} ${SHY - 0.05} C${f(cx + 0.12)} -4.9 ${f(nw(0.6))} -4.05 ${f(nw(0.84))} -3.6`} stroke={mt} strokeWidth={0.07} fill="none" />
        {full ? (
          <g>
            {Array.from({ length: 16 }, (_, i) => { const k = i / 15; const ex = fw(S) + 0.62 + (nw(0.84) - fw(S) - 0.62) * k, ey = SHY - 0.05 + (-3.6 - SHY + 0.05) * k; return <path key={i} d={P([ex, ey], [ex + 0.06, ey + 0.13])} stroke={mt} strokeWidth={0.035} />; })}
            {Array.from({ length: 18 }, (_, i) => { const xx = fw(1.12) + (nw(1.06) - fw(1.12)) * (i / 17); return <path key={`h${i}`} d={P([xx, bottom], [xx, bottom + 0.14])} stroke={mt} strokeWidth={0.035} />; })}
          </g>
        ) : null}
      </g>
    );
  })();
  const kandys = c.mantle?.kind === "kandys" ? (() => {
    const bottom = sit ? -2.4 : -1.95;
    // أمامي: على الكتفين بعرضهما. ثلاثة أرباع: يلتف مع الجسد، فطرفه القريب يختفي خلف الكتف القريب، والبعيد يبرز خلف الظهر
    const nearTop = nw(S) + 0.16 - 0.3 * t, nearBot = nw(S) + 0.48 - 0.62 * t;
    const farTop = fw(S) - 0.22 - 0.12 * t, farBot = fw(S) - 0.6 - 0.3 * t;
    return (
      <g>
        <path d={`M${f(farTop)} ${SHY + 0.02 + up} L${f(nearTop)} ${SHY + 0.02 + up} C${f(nearTop + 0.16)} ${-4 + up} ${f(nearBot - 0.06)} -3 ${f(nearBot)} ${bottom} L${f(farBot)} ${bottom} C${f(farBot + 0.05)} -3 ${f(farTop - 0.2)} ${-4 + up} ${f(farTop)} ${SHY + 0.02 + up} Z`} fill={col(c.mantle.color)} {...ink} />
        <path d={`M${f(farBot)} ${bottom} L${f(nearBot)} ${bottom}`} stroke={col(c.mantle.trim)} strokeWidth={0.07} />
        {t > 0 ? <path d={`M${f(farTop - 0.05)} ${SHY + 0.2 + up} C${f(farTop - 0.25)} ${-4 + up} ${f(farBot + 0.1)} -3 ${f(farBot + 0.12)} ${bottom + 0.05}`} stroke={dark(col(c.mantle.color), 0.3)} strokeWidth={0.03} fill="none" /> : null}
      </g>
    );
  })() : null;

  // ── الرأس ──
  const headCy = -6.5;
  const faceRx = 0.36 * (1 - 0.18 * t);
  const face = (rx = faceRx, ry = 0.48, cy = headCy, dx = 0) => <ellipse cx={hx + dx} cy={cy} rx={rx} ry={ry} fill={skin} {...ink} />;
  const beard = c.beard ? (() => {
    const b = c.beard;
    const bx = hx + 0.04 * t;
    const L = b.kind === "short" ? -5.92 : b.kind === "long-round" ? -5.66 : -5.5;
    const bc = col(b.color), bd = dark(bc, 0.35);
    const wn = 0.34 * (1 - 0.1 * t), wf = 0.34 * (1 - 0.3 * t);
    return (
      <g>
        {/* كتلة مستديرة طبيعية على الفك (لا مستطيل) */}
        <path d={`M${f(bx - wf)} -6.5 C${f(bx - wf - 0.04)} -6.15 ${f(bx - wf * 0.7)} ${f(L + 0.1)} ${f(bx)} ${f(L)} C${f(bx + wn * 0.7)} ${f(L + 0.1)} ${f(bx + wn + 0.04)} -6.15 ${f(bx + wn)} -6.5 C${f(bx + wn * 0.6)} -6.3 ${f(bx - wf * 0.6)} -6.3 ${f(bx - wf)} -6.5 Z`} fill={bc} {...ink} />
        {b.kind === "short" ? [-0.18, 0, 0.18].map((o) => <circle key={o} cx={bx + o} cy={L + 0.12 + Math.abs(o) * 0.25} r={0.06} fill={bd} opacity={0.5} />) : null}
        {b.kind !== "short" ? [0, 1, 2].map((k) => <path key={k} d={`M${f(bx - wf * (0.8 - k * 0.15))} ${f(-6.2 + k * 0.17)} Q${f(bx)} ${f(-6.1 + k * 0.17)} ${f(bx + wn * (0.8 - k * 0.15))} ${f(-6.2 + k * 0.17)}`} stroke={bd} strokeWidth={0.03} fill="none" />) : null}
        {b.kind === "long-curled" ? [-0.16, -0.05, 0.06, 0.17].map((o) => <circle key={`c${o}`} cx={bx + o} cy={L + 0.1 + Math.abs(o) * 0.2} r={0.055} fill={bd} />) : null}
      </g>
    );
  })() : null;
  const backMass = (color: string, top = -6.95, bottom = -6.2) => (t > 0 ? <path d={`M${f(hx - 0.1)} ${top} C${f(hx - 0.5)} ${top + 0.05} ${f(hx - 0.56)} ${bottom - 0.2} ${f(hx - 0.36)} ${bottom} L${f(hx - 0.05)} ${bottom} Z`} fill={color} {...ink} /> : null);
  const head = (() => {
    switch (c.head) {
      case "hair-short": return (
        <g>
          {backMass(hc)}
          {face()}
          {beard}
          <path d={`M${f(hx - 0.38 + 0.1 * t)} -6.52 C${f(hx - 0.48)} -7.2 ${f(hx + 0.44)} -7.2 ${f(hx + faceRx + 0.02)} -6.6 Q${f(hx + 0.3)} -6.86 ${f(hx + 0.05)} -6.88 Q${f(hx - 0.25)} -6.86 ${f(hx - 0.38 + 0.1 * t)} -6.52 Z`} fill={hc} {...ink} />
          {[-0.22, -0.08, 0.06, 0.2].map((o) => <circle key={o} cx={hx + o + 0.04 * t} cy={-6.88} r={0.06} fill={hc} />)}
        </g>
      );
      case "felt-cap": return (
        <g>
          {/* قلنسوة لبّاد لينة تغطي الرأس والأذنين والرقبة؛ في الثلاثة أرباع تبرز خلف الرأس وتميل قمتها للأمام */}
          <path d={`M${f(hx - 0.5 - 0.22 * t)} -5.72 C${f(hx - 0.62 - 0.26 * t)} -6.6 ${f(hx - 0.48 - 0.16 * t)} -7.22 ${f(hx + 0.04 + 0.2 * t)} -7.34 C${f(hx + 0.38 + 0.06 * t)} -7.28 ${f(hx + 0.52 - 0.04 * t)} -6.9 ${f(hx + 0.48 - 0.06 * t)} -5.72 Z`} fill={hc} {...ink} />
          {t > 0 ? <path d={`M${f(hx - 0.3)} -7.1 C${f(hx - 0.62)} -6.8 ${f(hx - 0.66)} -6.2 ${f(hx - 0.58)} -5.8`} stroke={dark(hc, 0.3)} strokeWidth={0.03} fill="none" /> : null}
          <path d={`M${f(hx - 0.3)} -7.0 Q${f(hx)} -7.12 ${f(hx + 0.3)} -7.0`} stroke={dark(hc, 0.3)} strokeWidth={0.03} fill="none" />
          {face(0.27 * (1 - 0.22 * t), 0.36, -6.42, 0.1 * t)}
          {beard}
        </g>
      );
      case "wig": return (
        <g>
          <path d={`M${f(hx - 0.46 - 0.08 * t)} -6.1 L${f(hx - 0.48 - 0.08 * t)} -6.78 C${f(hx - 0.46)} -7.14 ${f(hx + 0.46)} -7.14 ${f(hx + 0.48)} -6.78 L${f(hx + 0.46)} -6.1 Z`} fill={hc} {...ink} />
          {face(0.3 * (1 - 0.15 * t), 0.44, -6.45, 0.06 * t)}
          <path d={`M${f(hx - 0.3 + 0.08 * t)} -6.8 Q${f(hx + 0.06 * t)} -7.0 ${f(hx + 0.36)} -6.8 L${f(hx + 0.36)} -6.92 Q${f(hx)} -7.1 ${f(hx - 0.3 + 0.08 * t)} -6.92 Z`} fill={hc} />
        </g>
      );
      case "headband-long-hair": return (
        <g>
          <path d={`M${f(hx - 0.5 - 0.1 * t)} -5.66 L${f(hx - 0.52 - 0.1 * t)} -6.7 C${f(hx - 0.48)} -7.16 ${f(hx + 0.48)} -7.16 ${f(hx + 0.5)} -6.7 L${f(hx + 0.46)} -5.9 Z`} fill={hc} {...ink} />
          {face(0.31 * (1 - 0.15 * t), 0.45, -6.45, 0.06 * t)}
          {beard}
          <path d={`M${f(hx - 0.5)} -6.86 Q${f(hx)} -7.0 ${f(hx + 0.5)} -6.86`} stroke={col("#C9A25A")} strokeWidth={0.08} fill="none" />
        </g>
      );
      case "fillet-short-hair": return (
        <g>
          {backMass(hc, -6.95, -6.15)}
          {face()}
          {beard}
          <path d={`M${f(hx - 0.38 + 0.1 * t)} -6.55 C${f(hx - 0.48)} -7.2 ${f(hx + 0.44)} -7.2 ${f(hx + faceRx + 0.02)} -6.62 Q${f(hx)} -6.95 ${f(hx - 0.38 + 0.1 * t)} -6.55 Z`} fill={hc} {...ink} />
          <path d={`M${f(hx - 0.4)} -6.84 Q${f(hx)} -6.98 ${f(hx + 0.4)} -6.84`} stroke={col(c.belt ?? "#4A3A6A")} strokeWidth={0.08} fill="none" />
          {t > 0 ? <path d={`M${f(hx - 0.38)} -6.84 Q${f(hx - 0.6)} -6.6 ${f(hx - 0.56)} -6.2`} stroke={col(c.belt ?? "#4A3A6A")} strokeWidth={0.06} fill="none" /> : null}
        </g>
      );
      case "bronze-cap": return (
        <g>
          {face()}
          {beard}
          <path d={`M${f(hx - 0.42)} -6.68 C${f(hx - 0.44)} -7.28 ${f(hx + 0.44)} -7.28 ${f(hx + 0.42)} -6.68 Z`} fill={hc} {...ink} />
          <path d={`M${f(hx - 0.46)} -6.68 L${f(hx + 0.46)} -6.68`} stroke={dark(hc, 0.3)} strokeWidth={0.07} />
          <path d={`M${f(hx - 0.3 - 0.1 * t)} -7.12 Q${f(hx + 0.05)} -7.3 ${f(hx + 0.32)} -7.1`} stroke={dark(hc, 0.35)} strokeWidth={0.05} fill="none" />
        </g>
      );
      default: return null;
    }
  })();

  // ── لفّة المرأة (لكل حضارة طريقتها) ──
  const wrap = c.wrap;
  const womanBack = wrap?.kind === "persian-crown-veil" ? (
    <path d={`M${f(hx - 0.3)} -7.1 C${f(fw(S) - 0.5)} -6 ${f(fw(S) - 0.62)} -3 ${f(fw(S) - 0.52)} -1.15 L${f(fw(S) + 0.12)} -1.25 C${f(fw(S))} -3 ${f(hx - 0.1)} -6 ${f(hx + 0.3)} -7.0 Z`} fill={col(wrap.color)} {...ink} />
  ) : null;
  const womanFront = (() => {
    if (!wrap) return null;
    const wc = col(wrap.color), w2 = col(wrap.second), wt = col(wrap.trim), fold = dark(wc, 0.3);
    if (wrap.kind === "greek-mantle") return (
      <g>
        <path d={`M${f(hx - 0.62)} -6.45 C${f(hx - 0.7)} -7.3 ${f(hx + 0.66)} -7.3 ${f(hx + 0.6)} -6.45 C${f(hx + 0.66)} -6.0 ${f(nw(S) + 0.2)} -5.85 ${f(nw(S) + 0.26)} -5.3 C${f(nw(S) + 0.3)} -4.6 ${f(nw(0.92))} -3.9 ${f(nw(0.72))} -3.5 C${f(cx + 0.2)} -2.95 ${f(fw(0.6))} -2.3 ${f(fw(1.02))} -1.55 C${f(fw(1.18))} -2.4 ${f(fw(S) - 0.32)} -4.2 ${f(fw(S) - 0.28)} -5.3 C${f(fw(S) - 0.2)} -5.85 ${f(hx - 0.7)} -6.0 ${f(hx - 0.62)} -6.45 Z`} fill={wc} {...ink} />
        {[0.2, 0.45, 0.7].map((o) => <path key={o} d={`M${f(nw(S) - o * 0.5)} ${f(-5.2 + o * 0.25)} C${f(cx)} ${f(-4.3 + o * 0.4)} ${f(fw(0.4))} ${f(-3.3 + o * 0.4)} ${f(fw(0.85) + o * 0.1)} ${f(-2.2 + o * 0.25)}`} stroke={fold} strokeWidth={0.032} fill="none" />)}
        <path d={`M${f(nw(0.72))} -3.5 C${f(cx + 0.2)} -2.95 ${f(fw(0.6))} -2.3 ${f(fw(1.02))} -1.55`} stroke={wt} strokeWidth={0.07} fill="none" />
        <path d={`M${f(nw(0.66))} -3.62 C${f(cx + 0.14)} -3.07 ${f(fw(0.56))} -2.42 ${f(fw(0.96))} -1.68`} stroke={wt} strokeWidth={0.03} strokeDasharray="0.08 0.08" fill="none" />
        {face(0.3 * (1 - 0.15 * t), 0.41, -6.46, 0.05 * t)}
      </g>
    );
    if (wrap.kind === "persian-crown-veil") return (
      <g>
        <path d={`M${f(hx - 0.48)} -6.9 C${f(hx - 0.54)} -6.2 ${f(hx - 0.42)} -5.72 ${f(hx)} -5.62 C${f(hx + 0.42)} -5.72 ${f(hx + 0.52)} -6.2 ${f(hx + 0.46)} -6.9 Z`} fill={w2} {...ink} />
        {face(0.29 * (1 - 0.15 * t), 0.39, -6.42, 0.05 * t)}
        <path d={`M${f(hx - 0.38)} -6.82 L${f(hx - 0.35)} -7.22 Q${f(hx)} -7.36 ${f(hx + 0.35)} -7.22 L${f(hx + 0.38)} -6.82 Z`} fill={wc} {...ink} />
        {[-0.22, 0, 0.22].map((o) => <circle key={o} cx={hx + o} cy={-7.02} r={0.045} fill={wt} />)}
        <path d={`M${f(fw(S) - 0.22)} ${SHY + 0.05} Q${f(cx)} ${SHY - 0.25} ${f(nw(S) + 0.22)} ${SHY + 0.05} C${f(nw(S) + 0.34)} -4.6 ${f(nw(S) + 0.22)} -3.72 ${f(nw(S) + 0.06)} -3.48 Q${f(cx)} -3.28 ${f(fw(S) - 0.06)} -3.48 C${f(fw(S) - 0.22)} -3.72 ${f(fw(S) - 0.34)} -4.6 ${f(fw(S) - 0.22)} ${SHY + 0.05} Z`} fill={w2} {...ink} />
        {Array.from({ length: 11 }, (_, i) => { const k = i / 10; const xx = fw(S) - 0.06 + (nw(S) + 0.06 - fw(S) + 0.06) * k; return <circle key={i} cx={xx} cy={-3.5 + Math.sin(k * Math.PI) * 0.18} r={0.04} fill={wt} />; })}
      </g>
    );
    if (wrap.kind === "egyptian-shawl") return (
      <g>
        {/* طوق عريض ملوّن يظهر في فتحة الشال */}
        {[0, 1, 2].map((k) => <path key={k} d={`M${f(hx - 0.44 + k * 0.03)} ${f(-5.98 + k * 0.1)} Q${f(hx)} ${f(-5.45 + k * 0.12)} ${f(hx + 0.44 - k * 0.03)} ${f(-5.98 + k * 0.1)}`} stroke={col(["#3E6E8E", "#C8A15A", "#A9563A"][k]!)} strokeWidth={0.09} fill="none" />)}
        <path d={`M${f(hx - 0.58)} -6.45 C${f(hx - 0.64)} -7.25 ${f(hx + 0.62)} -7.25 ${f(hx + 0.56)} -6.45 C${f(hx + 0.6)} -6.05 ${f(nw(S) + 0.16)} -5.85 ${f(nw(S) + 0.24)} -5.3 L${f(nw(S) + 0.28)} -3.9 L${f(fw(0.2))} -3.45 L${f(fw(S) - 0.28)} -3.9 L${f(fw(S) - 0.24)} -5.3 C${f(fw(S) - 0.16)} -5.85 ${f(hx - 0.6)} -6.05 ${f(hx - 0.58)} -6.45 Z`} fill={wc} {...ink} />
        <path d={`M${f(fw(S) - 0.2)} -5.0 L${f(nw(0.4))} -3.48`} stroke={dark(wc, 0.25)} strokeWidth={0.04} />
        {[0.15, 0.4].map((o) => <path key={o} d={`M${f(nw(S) + 0.1 - o)} -5.4 L${f(nw(S) + 0.05 - o * 0.6)} -3.95`} stroke={dark(wc, 0.15)} strokeWidth={0.025} />)}
        {face(0.29 * (1 - 0.15 * t), 0.4, -6.45, 0.05 * t)}
        <path d={`M${f(hx - 0.5)} -6.86 Q${f(hx)} -7.02 ${f(hx + 0.5)} -6.86`} stroke={w2} strokeWidth={0.1} fill="none" />
        <path d={`M${f(hx - 0.5)} -6.86 Q${f(hx)} -7.02 ${f(hx + 0.5)} -6.86`} stroke={wt} strokeWidth={0.03} strokeDasharray="0.06 0.06" fill="none" />
      </g>
    );
    // رافدية: خمار بأهداب، وشال بأهداب على الصدر، وعقد خرز
    return (
      <g>
        <path d={`M${f(hx - 0.6)} -6.45 C${f(hx - 0.68)} -7.28 ${f(hx + 0.66)} -7.28 ${f(hx + 0.6)} -6.45 C${f(hx + 0.66)} -6.0 ${f(nw(S) + 0.22)} -5.8 ${f(nw(S) + 0.28)} -5.25 L${f(fw(S) - 0.28)} -5.25 C${f(fw(S) - 0.2)} -5.8 ${f(hx - 0.68)} -6.0 ${f(hx - 0.6)} -6.45 Z`} fill={wc} {...ink} />
        {Array.from({ length: 14 }, (_, i) => { const xx = fw(S) - 0.28 + (nw(S) + 0.56 - fw(S)) * (i / 13); return <path key={i} d={P([xx, -5.25], [xx, -5.1])} stroke={wt} strokeWidth={0.035} />; })}
        <path d={`M${f(nw(S) + 0.26)} -5.15 L${f(nw(S) + 0.32)} -3.95 L${f(fw(S) - 0.3)} -3.3 L${f(fw(S) - 0.26)} -4.85 Z`} fill={w2} {...ink} />
        {Array.from({ length: 14 }, (_, i) => { const k = i / 13; const xx = nw(S) + 0.32 + (fw(S) - 0.3 - nw(S) - 0.32) * k, yy = -3.95 + 0.65 * k; return <path key={`b${i}`} d={P([xx, yy], [xx - 0.02, yy + 0.15])} stroke={wt} strokeWidth={0.035} />; })}
        {[-0.24, -0.12, 0, 0.12, 0.24].map((o) => <circle key={o} cx={hx + o} cy={-5.5 + Math.abs(o) * -0.3} r={0.05} fill={wt} {...ink} strokeWidth={0.015} />)}
        {face(0.3 * (1 - 0.15 * t), 0.41, -6.46, 0.05 * t)}
      </g>
    );
  })();

  // ── الأدوات ──
  const hN = arms.near[3], hF = arms.far[3];
  const propFront = (() => {
    if (prop === "staff") return <path d={P([hN[0] + 0.02, hN[1] - 0.9], [hN[0] + 0.12, -0.02])} stroke={C.ink} strokeWidth={0.1} strokeLinecap="round" />;
    if (prop === "scroll") {
      const a = hF, b = hN;
      return (
        <g>
          <path d={`M${f(a[0])} ${f(a[1] - 0.2)} L${f(b[0])} ${f(b[1] - 0.2)} L${f(b[0])} ${f(b[1] + 0.18)} L${f(a[0])} ${f(a[1] + 0.18)} Z`} fill={col("#F1E3C4")} {...ink} />
          {[a, b].map((p, i) => <rect key={i} x={p[0] - 0.05} y={p[1] - 0.26} width={0.1} height={0.5} rx={0.04} fill={col("#C9A26A")} {...ink} />)}
        </g>
      );
    }
    if (prop === "tablet") return (
      <g transform={`translate(${f(hF[0] + 0.08)} ${f(hF[1] - 0.12)}) rotate(-10)`}>
        <rect x={-0.3} y={-0.22} width={0.6} height={0.42} rx={0.08} fill={col("#B88A5E")} {...ink} />
        {[[-0.2, -0.08], [-0.08, -0.08], [0.04, -0.08], [0.16, -0.08], [-0.2, 0.06], [-0.06, 0.06], [0.08, 0.06]].map(([a, b2], i) => <path key={i} d={`M${a} ${b2} l0.06 -0.025 l-0.01 0.06 Z`} fill={dark(col("#B88A5E"), 0.45)} />)}
        <path d={P([hN[0] - hF[0] - 0.08, hN[1] - hF[1] + 0.12], [hN[0] - hF[0] + 0.05, hN[1] - hF[1] - 0.15])} stroke={col("#6B4A2A")} strokeWidth={0.05} />
      </g>
    );
    if (prop === "jar") {
      const m: Pt = [(hN[0] + hF[0]) / 2 + 0.1, (hN[1] + hF[1]) / 2];
      return (
        <g transform={`translate(${f(m[0])} ${f(m[1])}) rotate(110) scale(0.055)`}>
          <path d="M-4 -9 Q-7 -2 -6 4 Q-5 9 0 9.5 Q5 9 6 4 Q7 -2 4 -9 L3 -11 H-3 Z" fill={col("#C27A48")} stroke={C.ink} strokeWidth={0.6} />
        </g>
      );
    }
    if (prop === "sack") return <path d={`M${f(hN[0] - 0.2)} ${f(hN[1] + 0.05)} Q${f(hN[0] - 0.32)} ${f(hN[1] + 0.45)} ${f(hN[0] - 0.12)} ${f(hN[1] + 0.6)} H${f(hN[0] + 0.2)} Q${f(hN[0] + 0.34)} ${f(hN[1] + 0.45)} ${f(hN[0] + 0.2)} ${f(hN[1] + 0.05)} Z`} fill={col("#D8C29A")} {...ink} />;
    return null;
  })();
  const satchel = prop === "satchel" ? (
    <g>
      <path d={P([nw(S) - 0.25, SHY + 0.05 + up], [fw(0.6), -3.4 + up])} stroke={col("#5A3A26")} strokeWidth={0.07} />
      <rect x={fw(0.95)} y={-3.5 + up} width={0.48} height={0.42} rx={0.08} fill={col("#7A4A22")} {...ink} />
    </g>
  ) : null;

  const stool = sit ? (
    <g>
      <path d={`M-0.72 ${HIP_SIT + 0.25} H0.72 V${HIP_SIT + 0.4} H-0.72 Z`} fill={col("#7A5C46")} {...ink} />
      <path d={`M-0.6 ${HIP_SIT + 0.4} V0 M0.6 ${HIP_SIT + 0.4} V0`} stroke={C.ink} strokeWidth={0.1} />
    </g>
  ) : null;
  const shade = <rect x={-3} y={-8} width={3 + cx - 0.3} height={9} fill="#2B1E14" opacity={0.09} clipPath={`url(#${clipId})`} />;
  const pleats = c.tunic.pleats ? (
    <g clipPath={`url(#${clipId})`} opacity={0.55}>
      {Array.from({ length: 13 }, (_, i) => { const xx = fw(hw) + (nw(hw) - fw(hw)) * (i / 12); return <path key={i} d={`M${f(cx + (xx - cx) * 0.45)} -4.6 Q${f(xx)} -2.4 ${f(xx + sk * 0.4)} ${f(hem)}`} stroke={dark(tunic, 0.25)} strokeWidth={0.022} fill="none" />; })}
    </g>
  ) : null;

  const upperG = (children: React.ReactNode) => <g transform={up ? `translate(0 ${up})` : undefined}>{children}</g>;
  const headTilt = (children: React.ReactNode) => (
    <g transform={`rotate(${f((pose.head ?? 0) * 0.6)} ${f(hx * 0.6)} ${f(-5.98 + up)})`}>{upperG(children)}</g>
  );

  return (
    <g transform={`translate(${x} ${ground}) scale(${u * facing} ${u})`}>
      <defs><clipPath id={clipId}><path d={sit ? upperTorso : tunicPath} transform={sit ? `translate(0 ${up})` : undefined} /></clipPath></defs>
      <ellipse cx={sit ? 0.5 : 0.1} cy={0.02} rx={sit ? 1.4 : 1.25} ry={0.12} fill="#2B1E14" opacity={0.18} />
      {womanBack}
      {kandys}
      {stool}
      {!farInFront && t > 0 ? wholeArm("far") : null}
      {legs}
      {sit ? <path d={lap} fill={tunic} {...ink} /> : null}
      {sit ? upperG(<path d={upperTorso} fill={tunic} {...ink} />) : <path d={tunicPath} fill={tunic} {...ink} />}
      {shade}
      {pleats}
      {!woman ? upperG(<path d={P([cx + 0.06, SHY + 0.1], [cx + 0.06 + sk * 0.2, sit ? -3.45 : hem + 0.05])} stroke={trim} strokeWidth={0.05} opacity={0.8} />) : null}
      {!sit ? <path d={`M${f(fw(hw) + sk * 0.4)} ${f(hem)} Q${f(cx + sk * 0.6)} ${f(hem + 0.06)} ${f(nw(hw) + sk)} ${f(hem)}`} stroke={trim} strokeWidth={0.07} fill="none" /> : null}
      {upperG(<>
        {c.collar ? <path d={`M${f(fw(0.56))} ${SHY + 0.02} Q${f(cx)} ${SHY + 0.55} ${f(nw(0.56))} ${SHY + 0.02} L${f(nw(0.4))} ${SHY - 0.02} Q${f(cx)} ${SHY + 0.34} ${f(fw(0.4))} ${SHY - 0.02} Z`} fill={col(c.collar)} {...ink} /> : null}
        {c.belt && !woman ? <path d={`M${f(fw(0.76))} ${WY - 0.06} L${f(nw(0.76))} ${WY - 0.06} L${f(nw(0.77))} ${WY + 0.08} L${f(fw(0.77))} ${WY + 0.08} Z`} fill={col(c.belt)} {...ink} /> : null}
        <path d={P([hx * 0.6, -6.1], [hx * 0.4, -5.66])} stroke={dark(skin, 0.06)} strokeWidth={0.27} strokeLinecap="round" />
      </>)}
      {satchel}
      {woman ? (
        <>
          {farInFront || t === 0 ? upperArm("far") : null}
          {upperArm("near")}
          {upperG(womanFront)}
          {farInFront || t === 0 ? foreArm("far") : null}
          {foreArm("near")}
        </>
      ) : (
        <>
          {himation}
          {farInFront || t === 0 ? wholeArm("far") : null}
          {wholeArm("near")}
          {headTilt(head)}
        </>
      )}
      {propFront}
    </g>
  );
};
