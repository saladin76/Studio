/**
 * D276 (مقترح): «نهايات زبدة الكتب» بهوية «القلم المميِّز» — الأبيض والأسود، والفسفوري للفكرة وحدها (ضربة واحدة تحت
 * «كاملة» في النموذج ١أ، وفي الشعار نفسه)، ولاله زار للعناوين وتجوال للنص، والورقة اللاصقة وبطاقة الكتاب وعدّاد الأفكار.
 * صور ستوري بورد وحدها، لا قالب إنتاج.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { LogoMark, type LogoSpec } from "../../../brand/logo/Logo";
import { fontFamilies } from "../../../brand/fonts";
import { END_SENTENCES, SHORT_CARD_TEXT, SUBSCRIBE_WORD, type EndElement, type EndVariant } from "./boards";
import { Box, CLOSING_TEXT, EndSlots, PlusBadge, RTL, ReminderSpot, ShortSafe } from "./kit";

const C = { white: "#FFFFFF", ink: "#111111", hi: "#E8F542", grey: "#4A4A4A", rule: "#BDBDBD", soft: "#F4F4F1", note: "#F1EDE4", black: "#000000", dark: "#1E1E1E" };
const MARK: LogoSpec = { type: "emblem", emblem: "highlighter-z" };
const logo = { tile: C.white, baa: C.ink, play: C.hi };
const L = fontFamilies.bold;

const Logo: React.FC<{ size: number; tile?: boolean }> = ({ size, tile = true }) => <LogoMark size={size} colors={logo} mark={MARK} tile={tile} />;
const Name: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <span style={{ fontFamily: L, fontSize: size, color, lineHeight: 1 }}>زبدة الكتب</span>
);
const Lockup: React.FC<{ size: number; color: string; border?: string }> = ({ size, color, border = C.ink }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, ...RTL }}>
    <div style={{ border: `3px solid ${border}`, borderRadius: size * 0.24, lineHeight: 0, overflow: "hidden" }}><Logo size={size} /></div>
    <Name size={size * 0.62} color={color} />
  </div>
);
const Counter: React.FC<{ n: number; filled: number; size: number; color: string }> = ({ n, filled, size, color }) => (
  <div style={{ display: "flex", gap: size * 0.5, direction: "rtl" }}>
    {Array.from({ length: n }, (_, i) => <div key={i} style={{ width: size, height: size, borderRadius: "50%", border: `${Math.max(3, size * 0.14)}px solid ${color}`, background: i < filled ? color : "transparent" }} />)}
  </div>
);
const Ruled: React.FC<{ w: number; h: number; step: number; from: number }> = ({ w, h, step, from }) => (
  <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: Math.ceil((h - from) / step) }, (_, i) => <path key={i} d={`M0 ${from + i * step} H${w}`} stroke={C.rule} strokeOpacity={0.5} strokeWidth={2} />)}
  </svg>
);

/* ── ١) بطاقة نهاية الشورت ── */
const ShortCard: React.FC<{ v: EndVariant }> = ({ v }) => {
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.white }}>
      <Ruled w={1080} h={1920} step={96} from={150} />
      <ShortSafe gap={70}>
        <div style={{ fontFamily: L, fontSize: 112, lineHeight: 1.3, color: C.ink, maxWidth: 700 }}>
          الحلقة{" "}
          <span style={{ background: `linear-gradient(176deg, transparent 52%, ${C.hi} 53%, ${C.hi} 88%, transparent 89%)`, padding: "0 10px" }}>كاملة</span>
          {" "}على القناة
        </div>
        <Lockup size={110} color={C.ink} />
      </ShortSafe>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: C.ink }}>
      <ShortSafe gap={80}>
        <div style={{ width: 640, height: 600, background: C.white, transform: "rotate(-3deg)", boxShadow: "0 30px 50px rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 50, boxSizing: "border-box" }}>
          <div style={{ fontFamily: L, fontSize: 104, lineHeight: 1.3, color: C.ink }}>{SHORT_CARD_TEXT}</div>
        </div>
        <Lockup size={100} color={C.white} border={C.white} />
      </ShortSafe>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.soft }}>
      <ShortSafe gap={60}>
        <div style={{ width: 680, background: C.white, border: `8px solid ${C.ink}`, borderRadius: 26, padding: "56px 40px 60px", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: 48 }}>
          <Counter n={5} filled={5} size={50} color={C.ink} />
          <div style={{ fontFamily: L, fontSize: 98, lineHeight: 1.3, color: C.ink }}>{SHORT_CARD_TEXT}</div>
        </div>
        <Lockup size={96} color={C.ink} />
      </ShortSafe>
    </AbsoluteFill>
  );
};

