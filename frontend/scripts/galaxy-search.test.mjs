import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildGalaxySearchIndex,
  canvasMatchIds,
  computeConceptConnectivity,
  createConceptCopyCleaner,
  foldSearchText,
  mergeLocalAndRemoteGalaxyMatches,
  queryGalaxySearchIndex,
} from "../src/v2/features/galaxy/galaxySearchIndex.ts";
import {
  buildConceptSelectionParams,
  GalaxySnapshotSearchClient,
  GalaxySnapshotStaleError,
  resolveEffectiveCanvasQuery,
  resolveGalaxySelectionState,
} from "../src/v2/features/galaxy/galaxySearchController.ts";
import { cleanKnowledgeNodePreview } from "../src/v2/lib/boardOverlayUtils.ts";
import { cleanPlainSummary } from "../src/v2/lib/format.ts";

const cleanConceptCopy = createConceptCopyCleaner(cleanPlainSummary, cleanKnowledgeNodePreview);

function referenceCleanConceptCopy(raw) {
  if (!raw) return "";
  const cleaned = cleanKnowledgeNodePreview(cleanPlainSummary(raw));
  if (!cleaned) return "";
  return cleaned
    .replace(/(?:关系)?命题\s*claim-[\w-]+[^。；;]*[。；;\s]*/giu, "")
    .replace(/\bclaim-\d+\b/giu, "")
    .replace(/^[\s;；，,。:：·-]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function makeSnapshotPage(items, { nextCursor = null, token = "snap-1", query = "" } = {}) {
  return {
    snapshot: {
      token,
      db_uuid: "db-1",
      data_revision: 1,
      semantic_revision: 1,
      domain_input_revision: 1,
      as_of: "2026-12-27T00:00:00+00:00",
      expires_at: "2026-12-27T00:05:00+00:00",
    },
    items,
    totals: {
      stored_concepts: items.length,
      explorable_concepts: items.length,
      clustering_eligible_concepts: items.length,
      unassigned_concepts: 0,
      dangling_domain_concepts: 0,
      protected_concepts: 0,
      stored_links: 0,
      rejected_links: 0,
      pending_links: 0,
      confirmed_links: 0,
      unknown_status_links: 0,
      explorable_links: 0,
      links_below_min_confidence: 0,
      stored_domains: 0,
      link_coverage: {
        min_confidence: 0,
        stored_all: 0,
        visible_after_cutoff: 0,
        rejected_stored: 0,
        below_cutoff_with_valid_endpoints: 0,
        missing_endpoint_stored: 0,
        unknown_status_stored: 0,
        stored_status_counts: [],
        visible_status_counts: [],
        stored_relation_type_counts: [],
        visible_relation_type_counts: [],
      },
      matching_concepts: items.length,
      query_matches: items.length,
    },
    coverage: {
      page_items: items.length,
      matching_concepts: items.length,
      has_more: Boolean(nextCursor),
      first_item_id: items[0]?.id ?? null,
      last_item_id: items.at(-1)?.id ?? null,
      order: "id_asc",
      query,
    },
    next_cursor: nextCursor,
  };
}

function makeSnapshotConcept(overrides) {
  return {
    id: "c-1",
    canonical_label: "Concept",
    summary: null,
    domain_id: null,
    mention_count: 1,
    domain_name: null,
    domain_color: null,
    owner_kind: null,
    domain_state: "unassigned",
    is_explorable: true,
    clustering_eligible: true,
    aliases: [],
    mastery: {},
    ...overrides,
  };
}

test("cleanConceptCopy fast-path matches reference output bit-for-bit across plain and noisy summaries", () => {
  const samples = [
    "",
    "   ",
    "纯中文单句说明，用于描述概念之间的基础联系。",
    "Simple single sentence description about attention",
    "来自《论文 A》，位于 3 个片段。关系命题 claim-12 的 subject 端点。**Transformer** 核心机制。",
    "![](https://cdn.example.com/a.png) ### **Spring Boot** 与 [[concept:c1|自动装配]] [文档](https://spring.io)",
    "使用 get\\_tuple 解析参数并保留 C# 语义",
    "依赖注入了解吗？依赖注入了解吗？ 通过构造器注入。",
    "Spring AOP 核心原理 Spring AOP 核心原理 详细介绍",
    "Alpha BetaGamma AlphaBeta Gamma 补充说明",
    "逐字引文已核验。依据：原始段落不应保留",
    "· 前导标点与多余   空格  ",
    "单句无标点",
    "包含两个句子。第二句说明细节。",
    "asset.png) 尾随截图路径",
  ];
  for (const sample of samples) {
    assert.equal(cleanConceptCopy(sample), referenceCleanConceptCopy(sample), `mismatch on: ${sample}`);
  }
});

test("local galaxy search enforces canvas vs list scope, tiered relevance, deterministic tie-breaks, and aliases", () => {
  const concepts = [
    { id: "c-high-sub", canonical_label: "Multi-Head Transformer Block", mention_count: 90, domain_id: "d1", summary: "核心层" },
    { id: "c-high-pre", canonical_label: "Transformer Encoder", mention_count: 80, domain_id: "d1", summary: "编码器" },
    { id: "c-low-pre", canonical_label: "Transformer Decoder", mention_count: 20, domain_id: "d1", summary: "解码器" },
    { id: "c-exact", canonical_label: "Transformer", mention_count: 5, domain_id: "d1", summary: "基础架构" },
    { id: "c-alias", canonical_label: "Attention Backbone", mention_count: 40, domain_id: "d1", aliases: ["transformer-alt", "Straße 100% _LITERAL"] },
    { id: "c-summary-only", canonical_label: "Sequence Model", mention_count: 100, domain_id: "d1", summary: "来自《笔记》，位于 2 个片段。介绍了 **Transformer** 的发展历程。" },
    { id: "c-other-domain", canonical_label: "Transformer", mention_count: 200, domain_id: "d2", summary: "跨域同名" },
  ];
  const commMap = {
    "c-high-sub": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-high-pre": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-low-pre": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-exact": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-alias": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-summary-only": { id: "d1", label: "AI", color: "#1e56a0", count: 6, source: "domain" },
    "c-other-domain": { id: "d2", label: "Other", color: "#0f766e", count: 1, source: "domain" },
  };
  const index = buildGalaxySearchIndex(concepts, commMap, cleanConceptCopy);

  // Canvas search in domain d1: exact -> prefix (mention_count order) -> substring -> alias; NO summary-only match; NO d2 leak.
  const canvasRes = queryGalaxySearchIndex(index, {
    query: "transformer",
    domainFilter: "d1",
    mode: "canvas",
    limit: 6,
  });
  assert.deepEqual(
    canvasRes.matches.map((m) => m.concept.id),
    ["c-exact", "c-high-pre", "c-low-pre", "c-high-sub", "c-alias"],
  );
  assert.equal(canvasRes.matches.at(-1)?.matchedAlias, "transformer-alt");
  assert.equal(canvasRes.total, 5);

  // List search in domain d1 includes summary-only match at tier 5 (after canonical & alias hits).
  const listRes = queryGalaxySearchIndex(index, {
    query: "transformer",
    domainFilter: "d1",
    mode: "list",
  });
  assert.deepEqual(
    listRes.matches.map((m) => m.concept.id),
    ["c-exact", "c-high-pre", "c-low-pre", "c-high-sub", "c-alias", "c-summary-only"],
  );
  assert.equal(listRes.matches.at(-1)?.matchSource, "summary");

  // Empty query in list mode strictly preserves original mention_count/legacy order.
  const emptyList = queryGalaxySearchIndex(index, { query: "   ", domainFilter: "d1", mode: "list" });
  assert.deepEqual(
    emptyList.matches.map((m) => m.concept.id),
    ["c-high-sub", "c-high-pre", "c-low-pre", "c-exact", "c-alias", "c-summary-only"],
  );

  // Literal Unicode casefold & `%`/`_` characters are never treated as SQL wildcards.
  assert.equal(foldSearchText("Straße 100% _LITERAL"), "strasse 100% _literal");
  const literalHit = queryGalaxySearchIndex(index, {
    query: "STRASSE 100% _LITERAL",
    domainFilter: "all",
    mode: "canvas",
  });
  assert.deepEqual(literalHit.matches.map((m) => m.concept.id), ["c-alias"]);
  const wildcardMiss = queryGalaxySearchIndex(index, {
    query: "STRASSE 100% XLITERAL",
    domainFilter: "all",
    mode: "canvas",
  });
  assert.equal(wildcardMiss.total, 0);
});

test("merging remote /galaxy/search results preserves hideIsolated, synthetic regions, aliases, and truncated >10k reach", () => {
  const cVisible = { id: "c-vis", canonical_label: "Kubernetes", mention_count: 30, domain_id: "d1" };
  const cIsolated = { id: "c-iso", canonical_label: "Kubelet", mention_count: 50, domain_id: "d1" };
  const cOtherLouvain = { id: "c-louv-b", canonical_label: "Kube Proxy", mention_count: 40, domain_id: "d1" };

  const allConcepts = [cVisible, cIsolated, cOtherLouvain];
  const visibleConcepts = [cVisible, cOtherLouvain]; // effectiveHideIsolated = true hides c-iso
  const allById = new Map(allConcepts.map((c) => [c.id, c]));
  const visById = new Map(visibleConcepts.map((c) => [c.id, c]));
  const commMap = {
    "c-vis": { id: "louvain-0", label: "容器簇", color: "#1e56a0", count: 1, source: "louvain" },
    "c-louv-b": { id: "louvain-1", label: "网络簇", color: "#0f766e", count: 1, source: "louvain" },
  };
  const index = buildGalaxySearchIndex(visibleConcepts, commMap);

  const remoteItems = [
    makeSnapshotConcept({ id: "c-vis", canonical_label: "Kubernetes", aliases: ["K8s"], domain_id: "d1", mention_count: 30 }),
    makeSnapshotConcept({ id: "c-iso", canonical_label: "Kubelet", aliases: ["K8s-agent"], domain_id: "d1", mention_count: 50 }),
    makeSnapshotConcept({ id: "c-louv-b", canonical_label: "Kube Proxy", aliases: ["K8s-proxy"], domain_id: "d1", mention_count: 40 }),
    makeSnapshotConcept({ id: "c-past-10k", canonical_label: "Container Runtime", aliases: ["K8s-cri"], domain_id: "d1", mention_count: 15 }),
  ];

  // 1. With effectiveHideIsolated=true & synthetic louvain-0 filter: ONLY c-vis enters via alias "K8s".
  const local1 = queryGalaxySearchIndex(index, { query: "k8s", domainFilter: "louvain-0", mode: "canvas" });
  const merged1 = mergeLocalAndRemoteGalaxyMatches({
    local: local1,
    remoteItems,
    query: "k8s",
    mode: "canvas",
    domainFilter: "louvain-0",
    isBackendDomainFilter: false,
    effectiveHideIsolated: true,
    dataTruncated: true,
    allConceptsById: allById,
    visibleConceptsById: visById,
    conceptCommunityMap: commMap,
  });
  assert.deepEqual(merged1.matches.map((m) => m.concept.id), ["c-vis"]);
  assert.equal(merged1.matches[0].matchedAlias, "K8s");

  // 2. With domainFilter="all", effectiveHideIsolated=false, dataTruncated=true: past-10k concept IS surfaced.
  const fullIndex = buildGalaxySearchIndex(allConcepts, commMap);
  const local2 = queryGalaxySearchIndex(fullIndex, { query: "k8s", domainFilter: "all", mode: "canvas" });
  const merged2 = mergeLocalAndRemoteGalaxyMatches({
    local: local2,
    remoteItems,
    query: "k8s",
    mode: "canvas",
    domainFilter: "all",
    isBackendDomainFilter: false,
    effectiveHideIsolated: false,
    dataTruncated: true,
    allConceptsById: allById,
    visibleConceptsById: allById,
    conceptCommunityMap: commMap,
  });
  assert.ok(merged2.matches.some((m) => m.concept.id === "c-past-10k" && m.fromTruncatedRemote === true));
  // Exact/prefix alias tier sorted by mention_count DESC: c-iso (50) -> c-louv-b (40) -> c-vis (30) -> c-past-10k (15)
  assert.deepEqual(merged2.matches.map((m) => m.concept.id), ["c-iso", "c-louv-b", "c-vis", "c-past-10k"]);
});

test("GalaxySnapshotSearchClient deduplicates in-flight, caches within snapshot, short-circuits prefixes, and fails closed on 409/snapshot rotation", async () => {
  const calls = [];
  let releasePending;
  const staleTokens = [];

  const transport = async (req, signal) => {
    calls.push({ ...req });
    if (req.snapshotToken === "expired-snap") {
      const err = new Error("snapshot expired");
      err.status = 409;
      throw err;
    }
    if (req.query === "slow" && req.snapshotToken === "snap-1") {
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => {
          const e = new Error("Aborted");
          e.name = "AbortError";
          reject(e);
        }, { once: true });
        releasePending = () => resolve(makeSnapshotPage([makeSnapshotConcept({ id: "c-slow", canonical_label: "Slow Match" })], { token: req.snapshotToken, query: req.query }));
      });
    }
    if (req.query === "zzz") {
      return makeSnapshotPage([], { token: req.snapshotToken, query: req.query });
    }
    if (req.query === "att") {
      return makeSnapshotPage([
        makeSnapshotConcept({ id: "c-1", canonical_label: "Attention" }),
        makeSnapshotConcept({ id: "c-2", canonical_label: "Attribute" }),
        makeSnapshotConcept({ id: "c-3", canonical_label: "Neural Net", aliases: ["att-net"] }),
      ], { token: req.snapshotToken, query: req.query, nextCursor: null });
    }
    return makeSnapshotPage([makeSnapshotConcept({ id: "c-x", canonical_label: req.query })], { token: req.snapshotToken, query: req.query });
  };

  const client = new GalaxySnapshotSearchClient(transport, {
    onSnapshotStale: (tok) => staleTokens.push(tok),
  });

  // 1. Single-flight deduplication + ref-counted abort safety
  const ac1 = new AbortController();
  const ac2 = new AbortController();
  const p1 = client.search({ snapshotToken: "snap-1", query: "slow", limit: 8 }, ac1.signal);
  const p2 = client.search({ snapshotToken: "snap-1", query: "slow", limit: 8 }, ac2.signal);
  assert.equal(calls.length, 1);
  assert.equal(client.metrics.inFlightDedupHits, 1);
  // Aborting caller 1 must NOT abort caller 2.
  ac1.abort();
  await assert.rejects(p1, { name: "AbortError" });
  releasePending();
  const res2 = await p2;
  assert.equal(res2.items[0].id, "c-slow");

  // 2. Cache hit on identical query within same snapshot (e.g. MergePanel "重新选择" or backspace)
  const cached = await client.search({ snapshotToken: "snap-1", query: "slow", limit: 8 });
  assert.equal(cached.items[0].id, "c-slow");
  assert.equal(calls.length, 1);
  assert.equal(client.metrics.cacheHits, 1);

  // 3. Complete 0-hit prefix short-circuit: "zzz" -> "zzz1" -> "zzz12" fires only 1 request
  const z0 = await client.search({ snapshotToken: "snap-1", query: "zzz", limit: 20 });
  assert.equal(z0.items.length, 0);
  const z1 = await client.search({ snapshotToken: "snap-1", query: "zzz1", limit: 20 });
  const z2 = await client.search({ snapshotToken: "snap-1", query: "zzz12", limit: 20 });
  assert.equal(z1.items.length, 0);
  assert.equal(z2.items.length, 0);
  assert.equal(calls.filter((c) => c.query.startsWith("zzz")).length, 1);

  // 4. Complete small superset filtering preserves backend id_asc order and alias matching with 0 network calls
  const att = await client.search({ snapshotToken: "snap-1", query: "att", limit: 20 });
  assert.equal(att.items.length, 3);
  const attNet = await client.search({ snapshotToken: "snap-1", query: "att-n", limit: 20 });
  assert.deepEqual(attNet.items.map((x) => x.id), ["c-3"]);
  assert.equal(calls.filter((c) => c.query.startsWith("att")).length, 1);

  // 5. Snapshot rotation immediately invalidates cache & prefix state
  await client.search({ snapshotToken: "snap-2", query: "slow", limit: 8 });
  assert.equal(calls.filter((c) => c.query === "slow").length, 2);

  // 6. HTTP 409 marks snapshot stale, notifies once, and suppresses duplicate 409 network spam
  await assert.rejects(
    client.search({ snapshotToken: "expired-snap", query: "abc", limit: 8 }),
    GalaxySnapshotStaleError,
  );
  await assert.rejects(
    client.search({ snapshotToken: "expired-snap", query: "abcd", limit: 8 }),
    GalaxySnapshotStaleError,
  );
  assert.equal(calls.filter((c) => c.snapshotToken === "expired-snap").length, 1);
  assert.deepEqual(staleTokens, ["expired-snap"]);
  assert.equal(client.isSnapshotStale("expired-snap"), true);

  // Fresh snapshot after refresh immediately clears stale state
  const recovered = await client.search({ snapshotToken: "snap-3", query: "abc", limit: 8 });
  assert.equal(recovered.items.length, 1);
  assert.equal(client.isSnapshotStale("snap-3"), false);
});

