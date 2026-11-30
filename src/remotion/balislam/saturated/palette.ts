/**
 * ألوان شخصيات «بالإسلام» المشبعة (D278، مقترح): نفس عائلات اللوحة النهارية الأربع (D248: كريمي، ذهبي، أخضر، فيروزي)
 * بتشبّع أعلى وإضاءة نهار، محسوبة في فضاء OKLCH بـculori فتتساوى درجات الظل والضوء في كل لون (لا خلط بالرمادي
 * ولا بالبني كما كان: الخلط بـ#2A1E14 هو ما جعل الألوان القديمة باهتة). وألوان المكان من هوية «باء التشغيل»
 * (نحاس، زمرد، ورد، ذهب) لا على الشخصيات.
 */
import { clampChroma, formatHex } from "culori";
import type { CharacterPaletteToken } from "../../../plan/characterPolicy";

export type Finish = "a" | "b" | "c";

/** درجة في OKLCH مقصوصة إلى حدود sRGB */
export const tone = (l: number, c: number, h: number): string => formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch"));

/** سلّم لون واحد: الأساس، والظل (أغمق بتشبّع أعلى قليلًا)، والعميق (للتدرج والخط في «ج»)، والضوء */
export type Ramp = { base: string; shade: string; deep: string; light: string; token: CharacterPaletteToken | "skin" | "hair" | "neutral" };
export const ramp = (l: number, c: number, h: number, token: Ramp["token"]): Ramp => ({
  base: tone(l, c, h),
  shade: tone(l - 0.11, c * 1.06, h - 4),
  deep: tone(l - 0.24, c * 0.95, h - 8),
  light: tone(Math.min(0.97, l + 0.08), c * 0.82, h + 4),
  token,
});

/** رموز اللوحة النهارية بزواياها في OKLCH (من CHARACTER_PALETTE نفسها: الفيروزي ١٨٩، الأخضر ١٥٣، الذهبي ٨٠، الكريمي ٨٦) */
const H = { turq: 188, green: 152, gold: 78, cream: 86 } as const;

export type RoleKey = "elder" | "young" | "woman" | "child";
export type Outfit = {
  /** الثوب أو القميص أو العباءة */
  top: Ramp;
  /** البنطال (الشاب والطفل) */
  bottom: Ramp;
  /** الصديري للرجل الكبير، أو الخمار للمرأة */
  over: Ramp;
  /** الطاقية للرجل الكبير */
  cap?: Ramp;
  shoes: Ramp;
  hair: Ramp;
};

const SKIN = ramp(0.75, 0.085, 58, "skin");
const HAIR_DARK = ramp(0.31, 0.035, 50, "hair");
const HAIR_GREY = ramp(0.86, 0.012, 80, "hair");

export const skin = SKIN;

