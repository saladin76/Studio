/**
 * D253 (الحكم العلمي النهائي): مسار الخريطة في سياق نبي أو صحابي أو آل البيت أو أمهات المؤمنين.
 * غير الموثَّق ("none") نقاط بلا خط وطلب الخط مرفوض، والجزئي ("partial") يُوسم «تقريبي»، ولا علامة تتحرك على المسار.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROUTE_APPROX_LABEL, ROUTE_DOCUMENTED, routePolicy } from "../src/geo/routeDocumented";
import { templateDefs } from "../src/plan/templates";

const root = path.resolve(__dirname, "..");

describe("D253: routeDocumented", () => {
  it("none: النقاط وحدها، وطلب الخط مرفوض، ولا علامة تتحرك", () => {
    expect(routePolicy("none", false)).toEqual({ path: false, label: null, mover: false });
    expect(() => routePolicy("none", true)).toThrow(/D253/);
  });

  it("partial يُرسم بوسم «تقريبي»، وfull بلا وسم، وكلاهما بلا علامة تتحرك", () => {
    expect(ROUTE_APPROX_LABEL).toBe("تقريبي"); // owner-pin-ok: نص الوسم من قرار D253
    expect(routePolicy("partial", true)).toEqual({ path: true, label: ROUTE_APPROX_LABEL, mover: false });
    expect(routePolicy("full", true)).toEqual({ path: true, label: null, mover: false });
    expect(routePolicy("partial", false)).toEqual({ path: false, label: null, mover: false });
  });

  it("قيمة غير معروفة مرفوضة، وبلا الحقل السلوك القديم لقصة عامة", () => {
    expect(() => routePolicy("maybe", true)).toThrow(/D253/);
    expect(routePolicy(undefined, true)).toEqual({ path: true, label: null, mover: true });
    expect(routePolicy("", false)).toEqual({ path: false, label: null, mover: true });
  });

  it("قالب «الخريطة المتحركة» يمرر توثيق الطريق على السياسة نفسها، وخانته في المحرر بالقيم الثلاث", () => {
    const src = readFileSync(path.join(root, "src/remotion/scenes/MapJourney.tsx"), "utf8");
    expect(src).toMatch(/routePolicy\(props\.routeDocumented, mode !== "points"/);
    expect(src).toMatch(/!policy\.mover/);
    const field = templateDefs.find((t) => t.id === "map-journey")!.fields.find((f) => f.key === "routeDocumented");
    expect(field?.options?.map((o) => o.value)).toEqual(["", ...ROUTE_DOCUMENTED]);
  });
});
