import { memo, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Hash,
  Highlighter,
  Pin,
  Search,
  X,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { CompactSelect } from "../../components/ui/Select";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { formatHumanRelativeTime } from "../../components/tactile";
import { cn } from "../../lib/cn";
import { copyPlainText } from "../../lib/desktopBridge";
import { useFlipList } from "../../lib/motion";
import { formatObjectEmbed } from "../../lib/noteSyntax";
import { normalizeTagPath, type TagTreeNode } from "../../lib/tagTree";
import {
  HIGHLIGHT_COLORS,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import type { HighlightStyle, StandaloneNote } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

export type SmartFilter = "all" | "standalone" | "annotation" | "pinned" | "untagged";

export type SmartFilterCounts = {
  all: number;
  standalone: number;
  annotation: number;
  pinned: number;
  untagged: number;
};

export type StudioNoteItem =
  | {
      kind: "standalone";
      id: string;
      title: string;
      snippet: string;
      body: string;
      color: HighlightColor;
      tags: string[];
      pinned: boolean;
      updatedAt: string;
      createdAt: string;
      raw: StandaloneNote;
    }
  | {
      kind: "annotation";
      id: string;
      title: string;
      snippet: string;
      body: string;
      color: HighlightColor;
      style: HighlightStyle;
      tags: string[];
      pinned: boolean;
      sourceTitle: string;
      updatedAt: string;
      createdAt: string;
      raw: DocumentAnnotation;
    };

function StudioTagBranch({
  node,
  depth,
  activeTag,
  expanded,
  onToggleExpand,
  onSelect,
}: {
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  expanded: Record<string, boolean>;
  onToggleExpand: (path: string, currentOpen: boolean) => void;
  onSelect: (path: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded[node.fullPath] ?? depth === 0;
  const active = activeTag === node.fullPath;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 h-7 rounded-lg pr-2 text-xs transition-colors",
          active
            ? "ns-tag-active"
            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
        )}
        style={{ paddingLeft: 8 + depth * 12 }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isOpen ? `折叠 ${node.segment}` : `展开 ${node.segment}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.fullPath, isOpen);
            }}
            className="h-4 w-4 inline-flex items-center justify-center rounded opacity-70 hover:opacity-100 shrink-0"
          >
            {isOpen ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => onSelect(node.fullPath)}
          className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate"
        >
          <Hash className="h-3 w-3 opacity-65 shrink-0" />
          <span className="truncate">{node.segment}</span>
        </button>
        <span className="text-[11px] opacity-60 tabular-nums shrink-0">{node.count}</span>
      </div>
      {hasChildren && isOpen ? (
        <div className="space-y-0.5 mt-0.5">
          {node.children.map((child) => (
            <StudioTagBranch
              key={child.fullPath}
              node={child}
              depth={depth + 1}
              activeTag={activeTag}
              expanded={expanded}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type NoteListPaneProps = {
  allCount: number;
  filteredItems: StudioNoteItem[];
  activeItemId: string | null;
  smartFilter: SmartFilter;
  onSmartFilterChange: (next: SmartFilter) => void;
  smartCounts: SmartFilterCounts;
  colorFilter: HighlightColor | "all";
  onColorFilterChange: (next: HighlightColor | "all") => void;
  activeTagFilter: string | null;
  onActiveTagFilterChange: (tag: string | null) => void;
  tagTree: TagTreeNode[];
  quickTagPaths: string[];
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  mobileHidden: boolean;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  onScrollTopChange?: (scrolled: boolean) => void;
  onSelectItem: (id: string) => void;
  onCreateNote?: () => void;
  onOpenTagOrganizer: (itemId: string) => void;
  onAddTagToItem: (item: StudioNoteItem, tagPath: string) => void;
  onRemoveTagFromItem: (item: StudioNoteItem, tagPath: string) => void;
  onTogglePin: (item: StudioNoteItem) => void;
  onOpenAnnotationInReader: (ann: DocumentAnnotation, detached: boolean) => void;
  onDetachItem: (item: StudioNoteItem) => void;
  onDeleteItem: (item: StudioNoteItem) => void;
};

export const NoteListPane = memo(function NoteListPane({
  allCount,
  filteredItems,
  activeItemId,
  smartFilter,
  onSmartFilterChange,
  smartCounts,
  colorFilter,
  onColorFilterChange,
  activeTagFilter,
  onActiveTagFilterChange,
  tagTree,
  quickTagPaths,
  searchQuery,
  onSearchQueryChange,
  mobileHidden,
  hasActiveFilters = false,
  onResetFilters,
  onScrollTopChange,
  onSelectItem,
  onOpenTagOrganizer,
  onAddTagToItem,
  onRemoveTagFromItem,
  onTogglePin,
  onOpenAnnotationInReader,
  onDetachItem,
  onDeleteItem,
}: NoteListPaneProps) {
  const openContextMenu = useContextMenuStore((s) => s.openMenu);
  const pushToast = useUiStore((s) => s.pushToast);

  const [tagPopoverOpen, setTagPopoverOpen] = useState(false);
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);

  const filteredItemKeys = useMemo(
    () => filteredItems.map((item) => item.id),
    [filteredItems],
  );
  const bindNoteCardRef = useFlipList<HTMLDivElement>(filteredItemKeys);

  const smartFilterOptions = useMemo(
    () => [
      { value: "all" as SmartFilter, label: `全部笔记 (${smartCounts.all})` },
      { value: "standalone" as SmartFilter, label: `随记 (${smartCounts.standalone})` },
      { value: "annotation" as SmartFilter, label: `划线批注 (${smartCounts.annotation})` },
      { value: "pinned" as SmartFilter, label: `置顶收藏 (${smartCounts.pinned})` },
      { value: "untagged" as SmartFilter, label: `未加标签 (${smartCounts.untagged})` },
    ],
    [smartCounts],
  );

  return (
    <section
      aria-label="笔记列表"
      className={cn(
        "ns-list-pane flex-col shrink-0 h-full border-r border-[var(--border-default)]",
        mobileHidden ? "hidden md:flex" : "flex",
      )}
    >
      <div className="ns-list-header px-3 pt-2.5 pb-2.5 space-y-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <CompactSelect<SmartFilter>
            value={smartFilter}
            onValueChange={onSmartFilterChange}
            ariaLabel="按智能分组筛选笔记"
            options={smartFilterOptions}
            className="h-7 flex-1 min-w-0 px-2.5 rounded-lg text-xs bg-[var(--bg-surface)] border-[var(--border-default)] shadow-none"
          />

          <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                title={activeTagFilter ? `标签筛选：#${activeTagFilter}` : "按嵌套标签筛选"}
                aria-label="按嵌套标签筛选"
                data-active={activeTagFilter || tagPopoverOpen ? "true" : undefined}
                className="ns-list-icon-btn v2-pressable"
              >
                <Hash className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={6}
              className="w-60 p-2.5 rounded-2xl flex flex-col max-h-80"
            >
              <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-[var(--border-default)] shrink-0">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  嵌套标签树
                </span>
                {activeTagFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      onActiveTagFilterChange(null);
                      setTagPopoverOpen(false);
                    }}
                    className="text-xs text-[var(--accent)] hover:underline"
                  >
                    清除
                  </button>
                ) : null}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll pt-1.5 space-y-0.5">
                {tagTree.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-[var(--ink-muted)] leading-relaxed">
                    在正文写 #主题/子主题# 自动归类
                  </p>
                ) : (
                  tagTree.map((node) => (
                    <StudioTagBranch
                      key={node.fullPath}
                      node={node}
                      depth={0}
                      activeTag={activeTagFilter}
                      expanded={expandedTags}
                      onToggleExpand={(path, currentOpen) =>
                        setExpandedTags((prev) => ({ ...prev, [path]: !currentOpen }))
                      }
                      onSelect={(path) => {
                        onActiveTagFilterChange(activeTagFilter === path ? null : path);
                        setTagPopoverOpen(false);
                      }}
                    />
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>

          <SimpleTooltip label="搜索笔记">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="搜索笔记"
              data-active={searchOpen || Boolean(searchQuery) ? "true" : undefined}
              className="ns-list-icon-btn v2-pressable"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>
        </div>

        {/* Color Filter Swatches + Active Tag Chip */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {HIGHLIGHT_COLORS.map((c) => {
              const active = colorFilter === c.id;
              return (
                <SimpleTooltip
                  key={c.id}
                  label={active ? `取消${c.label}筛选` : `按${c.label}筛选`}
                >
                  <button
                    type="button"
                    aria-label={`按${c.label}筛选`}
                    onClick={() => onColorFilterChange(active ? "all" : c.id)}
                    className={cn(
                      "h-3.5 w-3.5 rounded-full transition-transform",
                      active
                        ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                        : "opacity-65 hover:opacity-100",
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                </SimpleTooltip>
              );
            })}
            {colorFilter !== "all" ? (
              <button
                type="button"
                onClick={() => onColorFilterChange("all")}
                className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] ml-0.5"
              >
                全部
              </button>
            ) : null}
          </div>

          {activeTagFilter ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium max-w-36">
              <span className="truncate">#{activeTagFilter}</span>
              <button
                type="button"
                aria-label="清除标签过滤"
                onClick={() => onActiveTagFilterChange(null)}
                className="hover:opacity-75 shrink-0"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ) : (
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              {filteredItems.length} 条
            </span>
          )}
        </div>

        {searchOpen || searchQuery ? (
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="搜标题、摘录或 #标签…"
              aria-label="搜索笔记"
              className="ns-list-search-input"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => onSearchQueryChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div
        onScroll={(e) => onScrollTopChange?.(e.currentTarget.scrollTop > 4)}
        className="flex-1 min-h-0 overflow-y-auto ns-pane-scroll px-2.5 py-2.5 space-y-1"
      >
        {filteredItems.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2.5">
            <p className="text-xs font-medium text-[var(--ink-secondary)]">
              {allCount === 0 ? "还没有任何随记或划线批注" : "当前筛选下暂无匹配笔记"}
            </p>
            {allCount > 0 && hasActiveFilters && onResetFilters ? (
              <Button size="sm" variant="secondary" onClick={onResetFilters}>
                清除筛选
              </Button>
            ) : (
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                点击右上角「新建随记」开始记录灵感
              </p>
            )}
          </div>
        ) : (
          filteredItems.map((item) => {
            const active = activeItemId === item.id;
            const swatch = (
              HIGHLIGHT_COLORS.find((c) => c.id === item.color) ?? HIGHLIGHT_COLORS[0]
            ).swatch;
            return (
              <div
                key={item.id}
                ref={bindNoteCardRef(item.id)}
                role="button"
                tabIndex={0}
                data-active={active ? "true" : "false"}
                onClick={() => onSelectItem(item.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectItem(item.id);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const itemTagSet = new Set(item.tags.map((t) => normalizeTagPath(t)));
                  openContextMenu(
                    e.clientX,
                    e.clientY,
                    [
                      {
                        id: "organize-tags",
                        label: "归类到多级标签…",
                        onSelect: () => onOpenTagOrganizer(item.id),
                      },
                      ...quickTagPaths.map((tagPath) => {
                        const has = itemTagSet.has(tagPath);
                        return {
                          id: `quick-tag-${tagPath}`,
                          label: `${has ? "✓ " : "+ "}#${tagPath}`,
                          onSelect: () => {
                            if (has) onRemoveTagFromItem(item, tagPath);
                            else onAddTagToItem(item, tagPath);
                          },
                        };
                      }),
                      { id: "sep-tag", separator: true },
                      {
                        id: "pin",
                        label: item.pinned ? "取消置顶" : "置顶收藏",
                        onSelect: () => onTogglePin(item),
                      },
                      ...(item.kind === "annotation"
                        ? [
                            {
                              id: "open-src",
                              label: "跳回原文定位",
                              onSelect: () => onOpenAnnotationInReader(item.raw, false),
                            },
                          ]
                        : []),
                      {
                        id: "copy-link",
                        label: "复制 [[笔记双链]]",
                        onSelect: () => {
                          void copyPlainText(
                            formatObjectEmbed("note", item.id, item.title),
                          );
                          pushToast({ kind: "success", title: "已复制双链引用" });
                        },
                      },
                      {
                        id: "detach-note",
                        label: "在独立桌面窗口打开",
                        onSelect: () => onDetachItem(item),
                      },
                      { id: "sep-del", separator: true },
                      {
                        id: "delete",
                        label: item.kind === "standalone" ? "删除此随记" : "删除此划线批注",
                        danger: true,
                        onSelect: () => onDeleteItem(item),
                      },
                    ],
                    item.title,
                  );
                }}
                className="ns-note-card px-3.5 py-2.5 pl-4 cursor-pointer select-none"
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="ns-note-card-indicator"
                  />
                ) : null}

                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-snug text-[var(--ink-primary)] truncate">
                    {item.title}
                  </p>
                  {item.pinned ? (
                    <Pin className="h-3 w-3 mt-1 text-[var(--accent)] shrink-0" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                  {item.snippet}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span
                    className="ns-source-badge min-w-0"
                    data-kind={item.kind}
                  >
                    {item.kind === "annotation" ? (
                      <Highlighter
                        className="h-2.5 w-2.5 shrink-0"
                        style={{ color: swatch }}
                      />
                    ) : (
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: swatch }}
                      />
                    )}
                    <span className="truncate">
                      {item.kind === "annotation"
                        ? item.sourceTitle
                        : item.tags[0]
                          ? `#${item.tags[0]}`
                          : "随记"}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0 leading-none">
                    {formatHumanRelativeTime(item.updatedAt || item.createdAt)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
});