/** ثلاث لوحات: أ نضرة، ب دافئة، ج قوية؛ كل دور بلونين أو ثلاثة من العائلات الأربع وحدها */
export const OUTFITS: Record<Finish, Record<RoleKey, Outfit>> = {
  a: {
    elder: { top: ramp(0.95, 0.03, H.cream, "cream"), over: ramp(0.56, 0.15, H.green, "calm-green"), bottom: ramp(0.95, 0.03, H.cream, "cream"), cap: ramp(0.98, 0.012, H.cream, "cream"), shoes: ramp(0.5, 0.09, 60, "gold"), hair: HAIR_GREY },
    young: { top: ramp(0.65, 0.14, H.turq, "turquoise"), bottom: ramp(0.42, 0.075, 205, "turquoise"), over: ramp(0.65, 0.14, H.turq, "turquoise"), shoes: ramp(0.93, 0.03, H.cream, "cream"), hair: HAIR_DARK },
    woman: { top: ramp(0.53, 0.14, H.green + 4, "calm-green"), over: ramp(0.79, 0.16, H.gold - 4, "gold"), bottom: ramp(0.53, 0.14, H.green + 4, "calm-green"), shoes: ramp(0.45, 0.08, 60, "gold"), hair: HAIR_DARK },
    child: { top: ramp(0.81, 0.165, H.gold + 6, "gold"), bottom: ramp(0.58, 0.12, H.turq + 2, "turquoise"), over: ramp(0.81, 0.165, H.gold + 6, "gold"), shoes: ramp(0.6, 0.15, 30, "gold"), hair: HAIR_DARK },
  },
  b: {
    elder: { top: ramp(0.86, 0.075, H.gold, "gold"), over: ramp(0.5, 0.11, H.turq + 6, "turquoise"), bottom: ramp(0.86, 0.075, H.gold, "gold"), cap: ramp(0.97, 0.015, H.cream, "cream"), shoes: ramp(0.45, 0.08, 55, "gold"), hair: HAIR_GREY },
    young: { top: ramp(0.63, 0.165, H.green - 4, "calm-green"), bottom: ramp(0.8, 0.065, H.gold, "gold"), over: ramp(0.63, 0.165, H.green - 4, "calm-green"), shoes: ramp(0.45, 0.06, 60, "gold"), hair: HAIR_DARK },
    woman: { top: ramp(0.71, 0.15, H.gold - 10, "gold"), over: ramp(0.6, 0.12, H.turq + 2, "turquoise"), bottom: ramp(0.71, 0.15, H.gold - 10, "gold"), shoes: ramp(0.42, 0.07, 60, "gold"), hair: HAIR_DARK },
    child: { top: ramp(0.7, 0.15, H.turq - 4, "turquoise"), bottom: ramp(0.55, 0.1, H.gold - 14, "gold"), over: ramp(0.7, 0.15, H.turq - 4, "turquoise"), shoes: ramp(0.92, 0.03, H.cream, "cream"), hair: HAIR_DARK },
  },
  c: {
    elder: { top: ramp(0.96, 0.02, H.cream, "cream"), over: ramp(0.7, 0.155, H.gold - 10, "gold"), bottom: ramp(0.96, 0.02, H.cream, "cream"), cap: ramp(0.98, 0.012, H.cream, "cream"), shoes: ramp(0.45, 0.08, 55, "gold"), hair: HAIR_GREY },
    young: { top: ramp(0.79, 0.165, H.gold, "gold"), bottom: ramp(0.43, 0.095, H.green + 4, "calm-green"), over: ramp(0.79, 0.165, H.gold, "gold"), shoes: ramp(0.93, 0.03, H.cream, "cream"), hair: HAIR_DARK },
    woman: { top: ramp(0.56, 0.125, H.turq + 4, "turquoise"), over: ramp(0.6, 0.15, H.green, "calm-green"), bottom: ramp(0.56, 0.125, H.turq + 4, "turquoise"), shoes: ramp(0.42, 0.07, 60, "gold"), hair: HAIR_DARK },
    child: { top: ramp(0.66, 0.175, H.green - 6, "calm-green"), bottom: ramp(0.45, 0.085, H.turq + 10, "turquoise"), over: ramp(0.66, 0.175, H.green - 6, "calm-green"), shoes: ramp(0.65, 0.15, 30, "gold"), hair: HAIR_DARK },
  },
};

/** صديق ثانٍ وثالث في الجلسة (عامة الناس): نفس هيكل الشاب بألوان أخرى من العائلات نفسها */
export const FRIEND_OUTFITS: Record<Finish, [Outfit, Outfit]> = {
  a: [
    { ...OUTFITS.a.young, top: ramp(0.8, 0.15, H.gold, "gold"), bottom: ramp(0.45, 0.06, 60, "gold") },
    { ...OUTFITS.a.young, top: ramp(0.6, 0.15, H.green, "calm-green"), bottom: ramp(0.85, 0.05, H.cream, "cream") },
  ],
  b: [
    { ...OUTFITS.b.young, top: ramp(0.66, 0.13, H.turq, "turquoise"), bottom: ramp(0.42, 0.07, 205, "turquoise") },
    { ...OUTFITS.b.young, top: ramp(0.94, 0.03, H.cream, "cream"), bottom: ramp(0.5, 0.1, H.green, "calm-green") },
  ],
  c: [
    { ...OUTFITS.c.young, top: ramp(0.62, 0.14, H.turq, "turquoise"), bottom: ramp(0.85, 0.05, H.cream, "cream") },
    { ...OUTFITS.c.young, top: ramp(0.6, 0.16, H.green, "calm-green"), bottom: ramp(0.42, 0.06, 60, "gold") },
  ],
};

