/**
 * D243 + D228: لوحات ستوري بورد «النسخة العمودية» لدفاتر الزمن (1080×1920) — صور ثابتة للمراجعة وحدها، لا قالب إنتاج.
 *
 * ثلاثة اتجاهات (boards.ts) على ستة مشاهد من 002 بنصها حرفًا، كل لوحة عند لحظة كلمتها (at):
 *   أ: صفحة دفتر واحدة تملأ الإطار، والكعب الذهبي (الساعة الرملية) على يمينها، والشريط الأحمر يتدلى منها.
 *   ب: الدفتر مدار ٩٠°: صفحة فوق صفحة والكعب أفقي بينهما.
 *   ج: الورق يملأ الإطار والكاميرا قريبة، وعناصر اللقطة مرتبة من جديد للطول.
 * العناصر هي عناصر لقطات 002 نفسها (bidayat/kit: الكرة والشريط والخيط والعقدة والغراب والمواقد) مرتبة للطول؛ لا عنصر جديد.
 * كل عنصر في صندوقه من layout.ts داخل منطقة الرسم الآمنة (فوق شريط الترجمة)، والترجمة كـCaptionBar العمودية حرفًا
 * (المنطقة الآمنة، ستة كلمات للسطر، الخط 50)، وبطاقة الآية PortraitQuoteCard نفسها التي في الإنتاج.
 * الخط الأحمر المتقطع الرفيع حدود المنطقة الآمنة للمراجعة وحدها (لا يظهر في أي فيديو).
 * لا يُسجَّل في sceneCatalog ولا في قوالب الخطة؛ يُرندر على جهاز الرندر بمهمة «stills» وحدها (D247).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { fontFamilies } from "../../../../brand/fonts";
import { CAPTION_SHADOW, captionLines, CAPTION_MAX_WORDS } from "../../scenes/CaptionBar";
import { PORTRAIT_TEXT } from "../../safeArea";
import { PortraitQuoteCard } from "../horizon/portraitQuote";
import { DateRibbon } from "../horizon/book";
import { Fire } from "../lib/drawings";
import { C, CLAY, Crow, Dot, Globe, Knot, Ring, Thread, Txt, Write, rng } from "../bidayat/kit";
import { VB_BOARDS, VB_SCENES, type VbDir } from "./boards";
import { PAGE_A, SAFE, STACK, VB_CAPTION, drawnRect, vbLayout, type ElName, type Tone } from "./layout";

const FW = 1080, FH = 1920;
const NIGHT_SKY = "#2A1E3F";
const MORNING = "#B9C7C2";
const GROUND = "#D9C29A";
const GROUND_NIGHT = "#9C927E";
const GROUND_MORNING = "#CDB892";

// ───────────────────────── سطر الترجمة لحظة اللقطة ─────────────────────────

const plain = (w: string) => w.replace(/[ً-ْٰـ]/g, "").replace(/[،,.:؛«»"()؟?!]/g, "");
/** سطر الترجمة الظاهر عند كلمة at: أسطر CaptionBar العمودية نفسها (ستة كلمات، تُقطع بعد علامة الوقف) */
export const captionAt = (narration: string, at: string): string => {
  const words = narration.split(/\s+/).filter(Boolean);
  const i = words.findIndex((w) => plain(w).startsWith(plain(at)));
  if (i < 0) throw new Error(`الكلمة «${at}» ليست في نص المشهد.`);
  const line = captionLines(words, CAPTION_MAX_WORDS.portrait).find((l) => l.includes(i))!;
  return line.map((k) => words[k]!).join(" ");
};

// ───────────────────────── الخلفيات ─────────────────────────

const PAPER_A = `M${PAGE_A.left} ${PAGE_A.top + 8} C400 ${PAGE_A.top - 4} 700 ${PAGE_A.top - 6} ${PAGE_A.right} ${PAGE_A.top + 4} V${PAGE_A.bottom - 4} C700 ${PAGE_A.bottom - 14} 400 ${PAGE_A.bottom - 12} ${PAGE_A.left} ${PAGE_A.bottom} Z`;
const S = STACK;
const PAPER_TOP = `M${S.left} ${S.top + 8} C400 ${S.top - 2} 690 ${S.top - 2} ${S.right} ${S.top + 8} V${S.spineTop} C690 ${S.spineTop - 8} 400 ${S.spineTop - 8} ${S.left} ${S.spineTop} Z`;
const PAPER_BOT = `M${S.left} ${S.spineBottom} C400 ${S.spineBottom + 8} 690 ${S.spineBottom + 8} ${S.right} ${S.spineBottom} V${S.bottom - 8} C690 ${S.bottom + 2} 400 ${S.bottom + 2} ${S.left} ${S.bottom - 8} Z`;
const PAPER_FULL = `M0 0 H${FW} V${FH} H0 Z`;

