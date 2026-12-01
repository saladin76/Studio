/**
 * D280: قوالب الإنتاج لنهايات القنوات — النماذج التي اختارها المالك من ستوري بورد D276، متحركة:
 *   - «بالإسلام»: بطاقة الشورت «أ» (و«ج» لـ«ليلٌ هادئ»)، والختام «ج» (الباب)، والتذكير «أ»، والعلامة «أ»؛ الشعار نحاسي ثابت.
 *   - «دفاتر الزمن»: البطاقة «ب» (الغروب)، والختام «ب» (الغسق بعمودين)، والتذكير «أ» (شريط التاريخ)، والعلامة «أ»؛
 *     الشعار المعتمد (الدفتر والشمس) كما هو بألوانه.
 *   - «زبدة الكتب»: البطاقة «ب» (الورقة اللاصقة على الأسود)، والختام «ب» (عمودان على الأسود)، والتذكير «ج»، والعلامة «أ»؛
 *     بلا ورق مسطَّر (D277).
 * النص على الشاشة هو جملة الراوي التي اختارها المالك حرفًا (القاعدة الثالثة)، يُبنى كلمة كلمة. البطاقة والختام صامتان
 * حتى تُسجَّل الجملتان بعد المحرر والمراجعة. أماكن عنصري شاشة النهاية تبقى فارغة (END_SLOTS). بلا أي نص يشير إلى أدوات.
 */
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { LogoMark, type LogoSpec } from "../../../brand/logo/Logo";
import { fontFamilies } from "../../../brand/fonts";
import { useBrandFonts } from "../useBrandFonts";
import { ReviewerCreditLine } from "../scenes/ReviewerCredit";
import type { ThemeId } from "../../../brand/themes/types";
import {
  END_FINAL_SENTENCES, END_PICKS, END_SLOTS, SUBSCRIBE_WORD, onScreen, type EndChannel, type EndVariant, type ReminderCorner,
} from "./boards";
import { BAL_ARCH, CLOSING_TEXT, RTL, ShortSafe, archPath } from "./kit";
import { Mark as BalislamMark } from "./Balislam";
import { Mark as DafatirMark } from "./Dafatir";
import { Mark as ZubdatMark } from "./Zubdat";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const k = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: ease });

/** الجملة تُبنى كلمة كلمة (تظهر وترتفع قليلًا)، من الإطار `from` كل `every` إطارات */
const Words: React.FC<{ text: string; from: number; every: number; style: React.CSSProperties; mark?: { word: number; node: (w: string) => React.ReactNode } }> = ({ text, from, every, style, mark }) => {
  const f = useCurrentFrame();
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "inherit", columnGap: "0.28em", ...RTL, ...style }}>
      {words.map((w, i) => {
        const p = k(f, from + i * every, from + i * every + 8);
        return <span key={i} style={{ opacity: p, transform: `translateY(${(1 - p) * 18}px)`, display: "inline-block" }}>{mark && mark.word === i ? mark.node(w) : w}</span>;
      })}
    </div>
  );
};
const wordsEnd = (text: string, from: number, every: number) => from + (text.split(/\s+/).filter(Boolean).length - 1) * every + 8;

/** مستطيل/دائرة يرتسمان بخط واحد (pathLength) */
const DrawRect: React.FC<{ x: number; y: number; w: number; h: number; r: number; p: number; stroke: string; width: number; fill: string; fillOpacity: number }> = ({ x, y, w, h, r, p, stroke, width, fill, fillOpacity }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} fillOpacity={fillOpacity * p} stroke={stroke} strokeWidth={width} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
);
const DrawCircle: React.FC<{ cx: number; cy: number; d: number; p: number; stroke: string; width: number; fill: string; fillOpacity: number }> = ({ cx, cy, d, p, stroke, width, fill, fillOpacity }) => (
  <circle cx={cx} cy={cy} r={d / 2} fill={fill} fillOpacity={fillOpacity * p} stroke={stroke} strokeWidth={width} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}
    transform={`rotate(-90 ${cx} ${cy})`} />
);

