import type { CSSProperties, ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import type { SourceSummary } from "../../../types";
import { cn } from "../../lib/cn";
import { formatShortDate, sourceTypeLabel } from "../../lib/format";
import type { BackgroundTask } from "../../stores/taskStore";
import type { SourceCollection, SourceCoverOverride } from "../../stores/uiStore";

export type BookCoverPalette = {
  id: string;
  label: string;
  spine: string;
  bg: string;
  fg: string;
  muted: string;
  wash: string;
  motif: string;
};

/* Publishing-grade low-saturation paper-ink / linen / deep-navy / sage-grey covers */
export const BOOK_COVER_PRESETS: readonly BookCoverPalette[] = [
  {
    id: "navy",
    label: "深海藏蓝",
    spine: "#2b4570",
    bg: "#1b283c",
    fg: "#f3f5f8",
    muted: "rgba(243, 245, 248, 0.68)",
    wash: "rgba(43, 69, 112, 0.08)",
    motif: "#2b4570",
  },
  {
    id: "parchment",
    label: "米白宣纸",
    spine: "#6b665c",
    bg: "#f2efe8",
    fg: "#1f2023",
    muted: "rgba(31, 32, 35, 0.6)",
    wash: "rgba(107, 102, 92, 0.08)",
    motif: "#6b665c",
  },
  {
    id: "forest",
    label: "松林墨绿",
    spine: "#3b594e",
    bg: "#263631",
    fg: "#eef3f0",
    muted: "rgba(238, 243, 240, 0.68)",
    wash: "rgba(59, 89, 78, 0.08)",
    motif: "#3b594e",
  },
  {
    id: "slate",
    label: "雾霭石板",
    spine: "#475569",
    bg: "#e6e9ee",
    fg: "#1d232c",
    muted: "rgba(29, 35, 44, 0.6)",
    wash: "rgba(71, 85, 105, 0.08)",
    motif: "#475569",
  },
  {
    id: "sage",
    label: "青苔淡绿",
    spine: "#52695b",
    bg: "#dfe5df",
    fg: "#1c2620",
    muted: "rgba(28, 38, 32, 0.6)",
    wash: "rgba(82, 105, 91, 0.08)",
    motif: "#52695b",
  },
  {
    id: "obsidian",
    label: "石墨炭黑",
    spine: "#525866",
    bg: "#26282e",
    fg: "#f0efe9",
    muted: "rgba(240, 239, 233, 0.66)",
    wash: "rgba(82, 88, 102, 0.08)",
    motif: "#525866",
  },
  {
    id: "terracotta",
    label: "陶土赤褐",
    spine: "#8c4d3e",
    bg: "#57322a",
    fg: "#f8f3f0",
    muted: "rgba(248, 243, 240, 0.7)",
    wash: "rgba(140, 77, 62, 0.08)",
    motif: "#8c4d3e",
  },
  {
    id: "indigo-mist",
    label: "靛青薄雾",
    spine: "#4e5d84",
    bg: "#e4e8f1",
    fg: "#1d2436",
    muted: "rgba(29, 36, 54, 0.6)",
    wash: "rgba(78, 93, 132, 0.08)",
    motif: "#4e5d84",
  },
  {
    id: "linen-warm",
    label: "亚麻暖砂",
    spine: "#8c7456",
    bg: "#ece4d8",
    fg: "#292219",
    muted: "rgba(41, 34, 25, 0.6)",
    wash: "rgba(140, 116, 86, 0.08)",
    motif: "#8c7456",
  },
  {
    id: "plum",
    label: "暗梅绛紫",
    spine: "#6e4e66",
    bg: "#382834",
    fg: "#f5f0f3",
    muted: "rgba(245, 240, 243, 0.68)",
    wash: "rgba(110, 78, 102, 0.08)",
    motif: "#6e4e66",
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

export function isLightHexColor(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

export function getBookCoverStyle(
  sourceId: string,
  sourceType?: string | null,
  override?: SourceCoverOverride,
): { palette: BookCoverPalette; motifIndex: number; coverStyle: CSSProperties } {
  const normalizedType = sourceTypeLabel(sourceType);
  const hash = fnv1aHash(`${sourceId}::${normalizedType}`);
  const fallbackPalette = BOOK_COVER_PRESETS[hash % 6];
  const motifIndex = (hash >>> 5) % 6;

  if (override?.customImage) {
    const palette: BookCoverPalette = {
      id: "image",
      label: "自定义图片",
      spine: fallbackPalette.spine,
      bg: "#1f2430",
      fg: "#ffffff",
      muted: "rgba(255, 255, 255, 0.8)",
      wash: "rgba(15, 23, 42, 0.16)",
      motif: fallbackPalette.motif,
    };
    return {
      palette,
      motifIndex,
      coverStyle: {
        backgroundColor: palette.bg,
        backgroundImage: `linear-gradient(180deg, rgba(15, 23, 42, 0.34) 0%, rgba(15, 23, 42, 0.44) 48%, rgba(15, 23, 42, 0.78) 100%), url("${override.customImage}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        color: palette.fg,
      },
    };
  }

  if (override?.customBg) {
    const light = isLightHexColor(override.customBg);
    const palette: BookCoverPalette = {
      id: "custom",
      label: "自定义颜色",
      spine: override.customBg,
      bg: override.customBg,
      fg: light ? "#1c1f24" : "#f6f7f9",
      muted: light ? "rgba(28, 31, 36, 0.62)" : "rgba(246, 247, 249, 0.72)",
      wash: "rgba(15, 23, 42, 0.08)",
      motif: override.customBg,
    };
    return {
      palette,
      motifIndex,
      coverStyle: { backgroundColor: palette.bg, color: palette.fg },
    };
  }

  const preset = override?.presetId
    ? BOOK_COVER_PRESETS.find((p) => p.id === override.presetId) ?? fallbackPalette
    : fallbackPalette;

  return {
    palette: preset,
    motifIndex,
    coverStyle: { backgroundColor: preset.bg, color: preset.fg },
  };
}

export type BookCoverCardProps = {
  source: SourceSummary;
  title: string;
  coverOverride?: SourceCoverOverride;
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
 * - Low-saturation paper/ink/linen cover or user-customized palette/image with crisp border & contrast.
 * - Zero hover bounce; clean reading hairline and tabular metadata beneath.
 */
export function BookCoverCard({
  source,
  title,
  coverOverride,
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
  const { palette, coverStyle } = getBookCoverStyle(source.id, source.type, coverOverride);
  const isCompleted = readPct >= 95;
  const isReading = readPct > 0 && readPct < 95;

  const subtitleParts: string[] = [];
  if (isCompleted) subtitleParts.push("已读完");
  else if (isReading) subtitleParts.push(`已读 ${readPct}%`);
  else if (source.captured_at) subtitleParts.push(formatShortDate(source.captured_at));
  if (annotationCount > 0) subtitleParts.push(`${annotationCount} 条划线`);
  if (graphCount > 0) subtitleParts.push(`${graphCount} 张线索网`);

  const coverCaption =
    coverOverride?.subtitle?.trim() || source.summary || collections[0]?.name || "个人资料库";

  return (
    <article className="group flex flex-col gap-2.5">
      <div className="relative">
        {/* Editorial Book Cover */}
        <button
          type="button"
          onClick={selectionMode ? onToggleSelect : onOpen}
          aria-label={selectionMode ? `切换选择：${title}` : `打开《${title}》`}
          className={cn(
            "v2-literal-cover w-full overflow-hidden",
            selected && "ring-2 ring-[var(--accent)] ring-offset-2",
          )}
          style={coverStyle}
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
            <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: palette.muted }}>
              {coverCaption}
            </p>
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
