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
