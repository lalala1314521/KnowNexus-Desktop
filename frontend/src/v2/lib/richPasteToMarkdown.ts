/**
 * Pure, zero-DOM HTML-to-clean-Markdown converter for rich-text clipboard paste.
 * Runs identically in Chromium/WebView2 and Node (`node --test`).
 */

type HtmlTextNode = {
  type: "text";
  value: string;
};

type HtmlElementNode = {
  type: "element";
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
};

type HtmlNode = HtmlTextNode | HtmlElementNode;

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const IGNORED_TAGS = new Set([
  "script",
  "style",
  "head",
  "title",
  "meta",
  "link",
  "noscript",
  "template",
  "iframe",
  "object",
  "embed",
  "svg",
]);

const RAW_TEXT_TAGS = new Set(["script", "style", "noscript", "title"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
  middot: "·",
  times: "×",
  divide: "÷",
  plusmn: "±",
};

function decodeHtmlEntities(raw: string): string {
  if (!raw || !raw.includes("&")) return raw;
  return raw.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = Number.parseInt(body.slice(2), 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      }
      return full;
    }
    if (body.startsWith("#")) {
      const code = Number.parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      }
      return full;
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named !== undefined ? named : full;
  });
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!rawAttrs.trim()) return attrs;
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null = attrRe.exec(rawAttrs);
  while (match) {
    const name = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[name] = decodeHtmlEntities(val);
    match = attrRe.exec(rawAttrs);
  }
  return attrs;
}

function extractClipboardFragment(html: string): string {
  const startMarker = "<!--StartFragment-->";
  const endMarker = "<!--EndFragment-->";
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.lastIndexOf(endMarker);
  if (startIdx >= 0 && endIdx > startIdx) {
    return html.slice(startIdx + startMarker.length, endIdx);
  }
  return html;
}

