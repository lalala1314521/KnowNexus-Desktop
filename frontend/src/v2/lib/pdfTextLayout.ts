/**
 * Unified PDF.js text layout, recursive XY-Cut reading order, figure-band
 * classification, and post-selection correction engine.
 *
 * Pure TypeScript module (zero required DOM dependencies for core layout &
 * selection math) so every multi-column, mixed-figure, rotation, reverse-drag,
 * and cross-page scenario can be deterministically unit-tested in Node.
 */

import type { PdfNormRect } from "./pdfAnnotationUtils";

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

function round6(v: number): number {
  return Math.round(v * 1_000_000) / 1_000_000;
}

function clampNormRect(rect: PdfNormRect): PdfNormRect {
  const x = clamp01(rect.x);
  const y = clamp01(rect.y);
  const w = Math.min(1 - x, Math.max(0, Number.isFinite(rect.w) ? rect.w : 0));
  const h = Math.min(1 - y, Math.max(0, Number.isFinite(rect.h) ? rect.h : 0));
  return { x: round6(x), y: round6(y), w: round6(w), h: round6(h) };
}

function mergeLineNormRects(
  rects: readonly PdfNormRect[],
  options?: { yTol?: number; xGap?: number },
): PdfNormRect[] {
  const valid = rects.map(clampNormRect).filter((r) => r.w >= 0.001 && r.h >= 0.001);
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

function rectOverlapRatio(item: PdfNormRect, box: PdfNormRect): number {
  const area = item.w * item.h;
  if (area <= 0 || box.w <= 0 || box.h <= 0) return 0;
  const left = Math.max(item.x, box.x);
  const top = Math.max(item.y, box.y);
  const right = Math.min(item.x + item.w, box.x + box.w);
  const bottom = Math.min(item.y + item.h, box.y + box.h);
  if (right <= left || bottom <= top) return 0;
  return ((right - left) * (bottom - top)) / area;
}

export type PdfRawTextItem = {
  str: string;
  dir?: string;
  width: number;
  height: number;
  transform: readonly number[];
  fontName: string;
  hasEOL?: boolean;
};

export type PdfTextStyleEntry = {
  fontFamily?: string;
  ascent?: number;
  descent?: number;
  vertical?: boolean;
};

export type PdfRawTextContent = {
  items: ReadonlyArray<PdfRawTextItem | { type: string; [key: string]: unknown }>;
  styles: Record<string, PdfTextStyleEntry>;
  lang?: string | null;
};

export type PdfRawViewportDims = {
  pageX: number;
  pageY: number;
  pageWidth: number;
  pageHeight: number;
};

export type PdfGraphicBox = {
  kind: "image" | "drawing";
  /** Canonical unrotated CropBox normalized rect [0,1]^2 (top-left origin). */
  rect: PdfNormRect;
};

export type PdfBlockKind = "body" | "caption" | "figure";

export type PdfLaidOutItem = {
  /** 0-based index in the reordered output items array (matches TextLayer textDivs 1:1). */
  readingIndex: number;
  /** Original index among text items before reordering. */
  sourceIndex: number;
  /** Region ID assigned by XY-Cut / spanning band segmentation. */
  regionId: number;
  /** Visual line ID assigned within the page. */
  lineId: number;
  /** Column ordinal within its horizontal band (0 = full-width or left column, 1 = right, ...). */
  columnIndex: number;
  /** Semantic layout role used by post-selection filtering. */
  blockKind: PdfBlockKind;
  /** Canonical unrotated CropBox normalized rect [0,1]^2 (top-left origin). */
  rect: PdfNormRect;
  /** Effective font size in PDF points. */
  fontSize: number;
  /** Exact text run string (always non-empty). */
  str: string;
  /** True when the glyph run is rotated (e.g., vertical Y-axis chart labels). */
  rotatedGlyph: boolean;
  /** Reordered item ready for PDF.js TextLayer. */
  rawItem: PdfRawTextItem;
};

export type PdfPageLayoutResult = {
  items: PdfLaidOutItem[];
  textContent: PdfRawTextContent;
  regionCount: number;
  isMultiColumn: boolean;
  figureBands: PdfNormRect[];
};

export type PdfSelectionEndpoint = {
  pageNumber: number;
  readingIndex: number;
  /** UTF-16 offset within item.str */
  charOffset: number;
};

export type PdfPageSelectionSegment = {
  page: number;
  text: string;
  rects: PdfNormRect[];
  startReadingIndex: number;
  endReadingIndex: number;
};

export type CorrectedPdfSelection = {
  text: string;
  pages: PdfPageSelectionSegment[];
  startPage: number;
  endPage: number;
  includesFigureLabels: boolean;
  excludedFigureItems: number;
  excludedCaptionItems: number;
};

export type PdfBoxSelectionResult = {
  text: string;
  caption: string;
  hasFigureItems: boolean;
  itemCount: number;
  kind: "image" | "figure_with_text" | "text_excerpt";
};

type InternalFragment = {
  sourceIndex: number;
  rawItem: PdfRawTextItem;
  str: string;
  x: number;
  y: number;
  right: number;
  bottom: number;
  baselineY: number;
  em: number;
  rotatedGlyph: boolean;
};

type VisualLine = {
  id: number;
  fragments: InternalFragment[];
  text: string;
  x: number;
  y: number;
  right: number;
  bottom: number;
  baselineY: number;
  em: number;
  rotatedGlyph: boolean;
};

const FIGURE_CAPTION_RE =
  /^(?:fig(?:ure)?\.?|chart|diagram|scheme|algorithm|图|附图|流程图|示意图|算法)\s*[0-9A-Za-z一二三四五六七八九十]+(?:[.\-][0-9A-Za-z]+)?(?:\s*[:：.\-—]|\s+\S)/i;

const TABLE_CAPTION_RE =
  /^(?:table|tab\.?|表|附表)\s*[0-9A-Za-z一二三四五六七八九十]+(?:[.\-][0-9A-Za-z]+)?(?:\s*[:：.\-—]|\s+\S)/i;

const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;

function isTextItem(item: unknown): item is PdfRawTextItem {
  if (!item || typeof item !== "object") return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.str === "string" &&
    Array.isArray(rec.transform) &&
    rec.transform.length >= 6 &&
    typeof rec.fontName === "string"
  );
}

