import type {
  Concept,
  GalaxyData,
  GalaxySnapshotConcept,
  GalaxySnapshotPage,
} from "../../../types";
import type { SearchableConcept } from "./galaxySearchIndex";

function foldSearchText(raw: string): string {
  return raw ? raw.toLowerCase().replace(/ß/g, "ss") : "";
}

export type GalaxyDataWithOptionalMeta = GalaxyData & {
  truncated?: boolean;
  coverage?: {
    concepts_returned?: number;
    concepts_total?: number;
    complete?: boolean;
  };
};

export interface GalaxySearchTransportRequest {
  snapshotToken: string;
  query: string;
  limit: number;
  cursor?: string | null;
  domainId?: string | null;
}

export type GalaxySearchTransport = (
  request: GalaxySearchTransportRequest,
  signal: AbortSignal,
) => Promise<GalaxySnapshotPage<GalaxySnapshotConcept>>;

export class GalaxySnapshotStaleError extends Error {
  readonly status = 409;
  readonly snapshotToken: string;

  constructor(snapshotToken: string, message = "星图快照已过期或数据已变化，请刷新后重试") {
    super(message);
    this.name = "GalaxySnapshotStaleError";
    this.snapshotToken = snapshotToken;
  }
}

export function isSnapshotConflictError(error: unknown): boolean {
  if (error instanceof GalaxySnapshotStaleError) return true;
  if (typeof error === "object" && error !== null && "status" in error) {
    return (error as { status?: unknown }).status === 409;
  }
  return false;
}

export function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return (error as { name?: unknown }).name === "AbortError";
}

// ASCII + CJK + digits/punctuation are strictly identical under JS `toLowerCase()`
// and Python `str.casefold()`. For other Unicode codepoints (e.g. `ß`, Turkish `İ`),
// only empty-result verbatim extensions short-circuit; non-empty queries ask backend.
const SAFE_CASEFOLD_RE = /^[\u0020-\u007E\u3000-\u303F\u4E00-\u9FFF\uFF00-\uFFEF]+$/;

function isSafeCompleteSubsetExtension(prevQuery: string, nextQuery: string): boolean {
  if (!SAFE_CASEFOLD_RE.test(prevQuery) || !SAFE_CASEFOLD_RE.test(nextQuery)) {
    return false;
  }
  return foldSearchText(nextQuery).includes(foldSearchText(prevQuery));
}

function matchesSnapshotConceptLiteral(item: GalaxySnapshotConcept, foldedNeedle: string): boolean {
  if (foldSearchText(item.canonical_label).includes(foldedNeedle)) return true;
  if (Array.isArray(item.aliases)) {
    for (let i = 0; i < item.aliases.length; i += 1) {
      if (foldSearchText(item.aliases[i]).includes(foldedNeedle)) return true;
    }
  }
  return false;
}

interface InFlightEntry {
  controller: AbortController;
  promise: Promise<GalaxySnapshotPage<GalaxySnapshotConcept>>;
  refCount: number;
}

interface CompleteRecord {
  query: string;
  domainId: string;
  page: GalaxySnapshotPage<GalaxySnapshotConcept>;
}

export interface GalaxySnapshotSearchClientOptions {
  maxCacheEntries?: number;
  onSnapshotStale?: (staleToken: string) => void;
}

export interface GalaxySearchClientMetrics {
  networkCalls: number;
  cacheHits: number;
  inFlightDedupHits: number;
  prefixShortCircuitHits: number;
  abortedCalls: number;
  staleRejections: number;
}

/**
 * Snapshot-bound, single-flight deduplicating search client for `/api/v1/galaxy/search`.
 *
 * Guarantees:
 * - Cache and in-flight requests are strictly bound to one `snapshotToken`.
 * - Snapshot changes immediately purge cache and abort obsolete in-flight fetches.
 * - HTTP 409 marks the snapshot stale (never cached) and suppresses repeated 409 storms.
 * - Identical `(snapshotToken, domainId, cursor, limit, query)` requests share one promise
 *   and hit bounded LRU cache within the same immutable snapshot.
 * - Complete (`next_cursor === null`) non-paginated queries short-circuit stricter extensions.
 */
