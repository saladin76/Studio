/**
 * D276 (مقترح): ستوري بورد «نهايات القنوات» — بطاقة الشورت، وختام الحلقة ٢٠ ثانية بأماكن عناصر شاشة النهاية في يوتيوب،
 * وتذكير الاشتراك الصامت بعد الثلث الأول، وزر العلامة المائية — لكل قناة ٤ عناصر × ٣ نماذج، «مقترح» لا قالب إنتاج.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  CLOSING_SEC, END_BOARDS, END_CHANNELS, END_CHANNEL_IDS, END_SENTENCES, END_SLOTS, MARK_SIZE, REMINDER, REMINDER_BOX, SHORT_CARD_TEXT,
  SUBSCRIBE_WORD, YT_END_SCREEN, ctaIssues, endElementSize, endSetId, endVariantName, reminderStartSec, type EndVariant,
} from "../src/remotion/endings/boards";
import { CLOSING_TEXT } from "../src/remotion/endings/kit";
import { findTraces } from "../src/package/traces";
import { assertTemplatesApproved, loadApprovals, PROPOSED } from "../src/plan/templateApproval";
import { registryTemplateKeys } from "../src/plan/templateRegistryKeys";
import { STILLS_MAX, STORYBOARD_SETS, buildStillsJob, collectStills, completeStillsJob, findStillsDone } from "../src/render/worker/stillsProtocol";
import { queuePaths, validateEnvelope } from "../src/render/worker/protocol";
import { listStoryboards } from "../src/studio/storyboards";

const root = path.resolve(__dirname, "..");
const COMMIT = "c".repeat(40);
const V: EndVariant[] = ["a", "b", "c"];

const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  return Buffer.concat([len, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
};
const png = (w: number, h: number) => {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", Buffer.from([1])), chunk("IEND", Buffer.alloc(0))]);
};
type R = { x: number; y: number; w: number; h: number };
const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const circleBox = (s: { cx: number; cy: number; d: number }): R => ({ x: s.cx - s.d / 2, y: s.cy - s.d / 2, w: s.d, h: s.d });
const insideSafe = (r: R) => {
  const m = YT_END_SCREEN.safeMargin, { w, h } = YT_END_SCREEN.frame;
  return r.x >= m && r.y >= m * 0.5 && r.x + r.w <= w - m && r.y + r.h <= h - m;
};

describe("D276: لوحات «نهايات القنوات»", () => {
  it("لكل قناة ٤ عناصر × ٣ نماذج، بمعرّفات storyboard- فريدة وسطر حركة", () => {
    expect(END_BOARDS).toHaveLength(36); // owner-pin-ok: عدد اللوحات في الكود
    for (const ch of END_CHANNEL_IDS) for (const e of [1, 2, 3, 4])
      expect(END_BOARDS.filter((b) => b.channel === ch && b.element === e).map((b) => b.variant)).toEqual(V);
    expect(new Set(END_BOARDS.map((b) => b.composition)).size).toBe(36);
    for (const b of END_BOARDS) {
      expect(b.composition).toMatch(/^storyboard-endings-(balislam|dafatir|zubdat)-e[1-4]-[abc]$/);
      expect(b.motion.length).toBeGreaterThan(40);
    }
  });

  it("أماكن عناصر شاشة النهاية: أكبر من أصغر عنصر يوتيوب، 16:9، داخل هامش الأمان، ولا تتقاطع مع بعضها ولا مع النص", () => {
    for (const v of V) {
      const { video, subscribe } = END_SLOTS[v];
      expect(video.w).toBeGreaterThanOrEqual(YT_END_SCREEN.videoMin.w);
      expect(video.h).toBeGreaterThanOrEqual(YT_END_SCREEN.videoMin.h);
      expect(Math.abs(video.w / video.h - 16 / 9)).toBeLessThan(0.01);
      expect(subscribe.d).toBeGreaterThanOrEqual(YT_END_SCREEN.subscribeMin);
      const c = circleBox(subscribe), t = CLOSING_TEXT[v];
      for (const r of [video, c, t]) expect(insideSafe(r), `${v} ${JSON.stringify(r)}`).toBe(true);
      expect(overlap(video, c)).toBe(false);
      expect(overlap(t, video)).toBe(false);
      expect(overlap(t, c)).toBe(false);
    }
    expect(CLOSING_SEC).toBe(YT_END_SCREEN.maxSec);
  });

  it("تذكير الاشتراك: مرة بعد الثلث الأول، ٣ ثوانٍ بلا صوت، لا في الدقيقة الأولى ولا داخل الختام", () => {
    expect(REMINDER).toMatchObject({ durationSec: 3, sound: false, notBeforeSec: 60 });
    expect(reminderStartSec(510)).toBe(170);
    expect(reminderStartSec(120)).toBe(60);
    expect(reminderStartSec(80)).toBeNull();
    for (const d of [90, 150, 300, 490, 600, 1200]) {
      const at = reminderStartSec(d);
      if (at === null) continue;
      expect(at).toBeGreaterThanOrEqual(60);
      expect(at).toBeGreaterThanOrEqual(d / 3);
      expect(at + 3).toBeLessThanOrEqual(d - CLOSING_SEC);
    }
    // ركن أعلى جهة النهاية: بعيدًا عن الترجمة أسفلًا والعلامة المائية يمينًا أسفلًا
    expect(REMINDER_BOX.x + REMINDER_BOX.maxW).toBeLessThan(960);
    expect(REMINDER_BOX.y + REMINDER_BOX.h).toBeLessThan(300);
  });

  it("الجمل: ٢–٣ لكل نوع، هادئة بلا «إعجاب/جرس/لا تنسَ»، وبلا أي أثر لأدوات الإنتاج", () => {
    for (const ch of END_CHANNEL_IDS) {
      const s = END_SENTENCES[ch];
      for (const list of [s.short, s.closing]) {
        expect(list.length).toBeGreaterThanOrEqual(2);
        expect(list.length).toBeLessThanOrEqual(3);
        for (const x of list) {
          expect(ctaIssues(x), x).toEqual([]);
          expect(findTraces(x), x).toEqual([]);
          expect(x.split(/\s+/).length, x).toBeLessThanOrEqual(12);
        }
      }
      for (const x of s.short) expect(x).toMatch(/كاملة على القناة\.$/);
    }
    expect(ctaIssues("لا تنسَ الإعجاب والاشتراك وتفعيل الجرس").length).toBeGreaterThan(0);
    for (const x of [SHORT_CARD_TEXT, SUBSCRIBE_WORD, ...END_BOARDS.flatMap((b) => [b.title, b.motion, b.why])]) expect(findTraces(x), x).toEqual([]);
  });

  it("مجموعات stills: ثلاث لكل قناة بأبعاد عناصرها في مجلد القناة الواحد", () => {
    for (const ch of END_CHANNEL_IDS) {
      const sets = [1, 2, 4].map((e) => STORYBOARD_SETS[endSetId(ch, e as 1 | 2 | 4)]!);
      expect(sets.map((s) => [s.width, s.height])).toEqual([[1080, 1920], [1920, 1080], [MARK_SIZE, MARK_SIZE]]);
      expect(sets.map((s) => s.boards.length)).toEqual([3, 6, 3]);
      for (const s of sets) {
        expect(s.folder).toBe(END_CHANNELS[ch].folder);
        expect(s.channel).toBe(ch);
        expect(s.elements).toBe(true);
        for (const b of s.boards) expect(endElementSize(b.scene as 1)).toEqual({ width: s.width, height: s.height });
        const job = buildStillsJob(endSetId(ch, s.boards[0]!.scene as 1), COMMIT);
        expect(validateEnvelope(job).kind).toBe("stills"); // owner-pin-ok: مهمة مصطنعة
        expect(job.stills.length).toBeLessThanOrEqual(STILLS_MAX);
      }
    }
    const src = readFileSync(path.join(root, "src/remotion/Root.tsx"), "utf8");
    expect(src).toMatch(/END_STILLS\.map\(\(s\) => <Still key=\{s\.id\} id=\{s\.id\} component=\{EndingsBoard\} \{\.\.\.s\.size\}/);
  });

  it("الاستلام يدمج مجموعات المجلد الواحد في storyboard.json، و«بانتظارك» لا يطلب ستة مشاهد لمجلد العناصر", async () => {
    const share = mkdtempSync(path.join(os.tmpdir(), "d276-share-"));
    const home = mkdtempSync(path.join(os.tmpdir(), "d276-sb-"));
    const out = path.join(home, END_CHANNELS.balislam.folder);
    const q = queuePaths(share);
    await mkdir(q.running, { recursive: true });
    for (const e of [1, 2, 4] as const) {
      const set = STORYBOARD_SETS[endSetId("balislam", e)]!;
      const job = buildStillsJob(endSetId("balislam", e), COMMIT);
      await writeFile(path.join(q.running, `${job.id}.json`), JSON.stringify(job));
      const local = mkdtempSync(path.join(os.tmpdir(), "d276-l-"));
      const rendered = [];
      for (const s of job.stills) { const f = path.join(local, s.file); await writeFile(f, png(set.width, set.height)); rendered.push({ ...s, path: f }); }
      await completeStillsJob(share, job, rendered, { commit: COMMIT, worker: "test", startedAt: "x", finishedAt: "2026-12-01T01:00:00Z", logTail: "" });
      await collectStills(share, job.id, out);
    }
    // «endings-balislam» لا يلتقط نتيجة «endings-balislam-shorts» أو «-mark» الأحدث منه
    for (const e of [1, 2, 4] as const) expect(await findStillsDone(share, endSetId("balislam", e))).toBe(buildStillsJob(endSetId("balislam", e), COMMIT).id);
    const m = JSON.parse(readFileSync(path.join(out, "storyboard.json"), "utf8"));
    expect(m.elements).toBe(true);
    expect(m.variants.map((v: { variant: string }) => v.variant)).toEqual(
      [1, 2, 3, 4].flatMap((e) => V.map((v) => endVariantName({ element: e as 1, variant: v }))));
    expect(readdirSync(out).filter((f) => f.endsWith(".png"))).toHaveLength(12);
    const [sb] = listStoryboards(home);
    expect(sb!.issues).toEqual([]);
    expect(sb!.variants).toHaveLength(12);
  });

  it("مسجَّلة في approvals.json بالنماذج نفسها، ولا اعتماد إلا بزر المالك، ولا تصل إلى الإنتاج", () => {
    const a = loadApprovals();
    for (const ch of END_CHANNEL_IDS) {
      const { slug, folder } = END_CHANNELS[ch];
      expect(a.templates[`endings-${slug}`]?.status).toBe(PROPOSED);
      for (const e of [1, 2, 3, 4]) {
        const t = a.templates[`storyboard:${folder}/مشهد-${e}`];
        expect(t?.channel).toBe(ch);
        expect(t?.variants).toEqual(V.map((v) => endVariantName({ element: e as 1, variant: v })));
        // الاعتماد بزر المالك وحده (حفظ الاستوديو لـ approvals.json): «مقترح» بلا سجل، أو «معتمد من المالك» بسجله
        if (t?.status === PROPOSED) expect(t?.approval).toBeUndefined();
        else expect(t?.approval?.by).toBe("المالك");
      }
    }
    const p = (template: string) => ({ chapters: [{ scenes: [{ id: "s1", template, props: {} }] }] }) as never;
    expect(() => assertTemplatesApproved(p("endings-balislam"))).toThrow(/مقترح/);
    expect(() => assertTemplatesApproved(p("storyboard-endings-balislam-e2-a"))).toThrow(/غير مسجَّل/);
    expect(registryTemplateKeys().some((k) => /endings|Endings/.test(k))).toBe(false);
    expect(readFileSync(path.join(root, "src/remotion/scenes/catalog.ts"), "utf8")).not.toMatch(/endings|Endings/);
  });
});