/* ══ بالإسلام ══ */
const B = { copper: "#B4532F", night: "#0E1A2B", gold: "#D9A441", paper: "#EFE4D3", cream: "#FBF6EE", ink: "#2E3A2A", nightInk: "#F3EEE3", nightGold: "#E2B24C" };
/** «أقواس دافئة»: الشعار النحاسي في كل العناصر (اختيار المالك: بلا أخضر) */
const balLogo = { tile: B.copper, baa: B.cream, play: B.gold };
const BalName: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <span style={{ fontFamily: fontFamilies.wordmark, fontWeight: 700, fontSize: size, color, lineHeight: 1 }}>بالإسلام</span>
);

const BalCard: React.FC<{ v: EndVariant }> = ({ v }) => {
  const f = useCurrentFrame();
  const line = onScreen(END_FINAL_SENTENCES.balislam.short);
  const kamila = line.split(/\s+/).indexOf("كاملة");
  const pulseAt = 16 + kamila * 5 + 2;
  const pulse = 1 + 0.08 * Math.sin(Math.PI * Math.min(1, Math.max(0, (f - pulseAt) / 12)));
  const logoIn = k(f, 4, 20);
  if (v === "c") {
    // «ليلٌ هادئ»: نجوم تلمع على التوالي، ودائرة ذهبية ترتسم حول الشعار النحاسي
    const stars = Array.from({ length: 40 }, (_, i) => { const a = Math.sin((i + 1) * 12.9898 * 3) * 43758.5453; const b = Math.sin((i + 1) * 78.233 * 3) * 12543.13; return [(a - Math.floor(a)) * 1080, (b - Math.floor(b)) * 1920 * 0.62, 2 + ((i * 7) % 4)] as const; });
    return (
      <AbsoluteFill style={{ background: B.night }}>
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          {stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={B.nightInk} opacity={0.25 + 0.55 * k(f, (i % 12) * 4, (i % 12) * 4 + 10) * (0.6 + 0.4 * Math.sin((f + i * 9) / 7))} />)}
        </svg>
        <ShortSafe gap={70}>
          <svg width={360} height={360} viewBox="0 0 360 360">
            <circle cx={180} cy={180} r={168} fill="none" stroke={B.nightGold} strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 2, 22)} transform="rotate(-90 180 180)" />
            <g transform={`translate(180 180) scale(${(0.85 + 0.15 * logoIn) * pulse}) translate(-100 -100)`} opacity={logoIn}><LogoMark size={200} colors={balLogo} /></g>
          </svg>
          <Words text={line} from={16} every={5} style={{ fontFamily: fontFamilies.heading, fontWeight: 700, fontSize: 92, lineHeight: 1.35, color: B.nightGold, maxWidth: 640, justifyContent: "center" }} />
          <div style={{ opacity: k(f, 46, 56) }}><BalName size={46} color={B.nightInk} /></div>
        </ShortSafe>
      </AbsoluteFill>
    );
  }
  // «أ» أقواس دافئة: القوس يرتسم من الأسفل، والشعار ينزل في قلبه، ونقطة التشغيل تنبض مع «كاملة»
  return (
    <AbsoluteFill style={{ background: B.paper }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <path d={archPath(150, 330, 720, 1620)} fill={B.cream} fillOpacity={k(f, 6, 22)} stroke={B.copper} strokeWidth={10} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 0, 20)} />
        <path d={archPath(200, 390, 620, 1560)} fill="none" stroke={B.gold} strokeWidth={4} opacity={0.8} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 8, 26)} />
      </svg>
      <ShortSafe gap={70}>
        <div style={{ marginTop: 120, opacity: logoIn, transform: `translateY(${(1 - logoIn) * -120}px) scale(${pulse})` }}><LogoMark size={220} colors={balLogo} /></div>
        <Words text={line} from={16} every={5} style={{ fontFamily: fontFamilies.heading, fontWeight: 700, fontSize: 92, lineHeight: 1.35, color: B.ink, maxWidth: 640, justifyContent: "center" }} />
        <div style={{ opacity: k(f, 46, 56) }}><BalName size={46} color={B.copper} /></div>
      </ShortSafe>
    </AbsoluteFill>
  );
};

