import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import type { Concept, GalaxySnapshotConcept } from "../../../types";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import {
  isAbortError,
  isSnapshotConflictError,
  type GalaxySnapshotSearchClient,
} from "./galaxySearchController";
import {
  canvasMatchIds, mergeLocalAndRemoteGalaxyMatches,
  queryGalaxySearchIndex,
  type GalaxyRegionInfo,
  type GalaxySearchIndex,
  type GalaxySearchMatch,
  type LocalGalaxySearchResult,
  type SearchableConcept,
} from "./galaxySearchIndex";

export const CANVAS_SEARCH_DROPDOWN_LIMIT = 6;
export const CANVAS_DEBOUNCE_MS = 180;
export const REMOTE_SEARCH_DEBOUNCE_MS = 220;
export const REMOTE_SEARCH_LIMIT = 20;

export interface CanvasRemoteSearchState {
  query: string;
  snapshotToken: string | null;
  domainId: string | null;
  items: GalaxySnapshotConcept[];
  loading: boolean;
  stale: boolean;
}

export interface CanvasRemoteSearchMountGuard {
  pendingInitialQuery: string;
}

export function createCanvasRemoteSearchMountGuard(
  initialQuery: string,
): CanvasRemoteSearchMountGuard {
  return { pendingInitialQuery: initialQuery.trim() };
}

export function consumeCanvasRemoteSearchMountGuard(
  guard: CanvasRemoteSearchMountGuard,
): void {
  guard.pendingInitialQuery = "";
}

export function resolveCanvasRemoteSearchDelayMs(
  guard: Readonly<CanvasRemoteSearchMountGuard>,
  trimmedQuery: string,
): number {
  return guard.pendingInitialQuery !== "" && guard.pendingInitialQuery === trimmedQuery
    ? 0
    : REMOTE_SEARCH_DEBOUNCE_MS;
}

export interface CanvasRemoteSearchEffectOptions {
  trimmedQuery: string;
  snapshotToken: string | null;
  remoteDomainId: string | null;
  mountGuard: CanvasRemoteSearchMountGuard;
  searchClient: Pick<GalaxySnapshotSearchClient, "isSnapshotStale" | "search">;
  setRemoteState: (
    updater:
      | CanvasRemoteSearchState
      | ((prev: CanvasRemoteSearchState) => CanvasRemoteSearchState),
  ) => void;
  onSnapshotStale: (staleToken: string) => void;
  setTimeoutFn?: typeof window.setTimeout;
  clearTimeoutFn?: typeof window.clearTimeout;
}

export function startCanvasRemoteSearchEffect({
  trimmedQuery,
  snapshotToken,
  remoteDomainId,
  mountGuard,
  searchClient,
  setRemoteState,
  onSnapshotStale,
  setTimeoutFn = window.setTimeout,
  clearTimeoutFn = window.clearTimeout,
}: CanvasRemoteSearchEffectOptions): (() => void) | undefined {
  if (!trimmedQuery || !snapshotToken || trimmedQuery.length > 256) {
    if (!trimmedQuery) {
      consumeCanvasRemoteSearchMountGuard(mountGuard);
    }
    setRemoteState((prev) =>
      prev.loading || prev.items.length > 0 || prev.stale
        ? { query: "", snapshotToken, domainId: remoteDomainId, items: [], loading: false, stale: false }
        : prev,
    );
    return undefined;
  }

  if (searchClient.isSnapshotStale(snapshotToken)) {
    consumeCanvasRemoteSearchMountGuard(mountGuard);
    setRemoteState({
      query: trimmedQuery,
      snapshotToken,
      domainId: remoteDomainId,
      items: [],
      loading: false,
      stale: true,
    });
    return undefined;
  }

  let cancelled = false;
  const controller = new AbortController();
  const delayMs = resolveCanvasRemoteSearchDelayMs(mountGuard, trimmedQuery);
  const timer = setTimeoutFn(() => {
    if (cancelled) return;
    // Consume the zero-delay mount privilege only when the timer actually runs so
    // React StrictMode's mount -> cleanup -> remount cycle still gets 0ms.
    consumeCanvasRemoteSearchMountGuard(mountGuard);
    setRemoteState((prev) => ({
      ...prev,
      query: trimmedQuery,
      snapshotToken,
      domainId: remoteDomainId,
      loading: true,
      stale: false,
    }));
    searchClient
      .search(
        {
          snapshotToken,
          query: trimmedQuery,
          limit: REMOTE_SEARCH_LIMIT,
          domainId: remoteDomainId,
        },
        controller.signal,
      )
      .then((page) => {
        if (cancelled) return;
        setRemoteState({
          query: trimmedQuery,
          snapshotToken,
          domainId: remoteDomainId,
          items: page.items,
          loading: false,
          stale: false,
        });
      })
      .catch((err: unknown) => {
        if (cancelled || isAbortError(err)) return;
        if (isSnapshotConflictError(err)) {
          setRemoteState({
            query: trimmedQuery,
            snapshotToken,
            domainId: remoteDomainId,
            items: [],
            loading: false,
            stale: true,
          });
          onSnapshotStale(snapshotToken);
          return;
        }
        setRemoteState((prev) => ({ ...prev, loading: false }));
      });
  }, delayMs);

  return () => {
    cancelled = true;
    clearTimeoutFn(timer);
    controller.abort();
  };
}

