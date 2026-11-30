/**
 * المشهد المتحرك لقالب «dafatir-history-characters» (D228؛ النماذج التي اعتمدها المالك وحدها، shots.ts): اللوحة نفسها
 * (HistoryCharsBody) بزمن وكلمات: الشخصيات حاضرة من أول إطار، وكل عنصر وإيماءة عند كلمتها، والسفن تتأرجح والماء
 * والغبار يتحركان والماشي يمشي والواقف يتنفس، والكاميرا تقترب ببطء. الزمن لا يتقدم في نوافذ السكون (ذكر الله) فلا حركة فيها.
 *
 * D271: كلمة كل عنصر تُنقل إلى الزمن الفعّال نفسه الذي يتحرك به الرسم (effectiveTime)، فلا يتأخر عنصر بعد نافذة سكون
 * (كانت «إيجينا» تظهر متأخرة ~١ ث عن كلمتها). ونافذة السكون لذكر الله وحده: «ربه/ربك/ربنا» داخل كلمة أخرى («للضربة»)
 * ليست ذكرًا. والترجمة شريط «دفاتر الزمن» 001 نفسه (SceneShell، المقاس والمزج المتكيف)، من صوت الراوي إن وُجد وإلا بتوقيت مقدَّر.
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { anchorAt, effectiveTime, sceneWords, stillWindows, type TimedWord } from "../../three/anchors";
import { normalizeArabic } from "../../../script/quranMeta";
import type { SceneBase } from "../../scenes/types";
import { SceneShell } from "../../scenes/SceneShell";
import { C } from "../horizon/kit";
import { HistoryCharsBody } from "./HistoryCharsBoard";
import { HcAnimContext, linearAt, progressAt } from "./anim";
import { HC_SHOTS, hcShot } from "./shots";

export type HistoryCharsShotProps = SceneBase & { shot?: string };

/** «رب» في وسط كلمة ليست ذكرًا («للضربة» فيها «ربه»): تُستبعد من نوافذ السكون في هذا القالب وحده */
const RAB_ONLY = /ربنا|ربه|ربك/;
const TRULY_SACRED = /الله|لله|سبحانه|تعالي|تعالى|^(?:[وفبل]|ول|فل|وب|فب)?رب(?:نا|ه|ك)/;
export const isFalseSacred = (w: string) => { const n = normalizeArabic(w).replace(/[،,.:؛؟!«»"()]/g, ""); return RAB_ONLY.test(n) && !TRULY_SACRED.test(n); };
export const hcStillWindows = (narration: string, words: TimedWord[]) =>
  stillWindows(narration, words.map((x) => (isFalseSacred(x.w) ? { ...x, w: "—" } : x)), true);
/** بداية كل عنصر بالزمن الفعّال (الزمن الذي يتحرك به الرسم) */
export const hcCueStarts = (cues: Record<string, string>, words: TimedWord[], still: ReturnType<typeof stillWindows>) =>
  Object.fromEntries(Object.entries(cues).map(([k, w]) => { const s = anchorAt(words, w); return [k, s === null ? null : effectiveTime(s, still)]; }));

export const HistoryCharsShot: React.FC<HistoryCharsShotProps> = (props) => {
  useBrandFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const shot = hcShot(props.shot);
  const narration = props.narration ?? "";
  const words = React.useMemo(() => sceneWords(narration, props.narrationTimings, fps, durationInFrames), [narration, props.narrationTimings, fps, durationInFrames]);
  const still = React.useMemo(() => hcStillWindows(narration, words), [narration, words]);
  const t = frame / fps, dur = durationInFrames / fps;
  const te = effectiveTime(t, still);
  const starts = React.useMemo(() => hcCueStarts(shot.cues, words, still), [shot, words, still]);
  // عنصر لم تُوجد كلمته لا يظهر (الفراغ أفضل من عنصر خاطئ)
  const anim = React.useMemo(() => ({ live: true, t: te, cue: (k: string, d?: number) => (k in starts ? (d ? linearAt(te, starts[k]!, d) : progressAt(te, starts[k]!)) : 1) }), [te, starts]);
  // الكاميرا: اقتراب بطيء مستمر (٦٪ على المشهد) مع انزياح خفيف، ولا تتقدم في السكون
  const endE = Math.max(1, effectiveTime(dur, still));
  const k = te / endE;
  const zoom = 1 + 0.06 * k;
  const panX = -18 * Math.sin(k * Math.PI * 0.9), panY = -8 * k;
  const portrait = props.orientation === "portrait";
  return (
    <SceneShell {...props} eyebrow={undefined} motif={false} watermark={false} background={C.night} durationInFrames={durationInFrames} exitFrames={0} frameless captionVariant="adaptive">
      <AbsoluteFill style={{ background: C.night }}>
        <HcAnimContext.Provider value={anim}>
          <svg width={width} height={height} viewBox={portrait ? "420 0 1080 1920" : "0 0 1920 1080"} preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0 }}>
            <g transform={`translate(${960 + panX} ${540 + panY}) scale(${zoom.toFixed(4)}) translate(-960 -540)`}>
              <HistoryCharsBody scene={shot.scene} variant={shot.variant} uid={`hcs${shot.id.replace("-", "")}`} />
            </g>
          </svg>
        </HcAnimContext.Provider>
      </AbsoluteFill>
    </SceneShell>
  );
};

export const historyCharsShotSample: Omit<HistoryCharsShotProps, "themeId" | "orientation"> = {
  shot: HC_SHOTS[0]!.id,
  narration: "حين أراد هيرودوت أن يحكي كيف بدأ القتال في سالاميس، وجد للضربة الأولى روايتين.",
};
export const historyCharsShotSampleEn = historyCharsShotSample;
export const historyCharsShotSeconds = 8;
