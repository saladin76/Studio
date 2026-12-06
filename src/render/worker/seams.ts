/** سجل الوصلات من جهاز الرندر: قارئ واحد يستعمله الاستلام على الماك واسترداد العامل (recovery.ts) بالقواعد نفسها. */
import type { JoinedRecord } from "../../studio/assembleScenes";

/** Untrusted seams from the worker: used for timings only, and only if every field has its shape. */
export const parseSeams = (raw: unknown): JoinedRecord | null => {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return null;
  const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);
  const ss = r.sceneSeconds as Record<string, unknown> | undefined;
  const loud = r.loudness as { target?: unknown; gain?: Record<string, unknown> } | undefined;
  if (!num(r.fps) || !ss || typeof ss !== "object" || Object.values(ss).some((x) => !num(x)) || !Array.isArray(r.seams)
    || r.seams.some((x) => !x || typeof x !== "object" || !num((x as { at?: unknown }).at))
    || !loud || typeof loud !== "object" || !(loud.target === null || num(loud.target)) || !loud.gain || Object.values(loud.gain).some((x) => !num(x)))
    return null;
  return { fps: r.fps as number, sceneSeconds: ss as Record<string, number>, seams: r.seams as JoinedRecord["seams"], loudness: loud as JoinedRecord["loudness"] };
};
