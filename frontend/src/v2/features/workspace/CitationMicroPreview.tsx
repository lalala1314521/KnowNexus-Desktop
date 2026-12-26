import { useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import type { QueryClient } from "@tanstack/react-query";
import { BookOpenText, ExternalLink } from "lucide-react";
import { api } from "../../../api";
import type { SourceDetail, SourceSummary } from "../../../types";
import { citationDocument, citationView, type ThreadCitationInput } from "../../lib/readerViews";
import { queryKeys } from "../../api/queries";
import type {
  CitationContextPreview,
  MarkdownCitation,
} from "../../components/markdown/MarkdownView";
import { cleanCitationPreview } from "../../lib/citationPreview";
import { cleanHeadingText } from "../../lib/documentToc";
import { cleanDisplayTitle, cleanPlainSummary } from "../../lib/format";
import { resolvePaperFormatColor } from "../../components/tactile";
import type { V2Citation } from "../../stores/askSessionStore";

function resolveCitationSpineColor(citation: V2Citation): string {
  if (citation.external) return resolvePaperFormatColor("WEB");
  const title = (citation.title || "").trim().toLowerCase();
  const extMatch = /\.([a-z0-9]{2,8})$/.exec(title);
  if (extMatch?.[1]) {
    return resolvePaperFormatColor(extMatch[1]);
  }
  return "var(--accent)";
}

function formatCitationCoord(citation: V2Citation): string | null {
  if (!citationDocument(citation)?.locator) return null;
  if (
    typeof citation.start === "number" &&
    typeof citation.end === "number" &&
    citation.end > citation.start
  ) {
    return `@${citation.start}–${citation.end}`;
  }
  if (citation.chunkId) {
    return `#${citation.chunkId.slice(0, 8)}`;
  }
  return null;
}

const MAX_CONTEXT_CACHE = 80;
const resolvedContextCache = new Map<string, CitationContextPreview>();

function cacheContextPreview(key: string, preview: CitationContextPreview): void {
  if (resolvedContextCache.has(key)) {
    resolvedContextCache.delete(key);
  } else if (resolvedContextCache.size >= MAX_CONTEXT_CACHE) {
    const oldestKey = resolvedContextCache.keys().next().value;
    if (oldestKey !== undefined) resolvedContextCache.delete(oldestKey);
  }
  resolvedContextCache.set(key, preview);
}

function codePointOffsetToUtf16(text: string, targetCp: number): number {
  if (targetCp <= 0) return 0;
  let cp = 0;
  let units = 0;
  for (const ch of text) {
    if (cp >= targetCp) return units;
    units += ch.length;
    cp += 1;
  }
  return text.length;
}

function findNearestSectionHeading(fullText: string, charIndex: number): string | undefined {
  if (charIndex <= 0) return undefined;
  const prefix = fullText.slice(0, charIndex);
  const lines = prefix.split(/\r?\n/);
  let inFence = false;
  let lastHeading = "";
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^#{1,6}\s+(.+)$/.exec(trimmed);
    if (m?.[1]) {
      const clean = cleanHeadingText(m[1]);
      if (clean) lastHeading = clean;
    }
  }
  return lastHeading || undefined;
}

function splitParagraphBlocks(fullText: string): Array<{ start: number; end: number; raw: string }> {
  const blocks: Array<{ start: number; end: number; raw: string }> = [];
  const sepRe = /\r?\n[ \t]*\r?\n+/g;
  let cursor = 0;
  let match: RegExpExecArray | null = sepRe.exec(fullText);
  while (match) {
    if (match.index > cursor) {
      blocks.push({ start: cursor, end: match.index, raw: fullText.slice(cursor, match.index) });
    }
    cursor = match.index + match[0].length;
    match = sepRe.exec(fullText);
  }
  if (cursor < fullText.length) {
    blocks.push({ start: cursor, end: fullText.length, raw: fullText.slice(cursor) });
  }
  return blocks;
}