const Defs: React.FC<{ id: string }> = ({ id }) => (
  <defs>
    <linearGradient id={`${id}-dusk`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={C.night} />
      <stop offset="0.38" stopColor="#1A1424" />
      <stop offset="0.72" stopColor={C.dusk} />
      <stop offset="1" stopColor="#4A2A44" />
    </linearGradient>
    <radialGradient id={`${id}-paper`} cx="0.5" cy="0.42" r="0.8">
      <stop offset="0" stopColor={C.page} />
      <stop offset="1" stopColor={C.parchment} />
    </radialGradient>
    <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.29  0 0 0 0 0.18  0 0 0 0 0.12  0 0 0 0.09 0" />
    </filter>
    <linearGradient id={`${id}-gutterR`} x1="1" y1="0" x2="0" y2="0">
      <stop offset="0" stopColor={C.ink} stopOpacity={0.24} />
      <stop offset="0.14" stopColor={C.ink} stopOpacity={0} />
    </linearGradient>
    <linearGradient id={`${id}-gutterUp`} x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor={C.ink} stopOpacity={0.22} />
      <stop offset="0.1" stopColor={C.ink} stopOpacity={0} />
    </linearGradient>
    <linearGradient id={`${id}-gutterDown`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={C.ink} stopOpacity={0.22} />
      <stop offset="0.1" stopColor={C.ink} stopOpacity={0} />
    </linearGradient>
    <radialGradient id={`${id}-light`} cx="0.75" cy="0.15" r="0.95">
      <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.45} />
      <stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
      <stop offset="1" stopColor="#000000" stopOpacity={0.28} />
    </radialGradient>
    <radialGradient id={`${id}-vignette`} cx="0.5" cy="0.45" r="0.75">
      <stop offset="0.6" stopColor={C.ink} stopOpacity={0} />
      <stop offset="1" stopColor={C.ink} stopOpacity={0.22} />
    </radialGradient>
  </defs>
);

/** ورقة بحبيباتها وظل كعبها ونبرتها (الليل أزرق خفيف) */
const Paper: React.FC<{ id: string; d: string; clip: string; tone: Tone; gutter?: "right" | "up" | "down"; box: [number, number, number, number] }> = ({ id, d, clip, tone, gutter, box }) => {
  const [x, y, w, h] = box;
  return (
    <g>
      <path d={d} fill={`url(#${id}-paper)`} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      <clipPath id={`${id}-${clip}`}><path d={d} /></clipPath>
      <g clipPath={`url(#${id}-${clip})`}>
        <rect x={x} y={y} width={w} height={h} filter={`url(#${id}-grain)`} />
        {tone === "night" ? <rect x={x} y={y} width={w} height={h} fill="#1E2540" opacity={0.26} /> : null}
        {gutter === "right" ? <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-gutterR)`} /> : null}
        {gutter === "up" ? <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-gutterUp)`} /> : null}
        {gutter === "down" ? <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-gutterDown)`} /> : null}
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-light)`} style={{ mixBlendMode: "soft-light" }} />
      </g>
    </g>
  );
};

/** الشريط الأحمر (بلا نص) يتدلى من حافة الدفتر السفلى في منطقة أزرار المنصات: زخرفة الهوية وحدها */
const RibbonTail: React.FC<{ x: number; y: number; len: number }> = ({ x, y, len }) => (
  <path d={`M${x - 18} ${y} H${x + 18} V${y + len} L${x} ${y + len - 24} L${x - 18} ${y + len} Z`} fill={C.ribbon} stroke={C.ink} strokeWidth={2} />
);

