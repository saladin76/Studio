/**
 * لوحات «التوليفة» (boards.ts، D294): صورة ثابتة لكل نموذج للمراجعة وحدها، لا قالب إنتاج.
 * مكتب أسود مطفأ، وورقة بيضاء تحت دائرة ضوء المصباح، وحبر أسود، والفسفوري #E8F542 على كلمة الفكرة وحدها، وعناوين «لاله زار».
 * بلا يد ولا سن قلم ولا شخص (قرار المالك ٢ ديسمبر): الحركة في السطر المرافق من الضوء والكاميرا وعناصر المكتب.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { fontFamilies } from "../../../../brand/fonts";
import { useBrandFonts } from "../../useBrandFonts";
import { BL_BOARDS, BL_SCENES, type BlScene, type BlSheet, type BlVariant } from "./boards";

const W = 1920, H = 1080;
export const BL = { desk: "#141414", deskLine: "rgba(255,255,255,0.035)", paper: "#FFFFFF", paperEdge: "#E6E6E6", ink: "#111111",
  faint: "#8A8A8A", hl: "#E8F542", red: "#E0412B", lamp: "rgba(255,248,232,0.92)" } as const;
const BOLD = fontFamilies.bold, HAND = fontFamilies.hand, CLEAN = fontFamilies.clean;

/** الورقة في إحداثيات الصورة (نموذج أ)؛ ب أصغر في لقطة أوسع، وج تكبير على الفكرة */
const SHEET = { x: 510, y: 120, w: 900, h: 640 } as const;

const T: React.FC<{ x: number; y: number; size: number; family?: string; fill?: string; anchor?: "start" | "middle" | "end"; weight?: number; children: React.ReactNode }> =
  ({ x, y, size, family = HAND, fill = BL.ink, anchor = "middle", weight = 400, children }) => (
    <text x={x} y={y} textAnchor={anchor} direction="rtl" style={{ fontFamily: family, fontSize: size, fontWeight: weight, fill }}>{children}</text>
  );

/** ضربة فسفورية تحت كلمة الفكرة (علامة الهوية، لا أداة رسم) */
const Mark: React.FC<{ x: number; y: number; w: number; h?: number }> = ({ x, y, w, h = 34 }) => (
  <rect x={x - w / 2} y={y - h * 0.55} width={w} height={h} rx={h * 0.25} fill={BL.hl} opacity={0.95} transform={`rotate(-1.2 ${x} ${y})`} />
);
const Tick: React.FC<{ x: number; y: number }> = ({ x, y }) => <path d={`M${x - 16} ${y} l11 12 l22 -26`} fill="none" stroke={BL.ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />;
const Box: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 40 }) => <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={5} fill="none" stroke={BL.ink} strokeWidth={4} />;
const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number }> = ({ x1, y1, x2, y2 }) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 22;
  return (
    <g stroke={BL.ink} strokeWidth={5} strokeLinecap="round" fill="none">
      <path d={`M${x1} ${y1} L${x2} ${y2}`} />
      <path d={`M${x2 - h * Math.cos(a - 0.45)} ${y2 - h * Math.sin(a - 0.45)} L${x2} ${y2} L${x2 - h * Math.cos(a + 0.45)} ${y2 - h * Math.sin(a + 0.45)}`} />
    </g>
  );
};

