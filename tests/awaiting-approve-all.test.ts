/**
 * «بانتظارك»: «اعتمد كل اختياراتي» (١ ديسمبر، طلب المالك) يعتمد ما اختاره المالك وحده، بالمسار نفسه لكل بند.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { approveAllConfirm, approveAllPlan } from "../app/src/tabs/approveAllPlan";

const T = {
  a: { nameAr: "أ", status: "مقترح", variants: ["م-١", "م-٢"] },
  b: { nameAr: "ب", status: "مقترح" },
  c: { nameAr: "ج", status: "معتمد من المالك", variants: ["م-١"] },
  d: { nameAr: "د", status: "مقترح", variants: ["م-١"] },
};

describe("اعتمد كل اختياراتي", () => {
  it("لا اختيار ← لا شيء يُعتمد", () => {
    expect(approveAllPlan(T, {})).toEqual([]);
  });
  it("ما اختاره المالك من نماذج القالب وحده، لا المعتمد من قبل ولا نموذج ليس من نماذجه ولا قالب غير موجود", () => {
    const plan = approveAllPlan(T, { a: "م-٢", b: "أي", c: "م-١", d: "م-٩", x: "م-١" });
    expect(plan).toEqual([{ key: "a", nameAr: "أ", variant: "م-٢" }, { key: "b", nameAr: "ب", variant: "أي" }]);
  });
  it("التأكيد يسرد كل بند باسمه ونموذجه", () => {
    expect(approveAllConfirm(approveAllPlan(T, { a: "م-١" }))).toContain("«أ» ← النموذج «م-١»");
  });
  it("الزر يعتمد كل بند بالمسار نفسه لزر البند (approveTemplate)، بعد تأكيد، ولا مسار جماعي جديد", () => {
    const src = readFileSync("app/src/tabs/TemplateStoryboards.tsx", "utf8");
    expect(src).toContain("اعتمد كل اختياراتي");
    expect(src).toMatch(/window\.confirm\(approveAllConfirm\(plan\)\)/);
    expect(src).toMatch(/for \(const x of plan\)[\s\S]*api\.approveTemplate\(x\.key, x\.variant\)/);
    expect(readFileSync("app/src/api.ts", "utf8")).not.toMatch(/approve-all|approveAll/);
  });
});
