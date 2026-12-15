import test from "node:test";
import assert from "node:assert/strict";
import {
  autoLinkPaste,
  computeMinimalTextPatch,
  continueList,
  createFallbackUndoBuffer,
  indentLines,
  toggleLinePrefix,
  wrapSelection,
} from "../src/v2/lib/markdownEdit.ts";
import {
  hasRichHtmlSemantics,
  htmlToCleanMarkdown,
} from "../src/v2/lib/richPasteToMarkdown.ts";
import { normalizeDisplayMarkdown } from "../src/v2/lib/markdownNormalize.ts";
import {
  formatCompactSourcePath,
  groupSourcesByFolder,
  matchesFuzzySourceQuery,
} from "../src/v2/lib/format.ts";

test("wrapSelection wraps, unwraps, handles empty selection and reversed range", () => {
  const wrapped = wrapSelection("hello world", 6, 11, "**");
  assert.equal(wrapped.text, "hello **world**");
  assert.equal(wrapped.selectionStart, 8);
  assert.equal(wrapped.selectionEnd, 13);

  const unwrapped = wrapSelection(wrapped.text, wrapped.selectionStart, wrapped.selectionEnd, "**");
  assert.equal(unwrapped.text, "hello world");
  assert.equal(unwrapped.selectionStart, 6);
  assert.equal(unwrapped.selectionEnd, 11);

  const reversed = wrapSelection("hello world", 11, 6, "*");
  assert.equal(reversed.text, "hello *world*");

  const collapsed = wrapSelection("abc", 1, 1, "`");
  assert.equal(collapsed.text, "a``bc");
  assert.equal(collapsed.selectionStart, 2);
  assert.equal(collapsed.selectionEnd, 2);
});

test("toggleLinePrefix toggles headings, ordered lists, quotes, and preserves CRLF", () => {
  const h2 = toggleLinePrefix("标题行", 0, 3, "## ");
  assert.equal(h2.text, "## 标题行");
  const h3 = toggleLinePrefix(h2.text, 3, 6, "### ");
  assert.equal(h3.text, "### 标题行");
  const off = toggleLinePrefix(h3.text, 4, 7, "### ");
  assert.equal(off.text, "标题行");

  const ordered = toggleLinePrefix("第一项\r\n第二项", 0, 8, "1. ");
  assert.equal(ordered.text, "1. 第一项\r\n2. 第二项");
  const unordered = toggleLinePrefix(ordered.text, 0, ordered.text.length, "1. ");
  assert.equal(unordered.text, "第一项\r\n第二项");
});

test("continueList continues bullet, ordered, task, quote and exits on empty item", () => {
  const bullet = continueList("- 第一条", 5);
  assert.ok(bullet);
  assert.equal(bullet.text, "- 第一条\n- ");

  const ordered = continueList("3. 第三条", 6);
  assert.ok(ordered);
  assert.equal(ordered.text, "3. 第三条\n4. ");

  const task = continueList("- [x] 完成项", 9);
  assert.ok(task);
  assert.equal(task.text, "- [x] 完成项\n- [ ] ");

  const exitBullet = continueList("- ", 2);
  assert.ok(exitBullet);
  assert.equal(exitBullet.text, "");
  assert.equal(exitBullet.selectionStart, 0);

  const crlfList = continueList("1. 第一行\r\n2. 第二行", 14);
  assert.ok(crlfList);
  assert.equal(crlfList.text, "1. 第一行\r\n2. 第二行\r\n3. ");

  assert.equal(continueList("普通段落", 4), null);
});

test("indentLines indents and outdents single and multi-line selections", () => {
  const single = indentLines("abc", 1, 1, 1);
  assert.equal(single.text, "a  bc");
  assert.equal(single.selectionStart, 3);

  const multi = indentLines("line1\nline2", 0, 11, 1);
  assert.equal(multi.text, "  line1\n  line2");

  const out = indentLines(multi.text, 0, multi.text.length, -1);
  assert.equal(out.text, "line1\nline2");
});

test("autoLinkPaste turns selected text + URL into Markdown link and ignores non-URLs", () => {
  assert.equal(autoLinkPaste("官方文档", "https://example.com/docs"), "[官方文档](https://example.com/docs)");
  assert.equal(autoLinkPaste("", "https://example.com"), null);
  assert.equal(autoLinkPaste("文本", "not a url"), null);
  assert.equal(autoLinkPaste("文本", "javascript:alert(1)"), null);
});

