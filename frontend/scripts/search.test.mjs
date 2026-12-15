import test from "node:test";
import assert from "node:assert/strict";
import {
  highlightCleanSnippet,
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
