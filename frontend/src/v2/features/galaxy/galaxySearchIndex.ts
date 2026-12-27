import type { Concept, ConceptLink, GalaxySnapshotConcept } from "../../../types";

export type ConceptCopyCleaner = (raw?: string | null) => string;

export type SearchableConcept = Concept & {
  aliases?: readonly string[];
};

export interface GalaxyRegionInfo {
  id: string;
  label: string;
  color: string;
  count: number;
  source?: "domain" | "louvain" | "isolated";
}

export type GalaxyMatchSource = "canonical" | "alias" | "summary";

export interface GalaxySearchMatch {
  concept: SearchableConcept;
  tier: number;
  matchSource: GalaxyMatchSource;
  matchedAlias: string | null;
  fromTruncatedRemote?: boolean;
  order: number;
}

export interface LocalGalaxySearchResult {
  matches: GalaxySearchMatch[];
  total: number;
  needle: string;
  domainFilter: string;
  mode: "canvas" | "list";
  candidateIndices?: number[];
}

interface PreparedConceptEntry {
  concept: SearchableConcept;
  order: number;
  id: string;
  regionCanvas: string | null;
  regionList: string;
  labelFold: string;
  aliasRaw: readonly string[];
  aliasFold: readonly string[];
  rawSummary: string;
  cleanedSummary: string | null;
  cleanedSummaryFold: string | null;
}

export interface GalaxySearchIndex {
  readonly concepts: readonly SearchableConcept[];
  readonly entries: readonly PreparedConceptEntry[];
  readonly byId: ReadonlyMap<string, PreparedConceptEntry>;
  readonly canvasByRegion: ReadonlyMap<string, readonly number[]>;
  readonly listByRegion: ReadonlyMap<string, readonly number[]>;
  getCleanedSummary(conceptId: string): string;
  getCleanedSummaryFold(conceptId: string): string;
}

/**
 * Unicode-aware casefold matching backend `galaxy_casefold` for common Latin
 * expansions (e.g. German sharp-S `ß` -> `ss`) while keeping `%`, `_`, `*`
 * strictly literal.
 */
export function foldSearchText(raw: string): string {
  if (!raw) return "";
  const lower = raw.toLowerCase();
  return lower.includes("ß") ? lower.replace(/ß/g, "ss") : lower;
}

