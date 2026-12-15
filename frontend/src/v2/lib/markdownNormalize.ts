/**
 * Lightweight render-time normalizer for legacy/already-imported Sphinx/RST plain-text
 * documents so ASCII grid tables (+---+ / |===|), simple tables (=== ===), and hard-wrapped
 * CJK lines render as clean GFM Markdown without requiring re-import.
 */

const CJK_CHAR_RE = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const GRID_ROW_SEP_RE = /^[ \t]*\+(?:-+\+)+[ \t]*$/;
const GRID_HEADER_SEP_RE = /^[ \t]*[+|](?:=+[+|])+[ \t]*$/;
const GRID_PARTIAL_SEP_RE = /^[ \t]*[+|](?:(?:[ \t]+|-+|=+)[+|])+[ \t]*$/;
const GRID_TEXT_PARTIAL_SEP_RE = /^[ \t]*\|([^|+\n]*)\+(?:[-=]+\+)+[ \t]*$/;
const GRID_DATA_ROW_RE = /^[ \t]*\|.*\|[ \t]*$/;
const SIMPLE_TABLE_BORDER_RE = /^[ \t]*={2,}(?:[ \t]+={2,})+[ \t]*$/;
const DOCTEST_PROMPT_RE = /^[ \t]*>>>(?:[ \t]|$)/;
const DOUBLE_QUOTED_LITERAL_RE = /""([^"\n]+?)""/g;
const SPHINX_SPACED_EMPHASIS_RE =
  /(\S)[ \t]+\*[ \t]+([^\n*]*[\u3000-\u9fff][^\n*]*?)\*(?=[ \t]|$|[，。；：、！？）)])/g;
const RST_ADMONITION_RE =
  /^[ \t]*\.\.[ \t]+(note|warning|tip|important|caution|seealso|versionadded|versionchanged|deprecated)::[ \t]*(.*)$/i;
const SPHINX_VERSION_LINE_RE =
  /^[ \t]*(Added in version|Changed in version|Deprecated since version)[ \t]+([^\n]+?)\.?[ \t]*$/;
const CODE_LINE_HINT_RE =
  /^(?:def |class |import |from |return |if |for |while |try:|except|elif |else:|with |async |const |let |var |function |public |private |#include|struct |typedef |\/\/|\/\*|>>>|\.\.\.)/;

const ADMONITION_LABELS: Record<string, string> = {
  note: "提示",
  tip: "技巧",
  warning: "注意",
  important: "重要",
  caution: "警告",
  seealso: "参见",
  versionadded: "版本新增",
  versionchanged: "版本变更",
  deprecated: "已弃用",
};

function dedentSphinxCjkProse(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    const leading = line.length - line.replace(/^ +/, "").length;
    const cjkCount = (trimmed.match(/[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/g) ?? []).length;
    if (
      leading >= 4 &&
      leading <= 8 &&
      trimmed &&
      !/^(?:#|-|\*|\+|>|\||\.\. |>>>)/.test(trimmed) &&
      !CODE_LINE_HINT_RE.test(trimmed) &&
      cjkCount >= 4 &&
      !/[{};]$/.test(trimmed)
    ) {
      out.push(trimmed);
    } else {
      out.push(line);
    }
  }
  return out;
}

function convertRstAdmonitions(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    const adm = line.match(RST_ADMONITION_RE);
    if (adm) {
      const kind = adm[1].toLowerCase();
      const rest = adm[2].trim();
      const label = ADMONITION_LABELS[kind] ?? kind;
      out.push(rest ? `> **${label}**：${rest}` : `> **${label}**`);
      continue;
    }
    const ver = line.match(SPHINX_VERSION_LINE_RE);
    if (ver) {
      const verb = ver[1];
      const verNum = ver[2].trim();
      const label = verb.startsWith("Added")
        ? "版本新增"
        : verb.startsWith("Changed")
          ? "版本变更"
          : "版本弃用";
      out.push(`> **${label}**：${verNum}`);
      continue;
    }
    out.push(line);
  }
  return out;
}

function isPartialGridSep(line: string): boolean {
  if (GRID_PARTIAL_SEP_RE.test(line) && /[-=]{2,}/.test(line)) return true;
  return GRID_TEXT_PARTIAL_SEP_RE.test(line);
}

function displayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    width += CJK_CHAR_RE.test(ch) ? 2 : 1;
  }
  return width;
}

