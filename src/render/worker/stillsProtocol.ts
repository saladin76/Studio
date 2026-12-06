/**
 * D247: مهمة «stills» على جهاز الرندر — صور ستوري بورد D228 الثابتة (PNG) تُرندر على الويندوز، والماك لا يرندر (D232).
 *
 * - الإصدار 3 من المهمة، بغلاف الإصدار 2 نفسه (validateEnvelope)، فيأخذها العامل الجاري بلا إعادة تشغيل: يجلب commit
 *   المهمة ويشغّل `bal worker-render` بكوده، وهذا الكود يفحصها كاملة (validateStillsJob) ويرندرها (untrustedRender.ts).
 * - لا تكوين إلا من «مجموعة ستوري بورد» مسجَّلة في الكود (STORYBOARD_SETS) وبمعرّف يبدأ بـ«storyboard-»: لا يصل هذا
 *   الطريق إلى تكوين الحلقة ولا إلى أي قالب إنتاج، ولا يقرأ خطة ولا وسائط ولا صوتًا.
 * - الناتج في done/<id>/: الصور بأسمائها اللاتينية و`result.json` (بصمة كل صورة وأبعادها) و`job.json`.
 * - الاستلام على الماك يتحقق من كل صورة (البصمة، وتوقيع PNG، والأبعاد)، ويحذف أي نص مضمَّن فيها (tEXt/zTXt/iTXt/eXIf)،
 *   ثم يكتبها بأسمائها العربية في مجلد الستوري بورد مع storyboard.json الذي يقرؤه «بانتظارك». لا تُنشر ولا تعتمد شيئًا.
 */
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { DESK_BOARDS, boardFileName, boardVariantName } from "../../remotion/zubdat/desk/boards";
import { PM_BOARDS, PM_FOLDER, pmFileName, pmVariantName } from "../../remotion/dafatir/prophets/boards";
import { VB_BOARDS, VB_EPISODE, VB_FOLDER, vbFileName, vbVariantName } from "../../remotion/dafatir/vertical/boards";
import { INK_MODERN_BOARDS, inkBoardFileName, inkBoardVariantName } from "../../remotion/zubdat/inkModern/boards";
import { REAL_BOARDS, REAL_EPISODE, REAL_FOLDER, realFileName, realVariantName } from "../../remotion/zubdat/realScenes/boards";

import { CHAR_BOARDS, CHAR_EPISODE, CHAR_FOLDER, charFileName, charVariantName } from "../../remotion/balislam/characters/boards";
import { SAT_BOARDS, SAT_EPISODE, SAT_FOLDER, satFileName, satVariantName } from "../../remotion/balislam/saturated/boards";
import { FL_BOARDS, FL_EPISODE, FL_FOLDER, flFileName, flVariantName } from "../../remotion/dafatir/characters/boards";
import { HC_BOARDS, HC_EPISODE, HC_FOLDER, hcFileName, hcVariantName } from "../../remotion/dafatir/historyChars/boards";
import { FP_BOARDS, FP_EPISODE, FP_FOLDER, fpFileName, fpVariantName } from "../../remotion/dafatir/figureSheet/boards";
import { BO_BOARDS, BO_EPISODE, BO_FOLDER, boFileName, boVariantName } from "../../remotion/dafatir/bookOpen/boards";
import { END_BOARDS, END_CHANNELS, END_CHANNEL_IDS, END_PICKS, END_VARIANT_AR, MARK_SIZE, endElementSize, endFileName, endSetId, endVariantName, type EndChannel, type EndElement } from "../../remotion/endings/boards";
import { git, headCommit } from "./git";
import { archiveFailed, attemptPartialDir, ensureQueue, jobInFlight, queuePaths, sha256File, tail, validateEnvelope, workerName, writeJsonAtomic, type WorkerChannel } from "./protocol";