export interface GalaxyCanvasSearchBoxProps {
  initialQuery: string;
  searchIndex: GalaxySearchIndex;
  allConceptsById: ReadonlyMap<string, SearchableConcept>;
  visibleConceptsById: ReadonlyMap<string, SearchableConcept>;
  conceptCommunityMap: Readonly<Record<string, GalaxyRegionInfo>>;
  domainFilter: string;
  isBackendDomainFilter: boolean;
  effectiveHideIsolated: boolean;
  dataTruncated: boolean;
  snapshotToken: string | null;
  searchClient: GalaxySnapshotSearchClient;
  legendExpanded: boolean;
  hasActiveFilterDot: boolean;
  onToggleLegend: () => void;
  onQueryMirrorChange: (raw: string) => void;
  onCanvasQueryChange: (settled: string, ids?: ReadonlySet<string>) => void;
  onSelectConcept: (concept: SearchableConcept) => void;
  onSwitchToList: () => void;
  onSnapshotStale: (staleToken: string) => void;
  onManualRefresh: () => void;
}

export const GalaxyCanvasSearchBox = memo(function GalaxyCanvasSearchBox({
  initialQuery,
  searchIndex,
  allConceptsById,
  visibleConceptsById,
  conceptCommunityMap,
  domainFilter,
  isBackendDomainFilter,
  effectiveHideIsolated,
  dataTruncated,
  snapshotToken,
  searchClient,
  legendExpanded,
  hasActiveFilterDot,
  onToggleLegend,
  onQueryMirrorChange,
  onCanvasQueryChange,
  onSelectConcept,
  onSwitchToList,
  onSnapshotStale,
  onManualRefresh,
}: GalaxyCanvasSearchBoxProps) {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dropdownDismissed, setDropdownDismissed] = useState(false);
  const [remoteState, setRemoteState] = useState<CanvasRemoteSearchState>({
    query: "",
    snapshotToken: null,
    domainId: null,
    items: [],
    loading: false,
    stale: false,
  });

  const lastLocalResultRef = useRef<LocalGalaxySearchResult | null>(null);
  const lastIndexRef = useRef<GalaxySearchIndex | null>(null);
  const remoteMountedWithQueryRef = useRef<CanvasRemoteSearchMountGuard>(
    createCanvasRemoteSearchMountGuard(initialQuery),
  );

  // Reset incremental candidate cache when the underlying snapshot index changes.
  if (lastIndexRef.current !== searchIndex) {
    lastIndexRef.current = searchIndex;
    lastLocalResultRef.current = null;
  }

  // Keep shared client synchronized with active snapshot token.
  useEffect(() => {
    searchClient.syncSnapshot(snapshotToken);
    setRemoteState((prev) =>
      prev.snapshotToken === snapshotToken
        ? prev
        : { query: "", snapshotToken, domainId: null, items: [], loading: false, stale: false },
    );
  }, [searchClient, snapshotToken]);

  // Fast O(N) / incremental local search across canonical labels & any local aliases.
  const localResult = useMemo(() => {
    const res = queryGalaxySearchIndex(searchIndex, {
      query: inputValue,
      domainFilter,
      mode: "canvas",
      limit: CANVAS_SEARCH_DROPDOWN_LIMIT,
      previous: lastLocalResultRef.current,
    });
    lastLocalResultRef.current = res;
    return res;
  }, [searchIndex, inputValue, domainFilter]);

  const trimmedQuery = inputValue.trim();
  const remoteDomainId =
    domainFilter !== "all" && isBackendDomainFilter ? domainFilter : null;

  // Debounced, abortable, deduplicated `/api/v1/galaxy/search` for SQLite aliases
  // and concepts beyond the 10k `legacy_galaxy` truncation cap.
  useEffect(
    () =>
      startCanvasRemoteSearchEffect({
        trimmedQuery,
        snapshotToken,
        remoteDomainId,
        mountGuard: remoteMountedWithQueryRef.current,
        searchClient,
        setRemoteState,
        onSnapshotStale,
      }),
    [trimmedQuery, snapshotToken, remoteDomainId, searchClient, onSnapshotStale],
  );

  const effectiveRemoteItems =
    remoteState.query === trimmedQuery &&
    remoteState.snapshotToken === snapshotToken &&
    remoteState.domainId === remoteDomainId && remoteState.items.length
      ? remoteState.items
      : null;

  const mountedWithQueryRef = useRef(initialQuery.trim());
  // A cached server result may beat the local timer. Never overwrite its
  // alias matches with an older local-only selection.
  useEffect(() => {
    if (!trimmedQuery) {
      mountedWithQueryRef.current = "";
      onCanvasQueryChange("");
      return;
    }
    if (effectiveRemoteItems) {
      mountedWithQueryRef.current = "";
      onCanvasQueryChange(trimmedQuery, canvasMatchIds(searchIndex, localResult, effectiveRemoteItems));
      return;
    }
    if (mountedWithQueryRef.current !== "" && mountedWithQueryRef.current === trimmedQuery) {
      onCanvasQueryChange(trimmedQuery, canvasMatchIds(searchIndex, localResult, []));
      return;
    }
    const timer = window.setTimeout(() => {
      onCanvasQueryChange(trimmedQuery, canvasMatchIds(searchIndex, localResult, []));
    }, CANVAS_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmedQuery, searchIndex, localResult, effectiveRemoteItems, onCanvasQueryChange]);

  const merged = useMemo(
    () =>
      mergeLocalAndRemoteGalaxyMatches({
        local: localResult,
        remoteItems: effectiveRemoteItems ?? [],
        query: inputValue,
        mode: "canvas",
        domainFilter,
        isBackendDomainFilter,
        effectiveHideIsolated,
        dataTruncated,
        allConceptsById,
        visibleConceptsById,
        conceptCommunityMap,
        limit: CANVAS_SEARCH_DROPDOWN_LIMIT,
      }),
    [
      localResult,
      effectiveRemoteItems,
      inputValue,
      domainFilter,
      isBackendDomainFilter,
      effectiveHideIsolated,
      dataTruncated,
      allConceptsById,
      visibleConceptsById,
      conceptCommunityMap,
    ],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery, domainFilter]);

  const updateInput = (next: string) => {
    consumeCanvasRemoteSearchMountGuard(remoteMountedWithQueryRef.current);
    mountedWithQueryRef.current = "";
    setInputValue(next);
    setDropdownDismissed(false);
    onQueryMirrorChange(next);
  };

  const handleSelectMatch = (match: GalaxySearchMatch) => {
    consumeCanvasRemoteSearchMountGuard(remoteMountedWithQueryRef.current);
    mountedWithQueryRef.current = "";
    onSelectConcept(match.concept);
    setInputValue("");
    setDropdownDismissed(false);
    onQueryMirrorChange("");
    onCanvasQueryChange("");
  };

  const showDropdown =
    !dropdownDismissed &&
    Boolean(trimmedQuery) &&
    (merged.matches.length > 0 || remoteState.stale || (remoteState.loading && merged.matches.length === 0));

  const safeActiveIndex =
    merged.matches.length > 0 ? Math.min(activeIndex, merged.matches.length - 1) : -1;

  return (
    <>
      <div
        data-glass-container="true"
        className="v2-glass-bar rounded-full w-full h-9 px-2.5 flex items-center gap-1.5"
      >
        <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
        <input
          value={inputValue}
          onChange={(e) => updateInput(e.target.value)}
          onFocus={() => setDropdownDismissed(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && merged.matches.length > 0) {
              e.preventDefault();
              setDropdownDismissed(false);
              setActiveIndex((prev) => (prev + 1) % merged.matches.length);
            } else if (e.key === "ArrowUp" && merged.matches.length > 0) {
              e.preventDefault();
              setDropdownDismissed(false);
              setActiveIndex((prev) => (prev - 1 + merged.matches.length) % merged.matches.length);
            } else if (e.key === "Enter" && merged.matches.length > 0) {
              e.preventDefault();
              const chosen = merged.matches[Math.max(0, safeActiveIndex)];
              if (chosen) handleSelectMatch(chosen);
            } else if (e.key === "Escape") {
              if (showDropdown) {
                e.preventDefault();
                setDropdownDismissed(true);
              } else if (inputValue) {
                e.preventDefault();
                updateInput("");
              }
            }
          }}
          placeholder="搜索概念或别名…"
          aria-label="搜索星图概念"
          className="min-w-0 flex-1 bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
        />
        {remoteState.loading && trimmedQuery ? (
          <Loader2
            className="h-3 w-3 text-[var(--ink-muted)] animate-spin shrink-0"
            aria-hidden="true"
          />
        ) : null}
        {inputValue ? (
          <button
            type="button"
            aria-label="清空搜索"
            onClick={() => updateInput("")}
            className="kn-liquid-btn h-6 w-6 p-0 shrink-0"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
        <span className="kn-liquid-divider h-4" aria-hidden="true" />
        <SimpleTooltip
          label={legendExpanded ? "收起星域图例与筛选" : "展开星域图例与筛选"}
          side="bottom"
        >
          <button
            type="button"
            aria-label={legendExpanded ? "折叠图例" : "展开图例"}
            aria-expanded={legendExpanded}
            data-active={legendExpanded || hasActiveFilterDot ? "true" : "false"}
            onClick={onToggleLegend}
            className="kn-liquid-btn h-7 w-7 p-0 relative shrink-0"
          >
            {legendExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5" />
            )}
            {!legendExpanded && hasActiveFilterDot ? (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
              />
            ) : null}
          </button>
        </SimpleTooltip>
      </div>

      {showDropdown ? (
        <div
          data-glass-container="true"
          className="mt-1.5 v2-glass-surface rounded-2xl overflow-hidden p-1"
        >
          {merged.matches.length > 0 ? (
            <ul className="divide-y divide-[var(--border-default)] max-h-52 overflow-y-auto">
              {merged.matches.map((match, idx) => {
                const c = match.concept;
                const active = idx === safeActiveIndex;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectMatch(match)}
                      className={cn(
                        "w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--ink-primary)] flex items-center justify-between gap-2 transition-colors",
                        active ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-hover)]",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{c.canonical_label}</span>
                        {match.matchedAlias ? (
                          <span className="block truncate text-[11px] text-[var(--ink-muted)]">
                            别名：{match.matchedAlias}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                        {c.mention_count ?? 0}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : remoteState.loading ? (
            <div className="px-2.5 py-2 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <Loader2 className="h-3 w-3 animate-spin shrink-0" />
              <span>正在检索别名与全库概念…</span>
            </div>
          ) : null}

          {merged.total > merged.matches.length ? (
            <div className="mt-1 pt-1 border-t border-[var(--border-default)] px-2 py-1 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span className="tabular-nums">共 {merged.total} 项匹配</span>
              <button
                type="button"
                onClick={onSwitchToList}
                className="text-[var(--accent)] hover:underline shrink-0"
              >
                在列表查看全部
              </button>
            </div>
          ) : null}

          {remoteState.stale ? (
            <div
              role="status"
              className="mt-1 pt-1 border-t border-[var(--border-default)] px-2 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]"
            >
              <span className="truncate">快照已更新，别名检索需刷新</span>
              <button
                type="button"
                onClick={onManualRefresh}
                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline shrink-0"
              >
                <RefreshCw className="h-3 w-3" />
                刷新
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
});

export interface GalaxyListSearchBarProps {
  initialQuery: string;
  conceptCount: number;
  onQueryMirrorChange: (raw: string) => void;
  onSettledQueryChange: (settled: string) => void;
}

export const GalaxyListSearchBar = memo(function GalaxyListSearchBar({
  initialQuery,
  conceptCount,
  onQueryMirrorChange,
  onSettledQueryChange,
}: GalaxyListSearchBarProps) {
  const [inputValue, setInputValue] = useState(initialQuery);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      onSettledQueryChange("");
      return;
    }
    const delayMs = conceptCount >= 500 ? 80 : 0;
    if (delayMs === 0) {
      onSettledQueryChange(trimmed);
      return;
    }
    const timer = window.setTimeout(() => {
      onSettledQueryChange(trimmed);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [inputValue, conceptCount, onSettledQueryChange]);

  const updateInput = (next: string) => {
    setInputValue(next);
    onQueryMirrorChange(next);
  };

  return (
    <label className="relative flex-1 min-w-44">
      <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
      <input
        value={inputValue}
        onChange={(e) => updateInput(e.target.value)}
        placeholder="筛选列表中的概念、别名或摘要…"
        aria-label="筛选星图概念列表"
        className="w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
      />
      {inputValue ? (
        <button
          type="button"
          aria-label="清空搜索"
          onClick={() => updateInput("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}
    </label>
  );
});

const PATH_PICKER_VISIBLE_LIMIT = 40;

export interface GalaxyPathConceptPickerProps {
  ariaLabel: string;
  placeholder: string;
  value: string;
  byId: ReadonlyMap<string, Concept>;
  searchIndex: GalaxySearchIndex;
  onValueChange: (id: string) => void;
}

/**
 * Lightweight searchable concept picker for shortest-path exploration so 10,000+
 * concepts never mount 20,000 Radix SelectItem DOM nodes.
 */
export const GalaxyPathConceptPicker = memo(function GalaxyPathConceptPicker({
  ariaLabel,
  placeholder,
  value,
  byId,
  searchIndex,
  onValueChange,
}: GalaxyPathConceptPickerProps) {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const selected = value ? byId.get(value) : undefined;

  const candidates = useMemo(() => {
    if (!open) return [];
    const trimmed = filterText.trim();
    if (!trimmed) {
      return searchIndex.concepts.slice(0, PATH_PICKER_VISIBLE_LIMIT);
    }
    return queryGalaxySearchIndex(searchIndex, {
      query: trimmed,
      domainFilter: "all",
      mode: "canvas",
      limit: PATH_PICKER_VISIBLE_LIMIT,
    }).matches.map((m) => m.concept);
  }, [open, filterText, searchIndex]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setFilterText("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className="v2-pressable inline-flex h-9 w-full items-center justify-between gap-2 px-3 rounded-xl bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-default)] text-xs shadow-xs hover:border-[var(--border-strong)] select-none"
        >
          <span className={cn("min-w-0 truncate", !selected && "text-[var(--ink-muted)]")}>
            {selected ? selected.canonical_label : placeholder}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="bottom" sideOffset={6} className="w-72 p-2 space-y-1.5">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="输入概念名快速定位…"
            aria-label={`筛选${ariaLabel}`}
            autoFocus
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          {filterText ? (
            <button
              type="button"
              aria-label="清空筛选"
              onClick={() => setFilterText("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>
        <ul className="max-h-56 overflow-y-auto divide-y divide-[var(--border-default)]">
          {candidates.length === 0 ? (
            <li className="px-2.5 py-3 text-center text-xs text-[var(--ink-muted)]">
              没有匹配的概念
            </li>
          ) : (
            candidates.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    onValueChange(c.id);
                    setOpen(false);
                    setFilterText("");
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors",
                    c.id === value
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                      : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  <span className="truncate">{c.canonical_label}</span>
                  <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                    {c.mention_count ?? 0}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
});
