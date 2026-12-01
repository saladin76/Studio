/**
 * D276 (مقترح): «نهايات دفاتر الزمن» بهوية «دفتر الأفق» — الغسق والشمس والرَّق والحبر البني وشريط التاريخ الأحمر ورمل
 * الساعة، والأميري للنص. صور ستوري بورد وحدها، لا قالب إنتاج.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { LogoMark, type LogoSpec } from "../../../brand/logo/Logo";
import { END_SENTENCES, SHORT_CARD_TEXT, SUBSCRIBE_WORD, type EndElement, type EndVariant } from "./boards";
import { Box, CLOSING_TEXT, EndSlots, PlusBadge, RTL, ReminderSpot, ShortSafe } from "./kit";

const C = { dusk: "#2A1E3F", sun: "#E07A3F", parch: "#F1E4CB", brown: "#4A2E1F", red: "#D7372B", sand: "#C8A15A", glow: "#F3C98B", deep: "#1A1424", dusk2: "#35284D", page: "#F4E9D4", ink: "#2B1E14", inkSoft: "#5A4632", lilac: "#BFB3C9", light: "#F3E9DA" };
const MARK: LogoSpec = { type: "emblem", emblem: "horizon-book" };
const logo = { tile: C.dusk, baa: C.brown, play: C.sun, ink: C.parch };
const A = "'Amiri', serif";

const Logo: React.FC<{ size: number }> = ({ size }) => <LogoMark size={size} colors={logo} mark={MARK} />;
const Name: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <span style={{ fontFamily: A, fontWeight: 700, fontSize: size, color, lineHeight: 1 }}>دفاتر الزمن</span>
);
const Lockup: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, ...RTL }}><Logo size={size} /><Name size={size * 0.6} color={color} /></div>
);
/** شريط التاريخ الأحمر بطرف مشقوق */
const Ribbon: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => (
  <path d={`M${x} ${y} H${x + w} V${y + h} L${x + w / 2} ${y + h - w * 0.45} L${x} ${y + h} Z`} fill={C.red} />
);
/** صفحتا الدفتر المفتوح (منحنى الشعار نفسه مكبّرًا) */
const pagesPath = (x: number, y: number, w: number, h: number) => {
  const m = x + w / 2, t = h * 0.07;
  return `M${m} ${y + t} C${m - w * 0.2} ${y} ${x + w * 0.12} ${y} ${x} ${y + t * 0.6} V${y + h} C${x + w * 0.15} ${y + h - t} ${m - w * 0.2} ${y + h - t} ${m} ${y + h} C${m + w * 0.2} ${y + h - t} ${x + w - w * 0.15} ${y + h - t} ${x + w} ${y + h} V${y + t * 0.6} C${x + w - w * 0.12} ${y} ${m + w * 0.2} ${y} ${m} ${y + t} Z`;
};
const Hourglass: React.FC<{ cx: number; y: number; h: number; w?: number }> = ({ cx, y, h, w = h * 0.36 }) => (
  <path d={`M${cx - w / 2} ${y} H${cx + w / 2} L${cx + w * 0.08} ${y + h / 2} L${cx + w / 2} ${y + h} H${cx - w / 2} L${cx - w * 0.08} ${y + h / 2} Z`} fill={C.sand} stroke={C.brown} strokeWidth={Math.max(2, h * 0.025)} strokeLinejoin="round" />
);