const Backdrop: React.FC<{ id: string; bg: "page" | "stacked" | "full"; tone: Tone }> = ({ id, bg, tone }) => {
  if (bg === "full") {
    return (
      <g>
        <Paper id={id} d={PAPER_FULL} clip="full" tone={tone} gutter="right" box={[0, 0, FW, FH]} />
        <rect x={0} y={0} width={FW} height={FH} fill={`url(#${id}-vignette)`} />
      </g>
    );
  }
  if (bg === "page") {
    return (
      <g>
        <rect x={0} y={0} width={FW} height={FH} fill={`url(#${id}-dusk)`} />
        <ellipse cx={545} cy={PAGE_A.bottom + 26} rx={500} ry={30} fill="#000" opacity={0.35} />
        {[6, 11, 16].map((dx) => <path key={dx} d={`M${PAGE_A.left - dx} ${PAGE_A.top + 10 + dx * 0.4} V${PAGE_A.bottom - 4 - dx * 0.3}`} stroke={C.ink} strokeWidth={1.6} opacity={0.55} />)}
        <Paper id={id} d={PAPER_A} clip="a" tone={tone} gutter="right" box={[PAGE_A.left, PAGE_A.top - 20, PAGE_A.right - PAGE_A.left, PAGE_A.bottom - PAGE_A.top + 40]} />
        {/* الكعب: الساعة الرملية الذهبية عموديًا على يمين الصفحة */}
        <path d={`M${PAGE_A.right - 14} ${PAGE_A.top + 6} H${PAGE_A.right + 18} L${PAGE_A.right + 8} ${(PAGE_A.top + PAGE_A.bottom) / 2} L${PAGE_A.right + 18} ${PAGE_A.bottom - 4} H${PAGE_A.right - 14} L${PAGE_A.right - 4} ${(PAGE_A.top + PAGE_A.bottom) / 2} Z`} fill={C.gold} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
        <RibbonTail x={800} y={PAGE_A.bottom - 6} len={250} />
      </g>
    );
  }
  const mid = (S.left + S.right) / 2;
  return (
    <g>
      <rect x={0} y={0} width={FW} height={FH} fill={`url(#${id}-dusk)`} />
      <ellipse cx={mid} cy={S.bottom + 24} rx={480} ry={28} fill="#000" opacity={0.35} />
      {[6, 11, 16].map((dy) => <path key={dy} d={`M${S.left + 10 + dy * 0.4} ${S.bottom - 4 + dy} H${S.right - 10 - dy * 0.4}`} stroke={C.ink} strokeWidth={1.6} opacity={0.55} />)}
      <Paper id={id} d={PAPER_TOP} clip="top" tone={tone} gutter="up" box={[S.left, S.top - 10, S.right - S.left, S.spineTop - S.top + 10]} />
      <Paper id={id} d={PAPER_BOT} clip="bot" tone={tone} gutter="down" box={[S.left, S.spineBottom, S.right - S.left, S.bottom - S.spineBottom + 10]} />
      {/* الكعب أفقيًا بين الصفحتين: الساعة الرملية مدارة */}
      <path d={`M${S.left + 6} ${S.spineTop} V${S.spineBottom} L${mid} ${S.spineBottom - 10} L${S.right - 6} ${S.spineBottom} V${S.spineTop} L${mid} ${S.spineTop + 10} Z`} fill={C.gold} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
      <RibbonTail x={820} y={S.bottom - 6} len={260} />
    </g>
  );
};

// ───────────────────────── العناصر (كل منها داخل مساحة تصميمه في layout.ts) ─────────────────────────