function median(values: readonly number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function multiplyTransform(
  m1: readonly number[],
  m2: readonly number[],
): [number, number, number, number, number, number] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyPoint(
  m: readonly number[],
  x: number,
  y: number,
): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/**
 * Extract canonical unrotated CropBox bounding boxes for images and clustered
 * vector drawings from a PDF.js page operator list.
 *
 * Designed with an operation-count guard so huge CAD/map vector streams stay instant.
 */
export function extractPdfGraphicBoxesFromOperatorList(
  opList: { fnArray: ArrayLike<number>; argsArray: ArrayLike<unknown> },
  ops: Partial<{
    save: number;
    restore: number;
    transform: number;
    paintImageXObject: number;
    paintInlineImageXObject: number;
    paintImageMaskXObject: number;
    paintImageXObjectRepeat: number;
    constructPath: number;
    clip: number;
    eoClip: number;
    endPath: number;
  }>,
  rawDims: PdfRawViewportDims,
  maxOps = 25_000,
): PdfGraphicBox[] {
  const { pageX, pageY, pageWidth, pageHeight } = rawDims;
  if (pageWidth <= 0 || pageHeight <= 0) return [];
  const total = Math.min(opList.fnArray.length, maxOps);
  if (total === 0) return [];

  const stack: Array<[number, number, number, number, number, number]> = [];
  let ctm: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  const rawBoxes: PdfGraphicBox[] = [];

  const toNormBox = (minX: number, minY: number, maxX: number, maxY: number): PdfNormRect | null => {
    const corners: Array<[number, number]> = [
      applyPoint(ctm, minX, minY),
      applyPoint(ctm, maxX, minY),
      applyPoint(ctm, maxX, maxY),
      applyPoint(ctm, minX, maxY),
    ];
    let lx = Infinity;
    let rx = -Infinity;
    let by = Infinity;
    let ty = -Infinity;
    for (const [cx, cy] of corners) {
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
      if (cx < lx) lx = cx;
      if (cx > rx) rx = cx;
      if (cy < by) by = cy;
      if (cy > ty) ty = cy;
    }
    const left = Math.max(0, lx - pageX);
    const right = Math.min(pageWidth, rx - pageX);
    const top = Math.max(0, pageY + pageHeight - ty);
    const bottom = Math.min(pageHeight, pageY + pageHeight - by);
    if (right <= left || bottom <= top) return null;
    const w = (right - left) / pageWidth;
    const h = (bottom - top) / pageHeight;
    // Skip full-page background fills and tiny noise fragments.
    if (w * h > 0.88) return null;
    if (right - left < 6 && bottom - top < 6) return null;
    return clampNormRect({ x: left / pageWidth, y: top / pageHeight, w, h });
  };

  for (let i = 0; i < total; i += 1) {
    const fn = opList.fnArray[i];
    const args = opList.argsArray[i];
    if (fn === ops.save) {
      stack.push([...ctm]);
      continue;
    }
    if (fn === ops.restore) {
      const prev = stack.pop();
      if (prev) ctm = prev;
      continue;
    }
    if (fn === ops.transform && Array.isArray(args) && args.length >= 6) {
      const nums = args.slice(0, 6).map(Number);
      if (nums.every(Number.isFinite)) {
        ctm = multiplyTransform(ctm, nums);
      }
      continue;
    }
    if (
      fn === ops.paintImageXObject ||
      fn === ops.paintInlineImageXObject ||
      fn === ops.paintImageMaskXObject ||
      fn === ops.paintImageXObjectRepeat
    ) {
      const rect = toNormBox(0, 0, 1, 1);
      if (rect && rect.w >= 0.04 && rect.h >= 0.03) {
        rawBoxes.push({ kind: "image", rect });
      }
      continue;
    }
    if (fn === ops.constructPath && Array.isArray(args)) {
      // PDF.js 6.x constructPath args: [paintOp, data, minMax]
      const paintOp = args[0];
      if (paintOp === ops.clip || paintOp === ops.eoClip || paintOp === ops.endPath) {
        continue;
      }
      const minMax = args[2];
      if (
        minMax &&
        typeof minMax === "object" &&
        "length" in minMax &&
        Number((minMax as ArrayLike<number>).length) >= 4
      ) {
        const mm = minMax as ArrayLike<number>;
        const rect = toNormBox(Number(mm[0]), Number(mm[1]), Number(mm[2]), Number(mm[3]));
        if (rect && (rect.w >= 0.015 || rect.h >= 0.015)) {
          rawBoxes.push({ kind: "drawing", rect });
        }
      }
    }
  }

  return clusterGraphicBoxes(rawBoxes);
}

/**
 * Merge adjacent / overlapping drawing elements (such as flowchart boxes and arrows)
 * into contiguous graphic clusters while filtering isolated thin divider rules.
 */
export function clusterGraphicBoxes(boxes: readonly PdfGraphicBox[]): PdfGraphicBox[] {
  if (boxes.length === 0) return [];
  const images = boxes.filter((b) => b.kind === "image");
  const drawings = boxes.filter((b) => b.kind === "drawing");

  const clusters: PdfNormRect[] = [];
  const xPad = 0.045;
  const yPad = 0.025;

  for (const d of drawings) {
    let cur = clampNormRect(d.rect);
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = clusters.length - 1; i >= 0; i -= 1) {
        const other = clusters[i];
        const nearX =
          cur.x <= other.x + other.w + xPad && cur.x + cur.w + xPad >= other.x;
        const nearY =
          cur.y <= other.y + other.h + yPad && cur.y + cur.h + yPad >= other.y;
        if (nearX && nearY) {
          const left = Math.min(cur.x, other.x);
          const top = Math.min(cur.y, other.y);
          const right = Math.max(cur.x + cur.w, other.x + other.w);
          const bottom = Math.max(cur.y + cur.h, other.y + other.h);
          cur = clampNormRect({ x: left, y: top, w: right - left, h: bottom - top });
          clusters.splice(i, 1);
          merged = true;
        }
      }
    }
    clusters.push(cur);
  }

  const out: PdfGraphicBox[] = [...images];
  for (const c of clusters) {
    // Discard thin horizontal/vertical rules and full-page frames.
    if (c.w < 0.06 || c.h < 0.04 || c.w * c.h > 0.86) continue;
    out.push({ kind: "drawing", rect: c });
  }
  return out;
}

