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

export const ORBIT_SLOT_COUNT = 8;

const ORBIT_SLOTS: readonly OrbitSlot[] = [
  { top: "6%", left: "2.5%", rot: "-4deg", dur: "11s", delay: "0s" },
  { top: "8%", right: "2.5%", rot: "4deg", dur: "12s", delay: "-2.4s", alt: true },
  { bottom: "6%", left: "3%", rot: "2.5deg", dur: "12.5s", delay: "-4.1s", alt: true },
  { bottom: "5%", right: "3%", rot: "-3deg", dur: "11.4s", delay: "-1.8s" },
  { top: "12%", left: "14%", rot: "2.5deg", dur: "13s", delay: "-6.4s", alt: true },
  { top: "11%", right: "14%", rot: "-2.5deg", dur: "11.6s", delay: "-2.9s" },
  { bottom: "7%", left: "15.5%", rot: "-3.5deg", dur: "11.8s", delay: "-3.6s" },
  { bottom: "7%", right: "15.5%", rot: "3.5deg", dur: "10.8s", delay: "-5.2s", alt: true },
];

function takeRotatedSlice<T>(items: readonly T[], start: number, count: number): T[] {
  if (items.length === 0 || count <= 0) return [];
  const limit = Math.min(count, items.length);
  const offset = ((start % items.length) + items.length) % items.length;
  const out: T[] = [];
  for (let i = 0; i < limit; i += 1) {
    out.push(items[(offset + i) % items.length]);
  }
  return out;
}

/**
 * Dynamically fill all available Orbit slots (up to `maxSlots`, default 8) from sources and notes.
 * When one bucket is empty (e.g. 50+ imported sources and 0 notes), the other bucket fills all 8 slots.
 * Supports paging via `batchIndex` so users can cycle through large libraries.
 */
export function selectOrbitBatch<T>(
  sourceItems: readonly T[],
  noteItems: readonly T[],
  batchIndex = 0,
  maxSlots = ORBIT_SLOT_COUNT,
): T[] {
  if (maxSlots <= 0) return [];
  const total = sourceItems.length + noteItems.length;
  if (total === 0) return [];

  const preferredNotes = noteItems.length === 0 ? 0 : Math.min(noteItems.length, 3);
  const sourceQuota = Math.min(sourceItems.length, maxSlots - preferredNotes);
  const noteQuota = Math.min(noteItems.length, maxSlots - sourceQuota);

  const pickedSources = takeRotatedSlice(sourceItems, batchIndex * Math.max(sourceQuota, 1), sourceQuota);
  const pickedNotes = takeRotatedSlice(noteItems, batchIndex * Math.max(noteQuota, 1), noteQuota);

  // Interleave sources and notes so left/right flanks remain visually balanced
  const out: T[] = [];
  const maxLen = Math.max(pickedSources.length, pickedNotes.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < pickedSources.length) out.push(pickedSources[i]);
    if (i < pickedNotes.length) out.push(pickedNotes[i]);
  }
  return out.slice(0, maxSlots);
}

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