function joinWrappedFragments(fragments: string[]): string {
  let joined = "";
  for (const raw of fragments) {
    const seg = raw.trim();
    if (!seg) continue;
    if (!joined) {
      joined = seg;
    } else if (CJK_CHAR_RE.test(joined[joined.length - 1]) || CJK_CHAR_RE.test(seg[0])) {
      joined += seg;
    } else {
      joined += ` ${seg}`;
    }
  }
  return joined;
}

function renderGfmTable(rows: string[][]): string[] {
  if (rows.length === 0) return [];
  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount === 0) return [];
  const normalized = rows.map((row) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push("");
    return padded.map((cell) => cell.replace(/\|/g, "\\|").trim());
  });
  const header = `| ${normalized[0].join(" | ")} |`;
  const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = normalized.slice(1).map((r) => `| ${r.join(" | ")} |`);
  return [header, sep, ...body];
}

function splitGridCells(line: string, colCount: number): string[] {
  let stripped = line.trim();
  if (stripped.startsWith("|")) stripped = stripped.slice(1);
  if (stripped.endsWith("|")) stripped = stripped.slice(0, -1);
  const parts = stripped.split("|").map((p) => p.trim());
  if (parts.length < colCount) {
    while (parts.length < colCount) parts.push("");
    return parts;
  }
  if (parts.length > colCount) {
    return [...parts.slice(0, colCount - 1), parts.slice(colCount - 1).join(" | ")];
  }
  return parts;
}

function convertRstGridTables(lines: string[]): string[] {
  const out: string[] = [];
  let i = 0;
  let inFence = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      i += 1;
      continue;
    }
    if (inFence || !GRID_ROW_SEP_RE.test(line)) {
      out.push(line);
      i += 1;
      continue;
    }

    const colCount = Math.max(1, (trimmed.match(/\+/g)?.length ?? 2) - 1);
    let j = i + 1;
    const logicalRows: string[][] = [];
    let currentCells: string[][] = Array.from({ length: colCount }, () => []);
    let hasData = false;
    let valid = false;

    const flushRow = () => {
      if (currentCells.some((col) => col.length > 0)) {
        logicalRows.push(currentCells.map(joinWrappedFragments));
        currentCells = Array.from({ length: colCount }, () => []);
      }
    };

    while (j < lines.length) {
      const cur = lines[j];
      if (GRID_HEADER_SEP_RE.test(cur)) {
        flushRow();
        j += 1;
        continue;
      }
      if (GRID_ROW_SEP_RE.test(cur)) {
        flushRow();
        j += 1;
        if (
          j < lines.length &&
          (GRID_DATA_ROW_RE.test(lines[j]) ||
            GRID_HEADER_SEP_RE.test(lines[j]) ||
            isPartialGridSep(lines[j]))
        ) {
          continue;
        }
        valid = hasData;
        break;
      }
      if (isPartialGridSep(cur)) {
        if (!GRID_PARTIAL_SEP_RE.test(cur)) {
          const textPartial = cur.match(GRID_TEXT_PARTIAL_SEP_RE);
          if (textPartial && textPartial[1]?.trim()) {
            currentCells[0].push(textPartial[1].trim());
          }
        }
        flushRow();
        j += 1;
        continue;
      }
      if (GRID_DATA_ROW_RE.test(cur)) {
        hasData = true;
        const cells = splitGridCells(cur, colCount);
        for (let c = 0; c < colCount; c += 1) {
          if (cells[c]) currentCells[c].push(cells[c]);
        }
        j += 1;
        continue;
      }
      break;
    }

    if (valid && logicalRows.length > 0) {
      if (out.length > 0 && out[out.length - 1].trim()) out.push("");
      out.push(...renderGfmTable(logicalRows));
      if (j < lines.length && lines[j].trim()) out.push("");
      i = j;
    } else {
      out.push(line);
      i += 1;
    }
  }
  return out;
}

