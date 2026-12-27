import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  GitBranch,
  Layers,
  Loader2,
  Minus,
  MoreHorizontal,
  Palette,
  Sparkles,
  Stamp,
  Trash2,
} from "lucide-react";
import type { SourceSummary } from "../../../types";
import { ExLibrisSeal, FormatPaperIcon, ReadingStatusBadge, formatHumanRelativeTime } from "../../components/tactile";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { isTauriDesktop } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  extractSourceDisplayMeta,
  indexStatusLabel,
  sourceChunkCount,
} from "../../lib/format";
import { scrollIntoViewSafe } from "../../lib/motion";
import type { BackgroundTask } from "../../stores/taskStore";
import type { ExLibrisEntry, SourceCollection, SourceCoverOverride } from "../../stores/uiStore";
import { BookCoverCard } from "./BookCoverCard";
import {
  DEFAULT_GRID_CARD_HEIGHT,
  DEFAULT_GRID_ROW_GAP,
  DEFAULT_LIST_ROW_GAP,
  DEFAULT_LIST_ROW_HEIGHT,
  GRID_OVERSCAN_ROWS,
  LIST_OVERSCAN_ROWS,
  clampMeasuredRowHeight,
  computeNextKeyboardIndex,
  computeScrollOffsetForIndex,
  computeWindowRange,
  isSameWindowRange,
  resolveGridColumnCount,
  resolveInitialViewportMetrics,
  shouldUseFlipReflow,
} from "./libraryWindowing";

const EMPTY_COLLECTIONS: SourceCollection[] = [];
const displayMetaCache = new WeakMap<
  SourceSummary,
  ReturnType<typeof extractSourceDisplayMeta>
>();

export function getCachedSourceDisplayMeta(
  source: SourceSummary,
): ReturnType<typeof extractSourceDisplayMeta> {
  const cached = displayMetaCache.get(source);
  if (cached) return cached;
  const computed = extractSourceDisplayMeta(source);
  displayMetaCache.set(source, computed);
  return computed;
}

export function resolveCachedSourceHeadline(
  source: SourceSummary,
  meta?: ReturnType<typeof extractSourceDisplayMeta>,
): string {
  const resolvedMeta = meta ?? getCachedSourceDisplayMeta(source);
  const rawTitle = cleanDisplayTitle(source.title || source.source_name);
  const hasCustomTitle =
    rawTitle && rawTitle !== source.source_name && !/^[a-z0-9_.-]{1,36}$/i.test(rawTitle);
  return hasCustomTitle ? rawTitle : resolvedMeta.displayTitle;
}

export type SourceActionHandlers = {
  onOpen: (source: SourceSummary) => void;
  onPeek: (sourceId: string) => void;
  onCustomize: (source: SourceSummary) => void;
  onDetach: (source: SourceSummary, title: string) => void;
  onOpenBoard: (sourceId: string) => void;
  onOpenGalaxy: () => void;
  onGenerateGraph: (source: SourceSummary) => void;
  onRevealFile: (source: SourceSummary) => void;
  onDownload: (source: SourceSummary) => void;
  onToggleCollection: (collectionId: string, sourceId: string) => void;
  onArchiveToggle: (source: SourceSummary) => void;
  onTrash: (target: { id: string; title: string }) => void;
};

type LazySourceActionsMenuProps = {
  source: SourceSummary;
  title: string;
  isArchived: boolean;
  hasGraph: boolean;
  collections: readonly SourceCollection[];
  handlers: SourceActionHandlers;
};

/**
 * Defers constructing the 12+ DropdownMenuItem subtree until the user first opens
 * a specific row/card menu, keeping closed rows lightweight while preserving Radix
 * keyboard & open/close animations once interacted with.
 */