test("deep-link resolution eliminates duplicate detail fetches on merged redirects and 404s on missing IDs", () => {
  const winner = { id: "c-winner", canonical_label: "Winner", mention_count: 10 };
  const byId = new Map([["c-winner", winner]]);
  const merged = new Map([["c-loser", "c-winner"]]);

  // Cold load before galaxy snapshot arrives: MUST NOT fire premature detail request for c-loser.
  const loading = resolveGalaxySelectionState({
    requestedId: "c-loser",
    data: undefined,
    mergedInto: new Map(),
    byId: new Map(),
    isFetchingGalaxy: true,
  });
  assert.equal(loading.detailQueryId, null);
  assert.equal(loading.isMissingInCurrentGalaxy, false);

  // Once galaxy arrives: resolves c-loser -> c-winner in ONE request, preserving original URL redirect flag.
  const loaded = resolveGalaxySelectionState({
    requestedId: "c-loser",
    data: { concepts: [winner], links: [], domains: [], merged_into: { "c-loser": "c-winner" } },
    mergedInto: merged,
    byId,
    isFetchingGalaxy: false,
  });
  assert.equal(loaded.resolvedId, "c-winner");
  assert.equal(loaded.isMergedRedirect, true);
  assert.equal(loaded.detailQueryId, "c-winner");
  assert.equal(loaded.selectedConcept?.id, "c-winner");

  // Missing deep link on non-truncated galaxy: 0 wasted 404 detail fetches + accurate missing flag.
  const missing = resolveGalaxySelectionState({
    requestedId: "c-ghost",
    data: { concepts: [winner], links: [], domains: [], truncated: false },
    mergedInto: merged,
    byId,
    isFetchingGalaxy: false,
  });
  assert.equal(missing.detailQueryId, null);
  assert.equal(missing.isMissingInCurrentGalaxy, true);

  // Truncated >10k galaxy deep link: allows single detail query for concept past 10k cap.
  const pastCap = resolveGalaxySelectionState({
    requestedId: "c-10500",
    data: { concepts: [winner], links: [], domains: [], truncated: true },
    mergedInto: merged,
    byId,
    isFetchingGalaxy: false,
    isLoadingDetail: true,
  });
  assert.equal(pastCap.detailQueryId, "c-10500");
  assert.equal(pastCap.isMissingInCurrentGalaxy, false);

  // URL param updates preserve extra params and avoid no-op navigations when already selected.
  const base = new URLSearchParams("tab=1&concept=c-winner");
  const noop = buildConceptSelectionParams(base, "c-winner");
  assert.equal(noop.changed, false);
  const switched = buildConceptSelectionParams(base, "c-next");
  assert.equal(switched.changed, true);
  assert.equal(switched.nextParams.get("tab"), "1");
  assert.equal(switched.nextParams.get("concept"), "c-next");
  const cleared = buildConceptSelectionParams(base, null);
  assert.equal(cleared.changed, true);
  assert.equal(cleared.nextParams.has("concept"), false);
  assert.equal(cleared.nextParams.get("tab"), "1");
});

