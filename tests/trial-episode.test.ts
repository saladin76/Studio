/**
 * D265: «حلقة تجارب» (999) لكل قناة، معزولة عن حلقات الإنتاج: خارج الجدول وخط الإنتاج والنشر.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TRIAL_DIR, assertNotTrial, isTrialEpisode, withoutTrial } from "../src/channel/trialEpisode";
import { noteClaim, orderJobs, type RotationState } from "../src/render/worker/rotation";
import { requirePublishAllowed, publishHandoffFacts } from "../src/studio/sceneGates";

const root = path.resolve(__dirname, "..");

describe("حلقة التجارب", () => {
  it("لكل قناة حلقة 999-tajarib بسكريبت (لا مختبر بلا سكريبت)، وجملها بلا آية ولا بسملة", () => {
    for (const ch of ["balislam", "dafatir-alzaman", "zubdat-alkutub"]) {
      const f = path.join(root, "channels", ch, "episodes", TRIAL_DIR, "script.md");
      expect(existsSync(f)).toBe(true);
      const t = readFileSync(f, "utf8");
      expect(t).toMatch(/^episode: "999"$/m);
      expect(t).not.toMatch(/﴿|بسم الله/);
    }
  });

  it("تُعرف بالرقم أو المجلد أو المسار، ولا تُخلط بحلقة إنتاج", () => {
    expect(isTrialEpisode("999")).toBe(true);
    expect(isTrialEpisode("999-tajarib")).toBe(true);
    expect(isTrialEpisode("/x/channels/balislam/episodes/999-tajarib/script.md")).toBe(true);
    for (const e of ["002", "099", "900-engine-lab", "/x/episodes/002-ibna-adam/script.md", "", null]) expect(isTrialEpisode(e)).toBe(false);
    expect(withoutTrial(["001-a", "999-tajarib", "002-b"])).toEqual(["001-a", "002-b"]); // owner-pin-ok: بيانات مصطنعة
  });

  it("لا نشر ولا تسليم: رفض قبل قراءة أي ملف برسالة عربية", async () => {
    expect(() => assertNotTrial("999", "نشر")).toThrow(/حلقة تجارب/);
    await expect(requirePublishAllowed("999")).rejects.toThrow(/لا نشر لها/);
    await expect(publishHandoffFacts("999")).rejects.toThrow(/لا تسليم إلى Drive لها/);
  });

  it("طابور الويندوز: التجارب بعد كل حلقات الإنتاج ولا تغيّر الدور", () => {
    const jobs = [
      { id: "t", kind: "scene", channel: "dafatir-alzaman", episode: "999", createdAt: "2026-11-30T01:00:00Z" },
      { id: "b", kind: "scene", channel: "balislam", episode: "003", createdAt: "2026-11-30T05:00:00Z" },
    ];
    expect(orderJobs(jobs, null, () => 0).map((j) => j.id)).toEqual(["b", "t"]); // owner-pin-ok: بيانات مصطنعة
    const s: RotationState = { version: 1, current: { channel: "balislam", episode: "003", since: "x" }, log: [] };
    expect(noteClaim(s, { channel: "dafatir-alzaman", episode: "999" }, new Date())).toBe(s);
  });
});
