/**
 * Pure windowing & navigation math for LibraryPage long lists and responsive grids.
 * Kept free of React/DOM runtime dependencies so it executes cleanly in Node tests.
 */

export const DEFAULT_LIST_ROW_HEIGHT = 58;
export const DEFAULT_LIST_ROW_GAP = 1;
export const DEFAULT_GRID_CARD_HEIGHT = 248;
export const DEFAULT_GRID_ROW_GAP = 20;
export const DEFAULT_VIEWPORT_HEIGHT = 760;
export const DEFAULT_VIEWPORT_WIDTH = 1440;
export const LIST_OVERSCAN_ROWS = 6;
export const GRID_OVERSCAN_ROWS = 2;
export const FLIP_ANIMATION_MAX_ITEMS = 40;
export const LIBRARY_NEXT_PAGE_THRESHOLD_PX = 320;
export const MIN_MEASURED_ROW_HEIGHT = 44;
export const MAX_MEASURED_ROW_HEIGHT = 112;

export type ViewportMetrics = {
  width: number;
  height: number;
};

export type WindowRangeInput = {
  totalItems: number;
  columns: number;
  itemHeight: number;
  rowGap: number;
  scrollTop: number;
  viewportHeight: number;
  contentOffsetTop?: number;
  overscanRows: number;
};

export type WindowRangeResult = {
  totalRows: number;
  columns: number;
  rowStride: number;
  startRow: number;
  endRow: number;
  startIndex: number;
  endIndex: number;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
  totalHeight: number;
  isWindowed: boolean;
};

export type ScrollToIndexInput = {
  index: number;
  totalItems: number;
  columns: number;
  itemHeight: number;
  rowGap: number;
  contentOffsetTop?: number;
  scrollTop: number;
  viewportHeight: number;
  align?: "nearest" | "start" | "center";
};

export type KeyboardNavInput = {
  currentIndex: number;
  key: string;
  totalItems: number;
  columns: number;
  pageRows?: number;
};

export type NextPageTriggerInput = {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  thresholdPx?: number;
};

export type SelectionSummary = {
  selectedSet: Set<string>;
  selectedVisibleCount: number;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
};

/**
 * Matches Tailwind responsive grid breakpoints in LibraryPage:
 * `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`.
 */
export function resolveGridColumnCount(viewportWidth: number): number {
  const safeWidth =
    Number.isFinite(viewportWidth) && viewportWidth > 0
      ? viewportWidth
      : DEFAULT_VIEWPORT_WIDTH;
  if (safeWidth >= 1280) return 5;
  if (safeWidth >= 1024) return 4;
  if (safeWidth >= 640) return 3;
  return 2;
}

/**
 * Estimates initial viewport geometry before ResizeObserver fires so first mount
 * immediately bounds DOM count without an unwindowed flash.
 */
export function resolveInitialViewportMetrics(
  win?: { innerWidth?: number; innerHeight?: number } | null,
): ViewportMetrics {
  const rawWidth = win?.innerWidth;
  const rawHeight = win?.innerHeight;
  const width =
    typeof rawWidth === "number" && Number.isFinite(rawWidth) && rawWidth > 0
      ? rawWidth
      : DEFAULT_VIEWPORT_WIDTH;
  const height =
    typeof rawHeight === "number" && Number.isFinite(rawHeight) && rawHeight > 0
      ? Math.max(360, Math.min(1440, Math.round(rawHeight - 140)))
      : DEFAULT_VIEWPORT_HEIGHT;
  return { width, height };
}

export function clampMeasuredRowHeight(
  measuredHeight: number,
  fallback = DEFAULT_LIST_ROW_HEIGHT,
): number {
  if (!Number.isFinite(measuredHeight) || measuredHeight <= 0) {
    return fallback;
  }
  const rounded = Math.round(measuredHeight);
  return Math.max(MIN_MEASURED_ROW_HEIGHT, Math.min(MAX_MEASURED_ROW_HEIGHT, rounded));
}

/**
 * Computes exact rendered row/item slice and top/bottom spacer heights so total
 * scrollHeight stays invariant across scroll positions.
 */