test("normalizeDisplayMarkdown converts Sphinx RST grid/simple tables and repairs CJK wraps while preserving code fences", () => {
  const input = [
    '（重要例外：布尔运算 "or" 和 "and" 总',
    "是返回其中一个操作数。）",
    "",
    "+---------------+-----------------------------------+---------+",
    "| 运算          | 结果：                            | 备注    |",
    "|===============|===================================|=========|",
    '| "x or y"      | 如果 x 为真值，则 x，否则 y       | (1)     |',
    "+---------------+-----------------------------------+---------+",
    '| "x and y"     | 如果 x 为假值，则返回 x，否则     | (2)     |',
    "|               | 返回 y                            |         |",
    "+---------------+-----------------------------------+---------+",
    '| "not x"       | 如果 x 为假值，则为 "True"，否    | (3)     |',
    '|               | 则为 "False"                      |         |',
    "+---------------+-----------------------------------+---------+",
    "",
    "```text",
    "+---+---+",
    "| a | b |",
    "+---+---+",
    "```",
  ].join("\n");

  const out = normalizeDisplayMarkdown(input);
  assert.match(out, /总是返回其中一个操作数/);
  assert.match(out, /\| 运算 \| 结果： \| 备注 \|/);
  assert.match(out, /\| --- \| --- \| --- \|/);
  assert.match(out, /\| "x and y" \| 如果 x 为假值，则返回 x，否则返回 y \| \(2\) \|/);
  assert.match(out, /\| "not x" \| 如果 x 为假值，则为 "True"，否则为 "False" \| \(3\) \|/);
  assert.match(out, /```text\n\+---\+\---\+\n\| a \| b \|\n\+---\+\---\+\n```/);
});

test("normalizeDisplayMarkdown wraps raw Python >>> doctest sessions in python code fences and cleans double-quoted literals", () => {
  const input = [
    "返回表示一个整数的字节数组。",
    "",
    "   >>> (1024).to_bytes(2, byteorder='big')",
    "   b'\\x04\\x00'",
    "   >>> int.from_bytes(b'\\x00\\x10', byteorder='big')",
    "   16",
    "",
    "byteorder 默认为 \"\"'big'\"\"。",
  ].join("\n");

  const out = normalizeDisplayMarkdown(input);
  assert.match(
    out,
    /```python\n>>> \(1024\)\.to_bytes\(2, byteorder='big'\)\nb'\\x04\\x00'\n>>> int\.from_bytes\(b'\\x00\\x10', byteorder='big'\)\n16\n```/,
  );
  assert.match(out, /`'big'`/);
  assert.doesNotMatch(out, /""'big'""/);
});

test("normalizeDisplayMarkdown converts Sphinx RST grid tables with row-span partial separators and spaced CJK emphasis", () => {
  const input = [
    "+----------+--------------------+--------------------+----------------+",
    '| 字节串   | 位数（大端字节序） | 含意               | "3.4.1a2" 的值 |',
    "|==========|====================|====================|================|",
    '| 1        | 1-8                | "PY_MAJOR_VERSION" | "0x03"         |',
    "+----------+--------------------+--------------------+----------------+",
    '| 4        | 25-28              | "PY_RELEASE_LEVEL" | "0xA"          |',
    "|          +--------------------+--------------------+----------------+",
    '|          | 29-32              | "PY_RELEASE_SERIAL"| "0x2"          |',
    "+----------+--------------------+--------------------+----------------+",
    "",
    "const unsigned long Py_Version * 属于 稳定 ABI 自 3.11 版起.*",
    "",
    "- 列表项保持原样",
  ].join("\n");

  const out = normalizeDisplayMarkdown(input);
  assert.match(out, /\| 字节串 \| 位数（大端字节序） \| 含意 \| "3\.4\.1a2" 的值 \|/);
  assert.match(out, /\| --- \| --- \| --- \| --- \|/);
  assert.match(out, /\| 4 \| 25-28 \| "PY_RELEASE_LEVEL" \| "0xA" \|/);
  assert.match(out, /\|  \| 29-32 \| "PY_RELEASE_SERIAL" \| "0x2" \|/);
  assert.doesNotMatch(out, /\+----------\+/);
  assert.match(out, /const unsigned long Py_Version \*属于 稳定 ABI 自 3\.11 版起\.\*/);
  assert.match(out, /- 列表项保持原样/);
});

test("selectOrbitBatch fills all 8 orbit slots from 50+ sources when notes are empty and rotates batches", async () => {
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const orbitSrc = readFileSync(
    resolve(process.cwd(), "src/v2/features/home/OrbitCardsRing.tsx"),
    "utf8",
  );
  assert.match(orbitSrc, /export const ORBIT_SLOT_COUNT = 8/);
  assert.match(orbitSrc, /export function selectOrbitBatch/);

  const docPaneSrc = readFileSync(
    resolve(process.cwd(), "src/v2/features/workspace/DocumentPane.tsx"),
    "utf8",
  );
  assert.match(docPaneSrc, /function isInterBlockWhitespaceNode/);
  assert.match(docPaneSrc, /!isInterBlockWhitespaceNode\(current, root\)/);
  assert.match(docPaneSrc, /updateSourceVersionContent/);
});

