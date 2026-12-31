import { assistantEntry } from "../../lib/assistantEntry";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  FileText,
  FolderOpen,
  GitBranch,
  Highlighter,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SearchGroup, SearchItem } from "../../../types";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { FormatPaperIcon } from "../../components/tactile";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { CompactSelect, type SelectOption } from "../../components/ui/Select";
import { AnimatedTabs, type AnimatedTabItem } from "../../components/ui/Tabs";
import { cn } from "../../lib/cn";
import { desktopBridge } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  cleanPlainSummary,
  errorMessage,
  formatCompactSourcePath,
  resolveSourceFormat,
} from "../../lib/format";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/search.css";
import {
  SEARCH_PAGE_SIZE,
  SEARCH_TIME_RANGE_OPTIONS,
  SEARCH_TYPE_LABELS,
  SEARCH_TYPE_ORDER,
  computeRemainingSearchCount,
  flattenSearchGroups,
  parseSearchSpaceParam,
  parseSearchTimeRangeParam,
  parseSearchTitleOnlyParam,
  parseSearchTypeParam,
  recordRecentSearch,
  readRecentSearches,
  resolveSnippetPresentation,
  searchEntryKey,
  searchItemHref,
  useInfiniteSearchQuery,
  type SearchResultEntry,
  type SearchTimeRange,
  type SearchType,
  type SnippetPresentation,
} from "./useSearchQuery";

const PAGE_LIMIT = SEARCH_PAGE_SIZE;

const TYPE_ICONS: Record<SearchType, LucideIcon> = {
  source: FileText,
  note: StickyNote,
  annotation: Highlighter,
  graph: GitBranch,
  space: FolderOpen,
};

const FILTER_OPTIONS: ReadonlyArray<{ value: SearchType | "all"; label: string }> = [
  { value: "all", label: "全部" },
  ...SEARCH_TYPE_ORDER.map((type) => ({ value: type, label: SEARCH_TYPE_LABELS[type] })),
];

function SnippetLine({ presentation }: { presentation: SnippetPresentation }) {
  const { segments, contextLabel, matchedIn, showContextBadge } = presentation;
  if (segments.length === 0 && !showContextBadge) return null;
  return (
    <div className="mt-1 space-y-1">
      {showContextBadge ? (
        <span
          data-match-in={matchedIn ?? undefined}
          title={
            matchedIn === "context"
              ? `命中结构上下文：${contextLabel}`
              : `上下文与正文共同命中：${contextLabel}`
          }
          className="v2-search-context-badge"
        >
          {matchedIn === "context" ? "上下文 · " : "位置 · "}
          {contextLabel}
        </span>
      ) : null}
      {segments.length > 0 ? (
        <p className="v2-search-snippet text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-2">
          {segments.map((segment, index) =>
            segment.highlighted ? (
              <mark key={index} className="v2-search-mark">
                {segment.text}
              </mark>
            ) : (
              <span key={index}>{segment.text}</span>
            ),
          )}
        </p>
      ) : null}
    </div>
  );
}

const KNOWN_SOURCE_FORMAT_TOKENS = new Set([
  "PDF",
  "MD",
  "MARKDOWN",
  "DOC",
  "DOCX",
  "WEB",
  "URL",
  "HTML",
  "HTM",
  "TXT",
  "RST",
  "CODE",
  "PY",
  "TS",
  "TSX",
  "JS",
  "JSON",
  "IPYNB",
]);

