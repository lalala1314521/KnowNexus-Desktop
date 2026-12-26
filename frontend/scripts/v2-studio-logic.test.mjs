import test from "node:test";
import assert from "node:assert/strict";
import { buildCitationDeepLink, formatThreadCitationMarkdown } from "../src/v2/lib/readerViews.ts";
import {
  buildStudyHeatmap,
  classifyReadingFlow,
  matchesReadingFlow,
  parseInternalWorkspaceHref,
  resolveCompareCaptureForSource,
  splitCitationTokens,
  toLocalDateKey,
} from "../src/v2/lib/studioLogic.ts";
import {
  cleanCompareExcerpt,
  extractNoteTags,
  extractObjectEmbeds,
  formatCompareTableCell,
  formatObjectEmbed,
  formatTableObjectEmbed,
  hasMathSyntax,
  parseNoteTokens,
  remapAnnotationReferences,
} from "../src/v2/lib/noteSyntax.ts";
import { normalizeDisplayMarkdown } from "../src/v2/lib/markdownNormalize.ts";
import { cleanPlainSummary, extractSourceDisplayMeta } from "../src/v2/lib/format.ts";
import { sanitizeDetachedRoute } from "../src/v2/lib/desktopBridge.ts";
import {
  buildNestedTagTree,
  computeNoteMetrics,
  detectWikiLinkTrigger,
  extractMarkdownHeadings,
  locateClueParagraph,
  matchesTagPrefix,
  matchesTitleMention,
  normalizeTagPath,
  stripInlineTag,
} from "../src/v2/lib/tagTree.ts";

test("reading flow classification is mutually exclusive and sums to total", () => {
  const cases = [
    { readPct: 0, graphs: 0, notes: 0, expected: "inbox" },
    { readPct: 0, graphs: 1, notes: 0, expected: "settled" },
    { readPct: 0, graphs: 0, notes: 2, expected: "settled" },
    { readPct: 1, graphs: 0, notes: 0, expected: "reading" },
    { readPct: 48, graphs: 2, notes: 5, expected: "reading" },
    { readPct: 94, graphs: 1, notes: 1, expected: "reading" },
    { readPct: 95, graphs: 0, notes: 0, expected: "settled" },
    { readPct: 100, graphs: 3, notes: 4, expected: "settled" },
  ];

  let inbox = 0;
  let reading = 0;
  let settled = 0;

  for (const tc of cases) {
    assert.equal(classifyReadingFlow(tc.readPct, tc.graphs, tc.notes), tc.expected);
    const hits = ["inbox", "reading", "settled"].filter((bucket) =>
      matchesReadingFlow(bucket, tc.readPct, tc.graphs, tc.notes),
    );
    assert.deepEqual(hits, [tc.expected], "each source must match exactly one bucket");
    assert.equal(matchesReadingFlow("all", tc.readPct, tc.graphs, tc.notes), true);
    if (tc.expected === "inbox") inbox += 1;
    if (tc.expected === "reading") reading += 1;
    if (tc.expected === "settled") settled += 1;
  }

  assert.equal(inbox + reading + settled, cases.length);
});

test("splitCitationTokens handles single, grouped, and out-of-bounds citation markers", () => {
  assert.deepEqual(splitCitationTokens("参见定理 [1] 与推论 [2, 3] 和 [1、3]。", 3), [
    { kind: "text", value: "参见定理 " },
    { kind: "citations", indices: [0], raw: "[1]", offset: 5 },
    { kind: "text", value: " 与推论 " },
    { kind: "citations", indices: [1, 2], raw: "[2, 3]", offset: 13 },
    { kind: "text", value: " 和 " },
    { kind: "citations", indices: [0, 2], raw: "[1、3]", offset: 22 },
    { kind: "text", value: "。" },
  ]);

  assert.deepEqual(splitCitationTokens("数组下标 [0] 与越界 [4] 和部分越界 [1, 9] 保持原样。", 3), [
    { kind: "text", value: "数组下标 [0] 与越界 [4] 和部分越界 [1, 9] 保持原样。" },
  ]);

  assert.deepEqual(splitCitationTokens("正文 [1]", 0), [{ kind: "text", value: "正文 [1]" }]);
});

