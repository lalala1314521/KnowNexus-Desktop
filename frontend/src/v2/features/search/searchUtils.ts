import type {
  SearchGroup,
  SearchItem,
  SearchResponse,
  SearchSnippet,
  SearchSnippetMatchSource,
} from "../../../types";

export const SEARCH_PAGE_SIZE = 20;
export const SEARCH_MAX_OFFSET = 1000;

export type SearchType = SearchGroup["type"];

export type SearchTimeRange = "all" | "7d" | "30d" | "90d";

export const SEARCH_TIME_RANGE_OPTIONS: ReadonlyArray<{
  value: SearchTimeRange;
  label: string;
}> = [
  { value: "all", label: "全部时间" },
  { value: "7d", label: "近 7 天" },
  { value: "30d", label: "近 30 天" },
  { value: "90d", label: "近 90 天" },
];

const SEARCH_TIME_RANGE_SET: ReadonlySet<string> = new Set(
  SEARCH_TIME_RANGE_OPTIONS.map((option) => option.value),
);

export function parseSearchTimeRangeParam(raw: string | null | undefined): SearchTimeRange {
  const clean = (raw ?? "").trim().toLowerCase();
  if (SEARCH_TIME_RANGE_SET.has(clean)) {
    return clean as SearchTimeRange;
  }
  return "all";
}

export function parseSearchTitleOnlyParam(raw: string | null | undefined): boolean {
  const clean = (raw ?? "").trim().toLowerCase();
  return clean === "1" || clean === "true";
}

export function parseSearchSpaceParam(raw: string | null | undefined): string {
  return (raw ?? "").trim();
}

export type SearchResultEntry = {
  type: SearchType;
  item: SearchItem;
};

export type SnippetSegment = {
  text: string;
  highlighted: boolean;
};

export type SnippetPresentation = {
  segments: SnippetSegment[];
  contextLabel: string;
  matchedIn: SearchSnippetMatchSource | null;
  showContextBadge: boolean;
};

export const SEARCH_TYPE_ORDER: readonly SearchType[] = [
  "source",
  "note",
  "annotation",
  "graph",
  "space",
];

export const SEARCH_TYPE_LABELS: Record<SearchType, string> = {
  source: "资料正文",
  note: "随记",
  annotation: "划线摘录",
  graph: "线索白板",
  space: "空间",
};

const SEARCH_TYPE_SET: ReadonlySet<string> = new Set(SEARCH_TYPE_ORDER);

export function isSearchType(value: string | null | undefined): value is SearchType {
  return typeof value === "string" && SEARCH_TYPE_SET.has(value);
}

export function normalizeSearchTypes(raw: readonly string[] | string | null | undefined): SearchType[] {
  if (!raw) return [];
  const values = typeof raw === "string" ? raw.split(",") : raw;
  const picked = new Set<SearchType>();
  for (const value of values) {
    const clean = value.trim();
    if (isSearchType(clean)) picked.add(clean);
  }
  return SEARCH_TYPE_ORDER.filter((type) => picked.has(type));
}

export function parseSearchTypeParam(raw: string | null | undefined): SearchType[] {
  return normalizeSearchTypes(raw);
}

export function serializeSearchTypes(types: readonly SearchType[]): string {
  return normalizeSearchTypes(types).join(",");
}

export function flattenSearchGroups(groups: SearchGroup[] | undefined): SearchResultEntry[] {
  if (!groups) return [];
  const entries: SearchResultEntry[] = [];
  for (const group of groups) {
    for (const item of group.items) {
      entries.push({ type: group.type, item });
    }
  }
  return entries;
}

export function searchEntryKey(entry: SearchResultEntry): string {
  return `${entry.type}:${entry.item.id}`;
}

function appendSnippetLocator(params: URLSearchParams, snippet: SearchSnippet | undefined): void {
  if (!snippet) return;
  if (snippet.version_id) params.set("version_id", snippet.version_id);
  if (snippet.chunk_id) params.set("chunk", snippet.chunk_id);
  if (typeof snippet.start === "number" && Number.isFinite(snippet.start)) {
    params.set("start", String(snippet.start));
  }
  if (typeof snippet.end === "number" && Number.isFinite(snippet.end)) {
    params.set("end", String(snippet.end));
  }
  const snippetText = (snippet.text || "").slice(0, 160);
  if (snippetText) params.set("snippet", snippetText);
}