function extractFragments(
  textContent: PdfRawTextContent,
  rawDims: PdfRawViewportDims,
): InternalFragment[] {
  const { pageX, pageY, pageWidth, pageHeight } = rawDims;
  if (pageWidth <= 0 || pageHeight <= 0) return [];

  const baseTx: [number, number, number, number, number, number] = [
    1,
    0,
    0,
    -1,
    -pageX,
    pageY + pageHeight,
  ];
  const fragments: InternalFragment[] = [];
  const seenOverpaint: InternalFragment[] = [];
  let sourceIndex = 0;

  for (const entry of textContent.items) {
    if (!isTextItem(entry)) continue;
    const idx = sourceIndex;
    sourceIndex += 1;
    // Skip empty markers and PDF.js synthetic whitespace bridges (e.g. `{ str: " ", width: 135, height: 0 }`)
    // that span across column gutters and visually/geometrically fuse left and right columns.
    if (!entry.str || entry.str.trim().length === 0) continue;

    const tx = multiplyTransform(baseTx, entry.transform);
    const style = textContent.styles?.[entry.fontName];
    let angle = Math.atan2(tx[1], tx[0]);
    if (style?.vertical) angle += Math.PI / 2;

    const fontHeight =
      Math.hypot(tx[2], tx[3]) ||
      Math.abs(entry.height || 0) ||
      Math.hypot(tx[0], tx[1]) ||
      10;
    const em = Math.max(4, Math.min(120, fontHeight));
    const ascentRatio =
      typeof style?.ascent === "number" && Number.isFinite(style.ascent) && style.ascent > 0.2
        ? Math.min(1.1, style.ascent)
        : 0.85;
    const descentRatio =
      typeof style?.descent === "number" && Number.isFinite(style.descent) && style.descent < 0
        ? Math.min(0.45, Math.abs(style.descent))
        : 0.2;

    const rawAdvance = style?.vertical
      ? Math.abs(entry.height || 0)
      : Math.abs(entry.width || 0);
    const advance =
      rawAdvance > 0.2
        ? rawAdvance
        : Math.max(em * 0.35, entry.str.length * em * (CJK_CHAR_RE.test(entry.str) ? 0.92 : 0.52));

    const ox = tx[4];
    const oy = tx[5];
    const rotatedGlyph = Math.abs(angle) > 0.22;

    let left: number;
    let right: number;
    let top: number;
    let bottom: number;

    if (!rotatedGlyph) {
      left = ox;
      right = ox + advance;
      top = oy - em * ascentRatio;
      bottom = oy + em * descentRatio;
    } else {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const localCorners: Array<[number, number]> = [
        [0, -em * ascentRatio],
        [advance, -em * ascentRatio],
        [advance, em * descentRatio],
        [0, em * descentRatio],
      ];
      left = Infinity;
      right = -Infinity;
      top = Infinity;
      bottom = -Infinity;
      for (const [lx, ly] of localCorners) {
        const px = ox + lx * cos - ly * sin;
        const py = oy + lx * sin + ly * cos;
        if (px < left) left = px;
        if (px > right) right = px;
        if (py < top) top = py;
        if (py > bottom) bottom = py;
      }
    }

    if (right <= 0 || left >= pageWidth || bottom <= 0 || top >= pageHeight) {
      continue;
    }

    const clampedLeft = Math.max(0, left);
    const clampedRight = Math.min(pageWidth, right);
    const clampedTop = Math.max(0, top);
    const clampedBottom = Math.min(pageHeight, bottom);
    if (clampedRight <= clampedLeft || clampedBottom <= clampedTop) continue;

    const trimmed = entry.str.trim();
    if (trimmed.length > 0) {
      const posTol = Math.max(1.2, em * 0.18);
      const isOverpaint = seenOverpaint.some(
        (prev) =>
          prev.str.trim() === trimmed &&
          Math.abs(prev.em - em) <= Math.max(0.6, em * 0.08) &&
          Math.abs(prev.x - clampedLeft) <= posTol &&
          Math.abs(prev.y - clampedTop) <= posTol &&
          Math.abs(prev.right - clampedRight) <= posTol * 1.5,
      );
      if (isOverpaint) continue;
    }

    const frag: InternalFragment = {
      sourceIndex: idx,
      rawItem: entry,
      str: entry.str,
      x: clampedLeft,
      y: clampedTop,
      right: clampedRight,
      bottom: clampedBottom,
      baselineY: Math.max(0, Math.min(pageHeight, oy)),
      em,
      rotatedGlyph,
    };
    fragments.push(frag);
    if (trimmed.length > 0) seenOverpaint.push(frag);
  }

  return fragments;
}

function joinLineFragmentsText(frags: readonly InternalFragment[]): string {
  let out = "";
  let prev: InternalFragment | null = null;
  for (const f of frags) {
    if (prev) {
      const gap = f.x - prev.right;
      const em = Math.max(prev.em, f.em);
      const prevEndsSpace = /\s$/.test(prev.str);
      const currStartsSpace = /^\s/.test(f.str);
      const bothCjk =
        prev.str.length > 0 &&
        f.str.length > 0 &&
        CJK_CHAR_RE.test(prev.str[prev.str.length - 1]) &&
        CJK_CHAR_RE.test(f.str[0]);
      if (
        !prevEndsSpace &&
        !currStartsSpace &&
        gap > em * (bothCjk ? 0.55 : 0.28)
      ) {
        out += " ";
      }
    }
    out += f.str;
    prev = f;
  }
  return out.trim();
}