/* ── ٢) ختام الحلقة ── */
const Closing: React.FC<{ v: EndVariant }> = ({ v }) => {
  const t = CLOSING_TEXT[v];
  const line = END_SENTENCES["zubdat-alkutub"].closing[v === "a" ? 0 : v === "b" ? 1 : 2];
  const text = (color: string, size: number) => <div style={{ fontFamily: L, fontSize: size, lineHeight: 1.35, color, maxWidth: 1300 }}>{line}</div>;
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.white }}>
      <Ruled w={1920} h={1080} step={72} from={60} />
      <EndSlots variant="a" video={{ stroke: C.ink, fill: C.white, fillOpacity: 1, radius: 14, width: 5 }} sub={{ stroke: C.ink, fill: C.white, fillOpacity: 1, radius: 0, width: 5 }} />
      <Box {...t} gap={30}>
        <Lockup size={86} color={C.ink} />
        {text(C.ink, 72)}
      </Box>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: C.ink }}>
      <EndSlots variant="b" video={{ stroke: C.white, fill: C.dark, fillOpacity: 1, radius: 14, width: 4 }} sub={{ stroke: C.white, fill: C.dark, fillOpacity: 1, radius: 0, width: 4 }} />
      <Box {...t} gap={44}>
        <Lockup size={96} color={C.white} border={C.white} />
        {text(C.white, 80)}
      </Box>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.soft }}>
      <EndSlots variant="c" video={{ stroke: C.ink, fill: C.white, fillOpacity: 1, radius: 18, width: 10 }} sub={{ stroke: C.ink, fill: C.white, fillOpacity: 1, radius: 0, width: 6 }}
        videoExtra={<div style={{ position: "absolute", left: 520, top: 140, width: 704, display: "flex", justifyContent: "center" }}><Counter n={5} filled={0} size={30} color={C.ink} /></div>} />
      <Box {...t} gap={24}>
        {text(C.ink, 68)}
        <Lockup size={70} color={C.grey} />
      </Box>
    </AbsoluteFill>
  );
};

/* ── ٣) تذكير الاشتراك ── */
const SceneBehind: React.FC = () => (
  <AbsoluteFill style={{ background: C.white }}>
    <Ruled w={1920} h={1080} step={72} from={60} />
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <rect x={640} y={260} width={640} height={420} rx={20} fill="none" stroke={C.ink} strokeWidth={6} opacity={0.5} />
      <path d="M720 600 L860 440 L980 560 L1080 470 L1200 600" stroke={C.ink} strokeWidth={6} fill="none" opacity={0.5} />
      <rect x={0} y={960} width={1920} height={120} fill={C.ink} opacity={0.05} />
    </svg>
  </AbsoluteFill>
);
const Reminder: React.FC<{ v: EndVariant }> = ({ v }) => (
  <AbsoluteFill>
    <SceneBehind />
    <ReminderSpot>
      {v === "a" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 16, background: C.white, padding: "10px 28px", transform: "rotate(-3deg)", boxShadow: "0 10px 22px rgba(0,0,0,0.18)", border: `2px solid ${C.rule}`, ...RTL }}>
          <Logo size={72} />
          <span style={{ fontFamily: L, fontSize: 52, color: C.ink }}>{SUBSCRIBE_WORD}</span>
        </div>
      ) : v === "b" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 16, ...RTL }}>
          <div style={{ border: `4px solid ${C.ink}`, borderRadius: 24, lineHeight: 0, overflow: "hidden" }}><Logo size={96} /></div>
          <svg width={60} height={60} viewBox="0 0 60 60"><PlusBadge cx={30} cy={30} r={26} fill={C.ink} ink={C.white} /></svg>
          <span style={{ fontFamily: L, fontSize: 52, color: C.ink }}>{SUBSCRIBE_WORD}</span>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 14, background: C.ink, borderRadius: 48, padding: "10px 34px 10px 14px", ...RTL }}>
          <div style={{ borderRadius: 40, overflow: "hidden", lineHeight: 0 }}><Logo size={76} /></div>
          <span style={{ fontFamily: L, fontSize: 50, color: C.white }}>{SUBSCRIBE_WORD}</span>
        </div>
      )}
    </ReminderSpot>
  </AbsoluteFill>
);

/* ── ٤) زر العلامة المائية (150×150، شفاف) ── */
const Mark: React.FC<{ v: EndVariant }> = ({ v }) => (
  <svg width={150} height={150} viewBox="0 0 150 150">
    {v === "a" ? (
      <>
        <rect x={5} y={5} width={122} height={122} rx={28} fill={C.white} stroke={C.ink} strokeWidth={5} />
        <g transform="translate(6 6)"><Logo size={120} tile={false} /></g>
        <PlusBadge cx={118} cy={118} r={26} fill={C.ink} ink={C.white} ring={C.white} />
      </>
    ) : v === "b" ? (
      <>
        <circle cx={75} cy={66} r={60} fill={C.white} stroke={C.ink} strokeWidth={5} />
        <g transform="translate(27 16)"><Logo size={96} tile={false} /></g>
        <rect x={14} y={108} width={122} height={38} rx={19} fill={C.ink} />
        <text x={75} y={136} textAnchor="middle" fontFamily={L} fontSize={28} fill={C.white}>{SUBSCRIBE_WORD}</text>
      </>
    ) : (
      <g transform="rotate(-5 75 75)">
        <rect x={14} y={14} width={122} height={122} fill={C.white} stroke={C.rule} strokeWidth={2} style={{ filter: "drop-shadow(0 4px 5px rgba(0,0,0,0.25))" }} />
        <g transform="translate(47 22)"><Logo size={56} tile={false} /></g>
        <text x={75} y={118} textAnchor="middle" fontFamily={L} fontSize={34} fill={C.ink}>{SUBSCRIBE_WORD}</text>
      </g>
    )}
  </svg>
);

export const ZubdatEnding: React.FC<{ element: EndElement; variant: EndVariant }> = ({ element, variant }) =>
  element === 1 ? <ShortCard v={variant} /> : element === 2 ? <Closing v={variant} /> : element === 3 ? <Reminder v={variant} /> : <Mark v={variant} />;
