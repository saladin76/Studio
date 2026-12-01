/**
 * D276 (مقترح): «نهايات بالإسلام» بهوية «باء التشغيل» — نحاس «أقواس دافئة» (الافتراضي)، وزمرد «حبر وورق»، وليل «ليلٌ هادئ»
 * وذهب، والمسيري للنص وReadex Pro لاسم القناة. صور ستوري بورد وحدها، لا قالب إنتاج.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { LogoMark } from "../../../brand/logo/Logo";
import { fontFamilies } from "../../../brand/fonts";
import { END_SENTENCES, SHORT_CARD_TEXT, SUBSCRIBE_WORD, type EndElement, type EndVariant } from "./boards";
import { BAL_ARCH, Box, CLOSING_TEXT, EndSlots, PlusBadge, RTL, ReminderSpot, ShortSafe, archPath } from "./kit";

const C = { copper: "#B4532F", emerald: "#1E6B5C", night: "#0E1A2B", gold: "#D9A441", paper: "#EFE4D3", cream: "#FBF6EE", ink: "#2E3A2A", mint: "#9FDCCB", inkLine: "#1B1B1B", paperBg: "#F4F1EA", nightInk: "#F3EEE3", nightGold: "#E2B24C" };
const warmLogo = { tile: C.copper, baa: C.cream, play: C.gold };
const paperLogo = { tile: C.emerald, baa: C.paperBg, play: C.mint };
const nightLogo = { tile: C.night, baa: C.nightInk, play: C.nightGold };
const H = fontFamilies.heading;

const Name: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <span style={{ fontFamily: fontFamilies.wordmark, fontWeight: 700, fontSize: size, color, lineHeight: 1 }}>بالإسلام</span>
);
const Lockup: React.FC<{ size: number; colors: typeof warmLogo; color: string }> = ({ size, colors, color }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, ...RTL }}><LogoMark size={size} colors={colors} /><Name size={size * 0.56} color={color} /></div>
);

const Stars: React.FC<{ w: number; h: number; n: number; color: string; seed?: number }> = ({ w, h, n, color, seed = 3 }) => {
  const pts = Array.from({ length: n }, (_, i) => { const a = Math.sin((i + 1) * 12.9898 * seed) * 43758.5453; const b = Math.sin((i + 1) * 78.233 * seed) * 12543.13; return [(a - Math.floor(a)) * w, (b - Math.floor(b)) * h * 0.62, 2 + ((i * 7) % 4)]; });
  return <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>{pts.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={0.35 + ((i * 13) % 6) / 10} />)}</svg>;
};

/* ── ١) بطاقة نهاية الشورت (1080×1920) ── */
const ShortCard: React.FC<{ v: EndVariant }> = ({ v }) => {
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.paper }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={archPath(150, 330, 720, 1620)} fill={C.cream} stroke={C.copper} strokeWidth={10} />
        <path d={archPath(200, 390, 620, 1560)} fill="none" stroke={C.gold} strokeWidth={4} opacity={0.8} />
      </svg>
      <ShortSafe gap={70}>
        <div style={{ marginTop: 120 }}><LogoMark size={220} colors={warmLogo} /></div>
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 92, lineHeight: 1.35, color: C.ink, maxWidth: 600 }}>{SHORT_CARD_TEXT}</div>
        <Name size={46} color={C.copper} />
      </ShortSafe>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: C.paperBg }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M0 ${200 + i * 120} C 300 ${180 + i * 120}, 700 ${230 + i * 120}, 1080 ${205 + i * 120}`} stroke={C.inkLine} strokeOpacity={0.06} strokeWidth={3} fill="none" />)}
      </svg>
      <ShortSafe gap={64}>
        <svg width={300} height={300} viewBox="0 0 300 300">
          <circle cx={150} cy={150} r={140} fill={C.emerald} />
          <polygon points="120,95 120,205 212,150" fill={C.paperBg} />
        </svg>
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 96, lineHeight: 1.35, color: C.inkLine, maxWidth: 640 }}>{SHORT_CARD_TEXT}</div>
        <Lockup size={84} colors={paperLogo} color={C.emerald} />
      </ShortSafe>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Stars w={1080} h={1920} n={46} color={C.nightInk} />
      <ShortSafe gap={70}>
        <svg width={360} height={360} viewBox="0 0 360 360">
          <circle cx={180} cy={180} r={168} fill="none" stroke={C.nightGold} strokeWidth={5} />
          <circle cx={180} cy={180} r={146} fill="none" stroke={C.nightGold} strokeWidth={2} opacity={0.5} />
          <g transform="translate(80 80)"><LogoMark size={200} colors={nightLogo} /></g>
        </svg>
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 92, lineHeight: 1.35, color: C.nightGold, maxWidth: 620 }}>{SHORT_CARD_TEXT}</div>
        <Name size={46} color={C.nightInk} />
      </ShortSafe>
    </AbsoluteFill>
  );
};

/* ── ٢) ختام الحلقة (1920×1080) ── */
const Closing: React.FC<{ v: EndVariant }> = ({ v }) => {
  const t = CLOSING_TEXT[v];
  const line = END_SENTENCES.balislam.closing[v === "a" ? 0 : v === "b" ? 1 : 2];
  if (v === "a") return (
    <AbsoluteFill style={{ background: C.paper }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <path d={archPath(-260, 40, 760, 1200)} fill="none" stroke={C.copper} strokeWidth={8} opacity={0.35} />
        <path d={archPath(1420, 40, 760, 1200)} fill="none" stroke={C.copper} strokeWidth={8} opacity={0.35} />
        <path d="M960 92 l10 14 l-10 14 l-10 -14 Z" fill={C.gold} />
      </svg>
      <EndSlots variant="a" video={{ stroke: C.copper, fill: C.cream, fillOpacity: 1, radius: 20, width: 4 }} sub={{ stroke: C.copper, fill: C.cream, fillOpacity: 1, radius: 0, width: 4 }} />
      <Box {...t}>
        <Lockup size={92} colors={warmLogo} color={C.ink} />
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 64, lineHeight: 1.4, color: C.ink, maxWidth: 1300 }}>{line}</div>
      </Box>
    </AbsoluteFill>
  );
  if (v === "b") return (
    <AbsoluteFill style={{ background: C.paperBg }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${80 + i * 120} C 600 ${60 + i * 120}, 1300 ${110 + i * 120}, 1920 ${85 + i * 120}`} stroke={C.inkLine} strokeOpacity={0.05} strokeWidth={3} fill="none" />)}
        <path d="M930 160 V920" stroke={C.emerald} strokeOpacity={0.25} strokeWidth={3} strokeDasharray="2 14" strokeLinecap="round" />
      </svg>
      <EndSlots variant="b" video={{ stroke: C.emerald, fill: "#FFFDF8", fillOpacity: 1, radius: 18, width: 4 }} sub={{ stroke: C.emerald, fill: "#FFFDF8", fillOpacity: 1, radius: 0, width: 4 }} />
      <Box {...t} gap={40}>
        <Lockup size={96} colors={paperLogo} color={C.inkLine} />
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 70, lineHeight: 1.45, color: C.inkLine }}>{line}</div>
      </Box>
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><radialGradient id="bal-door" cx="0.5" cy="0.55" r="0.6"><stop offset="0" stopColor={C.gold} stopOpacity={0.35} /><stop offset="1" stopColor={C.gold} stopOpacity={0} /></radialGradient></defs>
        <path d={archPath(BAL_ARCH.x, BAL_ARCH.y, BAL_ARCH.w, BAL_ARCH.h)} fill="url(#bal-door)" stroke={C.copper} strokeWidth={8} />
        <path d={`M${BAL_ARCH.x - 60} ${BAL_ARCH.y + BAL_ARCH.h} H${BAL_ARCH.x + BAL_ARCH.w + 60}`} stroke={C.copper} strokeWidth={6} strokeLinecap="round" />
      </svg>
      <EndSlots variant="c" video={{ stroke: C.copper, fill: C.cream, fillOpacity: 1, radius: 16, width: 4 }} sub={{ stroke: C.copper, fill: C.cream, fillOpacity: 1, radius: 0, width: 4 }} />
      <Box {...t} gap={26}>
        <div style={{ fontFamily: H, fontWeight: 700, fontSize: 62, lineHeight: 1.4, color: C.ink }}>{line}</div>
        <Lockup size={72} colors={warmLogo} color={C.copper} />
      </Box>
    </AbsoluteFill>
  );
};

