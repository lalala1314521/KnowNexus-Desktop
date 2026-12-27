import { useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ArrowUpDown,
  CheckSquare,
  ChevronRight,
  Folder,
  FolderPlus,
  Inbox,
  LayoutGrid,
  List as ListIcon,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { LiquidTeardropMenu, type TeardropMenuItem } from "../../components/tactile";
import { AssociativeGlyph } from "../../components/ui/AssociativeGlyphs";
import { Button } from "../../components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { Switch } from "../../components/ui/Switch";
import { AnimatedTabs, type AnimatedTabItem } from "../../components/ui/Tabs";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import type { ReadingFlowKey } from "../../lib/studioLogic";
import type { SourceCollection } from "../../stores/uiStore";

export type LibrarySpaceTab = "all" | "collections" | "serendipity";
export type LibraryGroupMode = "folder" | "date";
export type LibrarySortKey = "recent" | "title" | "progress";
export type LibraryReadingFilter = ReadingFlowKey | "stamped";

export const READING_FLOW_TABS: ReadonlyArray<{
  key: LibraryReadingFilter;
  label: string;
}> = [
  { key: "all", label: "全部" },
  { key: "inbox", label: "未读" },
  { key: "reading", label: "在读" },
  { key: "settled", label: "已沉淀" },
  { key: "stamped", label: "已落印" },
];

export const SORT_OPTIONS: ReadonlyArray<{ key: LibrarySortKey; label: string }> = [
  { key: "recent", label: "最近更新" },
  { key: "title", label: "标题 A-Z" },
  { key: "progress", label: "阅读进度" },
];

export type LibraryToolbarProps = {
  scrolled: boolean;
  activeSpace: LibrarySpaceTab;
  onSpaceChange: (tab: LibrarySpaceTab) => void;
  totalSourceCount: number;
  filteredCount: number;
  visibleCount: number;
  collectionCount: number;
  archivedCount: number;
  activeCollection: SourceCollection | null;
  inDrilledFolder: boolean;
  currentFolderName: string;
  onExitFolder: () => void;
  query: string;
  onQueryChange: (next: string) => void;
  onGlobalSearch: (q: string) => void;
  filterPopoverOpen: boolean;
  onFilterPopoverOpenChange: (open: boolean) => void;
  activeFilterCount: number;
  readingFlow: LibraryReadingFilter;
  onReadingFlowChange: (flow: LibraryReadingFilter) => void;
  flowCounts: Record<LibraryReadingFilter, number>;
  typeFilters: readonly string[];
  activeType: string;
  onTypeChange: (type: string) => void;
  archivedOnly: boolean;
  onToggleArchivedOnly: () => void;
  onResetFilters: () => void;
  libraryView: "list" | "grid";
  onLibraryViewChange: (view: "list" | "grid") => void;
  groupBy: LibraryGroupMode;
  onGroupByChange: (mode: LibraryGroupMode) => void;
  sortBy: LibrarySortKey;
  onSortByChange: (sort: LibrarySortKey) => void;
  isBatchSelecting: boolean;
  onToggleBatchSelect: () => void;
  onNewSpace: () => void;
  onImportOpen: () => void;
  onOrganize: () => void;
  onRefresh: () => void;
  isFetching: boolean;
};

/**
 * Apple Finder macOS Tahoe 26 single-row unified toolbar for LibraryPage:
 * - Left: page title or interactive folder/space breadcrumb with quiet item count.
 * - Center: single refractive `AnimatedTabs` (全部资料 / 专题空间 / 随机重温).
 * - Right: compact search capsule → `.v2-toolbar-group` (Filter Popover w/ native Switch +
 *   single List/Grid toggle + Refresh) → primary `+ 放入资料` → trailing `LiquidTeardropMenu` (`align="right"`).
 */
export function LibraryToolbar({
  scrolled,
  activeSpace,
  onSpaceChange,
  totalSourceCount,
  filteredCount,
  visibleCount,
  collectionCount,
  archivedCount,
  activeCollection,
  inDrilledFolder,
  currentFolderName,
  onExitFolder,
  query,
  onQueryChange,
  onGlobalSearch,
  filterPopoverOpen,
  onFilterPopoverOpenChange,
  activeFilterCount,
  readingFlow,
  onReadingFlowChange,
  flowCounts,
  typeFilters,
  activeType,
  onTypeChange,
  archivedOnly,
  onToggleArchivedOnly,
  onResetFilters,
  libraryView,
  onLibraryViewChange,
  groupBy,
  onGroupByChange,
  sortBy,
  onSortByChange,
  isBatchSelecting,
  onToggleBatchSelect,
  onNewSpace,
  onImportOpen,
  onOrganize,
  onRefresh,
  isFetching,
}: LibraryToolbarProps) {
  const [searchExpanded, setSearchExpanded] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const spaceTabItems = useMemo<ReadonlyArray<AnimatedTabItem<LibrarySpaceTab>>>(
    () => [
      {
        value: "all",
        label: "全部资料",
        icon: <AssociativeGlyph kind="library" active={activeSpace === "all"} />,
        badge: (
          <span className="hidden xl:inline text-xs text-[var(--ink-muted)] tabular-nums">
            {totalSourceCount}
          </span>
        ),
      },
      {
        value: "collections",
        label: "专题空间",
        icon: <AssociativeGlyph kind="topic" active={activeSpace === "collections"} />,
        badge: (
          <span className="hidden xl:inline text-xs text-[var(--ink-muted)] tabular-nums">
            {collectionCount}
          </span>
        ),
      },
      {
        value: "serendipity",
        label: "随机重温",
        icon: <AssociativeGlyph kind="serendipity" active={activeSpace === "serendipity"} />,
      },
    ],
    [activeSpace, totalSourceCount, collectionCount],
  );

  const teardropItems = useMemo<readonly TeardropMenuItem[]>(() => {
    if (activeSpace === "collections") {
      return [
        {
          id: "new-space",
          label: "新建专题空间",
          icon: <FolderPlus className="h-4 w-4" />,
          onSelect: onNewSpace,
        },
        {
          id: "refresh-spaces",
          label: "刷新资料库",
          icon: <RefreshCw className="h-4 w-4" />,
          onSelect: onRefresh,
        },
      ];
    }

    if (activeSpace === "serendipity") {
      return [
        {
          id: "back-all-sources",
          label: "查看全部资料",
          icon: <Folder className="h-4 w-4" />,
          onSelect: () => onSpaceChange("all"),
        },
        {
          id: "new-space",
          label: "新建专题空间",
          icon: <FolderPlus className="h-4 w-4" />,
          onSelect: onNewSpace,
        },
      ];
    }

    return [
      {
        id: "group",
        label: "分组模式",
        icon: <Folder className="h-4 w-4" />,
        children: [
          { value: "folder", label: "目录优先", selected: groupBy === "folder" },
          { value: "date", label: "按时间平铺", selected: groupBy === "date" },
        ],
        onSubSelect: (val) => {
          onGroupByChange(val === "date" ? "date" : "folder");
        },
      },
      {
        id: "sort",
        label: "排序方式",
        icon: <ArrowUpDown className="h-4 w-4" />,
        children: SORT_OPTIONS.map((opt) => ({
          value: opt.key,
          label: opt.label,
          selected: sortBy === opt.key,
        })),
        onSubSelect: (val) => {
          if (val === "recent" || val === "title" || val === "progress") {
            onSortByChange(val);
          }
        },
      },
      { id: "sep-lib-org", divider: true },
      {
        id: "batch-select",
        label: isBatchSelecting ? "退出批量选择" : "批量选择",
        icon: <CheckSquare className="h-4 w-4" />,
        onSelect: onToggleBatchSelect,
      },
      {
        id: "archived",
        label: archivedOnly ? "返回在库资料" : "仅看归档",
        icon: <Archive className="h-4 w-4" />,
        onSelect: onToggleArchivedOnly,
      },
      { id: "sep-lib-create", divider: true },
      {
        id: "new-space",
        label: "新建专题空间",
        icon: <FolderPlus className="h-4 w-4" />,
        onSelect: onNewSpace,
      },
    ];
  }, [
    activeSpace,
    archivedOnly,
    groupBy,
    isBatchSelecting,
    onGroupByChange,
    onNewSpace,
    onRefresh,
    onSortByChange,
    onSpaceChange,
    onToggleArchivedOnly,
    onToggleBatchSelect,
    sortBy,
  ]);

  const headerTitle =
    activeSpace === "all" && inDrilledFolder
      ? currentFolderName
      : activeSpace === "all" && activeCollection
        ? activeCollection.name
        : "资料库";

  const headerSubtitle =
    activeSpace === "all"
      ? inDrilledFolder
        ? `${visibleCount} 份`
        : archivedOnly && !activeCollection
          ? `已归档 · ${filteredCount} 份`
          : `${filteredCount} 份`
      : activeSpace === "collections"
        ? `${collectionCount} 个空间`
        : "随机重温";

  const headerBreadcrumbs =
    activeSpace === "all" && !inDrilledFolder && activeCollection
      ? [{ label: "资料库", to: "/sources" }, { label: activeCollection.name }]
      : undefined;

  const headerLeading =
    activeSpace === "all" && inDrilledFolder ? (
      <nav aria-label="目录面包屑" className="inline-flex items-center gap-1 min-w-0">
        <SimpleTooltip label="返回根目录">
          <button
            type="button"
            onClick={onExitFolder}
            aria-label="返回根目录"
            className="h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors v2-pressable shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </SimpleTooltip>
        <button
          type="button"
          onClick={onExitFolder}
          className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors truncate max-w-28"
        >
          {activeCollection ? activeCollection.name : "资料库"}
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
      </nav>
    ) : undefined;

  const openSearchCapsule = () => {
    setSearchExpanded(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  return (
    <>
      <DesktopPageHeader
        scrolled={scrolled}
        title={headerTitle}
        subtitle={headerSubtitle}
        breadcrumbs={headerBreadcrumbs}
        leading={headerLeading}
        center={
          <AnimatedTabs<LibrarySpaceTab>
            value={activeSpace}
            onValueChange={onSpaceChange}
            items={spaceTabItems}
            ariaLabel="资料库视角"
          />
        }
        actions={
          <div className="flex items-center gap-2">
            {/* 1. Lightweight Inline / Expandable Search Capsule */}
            {activeSpace === "all" ? (
              <div
                className={cn(
                  "kn-lib-search-wrap",
                  (searchExpanded || Boolean(query)) && "is-expanded",
                )}
              >
                <SimpleTooltip label="筛选资料" disabled={searchExpanded || Boolean(query)}>
                  <button
                    type="button"
                    aria-label="展开筛选搜索"
                    aria-expanded={searchExpanded || Boolean(query)}
                    onClick={openSearchCapsule}
                    className="kn-lib-search-trigger v2-pressable"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </SimpleTooltip>
                <label className="kn-lib-search-pill">
                  <Search
                    className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    value={query}
                    onChange={(e) => onQueryChange(e.target.value)}
                    onBlur={() => {
                      if (!query.trim()) setSearchExpanded(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing && query.trim()) {
                        e.preventDefault();
                        onGlobalSearch(query.trim());
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        if (query) {
                          onQueryChange("");
                        } else {
                          setSearchExpanded(false);
                          searchInputRef.current?.blur();
                        }
                      }
                    }}
                    placeholder="筛选标题 / 回车检索…"
                    aria-label="搜索筛选资料"
                    className="kn-lib-search-input"
                  />
                  {query ? (
                    <button
                      type="button"
                      aria-label="清空搜索"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onQueryChange("")}
                      className="shrink-0 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </label>
              </div>
            ) : null}

            {/* 视图与筛选 */}
            <div className="v2-toolbar-group" role="group" aria-label="视图与筛选">
              {activeSpace === "all" ? (
                <>
                  <Popover open={filterPopoverOpen} onOpenChange={onFilterPopoverOpenChange}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        title="筛选条件"
                        aria-label="打开筛选条件"
                        data-filtered={activeFilterCount > 0 ? "true" : undefined}
                        className="kn-lib-tool-btn kn-lib-tool-btn--label v2-pressable"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="kn-lib-action-label">筛选</span>
                        {activeFilterCount > 0 ? (
                          <span className="kn-lib-filter-badge">{activeFilterCount}</span>
                        ) : null}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="end" sideOffset={8} className="w-80 p-3.5 rounded-2xl space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)]">
                          筛选条件
                        </span>
                        {activeFilterCount > 0 ? (
                          <button
                            type="button"
                            onClick={onResetFilters}
                            className="text-xs font-medium text-[var(--accent)] hover:underline"
                          >
                            重置筛选
                          </button>
                        ) : null}
                      </div>

                      {/* Reading Status */}
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-[var(--ink-muted)]">阅读状态</p>
                        <div className="flex flex-wrap gap-1.5">
                          {READING_FLOW_TABS.map((tab) => {
                            const active = readingFlow === tab.key;
                            return (
                              <button
                                key={tab.key}
                                type="button"
                                data-active={active ? "true" : undefined}
                                onClick={() => onReadingFlowChange(tab.key)}
                                className="kn-filter-chip"
                              >
                                <span>{tab.label}</span>
                                <span className="kn-filter-chip-count">{flowCounts[tab.key]}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* File Format */}
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-[var(--ink-muted)]">资料格式</p>
                        <div className="flex flex-wrap gap-1.5">
                          {typeFilters.map((fmt) => {
                            const active = activeType === fmt;
                            return (
                              <button
                                key={fmt}
                                type="button"
                                data-active={active ? "true" : undefined}
                                onClick={() => onTypeChange(fmt)}
                                className="kn-filter-chip"
                              >
                                {fmt}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Archived Only Switch (Native iOS/macOS Tahoe Liquid Glass Switch) */}
                      <div className="pt-2.5 border-t border-[var(--border-default)] flex items-center justify-between gap-3">
                        <label
                          htmlFor="library-filter-archived-switch"
                          className="flex items-center gap-1.5 text-xs text-[var(--ink-primary)] cursor-pointer select-none"
                        >
                          <Archive className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>仅显示已归档</span>
                          {archivedCount > 0 ? (
                            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                              ({archivedCount})
                            </span>
                          ) : null}
                        </label>
                        <Switch
                          id="library-filter-archived-switch"
                          checked={archivedOnly}
                          onCheckedChange={(checked) => {
                            if (checked !== archivedOnly) onToggleArchivedOnly();
                          }}
                          aria-label="仅显示已归档"
                        />
                      </div>
                    </PopoverContent>
                  </Popover>

                  <span className="kn-lib-group-sep" aria-hidden="true" />

                  <div role="group" aria-label="视图切换" className="inline-flex items-center gap-0.5">
                    <SimpleTooltip label="列表视图">
                      <button
                        type="button"
                        aria-label="列表视图"
                        aria-pressed={libraryView === "list"}
                        data-active={libraryView === "list" ? "true" : undefined}
                        onClick={() => onLibraryViewChange("list")}
                        className="kn-lib-tool-btn kn-lib-tool-btn--icon v2-pressable"
                      >
                        <ListIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </SimpleTooltip>
                    <SimpleTooltip label="封面网格">
                      <button
                        type="button"
                        aria-label="封面网格"
                        aria-pressed={libraryView === "grid"}
                        data-active={libraryView === "grid" ? "true" : undefined}
                        onClick={() => onLibraryViewChange("grid")}
                        className="kn-lib-tool-btn kn-lib-tool-btn--icon v2-pressable"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </SimpleTooltip>
                  </div>

                  <span className="kn-lib-group-sep" aria-hidden="true" />
                </>
              ) : null}

              <SimpleTooltip label="整理提案箱">
                <button
                  type="button"
                  aria-label="整理提案箱"
                  onClick={onOrganize}
                  className="kn-lib-tool-btn kn-lib-tool-btn--icon v2-pressable"
                >
                  <Inbox className="h-4 w-4" aria-hidden="true" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="刷新资料库">
                <button
                  type="button"
                  aria-label="刷新"
                  onClick={onRefresh}
                  disabled={isFetching}
                  className="kn-lib-tool-btn kn-lib-tool-btn--icon v2-pressable"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
                    aria-hidden="true"
                  />
                </button>
              </SimpleTooltip>
            </div>

            {/* 3. Primary Action Capsule */}
            <Button size="sm" variant="primary" aria-label="放入资料" title="放入资料" onClick={onImportOpen}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="kn-lib-action-label">放入资料</span>
            </Button>

            {/* 4. Trailing Edge 2D SDF Liquid Teardrop Menu (expands cleanly into right whitespace) */}
            <LiquidTeardropMenu
              groupKey="library-header"
              align="right"
              ariaLabel="组织与更多操作"
              icon={<MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
              triggerClassName="text-[var(--ink-primary)]"
              items={teardropItems}
            />
          </div>
        }
      />
    </>
  );
}

export type LibraryContextStripProps = {
  inDrilledFolder: boolean;
  currentFolderName: string;
  folderFullPath?: string;
  folderItemCount: number;
  onAskCurrentFolder: () => void;
  activeCollection: SourceCollection | null;
  onClearCollection: () => void;
  readingFlow: LibraryReadingFilter;
  onClearReadingFlow: () => void;
  activeType: string;
  onClearType: () => void;
  tagParam: string;
  onClearTag: () => void;
  archivedOnly: boolean;
  onClearArchived: () => void;
  totalOverviewSources?: number;
  batchSelectEmpty: boolean;
  onSelectAllVisible: () => void;
  onExitBatchSelect: () => void;
  onResetAll: () => void;
};

/**
 * Featherweight borderless contextual status strip rendered only when a folder,
 * collection, active filter pill, or empty batch-selection mode is active.
 */
export function LibraryContextStrip({
  inDrilledFolder,
  currentFolderName,
  folderFullPath,
  folderItemCount,
  onAskCurrentFolder,
  activeCollection,
  onClearCollection,
  readingFlow,
  onClearReadingFlow,
  activeType,
  onClearType,
  tagParam,
  onClearTag,
  archivedOnly,
  onClearArchived,
  totalOverviewSources,
  batchSelectEmpty,
  onSelectAllVisible,
  onExitBatchSelect,
  onResetAll,
}: LibraryContextStripProps) {
  const readingFlowLabel =
    readingFlow !== "all"
      ? (READING_FLOW_TABS.find((t) => t.key === readingFlow)?.label ?? readingFlow)
      : null;

  const activeFilterChips =
    (readingFlowLabel ? 1 : 0) +
    (activeType !== "全部" ? 1 : 0) +
    (tagParam ? 1 : 0) +
    (archivedOnly ? 1 : 0);

  const hasContent =
    inDrilledFolder ||
    Boolean(activeCollection) ||
    activeFilterChips > 0 ||
    batchSelectEmpty;

  if (!hasContent) return null;

  return (
    <div className="kn-lib-context-strip" role="region" aria-label="当前视图状态">
      {inDrilledFolder && folderFullPath && folderFullPath !== currentFolderName ? (
        <span
          title={folderFullPath}
          className="text-xs text-[var(--ink-muted)] truncate max-w-72"
        >
          {folderFullPath}
        </span>
      ) : null}

      {inDrilledFolder && folderItemCount > 0 ? (
        <button
          type="button"
          onClick={onAskCurrentFolder}
          className="kn-lib-context-chip v2-pressable cursor-pointer hover:opacity-90"
          data-tone="accent"
        >
          <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>本目录联读</span>
        </button>
      ) : null}

      {activeCollection ? (
        <span className="kn-lib-context-chip" data-tone="accent">
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: activeCollection.color }}
          />
          <span className="max-w-36 truncate">{activeCollection.name}</span>
          <button
            type="button"
            aria-label="退出专题空间"
            onClick={onClearCollection}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {readingFlowLabel ? (
        <span className="kn-lib-context-chip">
          <span>状态：{readingFlowLabel}</span>
          <button
            type="button"
            aria-label="清除阅读状态筛选"
            onClick={onClearReadingFlow}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {activeType !== "全部" ? (
        <span className="kn-lib-context-chip">
          <span>格式：{activeType}</span>
          <button
            type="button"
            aria-label="清除格式筛选"
            onClick={onClearType}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {tagParam ? (
        <span className="kn-lib-context-chip">
          <span>#{tagParam}</span>
          <button
            type="button"
            aria-label="清除标签筛选"
            onClick={onClearTag}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {archivedOnly ? (
        <span className="kn-lib-context-chip">
          <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>仅已归档</span>
          <button
            type="button"
            aria-label="退出已归档筛选"
            onClick={onClearArchived}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {batchSelectEmpty ? (
        <span className="kn-lib-context-chip" data-tone="accent">
          <CheckSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>批量选择中 · 点击资料勾选</span>
          <button
            type="button"
            onClick={onSelectAllVisible}
            className="text-xs font-semibold hover:underline ml-1"
          >
            全选
          </button>
          <button
            type="button"
            aria-label="退出批量选择"
            onClick={onExitBatchSelect}
            className="kn-lib-context-chip-close"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ) : null}

      {activeFilterChips >= 2 ? (
        <button
          type="button"
          onClick={onResetAll}
          className="text-xs font-medium text-[var(--accent)] hover:underline px-1"
        >
          清除筛选
        </button>
      ) : null}

      {(activeCollection || tagParam) && typeof totalOverviewSources === "number" ? (
        <span className="ml-auto hidden sm:inline text-xs text-[var(--ink-muted)] tabular-nums">
          全库 {totalOverviewSources} 份
        </span>
      ) : null}
    </div>
  );
}
