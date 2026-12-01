/**
 * D281: «مشاهد حقيقية وحركة» قالبًا للإنتاج لزبدة الكتب بنماذج المالك (١أ، ٢أ، ٣ج، ٤ج، ٥أ، ٦أ؛ D277/D228)، والدقيقة التجريبية من 002.
 * - اللقطات نماذج المالك وحدها، مسجَّلة «مقترح» بمرجع مشهد الستوري بورد، والبوابة لا تمررها قبل زر المالك.
 * - القاعدة الثالثة: لكل عنصر كلمته في نص المشهد، ولا يظهر قبلها؛ والفسفوري تحت كلمة الفكرة وحدها.
 * - القاعدة الثانية: الصورة تتغير مع الزمن في كل مشهد، وبطاقة الحديث (٥ و٦) كاملة ساكنة حتى آخر المشهد ومستثناة من نسبة الحركة.
 * - ملاحظات المالك: لا «توقفنا» طافية في ١أ، وضوء المسجد أدفأ بتباين أعلى. ولا شخص ولا يد ولا تاج ولا عرش في الكود.
 * - الدقيقة (قرار المالك ١ ديسمبر): أول ستة مشاهد من 001 المعتمدة بنصها حرفًا من plan.json على اللقطات الست المعتمدة وحدها
 *   بكلمات 001 (لا عنصر بلا كلمته، ولا حوض ولا ختم ولا «اليوم» ولا بطاقة حديث فيها)، صامتة بلا مؤثر ولا آية، وخطتها لا تُكتب
 *   في مجلد الحلقة، وبوابات الإرسال كلها. ونصوص لوحات 002 على لقطاتها تبقى اختبارًا للتصميم الأصلي (بطاقتا الحديث).
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

let FRAME = 0;
let FRAMES = 300;
vi.mock("../src/remotion/useBrandFonts", () => ({ useBrandFonts: () => true }));
vi.mock("remotion", async (orig) => ({ ...(await orig<typeof import("remotion")>()), useCurrentFrame: () => FRAME, useVideoConfig: () => ({ fps: 30, durationInFrames: FRAMES, width: 1920, height: 1080, id: "x", defaultProps: {}, props: {}, defaultCodec: null }) }));

const { RS_SHOTS, RS_TEMPLATE, rsMinutePlan, rsMinuteSeconds, rsStoryboardPlan, rsShotVariantName, rsStoryboardKey, rsHadithRange, rsSilentSeconds, rsContent } = await import("../src/remotion/zubdat/realScenes/shots");
const { RS_MINUTE_001, RS_MINUTE_001_FOLDER } = await import("../src/remotion/zubdat/realScenes/minute001");
const { normalizeArabic } = await import("../src/script/quranMeta");
const { REAL_SCENES } = await import("../src/remotion/zubdat/realScenes/boards");
const { RealScenesShot, rsStillWindows, rsCueStarts, WARM } = await import("../src/remotion/zubdat/realScenes/RealScenesShot");
const { anchorAt, sceneWords } = await import("../src/remotion/three/anchors");
const { unapprovedScenes, loadApprovals, PROPOSED } = await import("../src/plan/templateApproval");
const { registryTemplateKeys } = await import("../src/plan/templateRegistryKeys");
const { intendedStillness } = await import("../src/render/stillnessSpans");
const { templateById } = await import("../src/plan/templates");

const root = path.resolve(__dirname, "..");
const shotSrc = readFileSync(path.join(root, "src/remotion/zubdat/realScenes/RealScenesShot.tsx"), "utf8");
const render = (narration: string, shot: string, f: number, captions = false, content?: string) => { FRAME = f; return renderToStaticMarkup(<RealScenesShot themeId="warm" orientation="landscape" narration={narration} shot={shot} captions={captions} content={content} />); };
/** نصوص لوحات 002 على لقطاتها (التصميم الأصلي وبطاقتا الحديث) */
const scenes = () => rsStoryboardPlan().chapters[0]!.scenes;
/** الدقيقة التجريبية من 001 */
const minute = () => rsMinutePlan().chapters[0]!.scenes;
const both = () => [...scenes(), ...minute()];
const bareN = (x: string) => normalizeArabic(x).replace(/[،,.:؛؟!«»"()]/g, " ").replace(/\s+/g, " ").trim();
const ep001 = JSON.parse(readFileSync(path.resolve(__dirname, "..", "channels/zubdat-alkutub/episodes", RS_MINUTE_001_FOLDER, "plan.json"), "utf8")) as { tone: string; chapters: { scenes: { narration: string }[] }[] };

describe("D281: قالب «zubdat-real-scenes» بنماذج المالك", () => {
  it("اللقطات نماذج المالك وحدها مسجَّلة «مقترح» بمرجع مشهد الستوري بورد، والبوابة لا تمرر إلا ما ضغط المالك اعتماده", () => {
    const picks = ["مشهد-1-نموذج-أ", "مشهد-2-نموذج-أ", "مشهد-3-نموذج-ج", "مشهد-4-نموذج-ج", "مشهد-5-نموذج-أ", "مشهد-6-نموذج-أ"]; // owner-pin-ok: اختيار المالك ١ ديسمبر
    expect(RS_SHOTS.map(rsShotVariantName)).toEqual(picks);
    const a = loadApprovals();
    expect(a.templates[RS_TEMPLATE]?.variants).toEqual(picks);
    expect(a.templates[RS_TEMPLATE]?.channel).toBe("zubdat-alkutub"); // owner-pin-ok: قناة القالب
    for (const s of RS_SHOTS) {
      const e = a.templates[`${RS_TEMPLATE}/${s.id}`]!;
      expect(e, s.id).toBeDefined();
      expect(e.storyboard).toBe(rsStoryboardKey(s));
      expect(e.variants).toEqual([rsShotVariantName(s)]);
      if (e.status === PROPOSED) expect(e.approval).toBeUndefined();
      else expect(e.approval?.by).toBe("المالك"); // owner-pin-ok: سجل الاعتماد بزر المالك
    }
    const keys = registryTemplateKeys().filter((k) => k.startsWith(RS_TEMPLATE));
    expect(keys).toEqual([RS_TEMPLATE, ...RS_SHOTS.map((x) => `${RS_TEMPLATE}/${x.id}`)].sort());
    for (const b of unapprovedScenes(rsMinutePlan(), a)) expect(b.key).toMatch(/^zubdat-real-scenes(\/s[1-6]-[ac])?$/);
    // الدقيقة من 001 على اللقطات المعتمدة وحدها (لا لقطة جديدة، D228)
    for (const s of minute()) expect(RS_SHOTS.map((x) => x.id)).toContain(s.props.shot);
    expect(templateById(RS_TEMPLATE)?.implemented).toBe(true);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).toMatch(/id: "zubdat-real-scenes", component: RealScenesShot/);
    expect(readFileSync(path.join(root, "src/plan/templateMeta.ts"), "utf8")).toMatch(/"zubdat-real-scenes": \{ family: "explain", only: \["zubdat-alkutub"\] \}/);
  });

  it("القاعدة الثالثة: لكل عنصر في كل لقطة كلمته في نص المشهد، وكل نص مكتوب منطوق فيه، والفكرة داخل نصها", () => {
    for (const s of both()) {
      const c = rsContent(s.props.shot, s.props.content);
      const words = sceneWords(s.narration, undefined, 30, Math.round(s.durationSec! * 30));
      for (const [k, w] of Object.entries(c.cues)) expect(anchorAt(words, w), `${s.props.content ?? s.props.shot}/${k}: «${w}»`).not.toBeNull();
      if (c.hadith) {
        expect(rsHadithRange(s.props.shot, words.map((x) => x.w), s.props.content), s.props.shot).not.toBeNull();
        expect(s.narration).toContain(`«${c.hadith.text}»`);
      }
      if (!s.props.content) continue;
      // محتوى 001: كل نص على الشاشة كلماته منطوقة في المشهد (بلا تشكيل)، وكلمة الفكرة في نص يظهر، ولا حديث
      const spoken = ` ${bareN(s.narration)} `;
      for (const [k, l] of Object.entries(c.labels)) for (const w of bareN(l).split(" ")) expect([w, `و${w}`, `ف${w}`].some((x) => spoken.includes(` ${x} `)), `${s.props.content}/${k}: «${w}»`).toBe(true);
      expect(Object.values(c.labels).some((l) => l.includes(c.idea)), s.props.content).toBe(true);
      expect(c.hadith).toBeUndefined();
    }
  });

  it("الدقيقة من 001: كل عنصر عند كلمته (لا يظهر قبلها)، وما لا كلمة له لا يُرسم", () => {
    const at = (i: number) => { const s = minute()[i]!; FRAMES = Math.round(s.durationSec! * 30); return { s, words: sceneWords(s.narration, undefined, 30, FRAMES) }; };
    // ١أ: السؤال على السجادة عند «هل»، لا قبلها؛ ولا «اليوم»، والفسفوري مرة واحدة
    { const { s, words } = at(0); const q = anchorAt(words, "هل")!;
      expect(render(s.narration, "s1-a", Math.floor(q * 30) - 6, false, s.props.content)).not.toContain(">هل يحضر قلبنا؟<");
      const end = render(s.narration, "s1-a", FRAMES - 2, false, s.props.content);
      expect(end).not.toContain(">اليوم<");
      expect((end.match(/data-hl="1"/g) ?? []).length).toBe(1); } // owner-pin-ok: الفسفوري تحت كلمة الفكرة وحدها
    // ٤ج: «مواعيدنا» عند كلمتها (الهاتف يمينًا) و«همومنا»، ولا ختم (لا «أكرمه» في 001)
    { const { s, words } = at(1); const m = anchorAt(words, "مواعيدنا")!;
      expect(render(s.narration, "s4-c", Math.floor(m * 30) - 6, false, s.props.content)).not.toContain(">مواعيدنا<");
      const end = render(s.narration, "s4-c", FRAMES - 2, false, s.props.content);
      expect(end).toContain(">مواعيدنا<"); expect(end).toContain(">همومنا<"); expect(end).not.toContain("#7D2A20"); }
    // ٣ج (المشهد ٣): ثلاث ورقات للرحلة بلا شريطي «يقوله/نضيفه»؛ (المشهد ٤): الشريطان وورقتان
    { const { s } = at(2); const end = render(s.narration, "s3-c", FRAMES - 2, false, s.props.content);
      for (const t of ["التهيؤ", "أقوالها", "أفعالها", "خالد أبو شادي"]) expect(end).toContain(`>${t}<`);
      expect(end).not.toContain(">ما يقوله المؤلف<"); }
    { const { s, words } = at(3); const said = anchorAt(words, "يقوله")!;
      expect(render(s.narration, "s3-c", Math.floor(said * 30) - 6, false, s.props.content)).not.toContain(">ما يقوله المؤلف<");
      const end = render(s.narration, "s3-c", FRAMES - 2, false, s.props.content);
      for (const t of ["ما يقوله المؤلف", "ما نضيفه من شرح", "الخشوع", "صحة الصلاة"]) expect(end).toContain(`>${t}<`); }
    // ٦أ: الدائرة تقف عند «السكينة» (لا تدور بعدها)، ولا «؟» مضافة إلى «مفاتيح الصلاة»
    { const { s, words } = at(4); const calm = anchorAt(words, "السكينة")!;
      const a = render(s.narration, "s6-a", Math.ceil(calm * 30) + 20, false, s.props.content), b = render(s.narration, "s6-a", Math.ceil(calm * 30) + 26, false, s.props.content);
      const off = (h: string) => h.match(/stroke-dashoffset="([^"]+)"/)?.[1];
      expect(off(a)).toBeDefined();
      expect(off(a)).toBe(off(b));
      expect(a).toContain(">مفاتيح الصلاة<"); expect(a).not.toContain("مفاتيح الصلاة؟"); }
    // ٢أ: الباب «التهيؤ» عند كلمته، ولا حوض وضوء
    { const { s, words } = at(5); const door = anchorAt(words, "التهيؤ")!;
      expect(render(s.narration, "s2-a", Math.floor(door * 30) - 6, false, s.props.content)).not.toContain(">التهيؤ<");
      const end = render(s.narration, "s2-a", FRAMES - 2, false, s.props.content);
      expect(end).toContain(">التهيؤ<"); expect(end).toContain(">نتذكر لماذا نصلي<"); expect(end).not.toContain("#7FA6C4"); }
  });

  it("لا شخص ولا يد ولا هيئة مصلٍّ ولا تاج ولا عرش، والفسفوري تحت كلمة الفكرة وحدها، ولا «توقفنا» طافية في ١أ", () => {
    expect(shotSrc).not.toMatch(/InkPerson|InkHand|HAND_|handGeometry|Crown|Throne|EraFigure|Figure\b/);
    // كل استعمال للفسفوري في MarkedP وحده (تحت كلمة الفكرة)
    expect(shotSrc.match(/C\.hl/g)).toHaveLength(1); // owner-pin-ok: عدد مواضع الفسفوري في الكود
    expect(shotSrc).not.toMatch(/l\.stop|labels\.stop/);
    const s1 = scenes()[0]!;
    FRAMES = Math.round(s1.durationSec! * 30);
    const end = render(s1.narration, "s1-a", FRAMES - 2);
    expect(end).not.toContain(">توقفنا<");
    expect(end).toContain(">الجواب<");
    expect((end.match(/data-hl="1"/g) ?? []).length).toBe(1); // owner-pin-ok: الفسفوري تحت كلمة الفكرة وحدها
    // ضوء صبح دافئ بتباين أعلى (ملاحظة المالك): ألوان المسجد من WARM لا الرمادي
    expect(end).toContain(WARM.arch);
    expect(end).not.toContain("#CFC8BB\"");
  });

  it("المشهد المتحرك يُبنى بترجمته وتتغير صورته مع الزمن، والعنصر لا يظهر قبل كلمته", () => {
    for (const s of both()) {
      FRAMES = Math.round(s.durationSec! * 30);
      const ct = s.props.content;
      const a = render(s.narration, s.props.shot!, 8, true, ct), b = render(s.narration, s.props.shot!, Math.round(FRAMES * 0.3), true, ct), c = render(s.narration, s.props.shot!, Math.round(FRAMES * 0.6), true, ct);
      for (let f = 0; f < FRAMES; f += Math.max(1, Math.floor(FRAMES / 12))) expect(render(s.narration, s.props.shot!, f, false, ct), `${s.id}@${f}`).not.toMatch(/NaN|Infinity|undefined/);
      expect(a !== b && b !== c, s.id).toBe(true);
      expect(b).toContain('data-caption="1"');
    }
    // «باب القراءة» في ٢أ: لا تظهر قبل «باب»، وتظهر بعدها
    const s2 = scenes()[1]!;
    FRAMES = Math.round(s2.durationSec! * 30);
    const door = anchorAt(sceneWords(s2.narration, undefined, 30, FRAMES), "باب")!;
    expect(render(s2.narration, "s2-a", Math.floor(door * 30) - 6)).not.toContain(">باب القراءة<");
    expect(render(s2.narration, "s2-a", Math.floor(door * 30) + 30)).toContain(">باب القراءة<");
  });

  it("بطاقة الحديث (٥ و٦) كاملة دفعة واحدة عند جملته، ساكنة حتى آخر المشهد، ومستثناة من نسبة الحركة", () => {
    for (const i of [4, 5]) {
      const s = scenes()[i]!;
      const shot = RS_SHOTS.find((x) => x.id === s.props.shot)!;
      FRAMES = Math.round(s.durationSec! * 30);
      const words = sceneWords(s.narration, undefined, 30, FRAMES);
      const r = rsHadithRange(shot.id, words.map((x) => x.w))!;
      const h0 = words[r[0]]!.s;
      expect(render(s.narration, shot.id, Math.floor(h0 * 30) - 8)).not.toContain("data-hadith-card");
      const first = render(s.narration, shot.id, Math.ceil(h0 * 30) + 1);
      const last = render(s.narration, shot.id, FRAMES - 1);
      expect(first).toContain("data-hadith-card");
      expect(first).toBe(last); // لا كاميرا ولا ضوء ولا عنصر يتحرك مع الحديث
      expect(first).toContain(shot.hadith!.ref);
      // السكون المقصود يغطي البطاقة إلى آخر المشهد في حساب الحركة
      const spans = intendedStillness({ ...rsMinutePlan(), chapters: [{ number: 1, title: "", scenes: [s] }] }, 0);
      expect(spans.some((x) => x.why === "حديث" && x.from <= h0 && x.to >= s.durationSec! - 0.01), s.id).toBe(true);
    }
    // لا سكون في المشاهد الأربعة الأولى (لا ذكر لله فيها)، فالحركة فيها كلها محسوبة
    for (const s of scenes().slice(0, 4)) {
      FRAMES = Math.round(s.durationSec! * 30);
      const words = sceneWords(s.narration, undefined, 30, FRAMES);
      expect(rsStillWindows(s.props.shot, s.narration, words, s.durationSec!), s.id).toEqual([]);
      const starts = rsCueStarts(RS_SHOTS.find((x) => x.id === s.props.shot)!.cues, words, []);
      expect(Object.values(starts).every((v) => v !== null && v >= 0)).toBe(true);
    }
    // الدقيقة من 001: لا بطاقة حديث أبدًا، والسكون عند ذكر الله وحده (نافذة لكل «الله» في النص)
    minute().forEach((s) => {
      FRAMES = Math.round(s.durationSec! * 30);
      const words = sceneWords(s.narration, undefined, 30, FRAMES);
      expect(rsHadithRange(s.props.shot, words.map((x) => x.w), s.props.content), s.id).toBeNull();
      expect(render(s.narration, s.props.shot!, FRAMES - 1, false, s.props.content)).not.toContain("data-hadith-card");
      expect(rsStillWindows(s.props.shot, s.narration, words, s.durationSec!, s.props.content).length, s.id).toBe(words.filter((w) => /الله/.test(normalizeArabic(w.w))).length);
      const spans = intendedStillness({ ...rsMinutePlan(), chapters: [{ number: 1, title: "", scenes: [s] }] }, 0);
      expect(spans.some((x) => x.why === "حديث"), s.id).toBe(false);
    });
  });
});