test("toLocalDateKey and buildStudyHeatmap align local calendar dates and streaks", () => {
  assert.equal(toLocalDateKey("2026-11-27"), "2026-11-27");
  assert.equal(toLocalDateKey(""), null);
  assert.equal(toLocalDateKey(null), null);

  const iso = "2026-11-26T23:30:00.000Z";
  const d = new Date(iso);
  const expectedLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  assert.equal(toLocalDateKey(iso), expectedLocal);

  const anchor = new Date(2026, 10, 27);
  const counts = new Map([
    ["2026-11-26", 4],
    ["2026-11-25", 2],
    ["2026-11-24", 1],
    ["2026-11-20", 5],
  ]);
  const res = buildStudyHeatmap(counts, anchor, 91);
  assert.equal(res.cells.length, 91);
  assert.equal(res.streak, 3);
  assert.equal(res.activeDays, 4);
  assert.equal(res.latestActiveDate, "2026-11-26");
});

test("parseNoteTokens extracts Capacities object embeds and Bear inline tags accurately", () => {
  const srcEmbed = formatObjectEmbed("source", "src-42", "Attention Is All You Need");
  assert.equal(srcEmbed, "[[source:src-42|Attention Is All You Need]]");

  const sample = `参考 ${srcEmbed} 中的 [[concept:c-9|自注意力机制]] #科研/NLP# 和 #论文精读#`;
  const tokens = parseNoteTokens(sample);
  assert.equal(tokens.filter((t) => t.type === "embed").length, 2);
  assert.deepEqual(extractNoteTags(sample), ["科研/NLP", "论文精读"]);
  assert.deepEqual(
    extractObjectEmbeds(sample).map((e) => ({ kind: e.kind, id: e.id, label: e.label })),
    [
      { kind: "source", id: "src-42", label: "Attention Is All You Need" },
      { kind: "concept", id: "c-9", label: "自注意力机制" },
    ],
  );

  // GFM table-escaped object embeds parse cleanly without leaking a trailing backslash into id
  const tableEmbed = formatTableObjectEmbed("source", "673ead937182436a", "Spring面试题");
  assert.equal(tableEmbed, "[[source:673ead937182436a\\|Spring面试题]]");
  const tableRow = `| 来源文档 | ${tableEmbed} | [[source:c94b3aea096446e7\\|Java集合面试题]] |`;
  assert.deepEqual(
    extractObjectEmbeds(tableRow).map((e) => ({ kind: e.kind, id: e.id, label: e.label })),
    [
      { kind: "source", id: "673ead937182436a", label: "Spring面试题" },
      { kind: "source", id: "c94b3aea096446e7", label: "Java集合面试题" },
    ],
  );

  // Legacy unescaped embeds inside GFM table rows are auto-escaped before remark-gfm rendering
  const legacyTable = [
    "| 来源文档 | [[source:s1|Spring面试题]] | [[source:s2|Java集合面试题]] |",
    "```md",
    "| raw | [[source:s3|CodeFence]] |",
    "```",
  ].join("\n");
  const normalizedTable = normalizeDisplayMarkdown(legacyTable);
  assert.ok(normalizedTable.includes("| 来源文档 | [[source:s1\\|Spring面试题]] | [[source:s2\\|Java集合面试题]] |"));
  assert.ok(normalizedTable.includes("| raw | [[source:s3|CodeFence]] |"));
});

