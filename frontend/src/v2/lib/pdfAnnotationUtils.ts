import type { PdfLayoutLine, SourceVersion } from "../../types";

export type PdfNormRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PdfRotation = 0 | 90 | 180 | 270;

// Blink can resolve the last pixel of a scaled run to the penultimate caret
// on a backwards drag. Preserve native offsets everywhere inside the run.
export function pdfRunEdge(
  box: { left: number; top: number; width: number; height: number },
  point: { x: number; y: number },
  rotation: PdfRotation,
): "start" | "end" | null {
  const vertical = rotation === 90 || rotation === 270;
  const length = vertical ? box.height : box.width;
  const position = vertical ? point.y - box.top : point.x - box.left;
  if (length <= 0 || position < 0 || position > length) return null;
  const offset = rotation >= 180 ? length - position : position;
  const tolerance = Math.min(1.5, length / 4);
  return offset <= tolerance ? "start" : offset >= length - tolerance ? "end" : null;
}

export function normalizeRotation(deg: number): PdfRotation {
  if (!Number.isFinite(deg)) return 0;
  const mod = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * Combine a PDF page's inherent /Rotate metadata with the user's manual viewer rotation.
 */
export function effectivePageRotation(
  pageRotate: number | null | undefined,
  userRotation: PdfRotation,
): PdfRotation {
  return normalizeRotation((pageRotate ?? 0) + userRotation);
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function round6(v: number): number {
  return Math.round(v * 1_000_000) / 1_000_000;
}

export function clampNormRect(rect: PdfNormRect): PdfNormRect {
  const x = clamp01(rect.x);
  const y = clamp01(rect.y);
  const w = Math.min(1 - x, Math.max(0, Number.isFinite(rect.w) ? rect.w : 0));
  const h = Math.min(1 - y, Math.max(0, Number.isFinite(rect.h) ? rect.h : 0));
  return { x: round6(x), y: round6(y), w: round6(w), h: round6(h) };
}

/**
 * Convert a rectangle in unrotated CropBox page space [0,1]^2 into rotated display space [0,1]^2.
 */
export function rotateNormRectForDisplay(
  rect: PdfNormRect,
  rotation: PdfRotation,
): PdfNormRect {
  const { x, y, w, h } = clampNormRect(rect);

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
 * Merge adjacent horizontal rectangles on the same visual line while preserving separate lines and columns.
 */
export function mergeLineNormRects(
  rects: readonly PdfNormRect[],
  options?: { yTol?: number; xGap?: number },
): PdfNormRect[] {
  const valid = rects
    .map(clampNormRect)
    .filter((r) => r.w >= 0.001 && r.h >= 0.001);
  if (valid.length <= 1) return valid;

  const yTol = options?.yTol ?? 0.008;
  const xGap = options?.xGap ?? 0.014;
  const sorted = [...valid].sort((a, b) => (Math.abs(a.y - b.y) <= yTol ? a.x - b.x : a.y - b.y));
  const merged: PdfNormRect[] = [];

  for (const r of sorted) {
    const prev = merged[merged.length - 1];
    if (prev) {
      const prevMidY = prev.y + prev.h / 2;
      const curMidY = r.y + r.h / 2;
      const heightTol = Math.max(yTol, Math.min(prev.h, r.h) * 0.65);
      const sameLine = Math.abs(prevMidY - curMidY) <= heightTol;
      const closeX = r.x <= prev.x + prev.w + xGap && r.x + r.w >= prev.x - xGap;
      if (sameLine && closeX) {
        const left = Math.min(prev.x, r.x);
        const top = Math.min(prev.y, r.y);
        const right = Math.max(prev.x + prev.w, r.x + r.w);
        const bottom = Math.max(prev.y + prev.h, r.y + r.h);
        merged[merged.length - 1] = clampNormRect({
          x: left,
          y: top,
          w: right - left,
          h: bottom - top,
        });
        continue;
      }
    }
    merged.push(r);
  }
  return merged;
}

/**
 * Compute intersection ratio of rectangle `item` inside rectangle `box` (in [0, 1]).
 */
export function rectOverlapRatio(item: PdfNormRect, box: PdfNormRect): number {
  const area = item.w * item.h;
  if (area <= 0 || box.w <= 0 || box.h <= 0) return 0;
  const left = Math.max(item.x, box.x);
  const top = Math.max(item.y, box.y);
  const right = Math.min(item.x + item.w, box.x + box.w);
  const bottom = Math.min(item.y + item.h, box.y + box.h);
  if (right <= left || bottom <= top) return 0;
  return ((right - left) * (bottom - top)) / area;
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

/**
 * Convert a JavaScript UTF-16 code-unit index into a Unicode code-point index
 * (matching Python string indexing for emoji, CJK Extension B+ rare glyphs, and combining marks).
 */
export function utf16IndexToCodePoint(text: string, utf16Index: number): number {
  const clamped = Math.max(0, Math.min(text.length, Math.trunc(utf16Index)));
  let cp = 0;
  let i = 0;
  while (i < clamped) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 2;
        cp += 1;
        continue;
      }
    }
    i += 1;
    cp += 1;
  }
  return cp;
}

/**
 * Convert a Unicode code-point index (Python `str` offset) into a JavaScript UTF-16 index.
 */
export function codePointToUtf16Index(text: string, codePointIndex: number): number {
  const target = Math.max(0, Math.trunc(codePointIndex));
  let cp = 0;
  let i = 0;
  while (i < text.length && cp < target) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 2;
        cp += 1;
        continue;
      }
    }
    i += 1;
    cp += 1;
  }
  return i;
}