function parseHtmlToAst(html: string): HtmlElementNode {
  const root: HtmlElementNode = { type: "element", tag: "root", attrs: {}, children: [] };
  const stack: HtmlElementNode[] = [root];
  const len = html.length;
  let pos = 0;

  const current = () => stack[stack.length - 1];

  const closeTagIfOpen = (tag: string) => {
    for (let i = stack.length - 1; i >= 1; i -= 1) {
      if (stack[i].tag === tag) {
        stack.length = i;
        return;
      }
    }
  };

  while (pos < len) {
    const lt = html.indexOf("<", pos);
    if (lt === -1) {
      const tail = html.slice(pos);
      if (tail) {
        current().children.push({ type: "text", value: decodeHtmlEntities(tail) });
      }
      break;
    }

    if (lt > pos) {
      const text = html.slice(pos, lt);
      current().children.push({ type: "text", value: decodeHtmlEntities(text) });
    }

    // HTML comment <!-- ... -->
    if (html.startsWith("<!--", lt)) {
      const endComment = html.indexOf("-->", lt + 4);
      pos = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // Doctype or processing instruction <!DOCTYPE ...> / <?xml ...?>
    if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const gt = html.indexOf(">", lt + 2);
      pos = gt === -1 ? len : gt + 1;
      continue;
    }

    // Closing tag </tag>
    if (html[lt + 1] === "/") {
      const gt = html.indexOf(">", lt + 2);
      if (gt === -1) {
        pos = len;
        break;
      }
      const closeName = html.slice(lt + 2, gt).trim().toLowerCase().split(/\s+/)[0] || "";
      if (closeName) {
        closeTagIfOpen(closeName);
      }
      pos = gt + 1;
      continue;
    }

    // Opening tag <tag ...>
    // Find matching '>' outside quotes.
    let gt = lt + 1;
    let quote: '"' | "'" | null = null;
    while (gt < len) {
      const ch = html[gt];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      gt += 1;
    }
    if (gt >= len) {
      current().children.push({ type: "text", value: decodeHtmlEntities(html.slice(lt)) });
      break;
    }

    const rawTag = html.slice(lt + 1, gt).trim();
    const tagMatch = rawTag.match(/^([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*)$/);
    if (!tagMatch) {
      current().children.push({ type: "text", value: "<" });
      pos = lt + 1;
      continue;
    }

    const tagName = tagMatch[1].toLowerCase();
    let rawAttrStr = tagMatch[2] || "";
    let selfClosing = false;
    if (rawAttrStr.trimEnd().endsWith("/")) {
      selfClosing = true;
      rawAttrStr = rawAttrStr.trimEnd().slice(0, -1);
    }

    // Skip raw text containers like <script> / <style> until closing tag.
    if (RAW_TEXT_TAGS.has(tagName) && !selfClosing) {
      const closeRe = new RegExp(`</${tagName}\\s*>`, "i");
      const rest = html.slice(gt + 1);
      const closeMatch = closeRe.exec(rest);
      pos = closeMatch ? gt + 1 + closeMatch.index + closeMatch[0].length : len;
      continue;
    }

    // Auto-close common unclosed sibling tags.
    const topTag = current().tag;
    if (tagName === "p" && topTag === "p") {
      stack.pop();
    } else if (tagName === "li" && topTag === "li") {
      stack.pop();
    } else if ((tagName === "td" || tagName === "th") && (topTag === "td" || topTag === "th")) {
      stack.pop();
    } else if (tagName === "tr") {
      if (topTag === "td" || topTag === "th") stack.pop();
      if (current().tag === "tr") stack.pop();
    }

    const node: HtmlElementNode = {
      type: "element",
      tag: tagName,
      attrs: parseAttributes(rawAttrStr),
      children: [],
    };
    current().children.push(node);

    if (!selfClosing && !VOID_TAGS.has(tagName)) {
      stack.push(node);
    }
    pos = gt + 1;
  }

  return root;
}

type RenderContext = {
  listDepth: number;
  inTableCell: boolean;
};

function collapseInlineSpaces(text: string): string {
  return text.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ");
}

function wrapInlineMarker(content: string, marker: string): string {
  if (!content.trim()) return content.includes(" ") ? " " : "";
  const lead = content.match(/^\s*/)?.[0] ?? "";
  const trail = content.match(/\s*$/)?.[0] ?? "";
  const inner = content.slice(lead.length, content.length - trail.length);
  if (!inner) return lead || trail;
  return `${lead}${marker}${inner}${marker}${trail}`;
}

function wrapInlineCode(raw: string): string {
  const cleaned = raw.replace(/\r?\n/g, " ");
  if (!cleaned) return "";
  if (cleaned.includes("`")) {
    const pad = cleaned.startsWith("`") || cleaned.endsWith("`") ? " " : "";
    return `\`\`${pad}${cleaned}${pad}\`\``;
  }
  return `\`${cleaned}\``;
}

function extractRawTextForPre(node: HtmlNode): string {
  if (node.type === "text") return node.value;
  if (IGNORED_TAGS.has(node.tag)) return "";
  if (node.tag === "br") return "\n";
  const inner = node.children.map(extractRawTextForPre).join("");
  if (node.tag === "div" || node.tag === "p" || node.tag === "li") {
    return inner.endsWith("\n") ? inner : `${inner}\n`;
  }
  return inner;
}

function detectCodeLanguage(preNode: HtmlElementNode): string {
  const candidates: string[] = [];
  if (preNode.attrs.class) candidates.push(preNode.attrs.class);
  if (preNode.attrs["data-language"]) candidates.push(`language-${preNode.attrs["data-language"]}`);
  if (preNode.attrs["data-lang"]) candidates.push(`language-${preNode.attrs["data-lang"]}`);
  for (const child of preNode.children) {
    if (child.type === "element" && child.tag === "code") {
      if (child.attrs.class) candidates.push(child.attrs.class);
      if (child.attrs["data-language"]) candidates.push(`language-${child.attrs["data-language"]}`);
    }
  }
  const combined = candidates.join(" ");
  const match = combined.match(/(?:^|\s)(?:language|lang|highlight-source)-([a-zA-Z0-9_+-]+)/i);
  return match ? match[1].toLowerCase() : "";
}

function isUnsafeUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  if (!clean) return true;
  return (
    clean.startsWith("javascript:") ||
    clean.startsWith("vbscript:") ||
    clean.startsWith("about:") ||
    clean.startsWith("data:text/html")
  );
}

