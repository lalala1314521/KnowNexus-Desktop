import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_GRID_CARD_HEIGHT,
  DEFAULT_GRID_ROW_GAP,
  DEFAULT_LIST_ROW_GAP,
  DEFAULT_LIST_ROW_HEIGHT,
  FLIP_ANIMATION_MAX_ITEMS,
  GRID_OVERSCAN_ROWS,
  LIST_OVERSCAN_ROWS,
  buildCollectionsBySourceId,
  clampMeasuredRowHeight,
  computeNextKeyboardIndex,
  computeScrollOffsetForIndex,
  computeSelectionSummary,
  computeWindowRange,
  isSameWindowRange,
  resolveGridColumnCount,
  resolveInitialViewportMetrics,
  shouldLoadNextLibraryPage,
  shouldUseFlipReflow,
} from "../src/v2/features/library/libraryWindowing.ts";

const FRONTEND_ROOT = path.resolve(import.meta.dirname, "..");

function assertHeightInvariant(range, itemHeight, rowGap) {
  const renderedRows = range.endRow - range.startRow;
  const renderedHeight =
    renderedRows > 0
      ? renderedRows * itemHeight + Math.max(0, renderedRows - 1) * rowGap
      : 0;
  assert.equal(
    range.topSpacerHeight + renderedHeight + range.bottomSpacerHeight,
    range.totalHeight,
    `spacer + rendered height must equal totalHeight (startRow=${range.startRow}, endRow=${range.endRow})`,
  );
}

