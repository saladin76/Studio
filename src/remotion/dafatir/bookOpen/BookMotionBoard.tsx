/**
 * لوحات «الدفتر بيتفتح» (boards.ts، D288): صورة ثابتة لكل نموذج للمراجعة وحدها، لا قالب إنتاج.
 * أعلى الصورة اللحظة الأهم من الحركة بحجم كبير، وتحتها شريط بأربع لحظات (البداية ← النهاية، من اليمين) بأزمنتها.
 * الدفتر نفسه في كل النماذج: «دفتر الأفق» (الكعب ساعة رملية ذهبية، والغروب على الصفحتين، وشريط التاريخ الأحمر)، والعناوين بالأميري.
 * لا شخصيات ولا أيدٍ (الشريط يرتفع وحده).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { C, Defs, FlipLeaf, GUTTER, LEFT_PAGE, PAGE_BOT, PAGE_TOP, Page, PageStack, RIGHT_PAGE, Spine, Tag, mix } from "../horizon/kit";
import { BO_BOARDS, BO_MOTION_AR, BO_SAMPLE, BO_SECONDS, BO_VARIANT_AR, type BoMotion, type BoVariant } from "./boards";

const AMIRI = "'Amiri', serif", TAJ = "'Tajawal', sans-serif";
const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n: number | string) => String(n).replace(/\d/g, (d) => AR[+d]!);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** تقدّم خطي بين a وb (0..1) */
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);

const HORIZON_Y = 600;

/** الغلاف (كتاب عربي: على اليمين، وينقلب فوق الكعب إلى اليسار). p=0 مغلق، p=1 مفتوح. عليه اسم الحلقة بالأميري */
const COVER = `M956 ${PAGE_TOP + 6} C1120 ${PAGE_TOP - 22} 1530 ${PAGE_TOP - 28} 1790 ${PAGE_TOP - 6} V${PAGE_BOT + 10} C1530 ${PAGE_BOT - 8} 1120 ${PAGE_BOT - 4} 956 ${PAGE_BOT + 24} Z`;
const Cover: React.FC<{ p: number; ribbonTail?: number }> = ({ p, ribbonTail = 0 }) => {
  if (p >= 1) return null;
  const sx = Math.cos(Math.PI * p);
  const sxSafe = Math.abs(sx) < 0.01 ? 0.01 * Math.sign(sx || 1) : sx;
  const lift = Math.sin(Math.PI * p);
  return (
    <g>
      <path d={sx > 0 ? RIGHT_PAGE : LEFT_PAGE} fill="#2B1E14" opacity={0.25 * lift} />
      <g transform={`translate(${GUTTER} ${PAGE_TOP}) skewY(${-4 * lift * Math.sign(sx || 1)}) scale(${sxSafe} 1) translate(${-GUTTER} ${-PAGE_TOP})`}>
        {sx > 0 ? (
          <g>
            <path d={COVER} fill="#5A3A26" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
            <path d={`M1010 ${PAGE_TOP + 40} H1740 V${PAGE_BOT - 30} H1010 Z`} fill="none" stroke={C.gold} strokeWidth={3} opacity={0.75} />
            <path d={`M1024 ${PAGE_TOP + 54} H1726 V${PAGE_BOT - 44} H1024 Z`} fill="none" stroke={C.gold} strokeWidth={1.5} opacity={0.5} />
            {/* شمس صغيرة وأفق ذهبي فوق الاسم (الشعار) */}
            <path d={`M1300 400 A75 75 0 0 1 1450 400 Z`} fill={C.gold} opacity={0.85} />
            <path d="M1220 400 H1530" stroke={C.gold} strokeWidth={4} strokeLinecap="round" />
            <text x={1375} y={520} textAnchor="middle" direction="rtl" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 70, fill: C.sand }}>{BO_SAMPLE.cover}</text>
            <path d="M1290 560 H1460" stroke={C.gold} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
            <path d="M1596 46 H1640 V250 L1618 230 L1596 250 Z" fill={C.ribbon} />
            <path d={COVER} fill="#FFF6E0" opacity={0.12 * lift} />
          </g>
        ) : (
          <path d={COVER} fill="#EAD9B5" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
        )}
        <path d={COVER} fill="#2B1E14" opacity={0.3 * (1 - Math.abs(sx))} />
      </g>
      {ribbonTail > 0 ? <path d={`M1390 ${PAGE_BOT + 14} C1395 ${PAGE_BOT + 40 * ribbonTail} 1405 ${PAGE_BOT + 70 * ribbonTail} 1398 ${PAGE_BOT + 96 * ribbonTail} L1420 ${PAGE_BOT + 84 * ribbonTail} L1418 ${PAGE_BOT + 12} Z`} fill={C.ribbon} stroke={C.ink} strokeWidth={2} /> : null}
    </g>
  );
};

