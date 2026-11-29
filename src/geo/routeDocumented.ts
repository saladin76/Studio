/**
 * D253 (الحكم العلمي النهائي، القنوات الثلاث): مسار على الخريطة في سياق نبي أو صحابي أو آل البيت أو أمهات المؤمنين.
 *
 * - `routeDocumented: "none"`: لم يثبت إلا البدء والنهاية (أو الأماكن نفسها)، فتُعرض النقاط وحدها، ورسم خط بينها مرفوض.
 * - `"partial"`: الطريق موثَّق جزئيًا، فيُرسم ويُوسم «تقريبي» دائمًا.
 * - `"full"`: الطريق موثَّق تفصيلًا بمصدره، فيُرسم بلا وسم.
 * - في الثلاثة: لا علامة تتحرك على المسار (لا قافلة ولا جيش ولا سفينة ولا نقطة)، فلا يُقرأ شيء منها شخصًا ينوب عن أحدهم (D251/D253).
 * - بلا الحقل (قالب «الخريطة المتحركة» لقصة عامة بلا أحد من الخمسة): السلوك القديم كما هو.
 *
 * يستعملها قالب «الخريطة المتحركة» (MapJourney) ولوحات «الخريطة الحيّة» (dafatir/prophets/boards.ts)، والاختبار
 * tests/route-documented-d253.test.ts.
 */
export const ROUTE_DOCUMENTED = ["full", "partial", "none"] as const;
export type RouteDocumented = (typeof ROUTE_DOCUMENTED)[number];
/** وسم المسار الموثَّق جزئيًا */
export const ROUTE_APPROX_LABEL = "تقريبي";

export type RoutePolicy = { path: boolean; label: string | null; mover: boolean };

export const isRouteDocumented = (v: unknown): v is RouteDocumented => typeof v === "string" && (ROUTE_DOCUMENTED as readonly string[]).includes(v);

/**
 * ما يُرسم لمسار طُلب رسمه (`wantPath`) بحسب توثيقه. يرمي عند طلب خط لمسار غير موثَّق ("none")،
 * أو عند قيمة غير معروفة (لا يُفترض توثيق لم يُكتب).
 */
export const routePolicy = (doc: string | undefined | null, wantPath: boolean, where = "المسار"): RoutePolicy => {
  if (doc === undefined || doc === null || doc === "") return { path: wantPath, label: null, mover: true };
  if (!isRouteDocumented(doc)) throw new Error(`D253: قيمة routeDocumented غير معروفة «${doc}» في ${where} (full أو partial أو none).`);
  if (doc === "none") {
    if (wantPath) throw new Error(`D253: لا يُرسم ${where} لأنه غير موثَّق (routeDocumented: "none")؛ تُعرض نقطتا البدء والنهاية وحدهما.`);
    return { path: false, label: null, mover: false };
  }
  return { path: wantPath, label: wantPath && doc === "partial" ? ROUTE_APPROX_LABEL : null, mover: false };
};
