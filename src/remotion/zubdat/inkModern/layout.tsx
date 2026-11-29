/**
 * D255: حساب لقطة «الحبر العصري» لحظة كلمة الذروة — من لقطة الحبر الأصلية نفسها (INK_SHOTS) ومنطق كاميرتها في InkShot.tsx،
 * بلا DOM، فيقرؤه المكوّن والاختبارات معًا (فحص أن اليد لا تغطي كتابة، ولا عنصر في نطاق الترجمة ولا خارج الإطار).
 */
import React from "react";
import { estimateTimings, type WordTiming } from "../../scenes/timing";
import { camAt } from "../../illus/shots/kit";
import { SACRED, SAFE, contentBox, fitFrame, withFocus, type Reg } from "../../scenes/InkShot";
import { normalizeArabic } from "../../../script/quranMeta";
import { INK_SHOTS, type InkShotOut } from "../shots";
import { H, W, Write, fam, makeAt, makeEnd, measure, type Z } from "../inkKit";
import type { HandSpot, InkModernScene } from "./boards";

/** ألوان «القلم المميِّز» كما في ثيم «paper» لزبدة الكتب (channels/zubdat-alkutub/identity.json) */
export const INK_Z: Z = { ink: "#111111", paper: "#FFFFFF", hl: "#E8F542", alert: "#FF6B4A", faint: "#4A4A4A" };
/** أعلى نطاق الترجمة على الشاشة في قالب الحبر نفسه (SAFE.captionTop في InkShot): لا عنصر تحته إلا الترجمة */
export const INK_CAPTION_TOP = SAFE.captionTop;
/** مدة المشهد التقديرية للستوري بورد: نصف ثانية للكلمة (30 إطارًا/ث)، والتوقيت التقديري نفسه في InkShot */
export const sceneDur = (narration: string) => Math.round(narration.split(/\s+/).filter(Boolean).length * 15);

export type Cam = { x: number; y: number; z: number };
export type Box = [number, number, number, number];
export type InkLayout = {
  frame: number;
  dur: number;
  timings: WordTiming[];
  out: InkShotOut;
  regs: Reg[];
  cam: Cam;
  at: (w: string, f: number, n?: number) => number;
  end: (w: string, f: number, n?: number) => number;
};

export const inkLayout = (s: InkModernScene): InkLayout => {
  const dur = sceneDur(s.narration);
  const timings = estimateTimings(s.narration, 6, dur - 12);
  const at = makeAt(timings, dur), end = makeEnd(timings, dur);
  const t0 = s.key.from === "end" ? end(s.key.word, 0.5, s.key.nth) : at(s.key.word, 0.5, s.key.nth);
  const frame = t0 + s.key.offset;
  const def = INK_SHOTS[s.shot];
  if (!def) throw new Error(`لقطة حبر غير موجودة: ${s.shot}`);
  const regs: Reg[] = [];
  const reg = (r: Box, t: number) => regs.push({ r, t });
  const out = def.render({ frame, dur, z: INK_Z, at, end, logo: () => null, reg });
  for (const [t, x, y] of out.focus ?? []) reg([x - 170, y - 110, x + 170, y + 110], t);
  const sacred: [number, number][] = timings.filter((w) => SACRED.test(normalizeArabic(w.word))).map((w) => [w.start - 8, w.end + 8]);
  const len = out.camLen ?? 22;
  const c0 = camAt(frame, withFocus(out.cam, out.focus ?? [], [...(out.still ?? []), ...sacred], len), len);
  const cam = fitFrame(c0, contentBox(regs, frame));
  return { frame, dur, timings, out, regs, cam, at, end };
};

/** كاميرا (ج): تميل إلى الفكرة وتقترب، بحدود منطق InkShot نفسه (لا يُقص عنصر ظهر، ولا ينزل عنصر تحت الترجمة) */
export const focusCam = (l: InkLayout, s: InkModernScene): Cam =>
  fitFrame({ x: l.cam.x + (s.focus.x - l.cam.x) * 0.5, y: l.cam.y + (s.focus.y - l.cam.y) * 0.5, z: l.cam.z * 1.25 }, contentBox(l.regs, l.frame));

/** هل لحظة الصورة داخل نافذة سكون عند ذكر الله؟ (لا يد ولا قلم ولا ضربة فسفور حينها) */
export const inSacredWindow = (l: InkLayout) =>
  l.timings.some((w) => SACRED.test(normalizeArabic(w.word)) && l.frame >= w.start - 8 && l.frame <= w.end + 8);

/** نقطة من إحداثيات اللقطة إلى الشاشة بكاميرا معطاة */
export const toScreen = (c: Cam, x: number, y: number): [number, number] => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];
export const boxToScreen = (c: Cam, b: Box): Box => {
  const [x0, y0] = toScreen(c, b[0], b[1]);
  const [x1, y1] = toScreen(c, b[2], b[3]);
  return [x0, y0, x1, y1];
};

