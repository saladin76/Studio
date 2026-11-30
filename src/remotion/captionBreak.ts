import { normalizeArabic } from "../script/quranMeta";

/**
 * قطع أسطر الترجمة (٣٠ نوفمبر، رندر «دفاتر الزمن» 002 c1-s31): لا ينتهي سطر بحرف جر أو أداة تتعلق بما بعدها
 * («لا تُقتل نفسٌ ظلمًا إلا كان على» / «ابن آدم الأول…»). يشترك فيه سطر الترجمة السفلي (CaptionBar، القنوات الثلاث
 * والعمودي) والكابشن العلوي («بالإسلام»، TopCaption). علامة الوقف تبقى أولى نقاط القطع كما كانت.
 */
const WEAK_TAIL = new Set(
  [
    // حروف الجر وأشباهها
    "على", "علي", "من", "الى", "الي", "في", "عن", "حتى", "حتي", "مع", "عند", "منذ", "مذ", "لدى", "لدي", "نحو", "بين", "دون", "قبل", "بعد", "فوق", "تحت", "امام", "خلف", "حول", "ضد", "عبر", "لدن",
    // أدوات لا تقف وحدها آخر السطر
    "لا", "ما", "لم", "لن", "قد", "ان", "انه", "انها", "الا", "او", "ام", "ثم", "بل", "لكن", "كي", "لكي", "اذا", "اذ", "لو", "لولا", "هل", "يا", "كل", "بعض", "غير", "سوى", "ذو", "ذا", "ذات",
    // الأسماء الموصولة والإشارة قبل ما تصفه
    "الذي", "التي", "الذين", "اللذان", "اللتان", "اللواتي", "اللاتي", "هذا", "هذه", "ذلك", "تلك", "هؤلاء", "اولئك",
    // بداية العلم المركب
    "عبد", "ابن", "بن", "بنت", "ابو", "ابي", "ام",
    // وبالواو أو الفاء متصلة
  ].map((w) => normalizeArabic(w)),
);

const bare = (w: string) => normalizeArabic(w.replace(/[«»"“”'()[\]…ـ]/g, "")).trim();

/** آخر السطر لا يصح أن يكون هذه الكلمة (حرف جر أو أداة)، إلا إن انتهت بعلامة وقف */
export const weakLineEnd = (word: string): boolean => {
  const w = word.trim();
  if (/[،,.؟?!:؛…]["»”]?$/.test(w)) return false;
  const b = bare(w);
  if (WEAK_TAIL.has(b)) return true;
  // «وعلى»، «فمن»، «وإلى»… بواو أو فاء متصلة
  return /^[وف]/.test(b) && b.length > 2 && WEAK_TAIL.has(b.slice(1));
};

/**
 * يقسم n كلمات (لا وقف بينها) إلى أسطر لا يزيد أي منها على max، بأقل عدد ممكن من الأسطر وأطوال متقاربة،
 * ولا ينتهي سطر بكلمة ضعيفة (weakLineEnd) ما أمكن؛ وإن تعذّر بالعدد الأدنى يُجرَّب سطر إضافي واحد قبل قبول القطع الضعيف.
 * يعيد أطوال الأسطر بالترتيب.
 */
export const balancedBreaks = (words: string[], max: number): number[] => {
  const n = words.length;
  if (n <= max) return [n];
  const best = (lines: number): { cost: number; sizes: number[] } => {
    const ideal = n / lines;
    // dp[i][k]: أقل تكلفة لأول i كلمات في k أسطر
    const INF = Number.POSITIVE_INFINITY;
    const dp: number[][] = Array.from({ length: n + 1 }, () => Array(lines + 1).fill(INF));
    const from: number[][] = Array.from({ length: n + 1 }, () => Array(lines + 1).fill(-1));
    dp[0]![0] = 0;
    for (let k = 1; k <= lines; k++) {
      for (let i = 1; i <= n; i++) {
        for (let len = 1; len <= Math.min(max, i); len++) {
          const prev = dp[i - len]![k - 1]!;
          if (prev === INF) continue;
          const weak = i < n && weakLineEnd(words[i - 1]!) ? 1000 : 0;
          const c = prev + (len - ideal) ** 2 + weak;
          if (c < dp[i]![k]!) {
            dp[i]![k] = c;
            from[i]![k] = i - len;
          }
        }
      }
    }
    const sizes: number[] = [];
    let i = n;
    for (let k = lines; k > 0; k--) {
      const j = from[i]![k]!;
      if (j < 0) return { cost: INF, sizes: [] };
      sizes.unshift(i - j);
      i = j;
    }
    return { cost: dp[n]![lines]!, sizes };
  };
  const lines = Math.ceil(n / max);
  const a = best(lines);
  if (a.cost < 1000) return a.sizes;
  const b = best(lines + 1);
  return b.cost < a.cost ? b.sizes : a.sizes;
};