/** «ج» الختام: الباب حول مكان الحلقة التالية يضيء تدريجيًا خلال العشرين ثانية، ودائرة الاشتراك بجانبه، والجملة تحتهما */
const BalClosing: React.FC<{ credit?: string; themeId: ThemeId }> = ({ credit, themeId }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { video: v, subscribe: s } = END_SLOTS.c;
  const t = CLOSING_TEXT.c;
  const line = onScreen(END_FINAL_SENTENCES.balislam.closing);
  const glow = interpolate(f, [20, Math.max(21, durationInFrames - 30)], [0.12, 0.5], clamp);
  // ملاحظة المالك: القوس أوسع من المستطيل ويحتويه بهامش (لا يقطع جانبيه)؛ BAL_ARCH مقيس على END_SLOTS.c في الاختبار
  const A = BAL_ARCH, R = A.w / 2, cx = A.x + R, cy = A.y + R;
  // سبعة مصابيح صغيرة على القوس تضيء واحدًا بعد واحد (الباب «يضيء»)، كل ثانية ونصف
  const lamps = Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1 - i / 6); return [cx + R * Math.cos(a), cy - R * Math.sin(a)] as const; });
  return (
    <AbsoluteFill style={{ background: B.paper }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><radialGradient id="end-bal-door" cx="0.5" cy="0.55" r="0.6"><stop offset="0" stopColor={B.gold} stopOpacity={glow} /><stop offset="1" stopColor={B.gold} stopOpacity={0} /></radialGradient></defs>
        <path d={archPath(A.x, A.y, A.w, A.h)} fill="url(#end-bal-door)" stroke={B.copper} strokeWidth={8} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 0, 26)} />
        <path d={`M${A.x - 60} ${A.y + A.h} H${A.x + A.w + 60}`} stroke={B.copper} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 10, 32)} />
        {lamps.map(([x, y], i) => {
          const on = f >= 40 + i * 45 ? Math.min(1, (f - 40 - i * 45) / 10) : 0;
          return <path key={i} d={`M${x} ${y - 11} l9 11 l-9 11 l-9 -11 Z`} fill={B.gold} opacity={0.25 + 0.75 * on} />;
        })}
        <DrawRect x={v.x} y={v.y} w={v.w} h={v.h} r={16} p={k(f, 12, 38)} stroke={B.copper} width={4} fill={B.cream} fillOpacity={1} />
        <DrawCircle cx={s.cx} cy={s.cy} d={s.d} p={k(f, 20, 46)} stroke={B.copper} width={4} fill={B.cream} fillOpacity={1} />
      </svg>
      <div style={{ position: "absolute", left: t.x, top: t.y, width: t.w, height: t.h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26, ...RTL }}>
        <Words text={line} from={34} every={6} style={{ fontFamily: fontFamilies.heading, fontWeight: 700, fontSize: 62, lineHeight: 1.4, color: B.ink, justifyContent: "center" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 22, opacity: k(f, wordsEnd(line, 34, 6), wordsEnd(line, 34, 6) + 12), ...RTL }}>
          <LogoMark size={72} colors={balLogo} /><BalName size={40} color={B.copper} />
        </div>
      </div>
      {credit ? <ReviewerCreditLine text={credit} themeId={themeId} orientation="landscape" /> : null}
    </AbsoluteFill>
  );
};

/** «أ» التذكير: مربع الشعار ينزل في الركن، وتنزلق منه شريحة «اشترك»، ثم تعود ويرتفع */
const BalReminder: React.FC<{ corner: ReminderCorner }> = ({ corner }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const drop = k(f, 0, 10) * (1 - k(f, d - 10, d));
  const slide = k(f, 10, 22) * (1 - k(f, d - 24, d - 12));
  return (
    <div style={{ position: "absolute", ...(corner === "top-left" ? { left: 96 } : { right: 96 }), top: 72, height: 112, display: "flex", alignItems: "center", opacity: drop, transform: `translateY(${(1 - drop) * -60}px)`, ...RTL }}>
      <div style={{ position: "relative", zIndex: 1 }}><LogoMark size={104} colors={balLogo} /></div>
      <div style={{ marginRight: -18, overflow: "hidden", width: 18 + slide * 150, height: 76, borderRadius: "38px 0 0 38px", boxShadow: slide ? "0 8px 22px rgba(46,58,42,0.18)" : undefined }}>
        <div style={{ width: 168, height: 76, paddingRight: 34, boxSizing: "border-box", background: B.copper, color: B.cream, fontFamily: fontFamilies.heading, fontWeight: 700, fontSize: 46, display: "flex", alignItems: "center" }}>{SUBSCRIBE_WORD}</div>
      </div>
    </div>
  );
};

