import { useId } from "react";
import { cn } from "../../lib/cn";

export type WatercolorPalette = {
  id: string;
  label: string;
  /** Soft translucent wash colors (light, vibrant-mid, warm-accent) */
  a: string;
  b: string;
  c: string;
  accent: string;
  ink: string;
};

/**
 * Organic translucent watercolor washes for stationery cards,
 * ambient hero headers, and playful spot art — clean on both crisp white and deep obsidian.
 */
export const WATERCOLOR_PALETTES: readonly WatercolorPalette[] = [
  {
    id: "mist-azure",
    label: "晨雾青蓝",
    a: "#93c5fd",
    b: "#a5f3fc",
    c: "#c7d2fe",
    accent: "#2563eb",
    ink: "#1e3a8a",
  },
  {
    id: "botanical-sage",
    label: "松烟竹绿",
    a: "#86efac",
    b: "#99f6e4",
    c: "#d9f99d",
    accent: "#0d9488",
    ink: "#134e4a",
  },
  {
    id: "apricot-dawn",
    label: "暖杏朝霞",
    a: "#fdba74",
    b: "#fda4af",
    c: "#fde68a",
    accent: "#d97706",
    ink: "#7c2d12",
  },
  {
    id: "lavender-cloud",
    label: "丁香暮云",
    a: "#c4b5fd",
    b: "#f5d0fe",
    c: "#bfdbfe",
    accent: "#7c3aed",
    ink: "#4c1d95",
  },
  {
    id: "coastal-indigo",
    label: "海岸靛蓝",
    a: "#818cf8",
    b: "#7dd3fc",
    c: "#a7f3d0",
    accent: "#4f46e5",
    ink: "#312e81",
  },
  {
    id: "rose-ink",
    label: "山樱淡墨",
    a: "#fda4af",
    b: "#fecdd3",
    c: "#ddd6fe",
    accent: "#e11d48",
    ink: "#881337",
  },
];

export function pickWatercolorPalette(seed: string, explicitId?: string | null): WatercolorPalette {
  if (explicitId) {
    const exact = WATERCOLOR_PALETTES.find((p) => p.id === explicitId);
    if (exact) return exact;
  }
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return WATERCOLOR_PALETTES[(h >>> 0) % WATERCOLOR_PALETTES.length];
}

/**
 * Delicate SVG watercolor wash strip used as stationery document & orbit card header art.
 */
export function WatercolorWashStrip({
  palette,
  variant = 0,
  className,
}: {
  palette: WatercolorPalette;
  variant?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const v = ((variant % 4) + 4) % 4;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 120"
      preserveAspectRatio="none"
      className={cn("w-full h-full pointer-events-none select-none", className)}
    >
      <defs>
        <radialGradient id={`${uid}-g1`} cx={v % 2 === 0 ? "18%" : "82%"} cy="22%" r="72%">
          <stop offset="0%" stopColor={palette.a} stopOpacity="0.58" />
          <stop offset="62%" stopColor={palette.a} stopOpacity="0.18" />
          <stop offset="100%" stopColor={palette.a} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-g2`} cx={v % 2 === 0 ? "78%" : "26%"} cy="78%" r="68%">
          <stop offset="0%" stopColor={palette.b} stopOpacity="0.52" />
          <stop offset="65%" stopColor={palette.b} stopOpacity="0.16" />
          <stop offset="100%" stopColor={palette.b} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-g3`} cx="52%" cy={v < 2 ? "14%" : "86%"} r="58%">
          <stop offset="0%" stopColor={palette.c} stopOpacity="0.46" />
          <stop offset="70%" stopColor={palette.c} stopOpacity="0.12" />
          <stop offset="100%" stopColor={palette.c} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="320" height="120" fill={`url(#${uid}-g1)`} />
      <rect width="320" height="120" fill={`url(#${uid}-g2)`} />
      <rect width="320" height="120" fill={`url(#${uid}-g3)`} />

      {/* Organic hand-painted ink-wash contour strokes */}
      {v === 0 ? (
        <g opacity="0.28">
          <path
            d="M-12 96 C 58 64, 124 108, 206 72 C 254 52, 294 64, 334 44 L 334 128 L -12 128 Z"
            fill={palette.a}
          />
          <path
            d="M-8 108 C 72 86, 152 114, 238 88 C 280 76, 306 84, 332 74"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>
      ) : v === 1 ? (
        <g opacity="0.26">
          <ellipse cx="252" cy="42" rx="68" ry="34" transform="rotate(-14 252 42)" fill={palette.b} />
          <ellipse cx="76" cy="88" rx="74" ry="26" transform="rotate(8 76 88)" fill={palette.c} />
          <circle cx="242" cy="34" r="14" fill="none" stroke={palette.accent} strokeWidth="1.1" opacity="0.45" />
        </g>
      ) : v === 2 ? (
        <g opacity="0.26">
          <path
            d="M-10 82 Q 80 34, 162 74 T 330 58 L 330 126 L -10 126 Z"
            fill={palette.c}
          />
          <circle cx="62" cy="36" r="24" fill={palette.a} opacity="0.5" />
          <circle cx="88" cy="44" r="9" fill={palette.b} opacity="0.55" />
        </g>
      ) : (
        <g opacity="0.26">
          <path
            d="M-6 102 C 66 78, 118 46, 198 66 C 256 80, 290 54, 332 36 L 332 126 L -6 126 Z"
            fill={palette.b}
          />
          <path
            d="M24 38 C 66 26, 112 46, 154 30"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.2"
            strokeDasharray="3 5"
            strokeLinecap="round"
            opacity="0.5"
          />
        </g>
      )}
    </svg>
  );
}