const LazySourceActionsMenu = memo(function LazySourceActionsMenu({
  source,
  title,
  isArchived,
  hasGraph,
  collections,
  handlers,
}: LazySourceActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  const handleOpenChange = useCallback((next: boolean) => {
    if (next) setHasOpened(true);
    setOpen(next);
  }, []);

  const chunks = hasOpened ? sourceChunkCount(source) : 0;

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={`更多操作：${title}`}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      {hasOpened ? (
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => handlers.onOpen(source)}>
            <FileText className="h-3.5 w-3.5" />
            打开阅读与伴读
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handlers.onPeek(source.id)}>
            <Eye className="h-3.5 w-3.5" />
            资料速览
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handlers.onCustomize(source)}>
            <Palette className="h-3.5 w-3.5" />
            自定义标题与封面
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handlers.onDetach(source, title)}>
            <ExternalLink className="h-3.5 w-3.5" />
            拆出独立桌面窗口
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handlers.onOpenBoard(source.id)}>
            <GitBranch className="h-3.5 w-3.5" />
            {hasGraph ? "在白板中打开" : "前往线索白板"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handlers.onOpenGalaxy}>
            <Layers className="h-3.5 w-3.5" />
            在星图中查看
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handlers.onGenerateGraph(source)}>
            <Sparkles className="h-3.5 w-3.5" />
            生成线索脉络
          </DropdownMenuItem>
          {isTauriDesktop() ? (
            <DropdownMenuItem onSelect={() => handlers.onRevealFile(source)}>
              <FolderOpen className="h-3.5 w-3.5" />
              定位本地原件
            </DropdownMenuItem>
          ) : null}
          {source.latest_version_id ? (
            <DropdownMenuItem onSelect={() => handlers.onDownload(source)}>
              <Download className="h-3.5 w-3.5" />
              下载原件
            </DropdownMenuItem>
          ) : null}
          {collections.length > 0 ? (
            <>
              <DropdownMenuSeparator />
              {collections.map((col) => {
                const inCol = col.sourceIds.includes(source.id);
                return (
                  <DropdownMenuItem
                    key={col.id}
                    onSelect={() => handlers.onToggleCollection(col.id, source.id)}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: col.color }}
                    />
                    <span className="flex-1 truncate">{col.name}</span>
                    {inCol ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : null}
                  </DropdownMenuItem>
                );
              })}
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => handlers.onArchiveToggle(source)}>
            {isArchived ? (
              <ArchiveRestore className="h-3.5 w-3.5" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
            {isArchived ? "取消归档" : "归档资料"}
          </DropdownMenuItem>
          <DropdownMenuItem danger onSelect={() => handlers.onTrash({ id: source.id, title })}>
            <Trash2 className="h-3.5 w-3.5" />
            移入回收站
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="px-2.5 py-1.5 text-xs text-[var(--ink-muted)] tabular-nums flex items-center justify-between gap-3">
            <span>
              第 {source.version || 1} 版 · {chunks} 片段
            </span>
            <span>{indexStatusLabel(source.index_state?.status)}</span>
          </div>
        </DropdownMenuContent>
      ) : null}
    </DropdownMenu>
  );
});

function isKeyboardNavBlocked(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  ) {
    return true;
  }
  return Boolean(target.closest('[role="menu"], [role="menuitem"], [role="dialog"]'));
}

function measureContentOffsetTop(
  bodyEl: HTMLElement | null,
  scrollEl: HTMLElement | null,
): number {
  if (!bodyEl || !scrollEl) return 0;
  const bodyRect = bodyEl.getBoundingClientRect();
  const scrollRect = scrollEl.getBoundingClientRect();
  return Math.max(0, Math.round(bodyRect.top - scrollRect.top + scrollEl.scrollTop));
}

