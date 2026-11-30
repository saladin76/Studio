/**
 * «حلقة تجارب» لكل قناة (D265، بلاغ المالك ٣٠ نوفمبر): تجارب الصوت والرندر معزولة عن حلقات الإنتاج.
 *
 * - رقمها محجوز **999** في كل قناة (`999-tajarib`)، حلقة كاملة بسكريبت (لا مختبر 900-… بلا script.md، فالمختبر لا تُفتح
 *   فيه «الجمل» ولا يُولَّد فيه صوت جملة).
 * - خارج الجدول (لا موعد نشر، ولا شورتس في جدول القناة)، وخارج خط الإنتاج (طابور المحرر والمراجعة، و«خطة-٢٠»، وتقرير الليل،
 *   ودور القناة في طابور الويندوز D245: مهامها بعد كل حلقات الإنتاج ولا تأخذ الدور)، وخارج النشر (لا إذن نشر، ولا سجل نشر،
 *   ولا حزمة شورتس، ولا تسليم إلى Drive).
 * - يجوز فيها ما يجوز في أي حلقة من أفعال المالك على جملة واحدة (تجربة نطق أو نبرة بضغطته وتأكيده)، بالبوابات نفسها:
 *   لا آية ولا بسملة للصوت، ولا توليد آلي.
 */
export const TRIAL_EPISODE = "999";
export const TRIAL_SLUG = "tajarib";
export const TRIAL_DIR = `${TRIAL_EPISODE}-${TRIAL_SLUG}`;
export const TRIAL_LABEL = "حلقة تجارب";

/** رقم الحلقة («999») أو اسم مجلدها («999-tajarib») أو مسار فيه مجلدها */
export const isTrialEpisode = (episodeOrPath: string | null | undefined): boolean => {
  if (!episodeOrPath) return false;
  const s = String(episodeOrPath);
  if (s === TRIAL_EPISODE) return true;
  return s.split(/[\\/]/).some((part) => /^999-/.test(part));
};

/** يرفض فعلًا لا يخص حلقة التجارب (النشر والجدول وخط الإنتاج) برسالة عربية واضحة */
export const assertNotTrial = (episodeOrPath: string | null | undefined, what: string): void => {
  if (isTrialEpisode(episodeOrPath))
    throw new Error(`«${TRIAL_LABEL}» (${TRIAL_EPISODE}) للتجارب وحدها: لا ${what} لها. الصوت والرندر فيها تجربة لا تُنشر ولا تُجدول.`);
};

/** قائمة مجلدات حلقات بلا حلقة التجارب (لخط الإنتاج والجدول والتقارير) */
export const withoutTrial = <T extends string>(dirs: readonly T[]): T[] => dirs.filter((d) => !isTrialEpisode(d));
