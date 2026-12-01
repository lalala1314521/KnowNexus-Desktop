export type ReadingFlowBucket = "inbox" | "reading" | "settled";
export type ReadingFlowKey = "all" | ReadingFlowBucket;

/**
 * Classifies a source into exactly one mutually exclusive reading-flow bucket
 * so `inbox + reading + settled === all`.
 */
export function classifyReadingFlow(
  readPct: number,
  graphCount: number,
  annotationCount: number,
): ReadingFlowBucket {
  if (readPct >= 95) return "settled";
  if (readPct >= 1) return "reading";
  if (graphCount > 0 || annotationCount > 0) return "settled";
  return "inbox";
}

export function matchesReadingFlow(
  flow: ReadingFlowKey,
  readPct: number,
  graphCount: number,
  annotationCount: number,
): boolean {
  if (flow === "all") return true;
  return classifyReadingFlow(readPct, graphCount, annotationCount) === flow;
}

export type CitationTextSegment =
  | { kind: "text"; value: string }
  | { kind: "citations"; indices: number[]; raw: string; offset: number };

const CITATION_TOKEN_RE = /\[(\d+(?:\s*[,，、]\s*\d+)*)\]/g;

/**
 * Splits a plain text segment into alternating text and validated 0-based citation groups.
 * Out-of-bounds indices (e.g. `[0]` or `[99]` when citationCount < 99) remain untouched plain text.
 */
export function splitCitationTokens(
  text: string,
  citationCount: number,
): CitationTextSegment[] {
  if (citationCount <= 0 || !text.includes("[")) {
    return [{ kind: "text", value: text }];
  }

  const out: CitationTextSegment[] = [];
  let lastIndex = 0;
  let matchedAny = false;
  CITATION_TOKEN_RE.lastIndex = 0;

  let match = CITATION_TOKEN_RE.exec(text);
  while (match !== null) {
    const nums = match[1]
      .split(/[,，、]/)
      .map((part) => Number.parseInt(part.trim(), 10));
    const allValid =
      nums.length > 0 &&
      nums.every((n) => Number.isInteger(n) && n >= 1 && n <= citationCount);

    if (allValid) {
      matchedAny = true;
      if (match.index > lastIndex) {
        out.push({ kind: "text", value: text.slice(lastIndex, match.index) });
      }
      out.push({
        kind: "citations",
        indices: nums.map((n) => n - 1),
        raw: match[0],
        offset: match.index,
      });
      lastIndex = match.index + match[0].length;
    }

    match = CITATION_TOKEN_RE.exec(text);
  }

  if (!matchedAny) return [{ kind: "text", value: text }];
  if (lastIndex < text.length) {
    out.push({ kind: "text", value: text.slice(lastIndex) });
  }
  return out;
}

export interface MixedReviewItemLike {
  id: string;
  type: string;
  review_id?: string | null;
  concept_id?: string | null;
  pairs?: unknown;
}

export interface MixedReviewSessionLike<TItem extends MixedReviewItemLike> {
  id: string;
  items: TItem[];
}

export interface MixedQueueEntry<TItem extends MixedReviewItemLike> {
  uid: string;
  sessionId: string;
  item: TItem;
  modeTag: string;
}

function extractMatchingPairConceptIds(item: MixedReviewItemLike): string[] {
  if (item.type !== "matching" || !Array.isArray(item.pairs)) return [];
  const ids: string[] = [];
  for (const raw of item.pairs) {
    if (
      raw &&
      typeof raw === "object" &&
      typeof (raw as Record<string, unknown>).concept_id === "string" &&
      typeof (raw as Record<string, unknown>).left === "string" &&
      typeof (raw as Record<string, unknown>).right === "string"
    ) {
      ids.push(String((raw as Record<string, unknown>).concept_id));
    }
  }
  return ids;
}

/**
 * Composes up to 5 real review items from parallel flashcard, feynman, and matching sessions
 * while preserving each item's authentic `sessionId` and avoiding `review_id` / `concept_id` collisions.
 */