function parsePixelDim(value?: string): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)(?:px)?$/i);
  return match ? Number.parseFloat(match[1]) : null;
}

function isTrackingPixel(attrs: Record<string, string>): boolean {
  let w = parsePixelDim(attrs.width);
  let h = parsePixelDim(attrs.height);
  if (attrs.style) {
    const sw = attrs.style.match(/(?:^|;)\s*width\s*:\s*([^;]+)/i);
    const sh = attrs.style.match(/(?:^|;)\s*height\s*:\s*([^;]+)/i);
    if (w === null && sw) w = parsePixelDim(sw[1]);
    if (h === null && sh) h = parsePixelDim(sh[1]);
  }
  if (w !== null && h !== null && w <= 2 && h <= 2) return true;
  if (w === 0 || h === 0) return true;
  return false;
}

function isEmptyAnchorText(text: string): boolean {
  const stripped = text.trim();
  if (!stripped) return true;
  return /^[#¶§🔗]+$/.test(stripped);
}

function collectTableRows(node: HtmlElementNode, out: HtmlElementNode[]): void {
  for (const child of node.children) {
    if (child.type !== "element") continue;
    if (child.tag === "tr") {
      out.push(child);
    } else if (
      child.tag === "thead" ||
      child.tag === "tbody" ||
      child.tag === "tfoot"
    ) {
      collectTableRows(child, out);
    }
  }
}

function renderTable(tableNode: HtmlElementNode, ctx: RenderContext): string {
  const rowNodes: HtmlElementNode[] = [];
  collectTableRows(tableNode, rowNodes);
  if (rowNodes.length === 0) return "";

  const rows: string[][] = [];
  for (const tr of rowNodes) {
    const cells: string[] = [];
    for (const cell of tr.children) {
      if (cell.type !== "element" || (cell.tag !== "th" && cell.tag !== "td")) continue;
      const cellMd = renderChildren(cell.children, { ...ctx, inTableCell: true })
        .replace(/\s*\n+\s*/g, " ")
        .replace(/\|/g, "\\|")
        .trim();
      cells.push(cellMd);
    }
    if (cells.length > 0) {
      rows.push(cells);
    }
  }

  if (rows.length === 0) return "";
  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount === 0) return "";

  const padRow = (row: string[]) => {
    const padded = row.slice();
    while (padded.length < colCount) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };

  const header = padRow(rows[0]);
  const sep = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = rows.slice(1).map(padRow);
  return `\n\n${[header, sep, ...body].join("\n")}\n\n`;
}

