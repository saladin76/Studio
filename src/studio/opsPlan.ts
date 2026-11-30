/**
 * D267 (طلبات المالك ٣٠ نوفمبر، المجموعة ب): خطة غرفة العمليات وصفحة «مطلوب منك» — نقي بلا نظام ملفات.
 *
 * - **السعة:** ٢٠ حلقة طويلة في الشهر للقنوات الثلاث معًا (رصيد صوت ٢٠٠ ألف حرف شهريًا)، وشورتان يوميًا لكل قناة.
 *   أيام الحلقات الطويلة لكل قناة `schedule.longDays` (عدة أيام في الأسبوع)، والسقف الشهري يوقف الاقتراح حين يكتمل.
 * - **لا اقتراح لحلقة غير جاهزة:** «جاهزة للنشر» = Master معتمد وإذن النشر معطى (سجل «إنتاج المشاهد» وحده). يوم بلا حلقة
 *   جاهزة يقول ذلك ويذكر أقرب حلقة ومرحلتها، ولا زر «ثبّتها».
 * - **حلقات المواسم** (`seasons.json`: رمضان ١٤٤٨ يبدأ ٨ فبراير ٢٠٢٧ بحساب أم القرى) خارج الطابور العادي: تظهر في موعدها.
 * - **الشورتس المتاحة فعلًا:** مقطوعة (ملفها في out/package) وغير منشورة وغير ملغاة، من حلقة نُشرت (أو جُدولت) قبل اليوم؛
 *   توزَّع من اليوم فصاعدًا بالترتيب، شورتين في اليوم، ولا «تُستهلك» بمرور الأيام.
 * - **خط الإنتاج بمرحلته الحقيقية:** مسودة ← عند المحرر ← المراجعة العلمية ← اعتماد السكريبت ← الصوت ← المشاهد ←
 *   النسخة النهائية ← النشر ← منشورة؛ من حالة السكريبت وeditor-review.json وبنود المراجعة وسجل الإنتاج.
 * - **«مطلوب منك»:** كل ما ينتظر المالك في القنوات الثلاث، مرتبًا بالأولوية (الأقرب إلى النشر أولًا)، ولكل بند مكانه.
 */

export const LONG_PER_MONTH = 20;
export const SHORTS_PER_DAY = 2;

export type LineStage = "draft" | "editor" | "scholarly" | "owner" | "voice" | "scenes" | "final" | "publish" | "published";
export const LINE_STAGES: readonly { key: LineStage; label: string }[] = [
  { key: "draft", label: "مسودة" },
  { key: "editor", label: "عند المحرر" },
  { key: "scholarly", label: "المراجعة العلمية" },
  { key: "owner", label: "اعتماد السكريبت" },
  { key: "voice", label: "الصوت" },
  { key: "scenes", label: "المشاهد" },
  { key: "final", label: "النسخة النهائية" },
  { key: "publish", label: "النشر" },
  { key: "published", label: "منشورة" },
];
export const stageLabel = (s: LineStage) => LINE_STAGES.find((x) => x.key === s)!.label;

export type Production = {
  preparation?: boolean; script?: boolean; storyboard?: boolean;
  approvedScenes: number; totalScenes: number; canAssemble: boolean; assemblyApproved: boolean; masterApproved: boolean; publishAllowed: boolean;
};
/** حالة السكريبت بالترتيب الثابت (D234) كما يحسبها الخادم */
export type ScriptLine = {
  status: "بانتظار المحرر" | "بانتظار المراجعة العلمية" | "بانتظار اعتمادك" | "جاهز للإنتاج";
  /** مرّ بالمحرر مرة على الأقل */
  reviewed: boolean;
  /** أُرسل نصه الحالي في دفعة محرر (ينتظر رده) */
  sentToEditor: boolean;
  pending: number;
  specialist: number;
};

export type EpisodeFacts = {
  id: string;
  published: boolean;
  scenes: number;
  voice: { done: number; total: number };
  production?: Production | null;
  script?: ScriptLine | null;
};

/** جاهزة للنشر: Master معتمد وإذن النشر معطى؛ غير ذلك لا يُقترح أبدًا */
export const readyToPublish = (p: Production | null | undefined): boolean => Boolean(p?.masterApproved && p.publishAllowed);

