/**
 * D255: لوحات ستوري بورد «الحبر العصري» (زبدة الكتب) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 * الرسمة في النماذج الثلاثة هي لقطة الحبر الأصلية نفسها (INK_SHOTS) لحظة كلمة الذروة، بتوقيتها وكاميرتها (layout.tsx)؛
 * والتحديث طبقات حولها فقط:
 *   أ: ورق بملمس وألياف، وحبر يتشربه الورق (طبقة لينة تحت الخط) وارتعاش يد خفيف جدًا، وضوء صباحي.
 *   ب: صفحة (أ) ورقةً على مكتب الصباح (خشب «مكتب القارئ» وضوء شباكه)، ويد عامة تمسك القلم المميِّز (جسم أسود وغطاء فسفوري).
 *   ج: (أ) بعمق ميدان حول الفكرة، وضربة فسفورية تحت كلمة الفكرة، والقلم المميِّز قريبًا من العدسة مغبَّشًا في الركن.
 * لا عنصر في نطاق الترجمة إلا الترجمة، ولا يد ولا قلم ولا فسفور في نافذة ذكر الله. لا يُسجَّل في الكتالوج ولا في قوالب الخطة.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { fontFamilies } from "../../../../brand/fonts";
import { useBrandFonts } from "../../useBrandFonts";
import { camTransform } from "../../illus/shots/kit";
import { H, Mark, Paper, W, fam, measure } from "../inkKit";
import { Desk, Sun as WindowLight } from "../desk/ReaderDeskBoard";
import { INK_MODERN_BOARDS, INK_MODERN_SCENES, type InkModernVariant } from "./boards";
import { HAND_BACK, HAND_FINGERS, HAND_PEN, INK_CAPTION_TOP, INK_Z, SHEET, focusCam, handGeometry, inSacredWindow, inkLayout, toScreen, toSheet, type Cam } from "./layout";

const Z = INK_Z;
const SKIN = "#D6BFA8", SKIN_SHADE = "#BFA48B";

const Defs: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    {/* ملمس الورق: حبيبات دقيقة وألياف طويلة خفيفة */}
    <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.28  0 0 0 -1.1 0.62" />
    </filter>
    <filter id={`${id}-fiber`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.09" numOctaves={3} seed={3} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.40  0 0 0 0 0.33  0 0 0 -1.3 0.72" />
    </filter>
    {/* الحبر: ارتعاش يد خفيف (لا يمس وضوح الكتابة)، وتشرّب لين تحت الخط */}
    <filter id={`${id}-hand`} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={11} result="t" />
      <feDisplacementMap in="SourceGraphic" in2="t" scale={2.2} xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id={`${id}-soak`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={2.6} /></filter>
    <filter id={`${id}-dof`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={3.4} /></filter>
    <filter id={`${id}-soft`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={28} /></filter>
    <filter id={`${id}-near`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={9} /></filter>
    <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx={0} dy={16} stdDeviation={18} floodColor="#3A2410" floodOpacity={0.4} />
    </filter>
    <filter id={`${id}-hshadow`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={10} /></filter>
    <radialGradient id={`${id}-morning`} cx="0.82" cy="0.05" r="0.9">
      <stop offset="0" stopColor="#FFF4DC" stopOpacity={0.55} />
      <stop offset="0.55" stopColor="#FFF4DC" stopOpacity={0.08} />
      <stop offset="1" stopColor="#FFF4DC" stopOpacity={0} />
    </radialGradient>
    <radialGradient id={`${id}-vig`} cx="0.5" cy="0.45" r="0.78">
      <stop offset="0.6" stopColor="#000" stopOpacity={0} />
      <stop offset="1" stopColor="#1B140C" stopOpacity={0.22} />
    </radialGradient>
    <radialGradient id={`${id}-vigdesk`} cx="0.5" cy="0.45" r="0.75">
      <stop offset="0.55" stopColor="#000" stopOpacity={0} />
      <stop offset="1" stopColor="#1B0F05" stopOpacity={0.42} />
    </radialGradient>
  </defs>
);

/** ورق القناة القديم (بياض وسطور خافتة وهامش برتقالي) وفوقه ملمس وألياف */
const PaperModern: React.FC<{ id: string }> = ({ id }) => (
  <g>
    <Paper z={Z} />
    <rect x={-1600} y={-1000} width={W + 3200} height={H + 2000} filter={`url(#${id}-fiber)`} opacity={0.5} style={{ mixBlendMode: "multiply" }} />
    <rect x={-1600} y={-1000} width={W + 3200} height={H + 2000} filter={`url(#${id}-grain)`} opacity={0.42} style={{ mixBlendMode: "multiply" }} />
  </g>
);

/** الرسمة القديمة نفسها بحبر حي: طبقة تشرّب لينة تحتها، والخط فوقها بارتعاش يد خفيف */
const LivingInk: React.FC<{ id: string; world: React.ReactNode }> = ({ id, world }) => (
  <g>
    <g filter={`url(#${id}-soak)`} opacity={0.3}>{world}</g>
    <g filter={`url(#${id}-hand)`}>{world}</g>
  </g>
);

const Caption: React.FC<{ text: string }> = ({ text }) => {
  const size = 46;
  const w = measure(text, size, fontFamilies.clean, 700) * 1.08 + 70;
  const y = Math.round((INK_CAPTION_TOP + H) / 2) + 18;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
      <rect x={W / 2 - w / 2} y={y - size * 1.05} width={w} height={size * 1.55} rx={14} fill={Z.ink} opacity={0.92} />
      <text x={W / 2} y={y} textAnchor="middle" direction="rtl" style={{ fontFamily: fontFamilies.clean, fontWeight: 700, fontSize: size, fill: Z.paper }}>{text}</text>
    </svg>
  );
};

/** يد عامة بلا شخصية تمسك القلم المميِّز (جسم أسود وغطاء فسفوري)، بشكل HAND_* نفسه الذي يفحصه الاختبار */
const InkHand: React.FC<{ tip: [number, number]; side: "left" | "right"; rot: number; id: string }> = ({ tip, side, rot, id }) => {
  const g = handGeometry(tip, { x: 0, y: 0, side, rot });
  const back = `M${HAND_BACK.map(([x, y]) => `${x} ${y}`).join(" L")} Z`;
  const pa = HAND_PEN.angle;
  const finger = (f: (typeof HAND_FINGERS)[number], k: number) => (
    <g key={k}>
      <line x1={f.a[0]} y1={f.a[1]} x2={f.b[0]} y2={f.b[1]} stroke={SKIN_SHADE} strokeWidth={f.w + 5} strokeLinecap="round" />
      <line x1={f.a[0]} y1={f.a[1]} x2={f.b[0]} y2={f.b[1]} stroke={SKIN} strokeWidth={f.w} strokeLinecap="round" />
    </g>
  );
  return (
    <g transform={`translate(${tip[0]} ${tip[1]}) rotate(${rot}) scale(${g.s * g.dir} ${g.s})`}>
      <g transform="translate(20 30)" opacity={0.24} filter={`url(#${id}-hshadow)`}>
        <path d={back} fill="#2A1708" />
        <g transform={`rotate(${pa})`}><rect x={0} y={-16} width={HAND_PEN.len} height={32} rx={12} fill="#2A1708" /></g>
      </g>
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_SHADE} />
        </linearGradient>
      </defs>
      <path d={back} fill={`url(#${id}-skin)`} stroke={SKIN_SHADE} strokeWidth={4} strokeLinejoin="round" />
      {finger(HAND_FINGERS[2]!, 2)}
      <g transform={`rotate(${pa})`}>
        <path d="M0 -12 L28 -18 L28 18 L0 12 Z" fill={Z.hl} />
        <rect x={28} y={-20} width={HAND_PEN.len - 28} height={40} rx={10} fill={Z.ink} />
        <rect x={HAND_PEN.len - 80} y={-22} width={80} height={44} rx={10} fill={Z.hl} />
      </g>
      {finger(HAND_FINGERS[0]!, 0)}
      {finger(HAND_FINGERS[1]!, 1)}
      <path d="M118 -150 C150 -140 176 -128 196 -110 M150 -40 C190 -50 230 -54 270 -52" stroke={SKIN_SHADE} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} />
    </g>
  );
};

/** القلم المميِّز قريبًا من العدسة (ج): مغبَّش في الركن الأعلى الأيسر، خارج كل رسمة وفوق نطاق الترجمة */
const NearPen: React.FC<{ id: string }> = ({ id }) => (
  <g filter={`url(#${id}-near)`} opacity={0.9} transform="translate(-60 120) rotate(-28)">
    <path d="M0 -26 L44 -34 L44 34 L0 26 Z" fill={Z.hl} />
    <rect x={44} y={-38} width={470} height={76} rx={20} fill={Z.ink} />
    <rect x={400} y={-41} width={130} height={82} rx={20} fill={Z.hl} />
  </g>
);

export type InkModernBoardProps = { scene: number; variant: InkModernVariant };

export const InkModernBoard: React.FC<InkModernBoardProps> = ({ scene, variant }) => {
  const ready = useBrandFonts();
  const s = INK_MODERN_SCENES[scene - 1];
  const id = `im${scene}${variant}`;
  const fontVars = { "--bal-heading": "'Lalezar'", "--bal-body": "'Tajawal'", "--bal-wordmark": "'Lalezar'" } as React.CSSProperties;
  if (!ready || !s) return <AbsoluteFill style={{ background: Z.paper }} />;
  const l = inkLayout(s);
  const world = l.out.world;
  const sacred = inSacredWindow(l);

  const page = (cam: Cam, extra?: { dof?: boolean }) => (
    <g>
      <g transform={camTransform(cam)}>
        <PaperModern id={id} />
        {extra?.dof ? (
          <g>
            <defs>
              <radialGradient id={`${id}-focusg`} gradientUnits="userSpaceOnUse" cx={s.focus.x} cy={s.focus.y} r={s.focus.r * 1.45}>
                <stop offset="0" stopColor="#fff" stopOpacity={1} />
                <stop offset="0.62" stopColor="#fff" stopOpacity={1} />
                <stop offset="1" stopColor="#fff" stopOpacity={0} />
              </radialGradient>
              <mask id={`${id}-focus`} maskUnits="userSpaceOnUse" x={-1600} y={-1000} width={W + 3200} height={H + 2000}>
                <rect x={-1600} y={-1000} width={W + 3200} height={H + 2000} fill={`url(#${id}-focusg)`} />
              </mask>
            </defs>
            <g filter={`url(#${id}-dof)`} opacity={0.75}>{world}</g>
            <g mask={`url(#${id}-focus)`}><LivingInk id={id} world={world} /></g>
          </g>
        ) : (
          <LivingInk id={id} world={world} />
        )}
        {extra?.dof && s.sweep && !sacred ? (() => {
          const w = measure(s.sweep.text, s.sweep.size, fam(s.sweep.font)) * 1.1 + 24;
          return <Mark x={s.sweep.x - w / 2} y={s.sweep.y - s.sweep.size * 0.72} w={w} h={s.sweep.size * 0.92} p={1} z={Z} />;
        })() : null}
      </g>
      <rect width={W} height={H} fill={`url(#${id}-morning)`} style={{ mixBlendMode: "screen" }} />
    </g>
  );

  let body: React.ReactNode;
  if (variant === "a") {
    body = (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs id={id} />
        {page(l.cam)}
        <rect width={W} height={H} fill={`url(#${id}-vig)`} />
      </svg>
    );
  } else if (variant === "c") {
    const cc = focusCam(l, s);
    body = (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs id={id} />
        {page(cc, { dof: true })}
        <rect width={W} height={H} fill={`url(#${id}-vig)`} />
        {!sacred ? <NearPen id={id} /> : null}
      </svg>
    );
  } else {
    const tip = toSheet(toScreen(l.cam, s.hand.x, s.hand.y));
    const { k, x: sx, y: sy } = SHEET;
    body = (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs id={id} />
        <Desk seed={29 + scene} x0={0} y0={0} x1={W} y1={H} />
        <g transform={`translate(${sx} ${sy}) scale(${k})`}>
          <rect x={-6} y={-4} width={W + 12} height={H + 10} rx={6} fill="#2B2B2B" filter={`url(#${id}-shadow)`} />
          <clipPath id={`${id}-sheet`}><rect width={W} height={H} rx={4} /></clipPath>
          <g clipPath={`url(#${id}-sheet)`}>{page(l.cam)}</g>
        </g>
        <WindowLight id={id} x0={0} y0={0} x1={W} y1={H} />
        {!sacred ? <InkHand tip={tip} side={s.hand.side} rot={s.hand.rot} id={id} /> : null}
        <rect width={W} height={H} fill={`url(#${id}-vigdesk)`} />
      </svg>
    );
  }
  return (
    <AbsoluteFill style={{ background: variant === "b" ? "#B07D4F" : Z.paper, direction: "rtl", ...fontVars }}>
      {body}
      <Caption text={s.caption} />
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const INK_MODERN_STILLS = INK_MODERN_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as InkModernBoardProps }));