function renderList(listNode: HtmlElementNode, ctx: RenderContext): string {
  const ordered = listNode.tag === "ol";
  const startAttr = ordered ? Number.parseInt(listNode.attrs.start || "1", 10) : 1;
  let index = Number.isFinite(startAttr) && startAttr > 0 ? startAttr : 1;
  const indent = "  ".repeat(ctx.listDepth);
  const lines: string[] = [];

  for (const child of listNode.children) {
    if (child.type !== "element" || child.tag !== "li") continue;

    // Detect optional leading checkbox <input type="checkbox">
    let checkboxPrefix = "";
    const contentNodes: HtmlNode[] = [];
    const nestedLists: HtmlElementNode[] = [];

    for (const liChild of child.children) {
      if (
        liChild.type === "element" &&
        liChild.tag === "input" &&
        (liChild.attrs.type || "").toLowerCase() === "checkbox" &&
        !checkboxPrefix
      ) {
        checkboxPrefix = "checked" in liChild.attrs ? "[x] " : "[ ] ";
        continue;
      }
      if (liChild.type === "element" && (liChild.tag === "ul" || liChild.tag === "ol")) {
        nestedLists.push(liChild);
        continue;
      }
      contentNodes.push(liChild);
    }

    const marker = ordered ? `${index}. ` : "- ";
    index += 1;

    const itemText = renderChildren(contentNodes, {
      ...ctx,
      listDepth: ctx.listDepth + 1,
    })
      .replace(/^\n+|\n+$/g, "")
      .replace(/\n{2,}/g, "\n");

    const itemLines = itemText ? itemText.split("\n") : [""];
    const firstLine = `${indent}${marker}${checkboxPrefix}${itemLines[0].trim()}`;
    lines.push(firstLine.trimEnd());
    for (let i = 1; i < itemLines.length; i += 1) {
      const sub = itemLines[i].trim();
      if (sub) {
        lines.push(`${indent}  ${sub}`);
      }
    }

    for (const nested of nestedLists) {
      const renderedNested = renderList(nested, { ...ctx, listDepth: ctx.listDepth + 1 }).trimEnd();
      if (renderedNested) {
        lines.push(renderedNested.replace(/^\n+/, ""));
      }
    }
  }

  if (lines.length === 0) return "";
  return ctx.listDepth === 0 ? `\n\n${lines.join("\n")}\n\n` : `\n${lines.join("\n")}`;
}

function hasBoldStyle(style?: string): boolean {
  if (!style) return false;
  return /font-weight\s*:\s*(?:bold|bolder|[6-9]00)\b/i.test(style);
}

function hasItalicStyle(style?: string): boolean {
  if (!style) return false;
  return /font-style\s*:\s*italic\b/i.test(style);
}

function renderNode(node: HtmlNode, ctx: RenderContext): string {
  if (node.type === "text") {
    return collapseInlineSpaces(node.value);
  }

  const tag = node.tag;
  if (IGNORED_TAGS.has(tag)) return "";

  if (tag === "br") {
    return ctx.inTableCell ? " " : "\n";
  }

  if (tag === "hr") {
    return "\n\n---\n\n";
  }

  if (/^h[1-6]$/.test(tag)) {
    const level = Number.parseInt(tag[1], 10);
    const inner = renderChildren(node.children, ctx)
      .replace(/\s*\n+\s*/g, " ")
      .trim();
    if (!inner) return "";
    return `\n\n${"#".repeat(level)} ${inner}\n\n`;
  }

  if (tag === "strong" || tag === "b") {
    return wrapInlineMarker(renderChildren(node.children, ctx), "**");
  }

  if (tag === "em" || tag === "i") {
    return wrapInlineMarker(renderChildren(node.children, ctx), "*");
  }

  if (tag === "del" || tag === "s" || tag === "strike") {
    return wrapInlineMarker(renderChildren(node.children, ctx), "~~");
  }

  if (tag === "code") {
    const raw = extractRawTextForPre(node);
    return wrapInlineCode(raw);
  }

  if (tag === "pre") {
    const lang = detectCodeLanguage(node);
    let raw = extractRawTextForPre(node).replace(/\r\n/g, "\n");
    raw = raw.replace(/^\n+/, "").replace(/\n+$/, "");
    if (!raw.trim()) return "";
    const fence = raw.includes("```") ? "~~~~" : "```";
    return `\n\n${fence}${lang}\n${raw}\n${fence}\n\n`;
  }

  if (tag === "a") {
    const inner = renderChildren(node.children, ctx).trim();
    if (isEmptyAnchorText(inner)) return "";
    const href = (node.attrs.href || "").trim();
    if (!href || href === "#" || isUnsafeUrl(href)) {
      return inner;
    }
    return `[${inner}](${href})`;
  }

  if (tag === "img") {
    const src = (node.attrs.src || "").trim();
    if (!src || isUnsafeUrl(src) || isTrackingPixel(node.attrs)) return "";
    const alt = (node.attrs.alt || "")
      .replace(/[\r\n]+/g, " ")
      .replace(/[[\]]/g, "")
      .trim();
    return `![${alt}](${src})`;
  }

  if (tag === "ul" || tag === "ol") {
    return renderList(node, ctx);
  }

  if (tag === "blockquote") {
    const inner = renderChildren(node.children, ctx).trim();
    if (!inner) return "";
    const quoted = inner
      .split("\n")
      .map((line) => (line.trim() ? `> ${line}` : ">"))
      .join("\n");
    return `\n\n${quoted}\n\n`;
  }

  if (tag === "table") {
    return renderTable(node, ctx);
  }

  if (tag === "p") {
    const inner = renderChildren(node.children, ctx).trim();
    if (!inner) return "";
    return ctx.inTableCell ? inner : `\n\n${inner}\n\n`;
  }

  if (tag === "span") {
    let out = renderChildren(node.children, ctx);
    if (hasItalicStyle(node.attrs.style)) out = wrapInlineMarker(out, "*");
    if (hasBoldStyle(node.attrs.style)) out = wrapInlineMarker(out, "**");
    return out;
  }

  if (
    tag === "div" ||
    tag === "section" ||
    tag === "article" ||
    tag === "main" ||
    tag === "header" ||
    tag === "footer" ||
    tag === "aside" ||
    tag === "figure" ||
    tag === "figcaption"
  ) {
    const inner = renderChildren(node.children, ctx).trim();
    if (!inner) return "";
    return ctx.inTableCell ? inner : `\n\n${inner}\n\n`;
  }

  return renderChildren(node.children, ctx);
}