export function sourceLocatorHref(sourceId: string, snippet?: SearchSnippet): string {
  const params = new URLSearchParams();
  appendSnippetLocator(params, snippet);
  const suffix = params.toString();
  return `/sources/${encodeURIComponent(sourceId)}${suffix ? `?${suffix}` : ""}`;
}

export function searchItemHref(type: SearchType, item: SearchItem): string {
  switch (type) {
    case "source":
      return sourceLocatorHref(item.id, item.snippets[0]);
    case "annotation": {
      const located = item.snippets.find((snippet) => Boolean(snippet.source_id));
      if (!located?.source_id) return "/sources";
      if (typeof located.start === "number" && typeof located.end === "number") {
        return sourceLocatorHref(located.source_id, located);
      }
      return sourceLocatorHref(located.source_id, {
        ...located,
        chunk_id: undefined,
        start: undefined,
        end: undefined,
        text: item.title,
      });
    }
    case "note":
      return `/notes?id=${encodeURIComponent(item.id)}`;
    case "graph":
      return `/knowledge?graph=${encodeURIComponent(item.id)}`;
    case "space":
      return `/sources?space=${encodeURIComponent(item.id)}`;
    default:
      return "/sources";
  }
}

export function sliceSnippetRanges(
  text: string,
  ranges: ReadonlyArray<readonly [number, number]> | undefined,
): SnippetSegment[] {
  if (!text) return [];
  const length = text.length;
  const valid = (ranges ?? [])
    .map(([start, end]) => {
      const safeStart = Math.max(0, Math.min(Math.floor(start), length));
      const safeEnd = Math.max(0, Math.min(Math.floor(end), length));
      return [safeStart, safeEnd] as const;
    })
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const segments: SnippetSegment[] = [];
  let cursor = 0;
  for (const [start, end] of valid) {
    if (start < cursor) {
      const previous = segments[segments.length - 1];
      if (previous?.highlighted && end > cursor) {
        previous.text += text.slice(cursor, end);
        cursor = end;
      }
      continue;
    }
    if (start > cursor) segments.push({ text: text.slice(cursor, start), highlighted: false });
    segments.push({ text: text.slice(start, end), highlighted: true });
    cursor = end;
  }
  if (cursor < length) segments.push({ text: text.slice(cursor), highlighted: false });
  return segments;
}

/**
 * Highlight matched terms (extracted from backend highlight ranges or fallback query)
 * inside an already-cleaned plain-text search snippet.
 * When `matchedIn === "context"`, never force-highlight terms inside the body snippet.
 */
export function highlightCleanSnippet(
  cleanedText: string,
  rawText: string,
  ranges: SearchSnippet["ranges"] | undefined,
  fallbackQuery?: string,
  cleanToken?: (raw: string) => string,
  matchedIn?: SearchSnippet["matched_in"],
): SnippetSegment[] {
  const cleaned = cleanedText.trim();
  if (!cleaned) return [];
  if (matchedIn === "context") {
    return [{ text: cleaned, highlighted: false }];
  }

  const termSet = new Set<string>();
  for (const seg of sliceSnippetRanges(rawText, ranges)) {
    if (!seg.highlighted) continue;
    const token = (cleanToken ? cleanToken(seg.text) : seg.text).trim();
    if (token.length > 0) termSet.add(token);
  }
  if (termSet.size === 0 && fallbackQuery) {
    for (const part of fallbackQuery.trim().split(/\s+/)) {
      if (part.length > 0) termSet.add(part);
    }
  }
  if (termSet.size === 0) {
    return [{ text: cleaned, highlighted: false }];
  }

  // Prefer longer matched phrases first so multi-word highlights don't fragment
  const terms = Array.from(termSet).sort((a, b) => b.length - a.length);
  const lowerClean = cleaned.toLowerCase();
  const matchedRanges: Array<[number, number]> = [];
  for (const term of terms) {
    const needle = term.toLowerCase();
    if (!needle) continue;
    let from = 0;
    while (from < lowerClean.length) {
      const hit = lowerClean.indexOf(needle, from);
      if (hit < 0) break;
      matchedRanges.push([hit, hit + needle.length]);
      from = hit + needle.length;
    }
  }
  if (matchedRanges.length === 0) {
    return [{ text: cleaned, highlighted: false }];
  }
  return sliceSnippetRanges(cleaned, matchedRanges);
}

export function normalizeSnippetMatchSource(
  raw: SearchSnippet["matched_in"] | string | null | undefined,
): SearchSnippetMatchSource | null {
  if (raw === "body" || raw === "context" || raw === "mixed") return raw;
  return null;
}