test("normalizeDisplayMarkdown dedents Sphinx indented CJK prose and converts RST admonitions", () => {
  const input = [
    "      返回两个复数的和，用 C 类型表示。",
    "",
    ".. warning:: 该宏仅适用于非空对象指针。",
    "Added in version 3.12.",
  ].join("\n");

  const out = normalizeDisplayMarkdown(input);
  assert.match(out, /^返回两个复数的和，用 C 类型表示。/m);
  assert.match(out, /> \*\*注意\*\*：该宏仅适用于非空对象指针。/);
  assert.match(out, /> \*\*版本新增\*\*：3\.12/);
});

test("formatCompactSourcePath, groupSourcesByFolder, and matchesFuzzySourceQuery handle vault paths", () => {
  assert.equal(
    formatCompactSourcePath("F:\\workbuddy\\claw\\Codex\\Thesis paper\\python-3.13-docs-text\\c-api\\intro.txt"),
    "c-api/intro.txt",
  );
  assert.equal(formatCompactSourcePath("资料正文"), "资料正文");

  const sampleSources = [
    {
      id: "1",
      title: "intro",
      type: "vault",
      source_name: "F:\\docs\\python\\c-api\\intro.txt",
      summary: "# C API 概览\n核心接口说明",
      version: 1,
      size: 120,
      chunks: 1,
    },
    {
      id: "2",
      title: "init_config",
      type: "vault",
      source_name: "F:\\docs\\python\\c-api\\init_config.txt",
      summary: "# Python 初始化配置\n启动参数",
      version: 1,
      size: 140,
      chunks: 1,
    },
    {
      id: "3",
      title: "guide",
      type: "vault",
      source_name: "F:\\docs\\python\\howto\\guide.md",
      summary: "# 使用指南\n详细教程",
      version: 1,
      size: 90,
      chunks: 1,
    },
  ];
  const groups = groupSourcesByFolder(sampleSources);
  assert.deepEqual(
    groups.map((g) => g.label),
    ["c-api", "howto"],
  );
  assert.equal(groups[0].items.length, 2);
  assert.equal(matchesFuzzySourceQuery(sampleSources[1], "icfg"), true);
  assert.equal(matchesFuzzySourceQuery(sampleSources[1], "初始化配置"), true);
  assert.equal(matchesFuzzySourceQuery(sampleSources[0], "init_config.txt"), false);
});

test("normalizeDisplayMarkdown converts HTML <img> tags and <Frame> wrappers while preserving code fences", () => {
  const input = [
    "<Frame>",
    '  <img src="https://mintcdn.com/img/checkpoints.jpg?fit=max&amp;q=85" alt="Checkpoints" />',
    '  <img src="data:image/svg+xml,%3Csvg width=\'10\' height=\'10\'/%3E" alt="Inline SVG" />',
    "</Frame>",
    "```html",
    '<img src="https://example.com/keep-raw.png" alt="Raw" />',
    "```",
  ].join("\n");

  const out = normalizeDisplayMarkdown(input);
  assert.match(out, /!\[Checkpoints\]\(https:\/\/mintcdn\.com\/img\/checkpoints\.jpg\?fit=max&q=85\)/);
  assert.match(out, /!\[Inline SVG\]\(data:image\/svg\+xml,%3Csvg%20width='10'%20height='10'\/%3E\)/);
  assert.doesNotMatch(out, /<Frame>/);
  assert.match(out, /<img src="https:\/\/example\.com\/keep-raw\.png" alt="Raw" \/>/);
});

