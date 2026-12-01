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

const TOKEN_RE = /\[\[(source|concept|note):([^|\]]+)\|([^\]]+)\]\]|#([^\s#][^#\n]{0,36}?)#/g;

export function formatObjectEmbed(kind: NoteEmbedKind, id: string, label: string): string {
  const safeId = id.replace(/[|\]]/g, "").trim();
  const safeLabel = label.replace(/[\]]/g, "").replace(/\s+/g, " ").trim() || safeId;
  return `[[${kind}:${safeId}|${safeLabel}]]`;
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
