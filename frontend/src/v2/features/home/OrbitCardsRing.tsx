import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { useUiStore } from "../../stores/uiStore";
import { getBookCoverStyle } from "../library/BookCoverCard";
import { layoutOrbit, ORBIT_SIZE, orbitTilt } from "./orbitLayout";

export type OrbitCardItem = {
  id: string;
  kind: "source" | "note";
  title: string;
  accent: string;
  badge: string;
  sourceId?: string;
  sourceType?: string;
  readPct?: number;
  onClick: () => void;
};

export const ORBIT_SLOT_COUNT = 8;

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

/** Page through distinct items, using either collection to fill remaining slots. */
export function selectOrbitBatch<T>(
  sourceItems: readonly T[],
  noteItems: readonly T[],
  batchIndex = 0,
  maxSlots = ORBIT_SLOT_COUNT,
): T[] {
  if (maxSlots <= 0) return [];
  const total = sourceItems.length + noteItems.length;
  if (total === 0) return [];

  const preferredNotes = noteItems.length === 0 ? 0 : Math.min(noteItems.length, 3, maxSlots);
  const sourceQuota = Math.min(sourceItems.length, maxSlots - preferredNotes);
  const noteQuota = Math.min(noteItems.length, maxSlots - sourceQuota);

  const pickedSources = takeRotatedSlice(sourceItems, batchIndex * Math.max(sourceQuota, 1), sourceQuota);
  const pickedNotes = takeRotatedSlice(noteItems, batchIndex * Math.max(noteQuota, 1), noteQuota);

  const out: T[] = [];
  const maxLen = Math.max(pickedSources.length, pickedNotes.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < pickedSources.length) out.push(pickedSources[i]);
    if (i < pickedNotes.length) out.push(pickedNotes[i]);
  }
  return out.slice(0, maxSlots);
}
function CoverArt({ variant }: { variant: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 80" preserveAspectRatio="none" width="100%" height="100%">
      {variant === 0 ? (
        <>
          <circle cx="70" cy="25" r="11" fill="#fff4cf" />
          <path d="M0 52 23 35 31 40 49 19 68 38 77 32 100 57V80H0Z" fill="var(--tint)" opacity=".6" />
          <path d="M0 46 21 35 56 59 79 47 100 60V80H0Z" fill="var(--ground)" opacity=".7" />
          <path d="M0 62Q28 53 53 66T100 51V80H0Z" fill="var(--ground)" />
        </>
      ) : variant === 1 ? (
        <g transform="rotate(-28 52 40)">
          <circle cx="52" cy="40" r="24" fill="var(--ground)" />
          <path d="M52 16A24 24 0 0 1 76 40Q62 57 28 40A24 24 0 0 1 52 16" fill="var(--tint)" />
          <ellipse cx="52" cy="40" rx="48" ry="9" stroke="#fff4cf" strokeWidth="1.6" fill="none" />
          <circle cx="91" cy="25" r="4" fill="#fff4cf" />
        </g>
      ) : variant === 2 ? (
        <>
          <path d="M0 80V38A44 44 0 0 1 88 38V80Z" fill="var(--tint)" opacity=".7" />
          <path d="M18 80V44A28 28 0 0 1 74 44V80Z" fill="var(--paper)" />
          <path d="M32 80V46A20 20 0 0 1 72 46V80Z" fill="var(--ground)" />
          <path d="M100 24 46 80H100Z" fill="var(--tint)" />
          <circle cx="70" cy="30" r="9" fill="#fff4cf" />
        </>
      ) : (
        <>
          <circle cx="59" cy="33" r="20" fill="#fff4cf" />
          <path d="M0 36H100V80H0Z" fill="var(--tint)" opacity=".7" />
          <path d="M0 44Q32 77 70 53L100 33V80H0Z" fill="var(--ground)" opacity=".85" />
          <path d="M0 62Q28 53 53 66T100 51M0 66Q28 57 53 70T100 55M45 40H74M48 44H69M53 48H64" stroke="var(--paper)" fill="none" />
        </>
      )}
    </svg>
  );
}

