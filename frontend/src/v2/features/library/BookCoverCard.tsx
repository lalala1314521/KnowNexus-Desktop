import type { CSSProperties, ReactNode } from "react";
import { Check, FileCode2, FileText, Globe, Highlighter, GitBranch, Loader2, Stamp } from "lucide-react";
import type { SourceSummary } from "../../../types";
import { cn } from "../../lib/cn";
import {
  extractSourceDisplayMeta,
  formatShortDate,
  sourceTypeLabel,
} from "../../lib/format";
import {
  pickWatercolorPalette,
  WatercolorWashStrip,
  type WatercolorPalette,
} from "../../components/ui/WatercolorArt";
import type { BackgroundTask } from "../../stores/taskStore";
import type { ExLibrisEntry, SourceCollection, SourceCoverOverride } from "../../stores/uiStore";

export type BookCoverPalette = {
  id: string;
  label: string;
  spine: string;
  bg: string;
  fg: string;
  muted: string;
  wash: string;
  motif: string;
  watercolorId: string;
};

/* Airy watercolor stationery presets (backwards-compatible preset IDs) */
export const BOOK_COVER_PRESETS: readonly BookCoverPalette[] = [
  {
    id: "navy",
    label: "晨雾青蓝",
    spine: "#2563eb",
    bg: "#edf4ff",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(37, 99, 235, 0.1)",
    motif: "#2563eb",
    watercolorId: "mist-azure",
  },
  {
    id: "sage",
    label: "松烟竹绿",
    spine: "#0d9488",
    bg: "#ebf8f5",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(13, 148, 136, 0.1)",
    motif: "#0d9488",
    watercolorId: "botanical-sage",
  },
  {
    id: "linen-warm",
    label: "暖杏朝霞",
    spine: "#d97706",
    bg: "#fff4e8",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(217, 119, 6, 0.1)",
    motif: "#d97706",
    watercolorId: "apricot-dawn",
  },
  {
    id: "plum",
    label: "丁香暮云",
    spine: "#7c3aed",
    bg: "#f3efff",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(124, 58, 237, 0.1)",
    motif: "#7c3aed",
    watercolorId: "lavender-cloud",
  },
  {
    id: "indigo-mist",
    label: "海岸靛蓝",
    spine: "#4f46e5",
    bg: "#eef0ff",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(79, 70, 229, 0.1)",
    motif: "#4f46e5",
    watercolorId: "coastal-indigo",
  },
  {
    id: "terracotta",
    label: "山樱淡墨",
    spine: "#e11d48",
    bg: "#fff0f3",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.62)",
    wash: "rgba(225, 29, 72, 0.1)",
    motif: "#e11d48",
    watercolorId: "rose-ink",
  },
  {
    id: "parchment",
    label: "云白素笺",
    spine: "#64748b",
    bg: "#f4f6fa",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.6)",
    wash: "rgba(100, 116, 139, 0.08)",
    motif: "#64748b",
    watercolorId: "mist-azure",
  },
  {
    id: "forest",
    label: "深林松墨",
    spine: "#0f766e",
    bg: "#e9f5f2",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.6)",
    wash: "rgba(15, 118, 110, 0.09)",
    motif: "#0f766e",
    watercolorId: "botanical-sage",
  },
  {
    id: "slate",
    label: "晴空灰蓝",
    spine: "#475569",
    bg: "#eff3f8",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.6)",
    wash: "rgba(71, 85, 105, 0.09)",
    motif: "#475569",
    watercolorId: "coastal-indigo",
  },
  {
    id: "obsidian",
    label: "极简炭灰",
    spine: "#334155",
    bg: "#eef1f5",
    fg: "#14171f",
    muted: "rgba(20, 23, 31, 0.6)",
    wash: "rgba(51, 65, 85, 0.09)",
    motif: "#334155",
    watercolorId: "lavender-cloud",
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
): {
  palette: BookCoverPalette;
  watercolor: WatercolorPalette;
  motifIndex: number;
  coverStyle: CSSProperties;
} {
  const normalizedType = sourceTypeLabel(sourceType);
  const hash = fnv1aHash(`${sourceId}::${normalizedType}`);
  const fallbackPalette = BOOK_COVER_PRESETS[hash % 6];
  const motifIndex = (hash >>> 5) % 4;

  if (override?.customImage) {
    const palette: BookCoverPalette = {
      id: "image",
      label: "自定义图片",
      spine: fallbackPalette.spine,
      bg: "#1f2430",
      fg: "#ffffff",
      muted: "rgba(255, 255, 255, 0.84)",
      wash: "rgba(15, 23, 42, 0.16)",
      motif: fallbackPalette.motif,
      watercolorId: fallbackPalette.watercolorId,
    };
    return {
      palette,
      watercolor: pickWatercolorPalette(sourceId, palette.watercolorId),
      motifIndex,
      coverStyle: {
        backgroundColor: palette.bg,
        backgroundImage: `linear-gradient(180deg, rgba(15, 23, 42, 0.18) 0%, rgba(15, 23, 42, 0.56) 100%), url("${override.customImage}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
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
      fg: light ? "#14171f" : "#f6f7f9",
      muted: light ? "rgba(20, 23, 31, 0.62)" : "rgba(246, 247, 249, 0.74)",
      wash: "rgba(15, 23, 42, 0.08)",
      motif: override.customBg,
      watercolorId: fallbackPalette.watercolorId,
    };
    return {
      palette,
      watercolor: pickWatercolorPalette(sourceId, palette.watercolorId),
      motifIndex,
      coverStyle: { backgroundColor: palette.bg },
    };
  }

  const preset = override?.presetId
    ? BOOK_COVER_PRESETS.find((p) => p.id === override.presetId) ?? fallbackPalette
    : fallbackPalette;

  return {
    palette: preset,
    watercolor: pickWatercolorPalette(sourceId, preset.watercolorId),
    motifIndex,
    coverStyle: { backgroundColor: preset.bg },
  };
}

export function FormatGlyph({ format, className }: { format: string; className?: string }) {
  if (format === "URL") return <Globe className={className} />;
  if (format === "PY" || format === "TS" || format === "JS" || format === "JSON") {
    return <FileCode2 className={className} />;
  }
  return <FileText className={className} />;
}

export type BookCoverCardProps = {
  source: SourceSummary;
  title: string;
  coverOverride?: SourceCoverOverride;
  exLibris?: ExLibrisEntry | null;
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
 * Airy paper stationery document card:
 * - Translucent organic watercolor wash header (or user custom photo/color)
 * - Clean paper body with promoted heading, stripped plain-text excerpt, real file format pill & filename context
 * - Subtle hover elevation without harsh opaque color blocks
 */
export function BookCoverCard({
  source,
  title,
  coverOverride,
  exLibris,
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
  const isArchived = Boolean(source.archived_at);
  const { watercolor, motifIndex, coverStyle } = getBookCoverStyle(
    source.id,
    source.type,
    coverOverride,
  );
  const meta = extractSourceDisplayMeta(source);
  const hasCustomTitle = title && title !== source.source_name && !/^[a-z0-9_.-]{1,36}$/i.test(title);
  const headline = hasCustomTitle ? title : meta.displayTitle;
  const excerpt =
    exLibris?.reflection?.trim()
      ? `「${exLibris.reflection.trim()}」`
      : coverOverride?.subtitle?.trim() || meta.excerpt || collections[0]?.name || "点击展开研读";
  const isStamped = Boolean(exLibris);
  const isCompleted = isStamped || readPct >= 95;
  const isReading = !isStamped && readPct > 0 && readPct < 95;
  const hasCustomSurface = Boolean(coverOverride?.customImage || coverOverride?.customBg);

  return (
    <article className="group relative flex flex-col">
      <div
        role="button"
        tabIndex={0}
        onClick={selectionMode ? onToggleSelect : onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (selectionMode) onToggleSelect();
            else onOpen();
          }
        }}
        aria-label={selectionMode ? `切换选择：${headline}` : `打开《${headline}》`}
        className={cn(
          "v2-doc-card flex flex-col w-full text-left overflow-hidden cursor-pointer",
          selected && "ring-2 ring-[var(--accent)] ring-offset-2",
        )}
      >
        {/* Top Watercolor / Custom Cover Header Band */}
        <div
          className="v2-doc-card-header"
          style={hasCustomSurface ? coverStyle : undefined}
        >
          {!hasCustomSurface ? (
            <WatercolorWashStrip
              palette={watercolor}
              variant={motifIndex}
              className="v2-wc-strip v2-doc-card-wash"
            />
          ) : null}

          {/* Format Pill & Reading Status */}
          <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold tracking-wider uppercase v2-backdrop-blur",
                coverOverride?.customImage
                  ? "v2-doc-pill-photo"
                  : "v2-doc-pill shadow-xs",
              )}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.formatTint }}
              />
              {meta.format}
              {isArchived ? " · 归档" : ""}
            </span>

            {isStamped ? (
              <span
                title={
                  exLibris?.reflection
                    ? `已落印收藏 · ${exLibris.reflection}`
                    : "已落印收藏（已收入藏书票印册）"
                }
                className="h-5 px-2 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 bg-[var(--warm-soft)] text-[var(--warm)] border border-[var(--border-default)] v2-backdrop-blur"
              >
                <Stamp className="h-2.5 w-2.5" />
                已落印
              </span>
            ) : isReading || isCompleted ? (
              <span
                className={cn(
                  "h-5 px-1.5 rounded-full text-[11px] font-medium tabular-nums inline-flex items-center v2-backdrop-blur",
                  isCompleted
                    ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                    : "v2-doc-pill",
                )}
              >
                {isCompleted ? "已读完" : `${readPct}%`}
              </span>
            ) : null}
          </div>

          {/* Subtle filename tag at bottom-left of header when headline differs from filename */}
          {meta.fileName && meta.fileName.replace(/\.[^.]+$/, "") !== headline ? (
            <span
              style={{ maxWidth: "78%" }}
              className={cn(
                "absolute left-3 bottom-2 truncate px-1.5 py-0.5 rounded-md text-[11px] font-mono",
                coverOverride?.customImage
                  ? "v2-doc-pill-photo"
                  : "v2-doc-pill",
              )}
            >
              {meta.fileName}
            </span>
          ) : null}
        </div>

        {/* Clean Crisp Paper Body */}
        <div className="flex-1 min-h-0 px-3.5 pt-3 pb-3 flex flex-col justify-between gap-2 bg-[var(--bg-surface)]">
          <div className="space-y-1.5 min-h-0">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2 tracking-tight group-hover:text-[var(--accent)] transition-colors">
              {headline}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed line-clamp-3">
              {excerpt}
            </p>
          </div>

          <div className="space-y-1.5 pt-1">
            {readPct > 0 ? (
              <div className="h-1 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(8, readPct))}%`,
                    backgroundColor: isCompleted ? "var(--ok)" : watercolor.accent,
                  }}
                />
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] tabular-nums">
              <div className="flex items-center gap-1.5 min-w-0 truncate">
                {collections[0] ? (
                  <span className="inline-flex items-center gap-1 truncate">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: collections[0].color }}
                    />
                    <span className="truncate">{collections[0].name}</span>
                  </span>
                ) : meta.folderName ? (
                  <span className="truncate">{meta.folderName}</span>
                ) : (
                  <span>{formatShortDate(source.captured_at)}</span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {annotationCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5">
                    <Highlighter className="h-2.5 w-2.5" />
                    {annotationCount}
                  </span>
                ) : null}
                {graphCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[var(--accent)]">
                    <GitBranch className="h-2.5 w-2.5" />
                    {graphCount}
                  </span>
                ) : null}
                {collections[0] || meta.folderName ? (
                  <span>{formatShortDate(source.captured_at)}</span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Select Checkbox */}
      {selectionMode ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`选择 ${headline}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
          className={cn(
            "absolute top-2.5 left-2.5 h-5 w-5 rounded-full border inline-flex items-center justify-center transition-colors shadow-xs z-10",
            selected
              ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
              : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-transparent",
          )}
        >
          <Check className="h-3 w-3" strokeWidth={2.5} />
        </button>
      ) : null}

      {/* Running Task Badge & Discreet Hover Actions */}
      <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
        {runningTask ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusTask(runningTask.id);
            }}
            className="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-black/60 text-white text-xs font-medium v2-backdrop-blur tabular-nums"
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>{Math.round(runningTask.progress ?? 0)}%</span>
          </button>
        ) : null}
        <div
          onClick={(e) => e.stopPropagation()}
          className="v2-book-actions v2-cover-actions-pill opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity rounded-full shadow-xs"
        >
          {actionsSlot}
        </div>
      </div>
    </article>
  );
}