export type DaypartWatercolor = {
  id: "dawn" | "day" | "dusk" | "night";
  label: string;
  w1a: string;
  w1b: string;
  w2a: string;
  w2b: string;
  w3a: string;
};

/**
 * Resolve subtle time-of-day watercolor sky washes from local hour (0-23):
 * dawn (05-10) -> cool mist azure & sage, day (11-16) -> crisp cobalt & iris,
 * dusk (17-20) -> warm apricot & sakura, night (21-04) -> deep indigo & starlight cyan.
 */
export function resolveDaypartPalette(hour: number): DaypartWatercolor {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 11) {
    return {
      id: "dawn",
      label: "晨雾微光",
      w1a: "#93c5fd",
      w1b: "#bfdbfe",
      w2a: "#86efac",
      w2b: "#a7f3d0",
      w3a: "#a5f3fc",
    };
  }
  if (h >= 11 && h < 17) {
    return {
      id: "day",
      label: "晴空流云",
      w1a: "#93c5fd",
      w1b: "#c7d2fe",
      w2a: "#a5b4fc",
      w2b: "#bae6fd",
      w3a: "#7dd3fc",
    };
  }
  if (h >= 17 && h < 21) {
    return {
      id: "dusk",
      label: "晚霞暖杏",
      w1a: "#fdba74",
      w1b: "#fed7aa",
      w2a: "#fda4af",
      w2b: "#fecdd3",
      w3a: "#fde68a",
    };
  }
  return {
    id: "night",
    label: "星夜微光",
    w1a: "#6366f1",
    w1b: "#818cf8",
    w2a: "#38bdf8",
    w2b: "#7dd3fc",
    w3a: "#a78bfa",
  };
}

/**
 * Soft ambient watercolor sky aura for Explore Home hero & Report masthead.
 * In "explore" mode, softly shifts hues with the user's local time of day.
 */
