import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import type { SourceSummary } from "../../../types";
import { cn } from "../../lib/cn";
import { formatShortDate, sourceTypeLabel } from "../../lib/format";
import type { BackgroundTask } from "../../stores/taskStore";
import type { SourceCollection } from "../../stores/uiStore";

export type BookCoverPalette = {
  spine: string;
  bg: string;
  fg: string;
  muted: string;
  wash: string;
  motif: string;
};

/* Publishing-grade low-saturation paper-ink / linen / deep-navy / sage-grey covers */
const BOOK_COVER_PALETTES: readonly BookCoverPalette[] = [
  {
    spine: "#2b4570",
    bg: "#1b283c",
    fg: "#f3f5f8",
    muted: "rgba(243, 245, 248, 0.64)",
    wash: "rgba(43, 69, 112, 0.08)",
    motif: "#2b4570",
  },
  {
    spine: "#6b665c",
    bg: "#f2efe8",
    fg: "#1f2023",
    muted: "rgba(31, 32, 35, 0.58)",
    wash: "rgba(107, 102, 92, 0.08)",
    motif: "#6b665c",
  },
  {
    spine: "#3b594e",
    bg: "#263631",
    fg: "#eef3f0",
    muted: "rgba(238, 243, 240, 0.64)",
    wash: "rgba(59, 89, 78, 0.08)",
    motif: "#3b594e",
  },
  {
    spine: "#475569",
    bg: "#e6e9ee",
    fg: "#1d232c",
    muted: "rgba(29, 35, 44, 0.58)",
    wash: "rgba(71, 85, 105, 0.08)",
    motif: "#475569",
  },
  {
    spine: "#52695b",
    bg: "#dfe5df",
    fg: "#1c2620",
    muted: "rgba(28, 38, 32, 0.58)",
    wash: "rgba(82, 105, 91, 0.08)",
    motif: "#52695b",
  },
  {
    spine: "#525866",
    bg: "#26282e",
    fg: "#f0efe9",
    muted: "rgba(240, 239, 233, 0.62)",
    wash: "rgba(82, 88, 102, 0.08)",
    motif: "#525866",
  },
];

function fnv1aHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getBookCoverStyle(
  sourceId: string,
  sourceType?: string | null,
): { palette: BookCoverPalette; motifIndex: number } {
  const normalizedType = sourceTypeLabel(sourceType);
  const hash = fnv1aHash(`${sourceId}::${normalizedType}`);
  const palette = BOOK_COVER_PALETTES[hash % BOOK_COVER_PALETTES.length];
  const motifIndex = (hash >>> 5) % 6;
  return { palette, motifIndex };
}

export type BookCoverCardProps = {
  source: SourceSummary;
  title: string;
  readPct: number;
  graphCount: number;
  annotationCount: number;
  collections: SourceCollection[];
  runningTask?: BackgroundTask;
  selectionMode: boolean;
  selected: boolean;
  onOpen: () => void;
  onToggleSelect: () => void;
  onFocusTask: (taskId: string) => void;
  actionsSlot: ReactNode;
};

/**
 * Restrained editorial book cover object:
 * - Low-saturation paper/ink/linen cover with crisp border & subtle shadow transition.
 * - Zero hover bounce; clean reading hairline and tabular metadata beneath.
 */
export function BookCoverCard({
  source,
  title,
  readPct,
  graphCount,
  annotationCount,
  collections,
  runningTask,
  selectionMode,
  selected,
  onOpen,
  onToggleSelect,
  onFocusTask,
  actionsSlot,
}: BookCoverCardProps) {
  const type = sourceTypeLabel(source.type);
  const isArchived = Boolean(source.archived_at);
  const { palette } = getBookCoverStyle(source.id, source.type);
  const isCompleted = readPct >= 95;
  const isReading = readPct > 0 && readPct < 95;

  const subtitleParts: string[] = [];
  if (isCompleted) subtitleParts.push("已读完");
  else if (isReading) subtitleParts.push(`已读 ${readPct}%`);
  else if (source.captured_at) subtitleParts.push(formatShortDate(source.captured_at));
  if (annotationCount > 0) subtitleParts.push(`${annotationCount} 条划线`);
  if (graphCount > 0) subtitleParts.push(`${graphCount} 张线索网`);

  return (
    <article className="group flex flex-col gap-2.5">
      <div className="relative">
        {/* Editorial Book Cover */}
        <button
          type="button"
          onClick={selectionMode ? onToggleSelect : onOpen}
          aria-label={selectionMode ? `切换选择：${title}` : `打开《${title}》`}
          className={cn(
            "v2-literal-cover w-full",
            selected && "ring-2 ring-[var(--accent)] ring-offset-2",
          )}
          style={{ backgroundColor: palette.bg, color: palette.fg }}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="v2-cover-kicker" style={{ color: palette.muted }}>
              {type}
              {isArchived ? " · 已归档" : ""}
            </span>
          </div>

          <h2 className="text-base font-semibold leading-snug line-clamp-4 tracking-tight pr-2">
            {title}
          </h2>

          <div className="space-y-1 w-full">
            {source.summary ? (
              <p
                className="text-xs line-clamp-2 leading-relaxed"
                style={{ color: palette.muted }}
              >
                {source.summary}
              </p>
            ) : (
              <p className="text-xs truncate" style={{ color: palette.muted }}>
                {collections[0]?.name || "个人资料库"}
              </p>
            )}
          </div>
        </button>

        {/* Discreet Hover Action Menu & Multi-Select Checkbox */}
        {selectionMode ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={selected}
            aria-label={`选择 ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect();
            }}
            className={cn(
              "absolute top-2.5 left-2.5 h-5 w-5 rounded-full border inline-flex items-center justify-center transition-colors shadow-xs",
              selected
                ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-transparent",
            )}
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </button>
        ) : null}

        <div className="absolute top-2 right-2 flex items-center gap-1">
          {runningTask ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFocusTask(runningTask.id);
              }}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-black/55 text-white text-xs font-medium v2-backdrop-blur tabular-nums"
            >
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>{Math.round(runningTask.progress ?? 0)}%</span>
            </button>
          ) : null}
          <div className="v2-book-actions v2-cover-actions-pill opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity rounded-full shadow-xs">
            {actionsSlot}
          </div>
        </div>
      </div>

      {/* Whisper-Thin Reading Hairline + Clean Editorial Caption */}
      <div className="px-0.5 space-y-1">
        <div className="h-1 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: readPct > 0 ? `${Math.min(100, Math.max(8, readPct))}%` : "0%",
              backgroundColor: isCompleted ? "var(--ok)" : "var(--accent)",
            }}
          />
        </div>
        <p className="text-xs font-medium text-[var(--ink-primary)] truncate">{title}</p>
        <p className="text-xs text-[var(--ink-muted)] truncate tabular-nums">
          {subtitleParts.join(" · ") || "未读"}
        </p>
      </div>
    </article>
  );
}
