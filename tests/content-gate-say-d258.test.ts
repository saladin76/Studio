/**
 * بوابة المحتوى تفحص «النطق» المكتوب (sentence-pronunciations.json) بقاعدة الاستوديو نفسها (D258، التشكيل الانتقائي):
 * بسياق loadSayCheck نفسه (نسخة tashkeel.md، والقاموسان، وتصحيحات المالك، وآيات الحلقة)، لا بالتشكيل الكامل.
 * حادثة «دفاتر الزمن» 002: الاستوديو قبل نطقًا مشكولًا انتقائيًا ورفضته البوابة عند الحفظ في main.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repo = path.resolve(__dirname, "..");
const rel = "channels/dafatir-alzaman/episodes/099-x/sentence-pronunciations.json";
const SCRIPT = `---\nepisode: "099"\ntitle: "تجربة"\n---\n\nجملة للتجربة.\n`;
// «مِن» و«مَن» في النسخة المشكولة: «من» لها أكثر من نطق فيجب تشكيلها
const TASHKEEL = "مِنْ هُنَا نَبْدَأُ، فَأَوَّلُ مَنْ سَنَّ الْقَتْلَ قَابِيلُ. فَمَا زَالَتْ نَفْسُهُ تَجْعَلُ الْجَرِيمَةَ هَيِّنَةً عَلَيْهِ.\n";
const GOOD = [
  "فما زالت نفسه تجعل الجريمة هَيِّنَةً عليه، حتى استجاب لها.",
  "تُقتَل نفس ظلمًا، إلا كان على ابن آدم الأول كِفْلٌ مِن دمها، لأنه كان أول مَن سَنَّ القتل.",
];
const entry = (scene: string, say: string) => ({ scene, text: "جملة للتجربة.", say, at: "2026-11-30T00:00:00.000Z" });

describe("بوابة المحتوى: «النطق» بالتشكيل الانتقائي كالاستوديو (D258)", () => {
  it("المشكول انتقائيًا يمر؛ و«من» بلا تشكيل، وكلمة صحّحها المالك بلا تشكيل، والآية تُرفض؛ وبلا tashkeel.md يلزم التشكيل الكامل كالاستوديو", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "cg-say-"));
    try {
      const dir = path.join(root, path.dirname(rel));
      mkdirSync(path.join(dir, "voice"), { recursive: true });
      writeFileSync(path.join(dir, "script.md"), SCRIPT);
      writeFileSync(path.join(dir, "tashkeel.md"), TASHKEEL);
      // تصحيح المالك لكلمة «الدرس» في «الجمل» (voice/sentences.json)
      writeFileSync(path.join(dir, "voice", "sentences.json"), JSON.stringify({ version: 1, scenes: { "c1-s9": { sentences: [{ id: "x", text: "كتب الدرس.", corrections: [{ word: "الدرس", say: "الدَّرْسَ" }] }] } } }));
      writeFileSync(path.join(root, rel), JSON.stringify({ version: 1, entries: [
        entry("c1-s1", GOOD[0]!), entry("c1-s2", GOOD[1]!),
        entry("c1-s3", "وأول من سَنَّ القتل."),
        entry("c1-s4", "كتب الولد الدرس."),
        entry("c1-s5", "﴿وَاتْلُ عَلَيْهِمْ نَبَأَ ابْنَيْ آدَمَ بِالْحَقِّ﴾"),
      ] }));
      const gate = () => {
        try { return execFileSync(path.join(repo, "node_modules", ".bin", "tsx"), [path.join(repo, "scripts", "contentGate.mts"), rel], { cwd: root, encoding: "utf8", stdio: "pipe" }); }
        catch (e) { return String((e as { stderr?: string }).stderr) + String((e as { stdout?: string }).stdout); }
      };
      const out = gate();
      expect(out).not.toMatch(/c1-s1|c1-s2|التشكيل كاملًا/);
      expect(out).toMatch(/c1-s3 — .*من \(لها أكثر من نطق\)/);
      expect(out).toMatch(/c1-s4 — .*الدرس \(صحّحها المالك\)/);
      expect(out).toMatch(/c1-s5 — .*القرآن|c1-s5 — .*آية/);

      // بلا tashkeel.md لا يُعرف ما له أكثر من نطق: الاستوديو نفسه يطلب التشكيل الكامل، فالبوابة كذلك (لا أشد ولا أرخى)
      rmSync(path.join(dir, "tashkeel.md"));
      writeFileSync(path.join(root, rel), JSON.stringify({ version: 1, entries: [entry("c1-s1", GOOD[0]!)] }));
      expect(gate()).toMatch(/c1-s1 — .*التشكيل كاملًا/);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, 120_000);
});
