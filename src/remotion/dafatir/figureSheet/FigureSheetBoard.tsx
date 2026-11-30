/**
 * لوحة النِّسَب والأزياء (boards.ts): صورة ثابتة للمراجعة وحدها، لا قالب إنتاج. مسطرة بوحدة الرأس (سبعة رؤوس)، والشخصية
 * الرئيسية بمنظرين، وبقية مكتبة الأزياء صغيرة على الجانب. لا اسم على شخصية؛ أسماء القطع والحضارة للمراجعة وحدها.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { C, Tag } from "../horizon/kit";
import { EraFigure } from "../characters/EraFigure";
import { COSTUMES, HEADS_TALL, type Costume } from "../characters/costumes";
import { FP_BOARDS } from "./boards";

const AMIRI = "'Amiri', serif", TAJ = "'Tajawal', sans-serif";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[+d]!);

export type FigureSheetProps = { scene: number };

export const FigureSheetBoard: React.FC<FigureSheetProps> = ({ scene }) => {
  useBrandFonts();
  const def = FP_BOARDS.find((x) => x.scene === scene)!;
  const uid = `fp${scene}`;
  const main: Costume = COSTUMES[def.main];
  const ground = 900, u = 104;
  const top = ground - HEADS_TALL * u;
  return (
    <AbsoluteFill style={{ background: C.parchment }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.page} />
            <stop offset="1" stopColor="#E6D3B0" />
          </linearGradient>
        </defs>
        <rect width={1920} height={1080} fill={`url(#${uid}-bg)`} />
        {/* مسطرة سبعة رؤوس */}
        {Array.from({ length: HEADS_TALL + 1 }, (_, i) => (
          <g key={i}>
            <path d={`M150 ${ground - i * u} H1180`} stroke={C.inkSoft} strokeWidth={1.4} strokeDasharray="6 8" opacity={0.35} />
            {i ? <text x={120} y={ground - i * u + u / 2 + 10} textAnchor="middle" style={{ fontFamily: TAJ, fontSize: 28, fill: C.inkSoft }}>{ar(i)}</text> : null}
          </g>
        ))}
        <path d={`M150 ${ground} H1800`} stroke={C.ink} strokeWidth={3} />
        <text x={660} y={top - 40} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 46, fill: C.inkText }}>{main.nameAr}: {main.partsAr.join("، ")}</text>
        <EraFigure uid={uid} id={def.main} view="front" x={470} ground={ground} u={u} />
        <EraFigure uid={uid} id={def.main} view="three-quarter" x={880} ground={ground} u={u} />
        <text x={470} y={ground + 52} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 28, fill: C.inkSoft }}>أمامي</text>
        <text x={880} y={ground + 52} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 28, fill: C.inkSoft }}>ثلاثة أرباع</text>
        {/* بقية مكتبة الأزياء */}
        <path d="M1240 180 V940" stroke={C.inkSoft} strokeWidth={1.5} opacity={0.4} />
        <text x={1530} y={170} direction="rtl" textAnchor="middle" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 34, fill: C.inkText }}>من مكتبة الأزياء</text>
        {def.extras.map((id, i) => {
          const x = def.extras.length === 1 ? 1530 : 1380 + i * (300 / Math.max(1, def.extras.length - 1));
          return (
            <g key={id}>
              <EraFigure uid={uid} id={id} view="three-quarter" x={x} ground={ground} u={86} />
              <text x={x} y={ground + 52} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 700, fontSize: 26, fill: C.inkText }}>{COSTUMES[id].nameAr}</text>
            </g>
          );
        })}
        <text x={660} y={ground + 110} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 26, fill: C.ribbon }}>سبعة رؤوس (نِسَب «ب») بخط «أ» — بلا عينين ولا أنف ولا فم من الأصل</text>
      </svg>
      <Tag text={`لوحة ${ar(scene)} — النِّسَب والأزياء`} corner="tl" />
    </AbsoluteFill>
  );
};

export const FP_STILLS = FP_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene } as FigureSheetProps }));