export class GalaxySnapshotSearchClient {
  private readonly transport: GalaxySearchTransport;
  private readonly maxCacheEntries: number;
  private readonly onSnapshotStale?: (staleToken: string) => void;
  private activeSnapshotToken: string | null = null;
  private staleSnapshotToken: string | null = null;
  private notifiedStaleToken: string | null = null;
  private cache = new Map<string, GalaxySnapshotPage<GalaxySnapshotConcept>>();
  private inFlight = new Map<string, InFlightEntry>();
  private completeByScope = new Map<string, CompleteRecord[]>();

  readonly metrics: GalaxySearchClientMetrics = {
    networkCalls: 0,
    cacheHits: 0,
    inFlightDedupHits: 0,
    prefixShortCircuitHits: 0,
    abortedCalls: 0,
    staleRejections: 0,
  };

  constructor(
    transport: GalaxySearchTransport,
    options: GalaxySnapshotSearchClientOptions = {},
  ) {
    this.transport = transport;
    this.maxCacheEntries = Math.max(8, options.maxCacheEntries ?? 64);
    this.onSnapshotStale = options.onSnapshotStale;
  }

  getSnapshotToken(): string | null {
    return this.activeSnapshotToken;
  }

  isSnapshotStale(snapshotToken: string | null | undefined): boolean {
    return Boolean(snapshotToken && this.staleSnapshotToken === snapshotToken);
  }

  syncSnapshot(snapshotToken: string | null | undefined): void {
    const normalized = snapshotToken && snapshotToken.trim() ? snapshotToken : null;
    if (normalized === this.activeSnapshotToken) return;
    this.abortAllInFlight();
    this.cache.clear();
    this.completeByScope.clear();
    this.activeSnapshotToken = normalized;
    if (normalized !== this.staleSnapshotToken) {
      this.staleSnapshotToken = null;
      this.notifiedStaleToken = null;
    }
  }

  invalidate(snapshotToken?: string | null): void {
    this.abortAllInFlight();
    this.cache.clear();
    this.completeByScope.clear();
    if (snapshotToken) {
      this.staleSnapshotToken = snapshotToken;
    }
  }

  private abortAllInFlight(): void {
    for (const entry of this.inFlight.values()) {
      if (!entry.controller.signal.aborted) {
        entry.controller.abort();
        this.metrics.abortedCalls += 1;
      }
    }
    this.inFlight.clear();
  }

  private makeKey(
    snapshotToken: string,
    domainId: string,
    cursor: string,
    limit: number,
    query: string,
  ): string {
    return `${snapshotToken}\0${domainId}\0${cursor}\0${limit}\0${query}`;
  }

  private putCache(key: string, page: GalaxySnapshotPage<GalaxySnapshotConcept>): void {
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, page);
    if (this.cache.size > this.maxCacheEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
  }

  private recordCompleteScope(
    domainId: string,
    query: string,
    page: GalaxySnapshotPage<GalaxySnapshotConcept>,
  ): void {
    if (page.next_cursor !== null) return;
    const list = this.completeByScope.get(domainId) ?? [];
    const filtered = list.filter((rec) => rec.query !== query);
    filtered.push({ query, domainId, page });
    if (filtered.length > 24) filtered.shift();
    this.completeByScope.set(domainId, filtered);
  }

