import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { transform } from "esbuild";
import {
  ALLOWED_RETENTION_DAYS,
  collectTrashItems,
  countTrashByType,
  filterTrashByType,
  formatRetentionLabel,
  nextTrashOffset,
  normalizeRetentionDays,
  resolveActiveGraphId,
  sortTrashItems,
} from "../src/v2/lib/trashUtils.ts";

async function recordApiCalls(t) {
  const source = await readFile(new URL("../src/api.ts", import.meta.url), "utf8");
  const { code } = await transform(source, { loader: "ts", format: "esm" });
  const { api } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  const calls = [];
  const previousWindow = globalThis.window;
  globalThis.window = { setTimeout, clearTimeout };
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push([init.method ?? "GET", url]);
    return Response.json({ ok: true, data: { id: "A B", deleted: true } });
  });
  return { api, calls };
}

test("archive and restore keep dedicated routes, separate from trash restore and purge", async (t) => {
  const { api, calls } = await recordApiCalls(t);
  await api.graphs();
  await api.graphs(true);
  await api.archiveGraph("A B");
  await api.restoreGraph("A B");
  await api.archiveSource("A B");
  await api.restoreSource("A B");
  await api.restoreTrashItem("graph", "A B");
  await api.purgeTrashItem("source", "A B");
  await api.emptyTrash();
  assert.deepEqual(calls, [
    ["GET", "/api/v1/graphs"],
    ["GET", "/api/v1/graphs?include_archived=true"],
    ["POST", "/api/v1/graphs/A%20B/archive"],
    ["POST", "/api/v1/graphs/A%20B/restore"],
    ["POST", "/api/v1/sources/A%20B/archive"],
    ["POST", "/api/v1/sources/A%20B/restore"],
    ["POST", "/api/v1/trash/graph/A%20B/restore"],
    ["DELETE", "/api/v1/trash/source/A%20B"],
    ["DELETE", "/api/v1/trash?confirm=true"],
  ]);
});

test("graph and source deletion use soft delete and trash undo, with separate archive pagination", async (t) => {
  const { api, calls } = await recordApiCalls(t);
  await api.archivedGraphs(50, 50);
  assert.equal((await api.deleteGraph("A B")).deleted, true);
  await api.restoreTrashItem("graph", "A B");
  assert.equal((await api.deleteSource("A B")).deleted, true);
  await api.restoreTrashItem("source", "A B");
  await api.trash(200, 200);
  assert.deepEqual(calls, [
    ["GET", "/api/v1/graphs?archived_only=true&offset=50&limit=50"],
    ["DELETE", "/api/v1/graphs/A%20B"],
    ["POST", "/api/v1/trash/graph/A%20B/restore"],
    ["DELETE", "/api/v1/sources/A%20B"],
    ["POST", "/api/v1/trash/source/A%20B/restore"],
    ["GET", "/api/v1/trash?limit=200&offset=200"],
  ]);
});

test("a removed deep link cannot reopen a graph while the router still holds the old ID", () => {
  const graphs = [{ id: "removed" }, { id: "next" }];
  // 归档白板可以经深链查看。删除后旧路由和还未刷新的列表都不得触发详情重读。
  assert.equal(resolveActiveGraphId("removed", [], null), "removed");
  assert.equal(resolveActiveGraphId("removed", [], "removed"), null);
  assert.equal(resolveActiveGraphId("removed", graphs, "removed"), "next");
  assert.equal(resolveActiveGraphId(null, graphs, "removed"), "next");
  assert.equal(resolveActiveGraphId("other", graphs, "removed"), "other");
  assert.equal(resolveActiveGraphId(null, graphs, null), "removed");
});

test("trash pages stop at total or an empty page and deduplicate by type and ID", () => {
  const graph = { id: "1", type: "graph" };
  const source = { id: "1", type: "source" };
  const first = { items: [graph], total: 2 };
  const second = { items: [graph, source], total: 3 };
  assert.equal(nextTrashOffset(first, 0), 1);
  assert.equal(nextTrashOffset(second, 1), undefined);
  assert.equal(nextTrashOffset({ items: [], total: 3 }, 1), undefined);
  assert.deepEqual(collectTrashItems([first, second]), [graph, source]);
});

test("retention days parsing accepts 0/7/30/90 and falls back safely", () => {
  assert.deepEqual([...ALLOWED_RETENTION_DAYS], [7, 30, 90, 0]);
  assert.equal(normalizeRetentionDays(7), 7);
  assert.equal(normalizeRetentionDays(30), 30);
  assert.equal(normalizeRetentionDays(90), 90);
  assert.equal(normalizeRetentionDays(0), 0);
  assert.equal(normalizeRetentionDays(15), 30);
  assert.equal(normalizeRetentionDays("invalid", 90), 90);
  assert.equal(formatRetentionLabel(0), "永不自动清理");
  assert.equal(formatRetentionLabel(30), "30 天");
});

test("trash sorting normalizes ISO and SQLite timestamps newest-first", () => {
  const sorted = sortTrashItems([
    { id: "a", deleted_at: "2026-12-01 10:00:00" },
    { id: "b", deleted_at: "2026-12-02T09:00:00" },
    { id: "c", deleted_at: "2026-12-01 12:00:00" },
  ]);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ["b", "c", "a"],
  );
});

test("trash filtering and type counting cover all five item types", () => {
  const items = [
    { id: "1", type: "note" },
    { id: "2", type: "annotation" },
    { id: "3", type: "space" },
    { id: "4", type: "source" },
    { id: "5", type: "graph" },
    { id: "6", type: "note" },
  ];
  assert.deepEqual(countTrashByType(items), {
    note: 2,
    annotation: 1,
    space: 1,
    source: 1,
    graph: 1,
  });
  assert.equal(filterTrashByType(items, "all").length, 6);
  assert.deepEqual(
    filterTrashByType(items, "source").map((i) => i.id),
    ["4"],
  );
});
