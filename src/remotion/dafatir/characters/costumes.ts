/**
 * مكتبة أزياء الحضارات لشخصيات «دفاتر الزمن» بلا ملامح (قرار المالك ٣٠ نوفمبر؛ D249).
 *
 * لكل حضارة زيّ عام بلا تفاصيل غير ثابتة: القطع التي تشهد بها الآثار والمصادر لكل حضارة إجمالًا (لا شعار ولا نقش ولا
 * رتبة ولا لباس ملك أو كاهن)، وبألوان صبغات عامة. **لا عمامة ولا جلابية عربية لعصر غير عربي.**
 *   يونان: خيتون (قميص كتان) وهيماتيون (رداء صوف ملفوف على كتف)، وشعر قصير، وصندل.
 *   فارس: قميص بأكمام طويلة وسروال، وقلنسوة لبّاد لينة تغطي الرأس والأذنين والرقبة، وكندس (معطف على الكتفين).
 *   مصر القديمة: ثوب كتان أبيض طويل وطوق بسيط، وشعر مستعار قصير، ولا لحية.
 *   الرافدين: شال ملفوف بأهداب حتى الكعبين، وعصابة رأس، ولحية طويلة.
 * المرأة في الحضارات كلها: ثوب واسع مستقيم إلى الكعبين بلا حزام ولا خصر، وغطاء رأس ساتر إلى الصدر (D249).
 *
 * بيانات وحدها: يرسمها EraFigure.tsx. لا تدخل الإنتاج قبل اعتماد المالك للوحة النِّسَب والأزياء (D228).
 */

export const CIVS = ["greek", "persian", "egyptian", "mesopotamian"] as const;
export type Civ = (typeof CIVS)[number];
export const CIV_AR: Record<Civ, string> = { greek: "يوناني", persian: "فارسي", egyptian: "مصري قديم", mesopotamian: "من الرافدين" };
export type Sex = "man" | "woman";

export type Costume = {
  civ: Civ;
  sex: Sex;
  /** اسم الزي بالعربية وقطعه (تُكتب تحته في لوحة الأزياء) */
  nameAr: string;
  partsAr: string[];
  skin: string;
  /** القطعة الداخلية: لونها وحاشيتها وطولها (ارتفاع طرفها عن الأرض بوحدة الرأس) وأكمامها */
  tunic: { color: string; trim: string; hem: number; sleeves: "short" | "long" };
  /** الرداء الخارجي */
  mantle?: { kind: "himation" | "kandys" | "fringed-shawl" | "veil-mantle"; color: string; trim: string };
  legs: "bare-sandal" | "trousers" | "covered";
  trousers?: string;
  head: "hair-short" | "felt-cap" | "wig" | "headband-long-hair" | "veil";
  headColor: string;
  beard?: string;
  belt?: string;
  collar?: string;
};

const SKIN = { light: "#E0B08A", mid: "#C98E62", warm: "#B87A52" } as const;

export const COSTUMES = {
  "greek-man": {
    civ: "greek", sex: "man", nameAr: "رجل يوناني", partsAr: ["خيتون", "هيماتيون", "صندل"], skin: SKIN.light,
    tunic: { color: "#EDE3CF", trim: "#A9563A", hem: 1.75, sleeves: "short" },
    mantle: { kind: "himation", color: "#A9563A", trim: "#6E3322" },
    legs: "bare-sandal", head: "hair-short", headColor: "#3A2A22", beard: "#3A2A22", belt: "#8A6A4A",
  },
  "greek-woman": {
    civ: "greek", sex: "woman", nameAr: "امرأة يونانية", partsAr: ["خيتون طويل", "هيماتيون على الرأس"], skin: SKIN.light,
    tunic: { color: "#DCD2C2", trim: "#7A8A9A", hem: 0.12, sleeves: "long" },
    mantle: { kind: "veil-mantle", color: "#4E6A7A", trim: "#2E4452" },
    legs: "covered", head: "veil", headColor: "#4E6A7A",
  },
  "persian-man": {
    civ: "persian", sex: "man", nameAr: "رجل فارسي", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد", "كندس"], skin: SKIN.mid,
    tunic: { color: "#8E3E4E", trim: "#C9A25A", hem: 1.85, sleeves: "long" },
    mantle: { kind: "kandys", color: "#2E4A5A", trim: "#C9A25A" },
    legs: "trousers", trousers: "#4E6A5A", head: "felt-cap", headColor: "#B8864A", beard: "#2A201A", belt: "#C9A25A",
  },
  "persian-woman": {
    civ: "persian", sex: "woman", nameAr: "امرأة فارسية", partsAr: ["ثوب طويل بأكمام", "غطاء رأس ورداء"], skin: SKIN.mid,
    tunic: { color: "#8E3A4A", trim: "#C9A25A", hem: 0.12, sleeves: "long" },
    mantle: { kind: "veil-mantle", color: "#D2B98A", trim: "#9A7A4A" },
    legs: "covered", head: "veil", headColor: "#D2B98A",
  },
  "egyptian-man": {
    civ: "egyptian", sex: "man", nameAr: "رجل مصري قديم", partsAr: ["ثوب كتان طويل", "طوق", "شعر مستعار قصير"], skin: SKIN.warm,
    tunic: { color: "#F2EBDD", trim: "#3E6E8E", hem: 0.25, sleeves: "short" },
    legs: "covered", head: "wig", headColor: "#1E1A1C", collar: "#3E6E8E", belt: "#C8A15A",
  },
  "egyptian-woman": {
    civ: "egyptian", sex: "woman", nameAr: "امرأة مصرية قديمة", partsAr: ["ثوب كتان واسع", "غطاء رأس"], skin: SKIN.warm,
    tunic: { color: "#EFE6D2", trim: "#3E6E8E", hem: 0.12, sleeves: "long" },
    mantle: { kind: "veil-mantle", color: "#6A8A86", trim: "#3E5A56" },
    legs: "covered", head: "veil", headColor: "#6A8A86",
  },
  "mesopotamian-man": {
    civ: "mesopotamian", sex: "man", nameAr: "رجل من الرافدين", partsAr: ["شال ملفوف بأهداب", "عصابة رأس"], skin: SKIN.mid,
    tunic: { color: "#C9B48C", trim: "#7A5A3A", hem: 0.25, sleeves: "short" },
    mantle: { kind: "fringed-shawl", color: "#8A5A3A", trim: "#D9B870" },
    legs: "covered", head: "headband-long-hair", headColor: "#241A16", beard: "#241A16",
  },
  "mesopotamian-woman": {
    civ: "mesopotamian", sex: "woman", nameAr: "امرأة من الرافدين", partsAr: ["ثوب بأهداب", "غطاء رأس"], skin: SKIN.mid,
    tunic: { color: "#6B4A3A", trim: "#D9B870", hem: 0.12, sleeves: "long" },
    mantle: { kind: "veil-mantle", color: "#B9A27A", trim: "#7A6440" },
    legs: "covered", head: "veil", headColor: "#B9A27A",
  },
} as const satisfies Record<string, Costume>;
export type CostumeId = keyof typeof COSTUMES;
export const costume = (id: CostumeId): Costume => COSTUMES[id];

/** النِّسَب: قرابة سبعة رؤوس (نِسَب النموذج «ب») بأسلوب «أ» المبسّط */
export const HEADS_TALL = 7;