  private tryPrefixShortCircuit(
    domainId: string,
    trimmedQuery: string,
    limit: number,
  ): GalaxySnapshotPage<GalaxySnapshotConcept> | null {
    const records = this.completeByScope.get(domainId);
    if (!records || records.length === 0) return null;

    // 1. Zero-match verbatim extension: mathematically guaranteed 0 hits for any Unicode.
    for (let i = records.length - 1; i >= 0; i -= 1) {
      const rec = records[i];
      if (
        rec.page.items.length === 0 &&
        (trimmedQuery.includes(rec.query) || isSafeCompleteSubsetExtension(rec.query, trimmedQuery))
      ) {
        return {
          ...rec.page,
          items: [],
          next_cursor: null,
          totals: {
            ...rec.page.totals,
            matching_concepts: 0,
            query_matches: 0,
          },
          coverage: {
            ...rec.page.coverage,
            page_items: 0,
            matching_concepts: 0,
            has_more: false,
            first_item_id: null,
            last_item_id: null,
            query: trimmedQuery,
          },
        };
      }
    }

    // 2. Complete small superset filtering for ASCII/CJK extensions preserving backend `id_asc` order.
    const folded = foldSearchText(trimmedQuery);
    for (let i = records.length - 1; i >= 0; i -= 1) {
      const rec = records[i];
      if (!isSafeCompleteSubsetExtension(rec.query, trimmedQuery)) continue;
      // Even an ASCII query may have matched a non-ASCII casefold expansion
      // in SQLite. Do not re-filter those rows using JavaScript lowercasing.
      if (rec.page.items.some((item) => !SAFE_CASEFOLD_RE.test(item.canonical_label) ||
          item.aliases?.some((alias) => !SAFE_CASEFOLD_RE.test(alias)))) continue;
      const matched = rec.page.items.filter((item) => matchesSnapshotConceptLiteral(item, folded));
      if (matched.length > limit) continue;
      return {
        ...rec.page,
        items: matched,
        next_cursor: null,
        totals: {
          ...rec.page.totals,
          matching_concepts: matched.length,
          query_matches: matched.length,
        },
        coverage: {
          ...rec.page.coverage,
          page_items: matched.length,
          matching_concepts: matched.length,
          has_more: false,
          first_item_id: matched[0]?.id ?? null,
          last_item_id: matched[matched.length - 1]?.id ?? null,
          query: trimmedQuery,
        },
      };
    }

    return null;
  }

  async search(
    request: GalaxySearchTransportRequest,
    externalSignal?: AbortSignal,
  ): Promise<GalaxySnapshotPage<GalaxySnapshotConcept>> {
    const trimmedQuery = request.query.trim();
    if (!trimmedQuery || trimmedQuery.length > 256) {
      throw new Error("query must contain 1 through 256 characters");
    }

    this.syncSnapshot(request.snapshotToken);

    if (this.staleSnapshotToken === request.snapshotToken) {
      this.metrics.staleRejections += 1;
      throw new GalaxySnapshotStaleError(request.snapshotToken);
    }

    if (externalSignal?.aborted) {
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }

    const domainId = request.domainId ?? "";
    const cursor = request.cursor ?? "";
    const limit = Math.max(1, Math.min(500, Math.floor(request.limit)));
    const key = this.makeKey(request.snapshotToken, domainId, cursor, limit, trimmedQuery);

    const cached = this.cache.get(key);
    if (cached) {
      this.metrics.cacheHits += 1;
      // Refresh LRU order.
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }

    if (!cursor) {
      const derived = this.tryPrefixShortCircuit(domainId, trimmedQuery, limit);
      if (derived) {
        this.metrics.prefixShortCircuitHits += 1;
        this.putCache(key, derived);
        return derived;
      }
    }

    let flight = this.inFlight.get(key);
    if (flight) {
      this.metrics.inFlightDedupHits += 1;
      flight.refCount += 1;
    } else {
      const controller = new AbortController();
      const snapshotAtStart = request.snapshotToken;
      this.metrics.networkCalls += 1;

      const promise = this.transport(
        {
          snapshotToken: snapshotAtStart,
          query: trimmedQuery,
          limit,
          cursor: cursor || null,
          domainId: domainId || null,
        },
        controller.signal,
      )
        .then((page) => {
          // Only cache if this snapshot is still active and not invalidated.
          if (
            this.activeSnapshotToken === snapshotAtStart &&
            this.staleSnapshotToken !== snapshotAtStart
          ) {
            this.putCache(key, page);
            if (!cursor) {
              this.recordCompleteScope(domainId, trimmedQuery, page);
            }
          }
          return page;
        })
        .catch((error: unknown) => {
          if (isSnapshotConflictError(error)) {
            this.metrics.staleRejections += 1;
            if (this.activeSnapshotToken === snapshotAtStart) {
              this.cache.clear();
              this.completeByScope.clear();
              this.staleSnapshotToken = snapshotAtStart;
              if (this.notifiedStaleToken !== snapshotAtStart) {
                this.notifiedStaleToken = snapshotAtStart;
                this.onSnapshotStale?.(snapshotAtStart);
              }
            }
            throw new GalaxySnapshotStaleError(snapshotAtStart);
          }
          throw error;
        })
        .finally(() => {
          if (this.inFlight.get(key)?.controller === controller) {
            this.inFlight.delete(key);
          }
        });

      flight = { controller, promise, refCount: 1 };
      this.inFlight.set(key, flight);
    }

    const activeFlight = flight;
    if (!externalSignal) {
      return activeFlight.promise;
    }

    return new Promise<GalaxySnapshotPage<GalaxySnapshotConcept>>((resolve, reject) => {
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        activeFlight.refCount = Math.max(0, activeFlight.refCount - 1);
        if (activeFlight.refCount === 0 && !activeFlight.controller.signal.aborted) {
          activeFlight.controller.abort();
          this.metrics.abortedCalls += 1;
        }
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        reject(abortErr);
      };

      if (externalSignal.aborted) {
        onAbort();
        return;
      }
      externalSignal.addEventListener("abort", onAbort, { once: true });

      activeFlight.promise.then(
        (page) => {
          if (settled) return;
          settled = true;
          externalSignal.removeEventListener("abort", onAbort);
          resolve(page);
        },
        (err) => {
          if (settled) return;
          settled = true;
          externalSignal.removeEventListener("abort", onAbort);
          reject(err);
        },
      );
    });
  }
}