function locateMatchSpan(
  fullText: string,
  citation: { snippet?: string; start?: number; end?: number },
): { start: number; end: number } | null {
  if (
    typeof citation.start === "number" &&
    typeof citation.end === "number" &&
    Number.isInteger(citation.start) &&
    Number.isInteger(citation.end) &&
    citation.start >= 0 &&
    citation.end > citation.start
  ) {
    const utfStart = codePointOffsetToUtf16(fullText, citation.start);
    const utfEnd = codePointOffsetToUtf16(fullText, citation.end);
    if (utfEnd > utfStart && utfStart < fullText.length) {
      return { start: utfStart, end: Math.min(fullText.length, utfEnd) };
    }
  }

  const rawSnippet = (citation.snippet ?? "").replace(/^[.…\s]+|[.…\s]+$/g, "").trim();
  if (!rawSnippet) return null;

  const candidates = [
    rawSnippet,
    rawSnippet.slice(0, 80),
    cleanCitationPreview(rawSnippet).slice(0, 64),
    cleanPlainSummary(rawSnippet).slice(0, 48),
  ].filter((c) => c.length >= 6);

  for (const needle of candidates) {
    const idx = fullText.indexOf(needle);
    if (idx >= 0) {
      return { start: idx, end: Math.min(fullText.length, idx + needle.length) };
    }
  }

  // Try matching the longest clean sentence fragment if raw markdown differs slightly.
  const sentences = rawSnippet
    .split(/[\r\n。！？!?；;]+/)
    .map((s) => cleanPlainSummary(s))
    .filter((s) => s.length >= 10)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
  for (const seg of sentences) {
    const idx = fullText.indexOf(seg.slice(0, 32));
    if (idx >= 0) {
      return { start: idx, end: Math.min(fullText.length, idx + Math.min(seg.length, 160)) };
    }
  }

  return null;
}

/**
 * Extract 2-3 clean surrounding paragraphs (~480 chars) around a citation span
 * so the user can verify facts right in place without jumping away.
 */
export function extractSurroundingContext(
  fullText: string,
  citation: { snippet?: string; start?: number; end?: number },
  maxTotalChars = 480,
): CitationContextPreview | null {
  if (!fullText.trim()) return null;
  const span = locateMatchSpan(fullText, citation);
  if (!span) return null;

  const sectionTitle = findNearestSectionHeading(fullText, span.start);
  const blocks = splitParagraphBlocks(fullText);
  if (blocks.length === 0) return null;

  let hitIdx = blocks.findIndex((b) => span.start < b.end && span.end > b.start);
  if (hitIdx < 0) {
    hitIdx = blocks.findIndex((b) => b.end >= span.start);
    if (hitIdx < 0) hitIdx = blocks.length - 1;
  }

  // Pick up to 1 non-empty paragraph before and 1 after (skipping pure heading-only blocks if possible).
  const pickNeighbor = (dir: -1 | 1): string => {
    for (let step = 1; step <= 2; step += 1) {
      const idx = hitIdx + dir * step;
      if (idx < 0 || idx >= blocks.length) break;
      const cleaned = cleanPlainSummary(blocks[idx].raw);
      if (cleaned.length >= 8) return cleaned;
    }
    return "";
  };

  let core = cleanPlainSummary(blocks[hitIdx].raw);
  if (!core) {
    core = cleanPlainSummary(fullText.slice(span.start, span.end));
  }
  if (!core) return null;

  const rawBefore = pickNeighbor(-1);
  const rawAfter = pickNeighbor(1);

  const hasBefore = rawBefore.length > 0;
  const hasAfter = rawAfter.length > 0;

  // Allocate clean character budgets across 2-3 paragraphs within ~480 chars.
  const neighborBudget = hasBefore && hasAfter ? 115 : hasBefore || hasAfter ? 145 : 0;
  const before = hasBefore
    ? rawBefore.length > neighborBudget
      ? `…${rawBefore.slice(rawBefore.length - neighborBudget + 1).trimStart()}`
      : rawBefore
    : undefined;
  const after = hasAfter
    ? rawAfter.length > neighborBudget
      ? `${rawAfter.slice(0, neighborBudget - 1).trimEnd()}…`
      : rawAfter
    : undefined;

  const usedByNeighbors = (before?.length ?? 0) + (after?.length ?? 0);
  const coreBudget = Math.max(180, maxTotalChars - usedByNeighbors);
  const highlight =
    core.length > coreBudget ? `${core.slice(0, coreBudget - 1).trimEnd()}…` : core;

  return {
    ...(before ? { before } : {}),
    highlight,
    ...(after ? { after } : {}),
    ...(sectionTitle ? { sectionTitle } : {}),
  };
}

function buildFallbackPreview(snippet?: string): CitationContextPreview | null {
  const cleaned = cleanCitationPreview(snippet) || cleanPlainSummary(snippet, 480);
  if (!cleaned) return null;
  return {
    highlight: cleaned.length > 480 ? `${cleaned.slice(0, 479).trimEnd()}…` : cleaned,
  };
}

function citationCacheKey(citation: ThreadCitationInput, versionId: string): string {
  return `${citation.sourceId ?? ""}:${versionId}:${citation.chunkId ?? ""}:${citation.start ?? ""}:${citation.end ?? ""}:${(citation.snippet ?? "").slice(0, 40)}`;
}

type SourceContentCacheEntry = {
  source: SourceSummary;
  version: SourceDetail["versions"][number];
};

