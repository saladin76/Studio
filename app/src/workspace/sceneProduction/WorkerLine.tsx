/**
 * D262: where «أنتج هذا المشهد» is, under the scene, live: ينتظر الحفظ ← في طابور الويندوز (رقمه) ← يُرندر N٪ ← يُستلم
 * ← وصل للمراجعة، or why it failed. Display only; the state is the server's (`/scene-worker`, polled while in flight).
 */
import React from "react";
import type { SceneWorkerStage, SceneWorkerState } from "../../api";
import { OwnerText } from "../../ui/OwnerText";
import { ar } from "./notes";

export const WORKER_STAGE_LABEL: Record<SceneWorkerStage, string> = {
  saving: "ينتظر الحفظ", queued: "في طابور الويندوز", rendering: "يُرندر", importing: "يُستلم", ready: "وصل للمراجعة", failed: "تعذّر",
};
const STEPS: SceneWorkerStage[] = ["saving", "queued", "rendering", "importing", "ready"];

/** The filmstrip's small tag for a scene on its way («حفظ»، «طابور»، «٤٥٪»…), or nothing. */
export const workerBadge = (w: SceneWorkerState | null): string => {
  if (!w) return "";
  switch (w.stage) {
    case "saving": return "حفظ";
    case "queued": return w.position ? `طابور ${ar(w.position)}` : "طابور";
    case "rendering": return `${ar(w.percent ?? 0)}٪`;
    case "importing": return "يُستلم";
    case "failed": return "تعذّر";
    default: return "";
  }
};

export const SceneWorkerLine: React.FC<{ w: SceneWorkerState }> = ({ w }) => {
  const at = STEPS.indexOf(w.stage);
  const percent = w.stage === "rendering" ? w.percent ?? 0 : w.stage === "importing" || w.stage === "ready" ? 100 : 0;
  return (
    <div className={`s3-worker is-${w.stage}`} role={w.stage === "failed" ? "alert" : "status"} aria-live="polite">
      {w.stage !== "failed" ? (
        <ol className="s3-worker-steps" aria-label="مراحل إنتاج المشهد على جهاز الرندر">
          {STEPS.map((s, i) => (
            <li key={s} className={i < at ? "is-done" : i === at ? "is-now" : ""} aria-current={i === at ? "step" : undefined}>{WORKER_STAGE_LABEL[s]}</li>
          ))}
        </ol>
      ) : null}
      {w.stage === "rendering" || w.stage === "importing" ? (
        <div className="s3-worker-bar" role="progressbar" aria-label="نسبة الرندر" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      <p className="s3-worker-msg"><OwnerText text={w.message} /></p>
    </div>
  );
};
