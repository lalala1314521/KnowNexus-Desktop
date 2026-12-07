import type { CSSProperties } from "react";
import {
  pickWatercolorPalette,
  WatercolorWashStrip,
} from "../../components/ui/WatercolorArt";

export type OrbitCardItem = {
  id: string;
  kind: "source" | "note";
  title: string;
  excerpt: string;
  accent: string;
  badge: string;
  fileName?: string;
  onClick: () => void;
};

type OrbitStyle = CSSProperties & {
  "--rot": string;
  "--dur": string;
  "--delay": string;
  "--depth": string;
  "--enter-delay": string;
};

type OrbitSlot = {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  rot: string;
  dur: string;
  delay: string;
  depth: string;
  alt?: boolean;
};

export const ORBIT_SLOT_COUNT = 8;

const ORBIT_SLOTS: readonly OrbitSlot[] = [
  { top: "6%", left: "2.5%", rot: "-3.5deg", dur: "11s", delay: "0s", depth: "14px" },
  { top: "8%", right: "2.5%", rot: "3.5deg", dur: "12s", delay: "-2.4s", depth: "14px", alt: true },
  { bottom: "6%", left: "3%", rot: "2.2deg", dur: "12.5s", delay: "-4.1s", depth: "11px", alt: true },
  { bottom: "5%", right: "3%", rot: "-2.8deg", dur: "11.4s", delay: "-1.8s", depth: "11px" },
  { top: "11%", left: "14%", rot: "2deg", dur: "13s", delay: "-6.4s", depth: "20px", alt: true },
  { top: "10%", right: "14%", rot: "-2.2deg", dur: "11.6s", delay: "-2.9s", depth: "20px" },
  { bottom: "7%", left: "15.5%", rot: "-3deg", dur: "11.8s", delay: "-3.6s", depth: "17px" },
  { bottom: "7%", right: "15.5%", rot: "3deg", dur: "10.8s", delay: "-5.2s", depth: "17px", alt: true },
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

/**
 * Peripheral drifting memory ring populated exclusively with authentic
 * user documents and notes styled as airy Craft watercolor stationery cards,
 * with smooth GPU mouse-parallax depth and staggered batch transitions.
 */
export function OrbitCardsRing({
  items,
  batchKey = 0,
}: {
  items: OrbitCardItem[];
  batchKey?: number;
}) {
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
          "--depth": slot.depth,
          "--enter-delay": `${idx * 38}ms`,
        };

        if (item.kind === "source") {
          const watercolor = pickWatercolorPalette(item.id);
          return (
            <div
              key={`${batchKey}:${item.id}`}
              style={baseStyle}
              className="v2-orbit-anchor"
            >
              <button
                type="button"
                data-alt={slot.alt ? "true" : "false"}
                onClick={item.onClick}
                className="v2-orbit-book group"
              >
                <div className="relative h-12 w-full shrink-0 overflow-hidden bg-[var(--bg-subtle)]">
                  <WatercolorWashStrip
                    palette={watercolor}
                    variant={idx % 4}
                    className="v2-wc-strip"
                  />
                  <span className="v2-orbit-pill absolute left-2.5 top-2 inline-flex items-center gap-1 h-4 px-1.5 rounded-full text-[11px] font-semibold tracking-wider uppercase v2-backdrop-blur">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accent }}
                    />
                    {item.badge}
                  </span>
                </div>
                <div className="flex-1 min-h-0 px-3 py-2.5 flex flex-col justify-between bg-[var(--bg-surface)]">
                  <span className="text-xs font-semibold leading-snug text-[var(--ink-primary)] line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
                    {item.title}
                  </span>
                  <span className="v2-orbit-meta text-[var(--ink-muted)] line-clamp-2">
                    {item.excerpt || item.fileName || "点击展开研读"}
                  </span>
                </div>
              </button>
            </div>
          );
        }

        return (
          <div
            key={`${batchKey}:${item.id}`}
            style={baseStyle}
            className="v2-orbit-anchor"
          >
            <button
              type="button"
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
          </div>
        );
      })}
    </div>
  );
}
