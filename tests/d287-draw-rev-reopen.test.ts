/**
 * D287 (١ ديسمبر): المشهد المعتمد لا يُعاد رندره إلا إن تغيّرت مدخلاته في الخطة؛ وتصليح رسم لقطته في الكود وحده لا يغيّرها.
 * «drawRev» في خصائص المشهد علامة مراجعة رسمه: تغيّر بصمة المشهد فيُعاد فتحه وحده للمراجعة، وتبقى عند إعادة بناء الخطة.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ownerQuoteProps } from "../src/plan/fromScenes";
import type { Plan } from "../src/plan/types";

describe("D287: drawRev يعيد فتح المشهد المعتمد وحده بعد تصليح رسمه", () => {
  it("تبقى drawRev عند إعادة بناء الخطة من scenes.md", () => {
    expect(ownerQuoteProps({ shot: "x", drawRev: "D285" }).drawRev).toBe("D285"); // owner-pin-ok: بيانات مصطنعة
    expect(ownerQuoteProps({ shot: "x" }).drawRev).toBeUndefined();
  });

  it("كل drawRev في خطة 002 قيمة مراجعة صالحة (Dنن)", () => {
    const plan = JSON.parse(readFileSync("channels/dafatir-alzaman/episodes/002-ibna-adam/plan.json", "utf8")) as Plan;
    for (const s of plan.chapters.flatMap((c) => c.scenes)) {
      const r = (s.props as Record<string, string | undefined>).drawRev;
      if (r !== undefined) expect(r, s.id).toMatch(/^D\d{3}$/);
    }
  });
});
