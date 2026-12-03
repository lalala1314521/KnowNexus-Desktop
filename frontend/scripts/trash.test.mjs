import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_RETENTION_DAYS,
  countTrashByType,
  filterTrashByType,
  formatRetentionLabel,
  normalizeRetentionDays,
  sortTrashItems,
} from "../src/v2/lib/trashUtils.ts";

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