export interface GalaxySelectionStateInput {
  requestedId: string | null;
  data: GalaxyDataWithOptionalMeta | undefined;
  mergedInto: ReadonlyMap<string, string>;
  byId: ReadonlyMap<string, SearchableConcept>;
  remoteConceptById?: ReadonlyMap<string, SearchableConcept>;
  detailConceptFallback?: Concept | null;
  isFetchingGalaxy: boolean;
  isLoadingDetail?: boolean;
}

export interface GalaxySelectionState {
  requestedId: string | null;
  resolvedId: string | null;
  isMergedRedirect: boolean;
  selectedConcept: SearchableConcept | null;
  detailQueryId: string | null;
  isMissingInCurrentGalaxy: boolean;
}

/**
 * Resolve deep-link & concept selection state without duplicating concept-detail
 * fetches during initial galaxy load or firing 404 requests for missing IDs in
 * non-truncated snapshots. Preserves merged-concept URL redirect semantics.
 */
export function resolveGalaxySelectionState(
  input: GalaxySelectionStateInput,
): GalaxySelectionState {
  const {
    requestedId,
    data,
    mergedInto,
    byId,
    remoteConceptById,
    detailConceptFallback = null,
    isFetchingGalaxy,
    isLoadingDetail = false,
  } = input;

  if (!requestedId) {
    return {
      requestedId: null,
      resolvedId: null,
      isMergedRedirect: false,
      selectedConcept: null,
      detailQueryId: null,
      isMissingInCurrentGalaxy: false,
    };
  }

  // Wait until galaxy snapshot arrives before dispatching detail query so merged
  // IDs resolve to their live winner once instead of fetching loser + winner.
  if (!data) {
    return {
      requestedId,
      resolvedId: requestedId,
      isMergedRedirect: false,
      selectedConcept: null,
      detailQueryId: null,
      isMissingInCurrentGalaxy: false,
    };
  }

  const resolvedId = mergedInto.get(requestedId) ?? requestedId;
  const isMergedRedirect = resolvedId !== requestedId;
  const isTruncated = Boolean(data.truncated || data.coverage?.complete === false);
  const localConcept = byId.get(resolvedId) ?? null;
  const remoteConcept = localConcept ? null : (remoteConceptById?.get(resolvedId) ?? null);
  const fallbackConcept =
    !localConcept && !remoteConcept && isTruncated && detailConceptFallback?.id === resolvedId
      ? detailConceptFallback
      : null;
  const selectedConcept = localConcept ?? remoteConcept ?? fallbackConcept;

  // Fetch concept detail only when the resolved concept exists in the loaded galaxy,
  // was selected from snapshot search, or may exist past the 10k truncation cap.
  const canQueryDetail = Boolean(localConcept || remoteConcept || isTruncated);
  const detailQueryId = canQueryDetail ? resolvedId : null;
  const isMissingInCurrentGalaxy = Boolean(
    !selectedConcept && !isFetchingGalaxy && (!canQueryDetail || !isLoadingDetail),
  );

  return {
    requestedId,
    resolvedId,
    isMergedRedirect,
    selectedConcept,
    detailQueryId,
    isMissingInCurrentGalaxy,
  };
}