/**
 * Resolve rich surrounding citation context using React Query cache first (sync 0ms hit),
 * falling back to fetching sourceContent / sourceChunk on hover/focus.
 */
export function resolveWorkspaceCitationContext(
  citation: ThreadCitationInput,
  queryClient: QueryClient,
): Promise<CitationContextPreview | null> | CitationContextPreview | null {
  if (!citationDocument(citation)?.locator || !citation.sourceId) {
    return buildFallbackPreview(citation.snippet);
  }
  const sourceId = citation.sourceId;
  const versionId = citation.versionId;
  if (!versionId) {
    return buildFallbackPreview(citation.snippet);
  }

  const key = citationCacheKey(citation, versionId);
  const cachedPreview = resolvedContextCache.get(key);
  if (cachedPreview) {
    return cachedPreview;
  }

  const cachedDoc = queryClient.getQueryData<SourceContentCacheEntry>(
    queryKeys.sourceContent(sourceId, versionId),
  );
  const cachedText = cachedDoc?.version?.id === versionId ? cachedDoc.version.parsed_content : undefined;
  if (typeof cachedText === "string" && cachedText.length > 0) {
    const extracted =
      extractSurroundingContext(cachedText, citation) ?? buildFallbackPreview(citation.snippet);
    if (extracted) cacheContextPreview(key, extracted);
    return extracted;
  }

  return (async () => {
    try {
      const contentData = await queryClient.fetchQuery({
        queryKey: queryKeys.sourceContent(sourceId, versionId),
        queryFn: ({ signal }) => api.sourceContent(sourceId, versionId, signal),
        staleTime: 60_000,
      });
      if (contentData?.version?.id !== versionId) return buildFallbackPreview(citation.snippet);
      const fullText = contentData.version.parsed_content ?? "";
      let start = citation.start;
      let end = citation.end;
      let snippet = citation.snippet;

      if (start == null && end == null && citation.chunkId && fullText) {
        try {
          const chunk = await api.sourceChunk(sourceId, versionId, citation.chunkId);
          if (typeof chunk.char_start === "number") start = chunk.char_start;
          if (typeof chunk.char_end === "number") end = chunk.char_end;
          if (!snippet && chunk.text) snippet = chunk.text;
        } catch {
          // Non-fatal: fall back to snippet search inside fullText.
        }
      }

      const extracted =
        (fullText ? extractSurroundingContext(fullText, { snippet, start, end }) : null) ??
        buildFallbackPreview(snippet);
      if (extracted) cacheContextPreview(key, extracted);
      return extracted;
    } catch {
      return buildFallbackPreview(citation.snippet);
    }
  })();
}

/**
 * Citation card with restrained hover/focus in-place context micro-preview popover.
 * Clicking the card still jumps directly to the source; hovering shows 2-3 surrounding paragraphs.
 */