/* ── ١) بطاقة نهاية الشورت ── */
const ShortCard: React.FC<{ v: EndVariant }> = ({ v }) => {
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.dusk }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {/* الدفتر يكاد ينطبق: الصفحتان مائلتان نحو الكعب */}
        <path d="M510 300 L290 340 V820 L510 780 Z" fill={C.page} stroke={C.sand} strokeWidth={6} />
        <path d="M510 300 L730 340 V820 L510 780 Z" fill={C.parch} stroke={C.sand} strokeWidth={6} />
        <Hourglass cx={510} y={308} h={466} w={60} />
        <Ribbon x={590} y={320} w={70} h={600} />
      </svg>
      <div style={{ position: "absolute", left: 120, top: 930, width: 780, height: 310, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, textAlign: "center", ...RTL }}>
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 80, lineHeight: 1.3, color: C.parch, maxWidth: 720 }}>{SHORT_CARD_TEXT}</div>
        <Name size={44} color={C.glow} />
      </div>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.deep} 0%, ${C.dusk} 45%, ${C.dusk2} 70%, ${C.sun} 100%)` }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <circle cx={510} cy={1170} r={170} fill={C.sun} />
        <circle cx={510} cy={1170} r={240} fill={C.glow} opacity={0.18} />
        <rect x={0} y={1170} width={1080} height={750} fill={C.deep} />
        <path d="M0 1170 H1080" stroke={C.glow} strokeWidth={6} />
        <circle cx={300} cy={520} r={5} fill={C.light} /><circle cx={760} cy={430} r={4} fill={C.light} />
      </svg>
      <ShortSafe gap={60}>
        <Logo size={170} />
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 92, lineHeight: 1.3, color: C.light, maxWidth: 720 }}>{SHORT_CARD_TEXT}</div>
        <div style={{ height: 260 }} />
      </ShortSafe>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.dusk }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <rect x={170} y={430} width={680} height={760} rx={10} fill={C.parch} />
        <rect x={150} y={400} width={720} height={60} rx={30} fill={C.sand} />
        <rect x={150} y={1160} width={720} height={60} rx={30} fill={C.sand} />
        <path d="M230 560 H790 M230 1060 H790" stroke={C.inkSoft} strokeWidth={3} opacity={0.4} />
      </svg>
      <ShortSafe gap={64}>
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 86, lineHeight: 1.35, color: C.ink, maxWidth: 560 }}>{SHORT_CARD_TEXT}</div>
        <svg width={150} height={150} viewBox="0 0 150 150">
          <circle cx={75} cy={75} r={68} fill="none" stroke={C.red} strokeWidth={6} />
          <g transform="translate(25 25)"><Logo size={100} /></g>
        </svg>
      </ShortSafe>
    </AbsoluteFill>
  );
};

/* ── ٢) ختام الحلقة ── */
const Closing: React.FC<{ v: EndVariant }> = ({ v }) => {
  const t = CLOSING_TEXT[v];
  const line = END_SENTENCES["dafatir-alzaman"].closing[v === "a" ? 0 : v === "b" ? 1 : 2];
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.dusk }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <path d={pagesPath(70, 50, 1780, 990)} fill={C.parch} stroke={C.sand} strokeWidth={8} />
        <Hourglass cx={960} y={450} h={570} w={44} />
        <Ribbon x={1640} y={40} w={64} h={260} />
      </svg>
      <EndSlots variant="a" video={{ stroke: C.inkSoft, fill: C.page, fillOpacity: 1, radius: 4, width: 3, shadow: "drop-shadow(0 8px 14px rgba(43,30,20,0.25))" }} sub={{ stroke: C.inkSoft, fill: C.page, fillOpacity: 1, radius: 0, width: 3, shadow: "drop-shadow(0 8px 14px rgba(43,30,20,0.25))" }} />
      <Box {...t} gap={24}>
        <Lockup size={88} color={C.ink} />
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 66, lineHeight: 1.35, color: C.ink, maxWidth: 1250 }}>{line}</div>
      </Box>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.deep} 0%, ${C.dusk} 55%, ${C.dusk2} 80%, ${C.sun} 100%)` }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <rect x={0} y={960} width={1920} height={120} fill={C.deep} />
        <path d="M0 960 H1920" stroke={C.glow} strokeWidth={4} />
        <circle cx={1500} cy={150} r={4} fill={C.light} /><circle cx={1130} cy={90} r={3} fill={C.light} /><circle cx={1760} cy={330} r={3} fill={C.light} />
      </svg>
      <EndSlots variant="b" video={{ stroke: C.glow, fill: C.dusk2, fillOpacity: 0.8, radius: 10, width: 3 }} sub={{ stroke: C.sun, fill: C.sun, fillOpacity: 0.22, radius: 0, width: 4 }} />
      <Box {...t} gap={40}>
        <Lockup size={96} color={C.light} />
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 72, lineHeight: 1.4, color: C.light }}>{line}</div>
      </Box>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.parch }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 11 }, (_, i) => <path key={`v${i}`} d={`M${i * 190} 0 Q ${i * 190 + 40} 540 ${i * 190} 1080`} stroke={C.inkSoft} strokeOpacity={0.12} strokeWidth={2} fill="none" />)}
        {Array.from({ length: 6 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 200 + 40} Q 960 ${i * 200 + 80} 1920 ${i * 200 + 40}`} stroke={C.inkSoft} strokeOpacity={0.12} strokeWidth={2} fill="none" />)}
        {/* الزاوية المطوية لمكان الفيديو التالي */}
        <path d="M1164 268 H1224 V328 Z" fill={C.sand} />
      </svg>
      <EndSlots variant="c" video={{ stroke: C.brown, fill: C.page, fillOpacity: 1, radius: 2, width: 4, shadow: "drop-shadow(0 10px 18px rgba(43,30,20,0.22))" }} sub={{ stroke: C.red, fill: C.page, fillOpacity: 1, radius: 0, width: 6 }} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}><path d="M1164 268 H1224 V328 Z" fill={C.sand} stroke={C.brown} strokeWidth={3} /></svg>
      <Box {...t} gap={22}>
        <div style={{ fontFamily: A, fontWeight: 700, fontSize: 64, lineHeight: 1.35, color: C.ink }}>{line}</div>
        <Lockup size={70} color={C.inkSoft} />
      </Box>
    </AbsoluteFill>
  );
};

/* ── ٣) تذكير الاشتراك ── */
const SceneBehind: React.FC = () => (
  <AbsoluteFill style={{ background: C.dusk }}>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <path d={pagesPath(120, 80, 1680, 920)} fill={C.parch} />
      <path d="M260 700 Q 520 560 760 660 T 1700 620" stroke={C.inkSoft} strokeWidth={5} fill="none" opacity={0.5} />
      <circle cx={1300} cy={480} r={70} fill={C.sun} opacity={0.5} />
      <rect x={0} y={960} width={1920} height={120} fill={C.deep} opacity={0.3} />
    </svg>
  </AbsoluteFill>
);
const Reminder: React.FC<{ v: EndVariant }> = ({ v }) => (
  <AbsoluteFill>
    <SceneBehind />
    {v === "a" ? (
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <Ribbon x={150} y={0} w={110} h={250} />
        <g transform="translate(165 22)"><Logo size={80} /></g>
        <text x={205} y={160} textAnchor="middle" fontFamily={A} fontWeight={700} fontSize={40} fill={C.light}>{SUBSCRIBE_WORD}</text>
      </svg>
    ) : (
      <ReminderSpot>
        {v === "b" ? (
          <div style={{ display: "flex", alignItems: "center", ...RTL }}>
            <svg width={112} height={112} viewBox="0 0 112 112">
              <circle cx={56} cy={56} r={52} fill={C.page} stroke={C.brown} strokeWidth={5} />
              <g transform="translate(16 16)"><Logo size={80} /></g>
            </svg>
            <div style={{ marginRight: -10, padding: "0 30px", height: 70, borderRadius: "35px 0 0 35px", background: C.brown, color: C.parch, fontFamily: A, fontWeight: 700, fontSize: 44, display: "flex", alignItems: "center" }}>{SUBSCRIBE_WORD}</div>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 16, background: C.dusk, borderRadius: 56, padding: "8px 30px 8px 22px", ...RTL }}>
            <svg width={60} height={96} viewBox="0 0 60 96"><Hourglass cx={30} y={6} h={84} w={44} /></svg>
            <span style={{ fontFamily: A, fontWeight: 700, fontSize: 44, color: C.light }}>{SUBSCRIBE_WORD}</span>
            <svg width={56} height={56} viewBox="0 0 56 56"><PlusBadge cx={28} cy={28} r={24} fill={C.sun} ink={C.dusk} /></svg>
          </div>
        )}
      </ReminderSpot>
    )}
  </AbsoluteFill>
);

/* ── ٤) زر العلامة المائية (150×150، شفاف) ── */
export const Mark: React.FC<{ v: EndVariant }> = ({ v }) => (
  <svg width={150} height={150} viewBox="0 0 150 150">
    {v === "a" ? (
      <>
        <g transform="translate(4 4)"><Logo size={124} /></g>
        <PlusBadge cx={118} cy={118} r={26} fill={C.sun} ink={C.dusk} ring={C.parch} />
      </>
    ) : v === "b" ? (
      <>
        <circle cx={75} cy={66} r={62} fill={C.dusk} />
        <g transform="translate(35 26)"><LogoMark size={80} colors={logo} mark={MARK} tile={false} /></g>
        <rect x={14} y={108} width={122} height={38} rx={6} fill={C.red} />
        <text x={75} y={136} textAnchor="middle" fontFamily={A} fontWeight={700} fontSize={28} fill={C.light}>{SUBSCRIBE_WORD}</text>
      </>
    ) : (
      <>
        <path d="M38 40 H112 V146 L75 122 L38 146 Z" fill={C.red} />
        <circle cx={75} cy={40} r={36} fill={C.dusk} />
        <g transform="translate(53 18)"><LogoMark size={44} colors={logo} mark={MARK} tile={false} /></g>
        <text x={75} y={108} textAnchor="middle" fontFamily={A} fontWeight={700} fontSize={26} fill={C.light}>{SUBSCRIBE_WORD}</text>
      </>
    )}
  </svg>
);

export const DafatirEnding: React.FC<{ element: EndElement; variant: EndVariant }> = ({ element, variant }) =>
  element === 1 ? <ShortCard v={variant} /> : element === 2 ? <Closing v={variant} /> : element === 3 ? <Reminder v={variant} /> : <Mark v={variant} />;