/** الغروب على الصفحتين: الشمس عند الكعب فوق خط الأفق بعلامات القرون. sun: 0 غائبة ← 1 كاملة؛ set: غروبها تحت الأفق */
const Sunset: React.FC<{ uid: string; sun: number; line: number; set?: number; glow?: number }> = ({ uid, sun, line, set = 0, glow = 0 }) => {
  const r = 150;
  const cy = HORIZON_Y + (1 - sun) * r * 1.1 + set * r * 1.15;
  return (
    <g>
      <defs>
        <clipPath id={`${uid}-sky`}><rect x={150} y={PAGE_TOP} width={1620} height={HORIZON_Y - PAGE_TOP} /></clipPath>
        <radialGradient id={`${uid}-glow`} cx="0.5" cy="1" r="0.8">
          <stop offset="0" stopColor={C.ember} stopOpacity={0.45} />
          <stop offset="1" stopColor={C.ember} stopOpacity={0} />
        </radialGradient>
      </defs>
      {glow > 0 ? <rect x={150} y={PAGE_TOP} width={1620} height={HORIZON_Y - PAGE_TOP} fill={`url(#${uid}-glow)`} opacity={glow} /> : null}
      <g clipPath={`url(#${uid}-sky)`}>
        {sun > 0 ? (
          <g opacity={Math.min(1, sun * 1.6)}>
            {Array.from({ length: 9 }, (_, i) => {
              const a = Math.PI * (0.1 + (0.8 * i) / 8);
              return <path key={i} d={`M${GUTTER + Math.cos(a) * (r + 24)} ${cy - Math.sin(a) * (r + 24)} L${GUTTER + Math.cos(a) * (r + 70)} ${cy - Math.sin(a) * (r + 70)}`} stroke={C.ember} strokeWidth={6} strokeLinecap="round" opacity={0.75 * (1 - set)} />;
            })}
            <circle cx={GUTTER} cy={cy} r={r} fill={C.ember} stroke={C.ink} strokeWidth={4} />
          </g>
        ) : null}
      </g>
      {line > 0 ? (
        <g>
          <path d={`M${GUTTER - 760 * line} ${HORIZON_Y} H${GUTTER + 760 * line}`} stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
          {Array.from({ length: 9 }, (_, i) => {
            const x = GUTTER - 640 + i * 160;
            return Math.abs(x - GUTTER) <= 760 * line ? <path key={i} d={`M${x} ${HORIZON_Y - 14} V${HORIZON_Y + 14}`} stroke={C.ink} strokeWidth={3} /> : null;
          })}
        </g>
      ) : null}
    </g>
  );
};

/** شريط التاريخ الأحمر (عنصر الهوية) */
const Ribbon: React.FC<{ x: number; y: number; h?: number; o?: number }> = ({ x, y, h = 200, o = 1 }) => (
  <g opacity={o}>
    <path d={`M${x - 30} ${y} H${x + 30} V${y + h} L${x} ${y + h - 26} L${x - 30} ${y + h} Z`} fill={C.ribbon} stroke={C.ink} strokeWidth={2} />
  </g>
);