/* ── ٣) تذكير الاشتراك (1920×1080، لحظة ظهوره فوق مشهد عادي) ── */
const SceneBehind: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <path d={archPath(560, 170, 800, 900)} fill={C.cream} stroke={C.copper} strokeOpacity={0.5} strokeWidth={6} />
      <rect x={760} y={640} width={400} height={300} rx={20} fill={C.copper} opacity={0.18} />
      <circle cx={960} cy={500} r={90} fill={C.gold} opacity={0.35} />
      <rect x={0} y={960} width={1920} height={120} fill={C.ink} opacity={0.05} />
    </svg>
  </AbsoluteFill>
);
const Reminder: React.FC<{ v: EndVariant }> = ({ v }) => (
  <AbsoluteFill>
    <SceneBehind />
    <ReminderSpot>
      {v === "a" ? (
        <div style={{ display: "flex", alignItems: "center", ...RTL }}>
          <LogoMark size={104} colors={warmLogo} />
          <div style={{ marginRight: -18, paddingRight: 34, paddingLeft: 30, height: 76, borderRadius: "38px 0 0 38px", background: C.copper, color: C.cream, fontFamily: H, fontWeight: 700, fontSize: 46, display: "flex", alignItems: "center", boxShadow: "0 8px 22px rgba(46,58,42,0.18)" }}>{SUBSCRIBE_WORD}</div>
        </div>
      ) : v === "b" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 18, ...RTL }}>
          <svg width={112} height={112} viewBox="0 0 112 112">
            <circle cx={52} cy={56} r={50} fill={C.cream} stroke={C.copper} strokeWidth={4} />
            <g transform="translate(10 14)"><LogoMark size={84} colors={{ ...warmLogo, tile: "transparent", baa: C.copper }} tile={false} /></g>
            <PlusBadge cx={92} cy={88} r={18} fill={C.gold} ink={C.ink} />
          </svg>
          <span style={{ fontFamily: H, fontWeight: 700, fontSize: 46, color: C.ink }}>{SUBSCRIBE_WORD}</span>
        </div>
      ) : (
        <svg width={300} height={112} viewBox="0 0 300 112">
          <path d="M30 106 V60 A120 52 0 0 1 270 60 V106 Z" fill={C.cream} fillOpacity={0.9} stroke={C.copper} strokeWidth={5} strokeLinejoin="round" />
          <text x={150} y={94} textAnchor="middle" fontFamily={H} fontWeight={700} fontSize={46} fill={C.ink}>{SUBSCRIBE_WORD}</text>
          <polygon points="143,14 143,34 160,24" fill={C.gold} />
        </svg>
      )}
    </ReminderSpot>
  </AbsoluteFill>
);

