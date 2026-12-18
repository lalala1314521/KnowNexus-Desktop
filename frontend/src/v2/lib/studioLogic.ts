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

export type ThreadCitationInput = {
  title: string;
  locator?: string;
  snippet?: string;
  sourceId?: string;
  versionId?: string;
  chunkId?: string;
  start?: number;
  end?: number;
  graphId?: string;
  nodeId?: string;
  url?: string;
  external?: boolean;
};

/**
 * Build a canonical clickable deep link for an AI Companion citation when saving
 * a thread into a standalone note. Never invents coordinates for ungrounded claims.
 */
export function buildCitationDeepLink(cite: ThreadCitationInput): string | null {
  if (cite.external && cite.url) {
    try {
      const parsed = new URL(cite.url.trim());
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return null;
    }
    return null;
  }

  if (cite.sourceId && cite.sourceId.trim()) {
    const query = new URLSearchParams();
    if (cite.versionId && cite.versionId.trim()) query.set("version_id", cite.versionId.trim());
    if (cite.chunkId && cite.chunkId.trim()) query.set("chunk", cite.chunkId.trim());
    if (typeof cite.start === "number" && Number.isFinite(cite.start) && cite.start >= 0) {
      query.set("start", String(Math.floor(cite.start)));
    }
    if (typeof cite.end === "number" && Number.isFinite(cite.end) && cite.end >= 0) {
      query.set("end", String(Math.floor(cite.end)));
    }
    const cleanSnippet = (cite.snippet ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (cleanSnippet) query.set("snippet", cleanSnippet);
    const qs = query.toString();
    return `/sources/${encodeURIComponent(cite.sourceId.trim())}${qs ? `?${qs}` : ""}`;
  }

  if (cite.graphId && cite.graphId.trim()) {
    const query = new URLSearchParams();
    query.set("graph", cite.graphId.trim());
    if (cite.nodeId && cite.nodeId.trim()) query.set("focus", cite.nodeId.trim());
    return `/knowledge?${query.toString()}`;
  }

  return null;
}

/**
 * Format a single reference entry for an archived AI Companion note, preserving
 * exact clickable deep links whenever real source/graph/external provenance exists.
 */
export function formatThreadCitationMarkdown(
  cite: ThreadCitationInput,
  index: number,
  displayTitle: string,
): string {
  const safeTitle = (displayTitle || cite.title || "参考资料").replace(/[\r\n]+/g, " ").trim();
  const locator = (cite.locator || "").replace(/[\r\n]+/g, " ").trim();
  const labelText = `${safeTitle}${locator ? `（${locator}）` : ""}`;
  const href = buildCitationDeepLink(cite);
  if (!href) {
    return `- [${index + 1}] ${labelText}`;
  }
  const escapedLabel = labelText.replace(/\\/g, "\\\\").replace(/\[/g, "\\[").replace(/\]/g, "\\]");
  const safeHref = href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  return `- [${index + 1}] [${escapedLabel}](${safeHref})`;
}

const INTERNAL_WORKSPACE_ROUTE_RE = /^\/(?:sources(?:\/[^?#\s]+)?|notes|knowledge|galaxy|search)(?:\?[^#\s]*)?$/;

/**
 * Validate whether an anchor `href` inside Markdown targets an internal KnowNexus
 * workspace route (supports `/sources/...` and `#/sources/...` forms) while rejecting
 * protocol-relative or external URLs.
 */
export function parseInternalWorkspaceHref(href?: string | null): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;
  const normalized = trimmed.startsWith("#/") ? trimmed.slice(1) : trimmed;
  if (!INTERNAL_WORKSPACE_ROUTE_RE.test(normalized)) return null;
  return normalized;
}

export type CompareCaptureRecord = {
  sourceId: string;
  versionId?: string;
  title: string;
  text: string;
};

/**
 * Resolve a side's captured excerpt strictly by `sourceId` so swapping left/right
 * documents or switching the right-hand document never leaks quotes across sources.
 */
export function resolveCompareCaptureForSource(
  capturesBySource: Readonly<Record<string, CompareCaptureRecord>>,
  sourceId?: string | null,
): CompareCaptureRecord | null {
  if (!sourceId) return null;
  const rec = capturesBySource[sourceId];
  if (!rec || rec.sourceId !== sourceId || !rec.text.trim()) return null;
  return rec;
}