export function computeWindowRange(input: WindowRangeInput): WindowRangeResult {
  const safeItems = Number.isFinite(input.totalItems)
    ? Math.max(0, Math.floor(input.totalItems))
    : 0;
  const safeCols = Number.isFinite(input.columns)
    ? Math.max(1, Math.floor(input.columns))
    : 1;
  const safeItemHeight =
    Number.isFinite(input.itemHeight) && input.itemHeight > 0
      ? input.itemHeight
      : DEFAULT_LIST_ROW_HEIGHT;
  const safeRowGap =
    Number.isFinite(input.rowGap) && input.rowGap >= 0 ? input.rowGap : 0;
  const rowStride = safeItemHeight + safeRowGap;
  const safeViewport =
    Number.isFinite(input.viewportHeight) && input.viewportHeight > 0
      ? Math.max(safeItemHeight, input.viewportHeight)
      : DEFAULT_VIEWPORT_HEIGHT;
  const safeOffset =
    typeof input.contentOffsetTop === "number" &&
    Number.isFinite(input.contentOffsetTop) &&
    input.contentOffsetTop > 0
      ? input.contentOffsetTop
      : 0;
  const safeScrollTop =
    Number.isFinite(input.scrollTop) && input.scrollTop > 0 ? input.scrollTop : 0;
  const safeOverscan =
    Number.isFinite(input.overscanRows) && input.overscanRows >= 0
      ? Math.floor(input.overscanRows)
      : 0;

  if (safeItems === 0) {
    return {
      totalRows: 0,
      columns: safeCols,
      rowStride,
      startRow: 0,
      endRow: 0,
      startIndex: 0,
      endIndex: 0,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0,
      totalHeight: 0,
      isWindowed: false,
    };
  }

  const totalRows = Math.ceil(safeItems / safeCols);
  const totalHeight = totalRows * safeItemHeight + Math.max(0, totalRows - 1) * safeRowGap;
  const relTop = safeScrollTop - safeOffset;
  const relBottom = safeScrollTop + safeViewport - safeOffset;

  let startRow: number;
  let endRow: number;

  if (relBottom <= 0) {
    // List begins below the current viewport (e.g. tall folder shelf above).
    // Keep a small leading slice mounted so keyboard Tab and downward scroll are seamless.
    startRow = 0;
    endRow = Math.min(totalRows, Math.max(1, safeOverscan));
  } else if (relTop >= totalHeight) {
    // Viewport sits below the list bottom (e.g. footer or after filtering shrinks items).
    startRow = Math.max(0, totalRows - Math.max(1, safeOverscan));
    endRow = totalRows;
  } else {
    const visibleStartRow = Math.max(0, Math.floor(Math.max(0, relTop) / rowStride));
    const visibleEndRow = Math.min(
      totalRows,
      Math.max(visibleStartRow + 1, Math.ceil(Math.min(totalHeight, relBottom) / rowStride)),
    );
    startRow = Math.max(0, visibleStartRow - safeOverscan);
    endRow = Math.min(totalRows, Math.max(visibleEndRow + safeOverscan, startRow + 1));
  }

  const startIndex = Math.min(safeItems, startRow * safeCols);
  const endIndex = Math.min(safeItems, endRow * safeCols);
  const topSpacerHeight = startRow * rowStride;
  const bottomSpacerHeight = Math.max(0, totalRows - endRow) * rowStride;

  return {
    totalRows,
    columns: safeCols,
    rowStride,
    startRow,
    endRow,
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    totalHeight,
    isWindowed: startIndex > 0 || endIndex < safeItems,
  };
}

export function isSameWindowRange(a: WindowRangeResult, b: WindowRangeResult): boolean {
  return (
    a.startRow === b.startRow &&
    a.endRow === b.endRow &&
    a.startIndex === b.startIndex &&
    a.endIndex === b.endIndex &&
    a.columns === b.columns &&
    a.rowStride === b.rowStride &&
    a.topSpacerHeight === b.topSpacerHeight &&
    a.bottomSpacerHeight === b.bottomSpacerHeight
  );
}

/**
 * Computes scroll container `scrollTop` that reveals `index` under the requested alignment.
 */
