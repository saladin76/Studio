/**
 * لوحات ستوري بورد شخصيات «دفاتر الزمن» بلا ملامح (D249/D253، قاعدة D228) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 * ثلاثة مناهج للتحويل (boards.ts): أ «حبر على الصفحة»، ب «ريشة ووقفة»، ج «طبقات ورق»؛ والهيكل واحد في الثلاثة:
 * ورك وجذع ورقبة ورأس وكتف ومرفق ويد وقدم، تُحسب مفاصلها من زوايا الوضعية (`rig`)، كما سيعمل هيكل Rive لاحقًا.
 * الشخصيات الثماني بثيابها وألوانها من المكتبة القائمة (`characters/HistoricFigure.tsx`)، مرسومة هنا من جديد بلا ملامح.
 *
 * ضوابط D249 في الرسم نفسه (لا في الإعلان وحده):
 * - الرأس بيضاوي واحد **بلا عينين ولا حاجبين ولا أنف ولا فم من الأصل**؛ لا شيء مرسوم فيه ثم يُغطّى، ولا ضوء عليه.
 *   تبقى اللحية (كتلة واحدة بلا فتحة) والعمامة والقلنسوة والخوذة (بلا واقية أنف) والشعر والثياب؛ والاتجاه يُفهم من ذيل
 *   العمامة والشعر خلف الرأس ومن الجسد، والإحساس من الوقفة والكتفين واليدين وميل الرأس.
 * - المرأة: ثوب واسع مستقيم إلى الكعبين بلا حزام ولا خصر، وخمار ساتر إلى الصدر؛ لا لقطة تُبرز الجسد.
 * - لا شخصية تتكلم (لا قول في المشاهد المختارة)، ولا اسم على شخصية؛ أسماء المدن والأماكن وحدها كما يقولها الراوي.
 * - ألوان «دفتر الأفق» (رق وحبر بني وذهب وشريط أحمر) والدفتر المفتوح من kit.
 * لا يُسجَّل في sceneCatalog ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { BookShadow, C, Caption, Defs as BookDefs, Dusk, LightPool, Page, PageStack, Spine, Tag, rng } from "../horizon/kit";
import { FL_BOARDS, FL_FIGURE_AR, FL_FIGURES, FL_KEPT, FL_STYLE_NAME, FL_VARIANT_AR, flScene, type FlFigure, type FlVariant } from "./boards";

const AMIRI = "'Amiri', serif", TAJ = "'Tajawal', sans-serif";
const GROUND = 830;

// ───────────────────────── الألوان ─────────────────────────
const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const dark = (c: string, t: number) => mixHex(c, "#2B1E14", t);

/** ثياب الشخصيات الثماني وألوانها كما في المكتبة القائمة (HistoricFigure)، بلا أي ملمح */
type Look = { robe: string; trim: string; skin: string; head: "turban" | "helmet" | "cap" | "hijab" | "hair"; headColor: string; jewel?: boolean; beard?: string; cloak?: string; armor?: boolean; sash?: string };
const LOOKS: Record<FlFigure, Look> = {
  scholar: { robe: "#2E6F73", trim: "#E8D6AE", skin: "#D9A47A", head: "turban", headColor: "#F4F0E6", beard: "#3A2E28", sash: "#C9A25A" },
  commander: { robe: "#8E2F23", trim: "#C9A25A", skin: "#C98E62", head: "helmet", headColor: "#9AA3A8", beard: "#1E1A18", cloak: "#2B2A33", armor: true, sash: "#3A2E28" },
  merchant: { robe: "#C98B3A", trim: "#7A4A22", skin: "#D9A47A", head: "turban", headColor: "#7A4A22", beard: "#4A3426", sash: "#2E5A4A" },
  ruler: { robe: "#2E5A3A", trim: "#E8B64C", skin: "#D4A07A", head: "turban", headColor: "#FBF7EE", jewel: true, beard: "#2A2420", cloak: "#5A1E2A", sash: "#E8B64C" },
  // المرأة بلا حزام: لا شيء يحدد الخصر
  woman: { robe: "#6B3A5A", trim: "#E8C9A0", skin: "#E3B58E", head: "hijab", headColor: "#8E3A4A" },
  youth: { robe: "#3E6FA8", trim: "#F4F0E6", skin: "#E0AE84", head: "cap", headColor: "#F4F0E6", sash: "#C9A25A" },
  elder: { robe: "#8A8172", trim: "#F4F0E6", skin: "#D9A47A", head: "turban", headColor: "#E8E2D4", beard: "#EDEBE6", sash: "#5A4A3A" },
  traveler: { robe: "#3A5A7A", trim: "#D9C08C", skin: "#F0C9A8", head: "hair", headColor: "#C99A4A", cloak: "#7A2E2A", sash: "#D9C08C" },
};

/** لون الشخصية في كل منهج: أ غسل خفيف على الورق، ب بني باهت بلون واحد تقريبًا، ج ورق ملوّن */
const tone = (v: FlVariant, c: string) => (v === "a" ? mixHex(c, C.page, 0.12) : v === "b" ? mixHex(c, C.parchment, 0.6) : mixHex(c, C.page, 0.16));

// ───────────────────────── الهيكل العظمي ─────────────────────────
export type Legs = "stand" | "step" | "stride" | "sit";
/** زوايا بالدرجات في إطار الشخصية (الأمام = +x): الجذع والرأس يميلان للأمام موجبًا؛ الذراع [الكتف من الأسفل نحو الأمام، ثني المرفق] */
export type Pose = { lean: number; head: number; near: [number, number]; far: [number, number]; legs: Legs };
export type Prop = "scroll" | "staff" | "book" | "tablet" | "jar" | "sack" | "satchel";
type Dims = { r: number; hipY: number; neckY: number; nk: number; shW: number; upper: number; fore: number; armW: number; hemW: number };
const DIMS: Record<FlVariant, Dims> = {
  // أ: نِسَب المكتبة نفسها تقريبًا (رأس كبير، أربعة رؤوس ونصف)
  a: { r: 9.2, hipY: 44, neckY: 74, nk: 3.5, shW: 12, upper: 17, fore: 15, armW: 6.6, hemW: 19 },
  // ب: أطول وأنحف قليلًا (قرابة سبعة رؤوس)، لتُقرأ الوقفة من بعيد
  b: { r: 7.2, hipY: 50, neckY: 83, nk: 4, shW: 11, upper: 19.5, fore: 17.5, armW: 5.4, hemW: 16 },
  // ج: نِسَب أ بقطع ورق أعرض قليلًا
  c: { r: 8.8, hipY: 45, neckY: 75, nk: 3.5, shW: 12.5, upper: 17, fore: 15, armW: 7, hemW: 19.5 },
};
const dimsFor = (v: FlVariant, kind: FlFigure): Dims => {
  const d = DIMS[v];
  if (kind === "woman") return { ...d, hemW: d.hemW + 5, armW: d.armW + 1.6, shW: d.shW + 0.5 };
  if (kind === "youth") return { ...d, neckY: d.neckY - 2, hipY: d.hipY - 1 };
  return d;
};
/** منهج ب يقوّي الوقفة نفسها (ميل الجذع والرأس) */
export const amp = (p: Pose): Pose => ({ ...p, lean: p.lean * 1.5, head: p.head * 1.35 });