test("cleanCompareExcerpt and formatCompareTableCell strip scraped anchor links and duplicate headings cleanly", () => {
  const scraped =
    "### 依赖注入了解吗？怎么实现依赖注入的？ [#](https://xiaolincoding.com/%E4%BE%9D%E8%B5%96%E6%B3%A8%E5%85%A5)\n\n" +
    "在传统编程中，当一个类需要使用另一个类的对象时，通常会在该类内部通过 `new` 关键字来创建依赖对象 | 耦合度高。";
  const cleaned = cleanCompareExcerpt(scraped, "依赖注入了解吗？怎么实现依赖注入的？", 200);
  assert.ok(cleaned.startsWith("【依赖注入了解吗？怎么实现依赖注入的？】在传统编程中"));
  assert.equal(cleaned.includes("xiaolincoding.com"), false);
  assert.equal(cleaned.includes("[]("), false);
  assert.equal(cleaned.includes("%E4%BE%9D"), false);

  const cell = formatCompareTableCell("概念 A | 概念 B\n[](https://example.com/%E6%B5%8B%E8%AF%95)", 80);
  assert.equal(cell.includes("https://"), false);
  assert.equal(cell.includes("\n"), false);
});

test("hasMathSyntax detects LaTeX expressions while ignoring code blocks and lone currency", () => {
  assert.equal(hasMathSyntax("能量方程 $E = mc^2$ 成立。"), true);
  assert.equal(hasMathSyntax("$$\n\\int_0^1 x^2 dx\n$$"), true);
  assert.equal(hasMathSyntax("Inline \\(a^2 + b^2 = c^2\\) works"), true);
  assert.equal(hasMathSyntax("Plain text costing $100 with no closing dollar"), false);
  assert.equal(hasMathSyntax("Code sample:\n```bash\necho $HOME $PATH\n```"), false);
  assert.equal(hasMathSyntax("Inline code `$x + y$` should not trigger KaTeX"), false);
});

test("remapAnnotationReferences reconciles optimistic tempIds across styles and LiquidText links", () => {
  const meta = {
    "hl-temp-1": { style: "wavy-underline", tags: ["核心"] },
    "hl-real-2": { style: "highlight", tags: [] },
  };
  const links = [
    { id: "l1", fromId: "hl-temp-1", toId: "hl-real-2", kind: "supports" },
    { id: "l2", fromId: "hl-real-2", toId: "hl-temp-1", kind: "causes" },
  ];

  const out = remapAnnotationReferences(meta, links, "hl-temp-1", "uuid-999");
  assert.equal(out.changed, true);
  assert.equal("hl-temp-1" in out.metaById, false);
  assert.deepEqual(out.metaById["uuid-999"], { style: "wavy-underline", tags: ["核心"] });
  assert.equal(out.links[0].fromId, "uuid-999");
  assert.equal(out.links[1].toId, "uuid-999");

  const noop = remapAnnotationReferences(out.metaById, out.links, "missing-id", "uuid-1000");
  assert.equal(noop.changed, false);
});

test("Bear nested tag tree builds deduplicated hierarchy and prefix-matches children", () => {
  assert.equal(normalizeTagPath(" #科研 / NLP / Attention# "), "科研/NLP/Attention");

  const tree = buildNestedTagTree([
    ["科研/NLP", "科研/NLP/Attention", "随笔"],
    ["科研/CV"],
    ["科研/NLP"],
  ]);

  assert.equal(tree[0].segment, "科研");
  assert.equal(tree[0].count, 3);
  assert.equal(tree[0].children[0].fullPath, "科研/NLP");
  assert.equal(tree[0].children[0].count, 2);
  assert.equal(tree[0].children[0].children[0].fullPath, "科研/NLP/Attention");
  assert.equal(tree[0].children[0].children[0].count, 1);

  assert.equal(matchesTagPrefix(["科研/NLP/Attention"], "科研"), true);
  assert.equal(matchesTagPrefix(["科研/NLP/Attention"], "科研/nlp"), true);
  assert.equal(matchesTagPrefix(["科研/NLP/Attention"], "科研/CV"), false);
});