export type StoryboardSet = {
  channel: WorkerChannel;
  episode: string;
  /** مجلد الستوري بورد تحت ~/Desktop/للمراجعة/ستوري-بورد/ */
  folder: string;
  width: number;
  height: number;
  /**
   * D276: مجلد «عناصر» تشترك فيه عدة مجموعات بأبعاد مختلفة (الشورت والإطار الأفقي والعلامة المائية): الاستلام يدمج
   * storyboard.json بنماذج المجموعات الأخرى للمجلد نفسه بدل أن يمحوها، و«بانتظارك» لا يطلب فيه ستة مشاهد.
   */
  elements?: true;
  /** D280: صور إنتاج (العلامة المائية) تُكتب بأسمائها وحدها، بلا storyboard.json (ليست ستوري بورد ينتظر اختيارًا) */
  noManifest?: true;
  boards: { composition: string; file: string; arabicFile: string; scene: number; variant: string; title: string; motion: string; why: string }[];
};

/** مجموعات الستوري بورد المسموح رندرها بهذا الطريق (القائمة المسموحة في كود commit المهمة نفسه) */
export const STORYBOARD_SETS: Record<string, StoryboardSet> = {
  "zubdat-desk": {
    channel: "zubdat-alkutub",
    episode: "001-awwal-marra-osalli",
    folder: "زبدة-مكتب-القارئ",
    width: 1920,
    height: 1080,
    boards: DESK_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: boardFileName(b),
      scene: b.scene, variant: boardVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D251: «الخريطة الحيّة» و«المكان والنور» لحلقات الأنبياء والصحابة (دفاتر الزمن): ٦ مشاهد × نموذجان من أسلوب كل مشهد
  "dafatir-prophets": {
    channel: "dafatir-alzaman",
    episode: "002-ibna-adam",
    folder: PM_FOLDER,
    width: 1920,
    height: 1080,
    boards: PM_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: pmFileName(b),
      scene: b.scene, variant: pmVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D243 + D228: النسخة العمودية لدفاتر الزمن، ثلاثة اتجاهات (صفحة واحدة، الدفتر مدوَّرًا، الكاميرا تتبع) × ستة مشاهد من 002، بحجم الإطار العمودي
  "dafatir-vertical": {
    channel: "dafatir-alzaman",
    episode: VB_EPISODE,
    folder: VB_FOLDER,
    width: 1080,
    height: 1920,
    boards: VB_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: vbFileName(b),
      scene: b.scene, variant: vbVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D255: «الحبر العصري» — تحديث قالب الحبر القديم المعتمد لزبدة الكتب (لا تغييره)
  "zubdat-ink": {
    channel: "zubdat-alkutub",
    episode: "001-awwal-marra-osalli",
    folder: "زبدة-الحبر-العصري",
    width: 1920,
    height: 1080,
    boards: INK_MODERN_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: inkBoardFileName(b),
      scene: b.scene, variant: inkBoardVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D277 (D228): «مشاهد حقيقية وحركة» لزبدة الكتب — ٣ مناهج (المكان والضوء، إنفوجرافيك حي، مكتب القارئ بلا يد) × ٦ مشاهد من 002
  "zubdat-real": {
    channel: "zubdat-alkutub",
    episode: REAL_EPISODE,
    folder: REAL_FOLDER,
    width: 1920,
    height: 1080,
    boards: REAL_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: realFileName(b),
      scene: b.scene, variant: realVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // شخصيات «بالإسلام» (D248/D250، D228): ٣ أساليب × ٦ مشاهد من 007 بنصها وأقوالها حرفًا
  "balislam-characters": {
    channel: "balislam",
    episode: CHAR_EPISODE,
    folder: CHAR_FOLDER,
    width: 1920,
    height: 1080,
    boards: CHAR_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: charFileName(b),
      scene: b.scene, variant: charVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D278 (D228): «شخصيات بالإسلام المشبعة» — الأدوار الأربعة ذات الأصوات × ٣ نهايات، وأول ستة مشاهد من 002 × ٣ نماذج
  "balislam-saturated": {
    channel: "balislam",
    episode: SAT_EPISODE,
    folder: SAT_FOLDER,
    width: 1920,
    height: 1080,
    boards: SAT_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: satFileName(b),
      scene: b.scene, variant: satVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D249/D253 (D228): شخصيات «دفاتر الزمن» الثماني بلا ملامح — ٣ مناهج × (الصف + ٦ مشاهد من 024 بنصها حرفًا)
  "dafatir-characters": {
    channel: "dafatir-alzaman",
    episode: FL_EPISODE,
    folder: FL_FOLDER,
    width: 1920,
    height: 1080,
    boards: FL_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: flFileName(b),
      scene: b.scene, variant: flVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D256 (D228): «التاريخ بالشخصيات» لحلقات التاريخ العام — الأرض الحقيقية والضوء والعمق والشخصيات بلا ملامح بأسلوب «أ»،
  // ٣ نماذج إخراج × ٦ مشاهد من 024 بنصها حرفًا
  "dafatir-history-characters": {
    channel: "dafatir-alzaman",
    episode: HC_EPISODE,
    folder: HC_FOLDER,
    width: 1920,
    height: 1080,
    boards: HC_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: hcFileName(b),
      scene: b.scene, variant: hcVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // لوحة النِّسَب والأزياء لشخصيات «دفاتر الزمن» (قرار المالك ٣٠ نوفمبر): ٣ صور (رجل يوناني، رجل فارسي، امرأة)
  // تُعتمد قبل تغيير مشاهد «التاريخ بالشخصيات»
  "dafatir-figure-proportions": {
    channel: "dafatir-alzaman",
    episode: FP_EPISODE,
    folder: FP_FOLDER,
    width: 1920,
    height: 1080,
    boards: FP_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: fpFileName(b),
      scene: b.scene, variant: fpVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D288 (مقترح): «الدفتر بيتفتح» — ثلاث حركات (الفتح، قلب الصفحة، الإغلاق) × ثلاثة نماذج؛ مجلد «عناصر» (لا ستة مشاهد حلقة)
  "dafatir-book-open": {
    channel: "dafatir-alzaman",
    episode: BO_EPISODE,
    folder: BO_FOLDER,
    width: 1920,
    height: 1080,
    elements: true,
    boards: BO_BOARDS.map((b) => ({
      composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: boFileName(b),
      scene: b.scene, variant: boVariantName(b), title: b.title, motion: b.motion, why: b.why,
    })),
  },
  // D276 (مقترح): «نهايات القنوات» — ثلاث مجموعات لكل قناة بأبعاد عناصرها (الشورت 1080×1920، والإطار 1920×1080،
  // والعلامة المائية 150×150) في مجلد واحد للقناة
  ...endingSets(),
  // D280: زر العلامة المائية المعتمد لكل قناة (النموذج الذي اختاره المالك من مشهد-4) صورة إنتاج 150×150 شفافة، إلى
  // ~/Desktop/للمراجعة/علامة-مائية/<القناة>.png (تُرفع مرة في YouTube Studio ← التخصيص ← العلامة المائية)
  ...watermarkSets(),
};

export function watermarkSetId(ch: EndChannel) { return `endings-watermark-${END_CHANNELS[ch].slug}`; }
function watermarkSets(): Record<string, StoryboardSet> {
  const out: Record<string, StoryboardSet> = {};
  for (const ch of END_CHANNEL_IDS) {
    const composition = `storyboard-${watermarkSetId(ch)}`;
    out[watermarkSetId(ch)] = {
      channel: ch, episode: END_CHANNELS[ch].episode, folder: "علامة-مائية", width: MARK_SIZE, height: MARK_SIZE, noManifest: true,
      boards: [{ composition, file: `${watermarkSetId(ch)}.png`, arabicFile: `${ch}.png`, scene: 4, variant: `علامة-مائية-${END_VARIANT_AR[END_PICKS[ch].mark]}`,
        title: `زر الاشتراك للعلامة المائية («${END_CHANNELS[ch].nameAr}»، النموذج ${END_VARIANT_AR[END_PICKS[ch].mark]})`, motion: "صورة ثابتة شفافة 150×150", why: "اختيار المالك (D280)" }],
    };
  }
  return out;
}

function endingSets(): Record<string, StoryboardSet> {
  const out: Record<string, StoryboardSet> = {};
  for (const ch of END_CHANNEL_IDS) for (const elements of [[1], [2, 3], [4]] as EndElement[][]) {
    const { width, height } = endElementSize(elements[0]!);
    out[endSetId(ch, elements[0]!)] = {
      channel: ch, episode: END_CHANNELS[ch].episode, folder: END_CHANNELS[ch].folder, width, height, elements: true,
      boards: END_BOARDS.filter((b) => b.channel === ch && elements.includes(b.element)).map((b) => ({
        composition: b.composition, file: `${b.composition.replace(/^storyboard-/, "")}.png`, arabicFile: endFileName(b),
        scene: b.element, variant: endVariantName(b), title: b.title, motion: b.motion, why: b.why,
      })),
    };
  }
  return out;
}

export type StillsJob = {
  version: 3;
  id: string;
  channel: WorkerChannel;
  episode: string;
  kind: "stills";
  purpose: "storyboard";
  set: string;
  commit: string;
  stills: { composition: string; file: string }[];
  width: number;
  height: number;
  createdAt: string;
  claimedBy?: string;
  claimedAt?: string;
};
export type StillsResult = {
  id: string; commit: string; worker: string; startedAt: string; finishedAt: string; logTail: string;
  files: { file: string; composition: string; sha256: string; bytes: number; width: number; height: number }[];
};

class StillsJobError extends Error {}
const fail = (m: string): never => { throw new StillsJobError(`مهمة صور الستوري بورد غير صالحة: ${m}`); };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const KNOWN = ["version", "id", "channel", "episode", "kind", "purpose", "set", "commit", "stills", "width", "height", "createdAt", "claimedBy", "claimedAt"];
const COMPOSITION = /^storyboard-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/;
export const STILLS_MAX = 40;

/** الفحص الكامل (على العامل بكود commit المهمة، وعلى الماك قبل الكتابة وعند الاستلام) */
export const validateStillsJob = (raw: unknown): StillsJob => {
  validateEnvelope(raw);
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(r)) if (!KNOWN.includes(k)) fail(`حقل غير معروف: ${k}`);
  if (r.version !== 3 || r.kind !== "stills" || r.purpose !== "storyboard") fail("الإصدار 3 ونوع stills وغرض storyboard وحدها.");
  if (!String(r.id).startsWith("stills-")) fail("معرّف المهمة يبدأ بـstills-.");
  const set = typeof r.set === "string" ? STORYBOARD_SETS[r.set] : undefined;
  if (!set) return fail(`مجموعة ستوري بورد غير مسجَّلة: ${String(r.set)}`);
  if (r.channel !== set.channel || r.episode !== set.episode) fail("القناة أو الحلقة لا تطابق مجموعة الستوري بورد.");
  if (r.width !== set.width || r.height !== set.height) fail(`أبعاد المجموعة ${set.width}×${set.height}.`);
  if (!Array.isArray(r.stills) || !r.stills.length || r.stills.length > STILLS_MAX) fail(`الصور من ١ إلى ${STILLS_MAX}.`);
  const allowed = new Map(set.boards.map((b) => [b.composition, b.file]));
  const files = new Set<string>();
  for (const x of r.stills as unknown[]) {
    if (!isObj(x) || Object.keys(x).sort().join(",") !== "composition,file") fail("صورة: composition وfile وحدهما.");
    const s = x as { composition: unknown; file: unknown };
    if (typeof s.composition !== "string" || !COMPOSITION.test(s.composition)) fail(`تكوين غير صالح: ${String(s.composition)}`);
    if (allowed.get(s.composition as string) !== s.file) fail(`التكوين ${String(s.composition)} ليس من المجموعة أو اسم ملفه مختلف.`);
    if (typeof s.file !== "string" || !FILE.test(s.file) || files.has(s.file)) fail(`اسم ملف غير صالح أو مكرر: ${String(s.file)}`);
    files.add(s.file as string);
  }
  for (const k of ["claimedBy", "claimedAt"] as const) if (r[k] !== undefined && typeof r[k] !== "string") fail(`${k} غير صالح.`);
  return raw as StillsJob;
};
export const isStillsJob = (raw: unknown): boolean => isObj(raw) && raw.version === 3 && raw.kind === "stills";

/** المهمة لمجموعة كاملة بالـcommit المعطى (المعرّف من المجموعة والـcommit) */
export const buildStillsJob = (setId: string, commit: string, now = new Date()): StillsJob => {
  const set = STORYBOARD_SETS[setId];
  if (!set) throw new Error(`مجموعة ستوري بورد غير مسجَّلة: ${setId}. المسجَّل: ${Object.keys(STORYBOARD_SETS).join("، ")}`);
  const stills = set.boards.map((b) => ({ composition: b.composition, file: b.file }));
  const h = createHash("sha256").update(JSON.stringify(stills)).digest("hex").slice(0, 8);
  return validateStillsJob({
    version: 3, id: `stills-${setId}-${commit.slice(0, 8)}-${h}`, channel: set.channel, episode: set.episode, kind: "stills", purpose: "storyboard",
    set: setId, commit, stills, width: set.width, height: set.height, createdAt: now.toISOString(),
  });
};

/** يكتب المهمة في jobs/ (مرة واحدة: المرسلة أو الجارية أو المنتهية أو التي تنتظر نتيجتها الاسترداد لا تُكتب ثانية؛ الفاشلة تُعاد ويبقى سجلها) */
export const writeStillsJob = async (share: string, job: StillsJob) => {
  validateStillsJob(job);
  const p = await ensureQueue(share);
  if (jobInFlight(share, job.id)) return { id: job.id, already: true };
  await archiveFailed(share, job.id);
  await writeJsonAtomic(path.join(p.jobs, `${job.id}.json`), job);
  return { id: job.id, already: false };
};

/** الماك: الكود كما في آخر commit، والـcommit على GitHub (العامل يجلبه من هناك ويرندر به حرفيًا) */
export const assertStillsCommit = async (repo: string): Promise<string> => {
  const st = await git(repo, ["status", "--porcelain", "--untracked-files=no", "--", "src", "public", "bin", "brand", "config.json", "package.json", "package-lock.json", "tsconfig.json"]);
  if (st.code !== 0) throw new Error(`git status: ${st.err}`);
  if (st.out) throw new Error(`الكود يختلف عن آخر commit، والعامل يرندر الـcommit حرفيًا. احفظه أولًا:\n${st.out.slice(0, 600)}`);
  const head = await headCommit(repo);
  const remote = await git(repo, ["branch", "-r", "--contains", head]);
  if (remote.code !== 0 || !remote.out.trim()) throw new Error(`الـcommit ${head.slice(0, 8)} غير موجود على GitHub بعد؛ العامل يجلبه من هناك.`);
  return head;
};

/* ── PNG ── */

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** أبعاد PNG من رأسه (IHDR)، أو null إن لم يكن PNG */
export const pngSize = (buf: Buffer): { width: number; height: number } | null => {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG) || buf.toString("latin1", 12, 16) !== "IHDR") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
};
/** يحذف كل قطعة نص أو بيانات وصفية (tEXt وzTXt وiTXt وeXIf وtIME) ويبقي الصورة كما هي بايتًا ببايت */
export const stripPngText = (buf: Buffer): Buffer => {
  if (!pngSize(buf)) throw new Error("ليست صورة PNG.");
  const out: Buffer[] = [PNG_SIG];
  for (let o = 8; o < buf.length; ) {
    if (o + 12 > buf.length) throw new Error("PNG مقطوع.");
    const len = buf.readUInt32BE(o);
    const type = buf.toString("latin1", o + 4, o + 8);
    const end = o + 12 + len;
    if (end > buf.length) throw new Error("PNG مقطوع.");
    if (!["tEXt", "zTXt", "iTXt", "eXIf", "tIME"].includes(type)) out.push(buf.subarray(o, end));
    o = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
};

/* ── العامل: النجاح ── */

/** مجلد المحاولة done/.<id>.<محاولة>.partial ثم نقل ذري إلى done/<id>/ (الماك لا يرى نتيجة ناقصة)؛ البصمة من النسخة في المجلد المشترك */
export const completeStillsJob = async (share: string, job: StillsJob, rendered: { file: string; composition: string; path: string }[], meta: Omit<StillsResult, "files" | "id">) => {
  const p = await ensureQueue(share);
  const partial = attemptPartialDir(p.done, job.id);
  const dir = path.join(p.done, job.id);
  if (existsSync(dir)) throw new Error(`نتيجة سابقة موجودة: ${job.id}`);
  await mkdir(partial, { recursive: true });
  const files: StillsResult["files"] = [];
  for (const r of rendered) {
    if (!FILE.test(r.file)) throw new Error(`اسم ملف غير آمن: ${r.file}`);
    const target = path.join(partial, r.file);
    await copyFile(r.path, target);
    const buf = await readFile(target);
    const size = pngSize(buf);
    if (!size) throw new Error(`${r.file} ليست PNG.`);
    files.push({ file: r.file, composition: r.composition, sha256: await sha256File(target), bytes: buf.length, ...size });
  }
  const result: StillsResult = { id: job.id, ...meta, logTail: tail(meta.logTail), files };
  await writeFile(path.join(partial, "result.json"), JSON.stringify(result, null, 2) + "\n");
  await rename(path.join(p.running, `${job.id}.json`), path.join(partial, "job.json"));
  await rename(partial, dir);
  await rm(path.join(p.running, `${job.id}.progress.json`), { force: true });
  return { dir, result };
};
export const stillsWorker = () => workerName();

/* ── الماك: الاستلام ── */

/** أحدث نتيجة منتهية لمجموعة (بالـcommit إن حُدد) */
export const findStillsDone = async (share: string, setId: string, commit?: string): Promise<string | null> => {
  const done = queuePaths(share).done;
  if (!existsSync(done)) return null;
  // المعرّف بالضبط stills-<المجموعة>-<commit8>-<بصمة8>: «endings-balislam» لا تلتقط «endings-balislam-shorts» (D276)
  const exact = new RegExp(`^stills-${setId}-${commit ? commit.slice(0, 8) : "[0-9a-f]{8}"}-[0-9a-f]{8}$`);
  const rows: { id: string; at: string }[] = [];
  for (const id of await readdir(done)) {
    if (!exact.test(id)) continue;
    try { rows.push({ id, at: (JSON.parse(await readFile(path.join(done, id, "result.json"), "utf8")) as StillsResult).finishedAt }); } catch { /* ناقصة */ }
  }
  rows.sort((a, b) => b.at.localeCompare(a.at));
  return rows[0]?.id ?? null;
};

export class StillsResultError extends Error {}
/**
 * قواعد نتيجة الصور، واحدة للاستلام على الماك (collectStills) ولاسترداد العامل (recovery.ts): المعرّف والـcommit،
 * وقائمة result.files هي صور المهمة بالضبط (الاسم والتكوين، بلا نقص ولا زيادة ولا تكرار)، وملفات PNG في المجلد هي
 * هذه الصور وحدها، ولكل صورة بصمتها وحجمها ومقاسها في القائمة ومقاس المهمة. يرمي StillsResultError بسبب الرفض،
 * وأخطاء نظام الملفات كما هي (يميّزها المستدعي).
 */
export const verifyStillsResult = async (dir: string, job: StillsJob, raw: unknown) => {
  const no = (m: string): never => { throw new StillsResultError(m); };
  const r = (isObj(raw) ? raw : no("result.json ليس كائنًا.")) as Record<string, unknown>;
  if (r.id !== job.id || r.commit !== job.commit) no("النتيجة لا تطابق المهمة (المعرّف أو الـcommit).");
  if (!Array.isArray(r.files)) no("قائمة الصور مفقودة من النتيجة.");
  const files = r.files as unknown[];
  const expected = new Map(job.stills.map((s) => [s.file, s]));
  if (files.length !== expected.size) no(`عدد الصور في النتيجة ${files.length} والمهمة ${expected.size}.`);
  const seen = new Set<string>();
  for (const f of files) {
    if (!isObj(f) || typeof f.file !== "string") no("مدخل صورة غير صالح في النتيجة.");
    const e = f as Record<string, unknown>;
    const still = expected.get(e.file as string);
    if (!still) no(`صورة ليست في المهمة: ${String(e.file)}`);
    if (e.composition !== still!.composition) no(`تكوين ${String(e.file)} لا يطابق المهمة.`);
    if (seen.has(e.file as string)) no(`صورة مكررة في النتيجة: ${String(e.file)}`);
    seen.add(e.file as string);
  }
  const onDisk = (await readdir(dir)).filter((n) => n.toLowerCase().endsWith(".png")).sort();
  const wanted = [...expected.keys()].sort();
  if (onDisk.length !== wanted.length || onDisk.some((n, i) => n !== wanted[i])) no(`صور المجلد لا تطابق صور المهمة (${onDisk.length} من ${wanted.length}).`);
  const byFile = new Map((files as Record<string, unknown>[]).map((f) => [f.file as string, f]));
  const out: { still: StillsJob["stills"][number]; buf: Buffer }[] = [];
  for (const still of job.stills) {
    const meta = byFile.get(still.file)!;
    const buf = await readFile(path.join(dir, still.file));
    if (createHash("sha256").update(buf).digest("hex") !== meta.sha256) no(`بصمة ${still.file} لا تطابق النتيجة.`);
    if (buf.length !== meta.bytes) no(`حجم ${still.file} لا يطابق النتيجة.`);
    const size = pngSize(buf);
    if (!size || size.width !== job.width || size.height !== job.height || size.width !== meta.width || size.height !== meta.height)
      no(`${still.file}: ليست PNG بأبعاد ${job.width}×${job.height}.`);
    out.push({ still, buf });
  }
  return out;
};

/**
 * يتحقق من نتيجة المهمة ويكتب الصور بأسمائها العربية في مجلد الستوري بورد مع storyboard.json.
 * المرفوض لا يُكتب منه شيء. اقرأني.md لا يُلمس (يكتبه المنفّذ).
 */
export const collectStills = async (share: string, id: string, outDir: string, o: { log?: (m: string) => void } = {}) => {
  const log = o.log ?? (() => {});
  const dir = path.join(queuePaths(share).done, id);
  if (!/^stills-[a-z0-9-]+$/.test(id) || !existsSync(dir)) throw new Error(`لا نتيجة في done/${id}.`);
  const job = validateStillsJob(JSON.parse(await readFile(path.join(dir, "job.json"), "utf8")));
  const set = STORYBOARD_SETS[job.set]!;
  const result = JSON.parse(await readFile(path.join(dir, "result.json"), "utf8")) as StillsResult;
  const ready: { arabic: string; data: Buffer }[] = [];
  for (const { still, buf } of await verifyStillsResult(dir, job, result)) {
    const board = set.boards.find((b) => b.composition === still.composition)!;
    ready.push({ arabic: board.arabicFile, data: stripPngText(buf) });
  }
  await mkdir(outDir, { recursive: true });
  for (const r of ready) {
    const tmp = path.join(outDir, `.${r.arabic}.part`);
    await writeFile(tmp, r.data);
    await rename(tmp, path.join(outDir, r.arabic));
  }
  const manifest = set.boards.filter((b) => job.stills.some((s) => s.composition === b.composition))
    .map((b) => ({ scene: b.scene, variant: b.variant, file: b.arabicFile, title: b.title, motion: b.motion, why: b.why }));
  if (set.noManifest) {
    // D280: صورة إنتاج بلا بيان
  } else if (set.elements) {
    // D276: نماذج المجموعات الأخرى للمجلد نفسه تبقى (ملفاتها من تلك المجموعات وحدها، والقديم غير المسجَّل يسقط)
    const siblings = new Set(Object.values(STORYBOARD_SETS).filter((x) => x !== set && x.folder === set.folder).flatMap((x) => x.boards.map((b) => b.arabicFile)));
    let previous: typeof manifest = [];
    try {
      const raw = JSON.parse(await readFile(path.join(outDir, "storyboard.json"), "utf8"));
      previous = (Array.isArray(raw) ? raw : raw.variants ?? []) as typeof manifest;
    } catch { /* لا بيان سابق */ }
    const kept = previous.filter((v) => siblings.has(v.file) && !manifest.some((m) => m.file === v.file) && existsSync(path.join(outDir, v.file)));
    const variants = [...kept, ...manifest].sort((a, b) => a.scene - b.scene || a.variant.localeCompare(b.variant, "ar"));
    await writeFile(path.join(outDir, "storyboard.json"), JSON.stringify({ elements: true, variants }, null, 1) + "\n");
  } else {
    await writeFile(path.join(outDir, "storyboard.json"), JSON.stringify(manifest, null, 1) + "\n");
  }
  log(`استُلمت ${ready.length} صورة من ${result.worker} (@ ${job.commit.slice(0, 8)}) إلى ${outDir}`);
  return { written: ready.length, outDir, commit: job.commit };
};
