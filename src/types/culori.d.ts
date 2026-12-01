/** أنواع ما نستعمله وحده من culori@4.0.2 (المكتبة بلا أنواع مدمجة؛ D278: درجات الألوان المشبعة لشخصيات «بالإسلام») */
declare module "culori" {
  export type Oklch = { mode: "oklch"; l: number; c: number; h?: number; alpha?: number };
  export type Color = Oklch | { mode: string; [k: string]: unknown };
  export function oklch(color: string | Color): Oklch | undefined;
  export function formatHex(color: string | Color): string;
  export function clampChroma(color: Color, mode?: string): Color;
}
