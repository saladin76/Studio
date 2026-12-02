/**
 * D293 (قرار المالك ٢ ديسمبر ٢٠٢٦): نبرة «dramatic» مرفوضة في الاستوديو كله: لا طلب صوت بها، ولا تُعرض للاختيار،
 * ودقيقة «زبدة» التجريبية بنبرة «warm» كما في «دفاتر الزمن» 001.
 */
import { describe, expect, it } from "vitest";
import { BANNED_TONES, assertToneAllowed, selectableToneIds, voiceSettingsFor } from "../src/voice/tones";

describe("D293: نبرة dramatic مرفوضة", () => {
  it("الحارس يرفضها (التوليد وبناء طلب الصوت)، وغيرها كما كان", () => {
    expect(BANNED_TONES.has("dramatic")).toBe(true);
    expect(() => assertToneAllowed("dramatic")).toThrow(/D293/);
    expect(() => assertToneAllowed("warm")).not.toThrow();
    // الإعدادات تبقى قابلة للحساب لقراءة بصمات التسجيلات القديمة («دفاتر» 001 المنشورة)
    expect(voiceSettingsFor(undefined, "dramatic")).toBeDefined();
  });
  it("لا تُعرض في قوائم الاختيار", () => {
    expect(selectableToneIds()).not.toContain("dramatic");
    expect(selectableToneIds()).toContain("warm");
  });
  it("دقيقة «زبدة» مشاهد حقيقية بلا dramatic", async () => {
    const src = (await import("node:fs")).readFileSync("src/render/worker/trialMinutes.ts", "utf8");
    expect(src).not.toMatch(/tone: "dramatic"/);
  });
});