/**
 * Convert a JS UTF-16 [start, end) range into canonical Python Unicode code-point [start, end).
 */
export function utf16RangeToCodePointRange(
  text: string,
  startUtf16: number,
  endUtf16: number,
): { start: number; end: number } {
  const lo = Math.min(startUtf16, endUtf16);
  const hi = Math.max(startUtf16, endUtf16);
  return {
    start: utf16IndexToCodePoint(text, lo),
    end: utf16IndexToCodePoint(text, hi),
  };
}

/**
 * Slice a JS string by half-open Unicode code-point range [startCp, endCp).
 */
export function sliceByCodePoints(text: string, startCp: number, endCp: number): string {
  const startUtf16 = codePointToUtf16Index(text, startCp);
  const endUtf16 = codePointToUtf16Index(text, Math.max(startCp, endCp));
  return text.slice(startUtf16, endUtf16);
}

export type PdfFocusSegment = { page: number; text: string; rects: readonly PdfNormRect[] };

// PDF.js and PDFium can insert different line breaks. Retain a map from each
// search-string UTF-16 position back to an immutable Python code-point offset.
function matchPage(lines: PdfLayoutLine[], segment: PdfFocusSegment) {
  const needle = segment.text.replace(/\s/g, "");
  if (!needle || !segment.rects.length) return null;
  let body = "";
  const positions: { offset: number; line: PdfLayoutLine }[] = [];
  for (const line of lines) {
    let offset = line.start;
    for (const char of line.text) {
      if (!/\s/.test(char)) {
        body += char;
        for (let i = 0; i < char.length; i++) positions.push({ offset, line });
      }
      offset++;
    }
    if (offset !== line.end) return null;
  }
  function touches(pos: typeof positions[number], glyph: boolean) {
    const { line, offset } = pos;
    const [x, y, w, h] = (glyph && line.glyphs?.[offset - line.start]) || line.rect;
    return segment.rects.some(r => rectOverlapRatio({ x, y, w, h }, r) > 0);
  }
  const candidates = [];
  for (let i = body.indexOf(needle); i !== -1; i = body.indexOf(needle, i + 1)) {
    const first = positions[i];
    const last = positions[i + needle.length - 1];
    if (touches(first, false) && touches(last, false)) candidates.push({ first, last });
  }
  // Within one line even two identical words have the same line rectangle.
  const matches = candidates.length > 1
    ? candidates.filter(({ first, last }) => touches(first, true) && touches(last, true))
    : candidates;
  if (matches.length !== 1) return null;
  return { start: matches[0].first.offset, end: matches[0].last.offset + 1 };
}

export function resolvePdfFocus(
  version: Pick<SourceVersion, "id" | "parsed_content" | "structure">,
  segments: readonly PdfFocusSegment[],
): { start: number; quote: string } | null {
  const layout = version.structure?.layout;
  const content = version.parsed_content;
  if (!content || !segments.length || layout?.version_id !== version.id ||
      layout.original.status !== "matched" || !layout.original.pages) return null;
  const pages = new Map(layout.original.pages.map(p => [p.page, p.lines]));
  let start = -1;
  let end = 0;
  let expected = "";
  for (const [i, segment] of segments.entries()) {
    const span = matchPage(pages.get(segment.page) ?? [], segment);
    if (!span || span.start < end || span.start >= span.end) return null;
    if (i === 0) start = span.start;
    else {
      if (segment.page !== segments[i - 1].page + 1) return null;
      // The parser inserts a page heading between PDF pages.
      expected += "##第" + segment.page + "页";
    }
    expected += segment.text.replace(/\s/g, "");
    end = span.end;
  }
  const quote = sliceByCodePoints(content, start, end);
  // A single focus span must never smuggle in skipped diagrams or paragraphs.
  return quote.replace(/\s/g, "") === expected ? { start, quote } : null;
}