export interface PendingConceptSelection {
  requestedId: string | null;
  baseUrlConceptId: string | null;
  baseLocationKey: string;
}

export interface PendingSelectionResolution {
  effectiveRequestedId: string | null;
  shouldClearPending: boolean;
  needsUrlSync: boolean;
}

/**
 * Reconcile an urgent local concept selection against the router URL `?concept=` param.
 * - Immediately reflects clicks inside `GalaxyPage` without waiting for a full-app router
 *   transition (`V2App`/`AppShell`/`DesktopSidebar`), while still syncing the real deep link.
 * - Clears once the router URL catches up, or yields immediately to external navigations
 *   (Back/Forward, external `<Link>`, Tauri window navigation).
 * - Ignores stale self-dispatched URL echoes when the user switches concepts rapidly.
 */
export function resolvePendingConceptSelection(
  urlConceptId: string | null,
  pending: PendingConceptSelection | null,
  selfDispatchedUrlIds?: ReadonlySet<string | null>,
  locationKey?: string,
): PendingSelectionResolution {
  if (!pending) {
    return {
      effectiveRequestedId: urlConceptId,
      shouldClearPending: false,
      needsUrlSync: false,
    };
  }
  if (pending.requestedId === urlConceptId) {
    // A -> B -> A can occur before B reaches the router. A still showing
    // in the original location is not an acknowledgement of the second click.
    const awaitingReplace = locationKey !== undefined && locationKey === pending.baseLocationKey;
    return {
      effectiveRequestedId: urlConceptId,
      shouldClearPending: !awaitingReplace,
      needsUrlSync: awaitingReplace,
    };
  }
  const isExternalNavigation =
    urlConceptId !== pending.baseUrlConceptId &&
    !(selfDispatchedUrlIds && selfDispatchedUrlIds.has(urlConceptId));
  if (isExternalNavigation) {
    return {
      effectiveRequestedId: urlConceptId,
      shouldClearPending: true,
      needsUrlSync: false,
    };
  }
  return {
    effectiveRequestedId: pending.requestedId,
    shouldClearPending: false,
    needsUrlSync: true,
  };
}

/**
 * Compute updated URLSearchParams when selecting or clearing a concept,
 * returning `changed: false` when the URL already reflects the target selection.
 */
export function buildConceptSelectionParams(
  currentParams: URLSearchParams,
  conceptId: string | null,
): { nextParams: URLSearchParams; changed: boolean } {
  const current = currentParams.get("concept");
  if ((conceptId ?? null) === (current ?? null)) {
    return { nextParams: currentParams, changed: false };
  }
  const nextParams = new URLSearchParams(currentParams);
  if (conceptId) nextParams.set("concept", conceptId);
  else nextParams.delete("concept");
  return { nextParams, changed: true };
}

/**
 * Gate canvas-level search query highlighting: when a concept detail, shortest path,
 * or growth replay is active, `GalaxySigmaCanvas` ignores `query` for node highlighting
 * yet still re-runs its selection effect whenever `query` changes. Passing `""` avoids
 * wasted 10k-node/edge scans while preserving highlight restoration once closed.
 */
export function resolveEffectiveCanvasQuery(input: {
  settledQuery: string;
  selectedId: string | null;
  hasPathResult: boolean;
  timelapseActive: boolean;
}): string {
  if (input.selectedId || input.hasPathResult || input.timelapseActive) {
    return "";
  }
  return input.settledQuery.trim();
}