test("computeWindowRange handles empty and small lists without unnecessary windowing", () => {
  const empty = computeWindowRange({
    totalItems: 0,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 760,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
  assert.equal(empty.totalHeight, 0);
  assert.equal(empty.isWindowed, false);

  const smallList = computeWindowRange({
    totalItems: 12,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 760,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(smallList.startIndex, 0);
  assert.equal(smallList.endIndex, 12);
  assert.equal(smallList.topSpacerHeight, 0);
  assert.equal(smallList.bottomSpacerHeight, 0);
  assert.equal(smallList.isWindowed, false);
  assert.equal(shouldUseFlipReflow(12, smallList.isWindowed), true);
  assertHeightInvariant(smallList, DEFAULT_LIST_ROW_HEIGHT, DEFAULT_LIST_ROW_GAP);

  assert.equal(shouldUseFlipReflow(FLIP_ANIMATION_MAX_ITEMS + 1, false), false);
  assert.equal(shouldUseFlipReflow(20, true), false);
});

test("computeWindowRange caps initial mount count in O(viewport) across 100..2000 items", () => {
  const viewportHeight = 760;
  const listCounts = [];
  const gridCounts = [];

  for (const totalItems of [100, 500, 1000, 2000]) {
    const listRange = computeWindowRange({
      totalItems,
      columns: 1,
      itemHeight: DEFAULT_LIST_ROW_HEIGHT,
      rowGap: DEFAULT_LIST_ROW_GAP,
      scrollTop: 0,
      viewportHeight,
      overscanRows: LIST_OVERSCAN_ROWS,
    });
    assert.equal(listRange.isWindowed, true);
    assert.equal(listRange.startIndex, 0);
    assert.ok(listRange.endIndex <= 25, `expected <= 25 list rows mounted, got ${listRange.endIndex}`);
    assertHeightInvariant(listRange, DEFAULT_LIST_ROW_HEIGHT, DEFAULT_LIST_ROW_GAP);
    listCounts.push(listRange.endIndex - listRange.startIndex);

    const gridRange = computeWindowRange({
      totalItems,
      columns: 5,
      itemHeight: DEFAULT_GRID_CARD_HEIGHT,
      rowGap: DEFAULT_GRID_ROW_GAP,
      scrollTop: 0,
      viewportHeight,
      overscanRows: GRID_OVERSCAN_ROWS,
    });
    assert.equal(gridRange.isWindowed, true);
    assert.equal(gridRange.startIndex, 0);
    assert.ok(gridRange.endIndex <= 30, `expected <= 30 grid cards mounted, got ${gridRange.endIndex}`);
    assertHeightInvariant(gridRange, DEFAULT_GRID_CARD_HEIGHT, DEFAULT_GRID_ROW_GAP);
    gridCounts.push(gridRange.endIndex - gridRange.startIndex);
  }

  // Initial mount size stays constant regardless of whether 100 or 2000 items are loaded
  assert.equal(new Set(listCounts).size, 1);
  assert.equal(new Set(gridCounts).size, 1);
});

test("computeWindowRange maintains exact scrollHeight invariant across all scroll positions and partial grid rows", () => {
  // List view sweep (1,003 items)
  const listTotal = 1003;
  const listFull = computeWindowRange({
    totalItems: listTotal,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 720,
    overscanRows: LIST_OVERSCAN_ROWS,
  });

  for (let top = 0; top <= listFull.totalHeight + 400; top += 373) {
    const r = computeWindowRange({
      totalItems: listTotal,
      columns: 1,
      itemHeight: DEFAULT_LIST_ROW_HEIGHT,
      rowGap: DEFAULT_LIST_ROW_GAP,
      scrollTop: top,
      viewportHeight: 720,
      overscanRows: LIST_OVERSCAN_ROWS,
    });
    assert.ok(r.startIndex >= 0 && r.startIndex < r.endIndex && r.endIndex <= listTotal);
    assert.equal(r.totalHeight, listFull.totalHeight);
    assertHeightInvariant(r, DEFAULT_LIST_ROW_HEIGHT, DEFAULT_LIST_ROW_GAP);
  }

  // Responsive grid sweep across 2, 3, 4, 5 columns with non-multiple item count (1,003 items)
  for (const cols of [2, 3, 4, 5]) {
    const first = computeWindowRange({
      totalItems: listTotal,
      columns: cols,
      itemHeight: DEFAULT_GRID_CARD_HEIGHT,
      rowGap: DEFAULT_GRID_ROW_GAP,
      scrollTop: 0,
      viewportHeight: 720,
      overscanRows: GRID_OVERSCAN_ROWS,
    });
    for (let top = 0; top <= first.totalHeight + 300; top += 997) {
      const r = computeWindowRange({
        totalItems: listTotal,
        columns: cols,
        itemHeight: DEFAULT_GRID_CARD_HEIGHT,
        rowGap: DEFAULT_GRID_ROW_GAP,
        scrollTop: top,
        viewportHeight: 720,
        overscanRows: GRID_OVERSCAN_ROWS,
      });
      assert.ok(r.startIndex < r.endIndex && r.endIndex <= listTotal);
      assert.equal(r.totalHeight, first.totalHeight);
      assertHeightInvariant(r, DEFAULT_GRID_CARD_HEIGHT, DEFAULT_GRID_ROW_GAP);
    }
  }
});

test("computeWindowRange handles folder-shelf contentOffsetTop and post-filter list shrinkage cleanly", () => {
  // Tall folder shelf above pushes the loose list completely below the initial fold
  const belowFold = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 700,
    contentOffsetTop: 950,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(belowFold.startIndex, 0);
  assert.equal(belowFold.endIndex, LIST_OVERSCAN_ROWS);
  assert.equal(belowFold.topSpacerHeight, 0);
  assertHeightInvariant(belowFold, DEFAULT_LIST_ROW_HEIGHT, DEFAULT_LIST_ROW_GAP);

  // Partial overlap with folder shelf
  const partialOverlap = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 700,
    contentOffsetTop: 420,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(partialOverlap.startIndex, 0);
  assert.ok(partialOverlap.endIndex < 15, `expected reduced mount with folder shelf above, got ${partialOverlap.endIndex}`);
  assertHeightInvariant(partialOverlap, DEFAULT_LIST_ROW_HEIGHT, DEFAULT_LIST_ROW_GAP);

  // Stale deep scrollTop after filtering shrinks list from 1000 down to 4 items
  const shrunk = computeWindowRange({
    totalItems: 4,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 32000,
    viewportHeight: 700,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(shrunk.startIndex, 0);
  assert.equal(shrunk.endIndex, 4);
  assert.equal(shrunk.isWindowed, false);
});

test("isSameWindowRange suppresses intra-row scroll re-renders while detecting boundary crossings", () => {
  // Row stride is 58 + 1 = 59px; row 17 spans [1003, 1062) and viewport bottom [1724, 1736) stays inside row 29 [1711, 1770)
  const a = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 1004,
    viewportHeight: 720,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  const b = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 1016,
    viewportHeight: 720,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  const c = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 1120,
    viewportHeight: 720,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.equal(isSameWindowRange(a, b), true);
  assert.equal(isSameWindowRange(a, c), false);
});

test("computeScrollOffsetForIndex reveals deep-linked highlight targets and respects nearest alignment", () => {
  // Deep-link `?highlight=` target at index 850 inside a 1,000-item list with folder shelf offset
  const targetTop = computeScrollOffsetForIndex({
    index: 850,
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    contentOffsetTop: 320,
    scrollTop: 0,
    viewportHeight: 760,
    align: "center",
  });
  const rangeAtTarget = computeWindowRange({
    totalItems: 1000,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    contentOffsetTop: 320,
    scrollTop: targetTop,
    viewportHeight: 760,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  assert.ok(
    850 >= rangeAtTarget.startIndex && 850 < rangeAtTarget.endIndex,
    `expected index 850 inside mounted range [${rangeAtTarget.startIndex}, ${rangeAtTarget.endIndex})`,
  );

  // Deep-link target at index 1437 in a 5-column grid
  const gridTop = computeScrollOffsetForIndex({
    index: 1437,
    totalItems: 2000,
    columns: 5,
    itemHeight: DEFAULT_GRID_CARD_HEIGHT,
    rowGap: DEFAULT_GRID_ROW_GAP,
    contentOffsetTop: 120,
    scrollTop: 0,
    viewportHeight: 760,
    align: "center",
  });
  const gridRange = computeWindowRange({
    totalItems: 2000,
    columns: 5,
    itemHeight: DEFAULT_GRID_CARD_HEIGHT,
    rowGap: DEFAULT_GRID_ROW_GAP,
    contentOffsetTop: 120,
    scrollTop: gridTop,
    viewportHeight: 760,
    overscanRows: GRID_OVERSCAN_ROWS,
  });
  assert.ok(
    1437 >= gridRange.startIndex && 1437 < gridRange.endIndex,
    `expected grid index 1437 inside [${gridRange.startIndex}, ${gridRange.endIndex})`,
  );

  // `align: "nearest"` keeps scrollTop stable when the item is already fully in view
  const alreadyVisible = computeScrollOffsetForIndex({
    index: 5,
    totalItems: 100,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 120,
    viewportHeight: 760,
    align: "nearest",
  });
  assert.equal(alreadyVisible, 120);
});

test("computeNextKeyboardIndex navigates list and multi-column grid with proper clamping", () => {
  // List mode (1 column)
  assert.equal(computeNextKeyboardIndex({ currentIndex: 0, key: "ArrowDown", totalItems: 1000, columns: 1 }), 1);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 0, key: "ArrowUp", totalItems: 1000, columns: 1 }), 0);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 10, key: "ArrowRight", totalItems: 1000, columns: 1 }), null);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 10, key: "ArrowLeft", totalItems: 1000, columns: 1 }), null);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 10, key: "PageDown", totalItems: 1000, columns: 1, pageRows: 12 }), 22);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 5, key: "PageUp", totalItems: 1000, columns: 1, pageRows: 12 }), 0);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 42, key: "Home", totalItems: 1000, columns: 1 }), 0);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 42, key: "End", totalItems: 1000, columns: 1 }), 999);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 42, key: "a", totalItems: 1000, columns: 1 }), null);

  // Grid mode (5 columns, partial final row of 2 items -> total 102)
  assert.equal(computeNextKeyboardIndex({ currentIndex: 4, key: "ArrowRight", totalItems: 102, columns: 5 }), 5);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 5, key: "ArrowLeft", totalItems: 102, columns: 5 }), 4);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 4, key: "ArrowDown", totalItems: 102, columns: 5 }), 9);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 99, key: "ArrowDown", totalItems: 102, columns: 5 }), 101);
  assert.equal(computeNextKeyboardIndex({ currentIndex: 10, key: "PageDown", totalItems: 102, columns: 5, pageRows: 3 }), 25);
});

