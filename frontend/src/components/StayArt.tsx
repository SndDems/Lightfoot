import type { ReactNode } from "react";
import type { Landscape, StayType } from "@/lib/types";

/*
 * A generated "postcard" for each stay: a landscape matching the stay's
 * setting plus a silhouette of the building. Deterministic per slug, so a
 * stay always looks the same. Swap for real photography once hosts upload it.
 */

type Palette = {
  skyTop: string;
  skyBottom: string;
  sun: string;
  far: string;
  mid: string;
  near: string;
  accent: string; // water, fields or snow depending on the landscape
};

const PALETTES: Record<Landscape, Palette[]> = {
  mountains: [
    { skyTop: "#c9dde6", skyBottom: "#f5efe2", sun: "#f2c66a", far: "#a8bcc3", mid: "#7b9a90", near: "#3f6b55", accent: "#ffffff" },
    { skyTop: "#efc6a6", skyBottom: "#f8eadb", sun: "#e88a57", far: "#b5a6ae", mid: "#868f88", near: "#4a654f", accent: "#fff7ee" },
  ],
  coast: [
    { skyTop: "#cfe6ee", skyBottom: "#fbf3e3", sun: "#f3c86e", far: "#9fbfae", mid: "#7fa592", near: "#e6d3a6", accent: "#5a9db0" },
    { skyTop: "#f2cdb0", skyBottom: "#fbeedd", sun: "#ea8f5c", far: "#a9b7a5", mid: "#88a08c", near: "#e3cda0", accent: "#6a9fb0" },
  ],
  forest: [
    { skyTop: "#dbe9d4", skyBottom: "#f7f1e3", sun: "#efc366", far: "#93b28f", mid: "#5d8866", near: "#2f5d46", accent: "#244a38" },
    { skyTop: "#f0d3b0", skyBottom: "#f8ecda", sun: "#e7975f", far: "#a3ae8b", mid: "#6a8a63", near: "#35583f", accent: "#284634" },
  ],
  countryside: [
    { skyTop: "#f4e3c3", skyBottom: "#fbf6ea", sun: "#efb653", far: "#bccb92", mid: "#93b06c", near: "#668f50", accent: "#9c86c2" },
    { skyTop: "#d7e6ea", skyBottom: "#fbf5e8", sun: "#f1c565", far: "#b4c59a", mid: "#8cab70", near: "#5f8a4f", accent: "#a58fca" },
  ],
  river: [
    { skyTop: "#d8e8ec", skyBottom: "#f7f1e3", sun: "#f0c468", far: "#a6c0a0", mid: "#78a078", near: "#4c7a5a", accent: "#6aa4b6" },
    { skyTop: "#f1cfb3", skyBottom: "#f9ecdc", sun: "#e8915c", far: "#b0b89e", mid: "#829d7c", near: "#4f7559", accent: "#77a8b5" },
  ],
};

const WALL = "#f2e7d1";
const WOOD = "#9b6a44";
const DARK_WOOD = "#6e4a30";
const ROOF = "#a9532f";
const SLATE = "#4b585a";
const LIGHT = "#f7d27a";