test("Capacities [[ wiki-link trigger detects open queries and ignores closed or multiline spans", () => {
  assert.deepEqual(detectWikiLinkTrigger("参考 [[注意力", 8), {
    start: 3,
    end: 8,
    query: "注意力",
  });
  assert.deepEqual(detectWikiLinkTrigger("[[", 2), { start: 0, end: 2, query: "" });
  assert.equal(detectWikiLinkTrigger("已有 [[note:1|标题]] 后续", 20), null);
  assert.equal(detectWikiLinkTrigger("跨行 [[\n换行", 8), null);
  assert.equal(detectWikiLinkTrigger("普通文本", 4), null);
});

test("Bear Info Drawer extracts headings ignoring fenced code and computes reading metrics", () => {
  const md = [
    "# 一级标题",
    "第一段中文与 English words 混合。",
    "```md",
    "# 代码块内的假标题",
    "```",
    "## 二级小节",
    "第二段补充内容。",
  ].join("\n\n");

  const headings = extractMarkdownHeadings(md);
  assert.deepEqual(
    headings.map((h) => ({ level: h.level, text: h.text })),
    [
      { level: 1, text: "一级标题" },
      { level: 2, text: "二级小节" },
    ],
  );

  const metrics = computeNoteMetrics(md);
  assert.ok(metrics.chars > 20);
  assert.ok(metrics.words >= 15);
  assert.ok(metrics.paragraphs >= 3);
  assert.ok(metrics.readingMinutes >= 1);
  assert.deepEqual(computeNoteMetrics("   "), {
    chars: 0,
    words: 0,
    paragraphs: 0,
    readingMinutes: 0,
  });
});

test("matchesTitleMention prevents short Latin substring false positives and ignores embeds/tags", () => {
  assert.equal(matchesTitleMention("Explain the detail clearly", "AI"), false);
  assert.equal(matchesTitleMention("Explain the detail clearly", "ail"), false);
  assert.equal(matchesTitleMention("See Transformer architecture notes", "Transformer"), true);
  assert.equal(matchesTitleMention("[[source:1|Transformer]] #Transformer#", "Transformer"), false);
  assert.equal(matchesTitleMention("回顾自注意力机制原理", "自注意力"), true);
  assert.equal(matchesTitleMention("太短", "短"), false);

  assert.equal(
    stripInlineTag("正文内容 #科研/NLP# 以及 #随笔#\n    indented code", "科研/NLP"),
    "正文内容 以及 #随笔#\n    indented code",
  );
});

test("sanitizeDetachedRoute encodes raw non-ASCII without double-encoding percent sequences", () => {
  assert.equal(
    sanitizeDetachedRoute("/sources/a%3Ab?snippet=%E4%B8%AD%E6%96%87"),
    "/sources/a%3Ab?snippet=%E4%B8%AD%E6%96%87",
  );
  assert.equal(
    sanitizeDetachedRoute("/notes?tag=科研/NLP&q=100% pass"),
    "/notes?tag=%E7%A7%91%E7%A0%94/NLP&q=100%25%20pass",
  );
  // URLSearchParams encodes spaces as `+`; sanitizeDetachedRoute must normalize to `%20` for Rust route allowlist.
  const qs = new URLSearchParams({ version_id: "v1", snippet: "hello world clue" });
  const sanitized = sanitizeDetachedRoute(`/sources/src-1?${qs.toString()}`);
  assert.equal(sanitized, "/sources/src-1?version_id=v1&snippet=hello%20world%20clue");
  assert.match(sanitized, /^[A-Za-z0-9/_\-.?&=%]+$/);
  assert.equal(sanitizeDetachedRoute("sources/1"), "/sources/1");
});