test("resolveGridColumnCount, resolveInitialViewportMetrics, and clampMeasuredRowHeight handle edge inputs", () => {
  assert.equal(resolveGridColumnCount(375), 2);
  assert.equal(resolveGridColumnCount(639), 2);
  assert.equal(resolveGridColumnCount(640), 3);
  assert.equal(resolveGridColumnCount(1023), 3);
  assert.equal(resolveGridColumnCount(1024), 4);
  assert.equal(resolveGridColumnCount(1279), 4);
  assert.equal(resolveGridColumnCount(1280), 5);
  assert.equal(resolveGridColumnCount(Number.NaN), 5);

  assert.deepEqual(resolveInitialViewportMetrics({ innerWidth: 1440, innerHeight: 900 }), {
    width: 1440,
    height: 760,
  });
  assert.deepEqual(resolveInitialViewportMetrics(null), {
    width: 1440,
    height: 760,
  });

  assert.equal(clampMeasuredRowHeight(62.4), 62);
  assert.equal(clampMeasuredRowHeight(0), DEFAULT_LIST_ROW_HEIGHT);
  assert.equal(clampMeasuredRowHeight(Number.NaN), DEFAULT_LIST_ROW_HEIGHT);
  assert.equal(clampMeasuredRowHeight(12), 44);
  assert.equal(clampMeasuredRowHeight(400), 112);
});