function useLibraryWindow({
  scrollContainerRef,
  bodyRef,
  totalItems,
  mode,
  offsetSignature,
  scrollSyncNonce,
}: {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  totalItems: number;
  mode: "list" | "grid";
  offsetSignature: string;
  scrollSyncNonce: number;
}) {
  const initialMetrics = useMemo(
    () => resolveInitialViewportMetrics(typeof window !== "undefined" ? window : null),
    [],
  );

  const [viewportHeight, setViewportHeight] = useState(initialMetrics.height);
  const [viewportWidth, setViewportWidth] = useState(initialMetrics.width);
  const [measuredRowHeight, setMeasuredRowHeight] = useState(DEFAULT_LIST_ROW_HEIGHT);
  const [contentOffsetTop, setContentOffsetTop] = useState(0);
  const [committedScrollTop, setCommittedScrollTop] = useState(
    () => scrollContainerRef.current?.scrollTop ?? 0,
  );

  const columns = mode === "grid" ? resolveGridColumnCount(viewportWidth) : 1;
  const itemHeight = mode === "grid" ? DEFAULT_GRID_CARD_HEIGHT : measuredRowHeight;
  const rowGap = mode === "grid" ? DEFAULT_GRID_ROW_GAP : DEFAULT_LIST_ROW_GAP;
  const overscanRows = mode === "grid" ? GRID_OVERSCAN_ROWS : LIST_OVERSCAN_ROWS;

  const range = useMemo(
    () =>
      computeWindowRange({
        totalItems,
        columns,
        itemHeight,
        rowGap,
        scrollTop: committedScrollTop,
        viewportHeight,
        contentOffsetTop,
        overscanRows,
      }),
    [
      totalItems,
      columns,
      itemHeight,
      rowGap,
      committedScrollTop,
      viewportHeight,
      contentOffsetTop,
      overscanRows,
    ],
  );

  const latestRef = useRef({
    committedScrollTop,
    totalItems,
    columns,
    itemHeight,
    rowGap,
    viewportHeight,
    contentOffsetTop,
    overscanRows,
    range,
  });
  latestRef.current = {
    committedScrollTop,
    totalItems,
    columns,
    itemHeight,
    rowGap,
    viewportHeight,
    contentOffsetTop,
    overscanRows,
    range,
  };

  const pendingFocusIndexRef = useRef<number | null>(null);

  // Measure content offset & sync current scrollTop synchronously when layout/restoration shifts
  useLayoutEffect(() => {
    const scrollEl = scrollContainerRef.current;
    const bodyEl = bodyRef.current;
    if (!scrollEl) return;

    const nextHeight = scrollEl.clientHeight;
    if (nextHeight > 0) {
      setViewportHeight((prev) => (Math.abs(prev - nextHeight) >= 2 ? nextHeight : prev));
    }
    if (typeof window !== "undefined" && window.innerWidth > 0) {
      const nextWidth = window.innerWidth;
      setViewportWidth((prev) => (prev === nextWidth ? prev : nextWidth));
    }
    if (bodyEl) {
      const nextOffset = measureContentOffsetTop(bodyEl, scrollEl);
      setContentOffsetTop((prev) => (Math.abs(prev - nextOffset) >= 2 ? nextOffset : prev));
    }
    const currentTop = scrollEl.scrollTop;
    setCommittedScrollTop((prev) => (Math.abs(prev - currentTop) >= 1 ? currentTop : prev));
  }, [scrollContainerRef, bodyRef, offsetSignature, mode, scrollSyncNonce]);

  // Passive rAF-coalesced scroll listener: only triggers React render when the mounted row range actually changes
  useEffect(() => {
    const scrollEl = scrollContainerRef.current;
    if (!scrollEl) return;

    let rafId = 0;
    const syncFromScroll = () => {
      rafId = 0;
      const top = scrollEl.scrollTop;
      const cur = latestRef.current;
      const candidate = computeWindowRange({
        totalItems: cur.totalItems,
        columns: cur.columns,
        itemHeight: cur.itemHeight,
        rowGap: cur.rowGap,
        scrollTop: top,
        viewportHeight: cur.viewportHeight,
        contentOffsetTop: cur.contentOffsetTop,
        overscanRows: cur.overscanRows,
      });
      if (!isSameWindowRange(candidate, cur.range)) {
        setCommittedScrollTop(top);
      }
    };

    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(syncFromScroll);
    };

    scrollEl.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scrollEl.removeEventListener("scroll", onScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [scrollContainerRef]);

  // A view switch replaces the rowgroup. Never measure a detached body.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const measure = () => {
      const scrollEl = scrollContainerRef.current;
      const bodyEl = bodyRef.current;
      if (!scrollEl || !bodyEl || scrollEl !== container) return;
      const nextHeight = scrollEl.clientHeight;
      if (nextHeight > 0) setViewportHeight(nextHeight);
      if (window.innerWidth > 0) setViewportWidth(window.innerWidth);
      const offset = measureContentOffsetTop(bodyEl, scrollEl);
      setContentOffsetTop((prev) => Math.abs(prev - offset) >= 2 ? offset : prev);
      // CSS fixes the row height. Read it only on layout changes, never
      // from a moving first row while the user is scrolling.
      if (mode === "list") {
        const row = bodyEl.querySelector<HTMLElement>("[data-source-index]");
        if (row) setMeasuredRowHeight(clampMeasuredRowHeight(row.offsetHeight));
      }
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(container);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [scrollContainerRef, bodyRef, mode]);

  const focusMountedIndex = useCallback(
    (index: number) => {
      const bodyEl = bodyRef.current;
      if (!bodyEl) return false;
      const slot = bodyEl.querySelector<HTMLElement>(`[data-source-index="${index}"]`);
      if (!slot) return false;
      if (mode === "grid") {
        const cardBtn = slot.querySelector<HTMLElement>('[role="button"]');
        (cardBtn ?? slot).focus({ preventScroll: true });
      } else {
        slot.focus({ preventScroll: true });
      }
      return true;
    },
    [bodyRef, mode],
  );

  // Fulfill deferred focus request once the newly scrolled window mounts the target item
  useLayoutEffect(() => {
    const pending = pendingFocusIndexRef.current;
    if (pending === null) return;
    if (pending >= totalItems || focusMountedIndex(pending)) {
      pendingFocusIndexRef.current = null;
    }
  }, [range.startIndex, range.endIndex, totalItems, focusMountedIndex]);

  const scrollToIndex = useCallback(
    (
      index: number,
      align: "nearest" | "start" | "center" = "nearest",
      options?: { focus?: boolean },
    ) => {
      const scrollEl = scrollContainerRef.current;
      const cur = latestRef.current;
      const nextOffset =
        bodyRef.current && scrollEl
          ? measureContentOffsetTop(bodyRef.current, scrollEl)
          : cur.contentOffsetTop;
      const nextScrollTop = computeScrollOffsetForIndex({
        index,
        totalItems: cur.totalItems,
        columns: cur.columns,
        itemHeight: cur.itemHeight,
        rowGap: cur.rowGap,
        contentOffsetTop: nextOffset,
        scrollTop: scrollEl?.scrollTop ?? cur.committedScrollTop,
        viewportHeight: scrollEl?.clientHeight || cur.viewportHeight,
        align,
      });

      if (options?.focus) {
        pendingFocusIndexRef.current = index;
      }

      if (scrollEl && Math.abs(scrollEl.scrollTop - nextScrollTop) >= 1) {
        scrollEl.scrollTop = nextScrollTop;
      }
      setCommittedScrollTop(nextScrollTop);

      if (options?.focus) {
        if (focusMountedIndex(index)) {
          pendingFocusIndexRef.current = null;
        }
      }
    },
    [scrollContainerRef, bodyRef, focusMountedIndex],
  );

  const pageRows = Math.max(1, Math.floor(viewportHeight / Math.max(1, range.rowStride)));

  return {
    range,
    columns,
    pageRows,
    scrollToIndex,
  };
}