type Pt = [number, number];
const rad = (deg: number) => (deg * Math.PI) / 180;
const along = (p: Pt, len: number, ang: number): Pt => [p[0] + len * Math.sin(rad(ang)), p[1] + len * Math.cos(rad(ang))];
const upward = (p: Pt, len: number, ang: number): Pt => [p[0] + len * Math.sin(rad(ang)), p[1] - len * Math.cos(rad(ang))];
const pts = (...p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(" ");

/** مفاصل الشخصية من وضعيتها (في إطارها: الأرض y=0 والأمام +x) */
export const rig = (v: FlVariant, kind: FlFigure, pose: Pose) => {
  const d = dimsFor(v, kind);
  const sit = pose.legs === "sit";
  const hip: Pt = sit ? [0, -30] : [0, -d.hipY];
  const neck = upward(hip, d.neckY - d.hipY, pose.lean);
  const shoulder = along(neck, 3.5, pose.lean);
  const headC = upward(neck, d.nk + d.r * 0.95, pose.lean + pose.head);
  const arm = (a: [number, number]): Pt[] => {
    const A = a[0] + pose.lean;
    const e = along(shoulder, d.upper, A);
    return [shoulder, e, along(e, d.fore, A + a[1])];
  };
  const feet: Record<Legs, [number, number]> = { stand: [4, -3], step: [9, -6], stride: [13, -11], sit: [21, 16] };
  const [fn, ff] = feet[pose.legs];
  return { d, hip, neck, shoulder, headC, near: arm(pose.near), far: arm(pose.far), footNear: [fn, 0] as Pt, footFar: [ff, 0] as Pt, knee: [17, -31] as Pt };
};
/** موضع نقطة من إطار الشخصية على الشاشة */
export const toWorld = (p: Pt, x: number, ground: number, s: number, facing: 1 | -1): Pt => [x + facing * s * p[0], ground + s * p[1]];

// ───────────────────────── الشخصية ─────────────────────────
type FigProps = { v: FlVariant; uid: string; kind: FlFigure; pose: Pose; prop?: Prop; x: number; ground?: number; s: number; facing: 1 | -1; fid: string };

export const Figure: React.FC<FigProps> = ({ v, uid, kind, pose: pose0, prop, x, ground = GROUND, s, facing, fid }) => {
  const pose = v === "b" ? amp(pose0) : pose0;
  const L = LOOKS[kind];
  const R = rig(v, kind, pose);
  const d = R.d;
  const sit = pose.legs === "sit";
  const col = (c: string) => tone(v, c);
  const sw = v === "a" ? 0.85 : v === "b" ? 1.15 : 0;
  const line = v === "c" ? { stroke: "#FFF7E6", strokeWidth: 0.45, strokeLinejoin: "round" as const } : { stroke: C.ink, strokeWidth: sw, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const pf = v === "c" ? `url(#${uid}-paper)` : undefined;
  const P: React.FC<{ children: React.ReactNode }> = ({ children }) => <g filter={pf}>{children}</g>;
  const limb = (p: Pt[], w: number, color: string) => (
    <P>
      {v !== "c" ? <path d={pts(...p)} stroke={C.ink} strokeWidth={w + sw * 2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      <path d={pts(...p)} stroke={color} strokeWidth={w} fill="none" strokeLinecap={v === "c" ? "butt" : "round"} strokeLinejoin="round" />
    </P>
  );
  const skin = col(L.skin);
  const robe = col(L.robe);
  const farRobe = dark(robe, 0.16);
  const hand = (p: Pt[], far: boolean) => <P><circle cx={p[2]![0]} cy={p[2]![1]} r={kind === "woman" ? 2.5 : 2.7} fill={far ? dark(skin, 0.12) : skin} {...line} /></P>;
  const foot = (f: Pt, far: boolean) => <P><ellipse cx={f[0] + 2.2} cy={-1.6} rx={4.6} ry={2} fill={far ? dark(col("#3A2E28"), 0.15) : col("#3A2E28")} {...line} /></P>;

  // ── الثوب ──
  const N = R.neck;
  const top = N[1] + 2.5;
  const shift = pose.legs === "stride" ? 3.5 : pose.legs === "step" ? 2 : 0.5;
  const youth = kind === "youth";
  const woman = kind === "woman";
  const hemY = youth ? -d.hipY * 0.6 : -2.5;
  const hw = youth ? d.shW + 5 : d.hemW;
  const waistW = d.shW + (woman ? 6 : 2.5);
  let robePath: string;
  if (sit) {
    const k = R.knee, f = R.footNear;
    const lapW = woman ? 8 : 6.5;
    robePath = `M${N[0] - d.shW} ${top} Q${N[0]} ${top - 3} ${N[0] + d.shW} ${top} L${R.hip[0] + d.shW + 2} ${R.hip[1] - 4} L${k[0] + 3} ${k[1] - lapW} Q${k[0] + lapW + 2} ${k[1]} ${k[0] + 4} ${k[1] + lapW}`
      + ` L${f[0] + hw * 0.5} ${hemY} Q${f[0]} ${hemY + 1.5} ${f[0] - hw * 0.45} ${hemY} L${k[0] - 5} ${k[1] + 4} L${R.hip[0] - d.shW - 2} ${R.hip[1] + 4} Z`;
  } else if (woman) {
    // مستقيم واسع (شكل A) بلا خصر
    robePath = `M${N[0] - d.shW} ${top} Q${N[0]} ${top - 3} ${N[0] + d.shW} ${top} Q${(N[0] + d.shW + hw + shift) / 2 + 2.5} ${(top + hemY) / 2} ${hw + shift} ${hemY} Q${shift * 0.6} ${hemY + 2} ${-hw + shift * 0.3} ${hemY} Q${(N[0] - d.shW - hw) / 2 - 2.5} ${(top + hemY) / 2} ${N[0] - d.shW} ${top} Z`;
  } else {
    robePath = `M${N[0] - d.shW} ${top} Q${N[0]} ${top - 3} ${N[0] + d.shW} ${top} Q${R.hip[0] + waistW} ${R.hip[1]} ${hw + shift} ${hemY} Q${shift * 0.6} ${hemY + 2} ${-hw + shift * 0.3} ${hemY} Q${R.hip[0] - waistW} ${R.hip[1]} ${N[0] - d.shW} ${top} Z`;
  }
  const robeClip = `${uid}-${fid}-robe`;
  // الذراع البعيدة خلف الثوب إن كانت يدها خلف منتصف الجسد، وأمامه إن امتدت إلى الأمام
  const farFront = R.far[2]![0] > R.hip[0] + 2;
  const farArm = <>{limb(R.far, d.armW, farRobe)}{hand(R.far, true)}</>;

  // ── الرأس: بيضاوي سادة بلا ملامح؛ اللحية كتلة واحدة، وغطاء الرأس يدل على الاتجاه ──
  const r = d.r;
  const headRot = pose.lean + pose.head;
  const headCover = (() => {
    const hc = col(L.headColor);
    if (L.head === "turban") return (
      <g>
        {/* ذيل العمامة خلف الرأس (الاتجاه) */}
        <path d={`M${-r * 0.75} ${-r * 0.35} Q${-r * 1.55} ${r * 0.35} ${-r * 1.2} ${r * 1.2} L${-r * 0.78} ${r * 0.7} Q${-r * 0.95} ${r * 0.1} ${-r * 0.45} ${-r * 0.2} Z`} fill={dark(hc, 0.1)} {...line} />
        <path d={`M${-r * 1.06} ${-r * 0.12} C${-r * 1.15} ${-r * 1.55} ${r * 1.15} ${-r * 1.55} ${r * 1.06} ${-r * 0.12} Q${0} ${-r * 0.5} ${-r * 1.06} ${-r * 0.12} Z`} fill={hc} {...line} />
        <path d={`M${-r * 0.95} ${-r * 0.45} Q${0} ${-r * 1.15} ${r * 0.95} ${-r * 0.5} M${-r * 0.8} ${-r * 0.82} Q${0} ${-r * 1.38} ${r * 0.78} ${-r * 0.86}`} stroke={v === "c" ? dark(hc, 0.22) : C.ink} strokeWidth={0.4} fill="none" opacity={0.6} />
        {L.jewel ? <g><circle cx={r * 0.42} cy={-r * 0.78} r={r * 0.2} fill={col("#2E7A7A")} {...line} /><path d={`M${r * 0.42} ${-r * 1.08} L${r * 0.52} ${-r * 0.92} L${r * 0.42} ${-r * 0.82} L${r * 0.32} ${-r * 0.92} Z`} fill={col("#E8B64C")} /></g> : null}
      </g>
    );
    if (L.head === "helmet") return (
      <g>
        {/* واقية الرقبة خلف الرأس؛ ولا واقية أنف (لا شيء على الوجه) */}
        <path d={`M${-r * 0.98} ${-r * 0.2} L${-r * 1.1} ${r * 0.75} L${-r * 0.55} ${r * 0.7} L${-r * 0.45} ${-r * 0.1} Z`} fill={dark(hc, 0.12)} {...line} />
        <path d={`M${-r * 1.03} ${-r * 0.05} C${-r * 1.06} ${-r * 1.58} ${r * 1.06} ${-r * 1.58} ${r * 1.03} ${-r * 0.05} Z`} fill={hc} {...line} />
        <path d={`M${-r * 1.06} ${-r * 0.28} H${r * 1.06} V${r * 0.02} H${-r * 1.06} Z`} fill={col("#C9A25A")} {...line} />
        <path d={`M${-r * 0.1} ${-r * 1.15} L${0} ${-r * 1.75} L${r * 0.1} ${-r * 1.15} Z`} fill={col("#C9A25A")} {...line} />
      </g>
    );
    if (L.head === "cap") return <path d={`M${-r * 0.94} ${-r * 0.32} C${-r * 0.92} ${-r * 1.28} ${r * 0.92} ${-r * 1.28} ${r * 0.94} ${-r * 0.32} Q${0} ${-r * 0.56} ${-r * 0.94} ${-r * 0.32} Z`} fill={hc} {...line} />;
    if (L.head === "hair") return <path d={`M${-r * 0.92} ${r * 0.42} C${-r * 1.18} ${-r * 1.15} ${r * 0.85} ${-r * 1.4} ${r * 0.94} ${-r * 0.38} Q${r * 0.3} ${-r * 0.78} ${-r * 0.3} ${-r * 0.42} Q${-r * 0.5} ${r * 0.05} ${-r * 0.92} ${r * 0.42} Z`} fill={hc} {...line} />;
    return null;
  })();
  const plainHead = (
    <g transform={`translate(${R.headC[0]} ${R.headC[1]}) rotate(${headRot})`}>
      <ellipse cx={0} cy={0} rx={r * 0.88} ry={r} fill={skin} {...line} />
      {L.beard ? (
        <path d={`M${-r * 0.82} ${r * 0.08} Q${-r * 0.78} ${r * 1.25} ${r * 0.22} ${r * 1.48} Q${r * 0.98} ${r * 1.12} ${r * 0.9} ${r * 0.08} Q${r * 0.1} ${r * 0.32} ${-r * 0.82} ${r * 0.08} Z`} fill={col(L.beard)} {...line} />
      ) : null}
      {headCover}
    </g>
  );
  // المرأة: خمار ساتر من أعلى الرأس إلى الصدر، والوجه بيضاوي بلا ملامح
  const hcW = R.headC;
  const khimar = (
    <g>
      <path d={`M${hcW[0] - r * 1.24} ${hcW[1] + r * 0.25} C${hcW[0] - r * 1.3} ${hcW[1] - r * 1.55} ${hcW[0] + r * 1.3} ${hcW[1] - r * 1.55} ${hcW[0] + r * 1.24} ${hcW[1] + r * 0.25}`
        + ` C${hcW[0] + r * 1.3} ${hcW[1] + r * 0.9} ${N[0] + d.shW + 3} ${top + 6} ${N[0] + d.shW + 3.5} ${top + 15} Q${N[0]} ${top + 19} ${N[0] - d.shW - 4} ${top + 15}`
        + ` C${N[0] - d.shW - 3.5} ${top + 6} ${hcW[0] - r * 1.3} ${hcW[1] + r * 0.9} ${hcW[0] - r * 1.24} ${hcW[1] + r * 0.25} Z`} fill={col(L.headColor)} {...line} />
      <g transform={`translate(${hcW[0]} ${hcW[1]}) rotate(${headRot})`}>
        <ellipse cx={r * 0.16} cy={r * 0.06} rx={r * 0.68} ry={r * 0.84} fill={skin} {...line} />
      </g>
    </g>
  );

  // ── الأدوات ──
  const h = R.near[2]!, hf = R.far[2]!;
  const propBehind = (() => {
    if (prop === "satchel") return (
      <g>
        <P><path d={`M${R.shoulder[0] + 1} ${R.shoulder[1]} L${R.hip[0] - d.shW + 1} ${R.hip[1] + 1}`} stroke={col("#5A3A26")} strokeWidth={1.6} fill="none" /></P>
        <P><rect x={R.hip[0] - d.shW - 7} y={R.hip[1] - 1} width={10} height={9} rx={2} fill={col("#7A4A22")} {...line} /></P>
      </g>
    );
    return null;
  })();
  const propFront = (() => {
    if (prop === "staff") return <P><path d={`M${h[0]} ${h[1] - 12} L${h[0] + 1.6} ${0}`} stroke={col("#6B4A2A")} strokeWidth={1.7} fill="none" strokeLinecap="round" />{v !== "c" ? <path d={`M${h[0]} ${h[1] - 12} L${h[0] + 1.6} ${0}`} stroke={C.ink} strokeWidth={0.35} fill="none" /> : null}</P>;
    if (prop === "scroll") {
      // لفافة مفتوحة بعرض ثابت بين اليدين
      const cx = (h[0] + hf[0]) / 2, x0 = cx - 8, x1 = cx + 8, y = (h[1] + hf[1]) / 2 - 2;
      return <P><rect x={x0} y={y - 4.5} width={x1 - x0} height={9} rx={1} fill={col("#F1E3C4")} {...line} /><rect x={x0 - 1.5} y={y - 5.5} width={3} height={11} rx={1.4} fill={col("#D9C08C")} {...line} /><rect x={x1 - 1.5} y={y - 5.5} width={3} height={11} rx={1.4} fill={col("#D9C08C")} {...line} /></P>;
    }
    if (prop === "book") {
      const cx = (h[0] + hf[0]) / 2, cy = (h[1] + hf[1]) / 2 - 2;
      return <P><path d={`M${cx} ${cy + 1} L${cx - 9} ${cy - 2} L${cx - 9} ${cy + 6} L${cx} ${cy + 9} Z`} fill={col("#F4E8D0")} {...line} /><path d={`M${cx} ${cy + 1} L${cx + 9} ${cy - 2} L${cx + 9} ${cy + 6} L${cx} ${cy + 9} Z`} fill={col("#F8EEDB")} {...line} /></P>;
    }
    if (prop === "tablet") return (
      <g>
        <P><g transform={`translate(${hf[0] + 1} ${hf[1] - 3}) rotate(-12)`}><rect x={-5.5} y={-4} width={11} height={8} rx={1.6} fill={col("#B88A5E")} {...line} />
          {/* علامات مسمارية عامة، بلا أرقام ولا نص مخترع */}
          {[[-3.5, -1.8], [-1, -1.8], [1.6, -1.8], [-3.5, 0.6], [-0.6, 0.6], [-3.5, 2.8]].map(([a, b2], i) => <path key={i} d={`M${a} ${b2} l1.3 -0.5 l-0.2 1.1 Z`} fill={dark(col("#B88A5E"), 0.45)} />)}
        </g></P>
        <P><path d={`M${h[0]} ${h[1]} L${h[0] + 3.5} ${h[1] - 6}`} stroke={col("#6B4A2A")} strokeWidth={0.9} strokeLinecap="round" /></P>
      </g>
    );
    if (prop === "jar") return (
      <P><g transform={`translate(${(h[0] + hf[0]) / 2 + 2} ${(h[1] + hf[1]) / 2 - 1}) rotate(115)`}>
        <path d="M-4 -9 Q-7 -2 -6 4 Q-5 9 0 9.5 Q5 9 6 4 Q7 -2 4 -9 L3 -11 H-3 Z" fill={col("#C27A48")} {...line} />
        <path d="M-5 -1 H5" stroke={dark(col("#C27A48"), 0.3)} strokeWidth={0.5} />
      </g></P>
    );
    if (prop === "sack") return <P><path d={`M${h[0] - 4} ${h[1] + 1} Q${h[0] - 6.5} ${h[1] + 9} ${h[0] - 3} ${h[1] + 12} H${h[0] + 4} Q${h[0] + 7} ${h[1] + 9} ${h[0] + 4} ${h[1] + 1} Q${h[0]} ${h[1] + 2.5} ${h[0] - 4} ${h[1] + 1} Z`} fill={col("#D8C29A")} {...line} /></P>;
    return null;
  })();

  // ── تظليل الجانب الخلفي (ب خطوط ريشة، أ غسل خفيف) ──
  const backShade = v === "c" ? null : (
    <g clipPath={`url(#${robeClip})`}>
      <rect x={-40} y={-120} width={40 + R.hip[0] - d.shW * 0.25} height={130} fill={v === "b" ? `url(#${uid}-fhatch)` : "#2B1E14"} opacity={v === "b" ? 1 : 0.08} />
    </g>
  );

  return (
    <g transform={`translate(${x} ${ground}) scale(${s * facing} ${s})`}>
      <defs><clipPath id={robeClip}><path d={robePath} /></clipPath></defs>
      {/* ظل على الصفحة، وقاعدة الورق المطوية في ج */}
      {v === "a" ? <path d="M-16 0.5 Q0 2.4 18 0.5" stroke={C.ink} strokeWidth={0.6} fill="none" opacity={0.45} /> : null}
      {v === "b" ? <path d="M-20 0.6 Q-2 2.8 22 0.4" stroke={C.ink} strokeWidth={1.4} fill="none" opacity={0.35} strokeLinecap="round" /> : null}
      {v === "c" ? <><ellipse cx={-12} cy={0.6} rx={26} ry={3} fill="#2B1E14" opacity={0.22} /><path d="M-17 0 L17 0 L14 2.6 L-14 2.6 Z" fill={dark(C.page, 0.12)} /></> : null}
      {/* الخلف: العباءة والذراع البعيدة */}
      {L.cloak ? <P><path d={sit
        ? `M${N[0] - d.shW - 1.5} ${top + 1} Q${-d.shW - 8} ${-18} ${-d.shW - 6} ${-2.5} L${4} ${-2.5} L${N[0] + 2} ${top + 1} Z`
        : `M${N[0] - d.shW - 1.5} ${top + 1} Q${-hw - 9} ${-38} ${-hw - 7} ${-2.5} L${hw - 3} ${-2.5} Q${hw - 5} ${-40} ${N[0] + d.shW * 0.4} ${top + 1} Z`} fill={col(L.cloak)} {...line} /></P> : null}
      {farFront ? null : farArm}
      {sit ? <P><path d="M-11 -29 H12 V-26 H-11 Z M-9 -26 V0 M10 -26 V0" fill={col("#7A5C46")} stroke={v === "c" ? col("#7A5C46") : C.ink} strokeWidth={v === "c" ? 1.6 : sw + 0.6} /></P> : null}
      {foot(R.footFar, true)}
      {youth && !sit ? <>{limb([[R.hip[0] - 2, R.hip[1] + 6], [R.footFar[0] * 0.5 - 1, R.hip[1] / 2], [R.footFar[0], -2.5]], 5.4, dark(col("#4A3A2E"), 0.12))}{limb([[R.hip[0] + 2, R.hip[1] + 6], [R.footNear[0] * 0.5 + 1, R.hip[1] / 2], [R.footNear[0], -2.5]], 5.4, col("#4A3A2E"))}</> : null}
      {foot(R.footNear, false)}
      {/* الجذع والثوب */}
      <P><path d={robePath} fill={robe} {...line} /></P>
      {backShade}
      {L.armor ? <P><path d={`M${N[0] - d.shW + 1.5} ${top + 3} L${N[0] + d.shW - 1.5} ${top + 3} L${R.hip[0] + d.shW - 0.5} ${R.hip[1] + 1} Q${R.hip[0]} ${R.hip[1] + 3.5} ${R.hip[0] - d.shW + 0.5} ${R.hip[1] + 1} Z`} fill={col("#9AA3A8")} {...line} />
        <path d={`M${N[0] - d.shW + 2} ${top + 10} H${N[0] + d.shW - 2} M${(N[0] + R.hip[0]) / 2 - d.shW + 1} ${(top + R.hip[1]) / 2 + 4} H${(N[0] + R.hip[0]) / 2 + d.shW - 1}`} stroke={dark(col("#9AA3A8"), 0.4)} strokeWidth={0.5} /></P> : null}
      {!woman ? <path d={`M${N[0] + 2.2} ${top + 1} L${(sit ? R.hip[0] + 2 : shift + 2)} ${sit ? R.hip[1] : hemY}`} stroke={col(L.trim)} strokeWidth={1.1} opacity={0.85} /> : <path d={`M${-hw + shift * 0.3 + 2} ${hemY - 1.6} Q${shift * 0.6} ${hemY + 0.4} ${hw + shift - 2} ${hemY - 1.6}`} stroke={col(L.trim)} strokeWidth={1} fill="none" opacity={0.85} />}
      {L.sash ? <P><path d={`M${R.hip[0] - waistW + 1} ${R.hip[1] - 2.4} L${R.hip[0] + waistW - 1} ${R.hip[1] - 2.4} L${R.hip[0] + waistW - 0.6} ${R.hip[1] + 2.4} L${R.hip[0] - waistW + 0.6} ${R.hip[1] + 2.4} Z`} fill={col(L.sash)} {...line} /></P> : null}
      {propBehind}
      {/* الرقبة والرأس */}
      {woman ? <P>{khimar}</P> : <>{limb([R.shoulder, upward(N, d.nk, pose.lean + pose.head)], 3.6, dark(skin, 0.05))}<P>{plainHead}</P></>}
      {/* الأمام: الذراع البعيدة الممتدة، ثم القريبة والأدوات */}
      {farFront ? farArm : null}
      {prop === "scroll" || prop === "book" || prop === "jar" ? propFront : null}
      {limb(R.near, d.armW, robe)}
      {hand(R.near, false)}
      {prop === "scroll" || prop === "book" || prop === "jar" ? null : propFront}
    </g>
  );
};

// ───────────────────────── عناصر الصفحة ─────────────────────────
type Ctx = { v: FlVariant; uid: string };

/** خط حبر أو قطعة ورق بحسب المنهج */
type WLine = { stroke?: string; strokeWidth?: number; strokeLinejoin?: "round"; strokeLinecap?: "round" };
const wline = (v: FlVariant): WLine => (v === "c" ? {} : { stroke: C.ink, strokeWidth: v === "a" ? 3.2 : 4.4, strokeLinejoin: "round", strokeLinecap: "round" });
const wfill = (v: FlVariant, c: string) => tone(v, c);

const Card: React.FC<Ctx & { x: number; y: number; w: number; h: number; text: string; size?: number; blank?: boolean; pin?: boolean }> = ({ v, uid, x, y, w, h, text, size = 50, blank, pin }) => (
  <g filter={v === "c" ? `url(#${uid}-paperW)` : undefined}>
    {v === "c" && !pin ? <path d={`M${x} ${y - h / 2} L${x} ${y - h / 2 - 60}`} stroke={C.inkSoft} strokeWidth={2} /> : null}
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={v === "c" ? 3 : 8} fill={v === "b" ? mixHex(C.page, C.parchment, 0.4) : C.page} {...wline(v)} strokeWidth={v === "c" ? 0 : v === "a" ? 3 : 3.6} />
    {v === "b" ? <rect x={x - w / 2} y={y - h / 2} width={w} height={12} fill={C.ribbon} /> : null}
    {v === "a" ? <rect x={x - w / 2 + 9} y={y - h / 2 + 9} width={w - 18} height={h - 18} rx={5} fill="none" stroke={C.gold} strokeWidth={2} opacity={0.8} /> : null}
    {pin ? <circle cx={x} cy={y - h / 2 + 14} r={8} fill={C.ribbon} stroke={C.ink} strokeWidth={v === "c" ? 0 : 2} /> : null}
    {blank
      ? [0, 1].map((i) => <path key={i} d={`M${x - w * 0.32} ${y + 2 + i * 24} H${x + w * 0.32}`} stroke={C.inkSoft} strokeWidth={2} opacity={0.25} strokeDasharray="6 8" />)
      : null}
    <text x={x} y={blank ? y - h * 0.14 : y + size * 0.34} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: size, fill: C.inkText }}>{text}</text>
  </g>
);

const Ship: React.FC<Ctx & { x: number; y: number; k?: number; tilt?: number; flip?: boolean }> = ({ v, uid, x, y, k = 1, tilt = 0, flip }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -k : k} ${k})`} filter={v === "c" ? `url(#${uid}-paperW)` : undefined}>
    <path d="M-46 -6 Q-40 12 -18 14 H26 Q42 10 50 -8 Z" fill={wfill(v, "#7A5C46")} {...wline(v)} strokeWidth={v === "c" ? 0 : 2.6} />
    {[-30, -18, -6, 6, 18].map((o) => <path key={o} d={`M${o} 12 L${o - 7} 24`} stroke={v === "c" ? dark(C.page, 0.35) : C.ink} strokeWidth={1.8} />)}
    <path d="M0 -6 V-58" stroke={v === "c" ? dark(C.page, 0.45) : C.ink} strokeWidth={2.6} />
    <path d="M2 -54 Q26 -36 4 -14 Z" fill={wfill(v, "#EAD9B5")} {...wline(v)} strokeWidth={v === "c" ? 0 : 2.2} />
  </g>
);

const Waves: React.FC<Ctx & { x0: number; x1: number; y0: number; rows: number; gap?: number; seed: number }> = ({ v, x0, x1, y0, rows, gap = 34, seed }) => {
  const R = rng(seed);
  return (
    <g opacity={v === "c" ? 0.9 : 0.55}>
      {Array.from({ length: rows }, (_, i) => {
        const y = y0 + i * gap;
        const segs: string[] = [];
        for (let x = x0 + R() * 40; x < x1 - 60; x += 90 + R() * 60) segs.push(`M${x.toFixed(0)} ${y} q 18 -9 36 0 t 36 0`);
        return <path key={i} d={segs.join(" ")} stroke={v === "c" ? dark(C.page, 0.25) : C.inkSoft} strokeWidth={v === "b" ? 3 : 2.4} fill="none" strokeLinecap="round" />;
      })}
    </g>
  );
};

/** سطر الأرض المرسوم بالحبر (أ وب)، أو شريط ورق (ج) */
const Ground: React.FC<Ctx & { x0: number; x1: number; y?: number }> = ({ v, uid, x0, x1, y = GROUND }) =>
  v === "c" ? <rect x={x0} y={y - 2} width={x1 - x0} height={46} fill={dark(C.page, 0.06)} filter={`url(#${uid}-paperW)`} />
    : <path d={`M${x0} ${y + 2} Q${(x0 + x1) / 2} ${y - 4} ${x1} ${y + 3}`} stroke={C.ink} strokeWidth={v === "a" ? 2.6 : 4} fill="none" opacity={0.7} strokeLinecap="round" />;

const Label: React.FC<{ x: number; y: number; text: string; size?: number; color?: string; family?: string; weight?: number }> = ({ x, y, text, size = 46, color = C.inkText, family = AMIRI, weight = 700 }) => (
  <text x={x} y={y} direction="rtl" textAnchor="middle" style={{ fontFamily: family, fontWeight: weight, fontSize: size, fill: color }}>{text}</text>
);

const Hills: React.FC<Ctx & { x0: number; x1: number; y: number; seed: number }> = ({ v, uid, x0, x1, y, seed }) => {
  const R = rng(seed);
  let dpath = `M${x0} ${y}`;
  for (let x = x0; x < x1; x += 120) dpath += ` Q${x + 60} ${y - 40 - R() * 50} ${Math.min(x + 120, x1)} ${y - R() * 12}`;
  return <path d={`${dpath} L${x1} ${y + 30} L${x0} ${y + 30} Z`} fill={wfill(v, "#C8B48C")} opacity={v === "c" ? 1 : 0.55} filter={v === "c" ? `url(#${uid}-paperW)` : undefined} {...(v === "c" ? {} : { stroke: C.ink, strokeWidth: 2, strokeOpacity: 0.6 })} />;
};

// ───────────────────────── المشاهد ─────────────────────────
/** xb: موضع بديل في منهج ب (أذرعه أطول، فتبقى اليد عند ما تمسكه) */
type Use = { x: number; xb?: number; facing: 1 | -1; pose: Pose; prop?: Prop; ground?: number; s?: number };
export const PO = {
  stand: { lean: 0, head: 0, near: [8, 10], far: [-6, 8], legs: "stand" } as Pose,
  raiseCard: { lean: -2, head: -6, near: [120, -10], far: [-4, 10], legs: "step" } as Pose,
  holdBook: { lean: 4, head: 10, near: [30, 72], far: [22, 78], legs: "stand" } as Pose,
  gesture: { lean: 5, head: 2, near: [55, 30], far: [38, 42], legs: "step" } as Pose,
  point: { lean: 6, head: 2, near: [96, -4], far: [-6, 10], legs: "step" } as Pose,
  writeSit: { lean: 14, head: 18, near: [52, 48], far: [36, 64], legs: "sit" } as Pose,
  withhold: { lean: 12, head: 14, near: [52, 48], far: [-140, 30], legs: "sit" } as Pose,
  commandRock: { lean: -4, head: 6, near: [80, 0], far: [-16, 78], legs: "step" } as Pose,
  pour: { lean: 10, head: 12, near: [62, 34], far: [50, 44], legs: "step" } as Pose,
  receive: { lean: 8, head: 6, near: [40, 20], far: [-6, 12], legs: "step" } as Pose,
  scribeSit: { lean: 10, head: 16, near: [46, 50], far: [34, 66], legs: "sit" } as Pose,
  walkStaff: { lean: 7, head: 2, near: [24, 24], far: [-18, 14], legs: "stride" } as Pose,
  walk: { lean: 6, head: 0, near: [-20, 16], far: [24, 14], legs: "stride" } as Pose,
  // الصف
  scroll: { lean: 2, head: 8, near: [34, 70], far: [28, 76], legs: "stand" } as Pose,
  sashHand: { lean: -3, head: -5, near: [-14, 76], far: [-5, 9], legs: "stand" } as Pose,
  open: { lean: 3, head: 0, near: [52, 34], far: [38, 40], legs: "stand" } as Pose,
  chest: { lean: -2, head: -3, near: [16, 112], far: [-4, 8], legs: "stand" } as Pose,
  clasp: { lean: 2, head: 6, near: [26, 78], far: [22, 84], legs: "stand" } as Pose,
  stepYouth: { lean: 3, head: -2, near: [-16, 18], far: [22, 18], legs: "step" } as Pose,
  staff: { lean: 11, head: 9, near: [26, 26], far: [-4, 12], legs: "stand" } as Pose,
  satchel: { lean: 3, head: -3, near: [10, 30], far: [-10, 10], legs: "step" } as Pose,
};

const LINEUP: Record<FlFigure, Use & { prop?: Prop }> = {
  scholar: { x: 1660, facing: -1, pose: PO.scroll, prop: "scroll" },
  commander: { x: 1465, facing: -1, pose: PO.sashHand },
  merchant: { x: 1270, facing: -1, pose: PO.open },
  ruler: { x: 1080, facing: -1, pose: PO.chest },
  woman: { x: 840, facing: 1, pose: PO.clasp },
  youth: { x: 650, facing: 1, pose: PO.stepYouth },
  elder: { x: 460, facing: 1, pose: PO.staff, prop: "staff" },
  traveler: { x: 265, facing: 1, pose: PO.satchel, prop: "satchel" },
};

/** مواضع الشخصيات في كل مشهد، بترتيب FL_SCENES[i].figures */
const LAYOUT: Record<number, Use[]> = {
  1: [
    { x: 300, facing: 1, pose: PO.raiseCard },
    { x: 760, facing: 1, pose: PO.holdBook, prop: "book" },
    { x: 1490, facing: -1, pose: PO.raiseCard },
  ],
  2: [
    { x: 300, facing: 1, pose: PO.gesture },
    { x: 560, facing: 1, pose: PO.point },
    { x: 1470, facing: -1, pose: PO.writeSit },
  ],
  3: [{ x: 420, facing: 1, pose: PO.commandRock, ground: 742 }],
  4: [{ x: 560, facing: 1, pose: PO.withhold }],
  5: [
    { x: 410, xb: 330, facing: 1, pose: PO.pour, prop: "jar" },
    { x: 1420, facing: -1, pose: PO.scribeSit, prop: "tablet" },
    { x: 845, facing: -1, pose: PO.receive, prop: "sack" },
  ],
  6: [
    { x: 1180, facing: -1, pose: PO.walkStaff, prop: "staff" },
    { x: 800, facing: -1, pose: PO.walk, prop: "satchel" },
  ],
};

const SCALE = 5.4;

/** خلفية كل مشهد على صفحتي الدفتر (تحت الشخصيات) */
const SceneBack: React.FC<Ctx & { scene: number; deskY: number }> = ({ v, uid, scene, deskY }) => {
  if (scene === 0) return <Ground v={v} uid={uid} x0={190} x1={1730} y={840} />;
  if (scene === 1) return (
    <g>
      <Waves v={v} uid={uid} x0={190} x1={1740} y0={560} rows={3} seed={11} />
      <Ship v={v} uid={uid} x={520} y={600} k={1.1} tilt={-3} />
      <Ship v={v} uid={uid} x={1235} y={596} k={1.1} tilt={3} flip />
      <Ground v={v} uid={uid} x0={190} x1={1730} />
    </g>
  );
  if (scene === 2) return (
    <g>
      <Waves v={v} uid={uid} x0={190} x1={950} y0={480} rows={2} seed={12} />
      <Ship v={v} uid={uid} x={850} y={470} k={1.25} tilt={-4} />
      {/* المكتب الواطئ أمام المؤرخ */}
      <g filter={v === "c" ? `url(#${uid}-paperW)` : undefined}>
        <path d={`M1160 ${deskY} H1330 V${deskY + 16} H1160 Z M1176 ${deskY + 16} V830 M1314 ${deskY + 16} V830`} fill={wfill(v, "#8A6A4E")} {...wline(v)} stroke={v === "c" ? wfill(v, "#8A6A4E") : C.ink} strokeWidth={v === "c" ? 8 : wline(v).strokeWidth} />
        <path d={`M1190 ${deskY} L1250 ${deskY - 12} L1306 ${deskY} Z`} fill={C.page} {...wline(v)} strokeWidth={v === "c" ? 0 : 2.4} />
      </g>
      <Ground v={v} uid={uid} x0={190} x1={1730} />
    </g>
  );
  if (scene === 3) {
    const R = rng(33);
    const ships = Array.from({ length: 13 }, (_, i) => ({ x: 760 + (i % 5) * 120 + R() * 50, y: 640 + Math.floor(i / 5) * 70 + R() * 26, t: (R() - 0.5) * 34, f: R() > 0.55 }));
    return (
      <g>
        {/* الجزيرة «سالاميس» في العمق، والماء الضيق أمامها؛ لا مسارات ولا أسهم للأساطيل */}
        <path d="M1240 560 Q1380 430 1520 470 Q1640 440 1740 530 L1740 580 L1240 580 Z" fill={wfill(v, "#B9A27A")} filter={v === "c" ? `url(#${uid}-paperW)` : undefined} {...(v === "c" ? {} : { stroke: C.ink, strokeWidth: 3 })} />
        <Label x={1500} y={430} text="سالاميس" size={52} />
        <Waves v={v} uid={uid} x0={560} x1={1740} y0={610} rows={7} gap={36} seed={13} />
        {ships.map((s, i) => <Ship key={i} v={v} uid={uid} x={s.x} y={s.y} k={0.8} tilt={s.t} flip={s.f} />)}
        {/* الصخرة تحت القائد */}
        <path d="M200 900 Q230 760 330 744 Q440 726 560 760 Q620 800 640 900 Z" fill={wfill(v, "#A08C6A")} filter={v === "c" ? `url(#${uid}-paperW)` : undefined} {...(v === "c" ? {} : { stroke: C.ink, strokeWidth: 3.2 })} />
      </g>
    );
  }
  if (scene === 4) return (
    <g>
      <Label x={1365} y={190} text="أرغوس" size={50} />
      {/* كتابه: صفحة مفتوحة بأسطر عامة */}
      <g opacity={0.8}>
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${1080 + (i % 2) * 10} ${290 + i * 52} H${1650 - (i === 8 ? 260 : 0)}`} stroke={C.inkSoft} strokeWidth={3} opacity={0.35} />)}
      </g>
      <g filter={v === "c" ? `url(#${uid}-paperW)` : undefined}>
        <path d={`M700 ${deskY} H870 V${deskY + 16} H700 Z M716 ${deskY + 16} V830 M854 ${deskY + 16} V830`} fill={wfill(v, "#8A6A4E")} {...wline(v)} stroke={v === "c" ? wfill(v, "#8A6A4E") : C.ink} strokeWidth={v === "c" ? 8 : wline(v).strokeWidth} />
      </g>
      <Ground v={v} uid={uid} x0={190} x1={950} />
    </g>
  );
  if (scene === 5) return (
    <g>
      <Label x={1365} y={180} text="برسبوليس" size={50} />
      {/* جرار المخزن خلف أمين المخزن */}
      {[220, 300, 380].map((x, i) => (
        <g key={x} transform={`translate(${x} ${GROUND}) scale(${i === 1 ? 1.15 : 1})`} filter={v === "c" ? `url(#${uid}-paperW)` : undefined}>
          <path d="M-30 -150 Q-48 -90 -36 -30 Q-26 0 0 0 Q26 0 36 -30 Q48 -90 30 -150 L22 -164 H-22 Z" fill={wfill(v, "#C27A48")} {...wline(v)} strokeWidth={v === "c" ? 0 : 3} />
        </g>
      ))}
      <Ground v={v} uid={uid} x0={190} x1={1730} />
    </g>
  );
  // ٦: الطريق والبطاقتان (بلا خط يصل بينهما ولا محطات)
  return (
    <g>
      <Hills v={v} uid={uid} x0={170} x1={1750} y={640} seed={61} />
      <path d="M170 800 Q960 780 1750 806 L1750 870 Q960 850 170 868 Z" fill={wfill(v, "#E2CFA6")} filter={v === "c" ? `url(#${uid}-paperW)` : undefined} {...(v === "c" ? {} : { stroke: C.ink, strokeWidth: 2.6, strokeOpacity: 0.7 })} />
      {v !== "c" ? [300, 620, 1300, 1580].map((x) => <path key={x} d={`M${x} 836 h40`} stroke={C.inkSoft} strokeWidth={2.4} opacity={0.4} />) : null}
    </g>
  );
};

/** بطاقات المشهد فوق الشخصيات (الأسماء كما يقولها الراوي) */
const SceneCards: React.FC<Ctx & { scene: number; hands: Pt[]; facings: (1 | -1)[] }> = ({ v, uid, scene, hands, facings }) => {
  // الورقة في اليد: حافتها القريبة عند اليد، وتمتد إلى الأمام بعيدًا عن الرأس
  const held = (i: number, text: string) => <Card v={v} uid={uid} x={hands[i]![0] + facings[i]! * 100} y={hands[i]![1] - 24} w={220} h={110} text={text} pin={v === "c"} />;
  if (scene === 1) return <g>{held(0, "إيجينا")}{held(2, "أثينا")}</g>;
  if (scene === 5) {
    // حبات المؤن من فم الجرة إلى كيس الشاب (لا أرقام ولا كتابة)
    const [a, b2] = [hands[0]!, hands[2]!];
    const R = rng(55);
    return <g>{Array.from({ length: 7 }, (_, i) => { const t = (i + 0.5) / 7; return <circle key={i} cx={a[0] + 59 + (b2[0] - a[0] - 59) * t + (R() - 0.5) * 6} cy={a[1] + 34 + (b2[1] + 4 - a[1] - 34) * t} r={3.6} fill={C.gold} stroke={v === "c" ? "none" : C.ink} strokeWidth={0.8} />; })}</g>;
  }
  if (scene === 2) return (
    <g>
      {/* إطاران متساويان بلا ترجيح بصري */}
      <Card v={v} uid={uid} x={1400} y={200} w={240} h={110} text="أثينا" />
      <Card v={v} uid={uid} x={520} y={200} w={240} h={110} text="إيجينا" />
    </g>
  );
  if (scene === 4) return (
    <g>
      <Card v={v} uid={uid} x={820} y={hands[0]![1] - 95} w={230} h={110} text="رواية الخبر" size={42} pin={v === "c"} />
      <Card v={v} uid={uid} x={300} y={430} w={230} h={150} text="تصديقه" size={42} blank />
    </g>
  );
  if (scene === 6) return (
    <g>
      <Card v={v} uid={uid} x={1560} y={210} w={250} h={110} text="سارديس" />
      <Card v={v} uid={uid} x={360} y={210} w={250} h={110} text="سوسة" />
    </g>
  );
  return null;
};

const FigDefs: React.FC<Ctx> = ({ v, uid }) => (
  <defs>
    {v === "b" ? (
      <pattern id={`${uid}-fhatch`} width={1.6} height={1.6} patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
        <line x1={0} y1={0} x2={0} y2={1.6} stroke={C.ink} strokeWidth={0.32} opacity={0.4} />
      </pattern>
    ) : null}
    {v === "c" ? (
      <>
        {/* حواف الورق المقصوص وظل بين الطبقات (داخل الشخصية بوحدات الهيكل، وعلى الصفحة بالبكسل) */}
        <filter id={`${uid}-paper`} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="5" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="0.4" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feDropShadow in="d" dx="0" dy="0.9" stdDeviation="0.55" floodColor="#2B1E14" floodOpacity="0.35" />
        </filter>
        <filter id={`${uid}-paperW`} x="-10%" y="-10%" width="125%" height="135%">
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feDropShadow in="d" dx="-5" dy="7" stdDeviation="5" floodColor="#2B1E14" floodOpacity="0.3" />
        </filter>
      </>
    ) : null}
  </defs>
);

export type FeaturelessBoardProps = { scene: number; variant: FlVariant };

export const FeaturelessBoard: React.FC<FeaturelessBoardProps> = ({ scene, variant: v }) => {
  useBrandFonts();
  const uid = `fl${scene}${v}`;
  const bid = `${uid}b`;
  const lineup = scene === 0;
  const def = lineup ? null : flScene(scene);
  const xOf = (u: Use) => (v === "b" && u.xb !== undefined ? u.xb : u.x);
  const uses: { kind: FlFigure; use: Use }[] = lineup
    ? FL_FIGURES.map((k) => ({ kind: k, use: { ...LINEUP[k], s: 4.1, ground: 840 } }))
    : def!.figures.map((k, i) => ({ kind: k, use: LAYOUT[scene]![i]! }));
  const hands = uses.map(({ kind, use }) => {
    const pose = v === "b" ? amp(use.pose) : use.pose;
    return toWorld(rig(v, kind, pose).near[2]!, xOf(use), use.ground ?? GROUND, use.s ?? SCALE, use.facing);
  });
  // المكتب عند اليد الكاتبة (المشهدان ٢ و٤)
  const writer = scene === 2 ? hands[2] : scene === 4 ? hands[0] : undefined;
  const deskY = writer ? Math.round(writer[1] + 14) : 552;
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Dusk warm={0.5} />
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <BookDefs id={bid} />
        <FigDefs v={v} uid={uid} />
        <BookShadow />
        <Page id={bid} side="l" tint={v === "b" ? "rgba(122,92,70,0.10)" : undefined} />
        <Page id={bid} side="r" tint={v === "b" ? "rgba(122,92,70,0.10)" : undefined} />
        <Spine />
        <PageStack />
        <SceneBack v={v} uid={uid} scene={scene} deskY={deskY} />
        {lineup ? (
          <g>
            <Label x={1365} y={168} text="الشخصيات الثماني بلا ملامح" size={50} />
            <Label x={1365} y={218} text={`النموذج ${FL_VARIANT_AR[v]}: ${FL_STYLE_NAME[v]}`} size={30} color={C.ribbon} family={TAJ} />
            <Label x={555} y={176} text="بلا عينين ولا أنف ولا فم من الأصل" size={32} family={TAJ} />
            <Label x={555} y={218} text="وتبقى اللحية والعمامة والخوذة والثياب" size={28} color={C.inkSoft} family={TAJ} weight={500} />
          </g>
        ) : null}
        {uses.map(({ kind, use }, i) => (
          <Figure key={`${kind}${i}`} v={v} uid={uid} kind={kind} pose={use.pose} prop={use.prop} x={xOf(use)} ground={use.ground ?? GROUND} s={use.s ?? SCALE} facing={use.facing} fid={`f${i}`} />
        ))}
        {lineup ? FL_FIGURES.map((k) => (
          <g key={k}>
            <Label x={LINEUP[k].x} y={884} text={FL_FIGURE_AR[k]} size={32} />
            <Label x={LINEUP[k].x} y={914} text={FL_KEPT[k]} size={19} color={C.inkSoft} family={TAJ} weight={500} />
          </g>
        )) : <SceneCards v={v} uid={uid} scene={scene} hands={hands} facings={uses.map((u) => u.use.facing)} />}
        {v === "a" ? <LightPool o={0.7} /> : null}
      </svg>
      <Tag text={`${FL_VARIANT_AR[v]} · ${FL_STYLE_NAME[v]} — ${lineup ? "الصف" : `مشهد ${scene} (024، المشهد ${def!.episodeScene})`}`} corner="tl" />
      {def ? <Caption text={def.caption} opacity={1} /> : null}
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const FL_STILLS = FL_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as FeaturelessBoardProps }));