test("locateClueParagraph handles fenced code blocks, Markdown syntax, and duplicate prefixes", () => {
  const doc = [
    "第一段背景介绍：实验结果表明在低维线性模型下存在明显的欠拟合问题，但这里讨论的是旧方法。",
    "```python\ndef demo():\n    x = 1\n\n    return x\n```",
    "第二段核心机制：**贝叶斯预测分布**通过对 [参数后验积分](https://example.com) 自动惩罚高复杂度模型，从而消除过拟合。",
    "第三段补充结论：实验结果表明在低维线性模型下存在明显的欠拟合问题，而深层网络出现二次下降。",
  ].join("\n\n");

  // Matches across inline bold/link Markdown syntax and keeps fenced code block intact in `before`.
  const hit = locateClueParagraph(doc, ["贝叶斯预测分布通过对参数后验积分自动惩罚高复杂度模型"]);
  assert.ok(hit);
  assert.match(hit.before, /```python[\s\S]*return x\n```/);
  assert.match(hit.match, /第二段核心机制/);
  assert.match(hit.after, /第三段补充结论/);

  // Scores full quote match higher than an earlier paragraph sharing the same 28-char boilerplate prefix.
  const dupHit = locateClueParagraph(doc, [
    "实验结果表明在低维线性模型下存在明显的欠拟合问题，而深层网络出现二次下降。",
  ]);
  assert.ok(dupHit);
  assert.match(dupHit.match, /第三段补充结论/);

  assert.equal(locateClueParagraph(doc, ["完全不存在的句子"]), null);
});

test("cleanPlainSummary strips markdown images, truncated CDN URLs, anchor links, embeds, HTML, and formatting", () => {
  // Real-world scraped heading + truncated CDN image URL
  assert.equal(
    cleanPlainSummary("# Java虚拟机面试题 ![](https://cdn.xiaolincoding.com//pic..."),
    "Java虚拟机面试题",
  );
  // Complete image + empty anchor link + regular link + wikilink embed + HTML + emphasis + table pipes
  const noisy =
    "![架构图](https://cdn.example.com/a(1).png) ## [#](https://example.com#sec) " +
    "[Spring Boot](https://spring.io) 与 [[source:src-1|JVM 调优指南]]、[[concept:c-2\\|双亲委派]] " +
    "<span>核心</span> **原理** `code_var` > 引用 | 列一 | 列二\n```java\nint x = 1;\n```";
  const cleaned = cleanPlainSummary(noisy);
  assert.equal(cleaned.includes("http"), false);
  assert.equal(cleaned.includes("!["), false);
  assert.equal(cleaned.includes("<span>"), false);
  assert.equal(cleaned.includes("[[source:"), false);
  assert.equal(cleaned.includes("**"), false);
  assert.equal(cleaned.includes("```"), false);
  assert.ok(cleaned.includes("Spring Boot"));
  assert.ok(cleaned.includes("JVM 调优指南"));
  assert.ok(cleaned.includes("双亲委派"));
  assert.ok(cleaned.includes("code_var"));

  // Truncation respects maxLen cleanly with ellipsis
  assert.equal(cleanPlainSummary("一二三四五六七八九十", 6), "一二三四五…");
  assert.equal(cleanPlainSummary(null), "");

  // extractSourceDisplayMeta strips duplicate heading + truncated image cleanly
  const meta = extractSourceDisplayMeta({
    type: "md",
    title: "Java虚拟机面试题",
    source_name: "docs/jvm.md",
    summary: "# Java虚拟机面试题 ![](https://cdn.xiaolincoding.com//pic... 内存模型与垃圾回收机制详解",
  });
  assert.equal(meta.displayTitle, "Java虚拟机面试题");
  assert.equal(meta.excerpt, "内存模型与垃圾回收机制详解");
});

test("archived citations keep board and concept routes, but never reuse unverified offsets", () => {
  const ref = { title: "来源", sourceId: "src", versionId: "v1", start: 0, end: 3, snippet: "abc" };
  assert.equal(buildCitationDeepLink({ ...ref, graphId: "g", nodeId: "n" }), "/knowledge?graph=g&focus=n");
  assert.equal(buildCitationDeepLink({ title: "星图", conceptId: "c&1" }), "/galaxy?concept=c%261");
  assert.equal(buildCitationDeepLink({ ...ref, versionId: undefined }), "/sources/src");
  assert.equal(buildCitationDeepLink({ ...ref, locatorStatus: "unverified" }), "/sources/src?version_id=v1");
  assert.equal(buildCitationDeepLink({ ...ref, start: undefined, end: undefined,
    locatorKind: "source_annotation", snippet: "批注 — 原文" }), "/sources/src?version_id=v1");
});