/** كل كتابة ظاهرة لحظة الصورة (Write) بصندوقها في إحداثيات اللقطة، مع إزاحات translate/scale للمجموعات الحاوية */
export type TextBox = { text: string; box: Box };
const parseTf = (tf: string) => {
  let tx = 0, ty = 0, s = 1;
  const t = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(tf);
  if (t) { tx = Number(t[1]); ty = Number(t[2]); }
  const sc = /scale\(\s*(-?[\d.]+)/.exec(tf);
  if (sc) s = Number(sc[1]);
  return { tx, ty, s };
};
export const collectTextBoxes = (node: React.ReactNode, out: TextBox[] = [], m = { tx: 0, ty: 0, s: 1, o: 1 }, depth = 0): TextBox[] => {
  if (depth > 60 || node == null || typeof node === "boolean") return out;
  if (Array.isArray(node)) { for (const n of node) collectTextBoxes(n, out, m, depth + 1); return out; }
  if (!React.isValidElement(node)) return out;
  const el = node as React.ReactElement<Record<string, unknown>>;
  const p = el.props ?? {};
  const o = m.o * (typeof p.opacity === "number" ? p.opacity : 1);
  if (el.type === Write) {
    const prog = Number(p.p ?? 0);
    if (prog <= 0 || o < 0.2) return out;
    const size = Number(p.size), text = String(p.text ?? "");
    const w = measure(text, size, fam((p.font as "hand" | "head" | "body") ?? "hand")) * 1.05;
    const x = Number(p.x), y = Number(p.y);
    const anchor = (p.anchor as string) ?? "middle";
    const x0 = anchor === "middle" ? x - w / 2 : anchor === "end" ? x : x - w;
    const local: Box = [x0, y - size * 0.95, x0 + w, y + size * 0.35];
    out.push({ text, box: [m.tx + local[0] * m.s, m.ty + local[1] * m.s, m.tx + local[2] * m.s, m.ty + local[3] * m.s] });
    return out;
  }
  let next = { ...m, o };
  if (typeof p.transform === "string") {
    const t = parseTf(p.transform);
    next = { tx: m.tx + t.tx * m.s, ty: m.ty + t.ty * m.s, s: m.s * t.s, o };
  }
  if (typeof el.type === "function") {
    try { collectTextBoxes((el.type as (q: unknown) => React.ReactNode)(p), out, next, depth + 1); } catch { /* مكوّن بخطافات */ }
    return out;
  }
  collectTextBoxes(p.children as React.ReactNode, out, next, depth + 1);
  return out;
};

/** الورقة على المكتب في (ب): مقياسها وموضعها على الشاشة (الصفحة كلها 1920×1080 بإحداثيات الشاشة قبل الوضع على المكتب) */
export const SHEET = { k: 0.8, x: 192, y: 30 } as const;
export const toSheet = ([x, y]: [number, number]): [number, number] => [x * SHEET.k + SHEET.x, y * SHEET.k + SHEET.y];

/** شكل اليد المحلي (رأس القلم عند الأصل، والرسغ إلى +x): ظهر اليد، والأصابع، والقلم المميِّز بزاوية 60° */
export const HAND_BACK: [number, number][] = [[56, -150], [120, -172], [270, -150], [420, -122], [560, -116], [560, 40], [430, 44], [250, 52], [130, 44], [96, 18], [56, -40], [56, -90]];
export const HAND_FINGERS: { a: [number, number]; b: [number, number]; w: number }[] = [
  { a: [30, -30], b: [98, -146], w: 30 }, { a: [12, -62], b: [150, -160], w: 32 }, { a: [46, -6], b: [140, 6], w: 30 },
];
export const HAND_PEN = { len: 292, w: 44, angle: -60 } as const;

/**
 * اليد في الشاشة: رأس القلم عند tip (شاشة)، والرسغ إلى طرف الكادر من الجهة side، ودوران rot حول رأس القلم.
 * المقياس من المسافة إلى طرف الكادر في حدود اليد الواقعية. يعيد نقاط عيّنة تغطي اليد والقلم (لفحص التغطية).
 */
export const handGeometry = (tip: [number, number], h: HandSpot) => {
  const dir = h.side === "right" ? 1 : -1;
  const edge = h.side === "right" ? W + 40 : -40;
  const s = Math.min(1.25, Math.max(0.85, Math.abs(edge - tip[0]) / 560));
  const rad = (h.rot * Math.PI) / 180;
  const map = ([x, y]: [number, number]): [number, number] => {
    const lx = x * s * dir, ly = y * s;
    return [tip[0] + lx * Math.cos(rad) - ly * Math.sin(rad), tip[1] + lx * Math.sin(rad) + ly * Math.cos(rad)];
  };
  const pts: [number, number][] = [];
  // داخل ظهر اليد: شبكة داخل المضلع
  const inPoly = (x: number, y: number, poly: [number, number][]) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let x = 40; x <= 560; x += 16) for (let y = -180; y <= 60; y += 12) if (inPoly(x, y, HAND_BACK)) pts.push(map([x, y]));
  const line = (a: [number, number], b: [number, number], w: number) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], nl = Math.hypot(nx, ny) || 1;
    for (let i = 0; i <= n; i++) for (const k of [-0.5, 0, 0.5]) {
      const t = i / n;
      pts.push(map([a[0] + (b[0] - a[0]) * t + (nx / nl) * w * k, a[1] + (b[1] - a[1]) * t + (ny / nl) * w * k]));
    }
  };
  for (const f of HAND_FINGERS) line(f.a, f.b, f.w);
  const pa = (HAND_PEN.angle * Math.PI) / 180;
  line([6, -10], [Math.cos(pa) * HAND_PEN.len, Math.sin(pa) * HAND_PEN.len], HAND_PEN.w);
  return { s, dir, rot: h.rot, pts };
};

export const overlaps = (a: Box, b: Box, pad = 0) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;
