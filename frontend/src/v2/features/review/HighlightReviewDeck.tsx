import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { useSourcesQuery } from "../../api/queries";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { AnimatedCheck } from "../../components/ui/MicroMotion";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, formatShortDate } from "../../lib/format";
import {
  HIGHLIGHT_COLORS,
  useAnnotationStore,
  type DocumentAnnotation,
} from "../../stores/annotationStore";

export function HighlightReviewDeck({
  activeIndex,
  onSelectIndex,
  reviewedIds,
  onMarkReviewed,
}: {
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  reviewedIds: Record<string, boolean>;
  onMarkReviewed: (id: string) => void;
}) {
  const { data: sources = [], isLoading: sourcesLoading } = useSourcesQuery(false);
  const byDoc = useAnnotationStore((s) => s.byDoc);
  const loadFromServer = useAnnotationStore((s) => s.loadFromServer);
  const updateNote = useAnnotationStore((s) => s.updateNote);
  const [hydrating, setHydrating] = useState(false);

  // Hydrate server-persisted highlights for recent sources cleanly
  useEffect(() => {
    if (sources.length === 0) return;
    let alive = true;
    setHydrating(true);
    const targets = sources.filter((s) => s.latest_version_id).slice(0, 12);
    void Promise.allSettled(
      targets.map((s) => loadFromServer(s.id, s.latest_version_id!)),
    ).finally(() => {
      if (alive) setHydrating(false);
    });
    return () => {
      alive = false;
    };
  }, [sources, loadFromServer]);

  const sourceMap = useMemo(
    () => new Map(sources.map((s) => [s.id, s])),
    [sources],
  );

  const items = useMemo<DocumentAnnotation[]>(() => {
    const all: DocumentAnnotation[] = [];
    const seen = new Set<string>();
    for (const list of Object.values(byDoc)) {
      for (const ann of list) {
        if (seen.has(ann.id)) continue;
        seen.add(ann.id);
        all.push(ann);
      }
    }
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [byDoc]);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const current = items[safeIndex] ?? null;

  const reviewedCount = useMemo(
    () => items.filter((it) => Boolean(reviewedIds[it.id])).length,
    [items, reviewedIds],
  );

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" && safeIndex > 0) {
        event.preventDefault();
        onSelectIndex(safeIndex - 1);
      } else if (event.key === "ArrowRight" && safeIndex + 1 < items.length) {
        event.preventDefault();
        onSelectIndex(safeIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, items.length, onSelectIndex, safeIndex]);

  if ((sourcesLoading || hydrating) && items.length === 0) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        正在整理你的个人划线与批注…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Highlighter className="h-5 w-5" />}
        title="还没有个人划线摘录"
        description="在资料伴读时选中任意精彩段落即可用四色划线并写批注，它们会自动汇入这里的每日书摘回顾流。"
        action={
          <Link to="/sources">
            <Button variant="primary" size="sm">
              去资料库阅读划线
            </Button>
          </Link>
        }
      />
    );
  }

  const colorMeta = HIGHLIGHT_COLORS.find((c) => c.id === current.color) ?? HIGHLIGHT_COLORS[0];
  const src = sourceMap.get(current.sourceId);
  const srcTitle = cleanDisplayTitle(src?.title || src?.source_name, "资料摘录");
  const isReviewed = Boolean(reviewedIds[current.id]);
  const allReviewed = items.length > 0 && reviewedCount === items.length;
  const progressPct = Math.round((reviewedCount / items.length) * 100);

  const docHref = current.versionId
    ? `/sources/${encodeURIComponent(current.sourceId)}?version_id=${encodeURIComponent(current.versionId)}${
        current.charStart != null && current.charEnd != null
          ? `&start=${current.charStart}&end=${current.charEnd}`
          : ""
      }`
    : `/sources/${encodeURIComponent(current.sourceId)}`;

  return (
    <div className="max-w-3xl w-full mx-auto space-y-4">
      {/* Compact Study Progress Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
        <div className="flex items-center gap-2.5 flex-1 min-w-48">
          <span className="font-medium text-[var(--ink-secondary)] shrink-0 tabular-nums">
            已温习 {reviewedCount} / {items.length} 条书摘
          </span>
          <div className="flex-1 max-w-xs h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--warm)] transition-all duration-300"
              style={{ width: `${Math.max(reviewedCount > 0 ? 8 : 0, progressPct)}%` }}
            />
          </div>
        </div>
        <span className="shrink-0">快捷键：← / → 翻阅书摘</span>
      </div>

      {allReviewed ? (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--ok-soft)] border border-[var(--border-default)] flex items-center gap-2 text-xs font-medium text-[var(--ok)] v2-spotlight-enter">
          <AnimatedCheck className="h-4 w-4" />
          <span>今日已重温全部 {items.length} 条书摘，仍可随时翻阅或补充新的批注灵感。</span>
        </div>
      ) : null}

      {/* Editorial Magazine Excerpt Paper Card */}
      <article className="v2-paper-card rounded-2xl overflow-hidden">
        {/* Highlight Color Spine */}
        <div className="h-1 w-full" style={{ backgroundColor: colorMeta.swatch }} />

        <div className="px-6 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--warm)]" />
            <span className="truncate font-medium text-[var(--ink-secondary)]">{srcTitle}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: colorMeta.swatch }}
              />
              {colorMeta.label}
            </span>
            <span>·</span>
            <span className="shrink-0 tabular-nums">{formatShortDate(current.createdAt)}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            <span>
              {safeIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => onSelectIndex(safeIndex - 1)}
              aria-label="上一条划线"
              className="h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safeIndex + 1 >= items.length}
              onClick={() => onSelectIndex(safeIndex + 1)}
              aria-label="下一条划线"
              className="h-6 w-6 inline-flex items-center justify-center rounded-md hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] disabled:opacity-35 transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Literary Excerpt Body */}
        <div className="px-6 sm:px-9 py-8 space-y-6">
          <div className="relative">
            <span
              aria-hidden="true"
              className="reader-serif text-3xl leading-none select-none block mb-1"
              style={{ color: colorMeta.swatch, opacity: 0.55 }}
            >
              “
            </span>
            <blockquote
              className="pl-4 border-l-4 text-lg leading-loose text-[var(--ink-primary)] reader-serif"
              style={{ borderColor: colorMeta.swatch }}
            >
              {current.quote}
            </blockquote>
          </div>

          {/* Editable Personal Margin Note */}
          <div className="space-y-2 pt-2 border-t border-dashed border-[var(--border-default)]">
            <label
              htmlFor={`hl-note-${current.id}`}
              className="block text-xs font-medium text-[var(--ink-muted)]"
            >
              你的页边批注与再读感想（自动同步保存）
            </label>
            <textarea
              id={`hl-note-${current.id}`}
              rows={3}
              value={current.note}
              onChange={(e) =>
                updateNote(current.sourceId, current.versionId, current.id, e.target.value)
              }
              placeholder="补充一条此刻的新联想、反例或应用场景…"
              className="w-full px-4 py-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-default)] text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none resize-none transition-colors"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-app)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={docHref}>
              <Button size="sm" variant="outline">
                <BookOpen className="h-3.5 w-3.5" />
                回到原文高亮处
              </Button>
            </Link>
            <Link
              to={docHref}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              结合上下文追问
            </Link>
          </div>

          <Button
            size="sm"
            variant={isReviewed ? "secondary" : "primary"}
            onClick={() => {
              onMarkReviewed(current.id);
              if (safeIndex + 1 < items.length) onSelectIndex(safeIndex + 1);
            }}
            className={cn(isReviewed && "text-[var(--ok)]")}
          >
            {isReviewed ? "已温习 · 下一条" : "已温习，下一条"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </article>
    </div>
  );
}
