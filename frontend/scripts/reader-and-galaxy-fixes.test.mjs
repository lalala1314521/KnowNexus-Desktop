import test from "node:test";
import assert from "node:assert/strict";
import Graph from "graphology";
import {
  inspectReaderVersionState,
  readerIndexState,
  resolveReaderVersion,
} from "../src/v2/lib/sourceRevision.ts";

test("explicit references and unsaved drafts stay pinned across version refresh", () => {
  const source = { current_version_id: "v2", versions: [{ id: "v3" }, { id: "v2" }] };
  assert.equal(resolveReaderVersion(source), "v2");
  assert.equal(resolveReaderVersion(source, "v1"), "v1");
  assert.equal(resolveReaderVersion(source, "v2", "v1"), "v1");
  assert.equal(resolveReaderVersion(undefined, "missing"), "missing");
});

test("inspectReaderVersionState distinguishes latest, valid historical, and missing citation version fallback", () => {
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
  assert.equal(missing.effectiveVersionId, "v2");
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
} from "../src/v2/features/galaxy/galaxyLayout.ts";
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
