/**
 * Server-only (D268): فحص عبارات الذكاء الاصطناعي في ملفات الحلقة — script.md، وحزمة النشر (publish.json أو
 * publish.draft.json). المنطق الخالص في aiPhrases.ts. الحلقة المنشورة (status.json ← published.date) تُذكر إصاباتها
 * ولا تُمنع بأثر رجعي.
 */
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { channelPaths } from "../channel";
import { listScriptEpisodeDirs } from "../script/episodes";
import { isTrialEpisode } from "../channel/trialEpisode";
import { aiPhrasesInKit, aiPhrasesInPlan, aiPhrasesInScript, formatAiPhraseHit, type AiPhraseHit } from "./aiPhrases";

export type EpisodeAiPhrases = { channel: string; episode: string; folder: string; published: boolean; trial: boolean; hits: AiPhraseHit[] };

const json = (f: string): unknown => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };

/** منشورة؟ سجل النشر فيه تاريخ (status.json ← published.date) */
export const isPublishedEpisodeDir = (epDir: string): boolean => {
  const st = json(path.join(epDir, "status.json")) as { published?: { date?: unknown } } | null;
  return typeof st?.published?.date === "string" && Boolean(st.published.date.trim());
};

/** إصابات سكريبت بمساره (للبوابات: «اعتمدت السكريبت» و«اعتمد التجهيز») */
export const scriptAiPhrases = async (scriptPath: string, channel?: string): Promise<AiPhraseHit[]> =>
  existsSync(scriptPath) ? aiPhrasesInScript(await readFile(scriptPath, "utf8"), { channel }) : [];

export const scanEpisodeAiPhrases = async (epDir: string, channel: string): Promise<EpisodeAiPhrases> => {
  const folder = path.basename(epDir);
  const hits: AiPhraseHit[] = [...await scriptAiPhrases(path.join(epDir, "script.md"), channel)];
  // D280: خطة بلا سكريبت (إعلان القناة 000-trailer): نص الراوي في plan.json نفسه
  if (!existsSync(path.join(epDir, "script.md")) && existsSync(path.join(epDir, "plan.json")))
    hits.push(...aiPhrasesInPlan(json(path.join(epDir, "plan.json")), { channel }));
  for (const name of ["publish.json", "publish.draft.json"]) {
    const f = path.join(epDir, name);
    if (!existsSync(f)) continue;
    const kit = json(f);
    if (kit) hits.push(...aiPhrasesInKit(kit, { channel }).map((h) => ({ ...h, where: `${name}: ${h.where}` })));
  }
  return { channel, episode: folder.slice(0, 3), folder, published: isPublishedEpisodeDir(epDir), trial: isTrialEpisode(folder), hits };
};

/** كل حلقات القناة الحالية (أو حلقة واحدة) */
export const scanChannelAiPhrases = async (channel: string, episode?: string): Promise<EpisodeAiPhrases[]> => {
  const dir = channelPaths(channel).episodes;
  // D280: ومعها مجلدات الخطط بلا سكريبت (إعلان القناة) — كل نص يسمعه المشاهد
  const planOnly = existsSync(dir) ? (await readdir(dir)).filter((d) => /^\d{3}-/.test(d) && !existsSync(path.join(dir, d, "script.md")) && existsSync(path.join(dir, d, "plan.json"))) : [];
  const eps = [...new Set([...(await listScriptEpisodeDirs(dir)), ...planOnly])].sort().filter((e) => !episode || e.startsWith(`${episode}-`) || e === episode);
  if (episode && !eps.length) throw new Error(`الحلقة ${episode} غير موجودة في هذه القناة.`);
  const out: EpisodeAiPhrases[] = [];
  for (const e of eps) out.push(await scanEpisodeAiPhrases(path.join(dir, e), channel));
  return out;
};

export const formatEpisodeAiPhrases = (rows: EpisodeAiPhrases[], o: { warnings?: boolean } = {}): string => {
  const out: string[] = [];
  let errors = 0, warnings = 0;
  for (const r of rows) {
    const shown = r.hits.filter((h) => h.level === "error" || o.warnings !== false);
    errors += r.hits.filter((h) => h.level === "error").length;
    warnings += r.hits.filter((h) => h.level === "warning").length;
    if (!shown.length) continue;
    out.push(`${r.channel} ${r.folder}${r.published ? " — منشورة: للعلم، لا تُمنع بأثر رجعي" : ""}${r.trial ? " — حلقة تجارب" : ""}`);
    for (const h of shown) out.push(`  ${formatAiPhraseHit(h)}`);
  }
  out.push(`المجموع: ${rows.length} حلقة — ${errors} عبارة تمنع الاعتماد، و${warnings} تنبيهًا.`);
  return out.join("\n");
};
