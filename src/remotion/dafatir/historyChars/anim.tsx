/**
 * الحركة في مشاهد «التاريخ بالشخصيات» (قالب «dafatir-history-characters»، D228: النماذج التي اختارها المالك).
 *
 * سياق واحد يعطي كل عنصر في اللوحة زمنه: `t` بالثواني (الزمن الفعّال الذي لا يتقدم في نوافذ السكون)، و`cue(مفتاح)` تقدّم
 * ظهور العنصر (٠…١) من لحظة نطق كلمته (القاعدة الثالثة: لا عنصر قبل كلمته). بلا سياق (صور الستوري بورد الثابتة) كل
 * العناصر ظاهرة كاملة والزمن صفر، فلا تتغير الصور المعتمدة.
 */
import React from "react";

/** cue(مفتاح): تقدّم ظهور العنصر من كلمته (٠٫٥٥ ث، تباطؤ في آخره)؛ cue(مفتاح، مدة): تقدّم خطي في المدة، يمر عليه
 *  صاحبه بمنحناه (الإيماءة بـ smoother في GESTURE_SEC) */
export type HcAnim = { live: boolean; t: number; cue: (key: string, dur?: number) => number };
const STILL: HcAnim = { live: false, t: 0, cue: () => 1 };
export const HcAnimContext = React.createContext<HcAnim>(STILL);
export const useHcAnim = () => React.useContext(HcAnimContext);

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
/** تقدّم عنصر بدأ عند `start` ثانية ويكتمل في `dur` */
export const progressAt = (t: number, start: number | null, dur = 0.55) => (start === null ? 0 : ease((t - start) / dur));
/** تقدّم خطي (٠…١) من `start` في `dur` */
export const linearAt = (t: number, start: number | null, dur: number) => (start === null ? 0 : Math.max(0, Math.min(1, (t - start) / dur)));
/** D274: الإيماءة (رفع الذراع، الإشارة، الصب) تنتقل في ~١ ث بمنحنى أنعم (بلا قفزة أول الحركة ولا توقف حاد آخرها) */
export const GESTURE_SEC = 1.05;
/** منحنى أنعم من smoothstep (المشتقتان الأولى والثانية صفر عند الطرفين) */
export const smoother = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));

/** يظهر العنصر عند كلمته: تلاشٍ وصعود قصير، ثم يبقى ثابتًا */
export const Reveal: React.FC<{ k: string; dy?: number; scale?: boolean; cx?: number; cy?: number; children: React.ReactNode }> = ({ k, dy = 16, scale, cx = 0, cy = 0, children }) => {
  const a = useHcAnim();
  const p = a.cue(k);
  if (p >= 1) return <>{children}</>;
  if (p <= 0) return null;
  const tr = scale ? `translate(${cx} ${cy}) scale(${0.85 + 0.15 * p}) translate(${-cx} ${-cy})` : `translate(0 ${(1 - p) * dy})`;
  return <g opacity={p} transform={tr}>{children}</g>;
};