export function computeScrollOffsetForIndex(input: ScrollToIndexInput): number {
  const safeItems = Math.max(0, Math.floor(input.totalItems));
  if (safeItems === 0) return 0;

  const safeCols = Math.max(1, Math.floor(input.columns));
  const clampedIndex = Math.max(0, Math.min(safeItems - 1, Math.floor(input.index)));
  const safeItemHeight = Math.max(1, input.itemHeight);
  const safeRowGap = Math.max(0, input.rowGap);
  const rowStride = safeItemHeight + safeRowGap;
  const safeOffset = Math.max(0, input.contentOffsetTop ?? 0);
  const safeScrollTop = Math.max(0, input.scrollTop);
  const safeViewport = Math.max(safeItemHeight, input.viewportHeight);
  const align = input.align ?? "nearest";

  const row = Math.floor(clampedIndex / safeCols);
  const rowTop = safeOffset + row * rowStride;
  const rowBottom = rowTop + safeItemHeight;

  if (align === "start") {
    return Math.max(0, Math.round(rowTop));
  }
  if (align === "center") {
    return Math.max(0, Math.round(rowTop - (safeViewport - safeItemHeight) / 2));
  }
  if (rowTop < safeScrollTop) {
    return Math.max(0, Math.round(rowTop));
  }
  if (rowBottom > safeScrollTop + safeViewport) {
    return Math.max(0, Math.round(rowBottom - safeViewport));
  }
  return Math.round(safeScrollTop);
}

/**
 * Resolves keyboard navigation across both 1-column list tables and multi-column grids.
 * Returns null for unhandled keys so standard browser behavior is never hijacked.
 */
export function computeNextKeyboardIndex(input: KeyboardNavInput): number | null {
  const safeItems = Math.max(0, Math.floor(input.totalItems));
  if (safeItems === 0) return null;

  const safeCols = Math.max(1, Math.floor(input.columns));
  const current = Math.max(0, Math.min(safeItems - 1, Math.floor(input.currentIndex)));
  const pageStep = Math.max(1, Math.floor(input.pageRows ?? 6)) * safeCols;

  switch (input.key) {
    case "ArrowDown":
      return Math.min(safeItems - 1, current + safeCols);
    case "ArrowUp":
      return Math.max(0, current - safeCols);
    case "ArrowRight":
      return safeCols > 1 ? Math.min(safeItems - 1, current + 1) : null;
    case "ArrowLeft":
      return safeCols > 1 ? Math.max(0, current - 1) : null;
    case "Home":
      return 0;
    case "End":
      return safeItems - 1;
    case "PageDown":
      return Math.min(safeItems - 1, current + pageStep);
    case "PageUp":
      return Math.max(0, current - pageStep);
    default:
      return null;
  }
}

export function shouldLoadNextLibraryPage(input: NextPageTriggerInput): boolean {
  if (!input.hasNextPage || input.isFetchingNextPage) return false;
  const threshold = input.thresholdPx ?? LIBRARY_NEXT_PAGE_THRESHOLD_PX;
  const remaining = input.scrollHeight - input.scrollTop - input.clientHeight;
  return Number.isFinite(remaining) && remaining < threshold;
}

export function buildCollectionsBySourceId<T extends { sourceIds: readonly string[] }>(
  collections: readonly T[],
): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const collection of collections) {
    for (const sourceId of collection.sourceIds) {
      const bucket = index.get(sourceId);
      if (bucket) bucket.push(collection);
      else index.set(sourceId, [collection]);
    }
  }
  return index;
}

export function computeSelectionSummary(
  visibleIds: readonly string[],
  selectedIds: readonly string[],
): SelectionSummary {
  const selectedSet = new Set(selectedIds);
  if (visibleIds.length === 0 || selectedSet.size === 0) {
    return {
      selectedSet,
      selectedVisibleCount: 0,
      allVisibleSelected: false,
      someVisibleSelected: false,
    };
  }
  let selectedVisibleCount = 0;
  for (const id of visibleIds) {
    if (selectedSet.has(id)) selectedVisibleCount += 1;
  }
  const allVisibleSelected = selectedVisibleCount === visibleIds.length;
  return {
    selectedSet,
    selectedVisibleCount,
    allVisibleSelected,
    someVisibleSelected: selectedVisibleCount > 0 && !allVisibleSelected,
  };
}

export function shouldUseFlipReflow(totalItems: number, isWindowed: boolean): boolean {
  return !isWindowed && totalItems > 0 && totalItems <= FLIP_ANIMATION_MAX_ITEMS;
}
