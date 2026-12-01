/**
 * Pure TypeScript desktop knowledge utilities:
 * - Bear-style hierarchical #parent/child# tag tree builder & prefix matcher
 * - Capacities-style [[ live wiki-link trigger detector at caret position
 * - Markdown heading extractor & reading metrics for Bear Info Drawer
 *
 * Zero React/DOM imports so it is directly unit-testable under `node --test`.
 */

export type TagTreeNode = {
  segment: string;
  fullPath: string;
  count: number;
  children: TagTreeNode[];
};

type MutableTagNode = {
  segment: string;
  fullPath: string;
  itemIndices: Set<number>;
  children: Map<string, MutableTagNode>;
};

export function normalizeTagPath(raw: string): string {
  return raw
    .trim()
    .replace(/^#+|#+$/g, "")
    .split("/")
    .map((seg) => seg.trim())
    .filter(Boolean)
    .join("/");
}

export function buildNestedTagTree(tagLists: ReadonlyArray<ReadonlyArray<string>>): TagTreeNode[] {
  const roots = new Map<string, MutableTagNode>();

  tagLists.forEach((tags, itemIndex) => {
    for (const rawTag of tags) {
      const normalized = normalizeTagPath(rawTag);
      if (!normalized) continue;
      const parts = normalized.split("/");
      let level = roots;
      let pathAcc = "";
      for (const segment of parts) {
        pathAcc = pathAcc ? `${pathAcc}/${segment}` : segment;
        let node = level.get(segment);
        if (!node) {
          node = {
            segment,
            fullPath: pathAcc,
            itemIndices: new Set<number>(),
            children: new Map<string, MutableTagNode>(),
          };
          level.set(segment, node);
        }
        node.itemIndices.add(itemIndex);
        level = node.children;
      }
    }
  });

  const finalize = (map: Map<string, MutableTagNode>): TagTreeNode[] =>
    Array.from(map.values())
      .map((node) => ({
        segment: node.segment,
        fullPath: node.fullPath,
        count: node.itemIndices.size,
        children: finalize(node.children),
      }))
      .sort((a, b) => b.count - a.count || a.segment.localeCompare(b.segment, "zh-CN"));

  return finalize(roots);
}

export function matchesTagPrefix(itemTags: ReadonlyArray<string>, selectedTag: string): boolean {
  const target = normalizeTagPath(selectedTag).toLowerCase();
  if (!target) return true;
  return itemTags.some((raw) => {
    const clean = normalizeTagPath(raw).toLowerCase();
    return clean === target || clean.startsWith(`${target}/`);
  });
}

export type WikiLinkTrigger = {
  start: number;
  end: number;
  query: string;
};

/**
 * Detect an open `[[query` token immediately before the caret position in a note editor.
 * Returns null if closed by `]]`, interrupted by newline, or not preceded by `[[`.
 */
export function detectWikiLinkTrigger(text: string, cursorPos: number): WikiLinkTrigger | null {
  if (!text || cursorPos < 2) return null;
  const clamped = Math.min(cursorPos, text.length);
  const before = text.slice(0, clamped);
  const openIdx = before.lastIndexOf("[[");
  if (openIdx < 0) return null;
  const slice = before.slice(openIdx + 2);
  if (slice.includes("]]") || slice.includes("\n") || slice.length > 60) {
    return null;
  }
  return {
    start: openIdx,
    end: clamped,
    query: slice.trim(),
  };
}

export type MarkdownHeading = {
  level: number;
  text: string;
  line: number;
};

export function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
  if (!markdown) return [];
  const lines = markdown.split(/\r?\n/);
  const headings: MarkdownHeading[] = [];
  let inFence = false;

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    const match = trimmed.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
        line: idx + 1,
      });
    }
  });
  return headings;
}

export type NoteMetrics = {
  chars: number;
  words: number;
  paragraphs: number;
  readingMinutes: number;
};

export function computeNoteMetrics(markdown: string): NoteMetrics {
  const clean = (markdown || "").trim();
  if (!clean) {
    return { chars: 0, words: 0, paragraphs: 0, readingMinutes: 0 };
  }
  const cjkCount = (clean.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  const latinWords = clean
    .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w)).length;
  const words = cjkCount + latinWords;
  const paragraphs = clean.split(/\r?\n\s*\r?\n/).filter((p) => p.trim().length > 0).length;
  const readingMinutes = Math.max(1, Math.ceil(words / 280));
  return {
    chars: clean.length,
    words,
    paragraphs,
    readingMinutes,
  };
}

const CJK_CHAR_RE = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/;
const EMBED_SYNTAX_RE = /\[\[(source|concept|note):[^|\]]+\|[^\]]+\]\]/g;
const INLINE_TAG_RE = /#([^\s#][^#\n]{0,36}?)#/g;

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks whether a note body genuinely mentions a target title in prose,
 * ignoring [[embeds]], #tags#, short titles (<3 chars for Latin), and partial Latin word hits.
 */
export function matchesTitleMention(body: string, title: string): boolean {
  const cleanTitle = title.trim();
  if (!body || !cleanTitle) return false;
  const hasCjk = CJK_CHAR_RE.test(cleanTitle);
  if (hasCjk ? cleanTitle.length < 2 : cleanTitle.length < 3) return false;

  const plainBody = body.replace(EMBED_SYNTAX_RE, " ").replace(INLINE_TAG_RE, " ");
  if (hasCjk) {
    return plainBody.toLowerCase().includes(cleanTitle.toLowerCase());
  }
  const re = new RegExp(`(^|[^a-z0-9_])${escapeRegex(cleanTitle)}([^a-z0-9_]|$)`, "i");
  return re.test(plainBody);
}

