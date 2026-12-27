import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { useUiStore } from "../../stores/uiStore";
import { getBookCoverStyle } from "../library/BookCoverCard";
import { layoutOrbit, ORBIT_SIZE, radialOrbitBank, radialOrbitTilt } from "./orbitLayout";

export type OrbitCardItem = {
  id: string;
  kind: "source" | "note";
  title: string;
  excerpt?: string;
  metaLabel?: string;
  accent: string;
  badge: string;
  sourceId?: string;
  sourceType?: string;
  readPct?: number;
  stamped?: boolean;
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

export function OrbitCardsRing({
  items,
  batchKey = 0,
  dimmed = false,
  onCapacityChange,
}: {
  items: OrbitCardItem[];
  batchKey?: number;
  dimmed?: boolean;
  onCapacityChange: (count: number) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const covers = useUiStore((s) => s.sourceCoversById);
  const [cards, setCards] = useState<ReturnType<typeof layoutOrbit>>([]);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    // Measure ONLY on stage/viewport resize using a stable reserved central sanctuary
    // so focusing search, expanding scope pills, or opening quick-note NEVER causes cards to jump.
    const measure = () => {
      const rect = layer.getBoundingClientRect();
      const safeW = Math.min(580, rect.width * 0.56);
      const safeH = Math.min(350, Math.max(250, rect.height * 0.44));
      const next = layoutOrbit({
        width: rect.width,
        height: rect.height,
        safeLeft: (rect.width - safeW) / 2,
        safeRight: (rect.width + safeW) / 2,
        safeTop: (rect.height - safeH) / 2,
        safeBottom: (rect.height + safeH) / 2,
      });
      setCards(next);
      onCapacityChange(next.length);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(layer);
    return () => observer.disconnect();
  }, [onCapacityChange]);

  return (
    <div
      ref={layerRef}
      role="group"
      aria-label="书桌环绕资料与随记"
      aria-hidden={cards.length === 0}
      data-dimmed={dimmed ? "true" : undefined}
      className="v2-orbit-layer"
    >
      {items.slice(0, cards.length).map((item, index) => {
        const { x, y, depth, dx, dy } = cards[index];
        const rotation = radialOrbitTilt(dx, dy);
        const { rx, ry } = radialOrbitBank(dx, dy, depth);
        const { width, height } = ORBIT_SIZE[item.kind];
        const override = item.sourceId ? covers[item.sourceId] : undefined;
        const cover = item.sourceId ? getBookCoverStyle(item.sourceId, item.sourceType, override) : null;
        const book = item.kind === "source";
        const progress = Math.max(0, Math.min(100, item.readPct ?? 0));
        const hint = book
          ? item.stamped
            ? "已落印 · 点击重温"
            : progress > 0
              ? `已读 ${Math.round(progress)}%`
              : "打开资料"
          : item.metaLabel || item.badge;
        const style = {
          left: x,
          top: y,
          width,
          height,
          "--tilt": `${rotation}deg`,
          "--bank-x": `${rx}deg`,
          "--bank-y": `${ry}deg`,
          "--scale": (0.56 + 0.48 * Math.pow(depth, 0.9)).toFixed(3),
          "--opacity": (0.14 + 0.84 * Math.pow(depth, 1.15)).toFixed(3),
          "--blur": `${(1.9 * (1 - depth) ** 2).toFixed(2)}px`,
          "--parallax": `${2 + 7 * depth}px`,
          "--drift-x": `${dx}px`,
          "--drift-y": `${dy}px`,
          "--phase": `${-index * 2.7}s`,
          "--tint": cover?.palette.motif ?? item.accent,
        } as CSSProperties;
        const hasCustomImage = Boolean(book && override?.customImage && cover?.coverStyle);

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
                  hasCustomImage ? (
                    <>
                      <span className="v2-orbit-plate-img" style={cover?.coverStyle} />
                      <span className="v2-orbit-plate-caption">
                        <span className="v2-orbit-book-title reader-serif">{item.title}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="v2-orbit-folio-head">
                        <span className="v2-orbit-folio-badge">{item.badge}</span>
                        {item.stamped ? (
                          <span className="v2-orbit-seal-dot" title="已落印" aria-hidden="true">
                            印
                          </span>
                        ) : progress > 0 ? (
                          <span className="v2-orbit-folio-pct tabular-nums">{Math.round(progress)}%</span>
                        ) : null}
                      </span>
                      <span className="v2-orbit-book-title reader-serif">{item.title}</span>
                      {item.excerpt ? (
                        <span className="v2-orbit-book-excerpt">{item.excerpt}</span>
                      ) : null}
                      <span className="v2-orbit-folio-foot" aria-hidden="true">
                        <span
                          className="v2-orbit-folio-rule"
                          style={{ width: progress > 0 ? `${Math.max(18, Math.round(progress))}%` : "28%" }}
                        />
                      </span>
                    </>
                  )
                ) : (
                  <>
                    <span className="v2-orbit-note-head">
                      <span className="v2-orbit-note-quote" aria-hidden="true">“</span>
                      <span className="v2-orbit-note-kind">{item.badge}</span>
                    </span>
                    <span className="v2-orbit-note-body reader-font-kai">{item.title}</span>
                    {item.metaLabel ? (
                      <span className="v2-orbit-note-meta">{item.metaLabel}</span>
                    ) : null}
                  </>
                )}
              </button>
            </SimpleTooltip>
          </div>
        );
      })}
    </div>
  );
}