function buildVisualLines(fragments: readonly InternalFragment[], bodyEm: number): VisualLine[] {
  if (fragments.length === 0) return [];
  // Bucket horizontal fragments by baseline proximity, keeping rotated items standalone.
  const horizontal = fragments.filter((f) => !f.rotatedGlyph);
  const rotated = fragments.filter((f) => f.rotatedGlyph);

  const buckets: InternalFragment[][] = [];
  for (const frag of [...horizontal].sort((a, b) => a.baselineY - b.baselineY || a.x - b.x)) {
    let placed = false;
    for (let i = buckets.length - 1; i >= Math.max(0, buckets.length - 6); i -= 1) {
      const row = buckets[i];
      const ref = row[0];
      const tol = Math.max(2.5, Math.min(frag.em, ref.em, bodyEm) * 0.46);
      if (Math.abs(frag.baselineY - ref.baselineY) <= tol) {
        row.push(frag);
        placed = true;
        break;
      }
    }
    if (!placed) buckets.push([frag]);
  }

  const lines: VisualLine[] = [];
  let lineId = 0;

  const pushLine = (group: InternalFragment[]) => {
    const nonEmpty = group.filter((f) => f.str.trim().length > 0);
    if (nonEmpty.length === 0) return;
    lines.push({
      id: lineId++,
      fragments: group,
      text: joinLineFragmentsText(group),
      x: Math.min(...group.map((g) => g.x)),
      y: Math.min(...group.map((g) => g.y)),
      right: Math.max(...group.map((g) => g.right)),
      bottom: Math.max(...group.map((g) => g.bottom)),
      baselineY: median(group.map((g) => g.baselineY), group[0].baselineY),
      em: median(group.map((g) => g.em), bodyEm),
      rotatedGlyph: group.every((g) => g.rotatedGlyph),
    });
  };

  for (const row of buckets) {
    const ordered = [...row].sort((a, b) => a.x - b.x);
    let current: InternalFragment[] = [];
    for (const frag of ordered) {
      if (current.length > 0) {
        const prev = current[current.length - 1];
        const gap = frag.x - prev.right;
        const localEm = Math.max(prev.em, frag.em, bodyEm * 0.8);
        // Split distinct column runs on the same baseline (do NOT merge left & right columns!).
        if (gap > localEm * 1.05) {
          pushLine(current);
          current = [];
        }
      }
      current.push(frag);
    }
    if (current.length > 0) pushLine(current);
  }

  for (const rot of rotated) {
    pushLine([rot]);
  }

  return lines;
}

type CutCandidate = {
  gap: number;
  index: number;
  ordered: VisualLine[];
};

function findCuts(
  lines: readonly VisualLine[],
  startFn: (l: VisualLine) => number,
  endFn: (l: VisualLine) => number,
): CutCandidate[] {
  if (lines.length < 2) return [];
  const ordered = [...lines].sort((a, b) => startFn(a) - startFn(b));
  const out: CutCandidate[] = [];
  let far = endFn(ordered[0]);
  for (let i = 1; i < ordered.length; i += 1) {
    const gap = startFn(ordered[i]) - far;
    if (gap > 0) {
      out.push({ gap, index: i, ordered });
    }
    far = Math.max(far, endFn(ordered[i]));
  }
  return out;
}

function hasVerticalOverlap(a: readonly VisualLine[], b: readonly VisualLine[]): boolean {
  const aTop = Math.min(...a.map((l) => l.y));
  const aBottom = Math.max(...a.map((l) => l.bottom));
  const bTop = Math.min(...b.map((l) => l.y));
  const bBottom = Math.max(...b.map((l) => l.bottom));
  return Math.min(aBottom, bBottom) > Math.max(aTop, bTop);
}

type SplitRegion = {
  lines: VisualLine[];
  columnIndex: number;
  forcedKind?: PdfBlockKind;
};

function splitRegionsXYCut(
  lines: readonly VisualLine[],
  pageWidth: number,
  bodyEm: number,
  depth = 0,
  colOffset = 0,
): SplitRegion[] {
  if (lines.length === 0) return [];
  if (lines.length < 2 || depth >= 20) {
    return [{ lines: [...lines], columnIndex: colOffset }];
  }

  const localEm = median(lines.map((l) => l.em), bodyEm);
  const horizontal = findCuts(lines, (l) => l.y, (l) => l.bottom);
  const vertical = findCuts(lines, (l) => l.x, (l) => l.right);

  const minGutter = Math.max(localEm * 0.95, pageWidth * 0.02);
  const gutters = vertical.filter((c) => {
    if (c.gap < minGutter) return false;
    const left = c.ordered.slice(0, c.index);
    const right = c.ordered.slice(c.index);
    if (Math.min(left.length, right.length) < 2) return false;
    return hasVerticalOverlap(left, right);
  });

  // Only treat a horizontal gap as a primary band split when it is clearly wider
  // than normal inter-line leading, OR when it separates full-width/spanning rows
  // from multi-column rows.
  const bands = horizontal.filter((c) => c.gap > localEm * 1.6);

  let chosen: { axis: "h" | "v"; cut: CutCandidate } | null = null;

  if (bands.length > 0 && gutters.length > 0) {
    // Check if any horizontal band genuinely separates distinct column structures
    // (e.g., spanning title/figure above or below a two-column block).
    const spanningBand = bands.find((b) => {
      const top = b.ordered.slice(0, b.index);
      const bottom = b.ordered.slice(b.index);
      const topSpan = Math.max(...top.map((l) => l.right)) - Math.min(...top.map((l) => l.x));
      const botSpan = Math.max(...bottom.map((l) => l.right)) - Math.min(...bottom.map((l) => l.x));
      const topWideSingle = top.some((l) => l.right - l.x > pageWidth * 0.52);
      const botWideSingle = bottom.some((l) => l.right - l.x > pageWidth * 0.52);
      return topWideSingle !== botWideSingle || Math.abs(topSpan - botSpan) > pageWidth * 0.12;
    });
    if (spanningBand) {
      chosen = { axis: "h", cut: spanningBand };
    } else {
      // Pure multi-column block with paragraph gaps inside: split columns vertically first!
      const bestGutter = [...gutters].sort(
        (a, b) =>
          b.gap - a.gap ||
          Math.min(b.index, b.ordered.length - b.index) -
            Math.min(a.index, a.ordered.length - a.index),
      )[0];
      chosen = { axis: "v", cut: bestGutter };
    }
  } else if (bands.length > 0) {
    const bestBand = [...bands].sort(
      (a, b) =>
        b.gap - a.gap ||
        Math.min(b.index, b.ordered.length - b.index) -
          Math.min(a.index, a.ordered.length - a.index),
    )[0];
    chosen = { axis: "h", cut: bestBand };
  } else if (gutters.length > 0) {
    const bestGutter = [...gutters].sort(
      (a, b) =>
        b.gap - a.gap ||
        Math.min(b.index, b.ordered.length - b.index) -
          Math.min(a.index, a.ordered.length - a.index),
    )[0];
    chosen = { axis: "v", cut: bestGutter };
  } else if (horizontal.length > 0) {
    // A centered caption, spanning title, or figure with tight margins can block
    // an otherwise clear vertical gutter. Detect >=2 paired side-by-side lines.
    const byY = [...lines].sort((a, b) => a.y - b.y || a.x - b.x);
    let pairedCount = 0;
    for (let i = 0; i < byY.length - 1; i += 1) {
      const a = byY[i];
      const b = byY[i + 1];
      if (
        Math.abs(a.y - b.y) <= localEm * 0.55 &&
        (a.right + localEm < b.x || b.right + localEm < a.x)
      ) {
        pairedCount += 1;
      }
    }
    if (pairedCount >= 2) {
      // Pick the horizontal cut that uncovers a real vertical gutter on at least one side.
      const uncovering = horizontal.filter((c) => {
        const top = c.ordered.slice(0, c.index);
        const bottom = c.ordered.slice(c.index);
        const hasGutter = (subset: VisualLine[]) =>
          findCuts(subset, (l) => l.x, (l) => l.right).some(
            (v) =>
              v.gap >= minGutter &&
              Math.min(v.index, v.ordered.length - v.index) >= 2 &&
              hasVerticalOverlap(v.ordered.slice(0, v.index), v.ordered.slice(v.index)),
          );
        return hasGutter(top) || hasGutter(bottom);
      });
      const pool = uncovering.length > 0 ? uncovering : horizontal;
      const best = [...pool].sort((a, b) => b.gap - a.gap)[0];
      chosen = { axis: "h", cut: best };
    }
  }

  if (!chosen) {
    return [{ lines: [...lines], columnIndex: colOffset }];
  }

  const first = chosen.cut.ordered.slice(0, chosen.cut.index);
  const second = chosen.cut.ordered.slice(chosen.cut.index);

  if (chosen.axis === "v") {
    return [
      ...splitRegionsXYCut(first, pageWidth, bodyEm, depth + 1, colOffset),
      ...splitRegionsXYCut(second, pageWidth, bodyEm, depth + 1, colOffset + 1),
    ];
  }
  return [
    ...splitRegionsXYCut(first, pageWidth, bodyEm, depth + 1, 0),
    ...splitRegionsXYCut(second, pageWidth, bodyEm, depth + 1, 0),
  ];
}