export function CitationChipWithPreview({
  citation,
  index,
  onOpenCitation,
  resolveCitationContext,
}: {
  citation: V2Citation;
  index: number;
  onOpenCitation: (citation: V2Citation) => void;
  resolveCitationContext: (
    citation: MarkdownCitation,
    index: number,
  ) => Promise<CitationContextPreview | null> | CitationContextPreview | null;
}) {
  const [open, setOpen] = useState(false);
  const [contextPreview, setContextPreview] = useState<CitationContextPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const resolvedKeyRef = useRef("");
  const closeTimerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openNow = () => {
    clearTimer();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, 150);
  };

  useEffect(() => clearTimer, []);

  const citeKey = `${citation.id}:${citation.sourceId ?? ""}:${citation.versionId ?? ""}:${citation.chunkId ?? ""}:${citation.start ?? ""}:${citation.end ?? ""}`;

  useEffect(() => {
    if (!open || citation.external) return;
    if (resolvedKeyRef.current === citeKey) return;

    let alive = true;
    const maybe = resolveCitationContext(citation, index);
    if (maybe && typeof (maybe as Promise<CitationContextPreview | null>).then === "function") {
      setLoading(true);
      void (maybe as Promise<CitationContextPreview | null>)
        .then((res) => {
          if (!alive) return;
          resolvedKeyRef.current = citeKey;
          setContextPreview(res);
        })
        .catch(() => {
          if (!alive) return;
          resolvedKeyRef.current = citeKey;
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    } else {
      resolvedKeyRef.current = citeKey;
      setContextPreview(maybe as CitationContextPreview | null);
      setLoading(false);
    }

    return () => {
      alive = false;
    };
  }, [open, citation, index, citeKey, resolveCitationContext]);

  const displayTitle = cleanDisplayTitle(citation.title, citation.title);
  const shortPreview = useMemo(() => cleanCitationPreview(citation.snippet), [citation.snippet]);
  const spineColor = useMemo(() => resolveCitationSpineColor(citation), [citation]);
  const coordLabel = useMemo(() => formatCitationCoord(citation), [citation]);
  const view = citationView(citation);

  const handleJump = () => {
    clearTimer();
    setOpen(false);
    onOpenCitation(citation);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          onMouseMove={() => {
            // Scrolling a citation underneath a stationary pointer must not cover the compare action.
            if (!open || closeTimerRef.current !== null) openNow();
          }}
          onMouseLeave={scheduleClose}
          onFocus={openNow}
          onBlur={scheduleClose}
          onClick={handleJump}
          className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-subtle)]/75 hover:bg-[var(--bg-hover)] border border-[var(--border-default)]/70 transition-colors group"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold tabular-nums shrink-0">
              {index + 1}
            </span>
            <span className="text-xs font-medium text-[var(--ink-primary)] truncate flex-1 group-hover:text-[var(--accent)] transition-colors">
              {displayTitle}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[11px] text-[var(--ink-muted)] shrink-0">
              {citation.locator}
            </span>
            {citation.external ? (
              <ExternalLink className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
            ) : null}
          </div>
          {shortPreview ? (
            <p className="mt-1.5 pl-2.5 border-l-2 border-[var(--border-strong)] text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
              {shortPreview}
            </p>
          ) : null}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onMouseEnter={openNow}
          onMouseLeave={scheduleClose}
          style={{ width: "min(25rem, calc(100vw - 24px))" }}
          className="z-50 kn-citation-lens p-0 v2-spotlight-enter"
        >
          {/* Optical Source-Spine Color Bar (2px) */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full"
            style={{
              background: `linear-gradient(90deg, ${spineColor} 0%, color-mix(in srgb, ${spineColor} 32%, transparent) 100%)`,
            }}
          />

          <div className="p-3.5 space-y-2.5">
            <div className="flex items-start gap-2">
              <span className="inline-flex h-5 min-w-5 px-1 mt-0.5 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold tabular-nums shrink-0">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2">
                  {displayTitle}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)]/90 text-[10.5px] text-[var(--ink-muted)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: spineColor }}
                    />
                    {citation.locator}
                    {citation.external ? <ExternalLink className="h-2.5 w-2.5 shrink-0" /> : null}
                  </span>
                  {coordLabel ? (
                    <span
                      className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)]/80 font-mono text-[10px] text-[var(--ink-muted)] tabular-nums"
                      title="原文片段偏移坐标"
                    >
                      {coordLabel}
                    </span>
                  ) : null}
                  {contextPreview?.sectionTitle ? (
                    <span
                      className="inline-flex items-center max-w-44 truncate px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)]/80 text-[10.5px] text-[var(--ink-secondary)]"
                      title={contextPreview.sectionTitle}
                    >
                      § {contextPreview.sectionTitle}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {contextPreview ? (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 text-[12px] leading-relaxed">
                {contextPreview.before ? (
                  <p className="text-[11.5px] text-[var(--ink-muted)] leading-relaxed px-0.5">
                    {contextPreview.before}
                  </p>
                ) : null}
                <p className="v2-citation-lens-focus text-[var(--ink-primary)] leading-relaxed">
                  {contextPreview.highlight}
                </p>
                {contextPreview.after ? (
                  <p className="text-[11.5px] text-[var(--ink-muted)] leading-relaxed px-0.5">
                    {contextPreview.after}
                  </p>
                ) : null}
              </div>
            ) : shortPreview ? (
              <div className="max-h-48 overflow-y-auto pr-1 space-y-1">
                <p className="v2-citation-lens-focus text-[12px] text-[var(--ink-primary)] leading-relaxed">
                  {shortPreview}
                </p>
                {loading ? (
                  <p className="text-[10.5px] text-[var(--ink-muted)] pl-2.5">正在展开原文上下文…</p>
                ) : null}
              </div>
            ) : loading ? (
              <p className="text-[11px] text-[var(--ink-muted)]">正在载入原文上下文…</p>
            ) : null}

            {view ? <button
              type="button"
              onClick={handleJump}
              className="w-full h-7 px-2.5 rounded-xl bg-[var(--accent-soft)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] text-[var(--accent)] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {view.kind === "web" ? (
                <>
                  <ExternalLink className="h-3 w-3" />
                  打开外部来源
                </>
              ) : (
                <>
                  <BookOpenText className="h-3 w-3" />
                  {view.kind === "concept" ? "星图聚焦" : view.kind === "board" ? "打开引用白板"
                    : view.target.locator ? "跳至原文位置" : "打开关联资料"}
                </>
              )}
            </button> : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