/** محتوى الورقة لكل مشهد في إحداثيات الورقة (0..900 × 0..640) */
const SheetContent: React.FC<{ s: BlSheet }> = ({ s }) => {
  switch (s.kind) {
    case "checklist":
      return (
        <g>
          <T x={450} y={90} size={54} family={BOLD}>{s.title}</T>
          {s.items.map((it, i) => (
            <g key={it}>
              <T x={640 - i * 140} y={230} size={48}>{it}</T>
              <Box x={640 - i * 140} y={290} /><Tick x={640 - i * 140} y={292} />
            </g>
          ))}
          <path d="M120 360 H780" stroke={BL.faint} strokeWidth={2} strokeDasharray="6 10" />
          <Mark x={450} y={455} w={240} h={46} />
          <T x={450} y={470} size={62} family={BOLD}>{s.open}</T>
          <Box x={450} y={560} s={70} />
        </g>
      );
    case "drift":
      return (
        <g>
          <T x={450} y={110} size={62} family={BOLD}>{s.title}</T>
          <Arrow x1={300} y1={250} x2={70} y2={190} /><Arrow x1={600} y1={250} x2={840} y2={190} />
          <T x={720} y={300} size={44} fill={BL.faint}>{s.thoughts[0]}</T>
          <T x={180} y={300} size={44} fill={BL.faint}>{s.thoughts[1]}</T>
          <Mark x={450} y={470} w={560} h={70} />
          <T x={450} y={490} size={64} family={BOLD}>{s.idea}</T>
        </g>
      );
    case "book":
      return (
        <g>
          <T x={450} y={95} size={40} family={CLEAN} fill={BL.faint}>{s.author}</T>
          <T x={640} y={270} size={56} family={BOLD}>{s.path[0]}</T>
          <T x={220} y={270} size={44} fill={BL.faint}>{s.path[1]}</T>
          <Arrow x1={420} y1={255} x2={520} y2={255} />
          <path d="M330 300 H120" stroke={BL.red} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
          <Mark x={450} y={460} w={580} h={66} />
          <T x={450} y={480} size={58} family={BOLD}>{s.idea}</T>
        </g>
      );
    case "columns":
      return (
        <g>
          <path d="M450 60 V330" stroke={BL.ink} strokeWidth={3} />
          <T x={680} y={110} size={42} family={BOLD}>{s.right}</T>
          <T x={220} y={110} size={42} family={BOLD} fill={BL.faint}>{s.left}</T>
          <path d="M100 360 H800" stroke={BL.ink} strokeWidth={2} />
          <T x={650} y={450} size={52}>{s.pair[0]}</T><Box x={650} y={500} /><Tick x={650} y={502} />
          <T x={250} y={450} size={52}>{s.pair[1]}</T><Box x={250} y={500} /><Tick x={250} y={502} />
          <Mark x={450} y={590} w={300} h={50} />
          <T x={450} y={606} size={52} family={BOLD}>{s.idea}</T>
        </g>
      );
    case "rush":
      return (
        <g>
          <T x={450} y={110} size={60} family={BOLD}>{s.title}</T>
          <T x={450} y={270} size={70}>{s.crossed}</T>
          <path d="M310 248 C400 236 500 262 590 244" stroke={BL.red} strokeWidth={9} strokeLinecap="round" fill="none" />
          {[0, 1, 2].map((i) => <path key={i} d={`M${640 + i * 14} ${222 + i * 22} H${720 + i * 14}`} stroke={BL.faint} strokeWidth={4} strokeLinecap="round" />)}
          <Mark x={450} y={470} w={330} h={80} />
          <T x={450} y={494} size={84} family={BOLD}>{s.idea}</T>
        </g>
      );
    case "threshold":
      return (
        <g>
          <T x={450} y={150} size={50} fill={BL.faint}>{s.before}</T>
          <path d="M80 320 H820" stroke={BL.ink} strokeWidth={6} strokeLinecap="round" />
          <Mark x={450} y={314} w={280} h={62} />
          <T x={450} y={334} size={66} family={BOLD}>{s.idea}</T>
          <Arrow x1={450} y1={390} x2={450} y2={470} />
          <T x={450} y={540} size={58}>{s.after}</T>
        </g>
      );
  }
};

/** موضع الفكرة على الورقة (لتكبير ج) */
const IDEA_Y: Record<BlSheet["kind"], number> = { checklist: 470, drift: 480, book: 470, columns: 590, rush: 480, threshold: 320 };

const Paper: React.FC<{ s: BlScene; x: number; y: number; k: number; rot: number }> = ({ s, x, y, k, rot }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}>
    <rect x={14} y={22} width={SHEET.w} height={SHEET.h} fill="rgba(0,0,0,0.55)" filter="url(#bl-soft)" />
    <rect width={SHEET.w} height={SHEET.h} fill={BL.paper} stroke={BL.paperEdge} strokeWidth={2} />
    <SheetContent s={s.sheet} />
  </g>
);

/** عناصر المكتب (نموذج ب): كتاب مغلق، والقلم المميِّز ملقى، وبطاقة بيضاء، وساعة، وأوراق عمل — بلا يد */
const DeskProps: React.FC<{ s: BlScene }> = ({ s }) => (
  <g>
    {/* الكتاب: بطاقة «زبدة» بالأبيض والأسود */}
    <g transform="translate(1430 160) rotate(6)">
      <rect x={10} y={14} width={330} height={440} fill="rgba(0,0,0,0.5)" filter="url(#bl-soft)" />
      <rect width={330} height={440} fill="#1E1E1E" stroke="#3A3A3A" strokeWidth={3} />
      <rect x={24} y={30} width={282} height={6} fill={BL.hl} />
      <T x={165} y={150} size={34} family={BOLD} fill="#FFFFFF">أول مرة أصلي</T>
      <T x={165} y={200} size={26} family={CLEAN} fill="#BDBDBD">وكان للصلاة طعم آخر</T>
      <T x={165} y={390} size={22} family={CLEAN} fill="#9E9E9E">الدكتور خالد أبو شادي</T>
    </g>
    {/* القلم المميِّز ملقى (لا يمسكه أحد) */}
    <g transform="translate(260 760) rotate(-24)">
      <rect x={4} y={8} width={330} height={44} rx={20} fill="rgba(0,0,0,0.5)" filter="url(#bl-soft)" />
      <rect width={250} height={44} rx={20} fill="#2A2A2A" />
      <rect x={240} width={90} height={44} rx={16} fill={BL.hl} />
    </g>
    {/* ساعة المكتب */}
    <g transform="translate(250 230)">
      <circle r={96} fill="#1E1E1E" stroke="#555" strokeWidth={6} />
      <path d="M0 0 V-62 M0 0 L44 22" stroke="#EDEDED" strokeWidth={7} strokeLinecap="round" />
    </g>
    {s.sheet.kind === "threshold" || s.sheet.kind === "drift" ? (
      <g transform="translate(1460 700) rotate(-8)">
        {[0, 1, 2].map((i) => <rect key={i} x={i * 14} y={-i * 12} width={300} height={200} fill={i === 2 ? "#F2F2F2" : "#DADADA"} stroke="#BBB" strokeWidth={2} />)}
      </g>
    ) : (
      <g transform="translate(1500 720) rotate(-5)">
        <rect width={220} height={170} fill="#F7F7F7" stroke="#CFCFCF" strokeWidth={2} />
        <rect x={20} y={40} width={150} height={8} fill="#BDBDBD" /><rect x={20} y={70} width={120} height={8} fill="#BDBDBD" />
      </g>
    )}
  </g>
);

