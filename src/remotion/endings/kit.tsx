/**
 * D276 (مقترح): أدوات مشتركة للوحات «نهايات القنوات» — الأماكن الفارغة لعناصر يوتيوب، وعلامة +، والقوس، والمنطقة
 * الآمنة للشورت. للوحات الستوري بورد وحدها (صور ثابتة)، لا قالب إنتاج.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { SHORTS_SAFE_AREA, PORTRAIT_FRAME } from "../safeArea";
import { END_SLOTS, REMINDER_BOX, type EndVariant } from "./boards";

export const RTL: React.CSSProperties = { direction: "rtl" };

/** المنطقة الآمنة للشورت (D243): كل نص البطاقة داخلها */
export const ShortSafe: React.FC<{ children: React.ReactNode; gap?: number }> = ({ children, gap = 56 }) => (
  <div style={{
    position: "absolute", left: SHORTS_SAFE_AREA.left, top: SHORTS_SAFE_AREA.top,
    width: PORTRAIT_FRAME.width - SHORTS_SAFE_AREA.left - SHORTS_SAFE_AREA.right,
    height: PORTRAIT_FRAME.height - SHORTS_SAFE_AREA.top - SHORTS_SAFE_AREA.bottom,
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap, textAlign: "center", ...RTL,
  }}>{children}</div>
);

export type SlotStyle = { stroke: string; fill: string; fillOpacity: number; radius: number; width?: number; dash?: string; shadow?: string };

/** مكانا عنصري يوتيوب (فارغان عمدًا): يضع يوتيوب الفيديو التالي ودائرة الاشتراك فوقهما تمامًا */
export const EndSlots: React.FC<{ variant: EndVariant; video: SlotStyle; sub: SlotStyle; videoExtra?: React.ReactNode }> = ({ variant, video, sub, videoExtra }) => {
  const { video: v, subscribe: s } = END_SLOTS[variant];
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <rect x={v.x} y={v.y} width={v.w} height={v.h} rx={video.radius} fill={video.fill} fillOpacity={video.fillOpacity}
          stroke={video.stroke} strokeWidth={video.width ?? 3} strokeDasharray={video.dash} style={video.shadow ? { filter: video.shadow } : undefined} />
        <circle cx={s.cx} cy={s.cy} r={s.d / 2} fill={sub.fill} fillOpacity={sub.fillOpacity} stroke={sub.stroke} strokeWidth={sub.width ?? 3}
          strokeDasharray={sub.dash} style={sub.shadow ? { filter: sub.shadow } : undefined} />
      </svg>
      {videoExtra}
    </AbsoluteFill>
  );
};

/** مربع نص في الإطار الأفقي (بإحداثيات مطلقة) */
export const Box: React.FC<{ x: number; y: number; w: number; h: number; children: React.ReactNode; align?: "center" | "flex-start" | "flex-end"; gap?: number }> = ({ x, y, w, h, children, align = "center", gap = 28 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", flexDirection: "column", alignItems: align, justifyContent: "center", gap, textAlign: align === "center" ? "center" : "right", ...RTL }}>{children}</div>
);

/** مكان النص في ختام الحلقة لكل نموذج (لا يتقاطع مع أماكن عناصر يوتيوب؛ الاختبار يفحصه) */
export const CLOSING_TEXT: Record<EndVariant, { x: number; y: number; w: number; h: number; align: "center" | "flex-start" }> = {
  a: { x: 260, y: 110, w: 1400, h: 400, align: "center" },
  b: { x: 980, y: 140, w: 844, h: 800, align: "flex-start" },
  c: { x: 260, y: 706, w: 1400, h: 278, align: "center" },
};

/**
 * D280: باب «بالإسلام» في الختام «ج»: قوس نصف دائرة (المركز على خط النابض) يحتوي مستطيل الحلقة التالية بهامش ٢٤ على الأقل
 * (ملاحظة المالك: كان القوس يقطع جانبي المستطيل). x,y أعلى القوس، وw عرضه، وh من أعلاه إلى قاعدته.
 */
export const BAL_ARCH = { x: 432, y: 50, w: 880, h: 640 } as const;

/** علامة + في دائرة */
export const PlusBadge: React.FC<{ cx: number; cy: number; r: number; fill: string; ink: string; ring?: string }> = ({ cx, cy, r, fill, ink, ring }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={fill} stroke={ring} strokeWidth={ring ? r * 0.16 : 0} />
    <path d={`M${cx - r * 0.48} ${cy} H${cx + r * 0.48} M${cx} ${cy - r * 0.48} V${cy + r * 0.48}`} stroke={ink} strokeWidth={r * 0.24} strokeLinecap="round" />
  </g>
);

/** قوس محراب/باب مفتوح من الأسفل */
export const archPath = (x: number, y: number, w: number, h: number) => {
  const r = w / 2;
  return `M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h}`;
};

/** مكان أيقونة التذكير */
export const ReminderSpot: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: REMINDER_BOX.x, top: REMINDER_BOX.y, height: REMINDER_BOX.h, maxWidth: REMINDER_BOX.maxW, display: "flex", alignItems: "center", ...RTL }}>{children}</div>
);
