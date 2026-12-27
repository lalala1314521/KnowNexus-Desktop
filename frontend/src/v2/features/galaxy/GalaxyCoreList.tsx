import { useId, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "../../lib/cn";

export interface GalaxyCoreItem {
  id: string;
  label: string;
  communityLabel: string;
  color: string;
  neighbors: number;
  mentions: number;
}

export interface GalaxyCoreListProps {
  items: readonly GalaxyCoreItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const DEFAULT_VISIBLE_COUNT = 4;
const MAX_VISIBLE_COUNT = 24;

export function GalaxyCoreList({
  items,
  selectedId,
  onSelect,
}: GalaxyCoreListProps) {
  const [expanded, setExpanded] = useState(false);
  const headingId = useId();
  const listId = useId();

  if (items.length === 0) {
    return null;
  }

  const cappedItems = items.slice(0, MAX_VISIBLE_COUNT);
  const canExpand = cappedItems.length > DEFAULT_VISIBLE_COUNT;
  const isExpanded = expanded && canExpand;
  const visibleItems = isExpanded
    ? cappedItems
    : cappedItems.slice(0, DEFAULT_VISIBLE_COUNT);

  return (
    <section
      aria-labelledby={headingId}
      className="w-full max-w-[288px] pt-2.5 border-t border-[var(--border-default)] space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p id={headingId} className="text-xs font-medium text-[var(--ink-muted)]">
          核心概念
        </p>
        <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
          {canExpand && !isExpanded
            ? `${visibleItems.length}/${cappedItems.length}`
            : `${cappedItems.length} 项`}
        </span>
      </div>

      <ul
        id={listId}
        aria-labelledby={headingId}
        className={cn(
          "space-y-0.5",
          isExpanded && "max-h-60 overflow-y-auto pr-0.5",
        )}
      >
        {visibleItems.map((item) => {
          const selected = selectedId === item.id;
          const communityLabel = item.communityLabel.trim();
          const ariaLabel = communityLabel
            ? `${item.label}，星域 ${communityLabel}，邻居 ${item.neighbors}，提及 ${item.mentions}`
            : `${item.label}，邻居 ${item.neighbors}，提及 ${item.mentions}`;

          return (
            <li key={item.id}>
              <button
                type="button"
                aria-label={ariaLabel}
                aria-pressed={selected}
                data-selected={selected ? "true" : "false"}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "w-full min-w-0 rounded-lg px-1.5 py-1 text-left transition-colors",
                  selected
                    ? "bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: item.color,
                      boxShadow: selected
                        ? "0 0 0 2px var(--accent-soft), 0 0 0 3px var(--accent)"
                        : undefined,
                    }}
                  />
                  <span
                    title={item.label}
                    className={cn(
                      "min-w-0 flex-1 truncate text-xs leading-snug",
                      selected
                        ? "font-medium text-[var(--accent)]"
                        : "text-[var(--ink-primary)]",
                    )}
                  >
                    {item.label}
                  </span>
                </div>

                <div className="mt-0.5 pl-4 flex items-center justify-between gap-2 text-[11px] leading-tight">
                  <span
                    title={communityLabel || undefined}
                    className={cn(
                      "min-w-0 truncate",
                      selected
                        ? "text-[var(--ink-secondary)]"
                        : "text-[var(--ink-muted)]",
                    )}
                  >
                    {communityLabel}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 tabular-nums",
                      selected
                        ? "text-[var(--ink-secondary)]"
                        : "text-[var(--ink-muted)]",
                    )}
                  >
                    邻居 {item.neighbors} · 提及 {item.mentions}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {canExpand ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={listId}
          onClick={() => setExpanded((prev) => !prev)}
          className="w-full flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>收起核心概念</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>展开更多（共 {cappedItems.length} 项）</span>
            </>
          )}
        </button>
      ) : null}
    </section>
  );
}
