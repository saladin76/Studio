/**
 * Server-only (D267): حقائق غرفة العمليات و«مطلوب منك» من الملفات، والمنطق في opsPlan.ts (نقي).
 * - حالة السكريبت بالترتيب الثابت (D234) لكل حلقة: من ترتيب النشر (stock.json) وسجل المحرر واعتماد المالك الموقّع،
 *   و«أُرسل للمحرر» من بيانات دفعات المحرر على الماك (`~/Desktop/للمراجعة/محرر-المحتوى/دفعة-المحرر-NN.json`) بالنص الحالي.
 * - حلقات المواسم من seasons.json (خانة برقم حلقة وموعد نشر).
 * - القوالب «مقترح» لكل قناة من templates/approvals.json.
 * قراءة فقط: لا تكتب شيئًا.
 */
import path from "node:path";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { channelPaths } from "../channel";
import { listScriptEpisodeDirs } from "../script/episodes";
import { stockOverview, episodeFacts } from "./stockStore";
import { scriptPipeline, scriptSha256 } from "./scriptPipeline";
import { defaultEditorBatchDir, readEditorBatches } from "./scriptPipelineStore";
import { readSeasons } from "./seasonsStore";
import { SEASON_NAMES } from "./seasons";
import { PROPOSED, loadApprovals } from "../plan/templateApproval";
import type { ScriptLine } from "./opsPlan";

/** حالة سكريبت كل حلقة في القناة (رقم الحلقة ← الحالة) */
export const scriptLines = async (ch: string, batchDir = defaultEditorBatchDir()): Promise<Map<string, ScriptLine>> => {
  const out = new Map<string, ScriptLine>();
  const eps = channelPaths(ch).episodes;
  const sha = new Map<string, string>();
  for (const d of await listScriptEpisodeDirs(eps)) sha.set(d.slice(0, 3), scriptSha256(readFileSync(path.join(eps, d, "script.md"), "utf8")));
  let sent = new Set<string>();
  try { sent = new Set(readEditorBatches(batchDir).flatMap((b) => b.items.filter((x) => x.channel === ch).map((x) => `${x.episode}/${x.scriptSha256}`))); } catch { /* no batches */ }
  const line = (episode: string, p: ReturnType<typeof scriptPipeline>, editorReviewed: boolean): ScriptLine => ({
    status: p.status, reviewed: editorReviewed, sentToEditor: sent.has(`${episode}/${sha.get(episode)}`), pending: p.editor.pending, specialist: p.scholarly.items.length,
  });
  const overview = await stockOverview(ch);
  for (const v of overview.views) if (v.episode && v.exists) out.set(v.episode, line(v.episode, v.pipeline, v.pipeline.editor.passed || v.pipeline.editor.partial));
  // حلقة ليست مسودة وخارج ترتيب النشر: حالتها من سجلها نفسه (المحرر، ولا سجل مراجعة علمية لها إلا المرور الموروث)
  for (const f of await episodeFacts(ch)) {
    if (out.has(f.number)) continue;
    const p = scriptPipeline({ editor: f.editor, specialist: null, draft: false, approval: f.approval });
    out.set(f.number, line(f.number, p, f.editor.reviewed));
  }
  return out;
};

/** حلقات المواسم: رقم الحلقة ← موعد نشرها واسم الموسم (خارج الطابور العادي) */
export const seasonEpisodes = (ch: string): Map<string, { date: string; name: string }> => {
  const out = new Map<string, { date: string; name: string }>();
  try {
    for (const s of readSeasons(ch).seasons)
      for (const e of s.episodes)
        if (e.episode && e.publishOn) out.set(e.episode, { date: e.publishOn, name: `${SEASON_NAMES[s.kind] ?? s.kind} ${s.hijriYear.toLocaleString("ar-EG", { useGrouping: false })}` });
  } catch { /* no seasons */ }
  return out;
};

/** القوالب المقترحة (D228) التي تنتظر اختيار المالك لنموذجها، بأسمائها العربية، لكل قناة */
export const proposedTemplates = (ch: string): string[] => {
  try {
    const a = loadApprovals();
    return Object.entries(a.templates).filter(([k, t]) => !k.startsWith("storyboard:") && !k.includes("/") && t.channel === ch && t.status === PROPOSED)
      .map(([k, t]) => (t.nameAr || k).split(/[:(]/)[0]!.trim());
  } catch { return []; }
};

/** ملفات دفعة المحرر على الماك التي فيها سكريبت من هذه القناة لم يُسجَّل مروره بعد (للتنبيه وحده) */
export const pendingEditorBatchFiles = (ch: string, lines: Map<string, ScriptLine>, batchDir = defaultEditorBatchDir()): string[] => {
  try {
    if (!existsSync(batchDir)) return [];
    const waiting = new Set([...lines].filter(([, l]) => l.sentToEditor && l.status === "بانتظار المحرر").map(([id]) => id));
    return readEditorBatches(batchDir).filter((b) => b.items.some((x) => x.channel === ch && waiting.has(x.episode)))
      .map((b) => `دفعة-المحرر-${String(b.batch).padStart(2, "0")}.md`).filter((f) => readdirSync(batchDir).includes(f));
  } catch { return []; }
};
