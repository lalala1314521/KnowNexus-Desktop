export type PdfNormRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PdfRotation = 0 | 90 | 180 | 270;

export function normalizeRotation(deg: number): PdfRotation {
  const mod = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function round6(v: number): number {
  return Math.round(v * 1_000_000) / 1_000_000;
}

/**
 * Convert a rectangle in unrotated page space [0,1]^2 into rotated display space [0,1]^2.
 */
export function rotateNormRectForDisplay(
  rect: PdfNormRect,
  rotation: PdfRotation,
): PdfNormRect {
  const x = clamp01(rect.x);
  const y = clamp01(rect.y);
  const w = Math.min(1 - x, Math.max(0, rect.w));
  const h = Math.min(1 - y, Math.max(0, rect.h));

  switch (rotation) {
    case 90:
      return {
        x: round6(clamp01(1 - (y + h))),
        y: round6(x),
        w: round6(h),
        h: round6(w),
      };
    case 180:
      return {
        x: round6(clamp01(1 - (x + w))),
        y: round6(clamp01(1 - (y + h))),
        w: round6(w),
        h: round6(h),
      };
    case 270:
      return {
        x: round6(y),
        y: round6(clamp01(1 - (x + w))),
        w: round6(h),
        h: round6(w),
      };
    case 0:
    default:
      return { x: round6(x), y: round6(y), w: round6(w), h: round6(h) };
  }
}

/**
 * Convert a rectangle captured in rotated display space [0,1]^2 back to canonical unrotated page space [0,1]^2.
 */
export function unrotateNormRectFromDisplay(
  rect: PdfNormRect,
  rotation: PdfRotation,
): PdfNormRect {
  const inverse = normalizeRotation(360 - rotation);
  return rotateNormRectForDisplay(rect, inverse);
}

/**
 * Convert raw pixel client rects relative to a page box into canonical unrotated normalized rects.
 */
export function clientRectsToCanonicalNormRects(
  clientRects: Array<{ left: number; top: number; width: number; height: number }>,
  pageBox: { left: number; top: number; width: number; height: number },
  rotation: PdfRotation,
): PdfNormRect[] {
  if (pageBox.width <= 0 || pageBox.height <= 0) return [];
  const out: PdfNormRect[] = [];
  for (const r of clientRects) {
    if (r.width < 2 || r.height < 2) continue;
    const x1 = clamp01((r.left - pageBox.left) / pageBox.width);
    const y1 = clamp01((r.top - pageBox.top) / pageBox.height);
    const x2 = clamp01((r.left + r.width - pageBox.left) / pageBox.width);
    const y2 = clamp01((r.top + r.height - pageBox.top) / pageBox.height);
    const w = x2 - x1;
    const h = y2 - y1;
    if (w < 0.002 || h < 0.002) continue;
    out.push(unrotateNormRectFromDisplay({ x: x1, y: y1, w, h }, rotation));
  }
  return out;
}