/**
 * Resolve clean display segments and optional structure-context badge for a search snippet.
 * - `matched_in === "context"`: show context badge, NEVER force-highlight body text.
 * - `matched_in === "mixed"`: show context badge when `context_label` is present, highlight body.
 * - `matched_in === "body"` or legacy omitted: highlight body without extra context badge.
 */
export function resolveSnippetPresentation(
  snippet: SearchSnippet,
  fallbackQuery: string,
  cleanText: (raw: string, maxLen?: number) => string,
  maxLen = 220,
): SnippetPresentation {
  const matchedIn = normalizeSnippetMatchSource(snippet.matched_in);
  const rawLabel = typeof snippet.context_label === "string" ? snippet.context_label.trim() : "";
  const cleaned = cleanText(snippet.text, maxLen).trim();

  if (matchedIn === "context") {
    return {
      segments: cleaned ? [{ text: cleaned, highlighted: false }] : [],
      contextLabel: rawLabel || "上下文命中",
      matchedIn: "context",
      showContextBadge: true,
    };
  }

  const segments = highlightCleanSnippet(
    cleaned,
    snippet.text,
    snippet.ranges,
    fallbackQuery,
    (token) => cleanText(token),
    matchedIn,
  );
  const showContextBadge = matchedIn === "mixed" && rawLabel.length > 0;
  return {
    segments,
    contextLabel: showContextBadge ? rawLabel : "",
    matchedIn,
    showContextBadge,
  };
}

/** Count total items returned across all groups in a single search response page. */
export function countSearchResponseItems(response: SearchResponse | undefined): number {
  if (!response?.groups) return 0;
  let count = 0;
  for (const group of response.groups) {
    count += group.items.length;
  }
  return count;
}

/**
 * Compute the next pagination offset for `useInfiniteQuery`.
 * Stops cleanly when the last page is empty, all reported hits have been fetched,
 * or the backend offset cap (`SEARCH_MAX_OFFSET`) would be exceeded.
 */
export function computeNextSearchOffset(
  lastPage: SearchResponse | undefined,
  lastPageOffset: number,
  maxOffset = SEARCH_MAX_OFFSET,
): number | undefined {
  if (!lastPage) return undefined;
  const pageCount = countSearchResponseItems(lastPage);
  if (pageCount <= 0) return undefined;
  const nextOffset = Math.max(0, Math.floor(lastPageOffset)) + pageCount;
  if (nextOffset >= lastPage.total || nextOffset > maxOffset) {
    return undefined;
  }
  return nextOffset;
}

/** Remaining unloaded hits for UI display ("剩余 N 条"). */
export function computeRemainingSearchCount(total: number, loadedCount: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(loadedCount)) return 0;
  return Math.max(0, Math.floor(total) - Math.max(0, Math.floor(loadedCount)));
}

/**
 * Merge paginated `SearchResponse` slices into a single response object while
 * preserving canonical group order and deduplicating items by `(type, id)`.
 */
export function mergeSearchPages(
  pages: ReadonlyArray<SearchResponse> | undefined,
): SearchResponse | undefined {
  if (!pages || pages.length === 0) return undefined;
  if (pages.length === 1) return pages[0];

  const latest = pages[pages.length - 1];
  const groupOrder: SearchType[] = [];
  const itemsByType = new Map<SearchType, SearchItem[]>();
  const seenIdsByType = new Map<SearchType, Set<string>>();

  for (const page of pages) {
    for (const group of page.groups) {
      let bucket = itemsByType.get(group.type);
      let seen = seenIdsByType.get(group.type);
      if (!bucket || !seen) {
        bucket = [];
        seen = new Set<string>();
        itemsByType.set(group.type, bucket);
        seenIdsByType.set(group.type, seen);
        groupOrder.push(group.type);
      }
      for (const item of group.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        bucket.push(item);
      }
    }
  }

  const orderedTypes = SEARCH_TYPE_ORDER.filter((type) => itemsByType.has(type));
  for (const type of groupOrder) {
    if (!orderedTypes.includes(type)) orderedTypes.push(type);
  }

  const mergedGroups: SearchGroup[] = orderedTypes.map((type) => ({
    type,
    items: itemsByType.get(type) ?? [],
  }));

  return {
    query: latest.query,
    took_ms: pages[0].took_ms,
    total: latest.total,
    counts: latest.counts,
    degraded: pages.some((page) => page.degraded),
    scan_mode: latest.scan_mode,
    indexing_count: latest.indexing_count,
    groups: mergedGroups,
  };
}
