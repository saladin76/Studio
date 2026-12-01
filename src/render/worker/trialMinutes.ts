/**
 * D281: «دقيقة متحركة قبل الحلقة كاملة» (D228 الخطوة ٤) لكل قالب إنتاج جديد بنماذج المالك — مواصفة واحدة لكل قالب:
 * القناة والحلقة وخطة الدقيقة من الكود ونبرة الراوي لتجربة الصوت. يقرؤها `npx bal -c <القناة> worker-trial-minute --template <القالب>`
 * (و`worker-trial-history-minute` القديم اسمًا آخر لـ«التاريخ بالشخصيات»)، وsubmitTrialMinute في macJobs.ts.
 *
 * - «dafatir-history-characters» (D260/D271): أول جمل المشاهد الستة من 024، ونبرة «وثائقي رصين» (الأكثر في «دفاتر الزمن» 001).
 * - «zubdat-real-scenes» (D281، وقرار المالك ١ ديسمبر): أول ستة مشاهد من **001** المعتمدة بنصها حرفًا على لقطات المالك
 *   (src/remotion/zubdat/realScenes/minute001.ts؛ لا من 002 لأنها مسودة، والآية لا تدخل كلام الدقيقة)، ونبرة 001 نفسها
 *   (plan.tone: «درامي»)، فلا نبرة جديدة تُخترع للتجربة.
 */
import type { Plan } from "../../plan/types";
import type { Tone } from "../../voice/tones";

export type TrialMinuteSpec = {
  template: string;
  channel: string;
  /** رقم الحلقة (ثلاثة أرقام) */
  episode: string;
  tone: Tone;
  nameAr: string;
  plan: () => Promise<Plan>;
};

export const TRIAL_MINUTES: Record<string, TrialMinuteSpec> = {
  "dafatir-history-characters": {
    template: "dafatir-history-characters", channel: "dafatir-alzaman", episode: "024", tone: "documentary", nameAr: "التاريخ بالشخصيات",
    plan: async () => (await import("../../remotion/dafatir/historyChars/shots")).minutePlan(),
  },
  "zubdat-real-scenes": {
    template: "zubdat-real-scenes", channel: "zubdat-alkutub", episode: "001", tone: "dramatic", nameAr: "مشاهد حقيقية وحركة",
    plan: async () => (await import("../../remotion/zubdat/realScenes/shots")).rsMinutePlan(),
  },
};

export const trialMinuteSpec = (template: string, channel?: string): TrialMinuteSpec => {
  const s = TRIAL_MINUTES[template];
  if (!s) throw new Error(`لا دقيقة تجريبية للقالب «${template}». المتاح: ${Object.keys(TRIAL_MINUTES).join("، ")}`);
  if (channel && channel !== s.channel) throw new Error(`الدقيقة التجريبية لـ«${s.nameAr}» في قناة ${s.channel}: npx bal -c ${s.channel} worker-trial-minute --template ${template} …`);
  return s;
};
