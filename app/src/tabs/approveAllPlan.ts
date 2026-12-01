/**
 * «اعتمد كل اختياراتي» في «بانتظارك» (١ ديسمبر، طلب المالك): ما يُعتمد بضغطة المالك الواحدة هو ما اختاره هو نفسه على
 * الصفحة وحده — قالب «مقترح» اختار له المالك نموذجًا من نماذجه. لا اختيار ← لا اعتماد؛ والمعتمد من قبل لا يُعاد؛
 * ونموذج ليس من نماذج القالب يُترك. كل بند يمر بعدها بالمسار نفسه والبوابات نفسها التي يمر بها زر البند وحده.
 */
export type PendingTemplate = { nameAr: string; status: string; variants?: string[] };
export type Selections = Record<string, string>;
export type ApproveItem = { key: string; nameAr: string; variant: string };

export const OWNER_APPROVED_STATUS = "معتمد من المالك";

export const approveAllPlan = (templates: Record<string, PendingTemplate>, selections: Selections): ApproveItem[] =>
  Object.entries(selections)
    .filter(([key, variant]) => {
      const t = templates[key];
      if (!t || !variant || t.status === OWNER_APPROVED_STATUS) return false;
      return !t.variants?.length || t.variants.includes(variant);
    })
    .map(([key, variant]) => ({ key, nameAr: templates[key]!.nameAr, variant }))
    .sort((a, b) => a.key.localeCompare(b.key));

/** نص التأكيد: كل ما سيُعتمد باسمه ونموذجه، سطرًا سطرًا */
export const approveAllConfirm = (items: ApproveItem[]): string =>
  [`تعتمد ${items.length.toLocaleString("ar-EG")} من اختياراتك؟`, ...items.map((x) => `• «${x.nameAr}» ← النموذج «${x.variant}»`),
    "كل بند يُعتمد بالمسار نفسه الذي يعتمد به زره وحده، وما لم تختره لا يُعتمد."].join("\n");
