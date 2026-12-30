import type { V2Citation } from "../stores/askSessionStore";
import type { DocumentLocator } from "../features/workspace/DocumentPane";

export type ReaderTarget = {
  sourceId: string;
  versionId?: string;
  locator?: DocumentLocator | null;
};

// History holds identifiers and scroll fractions only. Never store document text or a return URL.
export type ReadingPoint = { sourceId: string; versionId?: string; ratio?: number; pdfPage?: number };

export type ReadingOrigin = {
  mode: "source" | "ask";
  threadId?: string;
  left?: ReadingPoint;
  right?: ReadingPoint;
};

export function matchingPosition(point: ReadingPoint | undefined, sourceId: string, versionId: string) {
  return versionId && point?.sourceId === sourceId && point.versionId === versionId ? point : undefined;
}

function offset(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : undefined;
}

export function readTarget(sourceId: string, params: URLSearchParams, side: "left" | "right"): ReaderTarget {
  const get = (key: string) => params.get(side === "right" ? "compare_" + key : key);
  const start = offset(get("start"));
  const end = offset(get("end"));
  const chunkId = get("chunk") || undefined;
  const snippet = get("snippet") || undefined;
  const range = start != null && end != null && end > start ? { start, end } : null;
  return {
    sourceId,
    versionId: get("version_id") || undefined,
    locator: range || chunkId || snippet ? { ...range, chunkId, snippet } : null,
  };
}

export function withReaderTarget(params: URLSearchParams, side: "left" | "right", target: ReaderTarget | null) {
  const next = new URLSearchParams(params);
  const prefix = side === "right" ? "compare_" : "";
  const put = (key: string, value?: number | string) => {
    if (value == null || value === "") next.delete(key);
    else next.set(key, String(value));
  };
  if (side === "right") put("compare", target?.sourceId);
  put(prefix + "version_id", target?.versionId);
  put(prefix + "chunk", target?.locator?.chunkId);
  put(prefix + "start", target?.locator?.start);
  put(prefix + "end", target?.locator?.end);
  put(prefix + "snippet", target?.locator?.snippet);
  return next;
}

export function readerHref(left: ReaderTarget, right?: ReaderTarget, threadId?: string) {
  let next = withReaderTarget(new URLSearchParams(), "left", left);
  if (right && right.sourceId !== left.sourceId) next = withReaderTarget(next, "right", right);
  if (threadId) next.set("thread", threadId);
  return "/sources/" + encodeURIComponent(left.sourceId) + (next.size ? "?" + next.toString() : "");
}

export function originHref(origin: ReadingOrigin) {
  if (origin.mode === "source" && origin.left) return readerHref(origin.left, origin.right, origin.threadId);
  return origin.threadId ? "/ask?thread=" + encodeURIComponent(origin.threadId) : "/ask";
}

export function isBoardCitation(cite: Pick<V2Citation, "graphId" | "nodeId" | "locatorKind" | "sourceId">) {
  return Boolean(cite.graphId && (cite.nodeId || cite.locatorKind === "graph" ||
    cite.locatorKind === "graph_node" || !cite.sourceId));
}

// Navigation is derived only from structured evidence, never from generated Markdown.
export type ThreadCitationInput = Pick<V2Citation, "title"> & Partial<V2Citation>;

export function citationDocument(cite: ThreadCitationInput): ReaderTarget | null {
  if (cite.external || !cite.sourceId || cite.sourceId === "." || cite.sourceId === "..") return null;
  const { sourceId, versionId, chunkId, start, end, snippet } = cite;
  if (!versionId || cite.locatorKind === "source_annotation" ||
      (cite.locatorStatus && cite.locatorStatus !== "exact") || isBoardCitation(cite)) {
    return { sourceId, versionId };
  }
  const range = start != null && end != null && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start >= 0 && end > start ? { start, end } : null;
  // A snippet can include a personal annotation. Text alone is not an original-document anchor.
  if (!range && !chunkId?.trim()) return { sourceId, versionId };
  const quote = Array.from(snippet || "").slice(0, 280).join("") || undefined;
  return { sourceId, versionId, locator: { ...range, chunkId, snippet: quote } };
}

export function comparisonItems(citations: readonly V2Citation[]) {
  return citations.flatMap((cite, index) => {
    const doc = citationDocument(cite);
    if (!doc?.locator) return [];
    return [{ index, sourceId: doc.sourceId, title: cite.title, versionNumber: cite.versionNumber, snippet: cite.snippet }];
  });
}

export function citationView(cite: ThreadCitationInput) {
  if (cite.external) {
    if (!cite.url || !/^https?:\/\//i.test(cite.url.trim())) return null;
    try {
      return { kind: "web", url: new URL(cite.url.trim()).href } as const;
    } catch {
      return null;
    }
  }
  if (cite.graphId && isBoardCitation(cite)) {
    return { kind: "board", graph: cite.graphId, focus: cite.nodeId } as const;
  }
  const target = citationDocument(cite);
  if (target) return { kind: "reader", target } as const;
  return cite.conceptId ? { kind: "concept", conceptId: cite.conceptId } as const : null;
}

export function buildCitationDeepLink(cite: ThreadCitationInput): string | null {
  const view = citationView(cite);
  if (!view) return null;
  if (view.kind === "web") return view.url;
  if (view.kind === "concept") return "/galaxy?concept=" + encodeURIComponent(view.conceptId);
  if (view.kind === "reader") return readerHref(view.target);
  const params = new URLSearchParams({ graph: view.graph });
  if (view.focus) params.set("focus", view.focus);
  return "/knowledge?" + params.toString();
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

/**
 * Determine whether the reader should lazily materialize a source-scoped AI companion
 * session. Covers docked/floating islands, dock-anchored liquid popovers, and explicit
 * selection-ask triggers while avoiding eager empty draft creation during passive reading.
 */
export function shouldEnsureSourceAskSession(state: {
  askIslandOpen: boolean;
  askDockPopoverOpen: boolean;
  hasSelectionAsk: boolean;
  readerVersionId?: string | null;
}): boolean {
  if (!state.readerVersionId) return false;
  return state.askIslandOpen || state.askDockPopoverOpen || state.hasSelectionAsk;
}

// Browser offsets are UTF-16. The sidecar expects Python Unicode offsets into
// the pinned, unrendered source. Never guess between identical occurrences.
export function selectedQuoteStart(text: string, quote: string, before: string, after: string): number | null {
  if (!quote) return null;
  let at = text.indexOf(quote);
  if (at < 0) return null;
  if (text.indexOf(quote, at + 1) !== -1) {
    if (!before && !after) return null;
    const anchored = before + quote + after;
    const found = text.indexOf(anchored);
    if (found < 0 || text.indexOf(anchored, found + 1) !== -1) return null;
    at = found + before.length;
  }
  return Array.from(text.slice(0, at)).length;
}