test("formatThreadCitationMarkdown preserves clickable internal/external links without fabricating ungrounded coords", () => {
  const internalLink = buildCitationDeepLink({
    title: "Spring面试题",
    sourceId: "src_1",
    versionId: "ver_2",
    chunkId: "c12",
    start: 100,
    end: 180,
    snippet: "IoC 容器通过依赖注入解耦对象创建",
  });
  assert.equal(
    internalLink,
    "/sources/src_1?version_id=ver_2&chunk=c12&start=100&end=180&snippet=IoC+%E5%AE%B9%E5%99%A8%E9%80%9A%E8%BF%87%E4%BE%9D%E8%B5%96%E6%B3%A8%E5%85%A5%E8%A7%A3%E8%80%A6%E5%AF%B9%E8%B1%A1%E5%88%9B%E5%BB%BA",
  );
  const mdLine = formatThreadCitationMarkdown(
    {
      title: "Spring[核心]",
      locator: "片段 12",
      sourceId: "src_1",
      versionId: "ver_2",
      start: 100,
      end: 180,
    },
    0,
    "Spring[核心]",
  );
  assert.equal(
    mdLine,
    "- [1] [Spring\\[核心\\]（片段 12）](/sources/src_1?version_id=ver_2&start=100&end=180)",
  );

  // External link preserved safely; ungrounded citation remains plain text (no fake coordinates).
  assert.equal(
    formatThreadCitationMarkdown(
      { title: "官方文档", external: true, url: "https://example.com/docs(v1)" },
      1,
      "官方文档",
    ),
    "- [2] [官方文档](https://example.com/docs%28v1%29)",
  );
  assert.equal(
    formatThreadCitationMarkdown({ title: "未绑定来源", locator: "摘录" }, 2, "未绑定来源"),
    "- [3] 未绑定来源（摘录）",
  );

  // parseInternalWorkspaceHref allows canonical internal routes and rejects unsafe protocols.
  assert.equal(parseInternalWorkspaceHref("/sources/src_1?version_id=v2&start=10"), "/sources/src_1?version_id=v2&start=10");
  assert.equal(parseInternalWorkspaceHref("#/knowledge?graph=g1&focus=n2"), "/knowledge?graph=g1&focus=n2");
  assert.equal(parseInternalWorkspaceHref("https://example.com"), null);
  assert.equal(parseInternalWorkspaceHref("javascript:alert(1)"), null);
  assert.equal(parseInternalWorkspaceHref("//evil.example/sources/1"), null);
});

test("resolveCompareCaptureForSource binds excerpts to sourceId across swaps and document switches", () => {
  const captures = {
    srcA: { sourceId: "srcA", versionId: "v1", title: "文档 A", text: "A 的核心观点" },
    srcB: { sourceId: "srcB", versionId: "v2", title: "文档 B", text: "B 的对照观点" },
  };
  // Before swap: left=srcA, right=srcB
  assert.equal(resolveCompareCaptureForSource(captures, "srcA")?.title, "文档 A");
  assert.equal(resolveCompareCaptureForSource(captures, "srcB")?.title, "文档 B");
  // After swap: left=srcB, right=srcA -> attribution follows each source cleanly
  assert.equal(resolveCompareCaptureForSource(captures, "srcB")?.text, "B 的对照观点");
  assert.equal(resolveCompareCaptureForSource(captures, "srcA")?.text, "A 的核心观点");
  // Switching right pane to uncaptured srcC yields null instead of leaking srcB's excerpt
  assert.equal(resolveCompareCaptureForSource(captures, "srcC"), null);
  assert.equal(resolveCompareCaptureForSource(captures, "srcA", "v1")?.text, "A 的核心观点");
  assert.equal(resolveCompareCaptureForSource(captures, "srcA", "v2"), null);
});