export function composeMixedReviewQueue<TItem extends MixedReviewItemLike>(
  flashcardSession: MixedReviewSessionLike<TItem> | null,
  feynmanSession: MixedReviewSessionLike<TItem> | null,
  matchingSession: MixedReviewSessionLike<TItem> | null,
  labelForType: (type: string) => string,
  targetTotal = 5,
): MixedQueueEntry<TItem>[] {
  const toEntries = (
    session: MixedReviewSessionLike<TItem> | null,
  ): MixedQueueEntry<TItem>[] =>
    session && Array.isArray(session.items)
      ? session.items.map((item) => ({
          uid: `mixed::${session.id}::${item.id}`,
          sessionId: session.id,
          item,
          modeTag: labelForType(item.type),
        }))
      : [];

  const fcAll = toEntries(flashcardSession);
  const feyAll = toEntries(feynmanSession);
  const matchAll = toEntries(matchingSession);

  const chosenFlashcards: MixedQueueEntry<TItem>[] = [];
  const chosenMatching: MixedQueueEntry<TItem>[] = [];
  const chosenFeynman: MixedQueueEntry<TItem>[] = [];
  const backfills: MixedQueueEntry<TItem>[] = [];

  const usedItemIds = new Set<string>();
  const usedReviewIds = new Set<string>();
  const usedConceptIds = new Set<string>();

  const markUsed = (entry: MixedQueueEntry<TItem>) => {
    usedItemIds.add(entry.item.id);
    if (entry.item.review_id) usedReviewIds.add(entry.item.review_id);
    if (entry.item.concept_id) usedConceptIds.add(entry.item.concept_id);
  };

  // 1) Pick up to 1 real matching board first so flashcards/feynman avoid overlapping concepts
  const matchingConceptIds = new Set<string>();
  const matchingCandidates = matchAll.filter((e) => e.item.type === "matching");
  const preferredMatch =
    matchingCandidates.find((e) => extractMatchingPairConceptIds(e.item).length >= 2) ??
    matchingCandidates[0];
  if (preferredMatch) {
    chosenMatching.push(preferredMatch);
    markUsed(preferredMatch);
    for (const cid of extractMatchingPairConceptIds(preferredMatch.item)) {
      matchingConceptIds.add(cid);
    }
  }

  // 2) Up to 3 flashcards (preferring concepts not already inside the matching board)
  const fcNoOverlap = fcAll.filter(
    (e) => !e.item.concept_id || !matchingConceptIds.has(e.item.concept_id),
  );
  const fcOrdered = [
    ...fcNoOverlap,
    ...fcAll.filter((e) => e.item.concept_id && matchingConceptIds.has(e.item.concept_id)),
  ];
  for (const entry of fcOrdered) {
    if (chosenFlashcards.length >= 3) break;
    if (usedItemIds.has(entry.item.id)) continue;
    if (entry.item.review_id && usedReviewIds.has(entry.item.review_id)) continue;
    chosenFlashcards.push(entry);
    markUsed(entry);
  }

  // 3) Up to 1 Feynman mini-talk avoiding review_id / concept_id collision
  const feynmanCandidates = feyAll.filter((e) => e.item.type === "feynman");
  const distinctFeynman =
    feynmanCandidates.find(
      (e) =>
        (!e.item.review_id || !usedReviewIds.has(e.item.review_id)) &&
        (!e.item.concept_id ||
          (!usedConceptIds.has(e.item.concept_id) && !matchingConceptIds.has(e.item.concept_id))),
    ) ??
    feynmanCandidates.find(
      (e) =>
        (!e.item.review_id || !usedReviewIds.has(e.item.review_id)) &&
        (!e.item.concept_id || !usedConceptIds.has(e.item.concept_id)),
    ) ??
    feynmanCandidates.find((e) => !e.item.review_id || !usedReviewIds.has(e.item.review_id));
  if (distinctFeynman) {
    chosenFeynman.push(distinctFeynman);
    markUsed(distinctFeynman);
  }

  // 4) Backfill up to targetTotal from remaining real non-colliding items
  const currentCount = () =>
    chosenFlashcards.length + chosenMatching.length + chosenFeynman.length + backfills.length;

  const pool = [...fcAll, ...feyAll, ...matchAll];
  for (const entry of pool) {
    if (currentCount() >= targetTotal) break;
    if (usedItemIds.has(entry.item.id)) continue;
    if (entry.item.review_id && usedReviewIds.has(entry.item.review_id)) continue;
    if (entry.item.concept_id && usedConceptIds.has(entry.item.concept_id)) continue;
    backfills.push(entry);
    markUsed(entry);
  }

  return [...chosenFlashcards, ...chosenMatching, ...chosenFeynman, ...backfills].slice(
    0,
    targetTotal,
  );
}

/**
 * Converts a plain YYYY-MM-DD date or full ISO timestamp into a local calendar YYYY-MM-DD key
 * so UTC timestamps align consistently with local calendar cells.
 */
export function toLocalDateKey(input: string | Date | null | undefined): string | null {
  if (!input) return null;
  if (input instanceof Date) {
    if (!Number.isFinite(input.getTime())) return null;
    return `${input.getFullYear()}-${String(input.getMonth() + 1).padStart(2, "0")}-${String(input.getDate()).padStart(2, "0")}`;
  }
  const trimmed = String(input).trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isFinite(parsed.getTime())) {
    const prefix = trimmed.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : null;
  }
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

export interface HeatmapCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface StudyHeatmapResult {
  cells: HeatmapCell[];
  streak: number;
  activeDays: number;
  latestActiveDate: string | null;
}

export function buildStudyHeatmap(
  counts: Map<string, number>,
  anchorDate: Date = new Date(),
  totalDays = 91,
): StudyHeatmapResult {
  const today = new Date(anchorDate);
  today.setHours(0, 0, 0, 0);

  const cells: HeatmapCell[] = [];
  let maxCount = 0;
  for (let i = totalDays - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toLocalDateKey(d)!;
    const count = counts.get(key) ?? 0;
    if (count > maxCount) maxCount = count;
    cells.push({ date: key, count, level: 0 });
  }

  for (const cell of cells) {
    if (cell.count === 0) cell.level = 0;
    else if (maxCount <= 3) cell.level = Math.min(4, cell.count) as 1 | 2 | 3 | 4;
    else {
      const ratio = cell.count / maxCount;
      cell.level = ratio >= 0.75 ? 4 : ratio >= 0.45 ? 3 : ratio >= 0.2 ? 2 : 1;
    }
  }

  let streak = 0;
  for (let i = cells.length - 1; i >= 0; i -= 1) {
    if (cells[i].count > 0) streak += 1;
    else if (i === cells.length - 1) continue;
    else break;
  }

  const activeDays = cells.filter((c) => c.count > 0).length;
  const latestActiveDate =
    [...cells].reverse().find((c) => c.count > 0)?.date ?? cells[cells.length - 1]?.date ?? null;

  return { cells, streak, activeDays, latestActiveDate };
}
