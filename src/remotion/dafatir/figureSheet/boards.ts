/**
 * لوحة النِّسَب والأزياء لشخصيات «دفاتر الزمن» (قرار المالك ٣٠ نوفمبر بعد اختيار نماذج «التاريخ بالشخصيات»، D228):
 * ثلاث صور تُعتمد **قبل** تغيير مشاهد «التاريخ بالشخصيات»: رجل يوناني، ورجل فارسي، وامرأة (يونانية)، لكل منها منظر أمامي
 * وثلاثة أرباع بنِسَب النموذج «ب» (قرابة سبعة رؤوس) بأسلوب «أ» المبسّط، ومعها بقية مكتبة الأزياء صغيرة (مصر القديمة
 * والرافدين، والمرأة الفارسية). لا قالب إنتاج: «dafatir-era-figures» «مقترح» في templates/approvals.json.
 * بيانات وحدها (بلا React): يقرؤها Root.tsx ومهمة «stills» والاستلام والاختبار.
 */
import type { CostumeId } from "../characters/costumes";

export const FP_FOLDER = "دفاتر-نسب-الشخصيات-والأزياء";
/** الحلقة التي تُستعمل فيها أولًا (024 «فارس واليونان»: يونان وفرس) */
export const FP_EPISODE = "024-faris-wal-yunan";

export type FpBoard = {
  scene: number; variant: "a"; composition: string; title: string; motion: string; why: string;
  main: CostumeId; extras: CostumeId[];
};
const b = (scene: number, main: CostumeId, extras: CostumeId[], title: string, motion: string, why: string): FpBoard =>
  ({ scene, variant: "a", composition: `storyboard-dafatir-figures-s${scene}-a`, title, motion, why, main, extras });

export const FP_BOARDS: FpBoard[] = [
  b(1, "greek-man", ["egyptian-man", "mesopotamian-man"], "رجل يوناني: خيتون وهيماتيون — أمامي وثلاثة أرباع",
    "الهيكل نفسه بيتحرك: الراس بتلف من الأمام لثلاثة أرباع، والهيماتيون بيتهز مع الخطوة، والإيد البعيدة ماسكة طرفه.",
    "نِسَب «ب» (سبع رؤوس: جسم أطول وراس أصغر) بخط «أ» البسيط؛ ولبس يوناني حقيقي بدل العمة والجلابية."),
  b(2, "persian-man", ["persian-woman"], "رجل فارسي: قميص بأكمام وسروال وقلنسوة لبّاد وكندس — أمامي وثلاثة أرباع",
    "الكندس على الكتفين بيتحرك مع الخطوة، والقلنسوة اللينة بتغطي الراس والودان والرقبة، والوش سادة في فتحتها.",
    "زي فارسي عام معروف من الآثار (قميص وسروال وقلنسوة لينة) من غير تيجان ولا رتب، بدل العمة العربية."),
  b(3, "greek-woman", ["egyptian-woman", "mesopotamian-woman"], "امرأة يونانية: خيتون طويل وهيماتيون على الرأس — أمامي وثلاثة أرباع",
    "الرداء نازل من فوق الراس لتحت الصدر بيتهز هزة خفيفة مع الحركة، والإيدين بس اللي بيتحركوا.",
    "نفس ضوابط D249: ثوب واسع مستقيم للكعبين من غير حزام ولا خصر، وغطاء راس ساتر؛ وبلبس كل حضارة بدل لبس واحد للكل."),
];

export const fpVariantName = (x: Pick<FpBoard, "scene">) => `لوحة-${x.scene}`;
export const fpFileName = (x: Pick<FpBoard, "scene">) => `${fpVariantName(x)}.png`;