test("canvas query gate suppresses Sigma full-graph rescans during active selection/path/timelapse and restores afterward", () => {
  assert.equal(
    resolveEffectiveCanvasQuery({
      settledQuery: "transformer",
      selectedId: "c-1",
      hasPathResult: false,
      timelapseActive: false,
    }),
    "",
  );
  assert.equal(
    resolveEffectiveCanvasQuery({
      settledQuery: "transformer",
      selectedId: null,
      hasPathResult: true,
      timelapseActive: false,
    }),
    "",
  );
  assert.equal(
    resolveEffectiveCanvasQuery({
      settledQuery: "transformer",
      selectedId: null,
      hasPathResult: false,
      timelapseActive: true,
    }),
    "",
  );
  assert.equal(
    resolveEffectiveCanvasQuery({
      settledQuery: "  transformer  ",
      selectedId: null,
      hasPathResult: false,
      timelapseActive: false,
    }),
    "transformer",
  );
});

test("computeConceptConnectivity matches exact deduplicated undirected degree semantics including delimiter IDs", () => {
  const concepts = [
    { id: "a:b", canonical_label: "AB" },
    { id: "a", canonical_label: "A" },
    { id: "b:a", canonical_label: "BA" },
    { id: "c\0d", canonical_label: "CD" },
    { id: "iso", canonical_label: "Iso" },
  ];
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const links = [
    { id: "l1", from_concept: "a:b", to_concept: "a", status: "confirmed" },
    { id: "l2", from_concept: "a", to_concept: "a:b", status: "pending" }, // reverse duplicate pair
    { id: "l3", from_concept: "a", to_concept: "a", status: "confirmed" }, // self loop
    { id: "l4", from_concept: "a", to_concept: "b:a", status: "rejected" }, // rejected
    { id: "l5", from_concept: "a:b", to_concept: "c\0d", status: "confirmed" },
    { id: "l6", from_concept: "a", to_concept: "missing", status: "confirmed" }, // dangling
  ];
  const { connectedConceptIds, degreeByConceptId } = computeConceptConnectivity(byId, links);
  assert.deepEqual([...connectedConceptIds].sort(), ["a", "a:b", "c\0d"]);
  assert.equal(degreeByConceptId.get("a:b"), 2);
  assert.equal(degreeByConceptId.get("a"), 1);
  assert.equal(degreeByConceptId.get("c\0d"), 1);
  assert.equal(degreeByConceptId.has("iso"), false);
});