/** صفحة عنوان الفقرة (الصفحة اليمنى): العنوان بالأميري يُكتب بنسبة w، وشريط صغير وزخرفة */
const SectionPage: React.FC<{ uid: string; w: number }> = ({ uid, w }) => (
  <g>
    <defs><clipPath id={`${uid}-wr`}><rect x={mix(1720, 1000, w)} y={300} width={760} height={200} /></clipPath></defs>
    <text x={1365} y={430} textAnchor="middle" direction="rtl" clipPath={`url(#${uid}-wr)`} style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 62, fill: C.inkText }}>{BO_SAMPLE.section}</text>
    <path d={`M${1365 - 160 * w} 480 H${1365 + 160 * w}`} stroke={C.gold} strokeWidth={4} strokeLinecap="round" />
    <Ribbon x={1700} y={PAGE_TOP - 6} h={150} />
  </g>
);

/** صفحة الفقرة السابقة (حبر باهت يدل على مشهد انتهى): خطوط ورسمة صغيرة */
const OldPage: React.FC<{ side: "r" | "l" }> = ({ side }) => {
  const x0 = side === "r" ? 1040 : 230;
  return (
    <g opacity={0.55}>
      <path d={`M${x0 + 120} 520 C${x0 + 220} 470 ${x0 + 380} 470 ${x0 + 480} 520 L${x0 + 520} 560 H${x0 + 80} Z`} fill="none" stroke={C.ink} strokeWidth={4} />
      <path d={`M${x0 + 300} 470 V360 L${x0 + 400} 440`} fill="none" stroke={C.ink} strokeWidth={4} />
      {[640, 700, 760].map((y, i) => <path key={y} d={`M${x0 + 60} ${y} H${x0 + 620 - i * 90}`} stroke={C.inkSoft} strokeWidth={3} strokeLinecap="round" />)}
    </g>
  );
};

