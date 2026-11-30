/**
 * مكتبة أزياء الحضارات لشخصيات «دفاتر الزمن» بلا ملامح (D259؛ واعتماد المالك للوحة النِّسَب ٣٠ نوفمبر بأربعة تعديلات).
 *
 * لكل حضارة زيّ عام بلا تفاصيل غير ثابتة: القطع التي تشهد بها الآثار والمصادر إجمالًا (لا شعار ولا نقش ولا رتبة ولا لباس
 * ملك أو كاهن)، بألوان صبغات عامة. **لا عمامة ولا جلابية عربية لعصر غير عربي.**
 *   يونان: خيتون وهيماتيون (رداء ملفوف على كتف بطيات مقوّسة لينة)، وشعر قصير، وصندل.
 *   فارس: قميص بأكمام وسروال، وقلنسوة لبّاد لينة، وكندس على الكتفين. (القائد الفارسي العام في سالاميس بالقطع نفسها بلا أي علامة ملك.)
 *   عيلام: ثوب طويل بحزام، وعصابة رأس على شعر قصير.
 *   مصر القديمة: ثوب كتان أبيض وطوق، وشعر مستعار قصير، بلا لحية.
 *   الرافدين: شال ملفوف بأهداب، وعصابة رأس على شعر طويل.
 * اللحى كتلة طبيعية مستديرة (قصيرة لليوناني، وأطول بخصلات للفارسي ولابن الرافدين)، لا مستطيلًا يغطي الوجه.
 *
 * المرأة: الحشمة نفسها في كل الحضارات (ثوب واسع إلى الكعبين بلا حزام ولا خصر، وساتر إلى ما تحت الصدر، D249)، ولكل حضارة
 * طريقة لفّ وقماش وزينة بسيطة تميزها، لا شكل حجاب حديث:
 *   يونانية: الهيماتيون من فوق الرأس ملفوفًا قُطريًا على الصدر حتى الركبة، وحاشية ذهبية، وخيتون بثنيات.
 *   فارسية: قلنسوة مستديرة يتدلى منها خمار طويل خلف الظهر، وغطاء حول الوجه، وكاب قصير إلى ما تحت الصدر بحاشية نقاط ذهبية.
 *   مصرية: شال كتان أبيض على الرأس والكتفين يتقاطع على الصدر، وعصابة ملوّنة، وطوق عريض ملوّن، وثوب بثنيات دقيقة.
 *   رافدية: خمار بأهداب، وشال بأهداب ملفوف على الصدر، وعقد خرز.
 *
 * بيانات وحدها: يرسمها EraFigure.tsx.
 */

export const CIVS = ["greek", "persian", "elamite", "egyptian", "mesopotamian"] as const;
export type Civ = (typeof CIVS)[number];
export const CIV_AR: Record<Civ, string> = { greek: "يوناني", persian: "فارسي", elamite: "عيلامي", egyptian: "مصري قديم", mesopotamian: "من الرافدين" };
export type Sex = "man" | "woman";

export type WomanWrap = "greek-mantle" | "persian-crown-veil" | "egyptian-shawl" | "meso-fringed";
export type Costume = {
  civ: Civ;
  sex: Sex;
  nameAr: string;
  partsAr: string[];
  skin: string;
  tunic: { color: string; trim: string; hem: number; sleeves: "short" | "long"; pleats?: boolean };
  mantle?: { kind: "himation" | "kandys" | "fringed-shawl"; color: string; trim: string };
  /** لفّة المرأة: لونها الأساسي والثاني وحاشيتها */
  wrap?: { kind: WomanWrap; color: string; second: string; trim: string };
  legs: "bare-sandal" | "trousers" | "covered";
  trousers?: string;
  head: "hair-short" | "felt-cap" | "wig" | "headband-long-hair" | "fillet-short-hair" | "bronze-cap" | "wrap";
  headColor: string;
  beard?: { color: string; kind: "short" | "long-round" | "long-curled" };
  belt?: string;
  collar?: string;
};

const SKIN = { light: "#E0B08A", mid: "#C98E62", warm: "#B87A52" } as const;