/* ══ دفاتر الزمن ══ */
const D = { dusk: "#2A1E3F", sun: "#E07A3F", parch: "#F1E4CB", brown: "#4A2E1F", red: "#D7372B", glow: "#F3C98B", deep: "#1A1424", dusk2: "#35284D", light: "#F3E9DA" };
const DAF_MARK: LogoSpec = { type: "emblem", emblem: "horizon-book" };
/** الشعار المعتمد بألوانه (channels/dafatir-alzaman/identity.json)، لا نسخة جديدة */
const dafLogo = { tile: "#2A1E3F", baa: "#4A2E1F", play: "#E07A3F", ink: "#F1E4CB" };
const DafLogo: React.FC<{ size: number }> = ({ size }) => <LogoMark size={size} colors={dafLogo} mark={DAF_MARK} />;
const AM = "'Amiri', serif";

/** «ب» البطاقة: الشمس تنزل نحو الأفق، والشعار في السماء، والجملة فوق الخط، ونجمتان مع آخر كلمة */
const DafCard: React.FC = () => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const line = onScreen(END_FINAL_SENTENCES["dafatir-alzaman"].short);
  const textIn = k(f, 10, 22);
  const end = 26;
  const sunY = interpolate(f, [0, d], [1120, 1200], clamp);
  const logoIn = k(f, 0, 14);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${D.deep} 0%, ${D.dusk} 45%, ${D.dusk2} 70%, ${D.sun} 100%)` }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <circle cx={510} cy={sunY} r={240} fill={D.glow} opacity={0.18} />
        <circle cx={510} cy={sunY} r={170} fill={D.sun} />
        <rect x={0} y={1170} width={1080} height={750} fill={D.deep} />
        <path d="M0 1170 H1080" stroke={D.glow} strokeWidth={6} />
        <circle cx={300} cy={520} r={5} fill={D.light} opacity={k(f, end - 4, end + 4)} />
        <circle cx={760} cy={430} r={4} fill={D.light} opacity={k(f, end + 2, end + 10)} />
      </svg>
      <ShortSafe gap={60}>
        <div style={{ opacity: logoIn, transform: `scale(${0.9 + 0.1 * logoIn})` }}><DafLogo size={170} /></div>
        {/* ملاحظة المالك: الجملة تظهر كلها مرة واحدة (لا كلمة كلمة)، بخط أكبر قليلًا */}
        <div style={{ fontFamily: AM, fontWeight: 700, fontSize: 104, lineHeight: 1.3, color: D.light, maxWidth: 760, textAlign: "center", opacity: textIn, transform: `translateY(${(1 - textIn) * 16}px)`, ...RTL }}>{line}</div>
        <div style={{ height: 260 }} />
      </ShortSafe>
    </AbsoluteFill>
  );
};

/** «ب» الختام: غسق، الجملة والشعار يمينًا، ومكان الحلقة التالية فوق الأفق يسارًا ودائرة الاشتراك تحته كشمس تغيب */
const DafClosing: React.FC<{ credit?: string; themeId: ThemeId }> = ({ credit, themeId }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const { video: v, subscribe: s } = END_SLOTS.b;
  const t = CLOSING_TEXT.b;
  const line = onScreen(END_FINAL_SENTENCES["dafatir-alzaman"].closing);
  const sunY = interpolate(f, [0, d], [905, 1030], clamp);
  // نجوم الغسق تظهر واحدة بعد واحدة كل ثانية ونصف (السماء تُظلم مع الغروب)
  const stars: [number, number, number][] = [[1500, 150, 4], [1130, 90, 3], [1760, 330, 3], [1010, 240, 3], [1660, 80, 4], [1320, 300, 3], [1860, 190, 3], [1210, 170, 4], [1580, 260, 3], [1080, 60, 3], [1440, 60, 3], [1780, 60, 3]];
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${D.deep} 0%, ${D.dusk} 55%, ${D.dusk2} 80%, ${D.sun} 100%)` }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={D.light} opacity={k(f, 30 + i * 45, 42 + i * 45)} />)}
        <circle cx={1400} cy={sunY} r={120} fill={D.glow} opacity={0.2} />
        <circle cx={1400} cy={sunY} r={80} fill={D.sun} />
        <rect x={0} y={960} width={1920} height={120} fill={D.deep} />
        <path d="M0 960 H1920" stroke={D.glow} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - k(f, 0, 24)} />
        <DrawRect x={v.x} y={v.y} w={v.w} h={v.h} r={10} p={k(f, 10, 36)} stroke={D.glow} width={3} fill={D.dusk2} fillOpacity={0.8} />
        <DrawCircle cx={s.cx} cy={s.cy} d={s.d} p={k(f, 18, 44)} stroke={D.sun} width={4} fill={D.sun} fillOpacity={0.22} />
      </svg>
      <div style={{ position: "absolute", left: t.x, top: t.y, width: t.w, height: t.h, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 40, ...RTL }}>
        <div style={{ display: "flex", alignItems: "center", gap: 29, opacity: k(f, 4, 18), ...RTL }}>
          <DafLogo size={96} /><span style={{ fontFamily: AM, fontWeight: 700, fontSize: 58, color: D.light, lineHeight: 1 }}>دفاتر الزمن</span>
        </div>
        <Words text={line} from={30} every={6} style={{ fontFamily: AM, fontWeight: 700, fontSize: 72, lineHeight: 1.4, color: D.light, justifyContent: "flex-start" }} />
      </div>
      {credit ? <ReviewerCreditLine text={credit} themeId={themeId} orientation="landscape" /> : null}
    </AbsoluteFill>
  );
};