function looksLikeStructuredTable(
  lines: readonly VisualLine[],
  allLines: readonly VisualLine[],
  box: PdfNormRect,
  pageWidth: number,
  pageHeight: number,
): boolean {
  // Check if a Table caption immediately borders this graphic cluster.
  const nearbyCaption = allLines.find((l) => {
    const ny = l.y / pageHeight;
    const nb = l.bottom / pageHeight;
    const nearAbove = nb >= box.y - 0.06 && nb <= box.y + 0.025;
    const nearBelow = ny >= box.y + box.h - 0.025 && ny <= box.y + box.h + 0.06;
    return (nearAbove || nearBelow) && TABLE_CAPTION_RE.test(l.text.trim());
  });
  if (nearbyCaption) return true;

  // Bordered tables typically have >=3 rows with aligned multi-cell structure or long prose rows.
  const nonCaption = lines.filter((l) => !FIGURE_CAPTION_RE.test(l.text.trim()));
  if (nonCaption.length < 4) return false;
  const longProseLines = nonCaption.filter(
    (l) => l.text.length >= 42 || (l.right - l.x) >= pageWidth * 0.55,
  );
  if (longProseLines.length >= 3) return true;

  // Check if lines align cleanly into >=3 horizontal rows sharing consistent column X positions.
  const byRow: VisualLine[][] = [];
  for (const l of [...nonCaption].sort((a, b) => a.baselineY - b.baselineY)) {
    if (!byRow.length || Math.abs(l.baselineY - byRow[byRow.length - 1][0].baselineY) > l.em * 0.65) {
      byRow.push([l]);
    } else {
      byRow[byRow.length - 1].push(l);
    }
  }
  const multiCellRows = byRow.filter((r) => r.length >= 2);
  if (multiCellRows.length >= 3) {
    const firstCols = multiCellRows[0].map((c) => c.x);
    let alignedRows = 0;
    for (const row of multiCellRows) {
      const hits = row.filter((c) => firstCols.some((x0) => Math.abs(c.x - x0) <= pageWidth * 0.03));
      if (hits.length >= 2) alignedRows += 1;
    }
    if (alignedRows >= 3) return true;
  }
  return false;
}

function looksLikeScatteredDiagramBand(
  lines: readonly VisualLine[],
  pageWidth: number,
  bodyEm: number,
  hasAdjacentFigureCaption: boolean,
): boolean {
  if (lines.length === 0) return false;
  if (lines.some((l) => l.rotatedGlyph)) return true;

  const trimmed = lines.map((l) => l.text.trim()).filter(Boolean);
  if (trimmed.length === 0) return false;
  const widths = lines.map((l) => (l.right - l.x) / pageWidth);
  const lengths = trimmed.map((t) => t.length);
  const medWidth = median(widths, 0);
  const medLen = median(lengths, 0);

  // Body paragraphs are wider and longer than diagram node labels.
  if (medWidth > 0.24 || medLen > 28) return false;

  // Check whether lines share consistent left margins (like a real body column).
  const leftBuckets: number[] = [];
  for (const l of lines) {
    if (!leftBuckets.some((x) => Math.abs(x - l.x) <= bodyEm * 0.9)) {
      leftBuckets.push(l.x);
    }
  }
  const maxLinesPerMargin = Math.max(
    ...leftBuckets.map((bx) => lines.filter((l) => Math.abs(l.x - bx) <= bodyEm * 0.9).length),
  );
  // Caption proximity alone is not evidence of a diagram. A narrow prose
  // column can begin immediately below the caption (or finish above it).
  if (leftBuckets.length === 1 || (maxLinesPerMargin >= 3 && leftBuckets.length <= 2)) {
    return false;
  }

  return hasAdjacentFigureCaption ? lines.length >= 2 : leftBuckets.length >= 3 && lines.length >= 3;
}

/**
 * Reorder PDF.js `textContent` into unified reading order (top-down bands +
 * left-to-right columns via recursive XY-Cut) and classify body / caption /
 * figure-label spans.
 */