export function OrbitCardsRing({
  items,
  batchKey = 0,
  onCapacityChange,
}: {
  items: OrbitCardItem[];
  batchKey?: number;
  onCapacityChange: (count: number) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const covers = useUiStore((s) => s.sourceCoversById);
  const [cards, setCards] = useState<ReturnType<typeof layoutOrbit>>([]);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    const safe = layer?.parentElement?.querySelector<HTMLElement>("[data-orbit-safe-zone]");
    if (!layer || !safe) return;
    const measure = () => {
      const rect = layer.getBoundingClientRect();
      const center = safe.getBoundingClientRect();
      const next = layoutOrbit({
        width: rect.width,
        height: rect.height,
        safeLeft: center.left - rect.left,
        safeRight: center.right - rect.left,
        safeTop: center.top - rect.top,
        safeBottom: center.bottom - rect.top,
      });
      setCards(next);
      onCapacityChange(next.length);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(layer);
    observer.observe(safe);
    return () => observer.disconnect();
  }, [onCapacityChange]);

  return (
    <div
      ref={layerRef}
      role="group"
      aria-label="书桌环绕资料与随记"
      aria-hidden={cards.length === 0}
      className="v2-orbit-layer"
    >
      {items.slice(0, cards.length).map((item, index) => {
        const { x, y, depth, dx, dy } = cards[index];
        const rotation = orbitTilt(item.id);
        const { width, height } = ORBIT_SIZE[item.kind];
        const override = item.sourceId ? covers[item.sourceId] : undefined;
        const cover = item.sourceId ? getBookCoverStyle(item.sourceId, item.sourceType, override) : null;
        const book = item.kind === "source";
        const progress = Math.max(0, Math.min(100, item.readPct ?? 0));
        const hint = book ? (progress ? `已读 ${Math.round(progress)}%` : "打开资料") : item.badge;
        const style = {
          left: x,
          top: y,
          width,
          height,
          "--tilt": `${rotation}deg`,
          "--scale": (0.62 + 0.37 * depth).toFixed(3),
          "--opacity": (0.14 + 0.78 * Math.pow(depth, 0.85)).toFixed(3),
          "--blur": `${(1.8 * (1 - depth) ** 2).toFixed(2)}px`,
          "--caption-o": depth > 0.48 ? Math.min(0.92, (depth - 0.42) * 1.55).toFixed(2) : "0",
          "--parallax": `${2 + 6 * depth}px`,
          "--drift-x": `${dx}px`,
          "--drift-y": `${dy}px`,
          "--phase": `${-index * 2.7}s`,
          "--tint": cover?.palette.motif ?? item.accent,
          "--paper": cover?.watercolor.b,
          "--ground": cover?.watercolor.ink,
          "--sky": cover?.watercolor.a,
        } as CSSProperties;
        return (
          <div key={`${batchKey}:${item.id}`} className="v2-orbit-anchor" style={style}>
            <SimpleTooltip label={`${item.title} · ${hint}`} side={dy < 0 ? "bottom" : "top"}>
              <button
                type="button"
                className={book ? "v2-orbit-book" : "v2-orbit-note"}
                onClick={item.onClick}
                aria-label={`${item.title} · ${hint}`}
              >
                {book ? (
                  <>
                    <span
                      className="v2-orbit-wash"
                      style={override?.customImage ? cover?.coverStyle : override?.customBg ? { background: override.customBg } : undefined}
                    >
                      {!override?.customBg && !override?.customImage && <CoverArt variant={cover?.motifIndex ?? 0} />}
                    </span>
                    <span className="v2-orbit-caption">
                      <span className="v2-orbit-title">{item.title}</span>
                    </span>
                  </>
                ) : (
                  <span className="v2-orbit-title reader-serif">“{item.title}”</span>
                )}
              </button>
            </SimpleTooltip>
          </div>
        );
      })}
    </div>
  );
}
