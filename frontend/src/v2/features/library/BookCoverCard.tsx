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

const BOOK_COVER_PALETTES: readonly BookCoverPalette[] = [
  {
    spine: "#1d4ed8",
    bg: "#14243e",
    fg: "#f8fafc",
    muted: "rgba(248, 250, 252, 0.65)",
    wash: "rgba(29, 78, 216, 0.08)",
    motif: "#1d4ed8",
  },
  {
    spine: "#c25934",
    bg: "#f5f0e2",
    fg: "#1c1917",
    muted: "rgba(28, 25, 23, 0.56)",
    wash: "rgba(194, 89, 52, 0.08)",
    motif: "#c25934",
  },
  {
    spine: "#10b981",
    bg: "#1e463a",
    fg: "#f0fdf4",
    muted: "rgba(240, 253, 244, 0.68)",
    wash: "rgba(16, 185, 129, 0.08)",
    motif: "#10b981",
  },
  {
    spine: "#b85234",
    bg: "#b85234",
    fg: "#ffffff",
    muted: "rgba(255, 255, 255, 0.76)",
    wash: "rgba(184, 82, 52, 0.08)",
    motif: "#b85234",
  },
  {
    spine: "#7c3aed",
    bg: "#342847",
    fg: "#f5f3ff",
    muted: "rgba(245, 243, 255, 0.66)",
    wash: "rgba(124, 58, 237, 0.08)",
    motif: "#7c3aed",
  },
  {
    spine: "#0f766e",
    bg: "#8fa28d",
    fg: "#142217",
    muted: "rgba(20, 34, 23, 0.62)",
    wash: "rgba(15, 118, 110, 0.08)",
    motif: "#0f766e",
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
 * Literal-inspired Swiss editorial book cover object:
 * - Cover takes center stage with tactile spine sheen and crisp typography.
 * - Zero cluttered status badges or admin metadata noise; thin reading hairline beneath.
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
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: palette.muted }}
            >
              {type}
              {isArchived ? " · 已归档" : ""}
            </span>
          </div>

          <h2 className="text-base font-bold leading-snug line-clamp-4 tracking-tight pr-2">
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
              "absolute top-2.5 left-2.5 h-5 w-5 rounded-full border inline-flex items-center justify-center transition-colors shadow-sm",
              selected
                ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                : "bg-white/90 border-black/20 text-transparent",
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
              className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-black/55 text-white text-[11px] font-medium v2-backdrop-blur"
            >
              <Loader2 className="h-3 w-3 animate-spin" />
              <span className="tabular-nums">{Math.round(runningTask.progress ?? 0)}%</span>
            </button>
          ) : null}
          <div className="v2-book-actions opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity rounded-full bg-[var(--bg-elevated)]/90 shadow-sm">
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
              backgroundColor: isCompleted ? "var(--ok)" : palette.spine,
            }}
          />
        </div>
        <p className="text-xs font-medium text-[var(--ink-primary)] truncate">{title}</p>
        <p className="text-[11px] text-[var(--ink-muted)] truncate tabular-nums">
          {subtitleParts.join(" · ") || "未读"}
        </p>
      </div>
    </article>
  );
}