/** «أ» التذكير: شريط التاريخ الأحمر ينزل من أعلى الركن كعلامة كتاب، عليه الشعار و«اشترك»، ثم يرتفع */
const DafReminder: React.FC<{ corner: ReminderCorner }> = ({ corner }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const p = k(f, 0, 12) * (1 - k(f, d - 14, d));
  // الركن الأيمن: الشريط نفسه في المرآة (1920 − 150 − 110)
  const dx = corner === "top-left" ? 0 : 1920 - 260 - 150;
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
      <g transform={`translate(${dx} ${(p - 1) * 260})`}>
        <path d="M150 0 H260 V250 L205 200.5 L150 250 Z" fill={D.red} />
        <g transform="translate(165 22)"><DafLogo size={80} /></g>
        <text x={205} y={160} textAnchor="middle" fontFamily={AM} fontWeight={700} fontSize={40} fill={D.light}>{SUBSCRIBE_WORD}</text>
      </g>
    </svg>
  );
};

/* ══ زبدة الكتب ══ */
const Z = { white: "#FFFFFF", ink: "#111111", hi: "#E8F542", dark: "#1E1E1E" };
const ZUB_MARK: LogoSpec = { type: "emblem", emblem: "highlighter-z" };
const zubLogo = { tile: "#FFFFFF", baa: "#111111", play: "#E8F542" };
const LZ = fontFamilies.bold;
const ZubLockup: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, ...RTL }}>
    <div style={{ border: `3px solid ${Z.white}`, borderRadius: size * 0.24, lineHeight: 0, overflow: "hidden" }}><LogoMark size={size} colors={zubLogo} mark={ZUB_MARK} /></div>
    <span style={{ fontFamily: LZ, fontSize: size * 0.62, color: Z.white, lineHeight: 1 }}>زبدة الكتب</span>
  </div>
);

/** «ب» البطاقة: ورقة لاصقة بيضاء تُلصق مائلة بحركة واحدة على الأسود، والجملة عليها، والشعار تحتها */
const ZubCard: React.FC = () => {
  const f = useCurrentFrame();
  const line = onScreen(END_FINAL_SENTENCES["zubdat-alkutub"].short);
  const slap = k(f, 0, 10);
  return (
    <AbsoluteFill style={{ background: Z.ink }}>
      <ShortSafe gap={80}>
        <div style={{ width: 640, height: 600, background: Z.white, transform: `rotate(${-8 + 5 * slap}deg) scale(${1.25 - 0.25 * slap})`, opacity: slap, boxShadow: `0 ${10 + 20 * slap}px ${20 + 30 * slap}px rgba(0,0,0,0.45)`, display: "flex", alignItems: "center", justifyContent: "center", padding: 50, boxSizing: "border-box" }}>
          <Words text={line} from={8} every={5} style={{ fontFamily: LZ, fontSize: 104, lineHeight: 1.3, color: Z.ink, justifyContent: "center" }} />
        </div>
        <div style={{ opacity: k(f, 30, 42) }}><ZubLockup size={100} /></div>
      </ShortSafe>
    </AbsoluteFill>
  );
};

