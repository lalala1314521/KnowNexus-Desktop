import test from "node:test";
import assert from "node:assert/strict";
import {
  computeNextSearchOffset,
  computeRemainingSearchCount,
  countSearchResponseItems,
  highlightCleanSnippet,
  mergeSearchPages,
  normalizeSearchTypes,
  searchItemHref,
  sliceSnippetRanges,
} from "../src/v2/features/search/searchUtils.ts";
import { cleanPlainSummary } from "../src/v2/lib/format.ts";

test("sliceSnippetRanges produces exact highlighted segments and safely clamps malformed/overlapping ranges", () => {
  const segs = sliceSnippetRanges("Hello World Hello", [
    [0, 5],
    [12, 17],
  ]);
  assert.deepEqual(segs, [
    { text: "Hello", highlighted: true },
    { text: " World ", highlighted: false },
    { text: "Hello", highlighted: true },
  ]);

  // Overlapping + out-of-bounds + empty ranges never throw or duplicate characters.
  const messy = sliceSnippetRanges("知识脉络检索", [
    [-5, 3],
    [2, 5],
    [5, 5],
    [10, 20],
  ]);
  assert.equal(messy.map((s) => s.text).join(""), "知识脉络检索");
  assert.deepEqual(messy, [
    { text: "知识脉络检", highlighted: true },
    { text: "索", highlighted: false },
  ]);
});

test("sliceSnippetRanges treats HTML-like text purely as plain text (no XSS injection)", () => {
  const payload = '<img src=x onerror=alert(1)> 检索命中';
  const segs = sliceSnippetRanges(payload, [[0, 28]]);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].highlighted, true);
  assert.equal(segs[0].text, "<img src=x onerror=alert(1)>");
  assert.equal(segs[1].text, " 检索命中");
});

test("searchItemHref builds canonical deep links for all 5 entity types", () => {
  assert.equal(
    searchItemHref("source", {
      id: "src_1",
      title: "论文",
      subtitle: "PDF",
      score: 1,
      updated_at: null,
      snippets: [
        { text: "命中片段", ranges: [[0, 2]], version_id: "ver_2", chunk_id: "c9", start: 10, end: 30 },
      ],
    }),
    "/sources/src_1?version_id=ver_2&chunk=c9&start=10&end=30&snippet=%E5%91%BD%E4%B8%AD%E7%89%87%E6%AE%B5",
  );
  assert.equal(
    searchItemHref("note", { id: "n1", title: "随记", subtitle: "", score: 1, updated_at: null, snippets: [] }),
    "/notes?id=n1",
  );
  assert.equal(
    searchItemHref("graph", { id: "g1", title: "白板", subtitle: "", score: 1, updated_at: null, snippets: [] }),
    "/knowledge?graph=g1",
  );
  assert.equal(
    searchItemHref("space", { id: "sp_1", title: "课题", subtitle: "", score: 1, updated_at: null, snippets: [] }),
    "/sources?space=sp_1",
  );
});

test("normalizeSearchTypes orders valid types canonically and drops invalid values", () => {
  assert.deepEqual(normalizeSearchTypes("space,invalid,source,note,source"), ["source", "note", "space"]);
  assert.deepEqual(normalizeSearchTypes(""), []);
});

