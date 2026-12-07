import { describe, expect, it } from "vitest";
import {
  approveAssembly, approveFinalMaster, approveSceneAv, approveScript, approveStoryboard, createSceneFirstProduction,
  grantPublish, submitAssembly, submitSceneAvPreview, type SceneFirstProduction,
} from "../src/studio/sceneProduction";
import { ownerMessage } from "../app/src/serverMessages";

/**
 * QA-04 (C2 «stale browser decisions»): «إرسال للمراجعة» carries only the scene's source hash, which an approval does
 * not change. A second send of the SAME bytes, from a stale tab, a double click or a concurrent request, used to put
 * the approved scene back «in review», drop its approval, and with it the assembly, Master and publish permission,
 * though nothing in the scene had changed. The same bytes are now refused; new bytes are reviewed as before.
 */
const h = (c: string) => c.repeat(64).slice(0, 64);
const AT = "2026-12-06T21:00:00.000Z";
const ids = ["c1-s1", "c1-s2"];
const prev = (i: number) => h(String.fromCharCode(100 + i));

const published = () => {
  let p: SceneFirstProduction = createSceneFirstProduction({ channel: "balislam", episode: "984", scriptSha256: h("a"), storyboardSha256: h("b"),
    scenes: ids.map((id, i) => ({ id, sourceSha256: h(String(i + 1)) })) });
  p = approveScript(p, "owner", AT, h("a"));
  p = approveStoryboard(p, "owner", AT, h("b"));
  ids.forEach((id, i) => {
    p = submitSceneAvPreview(p, id, h(String(i + 1)), prev(i));
    p = approveSceneAv(p, id, { by: "owner", at: AT, previewSha256: prev(i), watchedWithAudio: true });
  });
  p = submitAssembly(p, h("e"));
  p = approveAssembly(p, { by: "owner", at: AT, videoSha256: h("e") });
  p = approveFinalMaster(p, { by: "owner", at: AT, masterSha256: h("f"), assembledVideoSha256: h("e") });
  return grantPublish(p, { by: "owner", at: AT, masterSha256: h("f") });
};

describe("a repeated «إرسال للمراجعة» of the same bytes changes nothing", () => {
  it("an approved scene re-sent with the bytes it was approved on is refused; approval, assembly, Master and publish stay", () => {
    const p = published();
    expect(() => submitSceneAvPreview(p, "c1-s1", h("1"), prev(0))).toThrow(/already approved/i);
    expect(p.scenes[0]!.status).toBe("approved");
    expect(p.assembly).toBeDefined();
    expect(p.master).toBeDefined();
  });
  it("a scene already in review with the same bytes is refused (no duplicate event), new bytes replace the preview", () => {
    let p = published();
    p = submitSceneAvPreview(p, "c1-s1", h("1"), h("9")); // a new render of an approved scene is still reviewed
    expect(p.scenes[0]).toMatchObject({ status: "in_review", previewSha256: h("9") });
    expect(p.assembly).toBeUndefined();
    expect(() => submitSceneAvPreview(p, "c1-s1", h("1"), h("9"))).toThrow(/already in review/i);
    p = submitSceneAvPreview(p, "c1-s1", h("1"), h("8"));
    expect(p.scenes[0]).toMatchObject({ status: "in_review", previewSha256: h("8") });
  });
  it("the owner reads both refusals in Arabic", () => {
    for (const m of ["This scene is already approved on these exact bytes.", "This scene is already in review on these exact bytes."])
      expect(ownerMessage(m)).toMatch(/^المشهد .*حُدّثت الحالة\.$/);
  });
});
