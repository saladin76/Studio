/**
 * شخصية «دفاتر الزمن» بلا ملامح بأزياء الحضارات (costumes.ts)، بنِسَب النموذج «ب» (قرابة سبعة رؤوس: جسد أطول ورأس أصغر)
 * مرسومة بأسلوب «أ» المبسّط (خط حبر وغسل لوني مسطّح). منظران: أمامي، وثلاثة أرباع.
 *
 * ضوابط D249 في الرسم نفسه: الرأس بيضاوي سادة **بلا عينين ولا أنف ولا فم من الأصل**؛ تبقى اللحية كتلة واحدة وغطاء الرأس
 * والشعر والثياب. المرأة بثوب واسع مستقيم إلى الكعبين بلا حزام ولا خصر، وغطاء رأس ساتر إلى ما تحت الصدر.
 * الوحدة: ارتفاع الرأس = 1، والأرض y=0 والأعلى سالب؛ والجهة القريبة في الثلاثة أرباع +x.
 */
import React from "react";
import { C } from "../horizon/kit";
import { COSTUMES, HEADS_TALL, type Costume, type CostumeId } from "./costumes";

export type EraView = "front" | "three-quarter";

const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const col = (h: string) => mixHex(h, C.page, 0.1);
const dark = (h: string, t = 0.18) => mixHex(h, "#2B1E14", t);
type Pt = [number, number];
const P = (...p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(3)} ${q[1].toFixed(3)}`).join(" ");

/** مواضع ثابتة بوحدة الرأس */
export const ERA_Y = { headTop: -HEADS_TALL, head: -6.5, neck: -5.98, shoulder: -5.72, waist: -4.25, wrist: -3.2 } as const;

export const EraFigure: React.FC<{ id: CostumeId; view: EraView; x: number; ground: number; u: number; facing?: 1 | -1; uid: string }> = ({ id, view, x, ground, u, facing = 1, uid }) => {
  const c: Costume = COSTUMES[id];
  const t = view === "three-quarter";
  const woman = c.sex === "woman";
  const S = woman ? 0.8 : 0.92;
  const kx = t ? 0.84 : 1;
  const N = (b: number) => b * kx * (t ? 1.07 : 1);
  const F = (b: number) => -b * kx * (t ? 0.9 : 1);
  const hd = t ? 0.14 : 0;
  const ink = { stroke: C.ink, strokeWidth: 0.035, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const { shoulder: shY, waist: wY } = ERA_Y;
  const hem = -c.tunic.hem;
  const knee = c.tunic.hem > 1;
  const hw = knee ? 0.95 : woman ? 1.2 : 1.05;
  const skin = col(c.skin);
  const tunic = col(c.tunic.color);
  const clip = `${uid}-${id}-${view}-t`;

  const tunicPath = woman || !knee
    ? `M${F(S)} ${shY} Q${hd * 0.3} ${shY - 0.08} ${N(S)} ${shY} C${N(S) + 0.12} -4 ${N(hw)} -1.8 ${N(hw)} ${hem} Q${hd * 0.3} ${hem + 0.06} ${F(hw)} ${hem} C${F(hw)} -1.8 ${F(S) - 0.12} -4 ${F(S)} ${shY} Z`
    : `M${F(S)} ${shY} Q${hd * 0.3} ${shY - 0.08} ${N(S)} ${shY} L${N(0.74)} ${wY} L${N(hw)} ${hem} Q${hd * 0.3} ${hem + 0.05} ${F(hw)} ${hem} L${F(0.74)} ${wY} Z`;

  // الذراعان: من الكتف إلى المرفق إلى الرسغ (القريبة تنثني قليلًا)
  const arm = (near: boolean): Pt[] => {
    const sx = near ? N(S - 0.06) : F(S - 0.06);
    const ex = near ? N(S + 0.12) : F(S + 0.1);
    const wx = near ? N(S + 0.02) + (t ? 0.08 : 0) : F(S + 0.06);
    return [[sx, shY + 0.14], [ex, -4.4], [wx, ERA_Y.wrist]];
  };
  const wrapped = c.mantle?.kind === "himation" || c.mantle?.kind === "fringed-shawl";
  const drawArm = (near: boolean) => {
    const a = arm(near);
    const sleeve = c.tunic.sleeves === "long";
    const tone = near ? tunic : dark(tunic, 0.12);
    return (
      <g key={near ? "n" : "f"}>
        <path d={P(...a)} stroke={C.ink} strokeWidth={0.34} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={P(...a)} stroke={sleeve ? tone : near ? skin : dark(skin, 0.1)} strokeWidth={0.27} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {sleeve ? <path d={P([a[2]![0], a[2]![1] - 0.14], [a[2]![0], a[2]![1] - 0.04])} stroke={col(c.tunic.trim)} strokeWidth={0.3} /> : (
          <path d={P(a[0]!, [a[0]![0] + (a[1]![0] - a[0]![0]) * 0.45, a[0]![1] + (a[1]![1] - a[0]![1]) * 0.45])} stroke={tone} strokeWidth={0.31} strokeLinecap="round" />
        )}
        <circle cx={a[2]![0]} cy={a[2]![1] + 0.12} r={0.13} fill={near ? skin : dark(skin, 0.1)} {...ink} />
      </g>
    );
  };

  // الساقان والقدمان
  const legs = (() => {
    const fx = t ? 0.1 : 0;
    const feet = (
      <g>
        <ellipse cx={F(0.3) + fx} cy={-0.06} rx={0.24} ry={0.09} fill={col("#4A3426")} {...ink} />
        <ellipse cx={N(0.3) + fx + 0.04} cy={-0.06} rx={0.26} ry={0.1} fill={col("#5A3E2A")} {...ink} />
      </g>
    );
    if (c.legs === "covered") return feet;
    const trousers = c.legs === "trousers";
    const lw = trousers ? 0.3 : 0.22;
    const lc = trousers ? col(c.trousers ?? "#4E6A5A") : skin;
    return (
      <g>
        {[F(0.28) + fx * 0.5, N(0.28) + fx * 0.5].map((lx, i) => (
          <g key={i}>
            <path d={P([lx, hem + 0.05], [lx + (t ? 0.04 : 0), -0.12])} stroke={C.ink} strokeWidth={lw + 0.07} strokeLinecap="round" />
            <path d={P([lx, hem + 0.05], [lx + (t ? 0.04 : 0), -0.12])} stroke={i ? lc : dark(lc, 0.12)} strokeWidth={lw} strokeLinecap="round" />
            {!trousers ? [0.18, 0.36].map((yy) => <path key={yy} d={P([lx - 0.11, -yy], [lx + 0.11, -yy - 0.05])} stroke={col("#6B4A2A")} strokeWidth={0.04} />) : null}
          </g>
        ))}
        {feet}
      </g>
    );
  })();

  // الرداء الخارجي
  const mantle = (() => {
    const m = c.mantle;
    if (!m || m.kind === "veil-mantle" || m.kind === "kandys") return null;
    const mc = col(m.color);
    const full = m.kind === "fringed-shawl";
    const bottom = full ? hem - 0.02 : -0.95;
    const d = `M${F(S) - 0.12} ${shY - 0.1} L${F(S) + 0.42} ${shY - 0.14} C${0.1 + hd} -4.9 ${N(0.6)} -4 ${N(0.78)} -3.65 L${N(full ? 1.02 : 1.04)} ${-3.2} L${N(full ? 1.08 : 1.08)} ${bottom} Q${hd * 0.3} ${bottom + 0.06} ${F(full ? 1.1 : 1.12)} ${bottom} L${F(S) - 0.22} -3.6 Z`;
    const edge: Pt[] = [[F(S) + 0.42, shY - 0.14], [N(0.78), -3.65]];
    return (
      <g>
        <path d={d} fill={mc} {...ink} />
        {/* طيات */}
        {[0.35, 0.7, 1.05].map((o) => <path key={o} d={`M${F(S) + 0.3 - o * 0.25} ${shY + 0.3 + o * 0.5} Q${hd} ${-4.6 + o * 0.6} ${N(0.75) - o * 0.05} ${-3.2 + o * 0.45}`} stroke={dark(mc, 0.35)} strokeWidth={0.03} fill="none" opacity={0.7} />)}
        {[-0.5, 0, 0.5].map((o) => <path key={`v${o}`} d={P([N(0.5) * 0 + o + hd * 0.3, -2.7], [o * 1.1 + hd * 0.3, bottom + 0.15])} stroke={dark(mc, 0.3)} strokeWidth={0.03} opacity={0.6} />)}
        <path d={P(...edge)} stroke={col(m.trim)} strokeWidth={0.07} />
        {full ? (
          <g>
            {Array.from({ length: 16 }, (_, i) => {
              const k = i / 15; const ex = edge[0]![0] + (edge[1]![0] - edge[0]![0]) * k, ey = edge[0]![1] + (edge[1]![1] - edge[0]![1]) * k;
              return <path key={i} d={P([ex, ey], [ex + 0.06, ey + 0.13])} stroke={col(m.trim)} strokeWidth={0.035} />;
            })}
            {Array.from({ length: 18 }, (_, i) => { const xx = F(1.1) + (N(1.08) - F(1.1)) * (i / 17); return <path key={`h${i}`} d={P([xx, bottom], [xx, bottom + 0.14])} stroke={col(m.trim)} strokeWidth={0.035} />; })}
          </g>
        ) : <path d={`M${F(1.12)} ${bottom} Q${hd * 0.3} ${bottom + 0.06} ${N(1.08)} ${bottom}`} stroke={col(m.trim)} strokeWidth={0.06} fill="none" />}
        {/* اليد البعيدة تمسك طرف الرداء */}
        <circle cx={F(0.3)} cy={-4.05} r={0.13} fill={dark(skin, 0.08)} {...ink} />
      </g>
    );
  })();

  const kandys = c.mantle?.kind === "kandys" ? (
    <g>
      <path d={`M${F(S) - 0.2} ${shY + 0.02} L${N(S) + 0.2} ${shY + 0.02} L${N(S) + 0.5} -1.95 L${F(S) - 0.5} -1.95 Z`} fill={col(c.mantle.color)} {...ink} />
      <path d={`M${F(S) - 0.5} -1.95 L${N(S) + 0.5} -1.95`} stroke={col(c.mantle.trim)} strokeWidth={0.07} />
    </g>
  ) : null;

  // الرأس والرقبة
  const face = (rx: number, ry: number, cy: number = ERA_Y.head) => <ellipse cx={hd} cy={cy} rx={rx * (t ? 0.92 : 1)} ry={ry} fill={skin} {...ink} />;
  const hc = col(c.headColor);
  const neck = <path d={P([hd * 0.6, -6.1], [hd * 0.4, -5.66])} stroke={dark(skin, 0.06)} strokeWidth={0.27} strokeLinecap="round" />;
  const beard = c.beard ? (() => {
    const long = c.civ === "persian" ? -5.82 : c.civ === "mesopotamian" ? -5.55 : -6.02;
    const sq = c.civ !== "greek";
    return <path d={sq
      ? `M${hd - 0.3} -6.42 L${hd - 0.29} ${long + 0.08} Q${hd} ${long - 0.04} ${hd + 0.29} ${long + 0.08} L${hd + 0.3} -6.42 Q${hd} -6.28 ${hd - 0.3} -6.42 Z`
      : `M${hd - 0.33} -6.45 Q${hd - 0.3} ${long} ${hd} ${long - 0.04} Q${hd + 0.3} ${long} ${hd + 0.33} -6.45 Q${hd} -6.3 ${hd - 0.33} -6.45 Z`} fill={col(c.beard)} {...ink} />;
  })() : null;
  const head = (() => {
    switch (c.head) {
      case "hair-short": return (
        <g>
          {t ? <ellipse cx={hd - 0.24} cy={-6.58} rx={0.22} ry={0.32} fill={hc} {...ink} /> : null}
          {face(0.36, 0.48)}
          {beard}
          <path d={`M${hd - 0.38} -6.5 C${hd - 0.46} -7.18 ${hd + 0.44} -7.2 ${hd + 0.38} -6.55 Q${hd + 0.3} -6.82 ${hd + 0.05} -6.86 Q${hd - 0.25} -6.86 ${hd - 0.38} -6.5 Z`} fill={hc} {...ink} />
          {[-0.22, -0.08, 0.06, 0.2].map((o) => <circle key={o} cx={hd + o} cy={-6.86} r={0.06} fill={hc} />)}
        </g>
      );
      case "felt-cap": return (
        <g>
          {/* قلنسوة لبّاد لينة تغطي الرأس والأذنين والرقبة، والوجه مفتوح */}
          <path d={`M${hd - 0.48} -5.72 C${hd - 0.56} -6.6 ${hd - 0.46} -7.22 ${hd + 0.02 + (t ? 0.1 : 0)} -7.32 C${hd + 0.38} -7.28 ${hd + 0.54} -6.9 ${hd + 0.5} -5.72 Z`} fill={hc} {...ink} />
          <path d={`M${hd - 0.3} -7.0 Q${hd} -7.12 ${hd + 0.3} -7.0`} stroke={dark(hc, 0.3)} strokeWidth={0.03} fill="none" />
          {face(0.27, 0.36, -6.42)}
          {beard}
        </g>
      );
      case "wig": return (
        <g>
          <path d={`M${hd - 0.46} -6.12 L${hd - 0.48} -6.78 C${hd - 0.46} -7.14 ${hd + 0.46} -7.14 ${hd + 0.48} -6.78 L${hd + 0.46} -6.12 Z`} fill={hc} {...ink} />
          {face(0.3, 0.44, -6.45)}
          <path d={`M${hd - 0.34} -6.8 Q${hd} -7.0 ${hd + 0.34} -6.8 L${hd + 0.34} -6.92 Q${hd} -7.1 ${hd - 0.34} -6.92 Z`} fill={hc} />
        </g>
      );
      case "headband-long-hair": return (
        <g>
          <path d={`M${hd - 0.48} -5.66 L${hd - 0.5} -6.7 C${hd - 0.48} -7.16 ${hd + 0.48} -7.16 ${hd + 0.5} -6.7 L${hd + 0.48} -5.66 Z`} fill={hc} {...ink} />
          {face(0.31, 0.45, -6.45)}
          {beard}
          <path d={`M${hd - 0.49} -6.86 Q${hd} -7.0 ${hd + 0.49} -6.86`} stroke={col("#C9A25A")} strokeWidth={0.08} fill="none" />
        </g>
      );
      default: return null;
    }
  })();

  // غطاء رأس المرأة ورداؤها: من فوق الرأس إلى ما تحت الصدر، والوجه بيضاوي سادة في فتحته
  const veil = c.head === "veil" ? (
    <g>
      <path d={`M${hd - 0.62} -6.5 C${hd - 0.68} -7.32 ${hd + 0.68} -7.32 ${hd + 0.62} -6.5 C${hd + 0.7} -6.0 ${N(S) + 0.24} -5.78 ${N(S) + 0.3} -5.2 L${N(S) + 0.34} -3.55 Q${hd * 0.4} -3.25 ${F(S) - 0.34} -3.55 L${F(S) - 0.28} -5.2 C${F(S) - 0.22} -5.78 ${hd - 0.7} -6.0 ${hd - 0.62} -6.5 Z`} fill={hc} {...ink} />
      {[-0.2, 0.15].map((o) => <path key={o} d={`M${hd + o} -5.9 Q${hd + o * 1.6} -4.7 ${hd + o * 2.4} -3.5`} stroke={dark(hc, 0.3)} strokeWidth={0.03} fill="none" opacity={0.7} />)}
      <path d={`M${N(S) + 0.34} -3.55 Q${hd * 0.4} -3.25 ${F(S) - 0.34} -3.55`} stroke={col(c.mantle?.trim ?? c.tunic.trim)} strokeWidth={0.06} fill="none" />
      {face(0.3, 0.41, -6.46)}
    </g>
  ) : null;

  return (
    <g transform={`translate(${x} ${ground}) scale(${u * facing} ${u})`}>
      <defs><clipPath id={clip}><path d={tunicPath} /></clipPath></defs>
      <ellipse cx={0.1} cy={0.02} rx={1.25} ry={0.12} fill="#2B1E14" opacity={0.18} />
      {kandys}
      {t && !wrapped ? drawArm(false) : null}
      {legs}
      <path d={tunicPath} fill={tunic} {...ink} />
      <rect x={-3} y={-8} width={3 + hd - 0.25} height={9} fill="#2B1E14" opacity={0.09} clipPath={`url(#${clip})`} />
      {!woman ? <path d={P([hd * 0.4 + 0.06, shY + 0.1], [hd * 0.3 + 0.06, hem + 0.05])} stroke={col(c.tunic.trim)} strokeWidth={0.05} opacity={0.8} /> : null}
      <path d={`M${F(hw)} ${hem} Q${hd * 0.3} ${hem + 0.06} ${N(hw)} ${hem}`} stroke={col(c.tunic.trim)} strokeWidth={0.07} fill="none" />
      {c.collar ? <path d={`M${F(0.56)} ${shY + 0.02} Q${hd} ${shY + 0.55} ${N(0.56)} ${shY + 0.02} L${N(0.4)} ${shY - 0.02} Q${hd} ${shY + 0.34} ${F(0.4)} ${shY - 0.02} Z`} fill={col(c.collar)} {...ink} /> : null}
      {c.belt && !woman ? <path d={`M${F(0.76)} ${wY - 0.06} L${N(0.76)} ${wY - 0.06} L${N(0.77)} ${wY + 0.08} L${F(0.77)} ${wY + 0.08} Z`} fill={col(c.belt)} {...ink} /> : null}
      {neck}
      {woman ? <>{!t ? drawArm(false) : null}{drawArm(true)}{veil}</> : (
        <>
          {mantle}
          {!t && !wrapped ? drawArm(false) : null}
          {drawArm(true)}
          {head}
        </>
      )}
    </g>
  );
};