test("highlightCleanSnippet strips raw Markdown noise while preserving matched highlights", () => {
  const raw = "# Spring 面试题 - **AOP 代理** [Spring面试题](https://xiaolincoding.com/interview/spring) ![img](https://cdn.example/a.png";
  const segs = highlightCleanSnippet(
    cleanPlainSummary(raw, 220),
    raw,
    [[2, 8]],
    "Spring",
    cleanPlainSummary,
  );
  const joined = segs.map((s) => s.text).join("");
  assert.doesNotMatch(joined, /#|!\[|https?:\/\/|\*\*/);
  assert.ok(segs.some((s) => s.highlighted && s.text.toLowerCase() === "spring"));
});

test("cleanPlainSummary strips truncated percent-encoded URLs, trailing hashes, callouts, escapes, and duplicate sentences", () => {
  const truncatedUrlSnippet =
    "BB%8B%E7%BB%8D%E4%B8%80%E4%B8%8B) Spring AOP 核心机制说明 [!NOTE] 使用 get\\_tuple 解析参数 ###";
  const cleaned = cleanPlainSummary(truncatedUrlSnippet, 220);
  assert.equal(cleaned.includes("BB%8B"), false);
  assert.equal(cleaned.includes("%E7%BB"), false);
  assert.equal(cleaned.includes("[!NOTE]"), false);
  assert.equal(cleaned.includes("###"), false);
  assert.equal(cleaned.includes("get\\_tuple"), false);
  assert.ok(cleaned.startsWith("Spring AOP 核心机制说明"));
  assert.ok(cleaned.includes("get_tuple"));

  // Truncated CDN asset tail + trailing hashes without space + C# preserved
  const assetAndHash = "cdn.xiaolincoding.com//pic/arch.png) C# 性能提升 100% 核心说明###";
  const cleanedAsset = cleanPlainSummary(assetAndHash);
  assert.equal(cleanedAsset.includes("cdn.xiaolincoding.com"), false);
  assert.equal(cleanedAsset.includes(".png)"), false);
  assert.equal(cleanedAsset.includes("###"), false);
  assert.equal(cleanedAsset, "C# 性能提升 100% 核心说明");

  // Adjacent duplicate sentences and space-separated repeated heading phrases are collapsed
  assert.equal(
    cleanPlainSummary("依赖注入了解吗？依赖注入了解吗？ 在传统编程中通过构造器注入。在传统编程中通过构造器注入。"),
    "依赖注入了解吗？ 在传统编程中通过构造器注入。",
  );

  // Truncated and nested wiki-link tokens (e.g. Trash note previews cut mid-token)
  const truncatedWiki = cleanPlainSummary(
    "[[source:38fce7aa1328455a|bytes]] [[[[source:38fce7aa1328455a|bytes]] [[concept:abc123",
  );
  assert.equal(truncatedWiki.includes("[["), false);
  assert.equal(truncatedWiki.includes("concept:"), false);
  assert.ok(truncatedWiki.includes("bytes"));
  assert.equal(
    cleanPlainSummary("Spring AOP 核心原理 Spring AOP 核心原理 详细介绍"),
    "Spring AOP 核心原理 详细介绍",
  );

  // highlightCleanSnippet preserves highlights accurately on noisy snippets
  const segs = highlightCleanSnippet(
    cleanPlainSummary(truncatedUrlSnippet, 220),
    truncatedUrlSnippet,
    [[34, 44]],
    "Spring AOP",
    cleanPlainSummary,
  );
  const joined = segs.map((s) => s.text).join("");
  assert.doesNotMatch(joined, /BB%8B|\[!NOTE\]|###|get\\_tuple/);
  assert.ok(segs.some((s) => s.highlighted && s.text.toLowerCase() === "spring aop"));
});

test("search pagination helpers compute next offsets, remaining counts, and deduplicated merged pages", () => {
  const makeItem = (id) => ({
    id,
    title: `资料 ${id}`,
    subtitle: "MD",
    score: 1,
    updated_at: null,
    snippets: [],
  });

  const page1 = {
    query: "Spring",
    took_ms: 14,
    total: 29,
    counts: { source: 25, note: 4, annotation: 0, graph: 0, space: 0 },
    degraded: false,
    scan_mode: "fts",
    indexing_count: 0,
    groups: [
      { type: "source", items: Array.from({ length: 16 }, (_, i) => makeItem(`s${i}`)) },
      { type: "note", items: Array.from({ length: 4 }, (_, i) => makeItem(`n${i}`)) },
    ],
  };

  assert.equal(countSearchResponseItems(page1), 20);
  assert.equal(computeNextSearchOffset(page1, 0), 20);
  assert.equal(computeRemainingSearchCount(page1.total, 20), 9);

  // Page 2 includes 1 overlapping id (s15) to verify deduplication + remaining 9 items
  const page2 = {
    query: "Spring",
    took_ms: 9,
    total: 29,
    counts: { source: 25, note: 4, annotation: 0, graph: 0, space: 0 },
    degraded: false,
    scan_mode: "fts",
    indexing_count: 0,
    groups: [
      {
        type: "source",
        items: [makeItem("s15"), ...Array.from({ length: 9 }, (_, i) => makeItem(`s${16 + i}`))],
      },
      { type: "note", items: [] },
    ],
  };

  assert.equal(computeNextSearchOffset(page2, 20), undefined);
  assert.equal(computeNextSearchOffset({ ...page2, groups: [{ type: "source", items: [] }] }, 20), undefined);

  const merged = mergeSearchPages([page1, page2]);
  assert.ok(merged);
  assert.equal(merged.total, 29);
  assert.equal(merged.took_ms, 14);
  assert.deepEqual(
    merged.groups.map((g) => [g.type, g.items.length]),
    [
      ["source", 25],
      ["note", 4],
    ],
  );
  assert.equal(computeRemainingSearchCount(merged.total, countSearchResponseItems(merged)), 0);
});