test("shouldLoadNextLibraryPage preserves bottom-threshold pagination contract with virtualized scrollHeight", () => {
  const listRange = computeWindowRange({
    totalItems: 200,
    columns: 1,
    itemHeight: DEFAULT_LIST_ROW_HEIGHT,
    rowGap: DEFAULT_LIST_ROW_GAP,
    scrollTop: 0,
    viewportHeight: 760,
    overscanRows: LIST_OVERSCAN_ROWS,
  });
  const scrollHeight = listRange.totalHeight + 48;

  // Near top: do not fetch yet
  assert.equal(
    shouldLoadNextLibraryPage({
      scrollHeight,
      scrollTop: 0,
      clientHeight: 760,
      hasNextPage: true,
      isFetchingNextPage: false,
    }),
    false,
  );

  // Within 320px of bottom: trigger next page
  assert.equal(
    shouldLoadNextLibraryPage({
      scrollHeight,
      scrollTop: scrollHeight - 760 - 200,
      clientHeight: 760,
      hasNextPage: true,
      isFetchingNextPage: false,
    }),
    true,
  );

  // Guarded when already fetching or no more pages
  assert.equal(
    shouldLoadNextLibraryPage({
      scrollHeight,
      scrollTop: scrollHeight - 760,
      clientHeight: 760,
      hasNextPage: true,
      isFetchingNextPage: true,
    }),
    false,
  );
  assert.equal(
    shouldLoadNextLibraryPage({
      scrollHeight,
      scrollTop: scrollHeight - 760,
      clientHeight: 760,
      hasNextPage: false,
      isFetchingNextPage: false,
    }),
    false,
  );
});

test("buildCollectionsBySourceId and computeSelectionSummary preserve O(1) lookup and full-list selection semantics", () => {
  const collections = [
    { id: "c1", name: "空间一", color: "#2563eb", sourceIds: ["s1", "s3", "s999"] },
    { id: "c2", name: "空间二", color: "#0d9488", sourceIds: ["s3", "s500"] },
  ];
  const bySource = buildCollectionsBySourceId(collections);
  assert.deepEqual(
    (bySource.get("s3") ?? []).map((c) => c.id),
    ["c1", "c2"],
  );
  assert.deepEqual(
    (bySource.get("s999") ?? []).map((c) => c.id),
    ["c1"],
  );
  assert.equal(bySource.get("s2"), undefined);

  const visibleIds = Array.from({ length: 1000 }, (_, i) => `s${i}`);
  const partial = computeSelectionSummary(visibleIds, ["s0", "s500", "s999", "outside-id"]);
  assert.equal(partial.selectedVisibleCount, 3);
  assert.equal(partial.allVisibleSelected, false);
  assert.equal(partial.someVisibleSelected, true);
  assert.equal(partial.selectedSet.has("s999"), true);

  const all = computeSelectionSummary(visibleIds, visibleIds);
  assert.equal(all.selectedVisibleCount, 1000);
  assert.equal(all.allVisibleSelected, true);
  assert.equal(all.someVisibleSelected, false);
});

test("LibraryPage, LibrarySourceCollection, and library.css wire windowing without breaking styling contracts", () => {
  const libPage = fs.readFileSync(
    path.join(FRONTEND_ROOT, "src/v2/features/library/LibraryPage.tsx"),
    "utf8",
  );
  const collectionSrc = fs.readFileSync(
    path.join(FRONTEND_ROOT, "src/v2/features/library/LibrarySourceCollection.tsx"),
    "utf8",
  );
  const libCss = fs.readFileSync(
    path.join(FRONTEND_ROOT, "src/v2/styles/library.css"),
    "utf8",
  );

  assert.match(libPage, /<LibrarySourceCollection\b/);
  assert.match(libPage, /shouldLoadNextLibraryPage/);
  assert.match(libPage, /computeSelectionSummary/);
  assert.match(libPage, /buildCollectionsBySourceId/);
  assert.match(libPage, /FLIP_ANIMATION_MAX_ITEMS/);

  assert.match(collectionSrc, /computeWindowRange/);
  assert.match(collectionSrc, /computeNextKeyboardIndex/);
  assert.match(collectionSrc, /computeScrollOffsetForIndex/);
  assert.match(collectionSrc, /aria-rowcount=/);
  assert.match(collectionSrc, /aria-rowindex=/);
  assert.match(collectionSrc, /data-windowed=/);
  assert.match(collectionSrc, /LazySourceActionsMenu/);

  assert.match(libCss, /\.kn-lib-virtual-rows\b/);
  assert.match(libCss, /\.kn-lib-virtual-spacer\b/);
  assert.doesNotMatch(libCss, /!important/);
});