/* ── ٤) زر العلامة المائية (150×150، شفاف) ── */
export const Mark: React.FC<{ v: EndVariant }> = ({ v }) => (
  <svg width={150} height={150} viewBox="0 0 150 150">
    {v === "a" ? (
      <>
        <g transform="translate(4 4)"><LogoMark size={124} colors={warmLogo} /></g>
        <PlusBadge cx={118} cy={118} r={26} fill={C.gold} ink={C.ink} ring={C.cream} />
      </>
    ) : v === "b" ? (
      <>
        <circle cx={75} cy={66} r={62} fill={C.copper} />
        <g transform="translate(27 14)"><LogoMark size={96} colors={{ ...warmLogo, tile: "transparent" }} tile={false} /></g>
        <rect x={14} y={108} width={122} height={38} rx={19} fill={C.cream} stroke={C.copper} strokeWidth={3} />
        <text x={75} y={136} textAnchor="middle" fontFamily={H} fontWeight={700} fontSize={27} fill={C.ink}>{SUBSCRIBE_WORD}</text>
      </>
    ) : (
      <>
        <rect x={4} y={44} width={142} height={62} rx={31} fill={C.copper} />
        <text x={88} y={87} textAnchor="middle" fontFamily={H} fontWeight={700} fontSize={34} fill={C.cream}>{SUBSCRIBE_WORD}</text>
        <circle cx={30} cy={75} r={17} fill={C.gold} />
        <polygon points="25,66 25,84 39,75" fill={C.copper} />
      </>
    )}
  </svg>
);

export const BalislamEnding: React.FC<{ element: EndElement; variant: EndVariant }> = ({ element, variant }) =>
  element === 1 ? <ShortCard v={variant} /> : element === 2 ? <Closing v={variant} /> : element === 3 ? <Reminder v={variant} /> : <Mark v={variant} />;