export const COSTUMES = {
  "greek-man": {
    civ: "greek", sex: "man", nameAr: "رجل يوناني", partsAr: ["خيتون", "هيماتيون", "صندل"], skin: SKIN.light,
    tunic: { color: "#EDE3CF", trim: "#A9563A", hem: 1.75, sleeves: "short" },
    mantle: { kind: "himation", color: "#A9563A", trim: "#6E3322" },
    legs: "bare-sandal", head: "hair-short", headColor: "#3A2A22", beard: { color: "#3A2A22", kind: "short" }, belt: "#8A6A4A",
  },
  "greek-elder": {
    civ: "greek", sex: "man", nameAr: "شيخ يوناني", partsAr: ["خيتون", "هيماتيون"], skin: SKIN.light,
    tunic: { color: "#E6DDCB", trim: "#5E6E5A", hem: 0.3, sleeves: "short" },
    mantle: { kind: "himation", color: "#6E7E62", trim: "#3E4A36" },
    legs: "covered", head: "hair-short", headColor: "#D8D2C6", beard: { color: "#E2DDD2", kind: "short" }, belt: "#8A6A4A",
  },
  "greek-youth": {
    civ: "greek", sex: "man", nameAr: "شاب يوناني", partsAr: ["خيتون قصير", "هيماتيون خفيف"], skin: SKIN.light,
    tunic: { color: "#F1E9D8", trim: "#3E6E8E", hem: 1.8, sleeves: "short" },
    mantle: { kind: "himation", color: "#3E6E8E", trim: "#244A62" },
    legs: "bare-sandal", head: "hair-short", headColor: "#5A3E26", belt: "#8A6A4A",
  },
  "greek-historian": {
    civ: "greek", sex: "man", nameAr: "مؤرخ يوناني (عام بلا اسم)", partsAr: ["خيتون", "هيماتيون"], skin: SKIN.light,
    tunic: { color: "#EAE0CA", trim: "#7A4A6A", hem: 0.3, sleeves: "short" },
    mantle: { kind: "himation", color: "#7A4A6A", trim: "#4A2A40" },
    legs: "covered", head: "hair-short", headColor: "#4A3426", beard: { color: "#4A3426", kind: "short" }, belt: "#8A6A4A",
  },
  "greek-commander": {
    civ: "greek", sex: "man", nameAr: "قائد يوناني (عام)", partsAr: ["خيتون قصير", "رداء", "خوذة برونز"], skin: SKIN.mid,
    tunic: { color: "#E8DCC2", trim: "#8E2F23", hem: 1.85, sleeves: "short" },
    mantle: { kind: "himation", color: "#8E2F23", trim: "#5A1A14" },
    legs: "bare-sandal", head: "bronze-cap", headColor: "#B08A4A", beard: { color: "#2A201A", kind: "short" }, belt: "#6B4A2A",
  },
  "greek-woman": {
    civ: "greek", sex: "woman", nameAr: "امرأة يونانية", partsAr: ["خيتون بثنيات", "هيماتيون ملفوف من فوق الرأس"], skin: SKIN.light,
    tunic: { color: "#DCD2C2", trim: "#7A8A9A", hem: 0.12, sleeves: "long", pleats: true },
    wrap: { kind: "greek-mantle", color: "#4E6A7A", second: "#3A5262", trim: "#C9A25A" },
    legs: "covered", head: "wrap", headColor: "#4E6A7A",
  },
  "persian-man": {
    civ: "persian", sex: "man", nameAr: "رجل فارسي", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد", "كندس"], skin: SKIN.mid,
    tunic: { color: "#8E3E4E", trim: "#C9A25A", hem: 1.85, sleeves: "long" },
    mantle: { kind: "kandys", color: "#2E4A5A", trim: "#C9A25A" },
    legs: "trousers", trousers: "#4E6A5A", head: "felt-cap", headColor: "#B8864A", beard: { color: "#2A201A", kind: "long-round" }, belt: "#C9A25A",
  },
  "persian-youth": {
    civ: "persian", sex: "man", nameAr: "شاب فارسي", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد"], skin: SKIN.mid,
    tunic: { color: "#5A6E8E", trim: "#D9C08C", hem: 1.85, sleeves: "long" },
    legs: "trousers", trousers: "#7A5A3A", head: "felt-cap", headColor: "#D2B48A", belt: "#D9C08C",
  },
  "persian-scribe": {
    civ: "persian", sex: "man", nameAr: "كاتب فارسي", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد"], skin: SKIN.mid,
    tunic: { color: "#3E6A62", trim: "#D9C08C", hem: 1.7, sleeves: "long" },
    legs: "trousers", trousers: "#5A4A3A", head: "felt-cap", headColor: "#E2CFA6", beard: { color: "#2A201A", kind: "long-round" }, belt: "#D9C08C",
  },
  "persian-traveler": {
    civ: "persian", sex: "man", nameAr: "مسافر فارسي", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد", "كندس"], skin: SKIN.mid,
    tunic: { color: "#9A6A3A", trim: "#5A3A22", hem: 1.85, sleeves: "long" },
    mantle: { kind: "kandys", color: "#5A4A3A", trim: "#C9A25A" },
    legs: "trousers", trousers: "#5E5A4A", head: "felt-cap", headColor: "#8A6A4A", beard: { color: "#2A201A", kind: "long-round" }, belt: "#5A3A22",
  },
  // مشهد سالاميس (قرار المالك ٣٠ نوفمبر): فارسي عام صامت بلا اسم، بلباس الركوب العادي نفسه؛ لا تاج ولا كيداريس ولا صولجان
  // ولا مظلة ولا عرش ولا أرجوان ملكي ولا حاشية ذهبية، فلا يُفهم منه ملك.
  "persian-commander": {
    civ: "persian", sex: "man", nameAr: "قائد فارسي (عام بلا اسم ولا تاج)", partsAr: ["قميص بأكمام", "سروال", "قلنسوة لبّاد", "كندس سادة", "حذاء"], skin: SKIN.mid,
    tunic: { color: "#7A5A3E", trim: "#4E3A28", hem: 1.85, sleeves: "long" },
    mantle: { kind: "kandys", color: "#4A4E3E", trim: "#33362A" },
    legs: "trousers", trousers: "#5A4E3E", head: "felt-cap", headColor: "#A08A66", beard: { color: "#2A201A", kind: "long-round" }, belt: "#4E3A28",
  },
  "elamite-man": {
    civ: "elamite", sex: "man", nameAr: "رجل عيلامي", partsAr: ["ثوب طويل بحزام", "عصابة رأس"], skin: SKIN.warm,
    tunic: { color: "#B07A3A", trim: "#4A3A6A", hem: 0.3, sleeves: "long" },
    legs: "covered", head: "fillet-short-hair", headColor: "#241A16", beard: { color: "#241A16", kind: "long-round" }, belt: "#4A3A6A",
  },
  "persian-woman": {
    civ: "persian", sex: "woman", nameAr: "امرأة فارسية", partsAr: ["ثوب بأكمام وثنيات", "قلنسوة وخمار خلف الظهر", "كاب قصير"], skin: SKIN.mid,
    tunic: { color: "#8E3A4A", trim: "#C9A25A", hem: 0.12, sleeves: "long", pleats: true },
    wrap: { kind: "persian-crown-veil", color: "#D2B98A", second: "#5A3A5A", trim: "#E2C46A" },
    legs: "covered", head: "wrap", headColor: "#D2B98A",
  },
  "egyptian-man": {
    civ: "egyptian", sex: "man", nameAr: "رجل مصري قديم", partsAr: ["ثوب كتان طويل", "طوق", "شعر مستعار قصير"], skin: SKIN.warm,
    tunic: { color: "#F2EBDD", trim: "#3E6E8E", hem: 0.25, sleeves: "short", pleats: true },
    legs: "covered", head: "wig", headColor: "#1E1A1C", collar: "#3E6E8E", belt: "#C8A15A",
  },
  "egyptian-woman": {
    civ: "egyptian", sex: "woman", nameAr: "امرأة مصرية قديمة", partsAr: ["ثوب كتان بثنيات دقيقة", "شال كتان متقاطع", "طوق وعصابة"], skin: SKIN.warm,
    tunic: { color: "#F3EDE0", trim: "#3E6E8E", hem: 0.12, sleeves: "long", pleats: true },
    wrap: { kind: "egyptian-shawl", color: "#FBF6EA", second: "#3E6E8E", trim: "#C8A15A" },
    legs: "covered", head: "wrap", headColor: "#FBF6EA",
  },
  "mesopotamian-man": {
    civ: "mesopotamian", sex: "man", nameAr: "رجل من الرافدين", partsAr: ["شال ملفوف بأهداب", "عصابة رأس"], skin: SKIN.mid,
    tunic: { color: "#C9B48C", trim: "#7A5A3A", hem: 0.25, sleeves: "short" },
    mantle: { kind: "fringed-shawl", color: "#8A5A3A", trim: "#D9B870" },
    legs: "covered", head: "headband-long-hair", headColor: "#241A16", beard: { color: "#241A16", kind: "long-curled" },
  },
  "mesopotamian-woman": {
    civ: "mesopotamian", sex: "woman", nameAr: "امرأة من الرافدين", partsAr: ["ثوب", "خمار وشال بأهداب", "عقد خرز"], skin: SKIN.mid,
    tunic: { color: "#6B4A3A", trim: "#D9B870", hem: 0.12, sleeves: "long" },
    wrap: { kind: "meso-fringed", color: "#B9A27A", second: "#8A5A3A", trim: "#E2C46A" },
    legs: "covered", head: "wrap", headColor: "#B9A27A",
  },
} as const satisfies Record<string, Costume>;
export type CostumeId = keyof typeof COSTUMES;
export const costume = (id: CostumeId): Costume => COSTUMES[id];
/** الأزياء الأساسية في لوحة النِّسَب والأزياء (رجل وامرأة لكل حضارة كبرى) */
export const BASE_COSTUMES: CostumeId[] = ["greek-man", "greek-woman", "persian-man", "persian-woman", "egyptian-man", "egyptian-woman", "mesopotamian-man", "mesopotamian-woman"];

/** النِّسَب: قرابة سبعة رؤوس (نِسَب النموذج «ب») بأسلوب «أ» المبسّط */
export const HEADS_TALL = 7;