test("canvas keeps alias, folded and remote matches beyond the dropdown limit", () => {
  const index = buildGalaxySearchIndex([
    { id: "a", canonical_label: "Straße" },
    { id: "b", canonical_label: "道路", aliases: ["Strasse"] },
    { id: "c", canonical_label: "远端别名" },
  ], {});
  const result = queryGalaxySearchIndex(index, {
    mode: "canvas", domainFilter: "all", query: "STRASSE", limit: 1,
  });
  assert.equal(result.matches.length, 1);
  assert.deepEqual(canvasMatchIds(index, result, [{ id: "c" }, { id: "missing" }]), new Set(["a", "b", "c"]));
});

test("incremental query refinement produces identical results to full scan across 10,000 synthetic concepts", () => {
  const concepts = Array.from({ length: 10_000 }, (_, i) => ({
    id: `c-${String(i).padStart(5, "0")}`,
    canonical_label: i === 42 ? "Transformer" : `Topic ${i % 16} Concept ${i}`,
    summary: i % 5 === 0 ? `关于 **Transformer** 机制的第 ${i} 篇说明` : `普通概念描述 ${i}`,
    domain_id: `d-${i % 12}`,
    mention_count: (10_000 - i) % 50 + 1,
    aliases: i === 7777 ? ["trans-alias"] : [],
  }));
  const commMap = Object.create(null);
  for (const c of concepts) {
    commMap[c.id] = { id: c.domain_id, label: c.domain_id, color: "#1e56a0", count: 800, source: "domain" };
  }
  const index = buildGalaxySearchIndex(concepts, commMap, cleanConceptCopy);

  let prev = null;
  for (const step of ["t", "tr", "tra", "tran", "trans", "transformer"]) {
    const incremental = queryGalaxySearchIndex(index, {
      query: step,
      domainFilter: "all",
      mode: "list",
      previous: prev,
    });
    const fresh = queryGalaxySearchIndex(index, {
      query: step,
      domainFilter: "all",
      mode: "list",
    });
    assert.deepEqual(
      incremental.matches.map((m) => m.concept.id),
      fresh.matches.map((m) => m.concept.id),
      `incremental diverged at "${step}"`,
    );
    assert.equal(incremental.total, fresh.total);
    prev = incremental;
  }
});