/** غسق خلف الدفتر */
const DuskRect: React.FC<{ uid: string; dark?: number }> = ({ uid, dark = 0 }) => (
  <g>
    <defs>
      <linearGradient id={`${uid}-dusk`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={C.night} />
        <stop offset="0.38" stopColor="#1A1424" />
        <stop offset="0.72" stopColor={C.dusk} />
        <stop offset="1" stopColor="#4A2A44" />
      </linearGradient>
    </defs>
    <rect width={1920} height={1080} fill={`url(#${uid}-dusk)`} />
    {dark > 0 ? <rect width={1920} height={1080} fill={C.night} opacity={dark} /> : null}
  </g>
);

/** الدفتر المفتوح بمحتوى الصفحتين */
const Spread: React.FC<{ uid: string; L?: React.ReactNode; R?: React.ReactNode; left?: number }> = ({ uid, L, R, left = 1 }) => (
  <g>
    <ellipse cx={960} cy={PAGE_BOT + 30} rx={860} ry={40} fill="#000" opacity={0.35} />
    {left > 0 ? <g opacity={left}><Page id={uid} side="l">{L}</Page></g> : null}
    <Page id={uid} side="r">{R}</Page>
    <PageStack />
  </g>
);

/** لحظة واحدة من الحركة (p من 0 إلى 1) بإحداثيات 1920×1080 */
export const BookMoment: React.FC<{ uid: string; motion: BoMotion; variant: BoVariant; p: number; caption?: boolean }> = ({ uid, motion, variant, p, caption }) => {
  let body: React.ReactNode = null;
  let dark = 0;
  if (motion === 1) {
    if (variant === "a") {
      const open = smooth(seg(p, 0.1, 0.62));
      const shift = (1 - smooth(seg(p, 0.05, 0.6))) * -405;
      const sun = smooth(seg(p, 0.5, 0.85));
      const zoom = 1 + 0.12 * smooth(seg(p, 0.8, 1));
      body = (
        <g transform={`translate(${960 + shift} 540) scale(${zoom}) translate(-960 -540)`}>
          <Spread uid={uid} left={open > 0.5 ? 1 : 0} />
          {/* الغروب يُرسم على الصفحتين معًا فوق الورق */}
          {open > 0.5 ? <Sunset uid={uid} sun={sun} line={smooth(seg(p, 0.55, 0.8))} /> : null}
          <Spine />
          <Cover p={open} />
        </g>
      );
    } else if (variant === "b") {
      const pull = smooth(seg(p, 0, 0.3));
      const open = smooth(seg(p, 0.15, 0.45));
      const shift = (1 - smooth(seg(p, 0.1, 0.45))) * -405;
      const sun = smooth(seg(p, 0.78, 1));
      const flips = [0.35, 0.47, 0.59].map((a) => seg(p, a, a + 0.22));
      body = (
        <g transform={`translate(${shift} 0)`}>
          <Spread uid={uid} left={open > 0.5 ? 1 : 0} />
          {open > 0.5 ? <Sunset uid={uid} sun={sun} line={smooth(seg(p, 0.8, 1))} /> : null}
          {flips.map((f, i) => <FlipLeaf key={i} id={`${uid}-f${i}`} p={f} front={<OldPage side="r" />} />)}
          <Spine />
          <Cover p={open} />
          {/* الشريط: يرتفع من أسفل الدفتر ثم يستقر في الكعب */}
          {p < 0.85 ? <Ribbon x={open > 0.5 ? 975 : 1390} y={PAGE_BOT - 120 - pull * 360} h={260} /> : <Ribbon x={GUTTER + 16} y={PAGE_TOP - 6} h={180} />}
        </g>
      );
    } else {
      dark = 0.78 * (1 - smooth(seg(p, 0.1, 0.75)));
      const open = smooth(seg(p, 0.12, 0.6));
      const shift = (1 - smooth(seg(p, 0.08, 0.55))) * -405;
      const sun = smooth(seg(p, 0.4, 0.9));
      const toLogo = smooth(seg(p, 0.85, 1));
      body = (
        <g transform={`translate(${shift} 0)`}>
          <Spread uid={uid} left={open > 0.5 ? 1 : 0} />
          {open > 0.5 ? <Sunset uid={uid} sun={sun * (1 - 0.4 * toLogo)} line={smooth(seg(p, 0.5, 0.8))} glow={sun * (1 - toLogo)} /> : null}
          {/* خيط الضوء على حافة الصفحات وهو مغلق */}
          {open < 0.5 ? <path d={`M1782 ${PAGE_TOP + 10} V${PAGE_BOT - 4}`} stroke={C.sand} strokeWidth={6} opacity={0.9 * (1 - open * 2)} /> : null}
          <g style={{ filter: open > 0.3 ? `drop-shadow(0 0 ${24 * sun}px ${C.sand})` : undefined }}><Spine /></g>
          <Cover p={open} />
        </g>
      );
    }
  } else if (motion === 2) {
    const L = <OldPage side="l" />;
    if (variant === "a") {
      const f = seg(p, 0.05, 0.75);
      body = (
        <g>
          <Spread uid={uid} L={L} R={<SectionPage uid={uid} w={smooth(seg(p, 0.45, 1))} />} />
          <FlipLeaf id={`${uid}-flip`} p={f} front={<OldPage side="r" />} />
          <Spine />
        </g>
      );
    } else if (variant === "b") {
      const curl = smooth(seg(p, 0, 0.45)) * (1 - seg(p, 0.5, 0.55));
      const f = seg(p, 0.5, 0.92);
      const c = 330 * curl;
      body = (
        <g>
          <Spread uid={uid} L={L} R={<g>{f > 0 || p > 0.92 ? <SectionPage uid={uid} w={smooth(seg(p, 0.55, 1))} /> : null}{f <= 0 && p <= 0.92 ? <OldPage side="r" /> : null}</g>} />
          {curl > 0 && f <= 0 ? (
            <g>
              {/* ما تحت الزاوية المنثنية: أول العنوان الجديد */}
              <clipPath id={`${uid}-corner`}><path d={`M1770 ${PAGE_BOT - 6 - c} L1770 ${PAGE_BOT - 6} L${1770 - c} ${PAGE_BOT - 6} Z`} /></clipPath>
              <g clipPath={`url(#${uid}-corner)`}>
                <rect x={1300} y={500} width={480} height={460} fill={C.page} />
                <text x={1700} y={PAGE_BOT - 40} textAnchor="end" direction="rtl" style={{ fontFamily: AMIRI, fontWeight: 700, fontSize: 56, fill: C.inkText }}>{BO_SAMPLE.section}</text>
              </g>
              <path d={`M1770 ${PAGE_BOT - 6 - c} L${1770 - c} ${PAGE_BOT - 6} L${1770 - c * 0.92} ${PAGE_BOT - 6 - c * 0.92} Z`} fill="#E6D3B0" stroke={C.ink} strokeWidth={3} />
              <path d={`M1770 ${PAGE_BOT - 6 - c} L${1770 - c} ${PAGE_BOT - 6}`} stroke="#2B1E14" strokeWidth={10} opacity={0.12} />
            </g>
          ) : null}
          <FlipLeaf id={`${uid}-flip`} p={f} front={<OldPage side="r" />} />
          <Spine />
        </g>
      );
    } else {
      const flips = [0, 0.14, 0.28, 0.42].map((a) => seg(p, a, a + 0.36));
      const drop = smooth(seg(p, 0.78, 1));
      body = (
        <g>
          <Spread uid={uid} L={L} R={<SectionPage uid={uid} w={smooth(seg(p, 0.7, 1))} />} />
          {flips.map((f, i) => <FlipLeaf key={i} id={`${uid}-f${i}`} p={f} front={<g opacity={0.5}><OldPage side="r" /></g>} />)}
          <Spine />
          {drop > 0 ? <Ribbon x={GUTTER + 18} y={PAGE_TOP - 220 + 214 * drop} h={200} /> : null}
        </g>
      );
    }
  } else {
    if (variant === "a") {
      const close = smooth(seg(p, 0.05, 0.75));
      const shrink = 1 - 0.14 * smooth(seg(p, 0.7, 1));
      const shift = smooth(seg(p, 0.6, 1)) * -405;
      body = (
        <g transform={`translate(${960 + shift} 540) scale(${shrink}) translate(-960 -540)`}>
          <Spread uid={uid} left={close < 0.5 ? 1 : 0} L={<OldPage side="l" />} R={<OldPage side="r" />} />
          {close < 0.5 ? <Sunset uid={uid} sun={0.85} line={1} /> : null}
          <Spine />
          <Cover p={1 - close} ribbonTail={smooth(seg(p, 0.7, 1))} />
        </g>
      );
    } else if (variant === "b") {
      const set = smooth(seg(p, 0, 0.5));
      const close = smooth(seg(p, 0.5, 0.95));
      const sand = seg(p, 0, 0.9);
      body = (
        <g transform={`translate(${smooth(seg(p, 0.6, 1)) * -405} 0)`}>
          <Spread uid={uid} left={close < 0.5 ? 1 : 0} />
          {close < 0.5 ? <Sunset uid={uid} sun={1} set={set} line={1} /> : null}
          {close < 0.5 ? <rect x={150} y={PAGE_TOP} width={1620} height={PAGE_BOT - PAGE_TOP} fill={C.dusk} opacity={0.22 * set} /> : null}
          <Spine />
          {/* رمل ينساب في الساعة الرملية */}
          <path d={`M960 ${510 - 40 * (1 - sand)} V${510 + 60 * sand}`} stroke={C.sand} strokeWidth={4} strokeDasharray="6 8" opacity={0.9} />
          <path d={`M948 ${PAGE_BOT - 8} L960 ${PAGE_BOT - 8 - 120 * sand} L972 ${PAGE_BOT - 8} Z`} fill={C.sand} opacity={0.9} />
          <Cover p={1 - close} ribbonTail={close} />
        </g>
      );
    } else {
      const close = smooth(seg(p, 0, 0.45));
      const move = smooth(seg(p, 0.45, 1));
      const s = mix(1, 0.36, move);
      // الدفتر المغلق مركزه (١٣٧٣، ٥١٠) في العالم: يبدأ في وسط الشاشة وينتهي أعلى اليمين (١٥٨٠، ٣٠٠) صغيرًا
      const tx = mix(-413, 1580 - 960 - 413 * 0.36, move);
      const ty = mix(0, 300 - 540 + 30 * 0.36, move);
      const slots = smooth(seg(p, 0.7, 1));
      body = (
        <g>
          {/* أماكن عناصر شاشة النهاية (D280) تظهر بعده — مكانها وحده، لا تصميمها */}
          {slots > 0 ? (
            <g opacity={slots}>
              <rect x={260} y={560} width={760} height={428} rx={18} fill="none" stroke={C.sand} strokeWidth={4} strokeDasharray="18 14" opacity={0.7} />
              <text x={640} y={790} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 32, fill: C.sand }}>مكان الفيديو المقترح</text>
              <circle cx={1360} cy={774} r={150} fill="none" stroke={C.sand} strokeWidth={4} strokeDasharray="18 14" opacity={0.7} />
              <text x={1360} y={786} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 30, fill: C.sand }}>زر الاشتراك</text>
            </g>
          ) : null}
          <g transform={`translate(${tx} ${ty}) translate(960 540) scale(${s}) translate(-960 -540)`}>
            <Spread uid={uid} left={close < 0.5 ? 1 : 0} L={<OldPage side="l" />} R={<OldPage side="r" />} />
            {close < 0.5 ? <Sunset uid={uid} sun={0.85} line={1} /> : null}
            <Spine />
            <Cover p={1 - close} ribbonTail={close} />
          </g>
        </g>
      );
    }
  }
  return (
    <g>
      <Defs id={uid} />
      <DuskRect uid={uid} />
      {body}
      {dark > 0 ? <rect width={1920} height={1080} fill={C.night} opacity={dark} /> : null}
      {caption ? (
        <g>
          <rect x={360} y={968} width={1200} height={70} rx={14} fill="rgba(13,10,20,0.55)" />
          <text x={960} y={1014} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 30, fill: C.page }}>{BO_SAMPLE.hook}</text>
        </g>
      ) : null}
    </g>
  );
};