export const lineStage = (e: EpisodeFacts): LineStage => {
  if (e.published) return "published";
  const p = e.production ?? null;
  if (readyToPublish(p)) return "publish";
  if (p?.masterApproved) return "publish";
  const s = e.script;
  if (s) {
    if (s.status === "بانتظار المحرر") return s.reviewed || s.sentToEditor ? "editor" : "draft";
    if (s.status === "بانتظار المراجعة العلمية") return "scholarly";
    if (s.status === "بانتظار اعتمادك") return "owner";
  }
  if (p && (p.canAssemble || p.assemblyApproved)) return "final";
  if (!e.scenes) return "scenes";
  if (e.voice.total > 0 && e.voice.done < e.voice.total) return "voice";
  return "scenes";
};

// ———————————————————— التقويم ————————————————————

const DAY = 86_400_000;
const utc = (s: string) => Date.parse(`${s}T00:00:00Z`);
export const isoAdd = (s: string, n: number) => new Date(utc(s) + n * DAY).toISOString().slice(0, 10);
const weekday = (s: string) => new Date(utc(s)).getUTCDay();

export type CalEpisode = {
  id: string; title?: string; ready: boolean; stage: LineStage;
  published?: string; scheduled?: string;
  /** موعد موسم (رمضان…) من seasons.json: خارج الطابور العادي */
  season?: { date: string; name: string };
  /** أرقام الشورتس المقطوعة غير المنشورة وغير الملغاة */
  shorts: number[];
};
export type CalChannel = {
  id: string;
  longDays: number[];
  shortsPerDay: number;
  episodes: CalEpisode[];
  calendar?: Record<string, { off?: boolean; shorts?: { ep: string; n: number }[]; note?: string }>;
};
export type CalCell = {
  long?: { ep: string; kind: "published" | "scheduled" | "season" | "suggested"; seasonName?: string };
  /** يوم حلقة طويلة لهذه القناة */
  longSlot: boolean;
  /** يوم حلقة طويلة بلا حلقة جاهزة: أقرب حلقة ومرحلتها، أو السقف الشهري اكتمل */
  gap?: { reason: "none-ready"; nearest?: { ep: string; stage: LineStage } } | { reason: "month-full" };
  shorts: { ep: string; n: number }[];
  off?: boolean;
};