describe("D281: الدقيقة التجريبية من 001 (قرار المالك ١ ديسمبر)", () => {
  it("أول ستة مشاهد من 001 بنصها حرفًا من plan.json (وscript.md)، على اللقطات المعتمدة بكلماتها، صامتة بلا مؤثر ولا آية، ولا تُكتب في مجلد الحلقة", () => {
    const sc = minute();
    const script = readFileSync(path.resolve(__dirname, "..", "channels/zubdat-alkutub/episodes", RS_MINUTE_001_FOLDER, "script.md"), "utf8");
    // ١أ، ٤ج، ٣ج، ٣ج، ٦أ، ٢أ (٥أ لا يقابله معنى في المشاهد الستة الأولى من 001)
    expect(sc.map((s) => s.props.shot)).toEqual(["s1-a", "s4-c", "s3-c", "s3-c", "s6-a", "s2-a"]); // owner-pin-ok: خريطة اللقطات في الكود (minute001.ts)
    expect(sc.map((s) => s.props.content)).toEqual(RS_MINUTE_001.map((x) => x.key));
    expect(rsMinutePlan().episode).toBe("001"); // owner-pin-ok: قرار المالك ١ ديسمبر: الدقيقة من 001
    sc.forEach((s, i) => {
      expect(s.template).toBe(RS_TEMPLATE);
      expect(s.narration).toBe(ep001.chapters.flatMap((c) => c.scenes)[i]!.narration);
      expect(script).toContain(s.narration);
      expect(s.narration).not.toMatch(/[﴿﴾]/);
      expect(s.durationSec).toBe(rsSilentSeconds(s.narration));
      expect(s.sfx).toEqual([]);
      expect(s.ayahKey).toBeUndefined();
    });
    expect(rsMinuteSeconds()).toBeGreaterThan(90);
    expect(rsMinuteSeconds()).toBeLessThan(130);
    // نصوص لوحات 002 ما زالت على لقطاتها للاختبار وحده
    scenes().forEach((s, i) => expect(s.narration).toBe(REAL_SCENES[i]!.narration));
    expect(rsMinutePlan().channel).toBe("zubdat-alkutub"); // owner-pin-ok: قناة الدقيقة
  });

  it("الإرسال بالبوابات كلها (المحرر، اعتماد القوالب، الآيات الصامتة، الشخصيات) ومهمة «trial» وحدها، والأمر العام والقديم كلاهما", async () => {
    const src = readFileSync(path.join(root, "src/render/worker/macJobs.ts"), "utf8");
    const fn = src.slice(src.indexOf("export const submitTrialMinute"), src.indexOf("export type TrialRow"));
    for (const gate of ["assertEditorPassed(scriptPath)", "assertTemplatesApproved(plan)", "assertNoSilentQuoteScenes(plan)", "assertCharacterPolicy(plan)", 'purpose: "trial"', 'kind: "trial"', "trialMinuteSpec(o.template, loadChannel().id)"])
      expect(fn, gate).toContain(gate);
    expect(fn).not.toMatch(/writeFile\([^)]*plan\.json|out\/package|previews|ledger|recordEditorPass|generateVoice|elevenlabs/i);
    const { trialMinuteSpec, TRIAL_MINUTES } = await import("../src/render/worker/trialMinutes");
    expect(Object.keys(TRIAL_MINUTES).sort()).toEqual(["dafatir-history-characters", "zubdat-real-scenes"]); // owner-pin-ok: مواصفات الدقائق في الكود
    expect(trialMinuteSpec("zubdat-real-scenes", "zubdat-alkutub").episode).toBe("001"); // owner-pin-ok: قرار المالك ١ ديسمبر: الدقيقة من 001 المعتمدة
    expect(trialMinuteSpec("zubdat-real-scenes").tone).toBe(ep001.tone); // نبرة 001 نفسها
    expect(() => trialMinuteSpec("zubdat-real-scenes", "dafatir-alzaman")).toThrow(/npx bal -c zubdat-alkutub worker-trial-minute/);
    expect(() => trialMinuteSpec("ink-shot")).toThrow(/لا دقيقة تجريبية/);
    expect((await trialMinuteSpec("zubdat-real-scenes").plan()).chapters[0]!.scenes.map((s) => s.narration)).toEqual(minute().map((s) => s.narration));
    const cli = readFileSync(path.join(root, "src/cli/index.ts"), "utf8");
    expect(cli).toMatch(/\.command\("worker-trial-minute"\)/);
    expect(cli).toMatch(/\.command\("worker-trial-history-minute"\)[\s\S]*?trialMinuteAction\("dafatir-history-characters", opts\)/);
    expect(existsSync(path.join(root, "channels/zubdat-alkutub/episodes/002-awwal-marra-osalli-2/voice"))).toBe(false);
  });
});
