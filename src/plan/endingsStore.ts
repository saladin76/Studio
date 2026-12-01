/**
 * D280 (server-only): تفعيل نهايات القناة لحلقة «من الإنتاج الجاي» — `npx bal -c <القناة> endings <الحلقة> --enable`.
 *
 * - يكتب `plan.endings` (من، ومتى)، وينقل «راجعها علميًا» من شاشة النهاية القديمة إليه، ويحذف شاشة النهاية القديمة
 *   (`c<N>-end`، بطاقة بلا راوٍ) لأن الختام يحل محلها؛ وتُكتب نسخة احتياطية قبل الكتابة.
 * - الحلقة المنشورة لا تُمس أبدًا، ولا قناة بلا نهايات. تغيّر الخطة يُبطل التجميع وMaster كأي تعديل (بصمة الخطة).
 * - البوابة كما هي: لا رندر لخطة مفعَّلة قبل أن يعتمد المالك مفاتيح النهايات (assertTemplatesApproved).
 */
import path from "node:path";
import { copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolveScriptPath } from "../script/episodes";
import { lastPlanBackupFor, planPathFor, readJson, writePlanFile } from "./io";
import { isEndChannel } from "../remotion/endings/boards";
import { isPublishedEpisodeDir } from "../editorial/aiPhrasesStore";
import type { Plan } from "./types";

export type EndingsChange = { episode: string; enabled: boolean; changed: boolean; removedScene: string | null; movedCredit: boolean };

export const setEpisodeEndings = async (episode: string, o: { enable: boolean; by?: string; now?: Date }): Promise<EndingsChange> => {
  const scriptPath = await resolveScriptPath(episode);
  const dir = path.dirname(scriptPath);
  const file = planPathFor(scriptPath);
  const plan = existsSync(file) ? await readJson<Plan>(file) : null;
  if (!plan) throw new Error("لا خطة للحلقة بعد؛ فعّل النهايات بعد بناء خطتها.");
  if (!isEndChannel(plan.channel)) throw new Error(`لا نهايات معتمدة لقناة ${plan.channel ?? "؟"}.`);
  if (isPublishedEpisodeDir(dir)) throw new Error("حلقة منشورة: لا تتغير نهايتها (D280: من الإنتاج الجاي وحده).");
  const base = { episode: path.basename(dir), removedScene: null as string | null, movedCredit: false };
  if (!o.enable) {
    if (!plan.endings) return { ...base, enabled: false, changed: false };
    delete plan.endings;
  } else {
    if (plan.endings) return { ...base, enabled: true, changed: false };
    const endings: NonNullable<Plan["endings"]> = { enabledAt: (o.now ?? new Date()).toISOString(), by: o.by?.trim() || "المالك" };
    for (const c of plan.chapters) {
      const i = c.scenes.findIndex((s) => /^c\d+-end$/.test(s.id) && !s.narration?.trim());
      if (i < 0) continue;
      const credit = c.scenes[i]!.props?.reviewerCredit;
      if (typeof credit === "string" && credit.trim()) { endings.reviewerCredit = credit; base.movedCredit = true; }
      base.removedScene = c.scenes[i]!.id;
      c.scenes.splice(i, 1);
    }
    plan.chapters = plan.chapters.filter((c) => c.scenes.length);
    plan.endings = endings;
  }
  await copyFile(file, lastPlanBackupFor(scriptPath));
  await writePlanFile(file, { ...plan, updatedAt: (o.now ?? new Date()).toISOString() });
  return { ...base, enabled: o.enable, changed: true };
};