type LibraryTableRowProps = {
  source: SourceSummary;
  index: number;
  totalItems: number;
  isSelected: boolean;
  isPeeked: boolean;
  isHighlighted: boolean;
  isBatchSelecting: boolean;
  hasGraph: boolean;
  readPct: number;
  exLibris?: ExLibrisEntry;
  annotationCount: number;
  itemSpaces: SourceCollection[];
  allCollections: readonly SourceCollection[];
  runningTask?: BackgroundTask;
  actionHandlers: SourceActionHandlers;
  onToggleSelect: (sourceId: string) => void;
  onFocusTask: (taskId: string) => void;
  onStampExLibris: (source: SourceSummary, title: string, annotationCount: number) => void;
  onContextMenu: (
    e: ReactMouseEvent,
    source: SourceSummary,
    title: string,
    isArchived: boolean,
  ) => void;
  onNavigateKey: (index: number, key: string) => boolean;
  rowRef?: (el: HTMLDivElement | null) => void;
};

const LibraryTableRow = memo(function LibraryTableRow({
  source,
  index,
  totalItems,
  isSelected,
  isPeeked,
  isHighlighted,
  isBatchSelecting,
  hasGraph,
  readPct,
  exLibris,
  annotationCount,
  itemSpaces,
  allCollections,
  runningTask,
  actionHandlers,
  onToggleSelect,
  onFocusTask,
  onStampExLibris,
  onContextMenu,
  onNavigateKey,
  rowRef,
}: LibraryTableRowProps) {
  const meta = getCachedSourceDisplayMeta(source);
  const title = resolveCachedSourceHeadline(source, meta);
  const isArchived = Boolean(source.archived_at);
  const primarySpace = itemSpaces[0] ?? null;
  const fallbackSubtitle = meta.folderName || meta.fileName;
  const isLastRow = index === totalItems - 1;

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isKeyboardNavBlocked(e.target)) return;

    if (onNavigateKey(index, e.key)) {
      e.preventDefault();
      return;
    }

    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (isBatchSelecting) onToggleSelect(source.id);
      else actionHandlers.onOpen(source);
    } else if (e.key === " ") {
      e.preventDefault();
      onToggleSelect(source.id);
    }
  };

  return (
    <div
      ref={rowRef}
      role="row"
      tabIndex={0}
      aria-rowindex={index + 2}
      aria-selected={isSelected}
      data-source-id={source.id}
      data-source-index={index}
      data-last-row={isLastRow ? "true" : undefined}
      data-selected={isSelected ? "true" : undefined}
      data-peeked={isPeeked ? "true" : undefined}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-knownexus-source-id", source.id);
        e.dataTransfer.setData("application/x-knownexus-source-title", title);
        e.dataTransfer.setData("application/x-knownexus-source-format", meta.format);
        e.dataTransfer.setData("text/plain", source.id);
        e.dataTransfer.effectAllowed = "link";
      }}
      onClick={() =>
        isBatchSelecting ? onToggleSelect(source.id) : actionHandlers.onPeek(source.id)
      }
      onDoubleClick={() => actionHandlers.onOpen(source)}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => onContextMenu(e, source, title, isArchived)}
      className={cn("kn-minimal-row group", isHighlighted && "v2-source-highlighted")}
    >
      {/* Column 1: Checkbox + Folded-Corner Paper Icon + Bold Title + Quiet 1-Line Subtitle */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          role="checkbox"
          aria-checked={isSelected}
          aria-label={`选择 ${title}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(source.id);
          }}
          className="kn-lib-checkbox"
        >
          {isSelected ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
        </button>

        <FormatPaperIcon format={meta.format} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                actionHandlers.onOpen(source);
              }}
              className="kn-lib-row-title truncate"
            >
              {title}
            </button>
            {isArchived ? (
              <span className="text-xs text-[var(--ink-muted)] shrink-0">已归档</span>
            ) : null}
            {runningTask ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusTask(runningTask.id);
                }}
                className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium tabular-nums shrink-0"
              >
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                {Math.round(runningTask.progress ?? 0)}%
              </button>
            ) : null}
          </div>
          {primarySpace ? (
            <div className="kn-lib-row-sub flex items-center gap-1.5 min-w-0">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: primarySpace.color }}
              />
              <span className="truncate">{primarySpace.name}</span>
            </div>
          ) : fallbackSubtitle ? (
            <p className="kn-lib-row-sub truncate">{fallbackSubtitle}</p>
          ) : null}
        </div>
      </div>

      {/* Column 2: Clean 3-State Reading Status */}
      <div className="kn-minimal-col-hide-sm">
        <ReadingStatusBadge readPct={readPct} stamped={Boolean(exLibris)} />
      </div>

      {/* Column 3: Human Relative Timestamp */}
      <span className="kn-minimal-col-hide-sm text-xs text-[var(--ink-muted)] tabular-nums truncate">
        {formatHumanRelativeTime(source.captured_at)}
      </span>

      {/* Column 4: Wax-Glass Ex-Libris Seal / Hover Quick-Stamp + Overflow Menu */}
      <div
        className="flex items-center justify-end gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {exLibris ? (
          <ExLibrisSeal
            size="icon"
            reflection={exLibris.reflection}
            stampedAt={exLibris.stampedAt}
            onClick={() => actionHandlers.onPeek(source.id)}
          />
        ) : (
          <SimpleTooltip label="一键落藏书印">
            <button
              type="button"
              aria-label={`为《${title}》落藏书印`}
              onClick={() => onStampExLibris(source, title, annotationCount)}
              className="kn-lib-stamp-ghost opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            >
              <Stamp className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>
        )}
        <LazySourceActionsMenu
          source={source}
          title={title}
          isArchived={isArchived}
          hasGraph={hasGraph}
          collections={allCollections}
          handlers={actionHandlers}
        />
      </div>
    </div>
  );
});

type LibraryGridCardProps = {
  source: SourceSummary;
  index: number;
  isSelected: boolean;
  isHighlighted: boolean;
  isBatchSelecting: boolean;
  hasGraph: boolean;
  coverOverride?: SourceCoverOverride;
  exLibris?: ExLibrisEntry;
  readPct: number;
  graphCount: number;
  annotationCount: number;
  itemSpaces: SourceCollection[];
  allCollections: readonly SourceCollection[];
  runningTask?: BackgroundTask;
  actionHandlers: SourceActionHandlers;
  onToggleSelect: (sourceId: string) => void;
  onFocusTask: (taskId: string) => void;
  onContextMenu: (
    e: ReactMouseEvent,
    source: SourceSummary,
    title: string,
    isArchived: boolean,
  ) => void;
  onNavigateKey: (index: number, key: string) => boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
};

const LibraryGridCard = memo(function LibraryGridCard({
  source,
  index,
  isSelected,
  isHighlighted,
  isBatchSelecting,
  hasGraph,
  coverOverride,
  exLibris,
  readPct,
  graphCount,
  annotationCount,
  itemSpaces,
  allCollections,
  runningTask,
  actionHandlers,
  onToggleSelect,
  onFocusTask,
  onContextMenu,
  onNavigateKey,
  cardRef,
}: LibraryGridCardProps) {
  const meta = getCachedSourceDisplayMeta(source);
  const title = cleanDisplayTitle(source.title || source.source_name);
  const isArchived = Boolean(source.archived_at);

  const handleOpen = useCallback(() => {
    actionHandlers.onOpen(source);
  }, [actionHandlers, source]);

  const handleToggle = useCallback(() => {
    onToggleSelect(source.id);
  }, [onToggleSelect, source.id]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isKeyboardNavBlocked(e.target)) return;
    if (onNavigateKey(index, e.key)) {
      e.preventDefault();
    }
  };

  return (
    <div
      ref={cardRef}
      data-source-id={source.id}
      data-source-index={index}
      className={cn("kn-lib-grid-card-slot", isHighlighted && "v2-source-highlighted")}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => onContextMenu(e, source, title, isArchived)}
    >
      <BookCoverCard
        source={source}
        title={title}
        displayMeta={meta}
        coverOverride={coverOverride}
        exLibris={exLibris}
        readPct={readPct}
        graphCount={graphCount}
        annotationCount={annotationCount}
        collections={itemSpaces}
        runningTask={runningTask}
        selectionMode={isBatchSelecting}
        selected={isSelected}
        onOpen={handleOpen}
        onToggleSelect={handleToggle}
        onFocusTask={onFocusTask}
        actionsSlot={
          <LazySourceActionsMenu
            source={source}
            title={title}
            isArchived={isArchived}
            hasGraph={hasGraph}
            collections={allCollections}
            handlers={actionHandlers}
          />
        }
      />
    </div>
  );
});

export type LibrarySourceCollectionProps = {
  mode: "list" | "grid";
  items: SourceSummary[];
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  offsetSignature: string;
  scrollSyncNonce: number;
  highlightTargetId: string | null;
  highlightRequestToken: string;
  onHighlightReady: (sourceId: string) => void;
  flashHighlightId: string | null;
  selectedIdSet: ReadonlySet<string>;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAllVisible: () => void;
  isBatchSelecting: boolean;
  peekId: string | null;
  readingProgress: Record<string, number>;
  exLibrisBySource: Record<string, ExLibrisEntry>;
  sourceCoversById: Record<string, SourceCoverOverride>;
  collections: readonly SourceCollection[];
  collectionsBySourceId: ReadonlyMap<string, SourceCollection[]>;
  activeTaskBySource: ReadonlyMap<string, BackgroundTask>;
  graphIdBySource: ReadonlyMap<string, string>;
  graphCountBySource: ReadonlyMap<string, number>;
  annotationCountBySource: ReadonlyMap<string, number>;
  actionHandlers: SourceActionHandlers;
  onToggleSelect: (sourceId: string) => void;
  onFocusTask: (taskId: string) => void;
  onStampExLibris: (source: SourceSummary, title: string, annotationCount: number) => void;
  onContextMenu: (
    e: ReactMouseEvent,
    source: SourceSummary,
    title: string,
    isArchived: boolean,
  ) => void;
  getFlipRef?: (key: string) => (el: HTMLDivElement | null) => void;
};

/**
 * Windowed List & Responsive Grid renderer for LibraryPage.
 * Keeps initial & steady-state DOM mount count O(viewport) while preserving
 * single-container scrolling, scroll restoration, pagination, batch selection,
 * keyboard navigation, deep-link `?highlight=` scrolling, and original visuals.
 */
export function LibrarySourceCollection({
  mode,
  items,
  scrollContainerRef,
  offsetSignature,
  scrollSyncNonce,
  highlightTargetId,
  highlightRequestToken,
  onHighlightReady,
  flashHighlightId,
  selectedIdSet,
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAllVisible,
  isBatchSelecting,
  peekId,
  readingProgress,
  exLibrisBySource,
  sourceCoversById,
  collections,
  collectionsBySourceId,
  activeTaskBySource,
  graphIdBySource,
  graphCountBySource,
  annotationCountBySource,
  actionHandlers,
  onToggleSelect,
  onFocusTask,
  onStampExLibris,
  onContextMenu,
  getFlipRef,
}: LibrarySourceCollectionProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const handledHighlightTokenRef = useRef("");

  const { range, columns, pageRows, scrollToIndex } = useLibraryWindow({
    scrollContainerRef,
    bodyRef,
    totalItems: items.length,
    mode,
    offsetSignature,
    scrollSyncNonce,
  });

  const useFlip = Boolean(getFlipRef && shouldUseFlipReflow(items.length, range.isWindowed));

  // Ensure deep-linked `?highlight=<id>` scrolls into the active window even if initially unmounted
  useEffect(() => {
    if (!highlightTargetId || !highlightRequestToken) {
      handledHighlightTokenRef.current = "";
      return;
    }
    if (handledHighlightTokenRef.current === highlightRequestToken) return;
    const targetIndex = items.findIndex((item) => item.id === highlightTargetId);
    if (targetIndex < 0) return;

    handledHighlightTokenRef.current = highlightRequestToken;
    scrollToIndex(targetIndex, "center");
    onHighlightReady(highlightTargetId);

    const rafId = window.requestAnimationFrame(() => {
      const node = bodyRef.current?.querySelector<HTMLElement>(
        `[data-source-index="${targetIndex}"]`,
      );
      if (node) scrollIntoViewSafe(node, { block: "center" });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [highlightTargetId, highlightRequestToken, items, scrollToIndex, onHighlightReady]);

  const handleNavigateKey = useCallback(
    (currentIndex: number, key: string): boolean => {
      const nextIndex = computeNextKeyboardIndex({
        currentIndex,
        key,
        totalItems: items.length,
        columns,
        pageRows,
      });
      if (nextIndex === null) return false;
      if (nextIndex !== currentIndex) {
        scrollToIndex(nextIndex, "nearest", { focus: true });
      }
      return true;
    },
    [items.length, columns, pageRows, scrollToIndex],
  );

  const visibleSlice = items.slice(range.startIndex, range.endIndex);

  if (mode === "grid") {
    return (
      <div
        ref={bodyRef}
        data-windowed={range.isWindowed ? "true" : undefined}
        data-total-items={items.length}
        data-rendered-items={visibleSlice.length}
        className="kn-lib-virtual-grid-host"
      >
        {range.topSpacerHeight > 0 ? (
          <div
            aria-hidden="true"
            className="kn-lib-virtual-spacer"
            style={{ height: range.topSpacerHeight }}
          />
        ) : null}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {visibleSlice.map((source, offset) => {
            const index = range.startIndex + offset;
            const gCount =
              typeof source.graph_count === "number"
                ? source.graph_count
                : (graphCountBySource.get(source.id) ?? 0);
            const flipRef = useFlip && getFlipRef ? getFlipRef(`grid:${source.id}`) : undefined;
            return (
              <LibraryGridCard
                key={source.id}
                source={source}
                index={index}
                isSelected={selectedIdSet.has(source.id)}
                isHighlighted={flashHighlightId === source.id}
                isBatchSelecting={isBatchSelecting}
                hasGraph={graphIdBySource.has(source.id)}
                coverOverride={sourceCoversById[source.id]}
                exLibris={exLibrisBySource[source.id]}
                readPct={readingProgress[source.id] ?? 0}
                graphCount={gCount}
                annotationCount={annotationCountBySource.get(source.id) ?? 0}
                itemSpaces={collectionsBySourceId.get(source.id) ?? EMPTY_COLLECTIONS}
                allCollections={collections}
                runningTask={activeTaskBySource.get(source.id)}
                actionHandlers={actionHandlers}
                onToggleSelect={onToggleSelect}
                onFocusTask={onFocusTask}
                onContextMenu={onContextMenu}
                onNavigateKey={handleNavigateKey}
                cardRef={flipRef}
              />
            );
          })}
        </div>

        {range.bottomSpacerHeight > 0 ? (
          <div
            aria-hidden="true"
            className="kn-lib-virtual-spacer"
            style={{ height: range.bottomSpacerHeight }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="kn-minimal-table-wrap kn-lib-table"
      role="table"
      aria-label="资料列表"
      aria-rowcount={items.length + 1}
      data-selecting={isBatchSelecting ? "true" : undefined}
      data-windowed={range.isWindowed ? "true" : undefined}
      data-total-items={items.length}
      data-rendered-items={visibleSlice.length}
    >
      <div className="kn-minimal-table-head" role="row" aria-rowindex={1}>
        <div className="flex items-center gap-3 min-w-0" role="columnheader">
          <button
            type="button"
            role="checkbox"
            aria-checked={
              allVisibleSelected ? true : someVisibleSelected ? "mixed" : false
            }
            aria-label={allVisibleSelected ? "取消全选当前列表" : "全选当前列表"}
            onClick={onToggleSelectAllVisible}
            className="kn-lib-checkbox"
          >
            {allVisibleSelected ? (
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            ) : someVisibleSelected ? (
              <Minus className="h-2.5 w-2.5" strokeWidth={3} />
            ) : null}
          </button>
          <span>名称</span>
        </div>
        <span className="kn-minimal-col-hide-sm" role="columnheader">
          阅读状态
        </span>
        <span className="kn-minimal-col-hide-sm" role="columnheader">
          更新时间
        </span>
        <span aria-hidden="true" />
      </div>

      <div ref={bodyRef} role="rowgroup">
        {range.topSpacerHeight > 0 ? (
          <div
            aria-hidden="true"
            className="kn-lib-virtual-spacer"
            style={{ height: range.topSpacerHeight }}
          />
        ) : null}

        <div className="kn-lib-virtual-rows">
          {visibleSlice.map((source, offset) => {
            const index = range.startIndex + offset;
            const flipRef = useFlip && getFlipRef ? getFlipRef(`list:${source.id}`) : undefined;
            return (
              <LibraryTableRow
                key={source.id}
                source={source}
                index={index}
                totalItems={items.length}
                isSelected={selectedIdSet.has(source.id)}
                isPeeked={peekId === source.id}
                isHighlighted={flashHighlightId === source.id}
                isBatchSelecting={isBatchSelecting}
                hasGraph={graphIdBySource.has(source.id)}
                readPct={readingProgress[source.id] ?? 0}
                exLibris={exLibrisBySource[source.id]}
                annotationCount={annotationCountBySource.get(source.id) ?? 0}
                itemSpaces={collectionsBySourceId.get(source.id) ?? EMPTY_COLLECTIONS}
                allCollections={collections}
                runningTask={activeTaskBySource.get(source.id)}
                actionHandlers={actionHandlers}
                onToggleSelect={onToggleSelect}
                onFocusTask={onFocusTask}
                onStampExLibris={onStampExLibris}
                onContextMenu={onContextMenu}
                onNavigateKey={handleNavigateKey}
                rowRef={flipRef}
              />
            );
          })}
        </div>

        {range.bottomSpacerHeight > 0 ? (
          <div
            aria-hidden="true"
            className="kn-lib-virtual-spacer"
            style={{ height: range.bottomSpacerHeight }}
          />
        ) : null}
      </div>
    </div>
  );
}