const INLINE_TAG_STRIP_RE = /([ \t]?)#([^\s#][^#\n]{0,36}?)#([ \t]?)/g;

/**
 * Removes inline Bear `#tag#` syntax matching `normalizedTarget` from a note body
 * without disturbing Markdown indentation elsewhere in the document.
 */
export function stripInlineTag(body: string, normalizedTarget: string): string {
  const target = normalizeTagPath(normalizedTarget).toLowerCase();
  if (!body || !target) return body;
  return body.replace(
    INLINE_TAG_STRIP_RE,
    (full, lead: string, inner: string, trail: string) => {
      if (normalizeTagPath(inner).toLowerCase() !== target) return full;
      return lead && trail ? " " : "";
    },
  );
}

export type LocatedPassage = {
  before: string;
  match: string;
  after: string;
  matchedQuery: string;
};

function splitMarkdownBlocks(markdown: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: string[] = [];
  let buf: string[] = [];
  let fenceChar: string | null = null;
  let fenceLen = 0;

  const flush = () => {
    if (buf.length > 0) {
      blocks.push(buf.join("\n"));
      buf = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trimStart();
    if (!fenceChar) {
      const open = /^(```+|~~~+)/.exec(trimmed);
      if (open) {
        fenceChar = open[1][0];
        fenceLen = open[1].length;
        buf.push(line);
        continue;
      }
      if (trimmed.length === 0) {
        flush();
        continue;
      }
      buf.push(line);
    } else {
      buf.push(line);
      const closeRe = fenceChar === "`" ? /^`{3,}\s*$/ : /^~{3,}\s*$/;
      if (closeRe.test(trimmed) && trimmed.replace(/\s+$/, "").length >= fenceLen) {
        fenceChar = null;
        fenceLen = 0;
      }
    }
  }
  flush();
  return blocks;
}

function normalizeForClueMatch(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    .replace(/^[\t ]{0,3}#{1,6}[\t ]+/gm, "")
    .replace(/^[\t ]{0,3}>[\t ]?/gm, "")
    .replace(/^[\t ]*(?:[-*+]|\d+\.)[\t ]+/gm, "")
    .replace(/```[^\n]*\n?|~~~[^\n]*\n?/g, " ")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|[\s(（【「『“])\*+|\*+($|[\s.,;:!?。，；：！？)）】」』”])/g, "$1$2")
    .replace(/\s+/g, " ")
    .replace(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, "")
    .trim()
    .toLowerCase();
}

const REF_LINK_DEF_RE = /^[ \t]{0,3}\[[^\]]+\]:[ \t]+\S+.*$/gm;

/**
 * Locates the best-matching block in a Markdown source document for a detective clue card
 * (evidence quote -> label -> note snippet), tracking fenced code blocks, stripping Markdown
 * inline syntax during matching, and scoring all candidate blocks to avoid prefix false positives.
 */
export function locateClueParagraph(
  markdown: string,
  queries: ReadonlyArray<string>,
): LocatedPassage | null {
  if (!markdown || queries.length === 0) return null;
  const cleanedQueries = queries
    .map((raw) => ({
      raw: raw.replace(/\s+/g, " ").trim(),
      norm: normalizeForClueMatch(raw),
    }))
    .filter((q) => q.norm.length >= 2);
  if (cleanedQueries.length === 0) return null;

  const blocks = splitMarkdownBlocks(markdown);
  if (blocks.length === 0) return null;
  const normBlocks = blocks.map(normalizeForClueMatch);

  let bestIdx = -1;
  let bestScore = 0;
  let bestQuery = "";

  for (let qi = 0; qi < cleanedQueries.length; qi += 1) {
    const { raw, norm } = cleanedQueries[qi];
    const priorityBoost = Math.max(0, cleanedQueries.length - qi) * 2;
    const len = norm.length;
    const head = len > 28 ? norm.slice(0, 28).trim() : "";
    const mid = len > 56 ? norm.slice(Math.floor(len / 2) - 14, Math.floor(len / 2) + 14).trim() : "";
    const tail = len > 28 ? norm.slice(-24).trim() : "";

    for (let bi = 0; bi < normBlocks.length; bi += 1) {
      const p = normBlocks[bi];
      if (!p) continue;
      let score = 0;
      if (p.includes(norm)) {
        score = 1000 + Math.min(len, 180) + priorityBoost;
      } else if (len > 28) {
        let hits = 0;
        if (head.length >= 4 && p.includes(head)) hits += 1;
        if (mid.length >= 4 && p.includes(mid)) hits += 1;
        if (tail.length >= 4 && p.includes(tail)) hits += 1;
        if (hits > 0) {
          score = hits * 120 + priorityBoost;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = bi;
        bestQuery = raw;
      }
    }
    // Exact full-quote match on a higher-priority query wins immediately.
    if (bestScore >= 1000) break;
  }

  if (bestIdx < 0) return null;

  const refDefs = markdown.match(REF_LINK_DEF_RE);
  const refBlock = refDefs && refDefs.length > 0 ? `\n\n${refDefs.join("\n")}` : "";
  const attachRefs = (slice: string) =>
    slice && refBlock && /\[[^\]]+\]\[[^\]]*\]/.test(slice) ? `${slice}${refBlock}` : slice;

  return {
    before: attachRefs(blocks.slice(0, bestIdx).join("\n\n")),
    match: attachRefs(blocks[bestIdx]),
    after: attachRefs(blocks.slice(bestIdx + 1).join("\n\n")),
    matchedQuery: bestQuery,
  };
}