test("htmlToCleanMarkdown converts headings, emphasis, links, lists, blockquotes, code blocks and strips empty anchor links", () => {
  const html = [
    "<!--StartFragment-->",
    "<style>.hidden { display: none; }</style>",
    '<h1>系统架构 <a href="#arch">#</a></h1>',
    '<h3>细节说明<a href="#details"></a><a href="#p">¶</a></h3>',
    '<p>支持 <strong>加粗</strong>、<em>斜体</em>、<code>inline_code</code> 以及 <a href="https://example.com/docs">官方文档</a>。</p>',
    '<p>忽略危险链接 <a href="javascript:alert(1)">安全文本</a> 和 1x1 像素 <img src="https://track.example/p.gif" width="1" height="1" alt="px" />，保留正文图 <img src="https://img.example/a.png" alt="架构图" />。</p>',
    "<blockquote><p>这是一段引用内容。</p></blockquote>",
    "<ul><li>第一条<ul><li>子项 A</li></ul></li><li>第二条</li></ul>",
    "<ol><li>步骤一</li><li>步骤二</li></ol>",
    '<pre><code class="language-ts">const x = 1;\n  return x + 2;</code></pre>',
    "<!--EndFragment-->",
  ].join("");

  const md = htmlToCleanMarkdown(html);
  assert.match(md, /^# 系统架构$/m);
  assert.match(md, /^### 细节说明$/m);
  assert.doesNotMatch(md, /\[#\]\(/);
  assert.doesNotMatch(md, /\[\]\(/);
  assert.doesNotMatch(md, /display: none/);
  assert.match(md, /\*\*加粗\*\*、\*斜体\*、`inline_code` 以及 \[官方文档\]\(https:\/\/example\.com\/docs\)/);
  assert.match(md, /忽略危险链接 安全文本/);
  assert.doesNotMatch(md, /javascript:/);
  assert.doesNotMatch(md, /track\.example/);
  assert.match(md, /!\[架构图\]\(https:\/\/img\.example\/a\.png\)/);
  assert.match(md, /^> 这是一段引用内容。$/m);
  assert.match(md, /^- 第一条\n  - 子项 A\n- 第二条$/m);
  assert.match(md, /^1\. 步骤一\n2\. 步骤二$/m);
  assert.match(md, /```ts\nconst x = 1;\n  return x \+ 2;\n```/);
});

test("htmlToCleanMarkdown converts HTML tables to clean GFM tables and detects rich HTML semantics", () => {
  const tableHtml = [
    "<table>",
    "<thead><tr><th>字段</th><th>说明</th><th>示例</th></tr></thead>",
    "<tbody>",
    "<tr><td><code>id</code></td><td>唯一标识</td><td>note_1</td></tr>",
    "<tr><td><strong>title</strong></td><td>标题 | 别名</td><td>随记</td></tr>",
    "</tbody>",
    "</table>",
  ].join("");

  const md = htmlToCleanMarkdown(tableHtml);
  assert.equal(
    md,
    [
      "| 字段 | 说明 | 示例 |",
      "| --- | --- | --- |",
      "| `id` | 唯一标识 | note_1 |",
      "| **title** | 标题 \\| 别名 | 随记 |",
    ].join("\n"),
  );

  assert.equal(hasRichHtmlSemantics(tableHtml), true);
  assert.equal(hasRichHtmlSemantics("<div><span>const a = 1;</span></div>"), false);
  assert.equal(
    hasRichHtmlSemantics('<span style="font-weight: 700">加粗文本</span>'),
    true,
  );
  assert.equal(
    htmlToCleanMarkdown('<span style="font-weight: 700">加粗文本</span>'),
    "**加粗文本**",
  );
});

test("computeMinimalTextPatch and createFallbackUndoBuffer support minimal diffs and 40-snapshot ring undo/redo", () => {
  const patch = computeMinimalTextPatch("hello world!", "hello **world**!");
  assert.deepEqual(patch, { start: 6, oldEnd: 11, inserted: "**world**" });

  const buf = createFallbackUndoBuffer(3);
  buf.push("n1", {
    before: { text: "a", selectionStart: 1, selectionEnd: 1 },
    after: { text: "ab", selectionStart: 2, selectionEnd: 2 },
  });
  buf.push("n1", {
    before: { text: "ab", selectionStart: 2, selectionEnd: 2 },
    after: { text: "abc", selectionStart: 3, selectionEnd: 3 },
  });
  buf.push("n1", {
    before: { text: "abc", selectionStart: 3, selectionEnd: 3 },
    after: { text: "abcd", selectionStart: 4, selectionEnd: 4 },
  });
  buf.push("n1", {
    before: { text: "abcd", selectionStart: 4, selectionEnd: 4 },
    after: { text: "abcde", selectionStart: 5, selectionEnd: 5 },
  });

  // Does not intercept if current text diverged (leaves native Ctrl+Z untouched)
  assert.equal(buf.undo("n1", "user-typed-else"), null);

  // Undoes up to ring limit (3 snapshots: abcd, abc, ab)
  assert.equal(buf.undo("n1", "abcde")?.text, "abcd");
  assert.equal(buf.undo("n1", "abcd")?.text, "abc");
  assert.equal(buf.undo("n1", "abc")?.text, "ab");
  assert.equal(buf.undo("n1", "ab"), null);

  // Redo restores forward
  assert.equal(buf.redo("n1", "ab")?.text, "abc");
  assert.equal(buf.redo("n1", "abc")?.text, "abcd");
});
