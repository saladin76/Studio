/**
 * لا قطع داخل حديث أو آية (بلاغ المالك ٣٠ نوفمبر، «دفاتر الزمن» 002 c1-s31): التقسيم الآلي وفعل «قسّم» اليدوي
 * لا يقطعان داخل « » أو ﴿ ﴾، وفحص يكشف كل جملة قائمة فيها علامة بلا نظيرتها.
 */
import { describe, expect, it } from "vitest";
import { brokenQuoteSentences, cutInsideQuote, quoteImbalance, sentencesFor, splitNarration, splitSentence, words } from "../src/voice/sentences";

const C1S31 = "وفي صحيح مسلم، عن عبد الله بن مسعود رضي الله عنه، أن النبي صلى الله عليه وسلم قال: «لا تُقتل نفسٌ ظلمًا إلا كان على ابن آدم الأول كِفلٌ من دمها، لأنه كان أول من سنّ القتل».";
const long = (n: number, tail = "") => Array.from({ length: n }, (_, k) => `كلمة${k}`).join(" ") + tail;

describe("التقسيم الآلي لا يقطع داخل حديث أو آية", () => {
  it("002 c1-s31: يبقى نص الحديث «…» كاملًا في جملة واحدة", () => {
    const parts = splitNarration(C1S31);
    expect(parts.join(" ")).toBe(words(C1S31).join(" "));
    for (const p of parts) expect(quoteImbalance(p)).toBeNull();
    expect(parts.some((p) => p.includes("«لا تُقتل") && p.endsWith("القتل».")));
  });

  it("الجملة الطويلة تُقسم عند فاصلة خارج الاقتباس فقط", () => {
    const text = `${long(12)}، قال «${long(20)}، ${long(20)}».`;
    const parts = splitNarration(text);
    expect(parts.length).toBe(2);
    for (const p of parts) expect(quoteImbalance(p)).toBeNull();
    expect(parts[1]!.startsWith("قال «")).toBe(true);
  });

  it("لا فاصلة خارج الاقتباس: تبقى الجملة الطويلة كاملة بدل قطعها داخله", () => {
    const text = `قال «${long(20)}، ${long(20)}».`;
    expect(splitNarration(text)).toHaveLength(1);
  });

  it("الآية ﴿…﴾ لا تُقطع", () => {
    const text = `قال تعالى: ﴿${long(20)}، ${long(20)}﴾ ثم انتهى.`;
    const parts = splitNarration(text);
    for (const p of parts) expect(quoteImbalance(p)).toBeNull();
  });

  it("sentencesFor: كل جملة متوازنة العلامات", () => {
    for (const s of sentencesFor("c1-s31", C1S31)) expect(quoteImbalance(s.text)).toBeNull();
  });
});

describe("«قسّم» اليدوي يرفض القطع داخل حديث أو آية", () => {
  const list = [{ id: "a", sceneId: "c1-s31", kind: "narration" as const, text: C1S31, pauseAfterMs: 400 }];
  const ws = words(C1S31);
  const afterLa = ws.indexOf("«لا") + 1;

  it("بعد «لا» داخل الحديث: رفض برسالة عربية واضحة", () => {
    expect(cutInsideQuote(ws, afterLa)).toMatch(/حديث/);
    expect(() => splitSentence(list, "a", afterLa, "b")).toThrow(/لا يُقسم داخل حديث أو قول مقتبس/);
  });

  it("قبل علامة الفتح مسموح، والجملتان سليمتان", () => {
    const r = splitSentence(list, "a", ws.indexOf("«لا"), "b");
    expect(r.first.text.endsWith("قال:")).toBe(true);
    expect(quoteImbalance(r.first.text)).toBeNull();
    expect(quoteImbalance(r.second.text)).toBeNull();
  });

  it("داخل آية: رفض", () => {
    const t = "قال تعالى: ﴿وَاتْلُ عَلَيْهِمْ نَبَأَ ابْنَيْ آدَمَ﴾ ثم بدأت القصة.";
    const l = [{ id: "v", sceneId: "s", kind: "narration" as const, text: t, pauseAfterMs: 400 }];
    expect(() => splitSentence(l, "v", 4, "w")).toThrow(/لا يُقسم داخل آية/);
    expect(splitSentence(l, "v", 7, "w").list).toHaveLength(2);
  });
});

describe("فحص الجمل القائمة", () => {
  it("يكشف صفًا يفتح « ولا يغلقه، وصفًا يغلق » بلا فتح", () => {
    const rows = [
      { id: "1", sceneId: "c1-s31", text: "أن النبي صلى الله عليه وسلم قال: «لا" },
      { id: "2", sceneId: "c1-s31", text: "تُقتل نفسٌ ظلمًا إلا كان على ابن آدم الأول كِفلٌ من دمها»." },
      { id: "3", sceneId: "c1-s32", text: C1S31 },
      { id: "4", sceneId: "c1-s33", text: "قال تعالى: ﴿وَاتْلُ عَلَيْهِمْ" },
    ];
    const hits = brokenQuoteSentences(rows);
    expect(hits.map((h) => h.id)).toEqual(["1", "2", "4"]);
    expect(hits[0]!.reason).toMatch(/ادمجهما/);
  });
});