export type BookMotionProps = { scene: BoMotion; variant: BoVariant };

export const BookMotionBoard: React.FC<BookMotionProps> = ({ scene, variant }) => {
  useBrandFonts();
  const def = BO_BOARDS.find((x) => x.scene === scene && x.variant === variant)!;
  const uid = `bo${scene}${variant}`;
  const big = 0.74, small = 0.18, gap = 34;
  const bigX = (1920 - 1920 * big) / 2, bigY = 18;
  const strip = [0, 1 / 3, 2 / 3, 1];
  const stripW = 4 * 1920 * small + 3 * gap;
  const sx0 = (1920 - stripW) / 2, sy = 840;
  const secs = BO_SECONDS[scene];
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(${bigX} ${bigY}) scale(${big})`}>
          <BookMoment uid={`${uid}-k`} motion={scene} variant={variant} p={def.key} caption={scene === 1} />
        </g>
        <rect x={bigX} y={bigY} width={1920 * big} height={1080 * big} fill="none" stroke={C.gold} strokeWidth={2} opacity={0.5} />
        {strip.map((p, i) => {
          // من اليمين إلى اليسار (البداية يمينًا)
          const x = sx0 + (3 - i) * (1920 * small + gap);
          return (
            <g key={i}>
              <g transform={`translate(${x} ${sy}) scale(${small})`}>
                <BookMoment uid={`${uid}-s${i}`} motion={scene} variant={variant} p={p} />
              </g>
              <rect x={x} y={sy} width={1920 * small} height={1080 * small} fill="none" stroke={C.gold} strokeWidth={1.5} opacity={0.5} />
              <text x={x + (1920 * small) / 2} y={sy + 1080 * small + 28} textAnchor="middle" direction="rtl" style={{ fontFamily: TAJ, fontWeight: 500, fontSize: 22, fill: C.parchment }}>{ar((p * secs).toFixed(p === 0 || p === 1 ? 0 : 1))} ث</text>
              {i < 3 ? <path d={`M${x - 8} ${sy + (1080 * small) / 2} L${x - gap + 10} ${sy + (1080 * small) / 2}`} stroke={C.gold} strokeWidth={2} markerEnd="" opacity={0.6} /> : null}
            </g>
          );
        })}
      </svg>
      <Tag text={`${BO_MOTION_AR[scene]} — نموذج ${BO_VARIANT_AR[variant]} (حوالي ${ar(secs)} ث)`} corner="tl" />
    </AbsoluteFill>
  );
};

export const BO_STILLS = BO_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as BookMotionProps }));