/** أرض أو سماء داخل مساحة العنصر: غسل السماء فوق الخط، والأرض تحته، وخط الأفق بالحبر */
const Land: React.FC<{ w: number; h: number; y: number; sky: string; skyO: number; ground: string; seed: number; skyTop?: number }> = ({ w, h, y, sky, skyO, ground, seed, skyTop = 0 }) => {
  const r = rng(seed);
  const gid = `land-${seed}`;
  return (
    <g>
      <defs>
        <linearGradient id={gid} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={sky} stopOpacity={skyO} />
          <stop offset="1" stopColor={sky} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      {y > skyTop ? <rect x={0} y={skyTop} width={w} height={y - skyTop} fill={`url(#${gid})`} /> : null}
      {h > y ? <rect x={0} y={y} width={w} height={h - y} fill={ground} opacity={0.42} /> : null}
      {h > y + 30 ? Array.from({ length: Math.round(w / 60) }, (_, i) => {
        const x = w - 30 - i * 60 - r() * 20;
        const yy = y + 20 + r() * (h - y - 30);
        return <path key={i} d={`M${x} ${yy} h${-(20 + r() * 30)}`} stroke={C.ink} strokeWidth={2} opacity={0.16} />;
      }) : null}
      <path d={`M${w - 4} ${y} C${w * 0.75} ${y - 5} ${w * 0.55} ${y + 4} ${w / 2} ${y} C${w * 0.3} ${y - 4} ${w * 0.15} ${y + 5} 4 ${y}`} fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
};

const Stars: React.FC<{ w: number; y0: number; y1: number; n: number; seed: number }> = ({ w, y0, y1, n, seed }) => {
  const r = rng(seed);
  return <g>{Array.from({ length: n }, (_, i) => <circle key={i} cx={20 + r() * (w - 40)} cy={y0 + r() * (y1 - y0)} r={1.8 + r() * 1.8} fill={C.page} opacity={0.6} />)}</g>;
};

/** موقد مشتعل (حلقة حجارة ونار صغيرة ووهج)، كموقد 003 */
const Hearth: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y - 4}) scale(${s})`}>
    <circle cx={0} cy={-12} r={44} fill={C.ember} opacity={0.24} />
    <g transform="scale(0.42)"><Fire q={1} /></g>
    {[-26, -15, -4, 7, 18, 28].map((dx, i) => <ellipse key={i} cx={dx} cy={6 + (i % 2) * 2} rx={7} ry={5} fill="#A89C86" stroke={C.ink} strokeWidth={2} />)}
  </g>
);

/** علامة على الخط الزمني العمودي: دائرة، وشرطة، واسمها يمينًا أو يسارًا */
const VMark: React.FC<{ lx: number; y: number; label: string; side: "l" | "r"; size?: number; r?: number }> = ({ lx, y, label, side, size = 50, r = 13 }) => (
  <g>
    <circle cx={lx} cy={y} r={r} fill={C.ink} />
    <path d={side === "l" ? `M${lx - r - 6} ${y} H${lx - r - 28}` : `M${lx + r + 6} ${y} H${lx + r + 28}`} stroke={C.ink} strokeWidth={3} />
    <Txt x={side === "l" ? lx - r - 40 : lx + r + 40} y={y + size * 0.32} size={size} q={1} font="amiri" anchor={side === "l" ? "start" : "end"} color={C.inkText}>{label}</Txt>
  </g>
);
const VLine: React.FC<{ lx: number; y0: number; y1: number; w?: number }> = ({ lx, y0, y1, w = 5 }) => <path d={`M${lx} ${y0} V${y1}`} stroke={C.ink} strokeWidth={w} strokeLinecap="round" />;
const VTail: React.FC<{ lx: number; y0: number; y1: number }> = ({ lx, y0, y1 }) => <path d={`M${lx} ${y0} V${y1}`} stroke={C.inkSoft} strokeWidth={3} strokeDasharray="6 14" strokeLinecap="round" />;
const TL_TITLE = "يذكر القرآن";

/** خطوط النبش وتراب يتطاير (الغراب يبحث في التراب، c1-s38) */
const Dig: React.FC<{ x: number; y: number; s: number; seed: number }> = ({ x, y, s, seed }) => {
  const r = rng(seed);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${-i * 9} ${(i % 3) * 8} l${-30 - (i % 2) * 14} ${6 + (i % 3) * 3}`} stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />)}
      {Array.from({ length: 7 }, (_, i) => <circle key={`b${i}`} cx={-r() * 50} cy={-14 - r() * 38} r={3} fill={CLAY} />)}
      {Array.from({ length: 6 }, (_, i) => <circle key={`c${i}`} cx={70 + r() * 40} cy={-4 - r() * 24} r={3} fill={CLAY} />)}
    </g>
  );
};

/** «حفرة» التراب قبل أن تُستر (كما في اللقطة): ظل بيضاوي داكن */
const Pit: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => <ellipse cx={x} cy={y} rx={40 * s} ry={9 * s} fill="#4A3020" opacity={0.45} />;

const TITLE_1 = "خلق آدم عليه السلام";
const TITLE_2 = "وبداية البشرية";