function seeded(slug: string) {
  let h = 1779033703 ^ slug.length;
  for (let i = 0; i < slug.length; i++) {
    h = Math.imul(h ^ slug.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const W = 400;
const H = 250;
const r = Math.round;

/** A smooth ridge line from left to right, closed along the bottom edge. */
function hills(rand: Rand, baseY: number, amplitude: number, bumps: number): string {
  const step = W / bumps;
  let d = `M0 ${H} L0 ${r(baseY - rand() * amplitude)}`;
  for (let i = 0; i < bumps; i++) {
    const x0 = i * step;
    const peak = baseY - amplitude * (0.4 + rand() * 0.6);
    const end = baseY - rand() * amplitude * 0.5;
    d += ` Q${r(x0 + step / 2)} ${r(peak - amplitude * 0.4)} ${r(x0 + step)} ${r(end)}`;
  }
  return `${d} L${W} ${H} Z`;
}

function peaks(rand: Rand, baseY: number, height: number, count: number): { body: string; caps: string[] } {
  const step = W / count;
  let d = `M0 ${H} L0 ${baseY}`;
  const caps: string[] = [];
  for (let i = 0; i < count; i++) {
    const px = r(i * step + step * (0.3 + rand() * 0.4));
    const py = r(baseY - height * (0.55 + rand() * 0.45));
    const valley = r(baseY - height * rand() * 0.25);
    d += ` L${px} ${py} L${r((i + 1) * step)} ${valley}`;
    if (baseY - py > height * 0.75) {
      const capH = (baseY - py) * 0.22;
      caps.push(`M${px} ${py} L${r(px + capH * 0.9)} ${r(py + capH)} L${r(px + capH * 0.2)} ${r(py + capH * 0.8)} L${r(px - capH * 0.3)} ${r(py + capH * 1.05)} L${r(px - capH * 0.9)} ${r(py + capH)} Z`);
    }
  }
  return { body: `${d} L${W} ${H} Z`, caps };
}

function Pine({ x, y, h, fill }: { x: number; y: number; h: number; fill: string }) {
  const w = h * 0.45;
  return (
    <g fill={fill}>
      <path d={`M${r(x)} ${r(y - h)} L${r(x + w / 2)} ${r(y - h * 0.35)} L${r(x - w / 2)} ${r(y - h * 0.35)} Z`} />
      <path d={`M${r(x)} ${r(y - h * 0.7)} L${r(x + w * 0.62)} ${r(y)} L${r(x - w * 0.62)} ${r(y)} Z`} />
    </g>
  );
}

function RoundTree({ x, y, h, fill }: { x: number; y: number; h: number; fill: string }) {
  return (
    <g>
      <rect x={r(x - 1.5)} y={r(y - h * 0.45)} width={3} height={r(h * 0.45)} fill={DARK_WOOD} />
      <circle cx={r(x)} cy={r(y - h * 0.62)} r={r(h * 0.38)} fill={fill} />
    </g>
  );
}

function Window({ x, y, w = 8, h = 9 }: { x: number; y: number; w?: number; h?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={1} fill={LIGHT} />;
}

/** Building silhouettes, drawn with (0, 0) at the centre of their base. */
function Building({ type, palette }: { type: StayType; palette: Palette }) {
  switch (type) {
    case "cabin":
      return (
        <g>
          <path d="M-30 0 L0 -50 L30 0 Z" fill={WOOD} />
          <path d="M-30 0 L0 -50 L4 -50 L-25 0 Z" fill={DARK_WOOD} />
          <path d="M-8 0 L-8 -16 Q0 -24 8 -16 L8 0 Z" fill={DARK_WOOD} />
          <path d="M-6 -26 L0 -36 L6 -26 Z" fill={LIGHT} />
        </g>
      );
    case "treehouse":
      return (
        <g>
          <circle cx={-26} cy={-92} r={26} fill={palette.mid} />
          <circle cx={22} cy={-100} r={30} fill={palette.mid} />
          <circle cx={0} cy={-118} r={24} fill={palette.near} />
          <rect x={-5} y={-70} width={10} height={70} fill={DARK_WOOD} />
          <rect x={-32} y={-72} width={64} height={5} fill={DARK_WOOD} />
          <rect x={-18} y={-98} width={36} height={26} fill={WOOD} />
          <path d="M-24 -96 L0 -114 L24 -96 Z" fill={ROOF} />
          <Window x={-4} y={-92} w={9} h={10} />
          <path d="M18 -67 L26 0 M24 -67 L32 0" stroke={DARK_WOOD} strokeWidth={1.5} />
          <path d="M20 -52 L28 -52 M21 -36 L30 -36 M23 -20 L31 -20" stroke={DARK_WOOD} strokeWidth={1.5} />
        </g>
      );
    case "farmstay":
      return (
        <g>
          <rect x={30} y={-52} width={16} height={52} fill="#c9bfae" />
          <path d="M30 -52 Q38 -62 46 -52 Z" fill={SLATE} />
          <rect x={-42} y={-34} width={74} height={34} fill="#b5482b" />
          <path d="M-46 -32 L-36 -52 L-5 -62 L26 -52 L36 -32 Z" fill={SLATE} />
          <rect x={-17} y={-26} width={24} height={26} fill={WALL} />
          <path d="M-17 -26 L7 0 M7 -26 L-17 0" stroke="#b5482b" strokeWidth={2} />
          <Window x={-34} y={-24} />
          <Window x={16} y={-24} />
        </g>
      );
    case "guesthouse":
      return (
        <g>
          <rect x={16} y={-74} width={8} height={16} fill={WALL} />
          <rect x={-36} y={-56} width={72} height={56} fill={WALL} />
          <path d="M-42 -54 L0 -80 L42 -54 Z" fill={ROOF} />
          <Window x={-26} y={-46} />
          <Window x={-4} y={-46} />
          <Window x={18} y={-46} />
          <Window x={-26} y={-24} />
          <Window x={18} y={-24} />
          <rect x={-5} y={-20} width={10} height={20} fill={DARK_WOOD} />
        </g>
      );
    case "yurt":
      return (
        <g>
          <path d="M-36 0 L-36 -18 Q0 -54 36 -18 L36 0 Z" fill="#efe4cf" />
          <path d="M-36 -18 Q0 -54 36 -18 L36 -12 Q0 -46 -36 -12 Z" fill="#c9b694" />
          <rect x={-36} y={-10} width={72} height={3} fill={palette.accent === "#ffffff" ? ROOF : "#b5482b"} />
          <rect x={-7} y={-18} width={14} height={18} fill="#2f7a8c" />
          <path d="M0 -44 L0 -58 L10 -54 L0 -50" fill={ROOF} stroke={DARK_WOOD} strokeWidth={1} />
        </g>
      );
    case "houseboat":
      return (
        <g>
          <path d="M-64 -8 L64 -8 L54 6 L-54 6 Z" fill="#2f4d5c" />
          <rect x={-64} y={-12} width={128} height={5} fill="#b5482b" />
          <rect x={-44} y={-32} width={64} height={20} fill={WALL} />
          <rect x={22} y={-42} width={22} height={30} fill={WOOD} />
          <rect x={25} y={-38} width={16} height={9} fill={LIGHT} />
          <circle cx={-32} cy={-22} r={4} fill={LIGHT} />
          <circle cx={-16} cy={-22} r={4} fill={LIGHT} />
          <circle cx={0} cy={-22} r={4} fill={LIGHT} />
          <circle cx={-52} cy={-20} r={6} fill="#4f8a68" />
          <circle cx={-56} cy={-24} r={5} fill="#5d9a73" />
        </g>
      );
    case "chalet":
      return (
        <g>
          <rect x={-34} y={-38} width={68} height={38} fill={WOOD} />
          <path d="M-48 -34 L0 -70 L48 -34 L40 -30 L0 -60 L-40 -30 Z" fill={SLATE} />
          <path d="M-40 -30 L0 -60 L40 -30 Z" fill={DARK_WOOD} />
          <rect x={-34} y={-22} width={68} height={3} fill={DARK_WOOD} />
          <Window x={-24} y={-34} w={10} h={10} />
          <Window x={14} y={-34} w={10} h={10} />
          <Window x={-5} y={-46} w={10} h={10} />
          <rect x={-6} y={-16} width={12} height={16} fill={DARK_WOOD} />
        </g>
      );
    case "caravan":
      return (
        <g>
          <path d="M-32 -10 L-32 -34 Q0 -56 32 -34 L32 -10 Z" fill="#2f7a6a" />
          <path d="M-32 -34 Q0 -56 32 -34 L32 -30 Q0 -50 -32 -30 Z" fill="#b5482b" />
          <Window x={-22} y={-30} w={10} h={10} />
          <Window x={12} y={-30} w={10} h={10} />
          <rect x={-5} y={-28} width={10} height={18} fill={WOOD} />
          <circle cx={-20} cy={-6} r={7} fill="none" stroke={DARK_WOOD} strokeWidth={3} />
          <circle cx={20} cy={-6} r={7} fill="none" stroke={DARK_WOOD} strokeWidth={3} />
          <path d="M32 -14 L54 -6" stroke={DARK_WOOD} strokeWidth={2.5} />
        </g>
      );
    case "cottage":
      return (
        <g>
          <path d="M14 -60 q6 -8 0 -16 q-6 -8 2 -16" stroke="#d8d0c2" strokeWidth={3} fill="none" opacity={0.8} />
          <rect x={10} y={-56} width={8} height={14} fill="#a59a88" />
          <rect x={-30} y={-30} width={60} height={30} fill="#d9cdb4" />
          <path d="M-36 -28 L0 -56 L36 -28 Z" fill={SLATE} />
          <Window x={-22} y={-22} />
          <Window x={14} y={-22} />
          <rect x={-5} y={-18} width={10} height={18} fill="#3c6a8a" />
        </g>
      );
    case "mill":
      return (
        <g>
          <rect x={-34} y={-48} width={52} height={48} fill={WALL} />
          <path d="M-40 -46 L-8 -70 L24 -46 Z" fill={ROOF} />
          <Window x={-26} y={-38} />
          <Window x={-4} y={-38} />
          <rect x={-18} y={-18} width={10} height={18} fill={DARK_WOOD} />
          <circle cx={30} cy={-16} r={18} fill="none" stroke={DARK_WOOD} strokeWidth={4} />
          <path d="M12 -16 L48 -16 M30 -34 L30 2 M17 -29 L43 -3 M17 -3 L43 -29" stroke={DARK_WOOD} strokeWidth={2} />
        </g>
      );
  }
}

function Scenery({ landscape, palette, rand }: { landscape: Landscape; palette: Palette; rand: Rand }) {
  const layers: ReactNode[] = [];
  if (landscape === "mountains") {
    const far = peaks(rand, 150, 95, 4);
    const mid = peaks(rand, 175, 70, 5);
    layers.push(
      <path key="far" d={far.body} fill={palette.far} />,
      ...far.caps.map((cap, i) => <path key={`cap${i}`} d={cap} fill={palette.accent} opacity={0.9} />),
      <path key="mid" d={mid.body} fill={palette.mid} />,
      <path key="near" d={hills(rand, 205, 22, 3)} fill={palette.near} />,
    );
  } else {
    layers.push(
      <path key="far" d={hills(rand, 150, 40, 3)} fill={palette.far} />,
      <path key="mid" d={hills(rand, 180, 30, 4)} fill={palette.mid} />,
    );
    if (landscape === "coast") {
      layers.push(
        <rect key="sea" x={0} y={188} width={W} height={H - 188} fill={palette.accent} />,
        <path key="waves" d="M20 205 q10 -4 20 0 M120 220 q10 -4 20 0 M260 210 q10 -4 20 0 M330 232 q10 -4 20 0" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={2} fill="none" />,
        <path key="dune" d={`M0 ${H} L0 214 Q120 196 220 206 T${W} 200 L${W} ${H} Z`} fill={palette.near} />,
      );
    } else if (landscape === "river") {
      layers.push(
        <path key="near" d={hills(rand, 210, 18, 3)} fill={palette.near} />,
        <path key="river" d={`M0 236 C90 214 170 238 250 222 S360 210 ${W} 216 L${W} ${H} L0 ${H} Z`} fill={palette.accent} />,
        <path key="glint" d="M60 238 q12 -3 24 0 M200 236 q12 -3 24 0 M320 226 q12 -3 24 0" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2} fill="none" />,
      );
    } else if (landscape === "countryside") {
      layers.push(
        <path key="near" d={hills(rand, 206, 18, 2)} fill={palette.near} />,
        ...[0, 1, 2, 3, 4].map((i) => (
          <path key={`row${i}`} d={`M${-20 + i * 30} ${H} Q${120 + i * 40} ${214 - i * 2} ${W} ${198 + i * 9}`} stroke={i % 2 ? palette.accent : palette.mid} strokeWidth={5} strokeOpacity={0.55} fill="none" />
        )),
      );
    } else {
      layers.push(<path key="near" d={hills(rand, 206, 16, 3)} fill={palette.near} />);
    }
  }
  return <>{layers}</>;
}

export function StayArt({
  slug,
  stayType,
  landscape,
  label,
  className,
}: {
  slug: string;
  stayType: StayType;
  landscape: Landscape;
  label: string;
  className?: string;
}) {
  const rand = seeded(slug);
  const variants = PALETTES[landscape];
  const palette = variants[Math.floor(rand() * variants.length)];
  const sunX = r(60 + rand() * 280);
  const sunY = r(48 + rand() * 40);
  const buildingX = r(150 + rand() * 120);
  const groundY = landscape === "coast" ? 204 : landscape === "river" ? 216 : 208;
  const isWater = stayType === "houseboat";
  const buildingY = isWater ? (landscape === "coast" ? 214 : 230) : groundY;
  const treeFill = landscape === "forest" ? palette.accent : palette.near;
  const gradientId = `sky-${slug}`;

  const trees = Array.from({ length: landscape === "forest" ? 9 : 4 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const x = buildingX + side * (60 + rand() * 140);
    const h = 26 + rand() * 30;
    return { x, h, key: i };
  }).filter((t) => t.x > -10 && t.x < W + 10);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      className={className}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.skyTop} />
          <stop offset="1" stopColor={palette.skyBottom} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${gradientId})`} />
      <circle cx={sunX} cy={sunY} r={34} fill={palette.sun} opacity={0.25} />
      <circle cx={sunX} cy={sunY} r={20} fill={palette.sun} />
      <Scenery landscape={landscape} palette={palette} rand={rand} />
      {trees.map((t) =>
        landscape === "countryside" || landscape === "river" ? (
          <RoundTree key={t.key} x={t.x} y={groundY + 6} h={t.h} fill={treeFill} />
        ) : (
          <Pine key={t.key} x={t.x} y={groundY + 6} h={t.h} fill={treeFill} />
        ),
      )}
      <g transform={`translate(${buildingX} ${buildingY})`}>
        <Building type={stayType} palette={palette} />
      </g>
    </svg>
  );
}
