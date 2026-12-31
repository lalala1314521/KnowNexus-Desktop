import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { api } from "../../../api";
import {
  SEARCH_PAGE_SIZE,
  computeNextSearchOffset,
  mergeSearchPages,
  normalizeSearchTypes,
  type SearchTimeRange,
  type SearchType,
} from "./searchUtils";

export {
  SEARCH_MAX_OFFSET,
  SEARCH_PAGE_SIZE,
  SEARCH_TIME_RANGE_OPTIONS,
  SEARCH_TYPE_LABELS,
  SEARCH_TYPE_ORDER,
  computeNextSearchOffset,
  computeRemainingSearchCount,
  countSearchResponseItems,
  flattenSearchGroups,
  highlightCleanSnippet,
  isSearchType,
  mergeSearchPages,
  normalizeSearchTypes,
  normalizeSnippetMatchSource,
  parseSearchSpaceParam,
  parseSearchTimeRangeParam,
  parseSearchTitleOnlyParam,
  parseSearchTypeParam,
  resolveSnippetPresentation,
  searchEntryKey,
  searchItemHref,
  serializeSearchTypes,
  sliceSnippetRanges,
  sourceLocatorHref,
  type SearchResultEntry,
  type SearchTimeRange,
  type SearchType,
  type SnippetPresentation,
  type SnippetSegment,
} from "./searchUtils";

export type UseSearchQueryOptions = {
  limit?: number;
  enabled?: boolean;
  spaceId?: string;
  timeRange?: SearchTimeRange;
  titleOnly?: boolean;
};

export const SEARCH_DEBOUNCE_MS = 200;
export const RECENT_SEARCHES_KEY = "nexus-v2:recent-searches";
export const RECENT_SEARCHES_LIMIT = 10;

export function useDebouncedValue<T>(value: T, delayMs = SEARCH_DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (value === debounced) return;
    if (typeof value === "string" && value.trim() === "") {
      setDebounced(value);
      return;
    }
    const timer = window.setTimeout(() => setDebounced(value), Math.max(0, delayMs));
    return () => window.clearTimeout(timer);
  }, [value, delayMs, debounced]);

  return debounced;
}

export function useSearchQuery(
  query: string,
  types: readonly SearchType[] = [],
  options: UseSearchQueryOptions = {},
) {
  const {
    limit = 20,
    enabled = true,
    spaceId = "",
    timeRange = "all",
    titleOnly = false,
  } = options;
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(trimmedQuery, SEARCH_DEBOUNCE_MS).trim();
  const orderedTypes = normalizeSearchTypes(types);
  const typesKey = orderedTypes.join(",");
  const cleanSpaceId = spaceId.trim();

  const result = useQuery({
    queryKey: [
      "search",
      {
        q: debouncedQuery,
        types: typesKey,
        limit,
        spaceId: cleanSpaceId,
        timeRange,
        titleOnly,
      },
    ] as const,
    queryFn: ({ signal }) =>
      api.search(
        debouncedQuery,
        {
          types: orderedTypes,
          limit,
          ...(cleanSpaceId ? { spaceId: cleanSpaceId } : {}),
          ...(timeRange !== "all" ? { timeRange } : {}),
          ...(titleOnly ? { titleOnly: true } : {}),
        },
        signal,
      ),
    enabled: enabled && debouncedQuery.length > 0,
    staleTime: 30_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });

  return { ...result, debouncedQuery };
}

export function useInfiniteSearchQuery(
  query: string,
  types: readonly SearchType[] = [],
  options: UseSearchQueryOptions = {},
) {
  const {
    limit = SEARCH_PAGE_SIZE,
    enabled = true,
    spaceId = "",
    timeRange = "all",
    titleOnly = false,
  } = options;
  const pageSize = Math.max(1, Math.min(Math.floor(limit), 50));
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(trimmedQuery, SEARCH_DEBOUNCE_MS).trim();
  const orderedTypes = normalizeSearchTypes(types);
  const typesKey = orderedTypes.join(",");
  const cleanSpaceId = spaceId.trim();

  const result = useInfiniteQuery({
    queryKey: [
      "search-infinite",
      {
        q: debouncedQuery,
        types: typesKey,
        limit: pageSize,
        spaceId: cleanSpaceId,
        timeRange,
        titleOnly,
      },
    ] as const,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.search(
        debouncedQuery,
        {
          types: orderedTypes,
          limit: pageSize,
          offset: pageParam,
          ...(cleanSpaceId ? { spaceId: cleanSpaceId } : {}),
          ...(timeRange !== "all" ? { timeRange } : {}),
          ...(titleOnly ? { titleOnly: true } : {}),
        },
        signal,
      ),
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      computeNextSearchOffset(lastPage, lastPageParam),
    enabled: enabled && debouncedQuery.length > 0,
    staleTime: 30_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });

  const mergedData = useMemo(
    () => mergeSearchPages(result.data?.pages),
    [result.data?.pages],
  );
  const pagesCount = result.data?.pages.length ?? 0;

  return {
    ...result,
    data: mergedData,
    pagesCount,
    debouncedQuery,
  };
}

function storageOrNull(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readRecentSearches(): string[] {
  const storage = storageOrNull();
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const value of parsed) {
      if (typeof value !== "string") continue;
      const trimmed = value.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
      if (out.length >= RECENT_SEARCHES_LIMIT) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function recordRecentSearch(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return readRecentSearches();
  const key = trimmed.toLowerCase();
  const next = [
    trimmed,
    ...readRecentSearches().filter((entry) => entry.toLowerCase() !== key),
  ].slice(0, RECENT_SEARCHES_LIMIT);
  const storage = storageOrNull();
  if (storage) {
    try {
      storage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Storage quota/private mode: recent searches become best effort.
    }
  }
  return next;
}
