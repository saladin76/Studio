/**
 * D280 — مسبار ركن تذكير الاشتراك (على الماك، ffmpeg، قراءة لا رندر): هل في مساحة التذكير نص أو رسم في لحظة بعينها؟
 *
 * يقرأ إطارًا واحدًا من فيديو بلا نهايات (قطعة المشهد للحلقة، أو تمريرة المشاهد للدقيقة التجريبية)، يصغّره إلى 1920×1080،
 * ويقص مساحة التذكير، ويحسب نسبة بكسلات الحواف (edgedetect). الورق والخلفية المصمتة والتدرج بلا حواف تقريبًا؛ والنص كثير
 * الحواف. فوق الحد = مشغول (الحذر أولى: الفراغ أفضل من تذكير فوق كلمة).
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import config from "../../config.json";
import { CLOSING_SEC, reminderBox, reminderCandidates, findReminderSlot, type EndChannel, type ReminderCorner, type ReminderSlot } from "../remotion/endings/boards";
import { sceneAdvanceFrames } from "../plan/seams";
import type { EpisodeMedia } from "../plan/media";
import type { Plan } from "../plan/types";

const run = promisify(execFile);
const fps = (config as { video: { fps: number } }).video.fps;
/** نسبة بكسلات الحواف التي يُعدّ فوقها الركن مشغولًا (خط حدّ واحد يعبر المساحة أقل من ١٪، وسطر نص أكثر بكثير) */
export const BUSY_EDGE_RATIO = 0.012;

/** نسبة بكسلات الحواف في مساحة من إطار عند t ثانية (الإطار يُصغَّر إلى 1920×1080 أولًا) */
export const edgeRatio = async (file: string, t: number, box: { x: number; y: number; w: number; h: number }): Promise<number> => {
  const vf = `scale=1920:1080,crop=${box.w}:${box.h}:${box.x}:${box.y},format=gray,edgedetect=low=0.08:high=0.2`;
  const { stdout } = await run("ffmpeg", ["-v", "error", "-ss", String(Math.max(0, t)), "-i", file, "-frames:v", "1", "-vf", vf, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { encoding: "buffer", maxBuffer: 16 * 1024 * 1024 }) as unknown as { stdout: Buffer };
  if (!stdout.length) return 1; // لا إطار: يُعدّ مشغولًا
  let n = 0;
  for (const v of stdout) if (v > 96) n++;
  return n / stdout.length;
};

export const cornerBusy = async (file: string, t: number, ch: EndChannel, corner: ReminderCorner) =>
  (await edgeRatio(file, t, reminderBox(ch, corner))) > BUSY_EDGE_RATIO;

/** موضع التذكير في فيديو واحد بالخط الزمني نفسه (تمريرة المشاهد في الدقيقة التجريبية) */
export const reminderSlotInVideo = (file: string, ch: EndChannel, candidates: number[]) =>
  findReminderSlot(candidates, (t, corner) => cornerBusy(file, t, ch, corner));

/**
 * موضع التذكير في Master من قطع المشاهد (`previews/scene-<id>-av.mp4`، أفقية بلا نهايات): كل لحظة تُفحص في قطعة مشهدها
 * عند إزاحتها منه. مشهد بلا قطعة = مشغول. introSec: الافتتاحية قبل المشاهد. null = لا تذكير.
 */
export const reminderSlotFromScenes = async (o: { plan: Plan; media: EpisodeMedia; previewsDir: string; channel: EndChannel; introSec: number; bodySec: number;
  quiet: { from: number; to: number }[]; maxCandidates?: number }): Promise<ReminderSlot | null> => {
  const scenes = o.plan.chapters.flatMap((c) => c.scenes);
  const adv = sceneAdvanceFrames(scenes, o.media, { channelId: o.plan.channel });
  const starts: { id: string; at: number }[] = [];
  let t = o.introSec;
  scenes.forEach((s, i) => { starts.push({ id: s.id, at: t }); t += adv[i]! / fps; });
  const at = (sec: number) => [...starts].reverse().find((x) => x.at <= sec + 1e-6);
  const candidates = reminderCandidates(o.bodySec + CLOSING_SEC, o.quiet).slice(0, o.maxCandidates ?? 160);
  return findReminderSlot(candidates, async (sec, corner) => {
    const s = at(sec);
    const file = s && path.join(o.previewsDir, `scene-${s.id}-av.mp4`);
    if (!s || !file || !existsSync(file)) return true;
    return cornerBusy(file, sec - s.at, o.channel, corner);
  });
};
