/**
 * Pure parser and helper utilities for:
 * - Capacities-style inline knowledge object embeds: [[source:id|title]], [[concept:id|label]], [[note:id|excerpt]]
 * - Bear-style inline tags: #tag# or #topic/subtopic#
 * - Fast math-syntax detection for on-demand lazy KaTeX loading
 * - Optimistic tempId -> serverId reconciliation for annotation extensions and relation links
 *
 * Pure TypeScript (zero DOM/React/Zustand imports) so it can be unit tested directly with `node --test`.
 */

export type NoteEmbedKind = "source" | "concept" | "note";

export type NoteObjectEmbed = {
  kind: NoteEmbedKind;
  id: string;
  label: string;
  raw: string;
};

export type NoteSyntaxToken =
  | { type: "text"; value: string }
  | { type: "embed"; embed: NoteObjectEmbed }
  | { type: "tag"; tag: string; raw: string };

const TOKEN_RE = /\[\[(source|concept|note):([^|\\\]\n]+?)\\?\|([^\]]+)\]\]|#([^\s#][^#\n]{0,36}?)#/g;

export function formatObjectEmbed(kind: NoteEmbedKind, id: string, label: string): string {
  const safeId = id.replace(/[|\\\]\r\n]/g, "").trim();
  const safeLabel = label.replace(/[\]\r\n]/g, "").replace(/\s+/g, " ").trim() || safeId;
  return `[[${kind}:${safeId}|${safeLabel}]]`;
}

/**
 * Format an object embed safely for use inside a GFM Markdown table cell by
 * escaping the inner pipe (`\|`) so remark-gfm never splits the embed across columns.
 */
export function formatTableObjectEmbed(kind: NoteEmbedKind, id: string, label: string): string {
  const safeId = id.replace(/[|\\\]\r\n]/g, "").trim();
  const safeLabel =
    label
      .replace(/[\]\r\n]/g, "")
      .replace(/\|/g, "／")
      .replace(/\s+/g, " ")
      .trim() || safeId;
  return `[[${kind}:${safeId}\\|${safeLabel}]]`;
}

