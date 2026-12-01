import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpenText,
  FileDown,
  Highlighter,
  PanelRightOpen,
  Quote,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import {
  HIGHLIGHT_COLORS,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";

export type MarginNotesRailProps = {
  mode: "margin" | "drawer";
  annotations: DocumentAnnotation[];
  activeNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onJumpToHighlight: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onUpdateColor: (id: string, color: HighlightColor) => void;
  onRemove: (id: string) => void;
  onAskSelection?: (text: string) => void;
  onExportMarkdown: () => void;
  onEnterSqueeze?: () => void;
  onOpenDrawer?: () => void;
  onCloseDrawer?: () => void;
};

function sortByDocumentOrder(items: DocumentAnnotation[]): DocumentAnnotation[] {
  return items
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const aHas = typeof a.item.charStart === "number";
      const bHas = typeof b.item.charStart === "number";
      if (aHas && bHas) return (a.item.charStart ?? 0) - (b.item.charStart ?? 0);
      if (aHas) return -1;
      if (bHas) return 1;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export function MarginNotesRail({
  mode,
  annotations,
  activeNoteId,
  onSelectNote,
  onJumpToHighlight,
  onUpdateNote,
  onUpdateColor,
  onRemove,
  onAskSelection,
  onExportMarkdown,
  onEnterSqueeze,
  onOpenDrawer,
  onCloseDrawer,
}: MarginNotesRailProps) {
  const [colorFilter, setColorFilter] = useState<HighlightColor | "all">("all");

  const presentColors = useMemo(() => {
    const set = new Set(annotations.map((a) => a.color));
    return HIGHLIGHT_COLORS.filter((c) => set.has(c.id));
  }, [annotations]);

  const effectiveColorFilter: HighlightColor | "all" =
    colorFilter !== "all" && presentColors.some((c) => c.id === colorFilter)
      ? colorFilter
      : "all";

  const visibleItems = useMemo(() => {
    const filtered =
      effectiveColorFilter === "all"
        ? annotations
        : annotations.filter((item) => item.color === effectiveColorFilter);
    return mode === "margin" ? sortByDocumentOrder(filtered) : filtered;
  }, [annotations, effectiveColorFilter, mode]);

  const isMargin = mode === "margin";

  return (
    <aside
      aria-label={isMargin ? "页边批注" : "划线与批注"}
      className={cn(
        "shrink-0 border-l border-[var(--border-default)] flex flex-col overflow-hidden",
        isMargin
          ? "w-60 bg-transparent"
          : "w-64 sm:w-72 bg-[var(--bg-app)]",
      )}
    >
      {/* Header */}
      <div className="h-10 px-3 flex items-center justify-between gap-1.5 border-b border-[var(--border-default)] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Highlighter className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span className="text-[12px] font-semibold text-[var(--ink-primary)] truncate">
            {isMargin ? "页边批注" : "划线与批注"}
          </span>
          <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
            {annotations.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {annotations.length > 0 && onEnterSqueeze ? (
            <button
              type="button"
              title="进入划线摘要精简视图"
              aria-label="进入划线摘要精简视图"
              onClick={onEnterSqueeze}
              className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Quote className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {annotations.length > 0 ? (
            <button
              type="button"
              title="导出 Markdown 笔记"
              aria-label="导出 Markdown 笔记"
              onClick={onExportMarkdown}
              className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {isMargin && onOpenDrawer ? (
            <button
              type="button"
              title="展开完整批注栏"
              aria-label="展开完整批注栏"
              onClick={onOpenDrawer}
              className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {!isMargin && onCloseDrawer ? (
            <button
              type="button"
              aria-label="关闭批注栏"
              onClick={onCloseDrawer}
              className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Subtle Color Filter Bar when multiple colors exist */}
      {presentColors.length > 1 ? (
        <div className="px-2.5 py-2 border-b border-[var(--border-default)] flex items-center gap-1 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setColorFilter("all")}
            className={cn(
              "px-2 py-0.5 rounded-full text-[11px] transition-colors",
              effectiveColorFilter === "all"
                ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]",
            )}
          >
            全部
          </button>
          {presentColors.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColorFilter(c.id)}
              title={c.label}
              aria-label={`筛选${c.label}`}
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] transition-colors",
                effectiveColorFilter === c.id
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium border border-[var(--border-strong)]"
                  : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]",
              )}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: c.swatch }}
              />
              {c.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Cards Stream */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {visibleItems.length === 0 ? (
          <div className="py-10 px-3 text-center space-y-1.5">
            <p className="reader-serif text-[13px] font-medium text-[var(--ink-secondary)]">
              还没有划线与批注
            </p>
            <p className="text-[12px] text-[var(--ink-muted)] leading-relaxed">
              在正文选中任意句子，即可选择颜色高亮、写下批注或一键导出 Markdown。
            </p>
          </div>
        ) : (
          visibleItems.map((item) => {
            const colorInfo =
              HIGHLIGHT_COLORS.find((c) => c.id === item.color) ?? HIGHLIGHT_COLORS[0];
            const active = activeNoteId === item.id;
            const showEditor = !isMargin || active;

            return (
              <div
                key={item.clientKey ?? item.id}
                className={cn(
                  "v2-paper-card rounded-xl p-2.5 space-y-2",
                  active && "border-[var(--accent)]",
                )}
              >
                <button
                  type="button"
                  onClick={() => onJumpToHighlight(item.id)}
                  className={cn(
                    "w-full text-left pl-2.5 border-l-2 reader-serif text-[12px] leading-relaxed text-[var(--ink-primary)] hover:opacity-85 transition-opacity",
                    isMargin ? "line-clamp-3" : "line-clamp-4",
                  )}
                  style={{ borderLeftColor: colorInfo.swatch }}
                  title="点击定位原文"
                >
                  {item.quote}
                </button>

                {showEditor ? (
                  <>
                    <textarea
                      rows={2}
                      value={item.note}
                      onChange={(e) => onUpdateNote(item.id, e.target.value)}
                      placeholder="写下你的思考或批注…"
                      aria-label="编辑批注"
                      autoFocus={active && !item.note}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[12px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none resize-none"
                    />

                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        {HIGHLIGHT_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            aria-label={`改为${c.label}`}
                            onClick={() => onUpdateColor(item.id, c.id)}
                            className={cn(
                              "h-3.5 w-3.5 rounded-full transition-transform",
                              item.color === c.id
                                ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                                : "opacity-65 hover:opacity-100",
                            )}
                            style={{ backgroundColor: c.swatch }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {onAskSelection ? (
                          <button
                            type="button"
                            title="基于这条摘录问 AI"
                            aria-label="基于这条摘录问 AI"
                            onClick={() => onAskSelection(item.quote)}
                            className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          title="删除划线"
                          aria-label="删除划线"
                          onClick={() => onRemove(item.id)}
                          className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : item.note.trim() ? (
                  <button
                    type="button"
                    onClick={() => onSelectNote(item.id)}
                    className="w-full text-left px-2 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-[12px] text-[var(--ink-secondary)] leading-relaxed line-clamp-3 hover:text-[var(--ink-primary)] transition-colors"
                  >
                    {item.note}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectNote(item.id)}
                    className="text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors"
                  >
                    + 写一条页边批注
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

export type HighlightSqueezeViewProps = {
  title: string;
  annotations: DocumentAnnotation[];
  onJumpToFullText: (id: string) => void;
  onExitSqueeze: () => void;
  onExportMarkdown: () => void;
  onUpdateNote: (id: string, note: string) => void;
  onUpdateColor: (id: string, color: HighlightColor) => void;
  onRemove: (id: string) => void;
  onAskSelection?: (text: string) => void;
};

export function HighlightSqueezeView({
  title,
  annotations,
  onJumpToFullText,
  onExitSqueeze,
  onExportMarkdown,
  onUpdateNote,
  onUpdateColor,
  onRemove,
  onAskSelection,
}: HighlightSqueezeViewProps) {
  const [colorFilter, setColorFilter] = useState<HighlightColor | "all">("all");

  const ordered = useMemo(() => sortByDocumentOrder(annotations), [annotations]);

  const presentColors = useMemo(() => {
    const counts = new Map<HighlightColor, number>();
    for (const item of ordered) {
      counts.set(item.color, (counts.get(item.color) ?? 0) + 1);
    }
    return HIGHLIGHT_COLORS.filter((c) => counts.has(c.id)).map((c) => ({
      ...c,
      count: counts.get(c.id) ?? 0,
    }));
  }, [ordered]);

  const effectiveColorFilter: HighlightColor | "all" =
    colorFilter !== "all" && presentColors.some((c) => c.id === colorFilter)
      ? colorFilter
      : "all";

  const filtered = useMemo(
    () =>
      effectiveColorFilter === "all"
        ? ordered
        : ordered.filter((item) => item.color === effectiveColorFilter),
    [ordered, effectiveColorFilter],
  );

  return (
    <div className="space-y-5 v2-spotlight-enter">
      {/* Editorial Squeeze Header */}
      <header className="v2-paper-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="warm">
              <Quote className="h-3 w-3" />
              划线摘要 · 精简复盘
            </Badge>
            <span className="text-[12px] text-[var(--ink-muted)] tabular-nums">
              共 {annotations.length} 条摘录
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={onExportMarkdown}>
              <FileDown className="h-3.5 w-3.5" />
              导出 Markdown
            </Button>
            <Button size="sm" variant="secondary" onClick={onExitSqueeze}>
              <ArrowLeft className="h-3.5 w-3.5" />
              返回全文
            </Button>
          </div>
        </div>

        <h3 className="reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug">
          《{title}》书摘脉络
        </h3>

        {presentColors.length > 1 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setColorFilter("all")}
              className={cn(
                "px-2.5 h-7 rounded-full text-[12px] transition-colors",
                effectiveColorFilter === "all"
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                  : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
              )}
            >
              全部 ({ordered.length})
            </button>
            {presentColors.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorFilter(c.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-[12px] transition-colors",
                  effectiveColorFilter === c.id
                    ? "bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-medium border border-[var(--border-strong)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: c.swatch }}
                />
                <span>{c.label}</span>
                <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {c.count}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Squeezed Excerpt Cards */}
      <div className="space-y-3.5">
        {filtered.map((item, idx) => {
          const colorInfo =
            HIGHLIGHT_COLORS.find((c) => c.id === item.color) ?? HIGHLIGHT_COLORS[0];
          return (
            <article
              key={item.clientKey ?? item.id}
              className="v2-paper-card rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <blockquote
                  className="reader-serif flex-1 pl-3.5 border-l-2 text-sm leading-relaxed text-[var(--ink-primary)]"
                  style={{ borderLeftColor: colorInfo.swatch }}
                >
                  {item.quote}
                </blockquote>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
                  #{idx + 1}
                </span>
              </div>

              <textarea
                rows={2}
                value={item.note}
                onChange={(e) => onUpdateNote(item.id, e.target.value)}
                placeholder="补充你对这段金句的复盘与批注…"
                aria-label="编辑摘录批注"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none resize-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`改为${c.label}`}
                      onClick={() => onUpdateColor(item.id, c.id)}
                      className={cn(
                        "h-4 w-4 rounded-full transition-transform",
                        item.color === c.id
                          ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                          : "opacity-65 hover:opacity-100",
                      )}
                      style={{ backgroundColor: c.swatch }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onJumpToFullText(item.id)}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--bg-hover)] text-[12px] font-medium transition-colors"
                  >
                    <BookOpenText className="h-3.5 w-3.5" />
                    跳回全文
                  </button>
                  {onAskSelection ? (
                    <button
                      type="button"
                      onClick={() =>
                        onAskSelection(
                          item.note.trim()
                            ? `${item.quote}\n\n（我的批注：${item.note.trim()}）`
                            : item.quote,
                        )
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] text-[12px] font-medium transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      问 AI
                    </button>
                  ) : null}
                  <button
                    type="button"
                    title="删除划线"
                    aria-label="删除划线"
                    onClick={() => onRemove(item.id)}
                    className="p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