/** الحداد في مشهد الكير: لباس عمل ساتر ومريلة جلد */
export const SMITH_OUTFIT: Record<Finish, Outfit> = {
  a: { ...OUTFITS.a.young, top: ramp(0.6, 0.12, H.turq + 8, "turquoise"), bottom: ramp(0.4, 0.06, 60, "gold"), over: ramp(0.55, 0.11, 55, "gold") },
  b: { ...OUTFITS.b.young, top: ramp(0.58, 0.12, H.green, "calm-green"), bottom: ramp(0.4, 0.06, 60, "gold"), over: ramp(0.52, 0.11, 55, "gold") },
  c: { ...OUTFITS.c.young, top: ramp(0.6, 0.12, H.turq + 8, "turquoise"), bottom: ramp(0.4, 0.06, 60, "gold"), over: ramp(0.55, 0.12, 50, "gold") },
};

/** ألوان المكان: نهار فاتح من هوية «باء التشغيل» (نحاس #B4532F، زمرد #1E6B5C، ورد #C2566B، ذهب #D9A441) بدرجات مشبعة */
export type World = { sky: [string, string]; wall: string; wallShade: string; floor: string; floorLine: string; copper: Ramp; emerald: Ramp; rose: Ramp; gold: Ramp; cream: Ramp; turq: Ramp; ink: string; text: string; sun: string };
export const WORLD: Record<Finish, World> = {
  a: { sky: [tone(0.83, 0.09, 200), tone(0.96, 0.03, 190)], wall: tone(0.95, 0.035, 85), wallShade: tone(0.89, 0.05, 80), floor: tone(0.86, 0.07, 75), floorLine: tone(0.78, 0.08, 70), copper: ramp(0.6, 0.15, 42, "neutral"), emerald: ramp(0.52, 0.1, 175, "neutral"), rose: ramp(0.63, 0.15, 12, "neutral"), gold: ramp(0.8, 0.15, 80, "neutral"), cream: ramp(0.96, 0.03, 86, "neutral"), turq: ramp(0.7, 0.13, 188, "neutral"), ink: tone(0.27, 0.04, 45), text: tone(0.3, 0.04, 45), sun: tone(0.9, 0.15, 90) },
  b: { sky: [tone(0.88, 0.08, 75), tone(0.97, 0.03, 85)], wall: tone(0.93, 0.05, 80), wallShade: tone(0.86, 0.07, 72), floor: tone(0.8, 0.09, 60), floorLine: tone(0.72, 0.1, 55), copper: ramp(0.58, 0.15, 40, "neutral"), emerald: ramp(0.5, 0.1, 175, "neutral"), rose: ramp(0.62, 0.15, 10, "neutral"), gold: ramp(0.8, 0.15, 78, "neutral"), cream: ramp(0.96, 0.035, 85, "neutral"), turq: ramp(0.68, 0.12, 190, "neutral"), ink: tone(0.28, 0.05, 45), text: tone(0.3, 0.05, 45), sun: tone(0.92, 0.14, 85) },
  c: { sky: [tone(0.8, 0.1, 210), tone(0.95, 0.035, 195)], wall: tone(0.96, 0.03, 90), wallShade: tone(0.9, 0.045, 85), floor: tone(0.84, 0.075, 70), floorLine: tone(0.74, 0.09, 65), copper: ramp(0.6, 0.16, 42, "neutral"), emerald: ramp(0.5, 0.11, 175, "neutral"), rose: ramp(0.62, 0.16, 12, "neutral"), gold: ramp(0.8, 0.16, 80, "neutral"), cream: ramp(0.97, 0.025, 88, "neutral"), turq: ramp(0.68, 0.13, 190, "neutral"), ink: tone(0.24, 0.04, 40), text: tone(0.27, 0.04, 40), sun: tone(0.92, 0.15, 90) },
};