const Element: React.FC<{ el: ElName }> = ({ el }) => {
  switch (el) {
    // ── ١: الكرة (الغسل على «البشر»، والدائرة على «أصل»، وحد ما نعرف متقطعًا) ──
    case "globe":
      return (
        <g>
          <Globe x={260} y={260} r={200} p={1} spin={1.3} wash={1} />
          <Ring x={260} y={260} r={240} p={1} dash c={C.inkSoft} />
          <Ring x={300} y={230} r={22} p={1} w={4} />
        </g>
      );
    case "year":
      return (
        <g>
          <DateRibbon x={120} y={12} s={1.1} o={1} />
          <Txt x={120} y={300} size={40} q={1} color={C.inkSoft}>سنة: —</Txt>
        </g>
      );
    // ── ٢: الخط الزمني (c1-s34a: القربان، التهديد، القتل، الندم) ──
    case "timeline-v":
      return (
        <g>
          <Txt x={310} y={64} size={52} q={1} color={C.ink}>{TL_TITLE}</Txt>
          <VLine lx={310} y0={128} y1={610} />
          <VTail lx={310} y0={610} y1={700} />
          <VMark lx={310} y={190} label="القربان" side="l" />
          <VMark lx={310} y={330} label="التهديد" side="r" />
          <VMark lx={310} y={470} label="القتل" side="l" />
          <VMark lx={310} y={610} label="الندم" side="r" />
        </g>
      );
    case "timeline-v-top":
      return (
        <g>
          <Txt x={310} y={60} size={50} q={1} color={C.ink}>{TL_TITLE}</Txt>
          <VLine lx={310} y0={110} y1={360} />
          <VMark lx={310} y={180} label="القربان" side="l" />
          <VMark lx={310} y={300} label="التهديد" side="r" />
        </g>
      );
    case "timeline-bridge":
      return <VLine lx={310} y0={0} y1={70} />;
    case "timeline-v-bottom":
      return (
        <g>
          <VLine lx={310} y0={0} y1={210} />
          <VTail lx={310} y0={210} y1={310} />
          <VMark lx={310} y={80} label="القتل" side="l" />
          <VMark lx={310} y={210} label="الندم" side="r" />
        </g>
      );
    case "timeline-follow":
      return (
        <g>
          <Txt x={310} y={46} size={38} q={1} color={C.inkSoft}>{TL_TITLE}</Txt>
          <VLine lx={310} y0={80} y1={630} />
          <VTail lx={310} y0={630} y1={740} />
          <VMark lx={310} y={130} label="القربان" side="l" size={38} r={9} />
          <VMark lx={310} y={250} label="التهديد" side="r" size={50} r={11} />
          <VMark lx={310} y={410} label="القتل" side="l" size={66} r={14} />
          <VMark lx={310} y={610} label="الندم" side="r" size={86} r={18} />
        </g>
      );
    // ── ٣: النفس الواحدة ودائرتها (حال الرسم طوال البطاقة) ──
    case "dots-one":
      return (
        <g>
          <Ring x={150} y={150} r={52} p={1} c={C.ink} />
          <Dot x={150} y={150} q={1} r={16} />
        </g>
      );
    // ── ٤: المواقد (عند «عشرة» كلها مشتعلة، القريب أكبر) ──
    case "hearths-page":
      return (
        <g>
          <Land w={760} h={760} y={300} sky={NIGHT_SKY} skyO={0.32} ground={GROUND_NIGHT} seed={41} />
          <Stars w={760} y0={30} y1={260} n={14} seed={303} />
          {([[560, 330, 0.38], [230, 345, 0.42], [700, 360, 0.45], [90, 400, 0.55], [470, 380, 0.5], [300, 440, 0.65], [610, 450, 0.7], [150, 560, 0.95], [640, 620, 1.05], [380, 700, 1.3]] as const).map(([x, y, s], i) => <Hearth key={i} x={x} y={y} s={s} />)}
        </g>
      );
    case "hearths-sky":
      return (
        <g>
          <Land w={760} h={360} y={330} sky={NIGHT_SKY} skyO={0.34} ground={GROUND_NIGHT} seed={42} />
          <Stars w={760} y0={24} y1={280} n={18} seed={304} />
          {[90, 250, 420, 560, 700].map((x, i) => <Hearth key={i} x={x} y={345} s={0.38} />)}
        </g>
      );
    case "hearths-ground":
      return (
        <g>
          <rect x={0} y={0} width={760} height={330} fill={GROUND_NIGHT} opacity={0.42} />
          {([[520, 80, 0.5], [260, 90, 0.55], [640, 180, 0.78], [130, 190, 0.8], [380, 290, 1.15]] as const).map(([x, y, s], i) => <Hearth key={i} x={x} y={y} s={s} />)}
        </g>
      );
    case "hearths-follow":
      return (
        <g>
          <Land w={760} h={760} y={240} sky={NIGHT_SKY} skyO={0.34} ground={GROUND_NIGHT} seed={43} />
          <Stars w={760} y0={24} y1={210} n={12} seed={305} />
          {([[720, 262, 0.36], [360, 280, 0.4], [110, 300, 0.45], [660, 305, 0.45], [480, 340, 0.5], [250, 385, 0.6], [560, 440, 0.7], [170, 510, 0.85], [600, 590, 1.05], [380, 700, 1.4]] as const).map(([x, y, s], i) => <Hearth key={i} x={x} y={y} s={s} />)}
        </g>
      );
    // ── ٥: الغراب يبحث في التراب (عند «التراب»: الرأس ينقر والتراب يتطاير) ──
    case "crow-page":
      return (
        <g>
          {/* الأفق في الثلث الأعلى والأرض تملأ الباقي: لا نصف فارغ في الصفحة */}
          <Land w={640} h={640} y={300} sky={MORNING} skyO={0.32} ground={GROUND_MORNING} seed={51} />
          <Dot x={96} y={470} q={1} r={12} />
          <Pit x={225} y={530} />
          <Dig x={372} y={556} s={1.1} seed={40} />
          <Crow x={450} y={570} s={1.25} q={1} pose="peck" bob={1} />
        </g>
      );
    case "sky-far":
      return <Land w={760} h={360} y={330} sky={MORNING} skyO={0.32} ground={GROUND_MORNING} seed={52} />;
    case "crow-dig":
      return (
        <g>
          <Land w={640} h={330} y={250} sky={MORNING} skyO={0.12} ground={GROUND_MORNING} seed={53} skyTop={150} />
          <Dot x={90} y={262} q={1} r={12} />
          <Pit x={225} y={268} />
          <Dig x={376} y={258} s={1.0} seed={40} />
          <Crow x={450} y={270} s={1.15} q={1} pose="peck" bob={1} />
        </g>
      );
    case "crow-close":
      return (
        <g>
          <Land w={640} h={640} y={560} sky={MORNING} skyO={0.22} ground={GROUND_MORNING} seed={54} />
          <Pit x={110} y={590} s={1.6} />
          <Dig x={250} y={548} s={2.0} seed={41} />
          <Crow x={385} y={560} s={2.2} q={1} pose="peck" bob={1} />
        </g>
      );
    // ── ٦: الخيط الأحمر وعقدته الأولى (c1-s2) ──
    case "thread-scene":
      return (
        <g>
          <Land w={760} h={600} y={410} sky={GROUND} skyO={0.18} ground={GROUND} seed={61} skyTop={150} />
          <Txt x={380} y={52} size={40} q={1} color={C.inkSoft}>{TITLE_1}</Txt>
          <Txt x={380} y={106} size={40} q={1} color={C.inkSoft}>{TITLE_2}</Txt>
          <path d="M660 160 C640 250 600 330 568 392" fill="none" stroke={C.inkSoft} strokeWidth={4} strokeDasharray="10 10" />
          <Thread x1={750} x2={10} y={410} p={1} knots={[{ x: 560, kind: "tied", q: 1, glow: 0.6, label: "١", lq: 1 }]} />
          <Write id="vb-tg-w" x={560} y={548} size={50} p={1} label="توبة" />
        </g>
      );
    case "thread-title":
      return (
        <g>
          <Txt x={380} y={70} size={44} q={1} color={C.inkSoft}>{TITLE_1}</Txt>
          <Txt x={380} y={130} size={44} q={1} color={C.inkSoft}>{TITLE_2}</Txt>
          <path d="M650 180 C630 260 590 330 568 380" fill="none" stroke={C.inkSoft} strokeWidth={4} strokeDasharray="10 10" />
        </g>
      );
    case "thread-knot":
      return (
        <g>
          <Land w={760} h={300} y={110} sky={GROUND} skyO={0.18} ground={GROUND} seed={62} skyTop={0} />
          <path d="M566 0 C564 40 562 70 561 96" fill="none" stroke={C.inkSoft} strokeWidth={4} strokeDasharray="10 10" />
          <Thread x1={750} x2={10} y={110} p={1} knots={[{ x: 560, kind: "tied", q: 1, glow: 0.6, label: "١", lq: 1 }]} />
          <Write id="vb-tk-w" x={560} y={252} size={48} p={1} label="توبة" />
        </g>
      );
    case "thread-close":
      return (
        <g>
          <Land w={700} h={760} y={460} sky={GROUND} skyO={0.18} ground={GROUND} seed={63} skyTop={120} />
          <Txt x={350} y={46} size={34} q={1} color={C.inkSoft}>{TITLE_1}</Txt>
          <Txt x={350} y={92} size={34} q={1} color={C.inkSoft}>{TITLE_2}</Txt>
          <path d="M560 130 C520 250 430 360 376 418" fill="none" stroke={C.inkSoft} strokeWidth={5} strokeDasharray="14 12" />
          <path d="M690 460 Q350 472 10 460" fill="none" stroke={C.ribbon} strokeWidth={11} strokeLinecap="round" />
          <path d="M690 460 Q350 472 10 460" fill="none" stroke="#8E1F17" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
          <circle cx={360} cy={466} r={78} fill={C.gold} opacity={0.3} />
          <g transform="translate(360 466) scale(2)"><Knot x={0} y={0} kind="tied" q={1} /></g>
          <Txt x={360} y={590} size={54} q={1} color={C.ink}>١</Txt>
          <Write id="vb-tc-w" x={360} y={712} size={84} p={1} label="توبة" />
        </g>
      );
    default:
      return null;
  }
};