/** أيام الحلقة الطويلة للقناة: longDays، وإلا اليوم الواحد القديم longDay */
export const channelLongDays = (s: { longDay?: number; longDays?: number[] } | null | undefined): number[] =>
  s?.longDays?.length ? [...new Set(s.longDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : s && Number.isInteger(s.longDay) ? [s.longDay!] : [];

const STAGE_ORDER = LINE_STAGES.map((x) => x.key);

/**
 * خلايا التقويم لكل قناة في أيام [from..to] (ISO). today: ما قبله ماضٍ (لا اقتراح ولا شورتس آلية).
 * السقف الشهري يعدّ المنشور والمجدول والموسمي في الشهر نفسه للقنوات كلها، ثم الاقتراحات بترتيب الأيام.
 */
export const planCalendar = (o: { channels: CalChannel[]; from: string; to: string; today: string; perMonth?: number }): Record<string, Record<string, CalCell>> => {
  const perMonth = o.perMonth ?? LONG_PER_MONTH;
  const days: string[] = [];
  for (let d = o.from < o.today ? o.from : o.today; d <= o.to; d = isoAdd(d, 1)) days.push(d);
  const month = (d: string) => d.slice(0, 7);
  const used = new Map<string, number>();
  const bump = (d: string) => used.set(month(d), (used.get(month(d)) ?? 0) + 1);
  const fixedDate = (e: CalEpisode) => e.published ?? e.scheduled ?? e.season?.date;
  for (const c of o.channels) for (const e of c.episodes) { const d = fixedDate(e); if (d) bump(d); }

  const out: Record<string, Record<string, CalCell>> = {};
  const queues = new Map(o.channels.map((c) => [c.id,
    c.episodes.filter((e) => e.ready && !e.published && !e.scheduled && !e.season && e.id !== "000").sort((a, b) => a.id.localeCompare(b.id))]));
  const shortQueues = new Map(o.channels.map((c) => [c.id, c.episodes
    .map((e) => ({ e, at: e.published ?? e.scheduled ?? e.season?.date }))
    .filter((x): x is { e: CalEpisode; at: string } => Boolean(x.at) && x.e.shorts.length > 0)
    .sort((a, b) => a.at.localeCompare(b.at) || a.e.id.localeCompare(b.e.id))
    .flatMap((x) => x.e.shorts.map((n) => ({ ep: x.e.id, n, after: x.at })))]));
  // الشورتس المثبّتة يدويًا في التقويم لا تُقترح مرة أخرى
  for (const c of o.channels) for (const day of Object.values(c.calendar ?? {})) for (const s of day.shorts ?? [])
    shortQueues.set(c.id, shortQueues.get(c.id)!.filter((x) => !(x.ep === s.ep && x.n === s.n)));

  for (const day of days) {
    for (const c of o.channels) {
      const cell: CalCell = { longSlot: c.longDays.includes(weekday(day)), shorts: [] };
      const cal = c.calendar?.[day];
      (out[c.id] ??= {})[day] = cell;
      if (cal?.off) { cell.off = true; continue; }
      const fixed = c.episodes.find((e) => e.published === day) ?? c.episodes.find((e) => e.scheduled === day) ?? c.episodes.find((e) => e.season?.date === day);
      if (fixed) cell.long = { ep: fixed.id, kind: fixed.published === day ? "published" : fixed.scheduled === day ? "scheduled" : "season", ...(fixed.season && !fixed.published && !fixed.scheduled ? { seasonName: fixed.season.name } : {}) };
      else if (cell.longSlot && day >= o.today) {
        const q = queues.get(c.id)!;
        if ((used.get(month(day)) ?? 0) >= perMonth) cell.gap = { reason: "month-full" };
        else if (q.length) { const e = q.shift()!; cell.long = { ep: e.id, kind: "suggested" }; bump(day); }
        else {
          const nearest = c.episodes.filter((e) => !e.published && !e.scheduled && !e.season && e.id !== "000")
            .sort((a, b) => STAGE_ORDER.indexOf(b.stage) - STAGE_ORDER.indexOf(a.stage) || a.id.localeCompare(b.id))[0];
          cell.gap = { reason: "none-ready", ...(nearest ? { nearest: { ep: nearest.id, stage: nearest.stage } } : {}) };
        }
      }
      if (cal?.shorts) cell.shorts = cal.shorts;
      else if (day >= o.today) {
        const q = shortQueues.get(c.id)!;
        for (let k = 0; k < c.shortsPerDay; k++) {
          const i = q.findIndex((x) => x.after < day);
          if (i < 0) break;
          const [s] = q.splice(i, 1);
          cell.shorts.push({ ep: s!.ep, n: s!.n });
        }
      }
    }
  }
  return out;
};

/** حلقات الشهر الطويلة للقنوات كلها: المنشور والمجدول والموسمي فيه */
export const monthLongCount = (channels: CalChannel[], month: string): number =>
  channels.reduce((n, c) => n + c.episodes.filter((e) => (e.published ?? e.scheduled ?? e.season?.date ?? "").startsWith(month)).length, 0);

// ———————————————————— الشورتس ————————————————————

/** الشورتس المقطوعة فعلًا والمتاحة للنشر: ملفها موجود، وحالتها في الخطة لا «منشور» ولا «ملغى» */
export const availableShorts = (files: readonly number[], states: Readonly<Record<number, string | undefined>>): number[] =>
  [...new Set(files)].filter((n) => states[n] !== "published" && states[n] !== "cancelled").sort((a, b) => a - b);

// ———————————————————— «مطلوب منك» ————————————————————

export type OwnerTarget =
  | { kind: "episode"; channel: string; episode: string; tab: "storyboard" | "script" | "episode" | "review" | "publish" }
  | { kind: "section"; channel: string; section: "awaiting" | "ops" };
export type OwnerAction = { priority: number; channel: string; episode?: string; title: string; detail: string; button: string; target: OwnerTarget };

export type ActionEpisode = EpisodeFacts & { title: string; stage: LineStage; season?: { date: string; name: string } };
export type ActionChannel = {
  id: string; name: string; episodes: ActionEpisode[];
  /** قوالب «مقترح» تنتظر اختيار المالك نموذجها (D228) */
  templatesProposed: string[];
  /** ملفات دفعة المحرر على الماك التي لم يرد عليها المحرر بعد */
  editorBatchFiles?: string[];
};

const ar = (n: number) => n.toLocaleString("ar-EG");
const epNo = (id: string) => ar(Number(id));

/** كل ما ينتظر المالك في القنوات الثلاث، الأقرب إلى النشر أولًا */
export const ownerActions = (channels: ActionChannel[]): OwnerAction[] => {
  const out: OwnerAction[] = [];
  for (const c of channels) {
    const ep = (e: ActionEpisode, priority: number, title: string, detail: string, button: string, tab: Extract<OwnerTarget, { kind: "episode" }>["tab"]) =>
      out.push({ priority, channel: c.id, episode: e.id, title: `${c.name} ${epNo(e.id)}: ${title}`, detail, button, target: { kind: "episode", channel: c.id, episode: e.id, tab } });
    for (const e of c.episodes) {
      const p = e.production;
      const name = e.title ? `«${e.title}»` : "";
      if (e.stage === "publish" && p?.masterApproved && !p.publishAllowed) ep(e, 1, "أعطِ إذن النشر", `${name} النسخة النهائية معتمدة وتنتظر إذنك بالنشر.`, "افتح النشر", "publish");
      else if (e.stage === "publish" && readyToPublish(p)) ep(e, 2, "انشرها يدويًا وسجّل رابطها", `${name} جاهزة: النسخة النهائية معتمدة وإذن النشر معطى.`, "افتح النشر", "publish");
      else if (e.stage === "final" && p?.assemblyApproved) ep(e, 3, "شاهد النسخة النهائية (4K) واعتمدها", `${name} التجميع معتمد.`, "افتح النسخة النهائية", "review");
      else if (e.stage === "final") ep(e, 4, "شاهد التجميع كاملًا واعتمده", `${name} اعتُمدت المشاهد كلها.`, "افتح النسخة النهائية", "review");
      else if ((e.stage === "scenes" || e.stage === "voice") && p && !p.preparation && e.scenes) ep(e, 7, "اعتمد التجهيز", `${name} السكريبت جاهز للإنتاج والستوري بورد ينتظرك.`, "افتح التجهيز", "storyboard");
      else if (e.stage === "scenes" && p?.totalScenes) ep(e, 5, "راجع المشاهد واعتمدها", `${name} معتمد ${ar(p.approvedScenes)} من ${ar(p.totalScenes)} مشهدًا.`, "افتح المشاهد", "episode");
      else if (e.stage === "voice") ep(e, 6, "ولّد الصوت الناقص", `${name} ${ar(e.voice.total - e.voice.done)} جملة بلا صوت؛ التوليد بضغطتك وتأكيدك بعد عرض العدد والتكلفة (D151).`, "افتح المشاهد", "episode");
      else if (e.stage === "owner") out.push({ priority: 8, channel: c.id, episode: e.id, title: `${c.name} ${epNo(e.id)}: اعتمد السكريبت`, detail: `${name} مرّ بالمحرر والمراجعة العلمية.`, button: "افتح «بانتظارك»", target: { kind: "section", channel: c.id, section: "awaiting" } });
    }
    if (c.templatesProposed.length) out.push({ priority: 9, channel: c.id, title: `${c.name}: اختر نموذج ${c.templatesProposed.length === 1 ? "قالب مقترح" : `${ar(c.templatesProposed.length)} قوالب مقترحة`}`,
      detail: `${c.templatesProposed.join("، ")} (D228: لا رندر بها قبل اعتمادك).`, button: "افتح «بانتظارك»", target: { kind: "section", channel: c.id, section: "awaiting" } });
    const drafts = c.episodes.filter((e) => e.stage === "draft");
    if (drafts.length) out.push({ priority: 10, channel: c.id, title: `${c.name}: ${ar(drafts.length)} سكريبت لم يُرسل للمحرر`,
      detail: `${drafts.map((e) => epNo(e.id)).join("، ")}. أرسل دفعة المحرر${c.editorBatchFiles?.length ? ` (${c.editorBatchFiles.join("، ")})` : ""} إلى محرر المحتوى، ثم سلّم رده لتسجيل مروره.`,
      button: "افتح «بانتظارك»", target: { kind: "section", channel: c.id, section: "awaiting" } });
    const scholarly = c.episodes.filter((e) => e.stage === "scholarly");
    if (scholarly.length) out.push({ priority: 11, channel: c.id, title: `${c.name}: ${ar(scholarly.length)} سكريبت عند المراجعة العلمية`,
      detail: `${scholarly.map((e) => epNo(e.id)).join("، ")}. أرسل ملف الدفعة إلى المراجع والمدقق، ثم سلّم ردّيهما.`,
      button: "افتح «بانتظارك»", target: { kind: "section", channel: c.id, section: "awaiting" } });
  }
  return out.sort((a, b) => a.priority - b.priority || a.channel.localeCompare(b.channel) || (a.episode ?? "").localeCompare(b.episode ?? ""));
};
