import React from "react";
import type { TashkeelReport } from "../api";
import { WORDS, countAr } from "../../../src/i18n/count";
import { sceneName } from "./sceneNames";

const arNumE = (n: number) => n.toLocaleString("ar-EG");

const WHY: Record<"ambiguous" | "lexicon" | "owner", string> = { ambiguous: "لها أكثر من نطق", lexicon: "في القاموس", owner: "صحّحها المالك" };

/**
 * مدقق التشكيل الانتقائي (D258): الكلمات التي يجب تشكيلها وجاءت بلا تشكيل (وحدها توقف التوليد)، ونسبة التغطية للعلم،
 * والكلمات بلا تشكيل (جائزة)، والكلمات التي لها أكثر من نطق.
 */
export const TashkeelBox: React.FC<{ t: TashkeelReport; order: string[] }> = ({ t, order }) => {
  const pct = Math.round(t.coverage * 1000) / 10;
  const color = t.ok ? "var(--ok)" : "var(--err)";
  return (
    <div className="help" style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
      <span style={{ color, fontWeight: 600 }}>
        {!t.file
          ? "التشكيل: لا توجد نسخة مشكولة (tashkeel.md) لهذه الحلقة؛ التوليد متوقف حتى تُضاف."
          : t.ok
            ? `التشكيل الانتقائي ✓ — كل ما يجب تشكيله مشكول (${arNumE(t.must)}). التغطية ${arNumE(pct)}٪ (${arNumE(t.covered)} من ${countAr(t.words, WORDS)}) للعلم، بلا حد.`
            : `التشكيل الانتقائي: ${arNumE(t.mustBare.reduce((n, g) => n + g.words.length, 0))} كلمة يجب تشكيلها جاءت بلا تشكيل — التوليد متوقف حتى تُشكَّل. التغطية ${arNumE(pct)}٪ للعلم.`}
      </span>
      {t.mustBare.length ? (
        <div>
          {t.mustBare.map((g, i) => (
            <div key={`must-${g.sceneId}-${i}`}>
              <b title={g.sceneId}>{sceneName(order, g.sceneId)}</b>: {g.words.map((w) => `${w.word} (${WHY[w.why]})`).join("، ")}
            </div>
          ))}
        </div>
      ) : null}
      {t.gaps.length ? (
        <details>
          <summary>كلمات بلا تشكيل — جائزة في التشكيل الانتقائي ({arNumE(t.words - t.covered)})</summary>
          {t.gaps.map((g, i) => (
            <div key={`${g.sceneId}-${i}`}>
              <b title={g.sceneId}>{sceneName(order, g.sceneId)}</b>: {g.words.join("، ")}
            </div>
          ))}
        </details>
      ) : null}
      {t.ambiguous.length ? (
        <details>
          <summary>كلمات لها أكثر من نطق في الملف ({arNumE(t.ambiguous.length)}) — راجع أن كل موضع بنطقه الصحيح</summary>
          {t.ambiguous.map((a) => (
            <div key={a.word}>
              {a.forms.join(" / ")} ← <span title={a.scenes.join(", ")}>{a.scenes.map((id) => sceneName(order, id)).join("، ")}</span>
            </div>
          ))}
        </details>
      ) : null}
    </div>
  );
};

