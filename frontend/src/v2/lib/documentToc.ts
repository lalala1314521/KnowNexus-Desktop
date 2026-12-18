export type DocumentSection = {
  offset: number;
  endOffset?: number;
  charStart?: number;
  chapterIndex?: number;
  label: string;
  level?: number;
  headingIndex?: number;
};

/**
 * Clean web-scraped and Markdown-formatted heading lines for display in TOC and DOM matching.
 * Handles VuePress/VitePress/Docusaurus/Sphinx anchor links such as:
 *   `[#](https://xiaolincoding.com#spring) Spring` -> `Spring`
 *   `[Spring IoC](https://...)` -> `Spring IoC`
 *   `**Bean 生命周期**` -> `Bean 生命周期`
 */
export function cleanHeadingText(raw: string | undefined | null): string {
  if (!raw) return "";
  let text = raw.trim();
  if (!text) return "";

  // Strip trailing ATX closing hashes (e.g. `## Title ##`).
  text = text.replace(/[ \t]+#+[ \t]*$/, "");

  // Remove HTML anchor / inline tags (e.g. `<a class="header-anchor" href="#x">#</a>`).
  text = text.replace(/<a\b[^>]*>\s*(?:#|¶|§|🔗|&para;|&#x?[0-9a-f]+;)?\s*<\/a>/giu, " ");
  text = text.replace(/<\/?[a-z][^>]*>/gi, " ");

  // Remove Markdown anchor-only links like `[#](https://...)`, `[#](#slug)`, `[¶](...)`, `[](...)` (including 1-level balanced parens in URLs).
  text = text.replace(/\[(?:#|¶|§|🔗|\s)*\]\((?:[^()\r\n]*|\([^()\r\n]*\))*\)/gu, " ");

  // Unwrap Markdown images `![alt](url)` -> `alt` and standard links `[label](url)` -> `label`.
  text = text.replace(/!\[([^\]]*)\]\((?:[^()\r\n]*|\([^()\r\n]*\))*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\((?:[^()\r\n]*|\([^()\r\n]*\))*\)/g, "$1");

  // Strip inline Markdown emphasis/code/strike wrappers.
  text = text
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|~~)/g, "")
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|$)/g, "$1$2");

  // Remove leftover standalone anchor symbols at the start or end (e.g. `# Spring` or `Spring ¶`).
  text = text
    .replace(/^(?:[#¶§🔗]+\s+)+/u, "")
    .replace(/(?:\s+[#¶§🔗]+)+$/u, "")
    .replace(/\s+/g, " ")
    .trim();

  return text;
}

/** Aggressive punctuation-insensitive key for resilient heading matching across Markdown transforms. */
export function normalizeHeadingLookupKey(raw: string | undefined | null): string {
  return cleanHeadingText(raw)
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

/**
 * Extract document TOC sections from Markdown / plain text while skipping fenced code blocks
 * so `# comments` inside code blocks are never misidentified as headings.
 */
export function extractDocumentSections(
  text: string,
  structure?: import("../../types").SourceStructure,
): DocumentSection[] {
  if (!text) return [];
  if (structure) {
    // Server offsets count Unicode codepoints. Convert each boundary once for JS and the DOM.
    const offsets = new Map<number, number>();
    let position = 0;
    let units = 0;
    for (const chapter of structure.chapters) {
      while (position < chapter.char_start && units < text.length) {
        units += (text.codePointAt(units) ?? 0) > 0xffff ? 2 : 1;
        position += 1;
      }
      offsets.set(chapter.char_start, units);
    }
    return structure.chapters.map((chapter, chapterIndex) => ({
      offset: offsets.get(chapter.char_start) ?? 0,
      endOffset: offsets.get(chapter.subtree_end) ?? text.length,
      charStart: chapter.char_start,
      label: cleanHeadingText(chapter.title) || "未命名章节",
      level: chapter.level,
      headingIndex: chapter.heading_index ?? undefined,
      chapterIndex,
    }));
  }

  const sections: DocumentSection[] = [];
  const lines = text.split(/\r?\n/);
  let offset = 0;
  let activeFence: { char: string; len: number } | null = null;
  let headingOrdinal = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineLenWithBreak =
      line.length + (text.slice(offset + line.length, offset + line.length + 2) === "\r\n" ? 2 : 1);

    const fenceMatch = line.match(/^[ \t]{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!activeFence) {
        activeFence = { char: marker[0], len: marker.length };
      } else if (marker[0] === activeFence.char && marker.length >= activeFence.len) {
        activeFence = null;
      }
      offset += lineLenWithBreak;
      continue;
    }

    if (!activeFence) {
      const atx = line.match(/^(#{1,6})[ \t]+(.+)$/);
      if (atx) {
        const cleaned = cleanHeadingText(atx[2]);
        if (cleaned) {
          sections.push({
            offset,
            label: cleaned,
            level: atx[1].length,
            headingIndex: headingOrdinal,
          });
          headingOrdinal += 1;
        }
      } else {
        const cnChapter = line.match(
          /^((?:第[一二三四五六七八九十百零〇\d]+[章节篇]|[一二三四五六七八九十]+、)[^\r\n]{0,75})$/,
        );
        if (cnChapter) {
          const cleaned = cleanHeadingText(cnChapter[1]);
          if (cleaned) {
            sections.push({
              offset,
              label: cleaned,
              level: 2,
            });
          }
        }
      }
    }

    offset += lineLenWithBreak;
  }

  if (sections.length > 0) {
    if (sections[0].offset > 0 && text.slice(0, sections[0].offset).trim()) {
      sections.unshift({ offset: 0, label: "开篇", level: 1 });
    }
    return sections;
  }

  // Fallback for plain-text documents without explicit headings.
  const fallback: DocumentSection[] = [];
  let last = -Infinity;
  for (const match of text.matchAll(/(?:^|\n[ \t\r]*\n)([^\s][^\r\n]*)/g)) {
    const matchOffset = (match.index ?? 0) + match[0].length - match[1].length;
    if (matchOffset - last < 900) continue;
    const cleaned = cleanHeadingText(match[1]).slice(0, 32);
    if (cleaned) {
      fallback.push({ offset: matchOffset, label: cleaned, level: 2 });
      last = matchOffset;
    }
  }
  return fallback.length > 0 ? fallback : [{ offset: 0, label: "正文开头", level: 1 }];
}

/**
 * Match a TOC section to the best rendered DOM heading index using 3-tier resilient matching
 * (exact cleaned label + closest ordinal -> normalized key -> substring contains).
 */
export function matchHeadingIndex(
  renderedLabels: ReadonlyArray<string>,
  section: Pick<DocumentSection, "label" | "headingIndex">,
): number {
  if (renderedLabels.length === 0) return -1;
  const targetClean = cleanHeadingText(section.label);
  const targetKey = normalizeHeadingLookupKey(section.label);
  if (!targetClean && !targetKey) return -1;

  const pickClosest = (indices: number[]): number => {
    if (indices.length === 0) return -1;
    if (indices.length === 1 || typeof section.headingIndex !== "number") return indices[0];
    const desired = section.headingIndex;
    let best = indices[0];
    let bestDist = Math.abs(best - desired);
    for (let i = 1; i < indices.length; i += 1) {
      const dist = Math.abs(indices[i] - desired);
      if (dist < bestDist) {
        best = indices[i];
        bestDist = dist;
      }
    }
    return best;
  };

  // Tier 1: Exact cleaned label match
  const exactMatches: number[] = [];
  for (let i = 0; i < renderedLabels.length; i += 1) {
    if (cleanHeadingText(renderedLabels[i]) === targetClean) {
      exactMatches.push(i);
    }
  }
  if (exactMatches.length > 0) return pickClosest(exactMatches);

  // Tier 2: Punctuation/whitespace-insensitive exact key match
  if (targetKey) {
    const keyMatches: number[] = [];
    for (let i = 0; i < renderedLabels.length; i += 1) {
      if (normalizeHeadingLookupKey(renderedLabels[i]) === targetKey) {
        keyMatches.push(i);
      }
    }
    if (keyMatches.length > 0) return pickClosest(keyMatches);

    // Tier 3: Substring containment fallback (for minor Markdown normalization drift)
    if (targetKey.length >= 2) {
      const fuzzyMatches: number[] = [];
      for (let i = 0; i < renderedLabels.length; i += 1) {
        const candKey = normalizeHeadingLookupKey(renderedLabels[i]);
        if (candKey && (candKey.includes(targetKey) || targetKey.includes(candKey))) {
          fuzzyMatches.push(i);
        }
      }
      if (fuzzyMatches.length > 0) return pickClosest(fuzzyMatches);
    }
  }

  return -1;
}
