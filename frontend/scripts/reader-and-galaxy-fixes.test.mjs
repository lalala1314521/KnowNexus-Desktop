import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import Graph from "graphology";
import { actionBoardHref } from "../src/v2/lib/navigation.ts";
import { refreshGalaxyViews } from "../src/v2/lib/galaxySync.ts";
import { canApplyMerge, evidenceLocator, reviewActions, reviewStatus } from "../src/v2/features/galaxy/curationRules.ts";
import { sourceLocatorHref } from "../src/v2/features/search/searchUtils.ts";
import {
  inspectReaderVersionState,
  readerIndexState,
  resolveReaderVersion,
} from "../src/v2/lib/sourceRevision.ts";
import {
  selectedQuoteStart,
  citationDocument, citationView, comparisonItems, matchingPosition, originHref, readTarget, readerHref, shouldEnsureSourceAskSession, withReaderTarget,
} from "../src/v2/lib/readerViews.ts";

test("伴读划词用相邻原文定位第二处同句，按 Unicode 字符计数，歧义时不猜", () => {
  const text = "📝甲：写入。乙：写入。";
  assert.equal(selectedQuoteStart(text, "写入", "乙：", "。"), 8);
  assert.equal(selectedQuoteStart(text, "写入", "：", "。"), null);
  assert.equal(selectedQuoteStart(text, "写入", "", ""), null);
  assert.equal(selectedQuoteStart(text, "写入", "丙：", "。"), null);
  assert.equal(selectedQuoteStart(text, "甲：", "", ""), 1);
  const pane = readFileSync(new URL("../src/v2/features/workspace/DocumentPane.tsx", import.meta.url), "utf8");
  assert.match(pane, /onAskSelection\(q, activeVersionId,\s+selectedQuoteStart\(/);
});

test("Sigma zoom cannot invalidate every node and edge through a function-valued style predicate", () => {
  const source = readFileSync(new URL("../src/v2/features/galaxy/GalaxySigmaCanvas.tsx", import.meta.url), "utf8");
  const rules = source.match(/styles:\s*\{([\s\S]+?)\n\s*settings:/)?.[1];
  assert.ok(rules, "check Sigma style dependencies when moving renderer initialization");
  // In Sigma v4 a generic predicate implicitly depends on camera state, including isZooming.
  assert.doesNotMatch(rules, /\bwhen\s*:/);
  assert.match(rules, /whenState:\s*"muted"/);
  const selection = source.slice(source.indexOf("applySelectionDelta(renderer,"), source.indexOf("}, [", source.indexOf("applySelectionDelta(renderer,")));
  assert.match(selection, /renderer\.setNodesState/);
  assert.match(selection, /renderer\.setEdgesState/);
  assert.doesNotMatch(selection, /updateEach(Node|Edge)Attributes/);
  assert.match(rules, /matchState:\s*"status"/);
});

test("action history returns to the recorded board without selecting a newer graph", () => {
  const target = { graph_id: "source-board:a#1", source_id: "a#1", source_version_id: "v+1" };
  const url = new URL(actionBoardHref(target), "https://local.invalid");
  assert.equal(decodeURIComponent(url.pathname), "/sources/a#1");
  assert.equal(url.searchParams.get("board_id"), target.graph_id);
  assert.equal(url.searchParams.get("version_id"), target.source_version_id);
  assert.equal(actionBoardHref({ ...target, source_id: "unrelated" }), null);
  assert.equal(actionBoardHref({ ...target, source_version_id: null }), null);
  assert.equal(actionBoardHref({ ...target, graph_id: null }), null);
  assert.equal(actionBoardHref({ ...target, graph_id: "g#2" }), "/knowledge?graph=g%232");
});

test("galaxy changes invalidate the snapshot and derived views without reading expired token queries", async () => {
  const keys = [];
  await refreshGalaxyViews({ invalidateQueries: async ({ queryKey }) => keys.push(queryKey[0]) });
  for (const key of ["galaxy", "graph", "graphs", "conceptDetail", "conceptReviews", "askScopePreview"]) {
    assert.equal(keys.filter((k) => k === key).length, 1);
  }
  assert.ok(!keys.includes("mergePreview") && !keys.includes("galaxyEvidence"));
});

test("comparison binds each side's version, chunk, zero offset and Unicode snippet through a complete swap", () => {
  const left = { sourceId: "左#1", versionId: "v+1", locator: { chunkId: "a&b", start: 0, end: 3, snippet: "甲🪐乙" } };
  const right = { sourceId: "右&2", versionId: "v#4", locator: { chunkId: "c=d", start: 9, end: 12, snippet: "丙+丁" } };
  for (const [a, b] of [[left, right], [right, left]]) {
    const url = new URL(readerHref(a, b), "https://local.invalid");
    assert.equal(decodeURIComponent(url.pathname.split("/").at(-1)), a.sourceId);
    assert.equal(url.searchParams.get("compare"), b.sourceId);
    assert.equal(url.searchParams.get("compare_version_id"), b.versionId);
    assert.deepEqual(readTarget(a.sourceId, url.searchParams, "left"), a);
    assert.deepEqual(readTarget(b.sourceId, url.searchParams, "right"), b);
  }
});

test("replacement and closing discard all comparison coordinates but preserve left context", () => {
  const q = new URLSearchParams("version_id=v1&thread=t&chunk=l&compare=s&compare_version_id=r&compare_chunk=c&compare_start=0&compare_end=3&compare_snippet=abc");
  assert.equal(withReaderTarget(q, "right", null).toString(), "version_id=v1&thread=t&chunk=l");
  assert.equal(withReaderTarget(q, "right", { sourceId: "new" }).toString(), "version_id=v1&thread=t&chunk=l&compare=new");
  const changed = withReaderTarget(q, "left", { sourceId: "l", versionId: "v2" });
  assert.equal(changed.has("chunk"), false);
  assert.equal(changed.get("compare_version_id"), "r");
  assert.equal(q.get("chunk"), "l");
  assert.equal(readerHref({ sourceId: "s" }, { sourceId: "s", versionId: "r" }), "/sources/s");
});

test("partial, negative, inverted and unsafe ranges do not turn into zero or bogus locators", () => {
  for (const pair of ["start=4", "start=-1&end=2", "start=&end=1", "start=2&end=1", "start=1&end=9007199254740993"]) {
    assert.equal(readTarget("s", new URLSearchParams(pair), "left").locator, null);
  }
});

test("only versioned source evidence enters the picker and preserves original citation indices", () => {
  const a = { sourceId: "a", versionId: "v1", snippet: "甲", start: 0, end: 1 };
  const b = { ...a, sourceId: "b", chunkId: "b1" };
  const missing = { ...a, versionId: undefined };
  const unsafe = { ...a, locatorStatus: "unverified" };
  const node = { ...b, nodeId: "n", graphId: "g", conceptId: "c" };
  assert.deepEqual(comparisonItems([missing, a, unsafe, node, b, a]).map(x => x.index), [1, 4, 5]);
  assert.equal(citationDocument(missing).locator, undefined);
  assert.equal(citationDocument(unsafe).locator, undefined);
  assert.equal(citationDocument(a).locator.start, 0);
  assert.deepEqual(citationView(node), { kind: "board", graph: "g", focus: "n" });
  const graph = { ...a, graphId: "g", locatorKind: "graph" };
  assert.equal(citationView(graph).kind, "board");
  assert.equal(comparisonItems([graph]).length, 0);
  const chunk = { ...graph, locatorKind: "source_version_chunk", locatorStatus: "exact" };
  assert.equal(citationView(chunk).kind, "reader");
  assert.equal(comparisonItems([chunk]).length, 1);
  assert.equal(citationView({ conceptId: "c" }).kind, "concept");
  assert.equal(citationView({ snippet: "/galaxy?concept=c" }), null);
  assert.equal(citationView({ external: true, url: "file:///private" }), null);
});

test("PDF page and top-of-document restoration are bound to one exact source version", () => {
  const point = { sourceId: "p", versionId: "v1", pdfPage: 3 };
  assert.equal(matchingPosition(point, "p", "v1").pdfPage, 3);
  assert.equal(matchingPosition(point, "p", "v2"), undefined);
  assert.equal(matchingPosition(point, "x", "v1"), undefined);
  assert.equal(matchingPosition(point, "p", ""), undefined);
  assert.equal(matchingPosition({ sourceId: "p", versionId: "v1", ratio: 0 }, "p", "v1").ratio, 0);
});

test("return restores both version IDs and thread without replaying question or citation", () => {
  const left = { sourceId: "l", versionId: "v1", ratio: 0 };
  const right = { sourceId: "r", versionId: "v2", ratio: 0.8 };
  const origin = { mode: "source", left, right, threadId: "t&question=q" };
  assert.equal(originHref(origin), "/sources/l?version_id=v1&compare=r&compare_version_id=v2&thread=t%26question%3Dq");
  assert.equal(originHref({ ...origin, mode: "ask" }), "/ask?thread=t%26question%3Dq");
});

test("galaxy evidence preserves the exact version, chunk, zero start and Unicode quote", () => {
  const item = {
    locator_status: "exact", source_id: "s#42", source_version_id: "v+1", chunk_id: "c&1",
    quote: "甲🪐乙", start: 0, end: 3,
  };
  const locator = evidenceLocator(item);
  const href = new URL(sourceLocatorHref(item.source_id, locator), "http://localhost");
  assert.equal(href.pathname, "/sources/s%2342");
  assert.deepEqual(Object.fromEntries(href.searchParams), {
    version_id: "v+1", chunk: "c&1", start: "0", end: "3", snippet: item.quote,
  });
  for (const invalid of [{ locator_status: "approximate" }, { source_version_id: "" }, { chunk_id: "" },
    { start: -1 }, { end: 0 }, { end: Number.NaN }, { quote: "" }]) {
    assert.equal(evidenceLocator({ ...item, ...invalid }), null);
  }
});

test("galaxy merge only enables a ready collision-free preview of the selected ordered pair", () => {
  const pair = { winner_id: "a", loser_id: "b", snapshot_token: "signed" };
  const plan = { winner: { id: "a" }, loser: { id: "b" }, ready: true,
    preview_token: "1".repeat(64), effects: { link_collisions: [] } };
  assert.equal(canApplyMerge(pair, plan), true);
  for (const invalid of [{ winner_id: "b" }, { winner_id: "b", loser_id: "a" },
    { loser_id: "c" }, { snapshot_token: "" }]) {
    assert.equal(canApplyMerge({ ...pair, ...invalid }, plan), false);
  }
  for (const invalid of [{ ready: false }, { preview_token: "old" }, { effects: { link_collisions: [{}] } }]) {
    assert.equal(canApplyMerge(pair, { ...plan, ...invalid }), false);
  }
});

test("rejected links return to review first and unrecognized legacy states remain read-only", () => {
  assert.deepEqual(reviewActions.rejected, ["pending"]);
  assert.deepEqual(reviewActions.pending, ["confirmed", "rejected"]);
  assert.deepEqual(reviewActions.confirmed, ["pending", "rejected"]);
  for (const status of Object.keys(reviewActions)) assert.equal(reviewStatus(status), status);
  for (const status of [null, "awaiting-review", "constructor", ""]) assert.equal(reviewStatus(status), null);
});

test("explicit references and unsaved drafts stay pinned across version refresh", () => {
  const source = { current_version_id: "v2", versions: [{ id: "v3" }, { id: "v2" }] };
  assert.equal(resolveReaderVersion(source), "v2");
  assert.equal(resolveReaderVersion(source, "v1"), "v1");
  assert.equal(resolveReaderVersion(source, "v2", "v1"), "v1");
  assert.equal(resolveReaderVersion(undefined, "missing"), "missing");
});

test("inspectReaderVersionState distinguishes latest, valid historical, and missing citation without substituting latest", () => {
  const source = {
    current_version_id: "v2",
    versions: [
      { id: "v2", version_number: 2, captured_at: "2026-12-18T08:00:00Z" },
      { id: "v1", version_number: 1, captured_at: "2026-12-10T08:00:00Z" },
    ],
  };

  // Default latest version
  const latest = inspectReaderVersionState(source);
  assert.equal(latest.effectiveVersionId, "v2");
  assert.equal(latest.isHistorical, false);
  assert.equal(latest.requestedMissing, false);

  // Explicit valid historical version
  const old = inspectReaderVersionState(source, "v1");
  assert.equal(old.effectiveVersionId, "v1");
  assert.equal(old.isHistorical, true);
  assert.equal(old.requestedMissing, false);
  assert.equal(old.activeVersion?.version_number, 1);
  assert.equal(old.latestVersion?.version_number, 2);

  // Missing citation version falls back explicitly to available version without silent failure
  const missing = inspectReaderVersionState(source, "deleted-v0");
  assert.equal(missing.effectiveVersionId, "");
  assert.equal(missing.activeVersion, undefined);
  assert.equal(missing.latestVersionId, "v2");
  assert.equal(inspectReaderVersionState({ versions: [] }, "gone").requestedMissing, true);
  assert.equal(missing.requestedMissing, true);
  assert.equal(missing.isHistorical, false);
  assert.equal(missing.requestedVersionId, "deleted-v0");

  // Unloaded detail stays pinned to requested id without falsely flagging missing
  const unloaded = inspectReaderVersionState(undefined, "v1");
  assert.equal(unloaded.effectiveVersionId, "v1");
  assert.equal(unloaded.requestedMissing, false);
  assert.equal(unloaded.isHistorical, false);
});

test("reader distinguishes persisted text, verified lexical fallback and semantic readiness", () => {
  const ready = { status: "ready", active_matches_current: true, semantic_available: true };
  assert.equal(readerIndexState(ready).complete, true);
  assert.equal(readerIndexState({ ...ready, semantic_available: false }).label, "全文可检索");
  assert.equal(readerIndexState({ ...ready, status: "failed" }).label, "沿用同版索引");
  assert.equal(readerIndexState({ ...ready, active_matches_current: false }).label, "索引需重建");
  assert.equal(readerIndexState({ status: "pending" }).complete, false);
  const lexical = { ...ready, semantic_available: false };
  const changed = readerIndexState({ ...lexical, semantic_status: "needs_rebuild" });
  assert.equal(changed.label, "语义索引需重建");
  assert.match(changed.description, /全文检索仍可用/);
  assert.equal(changed.complete, false);
  assert.match(readerIndexState({ ...lexical, semantic_status: "pending" }).description, /尚待核验/);
});
import {
  cleanCitationPreview,
  selectDefaultAskSession,
} from "../src/v2/lib/citationPreview.ts";
import {
  applyLayout,
  assignComponentAwareGalaxyLayout,
  computeLayout,
  layoutInput,
  consolidateGalaxyCommunities,
  shouldUseBackendDomains,
  selectCoreIds,
} from "../src/v2/features/galaxy/galaxyLayout.ts";
import {
  applySelectionDelta, displayRelations, emptySelection, frameNodes, neighborhood,
  overviewEdges, pathSelection, replaySelection, needsCurvedEdges, edgeVisibility, labelStateDelta,
} from "../src/v2/features/galaxy/galaxyInteraction.ts";

test("dense visibility only rebinds detail edges on effective zoom or mask transitions", () => {
  const graph = new Graph({ type: "directed", multi: true });
  for (const id of ["a", "b", "c"]) graph.addNode(id);
  graph.addEdgeWithKey("hub", "a", "b", { overview: true });
  graph.addEdgeWithKey("side", "b", "c", { overview: false });
  assert.equal(needsCurvedEdges(graph), false);
  const view = edgeVisibility(graph);
  assert.deepEqual(view.background, ["hub"]);
  assert.equal(view.update(0.42, false), null);
  assert.equal(view.update(0.2, true), null);
  assert.deepEqual(view.update(0.2, false), { keys: ["side"], visible: true });
  assert.equal(view.update(0.1, false), null);
  assert.deepEqual(view.update(0.1, true), { keys: ["side"], visible: false });
  assert.equal(view.update(1, false), null);
  graph.addEdgeWithKey("back", "b", "a");
  assert.equal(needsCurvedEdges(graph), true);
  graph.dropEdge("back");
  graph.addEdgeWithKey("mixed", "a", "b");
  assert.equal(needsCurvedEdges(graph), true);
});

test("focused labels update by difference and restore the full group on transitions", () => {
  const idle = emptySelection();
  const focus = { ...emptySelection(), active: true, nodes: new Set(["a", "b"]) };
  const next = { ...focus, nodes: new Set(["b", "c"]) };
  const group = { ...focus, nodes: new Set(Array.from({ length: 13 }, (_, i) => String(i))) };
  const never = () => assert.fail("must not scan every node");
  assert.deepEqual(labelStateDelta(idle, focus, never), [{ keys: ["a", "b"], dimmed: false, fewActive: true }]);
  assert.deepEqual(labelStateDelta(focus, next, never), [
    { keys: ["a"], dimmed: false, fewActive: false },
    { keys: ["c"], dimmed: false, fewActive: true },
  ]);
  assert.deepEqual(labelStateDelta(next, idle, never)[0].keys, ["b", "c"]);
  assert.equal(labelStateDelta(focus, group, () => ["all"])[0].dimmed, true);
  assert.deepEqual(labelStateDelta(group, next, () => ["all"]), [
    { keys: ["all"], dimmed: false, fewActive: false },
    { keys: ["b", "c"], dimmed: false, fewActive: true },
  ]);
});
import {
  cleanHeadingText,
  extractDocumentSections,
  matchHeadingIndex,
} from "../src/v2/lib/documentToc.ts";

test("cleanCitationPreview strips markdown images, truncated CDN URLs, heading anchors, and table dividers", () => {
  const noisy =
    "![](https://cdn.xiaolincoding.com/xiaolincoding/interview/images/spring/a781055e_starter-wiring.png) ### [#](https://xiaolincoding.com#spring) `Spring Boot` 自动装配流程详解 | --- | --- | ![](https://cdn.example.com/truncated";
  const cleaned = cleanCitationPreview(noisy);
  assert.equal(cleaned, "Spring Boot 自动装配流程详解");
  assert.equal(cleaned.includes("http"), false);
  assert.equal(cleaned.includes("!["), false);
});

test("selectDefaultAskSession remembers lastActiveThreadId and prefers non-empty threads over empty auto-drafts", () => {
  const sessions = {
    emptyNewest: {
      threadId: "emptyNewest",
      updatedAt: "2026-12-11T12:00:00.000Z",
      turns: [],
    },
    realOlder: {
      threadId: "realOlder",
      updatedAt: "2026-12-11T11:00:00.000Z",
      turns: [{ id: "u1" }, { id: "a1" }],
    },
    realOldest: {
      threadId: "realOldest",
      updatedAt: "2026-12-11T10:00:00.000Z",
      turns: [{ id: "u0" }],
    },
  };

  // Remembers explicitly persisted lastActiveThreadId
  assert.equal(selectDefaultAskSession(sessions, "realOldest")?.threadId, "realOldest");
  // When lastActiveThreadId is missing or deleted, skips emptyNewest and picks realOlder
  assert.equal(selectDefaultAskSession(sessions, null)?.threadId, "realOlder");
  assert.equal(selectDefaultAskSession(sessions, "deleted-id")?.threadId, "realOlder");
});

test("shouldUseBackendDomains rejects singleton-fragmented domains and accepts cohesive multi-node domains", () => {
  // Simulate 100 fragmented 1-node domains + 2 multi-node domains (like real AppData)
  const fragmentedDomains = Array.from({ length: 102 }, (_, i) => ({
    id: `d-${i}`,
    name: `Domain ${i}`,
  }));
  const fragmentedConcepts = [
    ...Array.from({ length: 100 }, (_, i) => ({ domain_id: `d-${i}` })),
    { domain_id: "d-100" },
    { domain_id: "d-100" },
    { domain_id: "d-100" },
    { domain_id: "d-101" },
    { domain_id: "d-101" },
    { domain_id: "d-101" },
  ];
  assert.equal(shouldUseBackendDomains(fragmentedConcepts, fragmentedDomains), false);

  // Cohesive 3-domain knowledge graph
  const cohesiveDomains = [
    { id: "d-spring", name: "Spring" },
    { id: "d-langgraph", name: "LangGraph" },
    { id: "d-db", name: "Database" },
  ];
  const cohesiveConcepts = [
    ...Array.from({ length: 6 }, () => ({ domain_id: "d-spring" })),
    ...Array.from({ length: 5 }, () => ({ domain_id: "d-langgraph" })),
    ...Array.from({ length: 4 }, () => ({ domain_id: "d-db" })),
  ];
  assert.equal(shouldUseBackendDomains(cohesiveConcepts, cohesiveDomains), true);
});

test("consolidateGalaxyCommunities & assignComponentAwareGalaxyLayout organize connected hubs in core and group isolated nodes neatly", () => {
  const g = new Graph({ type: "directed", multi: false });
  const nodes = [];

  // Create 2 connected clusters (6 nodes each)
  for (let c = 0; c < 2; c += 1) {
    const hub = `hub-${c}`;
    g.addNode(hub);
    nodes.push({
      id: hub,
      label: c === 0 ? "IoC 容器" : "Checkpoint",
      domainId: `frag-hub-${c}`,
      sourceGraphId: c === 0 ? "g-spring" : "g-lg",
      sourceGraphTitle: c === 0 ? "Spring面试题" : "Capabilities",
      mentions: 5,
    });
    for (let k = 0; k < 5; k += 1) {
      const leaf = `leaf-${c}-${k}`;
      g.addNode(leaf);
      g.addEdge(hub, leaf);
      nodes.push({
        id: leaf,
        label: `Concept ${c}-${k}`,
        domainId: `frag-${leaf}`,
        sourceGraphId: c === 0 ? "g-spring" : "g-lg",
        sourceGraphTitle: c === 0 ? "Spring面试题" : "Capabilities",
        mentions: 1,
      });
    }
  }

  // Create 40 isolated nodes across 2 source graphs with 40 singleton domains
  const domains = nodes.map((n) => ({ id: n.domainId, name: n.label }));
  for (let i = 0; i < 40; i += 1) {
    const id = `iso-${i}`;
    g.addNode(id);
    const isSpring = i < 30;
    nodes.push({
      id,
      label: `Isolated ${i}`,
      domainId: `frag-${id}`,
      sourceGraphId: isSpring ? "g-spring" : "g-lg",
      sourceGraphTitle: isSpring ? "Spring面试题" : "Capabilities",
      mentions: 1,
    });
    domains.push({ id: `frag-${id}`, name: `Isolated ${i}` });
  }

  const res = consolidateGalaxyCommunities(g, nodes, domains);
  assert.equal(res.connectedCount, 12);
  assert.equal(res.isolatedCount, 40);
  // Instead of 52 fragmented domains, we should have ~4 clean communities (2 connected + 2 isolated source groups)
  assert.ok(res.communities.length <= 6, `expected <=6 communities, got ${res.communities.length}`);
  assert.equal(res.communities.filter((c) => c.isIsolatedGroup).length, 2);

  const span = assignComponentAwareGalaxyLayout(g, res.nodeCommunityId);
  assert.ok(Number.isFinite(span) && span > 20);

  // Connected nodes must sit inside the core, while isolated nodes orbit outside the core.
  let maxConnectedDist = 0;
  let minIsolatedDist = Infinity;
  g.forEachNode((id, attrs) => {
    assert.ok(Number.isFinite(attrs.x) && Number.isFinite(attrs.y));
    const d = Math.hypot(attrs.x, attrs.y);
    if (g.degree(id) > 0) {
      if (d > maxConnectedDist) maxConnectedDist = d;
    } else if (d < minIsolatedDist) {
      minIsolatedDist = d;
    }
  });
  assert.ok(
    minIsolatedDist > maxConnectedDist,
    `expected isolated nodes (${minIsolatedDist.toFixed(1)}) outside connected core (${maxConnectedDist.toFixed(1)})`,
  );
});

test("extractDocumentSections strips scraped web anchor links, ignores code block comments, and matchHeadingIndex resolves duplicates accurately", () => {
  assert.equal(
    cleanHeadingText("[#](https://xiaolincoding.com#spring%E9%9D%A2%E8%AF%95%E9%A2%98) Spring面试题"),
    "Spring面试题",
  );
  assert.equal(
    cleanHeadingText("[#](https://example.com#foo(bar)) **依赖注入（DI）** `#`"),
    "依赖注入（DI）",
  );
  assert.equal(cleanHeadingText("[Spring Boot](https://spring.io) 自动装配"), "Spring Boot 自动装配");

  const doc = [
    "# [#](https://xiaolincoding.com#spring) Spring",
    "正文介绍",
    "```python",
    "# 这不是章节标题",
    "## 也不是标题",
    "```",
    "## [#](https://xiaolincoding.com#ioc) IoC 容器",
    "### 总结",
    "## [#](https://xiaolincoding.com#aop) `AOP` 原理",
    "### 总结",
  ].join("\n");

  const sections = extractDocumentSections(doc);
  assert.deepEqual(
    sections.map((s) => ({ label: s.label, level: s.level })),
    [
      { label: "Spring", level: 1 },
      { label: "IoC 容器", level: 2 },
      { label: "总结", level: 3 },
      { label: "AOP 原理", level: 2 },
      { label: "总结", level: 3 },
    ],
  );

  // Rendered heading labels from DOM (even if legacy `# ` prefix lingered or punctuation changed)
  const rendered = ["# Spring", "IoC 容器", "总结", "AOP 原理", "总结"];
  assert.equal(matchHeadingIndex(rendered, sections[0]), 0);
  assert.equal(matchHeadingIndex(rendered, sections[1]), 1);
  assert.equal(matchHeadingIndex(rendered, sections[2]), 2);
  assert.equal(matchHeadingIndex(rendered, sections[3]), 3);
  assert.equal(matchHeadingIndex(rendered, sections[4]), 4);
});

test("server ranges drive chapter selection across emoji, CRLF and nested sections", () => {
  const text = "🌱\r\n# A\n## B\n# C";
  const sections = extractDocumentSections(text, {
    id: "v1",
    chapters: [
      { title: "前言", level: 1, char_start: 0, char_end: 3, subtree_end: 3 },
      { title: "A", level: 1, char_start: 3, char_end: 7, subtree_end: 12 },
      { title: "B", level: 2, char_start: 7, char_end: 12, subtree_end: 12 },
      { title: "C", level: 1, char_start: 12, char_end: 15, subtree_end: 15 },
    ],
  });
  assert.equal(sections[1].offset, 4);
  assert.equal(sections[1].charStart, 3);
  assert.equal(text.slice(sections[1].offset, sections[1].endOffset), "# A\n## B\n");
  assert.equal(sections[2].chapterIndex, 2);
});

test("large galaxy worker transfers topology only and rejects partial coordinates", () => {
  const g = new Graph({ type: "directed" });
  for (let i = 0; i < 600; i++) {
    g.addNode(String(i), { label: "Private", x: -1 });
    if (i % 2) g.addEdge(String(i - 1), String(i));
  }
  const input = layoutInput(g, {});
  assert.equal(JSON.stringify(input).includes("Private"), false);
  const result = computeLayout(structuredClone(input));
  assert.equal(applyLayout(g, input.ids, { span: 10, positions: new Float64Array(8) }), false);
  assert.equal(g.getNodeAttribute("0", "x"), -1);
  assert.equal(applyLayout(g, input.ids, result), true);
  const centers = [];
  for (let i = 0; i < g.order; i += 2) {
    const a = g.getNodeAttributes(String(i));
    const b = g.getNodeAttributes(String(i + 1));
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    for (const c of centers) assert.ok(Math.hypot(x - c.x, y - c.y) > 53);
    centers.push({ x, y });
  }
  assert.notDeepEqual(layoutInput(g, { 1: "changed" }), input);
  g.addEdge("0", "3");
  assert.notDeepEqual(layoutInput(g, {}), input);
});

test("large connected layout keeps every node finite with reversed edges and isolated groups", () => {
  const g = new Graph({ type: "directed" });
  const groups = {};
  for (let i = 0; i < 750; i++) {
    g.addNode(String(i));
    groups[i] = String(i % 120);
    if (i > 0 && i < 520) g.addEdge(String(i), String(i - 1));
  }
  const input = layoutInput(g, groups);
  const result = computeLayout(input);
  assert.equal(applyLayout(g, input.ids, result), true);
  result.positions[1] = NaN;
  assert.equal(applyLayout(g, input.ids, result), false);
  const seen = new Set();
  for (const id of input.ids) {
    const { x, y } = g.getNodeAttributes(id);
    seen.add([x, y].join());
  }
  assert.equal(seen.size, g.order);
});

function makeRegions(reverse = false) {
  const g = new Graph({ type: "directed" });
  const domains = {}, sources = new Map(), edges = [];
  const ids = Array.from({ length: 4 * 32 }, (_, i) => String(i));
  for (const id of reverse ? [...ids].reverse() : ids) {
    g.addNode(id, { label: "private title", metaText: "private excerpt", mentions: 1 });
    domains[id] = "d" + Math.floor(Number(id) / 32);
    sources.set(id, "source-" + domains[id]);
    if (Number(id) % 32) edges.push([String(Math.floor(Number(id) / 32) * 32), id]);
  }
  edges.push(["31", "33"], ["63", "65"], ["95", "97"], ["2", "0"]);
  for (const [a, b] of reverse ? edges.reverse() : edges) g.addEdge(a, b);
  const input = layoutInput(g, domains, sources, ["d0", "d1", "d2", "d3"]);
  return { g, input };
}

test("galaxy separates connected domains, centers actual hubs and stays stable under query reordering", () => {
  const { g, input } = makeRegions();
  assert.equal(JSON.stringify(input).includes("private"), false);
  const result = computeLayout(structuredClone(input));
  const reversed = computeLayout(makeRegions(true).input);
  assert.deepEqual(result.positions, reversed.positions);
  assert.deepEqual(result.ranking, reversed.ranking);
  assert.equal(result.partition.communities.length, 4);
  assert.equal(result.degrees[input.ids.indexOf("0")], 31);
  assert.ok(applyLayout(g, input.ids, result));
  const centers = ["0", "32", "64", "96"].map((id) => g.getNodeAttributes(id));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < centers.length; i++) {
    for (let j = 1; j < 32; j++) {
      const pt = g.getNodeAttributes(String(i * 32 + j));
      assert.ok(centers.every((c) => c === centers[i] || dist(c, pt) > dist(centers[i], pt)));
    }
  }
  const core = selectCoreIds(result.ranking, result.partition.nodeCommunityId);
  assert.equal(core.length, 24);
  assert.deepEqual(new Set(core.slice(0, 4)), new Set(["0", "32", "64", "96"]));
  assert.deepEqual(selectCoreIds([], {}), []);
});

test("large layout fallback and worker preserve all identities, isolated nodes never become hubs", () => {
  const g = new Graph({ type: "directed" });
  const sources = new Map();
  for (let i = 0; i < 10000; i++) {
    const id = String(i);
    g.addNode(id, { mentions: i < 9000 ? 1 : 500 });
    sources.set(id, "s" + Math.floor(i / 200));
    if (i < 9000 && i % 100) g.addEdge(String(i - 1), id);
  }
  const input = layoutInput(g, {}, sources, []);
  for (const fallback of [false, true]) {
    const result = computeLayout(input, fallback);
    assert.ok(applyLayout(g, input.ids, result));
    assert.equal(result.partition.connectedCount, 9000);
    assert.equal(result.partition.isolatedCount, 1000);
    assert.equal(result.ranking.length, 10000);
    assert.ok(result.ranking.slice(0, 9000).every((id) => Number(id) < 9000));
    assert.equal(new Set(g.nodes().map((id) => {
      const { x, y } = g.getNodeAttributes(id);
      return [x, y].join(",");
    })).size, g.order);
  }
});

test("core priority uses independent neighbors and confirmation, without double voting for reverse links", () => {
  const g = new Graph({ type: "directed" });
  for (const id of ["a", "b", "c", "d", "e"]) g.addNode(id, { mentions: 1 });
  g.addEdge("a", "b");
  g.addEdge("b", "a");
  g.addEdge("a", "c");
  g.addEdge("d", "c", { confirmed: true });
  g.addEdge("d", "e", { confirmed: true });
  const input = layoutInput(g, {});
  const result = computeLayout(input);
  assert.equal(result.ranking[0], "d");
  assert.equal(result.degrees[input.ids.indexOf("a")], 2);
  assert.equal(result.degrees[input.ids.indexOf("b")], 1);
});

test("hover traverses incident edges only and applies the exact selection difference", () => {
  const g = new Graph({ type: "directed" });
  for (let i = 0; i < 10000; i++) {
    g.addNode(String(i));
    if (i > 0) g.addEdgeWithKey("e" + i, String(i - 1), String(i), {
      edgeKind: i === 3 ? "undirected" : "directed",
    });
  }
  const visit = g.forEachEdge.bind(g);
  let scans = 0;
  g.forEachEdge = (node, cb) => {
    assert.equal(typeof node, "string", "must not scan all edges");
    visit(node, (...args) => { scans++; cb(...args); });
  };
  const writes = [];
  const target = {
    setNodeState: (id, state) => writes.push([id, state.status, state.isHighlighted]),
    setEdgeState: (id, state) => writes.push([id, state.status]),
  };
  const first = neighborhood(g, "1", 1, "all", "1");
  assert.deepEqual(first.nodes, new Set(["0", "1", "2"]));
  applySelectionDelta(target, emptySelection(), first);
  assert.equal(writes.length, 5);
  writes.length = 0;
  applySelectionDelta(target, first, neighborhood(g, "1", 1, "all", "1"));
  assert.equal(writes.length, 0);
  const second = neighborhood(g, "2", 1, "all", "1");
  applySelectionDelta(target, first, second);
  assert.equal(writes.length, 5);
  assert.ok(writes.some(([id, status, highlight]) => id === "1" && status === "active" && !highlight));
  assert.deepEqual(neighborhood(g, "1", 2, "directed", null).nodes, new Set(["0", "1", "2"]));
  assert.equal(neighborhood(g, "1", 2, "all", null).edges.get("e3"), "indirect");
  assert.ok(scans < 60);
});

test("replay respects edge filters and removes stale edges after a reverse scrub", () => {
  const g = new Graph({ type: "directed" });
  for (const id of ["a", "b", "c"]) g.addNode(id);
  g.addEdgeWithKey("ab", "a", "b", { edgeKind: "directed" });
  g.addEdgeWithKey("bc", "b", "c", { edgeKind: "undirected" });
  const initial = replaySelection(g, null, new Set(["a"]), "a", "all");
  const all = replaySelection(g, initial, new Set(["a", "b", "c"]), "c", "all");
  assert.equal(all.edges.size, 2);
  assert.equal(initial.edges.size, 0);
  const back = replaySelection(g, all, new Set(["a", "b"]), "b", "all");
  assert.deepEqual([...back.edges.keys()], ["ab"]);
  assert.deepEqual([...back.highlighted], ["b"]);
  assert.deepEqual([...replaySelection(g, null, all.nodes, "c", "undirected").edges.keys()], ["bc"]);
});

test("an undirected link survives a parallel directed link, a reverse path and a filtered replay", () => {
  const g = new Graph({ type: "directed", multi: true });
  for (const id of ["a", "b", "c"]) g.addNode(id);
  const link = (id, from, to, directed, status = "confirmed") => ({
    id, from_concept: from, to_concept: to, directed, status,
  });
  const links = [
    link("direct", "a", "b", true), link("either", "a", "b", false),
    link("reverse", "b", "a", 0), link("other", "c", "a", 1),
    link("shortcut", "c", "b", 1), link("missing", "x", "b", 1),
    link("loop", "a", "a", 0), link("bad", "b", "c", 0, "rejected"),
  ];
  for (const { directed, links: group } of displayRelations(g, links)) {
    const first = group[0];
    g.addEdgeWithKey(first.id, first.from_concept, first.to_concept, {
      edgeKind: directed ? "directed" : "undirected", linkIds: group.map((l) => l.id),
    });
  }
  assert.equal(g.size, 4);
  assert.deepEqual([...neighborhood(g, "b", 1, "undirected", null).edges.keys()], ["either"]);
  const active = replaySelection(g, null, new Set(g.nodes()), "b", "undirected");
  assert.deepEqual([...active.edges.keys()], ["either"]);
  const nodes = ["b", "a", "c"];
  assert.deepEqual([...pathSelection(g, nodes, ["reverse", "other"]).edges.keys()], ["either", "other"]);
  assert.ok(!pathSelection(g, nodes, []).edges.has("shortcut"));
  const request = layoutInput(g, {});
  assert.equal(computeLayout(request).degrees[request.ids.indexOf("a")], 2);
});

test("overview preserves a real bridge, limits high-degree spokes and keeps the full neighborhood", () => {
  const g = new Graph({ type: "directed" });
  g.addNode("hub", { communityId: "left", rank: 0 });
  for (let i = 1; i <= 10000; i++) {
    g.addNode(String(i), { communityId: i === 9999 ? "right" : "left", rank: i });
    g.addEdgeWithKey("e" + i, "hub", String(i), { confirmed: i === 10000 });
  }
  assert.deepEqual(overviewEdges(g, new Set(["hub"])), new Set(["e1", "e2", "e10000", "e9999"]));
  assert.equal(neighborhood(g, "hub", 1, "all", "hub").edges.size, 10000);
});

test("framing a core includes distant neighbors, tolerates stale IDs and does not overzoom a singleton", () => {
  const points = new Map([["a", { x: 0.1, y: 0.25 }], ["b", { x: 0.9, y: 0.75 }]]);
  const frame = frameNodes(["missing", "a", "b"], (id) => points.get(id), 0.16);
  assert.equal(frame.x, 0.5);
  assert.equal(frame.y, 0.5);
  assert.ok(frame.ratio > 0.8 && frame.ratio < 1);
  assert.equal(frameNodes(["a"], (id) => points.get(id), 0.32).ratio, 0.32);
  assert.equal(frameNodes(["missing"], (id) => points.get(id), 0.16), null);
});

test("reader dock companion popover materializes a source-scoped ask session instead of opening blank", () => {
  assert.equal(
    shouldEnsureSourceAskSession({
      askIslandOpen: false,
      askDockPopoverOpen: false,
      hasSelectionAsk: false,
      readerVersionId: "v1",
    }),
    false,
  );
  assert.equal(
    shouldEnsureSourceAskSession({
      askIslandOpen: false,
      askDockPopoverOpen: true,
      hasSelectionAsk: false,
      readerVersionId: "v1",
    }),
    true,
  );
  assert.equal(
    shouldEnsureSourceAskSession({
      askIslandOpen: true,
      askDockPopoverOpen: false,
      hasSelectionAsk: false,
      readerVersionId: "v1",
    }),
    true,
  );
  assert.equal(
    shouldEnsureSourceAskSession({
      askIslandOpen: false,
      askDockPopoverOpen: false,
      hasSelectionAsk: true,
      readerVersionId: "v1",
    }),
    true,
  );
  assert.equal(
    shouldEnsureSourceAskSession({
      askIslandOpen: false,
      askDockPopoverOpen: true,
      hasSelectionAsk: true,
      readerVersionId: undefined,
    }),
    false,
  );

  const workspaceSource = readFileSync(
    new URL("../src/v2/features/workspace/WorkspacePage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(workspaceSource, /const askDockPopoverOpen = !askIslandOpen && activeDockPanel === "ask"/);
  assert.match(workspaceSource, /shouldEnsureSourceAskSession\(\{[\s\S]*askDockPopoverOpen[\s\S]*\}\)/);
});