export function layoutPdfTextItems(
  textContent: PdfRawTextContent,
  rawDims: PdfRawViewportDims,
  graphicBoxes: readonly PdfGraphicBox[] = [],
): PdfPageLayoutResult {
  const { pageWidth, pageHeight } = rawDims;
  const fragments = extractFragments(textContent, rawDims);
  if (fragments.length === 0) {
    return {
      items: [],
      textContent: { items: [], styles: textContent.styles ?? {}, lang: textContent.lang ?? null },
      regionCount: 0,
      isMultiColumn: false,
      figureBands: [],
    };
  }

  const bodyEm = median(
    fragments.filter((f) => f.str.trim().length >= 2).map((f) => f.em),
    10.5,
  );
  const lines = buildVisualLines(fragments, bodyEm);

  // Identify spanning figure boxes (images or non-table vector clusters).
  const spanningFigures: PdfNormRect[] = [];
  for (const gb of graphicBoxes) {
    if (gb.rect.w < 0.38 || gb.rect.h < 0.04) continue;
    const insideLines = lines.filter((l) => {
      const cx = (l.x + l.right) / 2 / pageWidth;
      const cy = (l.y + l.bottom) / 2 / pageHeight;
      return (
        cx >= gb.rect.x - 0.01 &&
        cx <= gb.rect.x + gb.rect.w + 0.01 &&
        cy >= gb.rect.y - 0.01 &&
        cy <= gb.rect.y + gb.rect.h + 0.01
      );
    });
    if (
      gb.kind === "drawing" &&
      looksLikeStructuredTable(insideLines, lines, gb.rect, pageWidth, pageHeight)
    ) {
      continue;
    }
    spanningFigures.push(gb.rect);
  }
  spanningFigures.sort((a, b) => a.y - b.y);

  // Step 1: Partition lines around spanning figures so upper 2-column prose
  // finishes completely before the figure/caption and lower 2-column prose.
  const orderedRegions: SplitRegion[] = [];
  let remaining = lines;

  for (const figBox of spanningFigures) {
    if (remaining.length === 0) break;
    const figTopPx = figBox.y * pageHeight;
    const figBottomPx = (figBox.y + figBox.h) * pageHeight;
    const above: VisualLine[] = [];
    const inside: VisualLine[] = [];
    const below: VisualLine[] = [];

    for (const line of remaining) {
      const midY = (line.y + line.bottom) / 2;
      if (midY < figTopPx) {
        above.push(line);
      } else if (midY <= figBottomPx) {
        inside.push(line);
      } else {
        below.push(line);
      }
    }

    if (above.length > 0) {
      orderedRegions.push(...splitRegionsXYCut(above, pageWidth, bodyEm));
    }
    if (inside.length > 0) {
      const innerCaptions = inside.filter((l) => FIGURE_CAPTION_RE.test(l.text.trim()));
      const innerLabels = inside.filter((l) => !FIGURE_CAPTION_RE.test(l.text.trim()));
      if (innerLabels.length > 0) {
        orderedRegions.push({ lines: innerLabels, columnIndex: 0, forcedKind: "figure" });
      }
      if (innerCaptions.length > 0) {
        orderedRegions.push({ lines: innerCaptions, columnIndex: 0, forcedKind: "caption" });
      }
    }
    remaining = below;
  }

  if (remaining.length > 0) {
    orderedRegions.push(...splitRegionsXYCut(remaining, pageWidth, bodyEm));
  }

  // Step 2: Geometric fallback for caption / diagram bands when graphic boxes
  // were not provided (or diagrams were rendered without clear vector bounds).
  const regionKinds: PdfBlockKind[] = orderedRegions.map((reg) => {
    if (reg.forcedKind) return reg.forcedKind;
    const texts = reg.lines.map((l) => l.text.trim()).filter(Boolean);
    if (
      texts.length > 0 &&
      texts.length <= 3 &&
      FIGURE_CAPTION_RE.test(texts[0]) &&
      !TABLE_CAPTION_RE.test(texts[0])
    ) {
      return "caption";
    }
    return "body";
  });

  // If a band sits directly above a figure caption (or contains rotated chart labels)
  // and consists of scattered short labels, classify it as a figure region.
  const detectedFigureBands: PdfNormRect[] = [...spanningFigures];
  for (let i = 0; i < orderedRegions.length; i += 1) {
    if (regionKinds[i] !== "body") continue;
    const reg = orderedRegions[i];
    const nextIsCaption = i + 1 < orderedRegions.length && regionKinds[i + 1] === "caption";
    const prevIsCaption = i > 0 && regionKinds[i - 1] === "caption";
    if (looksLikeScatteredDiagramBand(reg.lines, pageWidth, bodyEm, nextIsCaption || prevIsCaption)) {
      regionKinds[i] = "figure";
      const minX = Math.min(...reg.lines.map((l) => l.x)) / pageWidth;
      const minY = Math.min(...reg.lines.map((l) => l.y)) / pageHeight;
      const maxX = Math.max(...reg.lines.map((l) => l.right)) / pageWidth;
      const maxY = Math.max(...reg.lines.map((l) => l.bottom)) / pageHeight;
      detectedFigureBands.push(
        clampNormRect({ x: minX, y: minY, w: maxX - minX, h: maxY - minY }),
      );
    }
  }

  // Step 3: Emit reordered PdfLaidOutItems & matching PDF.js TextContent items.
  const laidOut: PdfLaidOutItem[] = [];
  const reorderedRaw: PdfRawTextItem[] = [];
  let readingIndex = 0;
  let isMultiColumn = false;

  for (let regionId = 0; regionId < orderedRegions.length; regionId += 1) {
    const reg = orderedRegions[regionId];
    const kind = regionKinds[regionId];
    if (reg.columnIndex > 0) isMultiColumn = true;

    const sortedLines = [...reg.lines].sort(
      (a, b) => Math.round(a.baselineY / (bodyEm * 0.5)) - Math.round(b.baselineY / (bodyEm * 0.5)) || a.x - b.x,
    );

    for (const line of sortedLines) {
      const sortedFrags = [...line.fragments].sort((a, b) => a.x - b.x);
      for (let fIdx = 0; fIdx < sortedFrags.length; fIdx += 1) {
        const frag = sortedFrags[fIdx];
        const isLastInLine = fIdx === sortedFrags.length - 1;
        const rawCopy: PdfRawTextItem = {
          ...frag.rawItem,
          hasEOL: isLastInLine,
        };
        const normRect = clampNormRect({
          x: frag.x / pageWidth,
          y: frag.y / pageHeight,
          w: (frag.right - frag.x) / pageWidth,
          h: (frag.bottom - frag.y) / pageHeight,
        });
        laidOut.push({
          readingIndex,
          sourceIndex: frag.sourceIndex,
          regionId,
          lineId: line.id,
          columnIndex: reg.columnIndex,
          blockKind: kind,
          rect: normRect,
          fontSize: frag.em,
          str: frag.str,
          rotatedGlyph: frag.rotatedGlyph,
          rawItem: rawCopy,
        });
        reorderedRaw.push(rawCopy);
        readingIndex += 1;
      }
    }
  }

  return {
    items: laidOut,
    textContent: {
      items: reorderedRaw,
      styles: textContent.styles ?? {},
      lang: textContent.lang ?? null,
    },
    regionCount: orderedRegions.length,
    isMultiColumn,
    figureBands: detectedFigureBands,
  };
}