export function WatercolorHeroWash({
  tone = "explore",
  hour,
  className,
}: {
  tone?: "explore" | "report";
  hour?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const daypart =
    tone === "explore"
      ? resolveDaypartPalette(typeof hour === "number" ? hour : new Date().getHours())
      : null;
  const w1a = daypart ? daypart.w1a : "#93c5fd";
  const w1b = daypart ? daypart.w1b : "#bfdbfe";
  const w2a = daypart ? daypart.w2a : "#99f6e4";
  const w2b = daypart ? daypart.w2b : "#a7f3d0";
  const w3a = daypart ? daypart.w3a : "#fde68a";

  return (
    <svg
      aria-hidden="true"
      data-daypart={daypart?.id ?? "report"}
      viewBox="0 0 1200 320"
      preserveAspectRatio="xMidYMid slice"
      className={cn(
        "pointer-events-none select-none w-full h-full v2-wc-hero-wash",
        className,
      )}
    >
      <defs>
        <radialGradient id={`${uid}-w1`} cx="24%" cy="32%" r="44%">
          <stop offset="0%" stopColor={w1a} stopOpacity="0.42" />
          <stop offset="60%" stopColor={w1b} stopOpacity="0.12" />
          <stop offset="100%" stopColor={w1a} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-w2`} cx="74%" cy="28%" r="42%">
          <stop offset="0%" stopColor={w2a} stopOpacity="0.34" />
          <stop offset="60%" stopColor={w2b} stopOpacity="0.11" />
          <stop offset="100%" stopColor={w2a} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-w3`} cx="52%" cy="68%" r="38%">
          <stop offset="0%" stopColor={w3a} stopOpacity="0.32" />
          <stop offset="70%" stopColor="#bae6fd" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="320" fill={`url(#${uid}-w1)`} />
      <rect width="1200" height="320" fill={`url(#${uid}-w2)`} />
      <rect width="1200" height="320" fill={`url(#${uid}-w3)`} />
    </svg>
  );
}

/**
 * Playful minimalist watercolor spot illustration for EmptyState surfaces.
 */
export function WatercolorSpotArt({
  kind = "spark",
  className,
}: {
  kind?: "spark" | "books" | "compass" | "model";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 92"
      fill="none"
      width="112"
      height="86"
      className={cn("select-none shrink-0", className)}
    >
      <defs>
        <radialGradient id={`${uid}-a`} cx="35%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-b`} cx="72%" cy="62%" r="55%">
          <stop offset="0%" stopColor="#fda4af" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#fda4af" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-c`} cx="56%" cy="28%" r="50%">
          <stop offset="0%" stopColor="#86efac" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#86efac" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Layered watercolor splashes */}
      <circle cx="44" cy="44" r="34" fill={`url(#${uid}-a)`} />
      <circle cx="76" cy="54" r="30" fill={`url(#${uid}-b)`} />
      <circle cx="66" cy="30" r="24" fill={`url(#${uid}-c)`} />

      {/* Minimal hand-drawn editorial ink glyph */}
      {kind === "model" ? (
        <g stroke="var(--ink-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <rect x="34" y="26" width="52" height="38" rx="10" fill="var(--bg-surface)" fillOpacity="0.88" />
          <path d="M51 45 L58 38 L69 49" />
          <circle cx="67" cy="39" r="3" />
          <path d="M44 72 H76" opacity="0.45" />
        </g>
      ) : kind === "books" ? (
        <g stroke="var(--ink-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <rect x="32" y="24" width="22" height="44" rx="4" fill="var(--bg-surface)" fillOpacity="0.9" />
          <rect x="56" y="19" width="24" height="49" rx="4" fill="var(--bg-surface)" fillOpacity="0.9" />
          <path d="M38 34 H48 M38 41 H46 M62 30 H74 M62 37 H72" opacity="0.55" />
        </g>
      ) : kind === "compass" ? (
        <g stroke="var(--ink-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <circle cx="60" cy="46" r="22" fill="var(--bg-surface)" fillOpacity="0.88" />
          <polygon points="60,31 66,46 60,61 54,46" fill="var(--accent)" fillOpacity="0.22" />
          <circle cx="60" cy="46" r="2.2" fill="var(--accent)" stroke="none" />
        </g>
      ) : (
        <g stroke="var(--ink-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.75">
          <path d="M60 22 L64 40 L82 44 L64 48 L60 66 L56 48 L38 44 L56 40 Z" fill="var(--bg-surface)" fillOpacity="0.9" />
          <circle cx="84" cy="28" r="2.5" fill="var(--accent)" stroke="none" opacity="0.7" />
          <circle cx="38" cy="64" r="2" fill="var(--warm)" stroke="none" opacity="0.7" />
        </g>
      )}
    </svg>
  );
}