// Conservative trigger guard: if none of these characters/patterns appear and
// the text is a single sentence without repeated space-separated tokens,
// `cleanConceptCopy` reduces to a simple trim with bit-for-bit identical output.
const CLEANUP_TRIGGER_RE =
  /[![\]()<>*_`#~|\\^=%/]|https?:|www\.|\bclaim-|来源自|出自|来自|中提及|中出现|引文已核验|逐字核验|依据[：:]|证据[：:]|[\r\n\t]|\s{2,}|^[\s;；，,。:：·-]|[\s;；，,。:：·-]$|(?:\.(?:png|jpe?g|gif|webp|svg|bmp|ico|html?|pdf)\b)/i;

const MULTI_SENTENCE_RE = /[。！？!?;；]./;

const LEADING_ALNUM_RE = /^[\p{L}\p{N}_]/u;

// Mathematically sound O(T) guard for `deduplicateAdjacentSentences`:
// if every space-separated token starts with a letter/digit and all leading
// characters are pairwise distinct, no two adjacent token spans can ever share
// the same normalized prefix. Otherwise fall back to full `cleanPlainSummary`.
function hasPossibleRepeatedPhrase(text: string): boolean {
  if (!text.includes(" ")) return false;
  const tokens = text.split(" ");
  if (tokens.length < 2) return false;
  const seen = new Set<string>();
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (!tok || !LEADING_ALNUM_RE.test(tok)) return true;
    const ch = tok[0].toLowerCase();
    if (seen.has(ch)) return true;
    seen.add(ch);
  }
  return false;
}

export function createConceptCopyCleaner(
  cleanPlain: (raw?: string | null) => string,
  cleanPreview: (raw?: string | null) => string,
): ConceptCopyCleaner {
  return function cleanConceptCopy(raw?: string | null): string {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (
      !CLEANUP_TRIGGER_RE.test(trimmed) &&
      !MULTI_SENTENCE_RE.test(trimmed) &&
      !hasPossibleRepeatedPhrase(trimmed)
    ) {
      return trimmed;
    }
    const cleaned = cleanPreview(cleanPlain(raw));
    if (!cleaned) return "";
    return cleaned
      .replace(/(?:关系)?命题\s*claim-[\w-]+[^。；;]*[。；;\s]*/giu, "")
      .replace(/\bclaim-\d+\b/giu, "")
      .replace(/^[\s;；，,。:：·-]+/, "")
      .replace(/\s+/g, " ")
      .trim();
  };
}

const defaultConceptCopyCleaner: ConceptCopyCleaner = (raw?: string | null) =>
  raw ? raw.replace(/\s+/g, " ").trim() : "";

function getEntryCleanedSummary(
  entry: PreparedConceptEntry,
  cleaner: ConceptCopyCleaner,
): string {
  if (entry.cleanedSummary === null) {
    entry.cleanedSummary = cleaner(entry.rawSummary);
  }
  return entry.cleanedSummary;
}

function getEntryCleanedSummaryFold(
  entry: PreparedConceptEntry,
  cleaner: ConceptCopyCleaner,
): string {
  if (entry.cleanedSummaryFold === null) {
    entry.cleanedSummaryFold = foldSearchText(getEntryCleanedSummary(entry, cleaner));
  }
  return entry.cleanedSummaryFold;
}

/**
 * Build a reusable search & cleaned-summary index bound to one `(concepts, conceptCommunityMap)`
 * snapshot. Avoids per-keystroke regex cleaning and enables O(region) scoped scans.
 */
export function buildGalaxySearchIndex(
  concepts: readonly SearchableConcept[],
  conceptCommunityMap: Readonly<Record<string, GalaxyRegionInfo>>,
  cleanSummary: ConceptCopyCleaner = defaultConceptCopyCleaner,
): GalaxySearchIndex {
  const entries = new Array<PreparedConceptEntry>(concepts.length);
  const byId = new Map<string, PreparedConceptEntry>();
  const canvasByRegion = new Map<string, number[]>();
  const listByRegion = new Map<string, number[]>();

  for (let i = 0; i < concepts.length; i += 1) {
    const c = concepts[i];
    const regionCanvas = conceptCommunityMap[c.id]?.id ?? null;
    const regionList = regionCanvas ?? c.domain_id ?? "unassigned";
    const aliasRaw = Array.isArray(c.aliases) && c.aliases.length > 0 ? c.aliases : [];
    const aliasFold = aliasRaw.length > 0 ? aliasRaw.map((a) => foldSearchText(a)) : [];

    const entry: PreparedConceptEntry = {
      concept: c,
      order: i,
      id: c.id,
      regionCanvas,
      regionList,
      labelFold: foldSearchText(c.canonical_label),
      aliasRaw,
      aliasFold,
      rawSummary: c.summary || c.description || "",
      cleanedSummary: null,
      cleanedSummaryFold: null,
    };
    entries[i] = entry;
    byId.set(c.id, entry);

    if (regionCanvas !== null) {
      let bucket = canvasByRegion.get(regionCanvas);
      if (!bucket) {
        bucket = [];
        canvasByRegion.set(regionCanvas, bucket);
      }
      bucket.push(i);
    }

    let listBucket = listByRegion.get(regionList);
    if (!listBucket) {
      listBucket = [];
      listByRegion.set(regionList, listBucket);
    }
    listBucket.push(i);
  }

  return {
    concepts,
    entries,
    byId,
    canvasByRegion,
    listByRegion,
    getCleanedSummary(conceptId: string): string {
      const entry = byId.get(conceptId);
      return entry ? getEntryCleanedSummary(entry, cleanSummary) : "";
    },
    getCleanedSummaryFold(conceptId: string): string {
      const entry = byId.get(conceptId);
      return entry ? getEntryCleanedSummaryFold(entry, cleanSummary) : "";
    },
  };
}

export function classifyConceptMatch(
  labelFold: string,
  aliasRaw: readonly string[],
  aliasFold: readonly string[],
  needle: string,
): { tier: number; matchSource: "canonical" | "alias"; matchedAlias: string | null } | null {
  if (labelFold === needle) {
    return { tier: 0, matchSource: "canonical", matchedAlias: null };
  }
  if (labelFold.startsWith(needle)) {
    return { tier: 1, matchSource: "canonical", matchedAlias: null };
  }
  if (labelFold.includes(needle)) {
    return { tier: 2, matchSource: "canonical", matchedAlias: null };
  }
  let substringAlias: string | null = null;
  for (let j = 0; j < aliasFold.length; j += 1) {
    const af = aliasFold[j];
    if (af === needle || af.startsWith(needle)) {
      return { tier: 3, matchSource: "alias", matchedAlias: aliasRaw[j] };
    }
    if (substringAlias === null && af.includes(needle)) {
      substringAlias = aliasRaw[j];
    }
  }
  if (substringAlias !== null) {
    return { tier: 4, matchSource: "alias", matchedAlias: substringAlias };
  }
  return null;
}

export interface LocalGalaxySearchOptions {
  query: string;
  domainFilter: string;
  mode: "canvas" | "list";
  limit?: number;
  previous?: LocalGalaxySearchResult | null;
}

/**
 * Query the prepared index with deterministic O(N) tiered relevance + original
 * `mention_count DESC, updated_at DESC, id ASC` tie-breaking, plus incremental
 * candidate narrowing when the user extends a previous query.
 */
export function queryGalaxySearchIndex(
  index: GalaxySearchIndex,
  options: LocalGalaxySearchOptions,
): LocalGalaxySearchResult {
  const { query, domainFilter, mode, limit, previous } = options;
  const trimmed = query.trim();
  const needle = foldSearchText(trimmed);

  if (!needle) {
    if (mode === "canvas") {
      return { matches: [], total: 0, needle: "", domainFilter, mode };
    }
    const indices =
      domainFilter === "all"
        ? null
        : (index.listByRegion.get(domainFilter) ?? []);
    const matches: GalaxySearchMatch[] = [];
    if (indices === null) {
      for (let i = 0; i < index.entries.length; i += 1) {
        const entry = index.entries[i];
        matches.push({
          concept: entry.concept,
          tier: 0,
          matchSource: "canonical",
          matchedAlias: null,
          order: entry.order,
        });
      }
    } else {
      for (let k = 0; k < indices.length; k += 1) {
        const entry = index.entries[indices[k]];
        matches.push({
          concept: entry.concept,
          tier: 0,
          matchSource: "canonical",
          matchedAlias: null,
          order: entry.order,
        });
      }
    }
    return { matches, total: matches.length, needle: "", domainFilter, mode };
  }

  // Incremental refinement: if the user extended the previous query in the same
  // scope/mode and we have the exact matched indices, only scan that subset.
  let scanIndices: readonly number[] | null = null;
  if (
    previous &&
    previous.mode === mode &&
    previous.domainFilter === domainFilter &&
    previous.needle.length > 0 &&
    previous.candidateIndices !== undefined &&
    needle.includes(previous.needle)
  ) {
    scanIndices = previous.candidateIndices;
  } else if (domainFilter !== "all") {
    scanIndices =
      mode === "canvas"
        ? (index.canvasByRegion.get(domainFilter) ?? [])
        : (index.listByRegion.get(domainFilter) ?? []);
  }

  const maxPerBucket = typeof limit === "number" && limit > 0 ? limit : Infinity;
  const buckets: GalaxySearchMatch[][] = [[], [], [], [], [], []];
  // Preserve all matching indices independently of the six visible suggestions.
  const candidateIndices: number[] = [];
  let total = 0;

  const visit = (entryIdx: number) => {
    const entry = index.entries[entryIdx];
    const labelOrAlias = classifyConceptMatch(
      entry.labelFold,
      entry.aliasRaw,
      entry.aliasFold,
      needle,
    );
    if (labelOrAlias !== null) {
      total += 1;
      if (candidateIndices) candidateIndices.push(entryIdx);
      const bucket = buckets[labelOrAlias.tier];
      if (bucket.length < maxPerBucket) {
        bucket.push({
          concept: entry.concept,
          tier: labelOrAlias.tier,
          matchSource: labelOrAlias.matchSource,
          matchedAlias: labelOrAlias.matchedAlias,
          order: entry.order,
        });
      }
      return;
    }

    if (mode === "list" && entry.rawSummary) {
      if (index.getCleanedSummaryFold(entry.id).includes(needle)) {
        total += 1;
        if (candidateIndices) candidateIndices.push(entryIdx);
        const bucket = buckets[5];
        if (bucket.length < maxPerBucket) {
          bucket.push({
            concept: entry.concept,
            tier: 5,
            matchSource: "summary",
            matchedAlias: null,
            order: entry.order,
          });
        }
      }
    }
  };

  if (scanIndices !== null) {
    for (let i = 0; i < scanIndices.length; i += 1) {
      visit(scanIndices[i]);
    }
  } else {
    for (let i = 0; i < index.entries.length; i += 1) {
      visit(i);
    }
  }

  const cap = typeof limit === "number" && limit > 0 ? limit : total;
  const matches: GalaxySearchMatch[] = [];
  for (let tier = 0; tier < buckets.length && matches.length < cap; tier += 1) {
    const bucket = buckets[tier];
    for (let i = 0; i < bucket.length && matches.length < cap; i += 1) {
      matches.push(bucket[i]);
    }
  }

  return {
    matches,
    total,
    needle,
    domainFilter,
    mode,
    candidateIndices,
  };
}

export function canvasMatchIds(
  index: GalaxySearchIndex, result: LocalGalaxySearchResult, remote: readonly { id: string }[],
): Set<string> {
  const ids = new Set<string>();
  for (const i of result.candidateIndices ?? []) ids.add(index.entries[i].id);
  for (const { id } of remote) if (index.byId.has(id)) ids.add(id);
  return ids;
}

export function adaptSnapshotConcept(item: GalaxySnapshotConcept): SearchableConcept {
  return {
    id: item.id,
    canonical_label: item.canonical_label,
    summary: item.summary ?? undefined,
    domain_id: item.domain_id,
    mention_count: item.mention_count ?? 0,
    aliases: item.aliases,
  };
}

export interface MergeRemoteSearchOptions {
  local: LocalGalaxySearchResult;
  remoteItems: readonly GalaxySnapshotConcept[];
  query: string;
  mode: "canvas" | "list";
  domainFilter: string;
  isBackendDomainFilter: boolean;
  effectiveHideIsolated: boolean;
  dataTruncated: boolean;
  allConceptsById: ReadonlyMap<string, SearchableConcept>;
  visibleConceptsById: ReadonlyMap<string, SearchableConcept>;
  conceptCommunityMap: Readonly<Record<string, GalaxyRegionInfo>>;
  limit?: number;
}

/**
 * Merge backend `/api/v1/galaxy/search` results (which include SQLite aliases and
 * concepts beyond the 10k `legacy_galaxy` cap) into local matches while strictly
 * respecting current UI scope (`domainFilter`, `effectiveHideIsolated`) and
 * deterministic sorting.
 */
export function mergeLocalAndRemoteGalaxyMatches(
  options: MergeRemoteSearchOptions,
): { matches: GalaxySearchMatch[]; total: number; addedRemoteCount: number } {
  const {
    local,
    remoteItems,
    query,
    mode,
    domainFilter,
    isBackendDomainFilter,
    effectiveHideIsolated,
    dataTruncated,
    allConceptsById,
    visibleConceptsById,
    conceptCommunityMap,
    limit,
  } = options;

  const needle = foldSearchText(query.trim());
  if (!needle || remoteItems.length === 0) {
    return { matches: local.matches, total: local.total, addedRemoteCount: 0 };
  }

  const byId = new Map<string, GalaxySearchMatch>();
  for (const m of local.matches) {
    byId.set(m.concept.id, m);
  }

  let addedRemoteCount = 0;
  const baseOrderOffset = allConceptsById.size + 1;

  for (let i = 0; i < remoteItems.length; i += 1) {
    const item = remoteItems[i];
    const inAll = allConceptsById.has(item.id);
    const inVisible = visibleConceptsById.has(item.id);

    // Respect "仅看关联网络": never re-introduce a known isolated concept.
    if (effectiveHideIsolated && inAll && !inVisible) continue;
    // If not in the loaded galaxy and the galaxy is NOT truncated, ignore stale/foreign items.
    if (!inAll && !dataTruncated) continue;
    // In a truncated galaxy while hiding isolated nodes, we can't verify isolated status for unloaded nodes.
    if (!inAll && effectiveHideIsolated) continue;

    // Respect current region/domain filter strictly.
    if (domainFilter !== "all") {
      if (inVisible) {
        const region =
          mode === "canvas"
            ? conceptCommunityMap[item.id]?.id
            : (conceptCommunityMap[item.id]?.id ?? item.domain_id ?? "unassigned");
        if (region !== domainFilter) continue;
      } else {
        if (!isBackendDomainFilter || item.domain_id !== domainFilter) continue;
      }
    }

    const labelFold = foldSearchText(item.canonical_label);
    const aliases = Array.isArray(item.aliases) ? item.aliases : [];
    const aliasFold = aliases.map((a) => foldSearchText(a));
    const classified = classifyConceptMatch(labelFold, aliases, aliasFold, needle);
    const tier = classified ? classified.tier : 4;
    const matchSource: GalaxyMatchSource = classified ? classified.matchSource : "alias";
    const matchedAlias = classified ? classified.matchedAlias : (aliases[0] ?? null);

    const existing = byId.get(item.id);
    if (existing) {
      // Upgrade match metadata if remote revealed a better canonical/alias match.
      if (tier < existing.tier || (!existing.matchedAlias && matchedAlias)) {
        byId.set(item.id, {
          ...existing,
          tier: Math.min(existing.tier, tier),
          matchSource: tier < existing.tier ? matchSource : existing.matchSource,
          matchedAlias: existing.matchedAlias ?? matchedAlias,
          concept: { ...existing.concept, aliases: aliases.length > 0 ? aliases : existing.concept.aliases },
        });
      }
      continue;
    }

    const baseConcept = visibleConceptsById.get(item.id) ?? allConceptsById.get(item.id);
    const concept: SearchableConcept = baseConcept
      ? { ...baseConcept, aliases }
      : adaptSnapshotConcept(item);

    addedRemoteCount += 1;
    byId.set(item.id, {
      concept,
      tier,
      matchSource,
      matchedAlias,
      fromTruncatedRemote: !inVisible,
      order: baseOrderOffset + i,
    });
  }

  const merged = [...byId.values()].sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    const aMentions = a.concept.mention_count ?? 0;
    const bMentions = b.concept.mention_count ?? 0;
    if (aMentions !== bMentions) return bMentions - aMentions;
    if (a.order !== b.order) return a.order - b.order;
    return a.concept.id < b.concept.id ? -1 : a.concept.id > b.concept.id ? 1 : 0;
  });

  const capped = typeof limit === "number" && limit > 0 ? merged.slice(0, limit) : merged;
  return {
    matches: capped,
    total: local.total + addedRemoteCount,
    addedRemoteCount,
  };
}

/**
 * Collision-free, zero-string-key connectivity & degree computation replacing
 * `JSON.stringify([a, b])` across large link lists.
 */
export function computeConceptConnectivity(
  byId: ReadonlyMap<string, Concept>,
  links: readonly ConceptLink[],
): { connectedConceptIds: Set<string>; degreeByConceptId: Map<string, number> } {
  const connected = new Set<string>();
  const degrees = new Map<string, number>();
  const seenNeighbors = new Map<string, Set<string>>();

  for (let i = 0; i < links.length; i += 1) {
    const l = links[i];
    const from = l.from_concept;
    const to = l.to_concept;
    if (l.status === "rejected" || from === to || !byId.has(from) || !byId.has(to)) {
      continue;
    }
    const a = from < to ? from : to;
    const b = from < to ? to : from;
    let neighbors = seenNeighbors.get(a);
    if (!neighbors) {
      neighbors = new Set<string>();
      seenNeighbors.set(a, neighbors);
    } else if (neighbors.has(b)) {
      continue;
    }
    neighbors.add(b);
    connected.add(from);
    connected.add(to);
    degrees.set(from, (degrees.get(from) ?? 0) + 1);
    degrees.set(to, (degrees.get(to) ?? 0) + 1);
  }

  return { connectedConceptIds: connected, degreeByConceptId: degrees };
}