function compareEndpoints(a: PdfSelectionEndpoint, b: PdfSelectionEndpoint): number {
  if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
  if (a.readingIndex !== b.readingIndex) return a.readingIndex - b.readingIndex;
  return a.charOffset - b.charOffset;
}

function sliceItemRect(
  item: PdfLaidOutItem,
  startChar: number,
  endChar: number,
): PdfNormRect {
  const len = item.str.length;
  if (len <= 0 || (startChar <= 0 && endChar >= len)) return item.rect;
  const lo = Math.max(0, Math.min(len, startChar));
  const hi = Math.max(lo, Math.min(len, endChar));
  if (hi <= lo) return item.rect;
  const f0 = lo / len;
  const f1 = hi / len;
  return clampNormRect({
    x: item.rect.x + item.rect.w * f0,
    y: item.rect.y,
    w: Math.max(0.002, item.rect.w * (f1 - f0)),
    h: item.rect.h,
  });
}

function joinSelectedItemsText(
  selected: ReadonlyArray<{ item: PdfLaidOutItem; text: string }>,
): string {
  let out = "";
  let prev: { item: PdfLaidOutItem; text: string } | null = null;

  for (const cur of selected) {
    if (!cur.text) continue;
    if (prev) {
      const sameLine =
        prev.item.lineId === cur.item.lineId && prev.item.regionId === cur.item.regionId;
      const sameRegion = prev.item.regionId === cur.item.regionId;
      const prevChar = prev.text[prev.text.length - 1] ?? "";
      const nextChar = cur.text[0] ?? "";
      const prevEndsSpace = /\s/.test(prevChar);
      const nextStartsSpace = /\s/.test(nextChar);
      const bothCjk = CJK_CHAR_RE.test(prevChar) && CJK_CHAR_RE.test(nextChar);

      if (sameLine) {
        const gapX = cur.item.rect.x - (prev.item.rect.x + prev.item.rect.w);
        const charW =
          prev.item.str.length > 0 ? prev.item.rect.w / prev.item.str.length : 0.008;
        if (!prevEndsSpace && !nextStartsSpace && gapX > charW * (bothCjk ? 0.65 : 0.32)) {
          out += " ";
        }
      } else if (sameRegion) {
        const gapY = cur.item.rect.y - (prev.item.rect.y + prev.item.rect.h);
        const lineH = Math.max(prev.item.rect.h, cur.item.rect.h, 0.01);
        if (gapY > lineH * 0.95) {
          out += "\n\n";
        } else if (!prevEndsSpace && !nextStartsSpace) {
          if (bothCjk) {
            // Chinese line wraps do not insert artificial spaces.
          } else if (/[A-Za-z0-9,;:.)\]]/.test(prevChar) && /[A-Za-z0-9(\[]/.test(nextChar)) {
            out += " ";
          }
        }
      } else {
        // Crossing distinct regions (e.g., end of left column -> start of right column,
        // or body above spanning figure -> body below spanning figure).
        const endsSentence = /[。！？.!?:：;；]$/.test(prev.text.trim());
        const headingBreak =
          prev.item.fontSize >= cur.item.fontSize * 1.18 ||
          cur.item.fontSize >= prev.item.fontSize * 1.18 ||
          prev.item.blockKind !== cur.item.blockKind;
        if (endsSentence || headingBreak) {
          out += "\n\n";
        } else if (!prevEndsSpace && !nextStartsSpace) {
          if (!bothCjk) out += " ";
        }
      }
    }
    out += cur.text;
    prev = cur;
  }

  return out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Post-selection correction across single or multiple pages.
 *
 * Guarantees:
 * 1. Forward and backward (reverse) drags normalize identically.
 * 2. Prose dragging strictly excludes isolated diagram/figure labels (and
 *    skipped-over figure captions) even when the browser Selection API includes
 *    `user-select: none` nodes.
 * 3. Selecting directly inside a figure region (or passing `includeFigures: true`)
 *    preserves figure labels so diagram text is never lost.
 * 4. Cross-page selections yield ordered per-page canonical rects & unified text.
 */
export function resolveCorrectedPdfSelection(
  anchor: PdfSelectionEndpoint,
  focus: PdfSelectionEndpoint,
  pagesLayout: ReadonlyMap<number, readonly PdfLaidOutItem[]>,
  options?: { includeFigures?: boolean },
): CorrectedPdfSelection | null {
  const anchorItems = pagesLayout.get(anchor.pageNumber);
  const focusItems = pagesLayout.get(focus.pageNumber);
  if (!anchorItems?.length || !focusItems?.length) return null;

  const anchorItem = anchorItems[anchor.readingIndex];
  const focusItem = focusItems[focus.readingIndex];
  if (!anchorItem || !focusItem) return null;

  const reversed = compareEndpoints(anchor, focus) > 0;
  const start = reversed ? focus : anchor;
  const end = reversed ? anchor : focus;

  const startedInFigure = anchorItem.blockKind === "figure";
  const allowFigures = Boolean(options?.includeFigures) || startedInFigure;
  const targetedCaptionRegions = new Set<string>();
  if (anchorItem.blockKind === "caption") {
    targetedCaptionRegions.add(`${anchor.pageNumber}:${anchorItem.regionId}`);
  }
  if (focusItem.blockKind === "caption") {
    targetedCaptionRegions.add(`${focus.pageNumber}:${focusItem.regionId}`);
  }

  const pageNumbers = Array.from(pagesLayout.keys())
    .filter((p) => p >= start.pageNumber && p <= end.pageNumber)
    .sort((a, b) => a - b);

  const segments: PdfPageSelectionSegment[] = [];
  let excludedFigureItems = 0;
  let excludedCaptionItems = 0;

  for (const page of pageNumbers) {
    const items = pagesLayout.get(page);
    if (!items || items.length === 0) continue;

    const firstIdx = page === start.pageNumber ? Math.max(0, start.readingIndex) : 0;
    const lastIdx =
      page === end.pageNumber
        ? Math.min(items.length - 1, end.readingIndex)
        : items.length - 1;
    if (lastIdx < firstIdx) continue;

    const kept: Array<{ item: PdfLaidOutItem; text: string; rect: PdfNormRect }> = [];
    for (let idx = firstIdx; idx <= lastIdx; idx += 1) {
      const item = items[idx];
      if (!item) continue;

      if (item.blockKind === "figure" && !allowFigures) {
        excludedFigureItems += 1;
        continue;
      }
      if (
        item.blockKind === "caption" &&
        !allowFigures &&
        !targetedCaptionRegions.has(`${page}:${item.regionId}`)
      ) {
        // Floating caption skipped between two prose regions: exclude unless explicitly targeted.
        const spanCrossesBeyondRegion =
          start.pageNumber !== end.pageNumber ||
          anchorItem.regionId !== item.regionId ||
          focusItem.regionId !== item.regionId;
        if (spanCrossesBeyondRegion) {
          excludedCaptionItems += 1;
          continue;
        }
      }

      const sliceStart =
        page === start.pageNumber && idx === start.readingIndex
          ? Math.max(0, Math.min(item.str.length, start.charOffset))
          : 0;
      const sliceEnd =
        page === end.pageNumber && idx === end.readingIndex
          ? Math.max(sliceStart, Math.min(item.str.length, end.charOffset))
          : item.str.length;

      const text = item.str.slice(sliceStart, sliceEnd);
      if (!text) continue;
      const rect = sliceItemRect(item, sliceStart, sliceEnd);
      kept.push({ item, text, rect });
    }

    if (kept.length === 0) continue;
    const pageText = joinSelectedItemsText(kept);
    if (!pageText) continue;

    const mergedRects = mergeLineNormRects(kept.map((k) => k.rect));
    if (mergedRects.length === 0) continue;

    segments.push({
      page,
      text: pageText,
      rects: mergedRects,
      startReadingIndex: kept[0].item.readingIndex,
      endReadingIndex: kept[kept.length - 1].item.readingIndex,
    });
  }

  if (segments.length === 0) return null;

  return {
    text: segments.map((s) => s.text).join("\n\n"),
    pages: segments,
    startPage: segments[0].page,
    endPage: segments[segments.length - 1].page,
    includesFigureLabels: allowFigures,
    excludedFigureItems,
    excludedCaptionItems,
  };
}

/**
 * Resolve the nearest text item endpoint on a page when a pointer release lands
 * in blank margin/gutter space rather than directly on a text span.
 * Keeps column affinity with `anchorItem` so drifting into whitespace never
 * suddenly swallows an adjacent column.
 */
export function resolveNearestItemInCanonicalSpace(
  items: readonly PdfLaidOutItem[],
  canonicalPoint: { x: number; y: number },
  anchorItem?: PdfLaidOutItem | null,
): { readingIndex: number; charOffset: number } | null {
  if (items.length === 0) return null;

  // Prefer items in the anchor's region/column if the point is horizontally near that column.
  let pool = items;
  if (anchorItem) {
    const sameRegion = items.filter((it) => it.regionId === anchorItem.regionId);
    if (sameRegion.length > 0) {
      const regLeft = Math.min(...sameRegion.map((it) => it.rect.x));
      const regRight = Math.max(...sameRegion.map((it) => it.rect.x + it.rect.w));
      const regPad = 0.04;
      if (canonicalPoint.x >= regLeft - regPad && canonicalPoint.x <= regRight + regPad) {
        pool = sameRegion;
      }
    }
  }

  let best: PdfLaidOutItem | null = null;
  let bestScore = Infinity;
  for (const item of pool) {
    const dx =
      canonicalPoint.x < item.rect.x
        ? item.rect.x - canonicalPoint.x
        : canonicalPoint.x > item.rect.x + item.rect.w
          ? canonicalPoint.x - (item.rect.x + item.rect.w)
          : 0;
    const dy =
      canonicalPoint.y < item.rect.y
        ? item.rect.y - canonicalPoint.y
        : canonicalPoint.y > item.rect.y + item.rect.h
          ? canonicalPoint.y - (item.rect.y + item.rect.h)
          : 0;
    // Weight vertical distance slightly heavier so lines on the pointer's row win cleanly.
    const score = dx * dx + dy * dy * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }
  if (!best) return null;

  const ratio =
    best.rect.w > 0
      ? Math.max(0, Math.min(1, (canonicalPoint.x - best.rect.x) / best.rect.w))
      : 1;
  return {
    readingIndex: best.readingIndex,
    charOffset: Math.round(ratio * best.str.length),
  };
}

/**
 * Inspect text / figure labels / captions captured inside a user marquee box.
 * Preserves figure labels and captions so diagram text is never lost.
 */
export function extractBoxSelectionInfo(
  items: readonly PdfLaidOutItem[],
  canonicalBox: PdfNormRect,
  minOverlap = 0.35,
): PdfBoxSelectionResult {
  const inside = items.filter((item) => rectOverlapRatio(item.rect, canonicalBox) >= minOverlap);
  if (inside.length === 0) {
    return {
      text: "",
      caption: "",
      hasFigureItems: false,
      itemCount: 0,
      kind: "image",
    };
  }

  const captionItems = inside.filter((i) => i.blockKind === "caption");
  const figureItems = inside.filter((i) => i.blockKind === "figure");
  const caption = joinSelectedItemsText(captionItems.map((item) => ({ item, text: item.str })));
  const fullText = joinSelectedItemsText(inside.map((item) => ({ item, text: item.str })));
  const hasFigureItems = figureItems.length > 0 || captionItems.length > 0;

  return {
    text: fullText,
    caption,
    hasFigureItems,
    itemCount: inside.length,
    kind: hasFigureItems ? "figure_with_text" : "text_excerpt",
  };
}
