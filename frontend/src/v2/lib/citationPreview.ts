/**
 * Strip noisy raw Markdown artifacts (images, truncated CDN URLs, heading anchor links,
 * table separators, heading hashes) from citation snippets so citation cards and tooltips
 * show clean, human-readable prose immediately.
 */
export function cleanCitationPreview(raw: string | undefined | null): string {
  if (!raw) return "";
  let cleaned = raw
    // Complete Markdown images: ![alt](url)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    // Truncated Markdown image tag at snippet boundary: ![alt](https://...
    .replace(/!\[[^\]]*\]\([^)]*$/g, " ")
    // Heading anchor links like [#](https://example.com#section) or truncated [#](https://...
    .replace(/\[\s*#+\s*\]\([^)]*\)?/g, " ")
    // Standard Markdown links: [text](url) -> text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    // Truncated Markdown link at snippet end: [text](https://...
    .replace(/\[([^\]]+)\]\([^)]*$/g, "$1")
    // Bare image/CDN URLs left behind by sliced chunks
    .replace(/https?:\/\/\S+\.(?:png|jpe?g|gif|webp|svg)(?:\?\S*)?/gi, " ")
    // Markdown table divider rows or inline divider segments like | --- | :---: |
    .replace(/^\|?[\t :|-]+\|?$/gm, " ")
    .replace(/\|\s*:?-{2,}:?\s*(?=\|)/g, " ")
    // Heading markers, blockquote prefixes, list bullets
    .replace(/^[\t ]{0,3}#{1,6}[\t ]+/gm, "")
    .replace(/^[\t ]{0,3}>[\t ]?/gm, "")
    // Inline code backticks, bold/italic markers, table pipes
    .replace(/```[^\n]*\n?/g, " ")
    .replace(/`|\*\*|__|~~/g, "")
    .replace(/\|/g, " ")
    .replace(/(?:^|\s):?-{3,}:?(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip stray leading punctuation left by mid-chunk slicing (e.g. `)` or `]`)
  cleaned = cleaned.replace(/^[\s)\]}|—–-]+/, "").trim();
  return cleaned;
}

export interface SessionPickCandidate {
  threadId: string;
  updatedAt: string;
  turns: ReadonlyArray<unknown>;
}

/**
 * Choose which AI companion session to open by default on /ask:
 * 1. Remember the user's last active session if it still exists.
 * 2. Otherwise prefer the most recently updated session with real conversation turns
 *    over empty auto-created drafts.
 * 3. Fallback to the most recently updated session overall.
 */
export function selectDefaultAskSession<T extends SessionPickCandidate>(
  sessions: Record<string, T>,
  lastActiveThreadId?: string | null,
): T | null {
  if (lastActiveThreadId && sessions[lastActiveThreadId]) {
    return sessions[lastActiveThreadId];
  }
  const ordered = Object.values(sessions).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  if (ordered.length === 0) return null;
  const nonEmpty = ordered.find((s) => s.turns.length > 0);
  return nonEmpty ?? ordered[0];
}

