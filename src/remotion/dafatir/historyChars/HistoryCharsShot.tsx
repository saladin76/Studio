/**
 * المشهد المتحرك لقالب «dafatir-history-characters» (D228؛ النماذج التي اعتمدها المالك وحدها، shots.ts): اللوحة نفسها
 * (HistoryCharsBody) بزمن وكلمات: كل عنصر يظهر عند كلمته، والسفن تتأرجح والماء والغبار يتحركان والماشي يمشي والواقف
 * يتنفس، والكاميرا تقترب ببطء نحو ما يُذكر الآن. الزمن لا يتقدم في نوافذ السكون (ذكر الله) فلا حركة فيها.
 * والترجمة جملة جملة على الشاشة (من صوت الراوي إن وُجد، وإلا بتوقيت مقدَّر من النص).
 */
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { useBrandFonts } from "../../useBrandFonts";
import { anchorAt, captionLine, effectiveTime, sceneWords, stillWindows } from "../../three/anchors";
import type { SceneBase } from "../../scenes/types";
import { C, Caption } from "../horizon/kit";
import { HistoryCharsBody } from "./HistoryCharsBoard";
import { HcAnimContext, progressAt } from "./anim";
import { HC_SHOTS, hcShot } from "./shots";

export type HistoryCharsShotProps = SceneBase & { shot?: string };

export const HistoryCharsShot: React.FC<HistoryCharsShotProps> = (props) => {
  useBrandFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const shot = hcShot(props.shot);
  const narration = props.narration ?? "";
  const words = React.useMemo(() => sceneWords(narration, props.narrationTimings, fps, durationInFrames), [narration, props.narrationTimings, fps, durationInFrames]);
  const still = React.useMemo(() => stillWindows(narration, words, true), [narration, words]);
  const t = frame / fps, dur = durationInFrames / fps;
  const te = effectiveTime(t, still);
  const starts = React.useMemo(() => Object.fromEntries(Object.entries(shot.cues).map(([k, w]) => [k, anchorAt(words, w)])), [shot, words]);
  const anim = React.useMemo(() => ({ live: true, t: te, cue: (k: string) => progressAt(te, k in starts ? starts[k]! : 0) }), [te, starts]);
  // الكاميرا: اقتراب بطيء مستمر (٦٪ على المشهد) مع انزياح خفيف، ولا تتقدم في السكون
  const endE = Math.max(1, effectiveTime(dur, still));
  const k = te / endE;
  const zoom = 1 + 0.06 * k;
  const panX = -18 * Math.sin(k * Math.PI * 0.9), panY = -8 * k;
  const line = props.captions === false || !words.length ? null : captionLine(narration, words, t);
  const portrait = props.orientation === "portrait";
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <HcAnimContext.Provider value={anim}>
        <svg width={width} height={height} viewBox={portrait ? "420 0 1080 1920" : "0 0 1920 1080"} preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0 }}>
          <g transform={`translate(${960 + panX} ${540 + panY}) scale(${zoom.toFixed(4)}) translate(-960 -540)`}>
            <HistoryCharsBody scene={shot.scene} variant={shot.variant} uid={`hcs${shot.id.replace("-", "")}`} />
          </g>
        </svg>
      </HcAnimContext.Provider>
      {line ? <Caption text={line.text} opacity={line.fade} /> : null}
    </AbsoluteFill>
  );
};

export const historyCharsShotSample: Omit<HistoryCharsShotProps, "themeId" | "orientation"> = {
  shot: HC_SHOTS[0]!.id,
  narration: "حين أراد هيرودوت أن يحكي كيف بدأ القتال في سالاميس، وجد للضربة الأولى روايتين.",
};
export const historyCharsShotSampleEn = historyCharsShotSample;
export const historyCharsShotSeconds = 8;