const COMPARE_IMG_RE = /!\[[^\]]*\]\((?:[^()\s]+|\([^)]*\))*\)/g;
const COMPARE_ANCHOR_LINK_RE = /\[(?:[#¶§🔗\s]*)\]\((?:[^()\s]+|\([^)]*\))*\)/g;
const COMPARE_TRUNCATED_ANCHOR_RE = /\[(?:[#¶§🔗\s]*)\]\([^\s)]*$/g;
const COMPARE_MD_LINK_RE = /\[([^\]]+)\]\((?:[^()\s]+|\([^)]*\))*\)/g;
const COMPARE_HTML_TAG_RE = /<[^>]+>/g;

/**
 * Clean raw document/web Markdown prose into readable plain excerpt text for
 * dual-document comparison cards and comparison notes (stripping scraped anchor
 * links like `[#](https://...)` / `[](https://...)`, images, and duplicate headings).
 */
export function cleanCompareExcerpt(
  raw: string,
  sectionTitle?: string,
  maxLen = 360,
): string {
  if (!raw) return "";
  let text = raw
    .replace(/\r\n/g, "\n")
    .replace(COMPARE_IMG_RE, " ")
    .replace(COMPARE_ANCHOR_LINK_RE, " ")
    .replace(COMPARE_TRUNCATED_ANCHOR_RE, " ")
    .replace(COMPARE_MD_LINK_RE, "$1")
    .replace(COMPARE_HTML_TAG_RE, " ")
    .replace(/(^|\n)\s{0,3}#{1,6}\s+/g, "$1")
    .replace(/[*_~`>]+/g, "")
    .replace(/\s*\|+\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const cleanTitle = (sectionTitle ?? "")
    .replace(COMPARE_ANCHOR_LINK_RE, " ")
    .replace(COMPARE_MD_LINK_RE, "$1")
    .replace(/[#*_~`>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleanTitle) {
    const normTitle = cleanTitle.replace(/[？?：:\s]+$/u, "").toLowerCase();
    if (normTitle && text.toLowerCase().startsWith(normTitle)) {
      text = text
        .slice(normTitle.length)
        .replace(/^[？?：:\s·\-—]+/u, "")
        .trim();
    }
    text = text ? `【${cleanTitle}】${text}` : `【${cleanTitle}】`;
  }

  if (maxLen > 0 && text.length > maxLen) {
    return `${text.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
  }
  return text;
}

/**
 * Format cleaned excerpt text safely for a GFM Markdown table cell so pipes,
 * newlines, or stray link brackets can never corrupt table columns or links.
 */
export function formatCompareTableCell(raw: string, maxLen = 140): string {
  const cleaned = cleanCompareExcerpt(raw, undefined, 0)
    .replace(/\|/g, "\\|")
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "（未采集）";
  if (maxLen > 0 && cleaned.length > maxLen) {
    return `${cleaned.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
  }
  return cleaned;
}

export function parseNoteTokens(text: string): NoteSyntaxToken[] {
  if (!text || (!text.includes("[[") && !text.includes("#"))) {
    return [{ type: "text", value: text }];
  }

  const out: NoteSyntaxToken[] = [];
  let lastIndex = 0;
  let matched = false;
  TOKEN_RE.lastIndex = 0;

  let match = TOKEN_RE.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      out.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    matched = true;
    if (match[1] && match[2] && match[3]) {
      out.push({
        type: "embed",
        embed: {
          kind: match[1] as NoteEmbedKind,
          id: match[2].trim(),
          label: match[3].trim(),
          raw: match[0],
        },
      });
    } else if (match[4]) {
      const cleanedTag = match[4].trim();
      if (cleanedTag) {
        out.push({ type: "tag", tag: cleanedTag, raw: match[0] });
      } else {
        out.push({ type: "text", value: match[0] });
      }
    }
    lastIndex = match.index + match[0].length;
    match = TOKEN_RE.exec(text);
  }

  if (!matched) return [{ type: "text", value: text }];
  if (lastIndex < text.length) {
    out.push({ type: "text", value: text.slice(lastIndex) });
  }
  return out;
}

export function extractNoteTags(text: string): string[] {
  const seen = new Set<string>();
  for (const token of parseNoteTokens(text)) {
    if (token.type === "tag") seen.add(token.tag);
  }
  return Array.from(seen);
}

export function extractObjectEmbeds(text: string): NoteObjectEmbed[] {
  const embeds: NoteObjectEmbed[] = [];
  for (const token of parseNoteTokens(text)) {
    if (token.type === "embed") embeds.push(token.embed);
  }
  return embeds;
}

const FENCED_CODE_RE = /```[\s\S]*?```|~~~[\s\S]*?~~~/g;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const BLOCK_MATH_RE = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]/;
const INLINE_MATH_RE = /(^|[^\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\$)|\\\([^)\n]+\\\)/;

/**
 * Detects whether Markdown content contains genuine LaTeX math expressions,
 * ignoring fenced and inline code spans so KaTeX is never loaded unnecessarily.
 */
export function hasMathSyntax(markdown: string): boolean {
  if (!markdown) return false;
  if (!markdown.includes("$") && !markdown.includes("\\(") && !markdown.includes("\\[")) {
    return false;
  }
  const stripped = markdown.replace(FENCED_CODE_RE, " ").replace(INLINE_CODE_RE, " ");
  return BLOCK_MATH_RE.test(stripped) || INLINE_MATH_RE.test(stripped);
}

export interface ReconcilableLink {
  id: string;
  fromId: string;
  toId: string;
}

/**
 * Pure helper to remap optimistic temporary annotation IDs to reconciled server IDs
 * across extension metadata maps and LiquidText cross-note relation links.
 */
export function remapAnnotationReferences<TMeta, TLink extends ReconcilableLink>(
  metaById: Record<string, TMeta>,
  links: TLink[],
  tempId: string,
  serverId: string,
): { metaById: Record<string, TMeta>; links: TLink[]; changed: boolean } {
  if (!tempId || !serverId || tempId === serverId) {
    return { metaById, links, changed: false };
  }
  let changed = false;
  let nextMeta = metaById;
  if (Object.prototype.hasOwnProperty.call(metaById, tempId)) {
    const copy = { ...metaById };
    if (!Object.prototype.hasOwnProperty.call(copy, serverId)) {
      copy[serverId] = copy[tempId];
    }
    delete copy[tempId];
    nextMeta = copy;
    changed = true;
  }

  let linksChanged = false;
  const nextLinks = links.map((link) => {
    const nextFrom = link.fromId === tempId ? serverId : link.fromId;
    const nextTo = link.toId === tempId ? serverId : link.toId;
    if (nextFrom !== link.fromId || nextTo !== link.toId) {
      linksChanged = true;
      return { ...link, fromId: nextFrom, toId: nextTo };
    }
    return link;
  });

  if (linksChanged) changed = true;
  return { metaById: nextMeta, links: linksChanged ? nextLinks : links, changed };
}