// ───────────────────────── الترجمة العمودية (كـCaptionBar حرفًا) ─────────────────────────

const PortraitCaption: React.FC<{ text: string }> = ({ text }) => (
  <div data-caption-box="portrait" style={{ position: "absolute", left: PORTRAIT_TEXT.caption.left, right: PORTRAIT_TEXT.caption.right, bottom: PORTRAIT_TEXT.caption.bottom, display: "flex", justifyContent: "center" }}>
    <div style={{
      color: C.inkText, textShadow: CAPTION_SHADOW.light, background: "transparent", padding: "12px 26px",
      fontFamily: fontFamilies.body, fontWeight: 500, fontSize: VB_CAPTION.size, lineHeight: 1.5, textAlign: "center", direction: "rtl",
      maxWidth: PORTRAIT_TEXT.caption.maxWidth, boxSizing: "border-box",
    }}>{text}</div>
  </div>
);

// ───────────────────────── اللوحة ─────────────────────────

export type VerticalNotebookBoardProps = { scene: number; dir: VbDir };

export const VerticalNotebookBoard: React.FC<VerticalNotebookBoardProps> = ({ scene, dir }) => {
  useBrandFonts();
  const def = VB_SCENES.find((s) => s.scene === scene)!;
  const layout = vbLayout(scene, dir);
  const id = `vb${scene}${dir}`;
  return (
    <AbsoluteFill style={{ background: C.night, direction: "ltr" }}>
      <svg width={FW} height={FH} viewBox={`0 0 ${FW} ${FH}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <Defs id={id} />
        <Backdrop id={id} bg={layout.bg} tone={layout.tone} />
        {layout.items.map((p, i) => {
          const r = drawnRect(p);
          return <g key={i} transform={`translate(${r.left} ${r.top}) scale(${r.k})`}><Element el={p.el} /></g>;
        })}
      </svg>
      {/* D243 + D242/D246: بطاقة الآية العمودية نفسها التي في الإنتاج، كاملة ساكنة والراوي مستمر */}
      {def.verse ? <PortraitQuoteCard progress={0} quote={{ kind: "verse", text: def.verse.text, refKey: def.verse.key }} /> : null}
      <PortraitCaption text={captionAt(def.narration, def.at)} />
      {/* حدود المنطقة الآمنة للمراجعة وحدها */}
      <svg width={FW} height={FH} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
        <rect x={SAFE.left} y={SAFE.top} width={SAFE.right - SAFE.left} height={SAFE.bottom - SAFE.top} fill="none" stroke={C.ribbon} strokeWidth={2} strokeDasharray="10 8" opacity={0.35} />
      </svg>
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const VB_STILLS = VB_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, dir: b.dir } as VerticalNotebookBoardProps }));