function convertRstSimpleTables(lines: string[]): string[] {
  const out: string[] = [];
  let i = 0;
  let inFence = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      i += 1;
      continue;
    }
    if (inFence || !SIMPLE_TABLE_BORDER_RE.test(line)) {
      out.push(line);
      i += 1;
      continue;
    }

    const spans: Array<[number, number]> = [];
    for (const match of line.matchAll(/={2,}/g)) {
      if (match.index !== undefined) {
        spans.push([match.index, match.index + match[0].length]);
      }
    }
    if (spans.length < 2) {
      out.push(line);
      i += 1;
      continue;
    }

    const borderIndices: number[] = [];
    let j = i + 1;
    while (j < lines.length) {
      if (SIMPLE_TABLE_BORDER_RE.test(lines[j])) {
        borderIndices.push(j);
        if (borderIndices.length >= 2) break;
      } else if (!lines[j].trim() && borderIndices.length > 0) {
        break;
      }
      j += 1;
    }
    if (borderIndices.length === 0) {
      out.push(line);
      i += 1;
      continue;
    }

    const endIdx = borderIndices[borderIndices.length - 1];
    const headerSepIdx = borderIndices.length >= 2 ? borderIndices[0] : null;

    const sliceCols = (rawLine: string): string[] => {
      const colRanges = spans.map<[number, number | null]>(([start], idx) => [
        start,
        idx + 1 < spans.length ? spans[idx + 1][0] : null,
      ]);
      const buckets: string[][] = spans.map(() => []);
      let colPos = 0;
      for (const ch of rawLine) {
        const chW = CJK_CHAR_RE.test(ch) ? 2 : 1;
        for (let idx = 0; idx < colRanges.length; idx += 1) {
          const [cStart, cEnd] = colRanges[idx];
          if (colPos >= cStart && (cEnd === null || colPos < cEnd)) {
            buckets[idx].push(ch);
            break;
          }
        }
        colPos += chW;
      }
      return buckets.map((b) => b.join("").trim());
    };

    const collectSection = (startLine: number, stopLine: number): string[][] => {
      const rowsAcc: string[][][] = [];
      for (let k = startLine; k < stopLine; k += 1) {
        const rawLine = lines[k];
        if (!rawLine.trim()) continue;
        const cols = sliceCols(rawLine);
        if (cols[0] || rowsAcc.length === 0) {
          rowsAcc.push(cols.map((c) => (c ? [c] : [])));
        } else {
          cols.forEach((val, cIdx) => {
            if (val) rowsAcc[rowsAcc.length - 1][cIdx].push(val);
          });
        }
      }
      return rowsAcc.map((row) => row.map(joinWrappedFragments));
    };

    let allRows: string[][];
    if (headerSepIdx !== null) {
      const headerRows = collectSection(i + 1, headerSepIdx);
      const bodyRows = collectSection(headerSepIdx + 1, endIdx);
      if (headerRows.length > 1) {
        const mergedHeader = spans.map((_, c) => joinWrappedFragments(headerRows.map((r) => r[c] ?? "")));
        allRows = [mergedHeader, ...bodyRows];
      } else {
        allRows = [...headerRows, ...bodyRows];
      }
    } else {
      allRows = collectSection(i + 1, endIdx);
    }

    if (allRows.length > 0) {
      if (out.length > 0 && out[out.length - 1].trim()) out.push("");
      out.push(...renderGfmTable(allRows));
      if (endIdx + 1 < lines.length && lines[endIdx + 1].trim()) out.push("");
      i = endIdx + 1;
    } else {
      out.push(line);
      i += 1;
    }
  }
  return out;
}

function isStructuralLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (line.startsWith("    ") || line.startsWith("\t")) return true;
  if (/^(?:#|-|\*|\+|>|\||```|~~~|\.\. |>>>)/.test(trimmed)) return true;
  if (/^(?:\d+[.)、]|[（(]\d+[)）])\s*/.test(trimmed)) return true;
  return false;
}

function unwrapCjkProseLines(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }

    const prevRaw = out.length > 0 ? out[out.length - 1] : "";
    const prevTrim = prevRaw.trim();
    if (
      out.length > 0 &&
      !isStructuralLine(prevRaw) &&
      !isStructuralLine(line) &&
      displayWidth(prevTrim) >= 24 &&
      !/[。！？：:]$/.test(prevTrim) &&
      (CJK_CHAR_RE.test(prevTrim[prevTrim.length - 1]) || CJK_CHAR_RE.test(trimmed[0]))
    ) {
      const prev = prevRaw.trimEnd();
      if (CJK_CHAR_RE.test(prev[prev.length - 1]) || CJK_CHAR_RE.test(trimmed[0])) {
        out[out.length - 1] = prev + trimmed;
      } else {
        out[out.length - 1] = `${prev} ${trimmed}`;
      }
    } else {
      out.push(line);
    }
  }
  return out;
}

function convertPythonDoctestBlocks(lines: string[]): string[] {
  const out: string[] = [];
  let i = 0;
  let inFence = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      i += 1;
      continue;
    }
    if (inFence || !DOCTEST_PROMPT_RE.test(line)) {
      out.push(line);
      i += 1;
      continue;
    }

    const block: string[] = [];
    let j = i;
    while (j < lines.length) {
      const cur = lines[j];
      const curTrim = cur.trim();
      if (!curTrim) break;
      if (
        curTrim.startsWith("```") ||
        curTrim.startsWith("~~~") ||
        curTrim.startsWith("# ") ||
        curTrim.startsWith("## ") ||
        curTrim.startsWith("### ") ||
        curTrim.startsWith("#### ") ||
        curTrim.startsWith("| ")
      ) {
        break;
      }
      if (GRID_ROW_SEP_RE.test(cur) || SIMPLE_TABLE_BORDER_RE.test(cur)) break;
      block.push(cur);
      j += 1;
    }

    const indents = block
      .filter((b) => b.trim().length > 0)
      .map((b) => b.length - b.trimStart().length);
    const commonIndent = indents.length > 0 ? Math.min(...indents) : 0;
    const dedented = block.map((b) =>
      b.length >= commonIndent ? b.slice(commonIndent) : b.trimStart(),
    );

    if (out.length > 0 && out[out.length - 1].trim()) out.push("");
    out.push("```python");
    out.push(...dedented);
    out.push("```");
    if (j < lines.length && lines[j].trim()) out.push("");
    i = j;
  }
  return out;
}

function cleanSphinxInlineLiterals(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    const cleaned = line
      .replace(DOUBLE_QUOTED_LITERAL_RE, "`$1`")
      .replace(SPHINX_SPACED_EMPHASIS_RE, (_m, prev: string, inner: string) => {
        const trimmedInner = inner.trim();
        return trimmedInner ? `${prev} *${trimmedInner}*` : _m;
      });
    out.push(cleaned);
  }
  return out;
}

const HTML_IMG_TAG_RE = /<img\b([^>]*?)\/?>/gi;
const HTML_FRAME_OPEN_RE = /^[ \t]*<\/?Frame\b[^>]*>[ \t]*$/i;

