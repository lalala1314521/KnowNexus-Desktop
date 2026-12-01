import type { CSSProperties } from "react";

export type OrbitCardItem = {
  id: string;
  kind: "source" | "note";
  title: string;
  excerpt: string;
  accent: string;
  badge: string;
  onClick: () => void;
};

type BookTone = { bg: string; fg: string; muted: string };

const EDITORIAL_COVERS: readonly BookTone[] = [
  { bg: "#14243e", fg: "#f8fafc", muted: "rgba(248, 250, 252, 0.65)" },
  { bg: "#f5f0e1", fg: "#1c1917", muted: "rgba(28, 25, 23, 0.58)" },
  { bg: "#c25934", fg: "#ffffff", muted: "rgba(255, 255, 255, 0.76)" },
  { bg: "#1e463a", fg: "#f0fdf4", muted: "rgba(240, 253, 244, 0.7)" },
  { bg: "#8fa28d", fg: "#142217", muted: "rgba(20, 34, 23, 0.65)" },
  { bg: "#3a2d4c", fg: "#f5f3ff", muted: "rgba(245, 243, 255, 0.68)" },
];

type OrbitSlot = {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  rot: string;
  dur: string;
  delay: string;
  alt?: boolean;
};

const ORBIT_SLOTS: readonly OrbitSlot[] = [
  { top: "7%", left: "4%", rot: "-5deg", dur: "10s", delay: "0s" },
  { top: "12%", right: "5%", rot: "5deg", dur: "11s", delay: "-2.4s", alt: true },
  { top: "42%", left: "2.5%", rot: "-2.5deg", dur: "11.5s", delay: "-4.1s", alt: true },
  { top: "40%", right: "2.5%", rot: "3deg", dur: "10.4s", delay: "-1.8s" },
  { bottom: "6%", left: "7%", rot: "-4deg", dur: "10.8s", delay: "-3.6s" },
  { bottom: "5%", right: "7%", rot: "6deg", dur: "9.8s", delay: "-5.2s", alt: true },
  { top: "8%", left: "22%", rot: "3deg", dur: "12s", delay: "-6.4s", alt: true },
  { bottom: "6%", right: "24%", rot: "-2.5deg", dur: "10.6s", delay: "-2.9s" },
];

function coverForSeed(seed: string): BookTone {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return EDITORIAL_COVERS[(h >>> 0) % EDITORIAL_COVERS.length];
}

/**
 * Cosmos x Literal peripheral drifting memory ring populated exclusively with authentic
 * user books/sources and quote/note snippets.
 */
export function OrbitCardsRing({ items }: { items: OrbitCardItem[] }) {
  if (items.length === 0) {
    return (
      <div aria-hidden="true" className="v2-orbit-layer hidden lg:block">
        <svg
          viewBox="0 0 1200 480"
          fill="none"
          className="w-full h-full opacity-35 text-[var(--border-strong)]"
        >
          <ellipse cx="600" cy="240" rx="460" ry="180" stroke="currentColor" strokeDasharray="4 10" />
          <ellipse cx="600" cy="240" rx="330" ry="130" stroke="currentColor" strokeDasharray="3 10" opacity="0.6" />
        </svg>
      </div>
    );
  }

  return (
    <div aria-label="探索星环卡片" className="v2-orbit-layer hidden xl:block">
      {items.slice(0, ORBIT_SLOTS.length).map((item, idx) => {
        const slot = ORBIT_SLOTS[idx];
        const baseStyle: CSSProperties = {
          top: slot.top,
          bottom: slot.bottom,
          left: slot.left,
          right: slot.right,
          ["--rot" as string]: slot.rot,
          ["--dur" as string]: slot.dur,
          ["--delay" as string]: slot.delay,
        };

        if (item.kind === "source") {
          const cover = coverForSeed(item.id);
          return (
            <button
              key={item.id}
              type="button"
              style={{ ...baseStyle, backgroundColor: cover.bg, color: cover.fg }}
              data-alt={slot.alt ? "true" : "false"}
              onClick={item.onClick}
              className="v2-orbit-book"
            >
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: cover.muted }}
              >
                {item.badge}
              </span>
              <span className="text-sm font-bold leading-snug line-clamp-4">{item.title}</span>
              <span className="text-[10px] truncate" style={{ color: cover.muted }}>
                {item.excerpt || "点击展开研读"}
              </span>
            </button>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            style={baseStyle}
            data-alt={slot.alt ? "true" : "false"}
            onClick={item.onClick}
            className="v2-orbit-note"
          >
            <p className="reader-serif text-xs leading-relaxed line-clamp-4">
              “{item.title}”
            </p>
            <div className="mt-2.5 flex items-center gap-1.5 text-[10px] opacity-60 truncate">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: item.accent }}
              />
              <span className="truncate">{item.excerpt || item.badge}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