test("GalaxyPage & search components isolate typing state, memoize Sigma canvas, gate sources query, and stay strict-clean", () => {
  const pageSrc = readFileSync(new URL("../src/v2/features/galaxy/GalaxyPage.tsx", import.meta.url), "utf8");
  const controlsSrc = readFileSync(new URL("../src/v2/features/galaxy/GalaxySearchControls.tsx", import.meta.url), "utf8");
  const indexSrc = readFileSync(new URL("../src/v2/features/galaxy/galaxySearchIndex.ts", import.meta.url), "utf8");
  const ctrlSrc = readFileSync(new URL("../src/v2/features/galaxy/galaxySearchController.ts", import.meta.url), "utf8");
  const apiSrc = readFileSync(new URL("../src/v2/features/galaxy/galaxySearchApi.ts", import.meta.url), "utf8");
  const curationSrc = readFileSync(new URL("../src/v2/features/galaxy/GalaxyCuration.tsx", import.meta.url), "utf8");

  // GalaxySigmaCanvas is memoized in GalaxyPage without inline onFallbackList arrows.
  assert.match(pageSrc, /const MemoGalaxySigmaCanvas = memo\(GalaxySigmaCanvas\)/);
  assert.match(pageSrc, /<MemoGalaxySigmaCanvas[\s\S]*onFallbackList=\{handleFallbackList\}/);
  assert.doesNotMatch(pageSrc, /onFallbackList=\{\(\) =>/);

  // Raw search keystroke state is isolated inside GalaxySearchControls, not in GalaxyPage.
  assert.doesNotMatch(pageSrc, /useDeferredValue\(query\)/);
  assert.match(pageSrc, /<GalaxyCanvasSearchBox\b/);
  assert.match(pageSrc, /<GalaxyListSearchBar\b/);
  assert.match(pageSrc, /<GalaxyPathConceptPicker\b/);

  // useSourcesQuery only runs in the empty-state fallback component.
  const emptyPanelStart = pageSrc.indexOf("function GalaxyEmptyStatePanel");
  const pageStart = pageSrc.indexOf("export default function GalaxyPage");
  assert.ok(emptyPanelStart > 0 && pageStart > emptyPanelStart);
  assert.match(pageSrc.slice(emptyPanelStart, pageStart), /useSourcesQuery\(false\)/);
  assert.doesNotMatch(pageSrc.slice(pageStart), /useSourcesQuery\(/);

  // MergePanel uses shared snapshot-bound deduplicating search client.
  assert.match(curationSrc, /sharedGalaxySearchClient\.search\(/);

  // No raw <select>, no `any`, no `@ts-ignore` across all modified/added galaxy search modules.
  for (const [name, src] of [
    ["GalaxyPage.tsx", pageSrc],
    ["GalaxySearchControls.tsx", controlsSrc],
    ["galaxySearchIndex.ts", indexSrc],
    ["galaxySearchController.ts", ctrlSrc],
    ["galaxySearchApi.ts", apiSrc],
  ]) {
    assert.doesNotMatch(src, /<select\b/, `${name} must not use raw <select>`);
    assert.doesNotMatch(src, /@ts-ignore/, `${name} must not use @ts-ignore`);
    assert.doesNotMatch(src, /:\s*any\b|\bas\s+any\b/, `${name} must not use any`);
  }
});