/** «ب» الختام: عمودان على الأسود؛ خط واحد يرسم الإطارين، والجملة والشعار يمينًا */
const ZubClosing: React.FC<{ credit?: string; themeId: ThemeId }> = ({ credit, themeId }) => {
  const f = useCurrentFrame();
  const { video: v, subscribe: s } = END_SLOTS.b;
  const t = CLOSING_TEXT.b;
  const line = onScreen(END_FINAL_SENTENCES["zubdat-alkutub"].closing);
  return (
    <AbsoluteFill style={{ background: Z.ink }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <DrawRect x={v.x} y={v.y} w={v.w} h={v.h} r={14} p={k(f, 6, 30)} stroke={Z.white} width={4} fill={Z.dark} fillOpacity={1} />
        <DrawCircle cx={s.cx} cy={s.cy} d={s.d} p={k(f, 24, 44)} stroke={Z.white} width={4} fill={Z.dark} fillOpacity={1} />
      </svg>
      <div style={{ position: "absolute", left: t.x, top: t.y, width: t.w, height: t.h, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 44, ...RTL }}>
        <div style={{ opacity: k(f, 0, 14) }}><ZubLockup size={96} /></div>
        <Words text={line} from={26} every={6} style={{ fontFamily: LZ, fontSize: 80, lineHeight: 1.35, color: Z.white, justifyContent: "flex-start" }} />
      </div>
      {credit ? <ReviewerCreditLine text={credit} themeId={themeId} orientation="landscape" /> : null}
    </AbsoluteFill>
  );
};

/** «ج» التذكير: شريط أسود مستدير ينزلق من الحافة عليه الشعار و«اشترك» (بلا فسفوري: ليس فكرة) */
const ZubReminder: React.FC<{ corner: ReminderCorner }> = ({ corner }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const p = k(f, 0, 12) * (1 - k(f, d - 14, d));
  const left = corner === "top-left";
  return (
    <div style={{ position: "absolute", ...(left ? { left: 96 } : { right: 96 }), top: 72, height: 112, display: "flex", alignItems: "center", transform: `translateX(${(p - 1) * (left ? 420 : -420)}px)`, opacity: Math.min(1, p * 1.5) }}>
      {/* حافة بيضاء رفيعة (ملاحظة المالك): الشريط الأسود يُقرأ فوق المشاهد الداكنة */}
      <div style={{ display: "flex", alignItems: "center", gap: 14, background: Z.ink, border: `3px solid ${Z.white}`, borderRadius: 48, padding: "10px 34px 10px 14px", boxShadow: "0 8px 20px rgba(0,0,0,0.25)", ...RTL }}>
        <div style={{ borderRadius: 40, overflow: "hidden", lineHeight: 0 }}><LogoMark size={76} colors={zubLogo} mark={ZUB_MARK} /></div>
        <span style={{ fontFamily: LZ, fontSize: 50, color: Z.white }}>{SUBSCRIBE_WORD}</span>
      </div>
    </div>
  );
};

/* ══ المداخل ══ */

/** بطاقة نهاية الشورت (1080×1920) */
export const EndShortCard: React.FC<{ channel: EndChannel; variant: EndVariant }> = ({ channel, variant }) => {
  useBrandFonts();
  return channel === "balislam" ? <BalCard v={variant} /> : channel === "dafatir-alzaman" ? <DafCard /> : <ZubCard />;
};
/** ختام الحلقة (1920×1080، ٢٠ ثانية) بأماكن عنصري شاشة النهاية فارغة */
export const EndClosing: React.FC<{ channel: EndChannel; credit?: string; themeId?: ThemeId }> = ({ channel, credit, themeId = "warm" }) => {
  useBrandFonts();
  return channel === "balislam" ? <BalClosing credit={credit} themeId={themeId} /> : channel === "dafatir-alzaman" ? <DafClosing credit={credit} themeId={themeId} /> : <ZubClosing credit={credit} themeId={themeId} />;
};
/** تذكير الاشتراك فوق المشهد (٣ ثوانٍ، بلا صوت) */
export const EndReminder: React.FC<{ channel: EndChannel; corner?: ReminderCorner }> = ({ channel, corner = "top-left" }) => {
  useBrandFonts();
  return <AbsoluteFill style={{ pointerEvents: "none" }}>{channel === "balislam" ? <BalReminder corner={corner} /> : channel === "dafatir-alzaman" ? <DafReminder corner={corner} /> : <ZubReminder corner={corner} />}</AbsoluteFill>;
};
/** زر العلامة المائية (150×150 شفاف): النموذج المختار من الستوري بورد كما هو */
export const EndWatermark: React.FC<{ channel: EndChannel }> = ({ channel }) => {
  useBrandFonts();
  const v = END_PICKS[channel].mark;
  return channel === "balislam" ? <BalislamMark v={v} /> : channel === "dafatir-alzaman" ? <DafatirMark v={v} /> : <ZubdatMark v={v} />;
};

/* ══ الدقيقة التجريبية وحدها (plan.endings.demo؛ مهمة trial، لا تُنشر) ══ */

const DEMO_BG: Record<EndChannel, string> = { balislam: "#E7DCCB", "dafatir-alzaman": "#1A1424", "zubdat-alkutub": "#2A2A2A" };
const DEMO_INK: Record<EndChannel, string> = { balislam: "#2E3A2A", "dafatir-alzaman": "#F3E9DA", "zubdat-alkutub": "#FFFFFF" };

/** سطر صغير يسمّي العنصر في الدقيقة (للمالك وحده) */
export const DemoLabel: React.FC<{ text: string; channel: EndChannel; dark?: boolean; bottom?: boolean }> = ({ text, channel, dark, bottom }) => (
  // أعلى الوسط (لا في ركني التذكير)، أو أسفل اليسار
  <div style={{ position: "absolute", ...(bottom ? { left: 40, bottom: 40, maxWidth: 520, fontSize: 22 } : { left: "50%", top: 24, transform: "translateX(-50%)", maxWidth: 820, textAlign: "center" as const, fontSize: 22 }), padding: "8px 18px", borderRadius: 12, background: dark ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.75)", color: dark ? "#FFFFFF" : DEMO_INK[channel],
    fontFamily: fontFamilies.body, fontSize: 26, fontWeight: 600, ...RTL }}>{text}</div>
);