function extractHtmlAttr(attrs: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`, "i");
  const m = attrs.match(re);
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").trim();
}

function convertHtmlImageTags(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    if (HTML_FRAME_OPEN_RE.test(line)) {
      continue;
    }
    if (!line.toLowerCase().includes("<img")) {
      out.push(line);
      continue;
    }
    const replaced = line.replace(HTML_IMG_TAG_RE, (full, attrs: string) => {
      const rawSrc =
        extractHtmlAttr(attrs, "src") ||
        extractHtmlAttr(attrs, "data-src") ||
        extractHtmlAttr(attrs, "data-original");
      if (!rawSrc || /^javascript:/i.test(rawSrc)) return full;
      const src = rawSrc
        .replace(/&amp;/g, "&")
        .replace(/\\&/g, "&")
        .replace(/\s+/g, "%20");
      const alt = (extractHtmlAttr(attrs, "alt") || extractHtmlAttr(attrs, "title") || "图片")
        .replace(/[\[\]]/g, "");
      const dest = /[()]/.test(src) ? `<${src}>` : src;
      return `![${alt}](${dest})`;
    });
    out.push(replaced);
  }
  return out;
}

const TABLE_OBJECT_EMBED_RE = /\[\[(source|concept|note):([^|\\\]\n]+)\|([^\]]+)\]\]/g;

function escapeTableEmbedPipes(lines: string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (!inFence && trimmed.startsWith("|") && line.includes("[[")) {
      out.push(line.replace(TABLE_OBJECT_EMBED_RE, "[[$1:$2\\|$3]]"));
    } else {
      out.push(line);
    }
  }
  return out;
}

export function normalizeDisplayMarkdown(content: string): string {
  if (!content) return content;
  const hasTableEmbed = /^[ \t]*\|.*\[\[(?:source|concept|note):[^|\\\]\n]+\|/m.test(content);
  const hasHtmlImg = /<img\b[^>]*\bsrc\s*=/i.test(content);
  const hasGrid = content.includes("+--") || content.includes("|==");
  const hasSimple = /={2,}[ \t]+={2,}/.test(content);
  const hasDoctest = /^[ \t]*>>>(?:[ \t]|$)/m.test(content);
  const hasDoubleQuoted = content.includes('""');
  const hasSpacedEmphasis = /\S[ \t]+\*[ \t]+[^\n*]*[\u3000-\u9fff]/.test(content);
  const hasCjkNewline = /[\u3000-\u9fff]\r?\n[\u3000-\u9fff]/.test(content);
  const hasIndentedCjk = /^ {4,8}[^\s#*+>|`][^\n]*[\u3000-\u9fff]/m.test(content);
  const hasAdmonition =
    /^[ \t]*(?:\.\.[ \t]+(?:note|warning|tip|important|caution|seealso|versionadded|versionchanged|deprecated)::|(?:Added in version|Changed in version|Deprecated since version)[ \t]+)/im.test(
      content,
    );
  if (
    !hasTableEmbed &&
    !hasHtmlImg &&
    !hasGrid &&
    !hasSimple &&
    !hasDoctest &&
    !hasDoubleQuoted &&
    !hasSpacedEmphasis &&
    !hasCjkNewline &&
    !hasIndentedCjk &&
    !hasAdmonition
  ) {
    return content;
  }

  let lines = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  if (hasTableEmbed) lines = escapeTableEmbedPipes(lines);
  if (hasHtmlImg) lines = convertHtmlImageTags(lines);
  if (hasGrid) lines = convertRstGridTables(lines);
  if (hasSimple) lines = convertRstSimpleTables(lines);
  if (hasDoctest) lines = convertPythonDoctestBlocks(lines);
  if (hasIndentedCjk) lines = dedentSphinxCjkProse(lines);
  if (hasAdmonition) lines = convertRstAdmonitions(lines);
  if (hasCjkNewline) lines = unwrapCjkProseLines(lines);
  if (hasDoubleQuoted || hasSpacedEmphasis) lines = cleanSphinxInlineLiterals(lines);
  return lines.join("\n");
}
