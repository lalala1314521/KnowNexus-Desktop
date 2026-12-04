export type ContentWidthOptions = {
  minWidth?: number;
  edgeBudget?: number;
  defaultMin?: number;
  defaultMax?: number;
  defaultRatio?: number;
};

export const DEFAULT_CONTENT_WIDTH_OPTIONS: Required<ContentWidthOptions> = {
  minWidth: 560,
  edgeBudget: 96,
  defaultMin: 680,
  defaultMax: 920,
  defaultRatio: 0.64,
};

/** Resolve the displayed centered column width (px) for a measured container width. */
export function resolveContentColumnWidth(
  columnWidth: number,
  preference: number | null,
  options?: ContentWidthOptions,
): number {
  const cfg = { ...DEFAULT_CONTENT_WIDTH_OPTIONS, ...options };
  if (!Number.isFinite(columnWidth) || columnWidth <= 0) {
    return preference !== null && Number.isFinite(preference)
      ? Math.round(Math.max(cfg.minWidth, preference))
      : cfg.defaultMin;
  }

  const maxAllowed = Math.max(cfg.minWidth, Math.floor(columnWidth - cfg.edgeBudget));
  if (preference !== null && Number.isFinite(preference) && preference > 0) {
    return Math.round(Math.min(Math.max(preference, cfg.minWidth), maxAllowed));
  }

  const adaptive = Math.max(cfg.defaultMin, Math.min(columnWidth * cfg.defaultRatio, cfg.defaultMax));
  return Math.round(Math.min(adaptive, maxAllowed));
}

/** Symmetric outward drag math: dragging either edge by dx widens/narrows the centered column by 2*dx. */
export function computeOutwardDragWidth(
  side: "left" | "right",
  baseWidth: number,
  originX: number,
  currentX: number,
): number {
  const dx = currentX - originX;
  const outward = side === "right" ? dx : -dx;
  return Math.round(baseWidth + outward * 2);
}

/** Compute an adaptive max-height cap for the AI companion composer so it never crowds out answers. */
export function resolveComposerMaxHeight(viewportHeight: number, compactIsland = false): number {
  const safeVh = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 800;
  if (compactIsland) {
    return Math.min(148, Math.max(92, Math.floor(safeVh * 0.22)));
  }
  return Math.min(200, Math.max(120, Math.floor(safeVh * 0.28)));
}

/** Compute clamped textarea height and scrollbar mode from its natural scrollHeight. */
export function computeAutoTextareaHeight(
  scrollHeight: number,
  minHeight: number,
  maxHeight: number,
): { height: number; overflowY: "hidden" | "auto" } {
  const safeMin = Math.max(24, Math.round(minHeight));
  const safeMax = Math.max(safeMin, Math.round(maxHeight));
  const safeScroll = Number.isFinite(scrollHeight) ? scrollHeight : safeMin;
  const clamped = Math.max(safeMin, Math.min(safeScroll, safeMax));
  return {
    height: Math.ceil(clamped),
    overflowY: safeScroll > safeMax + 1 ? "auto" : "hidden",
  };
}