const Desk: React.FC = () => (
  <g>
    <rect width={W} height={H} fill={BL.desk} />
    {Array.from({ length: 18 }, (_, i) => <path key={i} d={`M0 ${40 + i * 60} H${W}`} stroke={BL.deskLine} strokeWidth={2} />)}
  </g>
);

const Defs: React.FC = () => (
  <defs>
    <filter id="bl-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14" /></filter>
    <filter id="bl-blur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9" /></filter>
    <radialGradient id="bl-lamp" cx="0.5" cy="0.45" r="0.55">
      <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
      <stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.05} />
      <stop offset="1" stopColor="#000000" stopOpacity={0.55} />
    </radialGradient>
    <linearGradient id="bl-window" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
      <stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.10} />
      <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
    </linearGradient>
    <radialGradient id="bl-focus" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.55" stopColor="#FFFFFF" />
      <stop offset="1" stopColor="#000000" />
    </radialGradient>
    <mask id="bl-sharp"><rect width={W} height={H} fill="#000" /><ellipse cx={W / 2} cy={H * 0.44} rx={640} ry={250} fill="url(#bl-focus)" /></mask>
  </defs>
);

const World: React.FC<{ s: BlScene; v: BlVariant }> = ({ s, v }) => (
  <g>
    <Desk />
    {v === "b" ? <DeskProps s={s} /> : null}
    {v === "b" ? <Paper s={s} x={600} y={220} k={0.8} rot={-2} /> : <Paper s={s} x={SHEET.x} y={SHEET.y} k={1} rot={-1.2} />}
    {v !== "b" && s.sheet.kind === "book" ? (
      <g transform="translate(1440 520) rotate(5)">
        <rect x={8} y={12} width={300} height={190} fill="rgba(0,0,0,0.5)" filter="url(#bl-soft)" />
        <rect width={300} height={190} fill={BL.paper} stroke={BL.paperEdge} strokeWidth={2} />
        <rect x={20} y={22} width={260} height={5} fill={BL.hl} />
        <T x={150} y={86} size={28} family={BOLD}>{s.sheet.bookTitle}</T>
        <T x={150} y={150} size={22} family={CLEAN} fill={BL.faint}>{s.sheet.author}</T>
      </g>
    ) : null}
    {/* ضوء المصباح (أ وج) أو خط ضوء الشباك العابر (ب) */}
    {v === "b"
      ? <polygon points={`${980},0 ${1220},0 ${1020},${H} ${780},${H}`} fill="url(#bl-window)" />
      : null}
    <rect width={W} height={H} fill="url(#bl-lamp)" />
  </g>
);

export type BlendBoardProps = { scene: number; variant: BlVariant };

export const BlendBoard: React.FC<BlendBoardProps> = ({ scene, variant }) => {
  const ready = useBrandFonts();
  const s = BL_SCENES[scene - 1];
  if (!ready || !s) return <AbsoluteFill style={{ background: BL.desk }} />;
  let body: React.ReactNode;
  if (variant === "c") {
    // قريب جدًا على الفكرة: تكبير ×٢ حول كلمة الفكرة، وما حولها يلين (عمق ميدان)
    const fx = SHEET.x + SHEET.w / 2, fy = SHEET.y + IDEA_Y[s.sheet.kind];
    const g = (blur: boolean) => (
      <g transform={`translate(${W / 2} ${H * 0.44}) scale(2) translate(${-fx} ${-fy})`} filter={blur ? "url(#bl-blur)" : undefined}>
        <World s={s} v="c" />
      </g>
    );
    body = (<>{g(true)}<g mask="url(#bl-sharp)">{g(false)}</g></>);
  } else body = <World s={s} v={variant} />;
  return (
    <AbsoluteFill style={{ background: BL.desk, direction: "rtl" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0 }}>
        <Defs />
        {body}
        {/* الترجمة: الجملة المنطوقة لحظة الصورة */}
        <rect x={0} y={H * 0.86} width={W} height={H * 0.14} fill="rgba(0,0,0,0.55)" />
        <T x={W / 2} y={H * 0.935} size={46} family={CLEAN} fill="#FFFFFF">{s.caption}</T>
      </svg>
    </AbsoluteFill>
  );
};

/** كل لوحة بمعرّف تكوينها (Root.tsx) */
export const BL_STILLS = BL_BOARDS.map((b) => ({ id: b.composition, props: { scene: b.scene, variant: b.variant } as BlendBoardProps }));