/** بطاقة الشورت مصغّرة داخل الإطار الأفقي (كما تظهر على الهاتف) */
export const DemoCardInset: React.FC<{ channel: EndChannel; variant: EndVariant; label: string }> = ({ channel, variant, label }) => (
  <AbsoluteFill style={{ background: DEMO_BG[channel] }}>
    <div style={{ position: "absolute", left: (1920 - 1080 * 0.5) / 2, top: (1080 - 1920 * 0.5) / 2, width: 1080, height: 1920, transform: "scale(0.5)", transformOrigin: "top left", borderRadius: 40, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,0.35)" }}>
      <AbsoluteFill style={{ width: 1080, height: 1920 }}><EndShortCard channel={channel} variant={variant} /></AbsoluteFill>
    </div>
    <DemoLabel text={label} channel={channel} />
  </AbsoluteFill>
);

/** خلفية تمثيلية بهوية القناة مكان مشهد من الحلقة (حين لا حلقة مرجعية بخطة مرّت بالمحرر) */
export const DemoBackdrop: React.FC<{ channel: EndChannel }> = ({ channel }) => {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 45) * 14;
  if (channel === "balislam") return (
    <AbsoluteFill style={{ background: B.paper }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <path d={archPath(560, 170, 800, 900)} fill={B.cream} stroke={B.copper} strokeOpacity={0.5} strokeWidth={6} />
        <circle cx={960 + drift} cy={500} r={90} fill={B.gold} opacity={0.35} />
        <rect x={760} y={640} width={400} height={300} rx={20} fill={B.copper} opacity={0.18} />
      </svg>
      <DemoLabel text="خلفية تمثيلية مكان مشهد من الحلقة" channel={channel} bottom />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ background: channel === "dafatir-alzaman" ? D.dusk : Z.ink }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <circle cx={1300 + drift} cy={480} r={90} fill={channel === "dafatir-alzaman" ? D.sun : Z.white} opacity={0.35} />
      </svg>
      <DemoLabel text="خلفية تمثيلية مكان مشهد من الحلقة" channel={channel} dark bottom />
    </AbsoluteFill>
  );
};

/** العلامة المائية في ركنها كما يعرضها يوتيوب فوق الفيديو (للمعاينة وحدها؛ يوتيوب يضعها، لا تدخل الفيديو المنشور) */
export const DemoWatermark: React.FC<{ channel: EndChannel }> = ({ channel }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div style={{ position: "absolute", right: 48, bottom: 150, width: 150, height: 150, opacity: 0.92 }}><EndWatermark channel={channel} /></div>
  </AbsoluteFill>
);
