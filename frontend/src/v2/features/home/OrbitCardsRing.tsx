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

type OrbitStyle = CSSProperties & {
  "--rot": string;
  "--dur": string;
  "--delay": string;
};

const EDITORIAL_COVERS: readonly BookTone[] = [
  { bg: "#1b283c", fg: "#f3f5f8", muted: "rgba(243, 245, 248, 0.64)" },
  { bg: "#f2efe8", fg: "#1f2023", muted: "rgba(31, 32, 35, 0.58)" },
  { bg: "#263631", fg: "#eef3f0", muted: "rgba(238, 243, 240, 0.64)" },
  { bg: "#e6e9ee", fg: "#1d232c", muted: "rgba(29, 35, 44, 0.58)" },
  { bg: "#dfe5df", fg: "#1c2620", muted: "rgba(28, 38, 32, 0.58)" },
  { bg: "#26282e", fg: "#f0efe9", muted: "rgba(240, 239, 233, 0.62)" },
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
  { top: "7%", left: "4%", rot: "-4deg", dur: "11s", delay: "0s" },
  { top: "12%", right: "5%", rot: "4deg", dur: "12s", delay: "-2.4s", alt: true },
  { top: "42%", left: "2.5%", rot: "-2deg", dur: "12.5s", delay: "-4.1s", alt: true },
  { top: "40%", right: "2.5%", rot: "2.5deg", dur: "11.4s", delay: "-1.8s" },
  { bottom: "6%", left: "7%", rot: "-3.5deg", dur: "11.8s", delay: "-3.6s" },
  { bottom: "5%", right: "7%", rot: "4.5deg", dur: "10.8s", delay: "-5.2s", alt: true },
  { top: "8%", left: "22%", rot: "2.5deg", dur: "13s", delay: "-6.4s", alt: true },
  { bottom: "6%", right: "24%", rot: "-2deg", dur: "11.6s", delay: "-2.9s" },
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
 * Peripheral drifting memory ring populated exclusively with authentic
 * user books/sources and quote/note snippets in restrained editorial tones.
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
        const baseStyle: OrbitStyle = {
          top: slot.top,
          bottom: slot.bottom,
          left: slot.left,
          right: slot.right,
          "--rot": slot.rot,
          "--dur": slot.dur,
          "--delay": slot.delay,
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
              <span className="v2-orbit-kicker" style={{ color: cover.muted }}>
                {item.badge}
              </span>
              <span className="text-sm font-semibold leading-snug line-clamp-4">{item.title}</span>
              <span className="v2-orbit-meta truncate" style={{ color: cover.muted }}>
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
            <div className="v2-orbit-meta mt-2.5 flex items-center gap-1.5 text-[var(--ink-muted)] truncate">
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