function inferSearchSourceFormat(item: SearchItem): string {
  const sub = (item.subtitle || "").trim();
  if (/^https?:\/\//i.test(sub)) return "WEB";
  const upperSub = sub.toUpperCase();
  if (KNOWN_SOURCE_FORMAT_TOKENS.has(upperSub)) return upperSub;
  const resolved = resolveSourceFormat({
    type: "",
    source_name: sub,
    title: item.title,
  });
  if (resolved && resolved !== "TXT") return resolved;
  if (item.snippets.some((snippet) => typeof snippet.page === "number")) return "PDF";
  return "TXT";
}

function SearchResultRow({
  entry,
  index,
  active,
  query,
  onOpen,
  buttonRef,
}: {
  entry: SearchResultEntry;
  index: number;
  active: boolean;
  query: string;
  onOpen: () => void;
  buttonRef: (element: HTMLButtonElement | null) => void;
}) {
  const Icon = TYPE_ICONS[entry.type];
  const { item } = entry;
  const snippets = item.snippets.slice(0, 2);
  const compactSub = formatCompactSourcePath(item.subtitle);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onOpen}
      data-active={active ? "true" : "false"}
      aria-current={active ? "true" : undefined}
      title="Enter 打开 · Ctrl + Enter 在新窗口打开"
      style={{ animationDelay: `${Math.min(Math.max(index, 0), 8) * 26}ms` }}
      className="v2-search-row-enter"
    >
      <div className="flex items-start gap-3.5">
        {entry.type === "source" ? (
          <FormatPaperIcon format={inferSearchSourceFormat(item)} className="mt-0.5" />
        ) : (
          <span
            data-kind={entry.type}
            data-active={active ? "true" : "false"}
            className="v2-search-entity-badge mt-0.5"
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
              {cleanDisplayTitle(item.title, "未命名条目")}
            </span>
            {compactSub ? (
              <span
                title={item.subtitle || compactSub}
                className="shrink-0 max-w-48 lg:max-w-72 truncate px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--ink-muted)]"
              >
                {compactSub}
              </span>
            ) : null}
          </span>
          {snippets.length > 0 ? (
            snippets.map((snippet, idx) => (
              <SnippetLine
                key={idx}
                presentation={resolveSnippetPresentation(snippet, query, cleanPlainSummary, 220)}
              />
            ))
          ) : compactSub ? (
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-2">
              {cleanPlainSummary(compactSub, 140)}
            </p>
          ) : null}
        </span>
        <span
          className={cn(
            "mt-0.5 shrink-0 text-xs transition-colors",
            active ? "font-medium text-[var(--accent)]" : "text-[var(--ink-muted)]",
          )}
        >
          {active ? "Enter ↵" : SEARCH_TYPE_LABELS[entry.type]}
        </span>
      </div>
    </button>
  );
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const collections = useUiStore((s) => s.collections);

  const queryParam = params.get("q") ?? "";
  const typeFilter = useMemo(() => parseSearchTypeParam(params.get("type")), [params]);
  const spaceId = useMemo(() => parseSearchSpaceParam(params.get("space")), [params]);
  const timeRange = useMemo(() => parseSearchTimeRangeParam(params.get("range")), [params]);
  const titleOnly = useMemo(() => parseSearchTitleOnlyParam(params.get("title_only")), [params]);

  const [inputValue, setInputValue] = useState(queryParam);
  const [sortBy, setSortBy] = useState<"relevance" | "title" | "updated">("relevance");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [scrolled, setScrolled] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastUrlQueryRef = useRef(queryParam);

  const {
    data,
    error,
    isError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isPending,
    isPlaceholderData,
    hasNextPage,
    fetchNextPage,
    pagesCount,
    refetch,
    debouncedQuery,
  } = useInfiniteSearchQuery(queryParam, typeFilter, {
    limit: PAGE_LIMIT,
    spaceId,
    timeRange,
    titleOnly,
  });

  const sortedGroups: SearchGroup[] = useMemo(() => {
    const raw = (data?.groups ?? []).filter((group) => group.items.length > 0);
    if (sortBy === "relevance") return raw;
    return raw.map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) => {
        if (sortBy === "title") {
          return cleanDisplayTitle(a.title, "").localeCompare(cleanDisplayTitle(b.title, ""), "zh-CN");
        }
        return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
      }),
    }));
  }, [data, sortBy]);

  const hasQuery = queryParam.trim().length > 0;
  const entries = useMemo(() => flattenSearchGroups(sortedGroups), [sortedGroups]);
  const resultSignature = useMemo(() => entries.map(searchEntryKey).join("|"), [entries]);
  const filterResetKey = useMemo(
    () => `${debouncedQuery}|${typeFilter.join(",")}|${spaceId}|${timeRange}|${titleOnly ? "1" : "0"}|${sortBy}`,
    [debouncedQuery, typeFilter, spaceId, timeRange, titleOnly, sortBy],
  );
  const lastFilterResetKeyRef = useRef(filterResetKey);

  const updateParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          mutate(next);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Keep the controlled input in sync with back/forward navigation and deep links.
  useEffect(() => {
    if (lastUrlQueryRef.current === queryParam) return;
    lastUrlQueryRef.current = queryParam;
    setInputValue(queryParam);
  }, [queryParam]);

  // Reset keyboard selection to the top on new queries/filters, but preserve
  // the user's current position when appending additional pages.
  useEffect(() => {
    const filtersChanged = lastFilterResetKeyRef.current !== filterResetKey;
    lastFilterResetKeyRef.current = filterResetKey;
    setSelectedIndex((current) => {
      if (entries.length === 0) return null;
      if (filtersChanged || current == null || current >= entries.length) return 0;
      return current;
    });
    // The signature changes whenever ordered result identities or filters change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultSignature, filterResetKey]);

  useEffect(() => {
    if (selectedIndex == null) return;
    itemRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const syncQueryParam = useCallback(
    (value: string) => {
      updateParams((next) => {
        if (value.trim()) next.set("q", value);
        else next.delete("q");
      });
    },
    [updateParams],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setInputValue(value);
      setSelectedIndex(null);
      syncQueryParam(value);
    },
    [syncQueryParam],
  );

  const clearQuery = useCallback(() => {
    setInputValue("");
    setSelectedIndex(null);
    updateParams((next) => {
      next.delete("q");
    });
    inputRef.current?.focus();
  }, [updateParams]);

  const runRecentSearch = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      setInputValue(value);
      syncQueryParam(value);
      setRecentSearches(recordRecentSearch(trimmed));
      inputRef.current?.focus();
    },
    [syncQueryParam],
  );

  const selectTypeTab = useCallback(
    (value: SearchType | "all") => {
      updateParams((next) => {
        if (value === "all") next.delete("type");
        else next.set("type", value);
      });
    },
    [updateParams],
  );

  const selectSpace = useCallback(
    (value: string) => {
      updateParams((next) => {
        if (value) next.set("space", value);
        else next.delete("space");
      });
    },
    [updateParams],
  );

  const selectTimeRange = useCallback(
    (value: SearchTimeRange) => {
      updateParams((next) => {
        if (value !== "all") next.set("range", value);
        else next.delete("range");
      });
    },
    [updateParams],
  );

  const toggleTitleOnly = useCallback(() => {
    updateParams((next) => {
      const current = parseSearchTitleOnlyParam(next.get("title_only"));
      if (current) next.delete("title_only");
      else next.set("title_only", "1");
    });
  }, [updateParams]);

  const resetAdvancedFilters = useCallback(() => {
    updateParams((next) => {
      next.delete("space");
      next.delete("range");
      next.delete("title_only");
    });
  }, [updateParams]);

  const resetAllFilters = useCallback(() => {
    updateParams((next) => {
      next.delete("type");
      next.delete("space");
      next.delete("range");
      next.delete("title_only");
    });
  }, [updateParams]);

  const hasAdvancedFilters = Boolean(spaceId) || timeRange !== "all" || titleOnly;
  const hasAnyFilters = typeFilter.length > 0 || hasAdvancedFilters;

  const spaceOptions = useMemo<ReadonlyArray<SelectOption<string>>>(() => {
    const options: SelectOption<string>[] = [
      { value: "", label: "全部空间" },
      ...collections.map((collection) => ({
        value: collection.id,
        label: collection.name,
      })),
    ];
    if (spaceId && !collections.some((collection) => collection.id === spaceId)) {
      options.push({ value: spaceId, label: "当前空间" });
    }
    return options;
  }, [collections, spaceId]);

  const toggleNoteFilter = useCallback(() => {
    updateParams((next) => {
      const current = parseSearchTypeParam(next.get("type"));
      if (current.length === 1 && current[0] === "note") next.delete("type");
      else next.set("type", "note");
    });
  }, [updateParams]);

  const activeTypeTab: SearchType | "all" = typeFilter.length === 1 ? typeFilter[0] : "all";

  const filterTabItems = useMemo<ReadonlyArray<AnimatedTabItem<SearchType | "all">>>(
    () =>
      FILTER_OPTIONS.map((option) => {
        const count =
          data && hasQuery
            ? option.value === "all"
              ? data.total
              : (data.counts[option.value] ?? 0)
            : null;
        return {
          value: option.value,
          label: option.label,
          badge:
            count !== null ? (
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">{count}</span>
            ) : undefined,
        };
      }),
    [data, hasQuery],
  );

  const rememberQuery = useCallback(() => {
    if (!queryParam.trim()) return;
    recordRecentSearch(queryParam);
  }, [queryParam]);

  const openEntry = useCallback(
    (entry: SearchResultEntry, options: { detached?: boolean } = {}) => {
      rememberQuery();
      const href = searchItemHref(entry.type, entry.item);
      if (!options.detached) {
        navigate(href);
        return;
      }
      const title = entry.item.title || SEARCH_TYPE_LABELS[entry.type];
      void desktopBridge.window.openDetached(href, `KnowNexus · ${title}`).then((opened) => {
        // Detached windows are best effort in the browser build; fall back to
        // in-app navigation instead of silently doing nothing.
        if (!opened) navigate(href);
      });
    },
    [navigate, rememberQuery],
  );

  const moveSelection = useCallback(
    (delta: number) => {
      if (entries.length === 0) return;
      setSelectedIndex((current) => {
        if (current == null) return delta > 0 ? 0 : entries.length - 1;
        return Math.min(entries.length - 1, Math.max(0, current + delta));
      });
    },
    [entries.length],
  );

  const handleEscape = useCallback(() => {
    if (inputValue.trim()) {
      clearQuery();
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) navigate(-1);
    else navigate("/");
  }, [clearQuery, inputValue, navigate]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.nativeEvent.isComposing) return;
      const target = event.target as HTMLElement | null;
      const targetTag = target?.tagName ?? "";
      const isTextInput = targetTag === "INPUT" || targetTag === "TEXTAREA";

      if (event.key === "Escape") {
        event.preventDefault();
        handleEscape();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (target?.getAttribute("role") === "combobox") return;
        event.preventDefault();
        moveSelection(event.key === "ArrowDown" ? 1 : -1);
        return;
      }
      if (event.key !== "Enter") return;

      const detached = event.ctrlKey || event.metaKey;
      if (targetTag === "BUTTON") {
        // Native button activation already opens the hovered hit; only the
        // new-window modifier needs intercepting.
        if (detached) {
          event.preventDefault();
          const entry = entries[selectedIndex ?? 0];
          if (entry) openEntry(entry, { detached: true });
        }
        return;
      }
      if (!isTextInput) return;

      event.preventDefault();
      const entry = entries[selectedIndex ?? 0];
      if (entry) openEntry(entry, { detached });
      else rememberQuery();
    },
    [entries, handleEscape, moveSelection, openEntry, rememberQuery, selectedIndex],
  );

  const loadingFirstPage = hasQuery && isPending && !data;
  const showNoMatches = hasQuery && !loadingFirstPage && !isError && data !== undefined && entries.length === 0;
  const showErrorPanel = hasQuery && isError && !data;
  const remainingCount = data ? computeRemainingSearchCount(data.total, entries.length) : 0;
  const canLoadMore = Boolean(hasQuery && data && hasNextPage && remainingCount > 0 && !isPlaceholderData);
  const statusText = useMemo(() => {
    if (!hasQuery) return "输入关键词，检索资料正文、随记、划线摘录、线索白板与空间。";
    if (showErrorPanel) return "检索服务暂不可用";
    if (loadingFirstPage || (isFetching && !isFetchingNextPage)) return "正在检索…";
    if (data) {
      const shown = entries.length;
      const suffix = remainingCount > 0 ? `，已显示前 ${shown} 条` : "";
      return `共 ${data.total} 条命中，用时 ${data.took_ms} 毫秒${suffix}`;
    }
    return "准备检索…";
  }, [data, entries.length, hasQuery, isFetching, isFetchingNextPage, loadingFirstPage, remainingCount, showErrorPanel]);

  const entryIndexByKey = useMemo(() => {
    const index = new Map<string, number>();
    entries.forEach((entry, position) => index.set(searchEntryKey(entry), position));
    return index;
  }, [entries]);

  const visibleGroups: SearchGroup[] = sortedGroups;

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[var(--bg-surface)]" onKeyDown={handleKeyDown}>
      <DesktopPageHeader
        title="全文检索"
        backTo="/"
        scrolled={scrolled}
        actions={
          <span className="hidden sm:inline text-xs text-[var(--ink-muted)]">
            Ctrl K 唤出命令面板
          </span>
        }
      />

      <div
        className="flex-1 min-h-0 overflow-y-auto"
        onScroll={(e) => {
          const next = e.currentTarget.scrollTop > 8;
          setScrolled((prev) => (prev === next ? prev : next));
        }}
      >
        <div className="mx-auto w-full max-w-5xl 2xl:max-w-6xl px-5 py-6 sm:px-8 lg:px-10 space-y-6">
          <div className="space-y-3.5">
            <div
              role="search"
              data-glass-container="true"
              aria-label="检索资料、随记、划线、白板与空间"
              className="v2-glass-bar v2-search-bar"
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                placeholder="搜索资料正文、随记、划线、白板或空间…"
                aria-label="搜索关键词"
                aria-describedby="search-status"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {inputValue ? (
                <button
                  type="button"
                  onClick={clearQuery}
                  aria-label="清空搜索关键词"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="v2-search-kbd hidden shrink-0 sm:inline-flex">
                  ESC
                </kbd>
              )}
            </div>

            <div className="v2-search-controls">
              <div className="v2-search-tabs-row">
                <AnimatedTabs<SearchType | "all">
                  value={activeTypeTab}
                  onValueChange={selectTypeTab}
                  items={filterTabItems}
                  ariaLabel="按结果类型筛选"
                />
                {typeFilter.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => selectTypeTab("all")}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium tabular-nums"
                  >
                    <span>已筛选 {typeFilter.length} 类</span>
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>

              <div className="v2-search-filters-row">
                <div className="flex flex-wrap items-center gap-1.5">
                  <CompactSelect<string>
                    value={spaceId}
                    onValueChange={selectSpace}
                    options={spaceOptions}
                    ariaLabel="按专题空间筛选"
                    className="h-8 w-auto min-w-24 max-w-40 px-2.5 text-xs rounded-full bg-[var(--bg-subtle)] border-transparent hover:border-[var(--border-default)]"
                  />
                  <CompactSelect<SearchTimeRange>
                    value={timeRange}
                    onValueChange={selectTimeRange}
                    options={SEARCH_TIME_RANGE_OPTIONS}
                    ariaLabel="按时间范围筛选"
                    className="h-8 w-auto min-w-24 px-2.5 text-xs rounded-full bg-[var(--bg-subtle)] border-transparent hover:border-[var(--border-default)]"
                  />
                  <button
                    type="button"
                    onClick={toggleTitleOnly}
                    aria-pressed={titleOnly}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors",
                      titleOnly
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    <span>仅搜标题</span>
                  </button>
                  {hasAdvancedFilters ? (
                    <button
                      type="button"
                      onClick={resetAdvancedFilters}
                      aria-label="重置筛选条件"
                      className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      <X className="h-3 w-3" />
                      <span>重置</span>
                    </button>
                  ) : null}
                </div>

                {hasQuery ? (
                  <div className="inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] text-xs">
                    {(
                      [
                        { id: "relevance", label: "相关度" },
                        { id: "title", label: "名称" },
                        { id: "updated", label: "最近更新" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortBy(opt.id)}
                        className={cn(
                          "h-6 px-2.5 rounded-full transition-colors",
                          sortBy === opt.id
                            ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span
                id="search-status"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="inline-flex items-center gap-1.5 tabular-nums"
              >
                {isFetching && !isFetchingNextPage && hasQuery ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" aria-hidden="true" />
                ) : null}
                {statusText}
              </span>
              {hasQuery && debouncedQuery !== inputValue.trim() ? (
                <span className="text-xs">输入已更新，即将检索…</span>
              ) : null}
            </div>

            {data?.degraded ? (
              <div className="flex items-start gap-2 rounded-xl bg-[var(--warn-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warn)]" aria-hidden="true" />
                <span>全文索引暂不可用，已使用降级扫描，结果可能不完整。</span>
              </div>
            ) : data?.scan_mode === "short_query" ? (
              <div className="flex items-start gap-2 rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                <span>短关键词，已按字精确匹配。</span>
              </div>
            ) : null}

            {data && data.indexing_count > 0 ? (
              <div className="flex items-start gap-2 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums">
                <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>还有 {data.indexing_count} 份资料正在建立索引，稍后重新检索可覆盖更多正文。</span>
              </div>
            ) : null}

            {isError && !isFetchNextPageError && data ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
                <span>本次检索失败，以下为上一次的结果。</span>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="ml-auto shrink-0 font-medium text-[var(--accent)] hover:underline"
                >
                  重试
                </button>
              </div>
            ) : null}
          </div>

          {!hasQuery ? (
            <div className="space-y-8">
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="检索整座知识库"
                description="输入关键词即可同时检索资料正文、随记、划线摘录、线索白板与空间；↑↓ 选择，Enter 打开。"
              />
              {recentSearches.length > 0 ? (
                <section aria-labelledby="recent-searches-heading" className="space-y-2.5">
                  <h2
                    id="recent-searches-heading"
                    className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]"
                  >
                    最近搜索
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => runRecentSearch(value)}
                        className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
                      >
                        <Search className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                        <span className="truncate">{value}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          ) : null}

          {loadingFirstPage ? (
            <div
              role="status"
              aria-live="polite"
              className="v2-search-loading-panel"
            >
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span className="text-xs text-[var(--ink-muted)]">正在全文检索知识库…</span>
            </div>
          ) : null}

          {showErrorPanel ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--danger-soft)] px-4 py-4"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--danger)]">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--ink-primary)]">检索服务暂时不可用</p>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {errorMessage(error, "请确认本地服务正在运行后重试。")}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                重试
              </Button>
            </div>
          ) : null}

          {showNoMatches ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title={`没有找到“${queryParam.trim().slice(0, 40)}”`}
              description={
                hasAnyFilters
                  ? "当前已限定检索范围，可先清除筛选查看全库命中，或让伴读用语义方式检索。"
                  : "可以换更短的关键词、切换筛选类型，或让伴读用语义方式检索整座资料库。"
              }
              action={
                <>
                  {hasAnyFilters ? (
                    <Button size="sm" variant="primary" onClick={resetAllFilters}>
                      清除筛选
                    </Button>
                  ) : null}
                  <Button size="sm" variant="secondary" onClick={clearQuery}>
                    清空关键词
                  </Button>
                  <Button
                    size="sm"
                    variant={hasAnyFilters ? "secondary" : "primary"}
                    onClick={() => navigate("/ask", { state: assistantEntry({ label: "全部资料", draft: queryParam.trim() }) })}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    问伴读
                  </Button>
                </>
              }
            />
          ) : null}

          {visibleGroups.length > 0 ? (
            <div className="space-y-6">
              {visibleGroups.map((group) => {
                const Icon = TYPE_ICONS[group.type];
                const groupCount = data?.counts[group.type] ?? group.items.length;
                return (
                  <section key={group.type} aria-labelledby={`search-group-${group.type}`}>
                    <div className="mb-1.5 flex items-center gap-2 px-1">
                      <Icon className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                      <h2
                        id={`search-group-${group.type}`}
                        className="text-xs font-semibold tracking-wide text-[var(--ink-secondary)]"
                      >
                        {SEARCH_TYPE_LABELS[group.type]}
                      </h2>
                      <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--ink-muted)]">
                        {group.items.length < groupCount
                          ? `${group.items.length} / ${groupCount}`
                          : groupCount}
                      </span>
                    </div>
                    <div className="v2-search-group-list">
                      {group.items.map((item) => {
                        const entry: SearchResultEntry = { type: group.type, item };
                        const index = entryIndexByKey.get(searchEntryKey(entry)) ?? -1;
                        return (
                          <SearchResultRow
                            key={searchEntryKey(entry)}
                            entry={entry}
                            index={index}
                            active={index >= 0 && index === selectedIndex}
                            query={debouncedQuery || queryParam}
                            buttonRef={(element) => {
                              itemRefs.current[index] = element;
                            }}
                            onOpen={() => openEntry(entry)}
                          />
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {canLoadMore || isFetchingNextPage || isFetchNextPageError ? (
                <div className="v2-search-load-more-wrap">
                  <button
                    type="button"
                    onClick={() => void fetchNextPage()}
                    disabled={isFetchingNextPage || isPlaceholderData}
                    aria-busy={isFetchingNextPage}
                    className="v2-search-load-more-btn tabular-nums"
                  >
                    {isFetchingNextPage ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" aria-hidden="true" />
                        <span>正在加载更多…</span>
                      </>
                    ) : isFetchNextPageError ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                        <span>加载失败，重试（剩余 {remainingCount} 条）</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                        <span>加载更多（剩余 {remainingCount} 条）</span>
                      </>
                    )}
                  </button>
                </div>
              ) : pagesCount > 1 && data && remainingCount === 0 ? (
                <div className="v2-search-load-more-wrap">
                  <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                    已显示全部 {data.total} 条命中
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {hasQuery && entries.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-default)] pt-4">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate("/ask", { state: assistantEntry({ label: "全部资料", draft: queryParam.trim() }) })}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                问伴读
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={toggleNoteFilter}
                aria-pressed={typeFilter.length === 1 && typeFilter[0] === "note"}
              >
                <StickyNote className="h-3.5 w-3.5" />
                在随记中搜索
              </Button>
              <span className="ml-auto inline-flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                <span>↑↓ 选择</span>
                <span>Enter 打开</span>
                <span className="inline-flex items-center gap-1">
                  Ctrl + Enter
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>Esc 清空 / 返回</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
