import { memo, useMemo, type CSSProperties, type RefObject } from "react";
import {
  MarkdownView,
  type MarkdownImageSourceContext,
} from "../../components/markdown/MarkdownView";
import { cn } from "../../lib/cn";
import type { NoteObjectEmbed } from "../../lib/noteSyntax";
import { readerFontClass } from "../../lib/typography";
import type { ReaderFont, ReaderHeadingStyle } from "../../stores/uiStore";

export type RawDocumentRange = { start: number; end: number };

export type MemoizedDocumentBodyProps = {
  bodyRef: RefObject<HTMLElement | null>;
  docContentKey: string;
  sourceId: string;
  versionId: string;
  content: string;
  viewMode: "markdown" | "raw";
  headingStyle: ReaderHeadingStyle;
  readerFont: ReaderFont;
  readerFontSize: number;
  readerLineHeight: number;
  sourceUrl: string | null;
  imageSourceContext: MarkdownImageSourceContext;
  offsets: number[];
  rawActiveRange: RawDocumentRange | null;
  rawLocatorKey: string;
  rawLocatorNonce: number;
  onPinImageToBoard?: (payload: { imageUrl: string; alt: string }) => void;
  onObjectClick?: (embed: NoteObjectEmbed) => void;
  onRendered?: (info: { phase: "plain" | "math" }) => void;
};

/**
 * Isolated React.memo document body so transient reader UI states
 * (floating selection toolbar coordinates, highlight popover, find bar input,
 * active TOC heading highlight, scroll progress, or Ex-Libris stamp overlays)
 * NEVER trigger a full <MarkdownView> or raw-offset re-render on long documents.
 */
export const MemoizedDocumentBody = memo(function MemoizedDocumentBody({
  bodyRef,
  docContentKey,
  sourceId,
  versionId,
  content,
  viewMode,
  headingStyle,
  readerFont,
  readerFontSize,
  readerLineHeight,
  sourceUrl,
  imageSourceContext,
  offsets,
  rawActiveRange,
  rawLocatorKey,
  rawLocatorNonce,
  onPinImageToBoard,
  onObjectClick,
  onRendered,
}: MemoizedDocumentBodyProps) {
  const articleStyle = useMemo<CSSProperties>(
    () =>
      ({
        maxWidth: "var(--kn-content-width, 740px)",
        "--doc-font-size": `${readerFontSize}px`,
        "--doc-line-height": String(readerLineHeight),
      }) as CSSProperties,
    [readerFontSize, readerLineHeight],
  );

  const rawContainerStyle = useMemo<CSSProperties>(
    () => ({
      fontSize: `${readerFontSize}px`,
      lineHeight: readerLineHeight,
    }),
    [readerFontSize, readerLineHeight],
  );

  return (
    <article
      ref={bodyRef}
      style={articleStyle}
      className={cn(
        "mx-auto w-full pb-20",
        readerFontClass(readerFont),
      )}
    >
      {viewMode === "markdown" ? (
        <MarkdownView
          key={docContentKey}
          content={content}
          sourceUrl={sourceUrl}
          headingStyle={headingStyle}
          imageSourceContext={imageSourceContext}
          onPinImageToBoard={onPinImageToBoard}
          onObjectClick={onObjectClick}
          onRendered={onRendered}
          className="selection:bg-[var(--mark-bg)]"
        />
      ) : (
        <div
          key={`${sourceId}:${versionId}:${rawActiveRange?.start ?? ""}:${rawActiveRange?.end ?? ""}:${rawLocatorNonce}`}
          style={rawContainerStyle}
          className="whitespace-pre-wrap break-words text-[var(--ink-primary)] selection:bg-[var(--mark-bg)]"
        >
          {offsets.map((offset, idx) => {
            const limit = offsets[idx + 1] ?? content.length;
            const renderSlice = (a: number, b: number) => {
              if (!rawActiveRange) return content.slice(a, b);
              const from = Math.max(a, rawActiveRange.start);
              const to = Math.min(b, rawActiveRange.end);
              if (from >= to) return content.slice(a, b);
              return (
                <>
                  {content.slice(a, from)}
                  <mark
                    key={rawLocatorKey || `${from}-${to}`}
                    className="doc-cite-mark v2-cite-pulse"
                  >
                    {content.slice(from, to)}
                  </mark>
                  {content.slice(to, b)}
                </>
              );
            };
            const headingMatch = /^#{1,6}[ \t]+/.exec(content.slice(offset, offset + 9));
            const newline = headingMatch ? content.indexOf("\n", offset) : -1;
            const lineEnd = newline < 0 ? limit : newline;
            return (
              <span key={offset} data-text-offset={offset}>
                {headingMatch ? (
                  <>
                    <strong className="block text-base font-semibold text-[var(--ink-primary)] mt-5 mb-1.5 leading-snug">
                      {renderSlice(offset + headingMatch[0].length, lineEnd)}
                    </strong>
                    {renderSlice(lineEnd, limit)}
                  </>
                ) : (
                  renderSlice(offset, limit)
                )}
              </span>
            );
          })}
        </div>
      )}
    </article>
  );
});