function renderChildren(children: HtmlNode[], ctx: RenderContext): string {
  let out = "";
  for (const child of children) {
    out += renderNode(child, ctx);
  }
  return out;
}

const RICH_HTML_TAG_RE =
  /<(?:h[1-6]|strong|b|em|i|del|s|strike|code|pre|a|ul|ol|li|blockquote|table|img|hr)(?=[\s/>])/i;
const RICH_INLINE_STYLE_RE =
  /style\s*=\s*["'][^"']*(?:font-weight\s*:\s*(?:bold|bolder|[6-9]00)|font-style\s*:\s*italic)/i;

/**
 * Returns `true` when clipboard HTML contains meaningful formatting tags worth converting to
 * Markdown (headings, emphasis, links, lists, code, blockquotes, tables, images), avoiding
 * unnecessary conversion of plain `<div><span>` IDE copies.
 */
export function hasRichHtmlSemantics(html: string): boolean {
  if (!html || !html.trim()) return false;
  const fragment = extractClipboardFragment(html);
  return RICH_HTML_TAG_RE.test(fragment) || RICH_INLINE_STYLE_RE.test(fragment);
}

/**
 * Convert rich-text HTML pasted from web pages, docs, or IDEs into clean GFM Markdown.
 */
export function htmlToCleanMarkdown(html: string): string {
  if (!html || !html.trim()) return "";
  const fragment = extractClipboardFragment(html);
  const ast = parseHtmlToAst(fragment);
  const raw = renderChildren(ast.children, { listDepth: 0, inTableCell: false });

  // Clean up line edges while preserving code fence internals verbatim.
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const normalized: string[] = [];
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(?:```|~~~~)/.test(trimmed)) {
      inFence = !inFence;
      normalized.push(trimmed);
      continue;
    }
    if (inFence) {
      normalized.push(line);
      continue;
    }
    // Preserve leading spaces for nested list indentation, strip trailing spaces.
    const cleanedLine = line.replace(/[ \t]+$/g, "");
    if (/^\s*(?:[-*+]|\d+\.)\s/.test(cleanedLine)) {
      normalized.push(cleanedLine);
    } else {
      normalized.push(cleanedLine.replace(/^ +/, ""));
    }
  }

  return normalized
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
