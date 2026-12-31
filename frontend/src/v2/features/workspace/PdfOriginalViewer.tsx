import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Highlighter,
  List,
  Loader2,
  Minus,
  MoreHorizontal,
  MoveHorizontal,
  Plus,
  RotateCw,
  Sparkles,
  SquareDashedMousePointer,
  Trash2,
  X,
} from "lucide-react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
  TextLayer as PdfTextLayer,
} from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?worker&url";
import { api } from "../../../api";
import { LiquidGlassDock } from "../../components/tactile";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { registerPendingFlush } from "../../lib/flushRegistry";
import { errorMessage } from "../../lib/format";
import { scrollIntoViewSafe } from "../../lib/motion";
import {
  effectivePageRotation,
  normalizeRotation,
  pdfRunEdge,
  resolvePdfFocus,
  rotateNormRectForDisplay,
  unrotateNormRectFromDisplay,
  type PdfFocusSegment,
  type PdfNormRect,
  type PdfRotation,
} from "../../lib/pdfAnnotationUtils";
import {
  extractBoxSelectionInfo,
  extractPdfGraphicBoxesFromOperatorList,
  layoutPdfTextItems,
  resolveCorrectedPdfSelection,
  resolveNearestItemInCanonicalSpace,
  type CorrectedPdfSelection,
  type PdfBoxSelectionResult,
  type PdfGraphicBox,
  type PdfLaidOutItem,
  type PdfPageSelectionSegment,
  type PdfRawTextContent,
  type PdfSelectionEndpoint,
} from "../../lib/pdfTextLayout";
import { deleteAnnotationWithUndo } from "../../lib/trashActions";
import {
  HIGHLIGHT_COLORS,
  getAnnotationsForDoc,
  useAnnotationStore,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/pdf-viewer.css";

type PdfjsModule = typeof import("pdfjs-dist");
type PdfTextLayerCtor = PdfjsModule["TextLayer"];
type PdfjsOpsMap = PdfjsModule["OPS"];

let pdfjsModulePromise: Promise<PdfjsModule> | null = null;

function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsModulePromise) {
    pdfjsModulePromise = import("pdfjs-dist").catch((err) => {
      pdfjsModulePromise = null;
      throw err;
    });
  }
  return pdfjsModulePromise;
}

function ensurePdfWorker(workerOptions: PdfjsModule["GlobalWorkerOptions"]): void {
  // A shared workerPort may still be tearing down when the next document
  // opens. Give PDF.js the local URL so it owns each document's worker.
  workerOptions.workerSrc = pdfWorkerUrl;
}

const PDF_ZOOM_STEPS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.25, 2.5] as const;
const PDF_MIN_SCALE = PDF_ZOOM_STEPS[0];
const PDF_MAX_SCALE = PDF_ZOOM_STEPS[PDF_ZOOM_STEPS.length - 1];
const PDF_DEFAULT_SCALE = 1.25;
const PDF_PAGE_STORAGE_KEY = "nexus-v2-pdf-page-progress";
const MAX_SAVED_PDF_PAGES = 200;

function stepPdfScale(current: number, direction: -1 | 1): number {
  if (direction > 0) {
    for (const s of PDF_ZOOM_STEPS) {
      if (s > current + 0.005) return s;
    }
    return PDF_MAX_SCALE;
  }
  for (let i = PDF_ZOOM_STEPS.length - 1; i >= 0; i -= 1) {
    if (PDF_ZOOM_STEPS[i] < current - 0.005) return PDF_ZOOM_STEPS[i];
  }
  return PDF_MIN_SCALE;
}

function pdfPageStorageKey(sourceId: string, versionId: string): string {
  return `${sourceId}:${versionId}`;
}

function readSavedPdfPage(sourceId: string, versionId: string): number | null {
  try {
    const raw = window.localStorage.getItem(PDF_PAGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const exact = parsed[pdfPageStorageKey(sourceId, versionId)];
    if (typeof exact === "number" && Number.isInteger(exact) && exact >= 1) {
      return exact;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedPdfPage(sourceId: string, versionId: string, page: number): void {
  if (!sourceId || !versionId || !Number.isInteger(page) || page < 1) return;
  try {
    const raw = window.localStorage.getItem(PDF_PAGE_STORAGE_KEY);
    const map: Record<string, number> = {};
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "number" && Number.isInteger(v) && v >= 1) {
            map[k] = v;
          }
        }
      }
    }
    const key = pdfPageStorageKey(sourceId, versionId);
    // Refresh insertion order for LRU eviction.
    delete map[key];
    map[key] = page;
    const keys = Object.keys(map);
    if (keys.length > MAX_SAVED_PDF_PAGES) {
      for (const staleKey of keys.slice(0, keys.length - MAX_SAVED_PDF_PAGES)) {
        delete map[staleKey];
      }
    }
    window.localStorage.setItem(PDF_PAGE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

const HIGHLIGHT_FILL: Record<HighlightColor, string> = {
  amber: "rgba(245, 158, 11, 0.34)",
  emerald: "rgba(16, 185, 129, 0.32)",
  sky: "rgba(59, 130, 246, 0.30)",
  rose: "rgba(244, 63, 94, 0.30)",
};

const HIGHLIGHT_STROKE: Record<HighlightColor, string> = {
  amber: "#d97706",
  emerald: "#059669",
  sky: "#2563eb",
  rose: "#e11d48",
};

type PendingDraftAnnotation = {
  mode: "text" | "box";
  pages: PdfPageSelectionSegment[];
  quote: string;
  note: string;
  color: HighlightColor;
  anchor?: PdfSelectionEndpoint;
  focus?: PdfSelectionEndpoint;
  includesFigureLabels?: boolean;
  excludedFigureItems?: number;
  excludedCaptionItems?: number;
  boxKind?: PdfBoxSelectionResult["kind"];
  boxCaption?: string;
};

type PdfPageCardProps = {
  pdfDoc: PDFDocumentProxy;
  textLayerCtor: PdfTextLayerCtor | null;
  pdfOps: PdfjsOpsMap | null;
  pageNumber: number;
  scale: number;
  rotation: PdfRotation;
  shouldRender: boolean;
  toolMode: "text" | "box";
  isSelectingText: boolean;
  proseSelecting: boolean;
  annotations: DocumentAnnotation[];
  activeAnnotationId: string | null;
  focusedRect?: PdfNormRect | null;
  onTextLayerStats: (pageNumber: number, hasText: boolean) => void;
  onPageLayout: (
    pageNumber: number,
    items: PdfLaidOutItem[],
    inherentRotate: PdfRotation,
  ) => void;
  onCreateBoxDraft: (draft: {
    page: number;
    rect: PdfNormRect;
    boxInfo: PdfBoxSelectionResult;
  }) => void;
  onSelectAnnotation: (ann: DocumentAnnotation) => void;
  registerPageEl: (pageNumber: number, el: HTMLDivElement | null) => void;
};

function PdfPageCard({
  pdfDoc,
  textLayerCtor,
  pdfOps,
  pageNumber,
  scale,
  rotation,
  shouldRender,
  toolMode,
  isSelectingText,
  proseSelecting,
  annotations,
  activeAnnotationId,
  focusedRect,
  onTextLayerStats,
  onPageLayout,
  onCreateBoxDraft,
  onSelectAnnotation,
  registerPageEl,
}: PdfPageCardProps) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const baseDimsRef = useRef<{ width: number; height: number }>({ width: 595, height: 842 });
  const laidOutItemsRef = useRef<PdfLaidOutItem[]>([]);
  const [inherentRotate, setInherentRotate] = useState<PdfRotation>(0);
  const effectiveRotation = effectivePageRotation(inherentRotate, rotation);
  const isRotatedQuarter = effectiveRotation === 90 || effectiveRotation === 270;
  const [size, setSize] = useState<{ width: number; height: number }>(() => ({
    width: Math.max(1, Math.floor((isRotatedQuarter ? 842 : 595) * scale)),
    height: Math.max(1, Math.floor((isRotatedQuarter ? 595 : 842) * scale)),
  }));
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  // Keep unrendered placeholder cards accurately sized when zoom or rotation changes.
  useEffect(() => {
    if (shouldRender) return;
    const base = baseDimsRef.current;
    const w = Math.max(1, Math.floor((isRotatedQuarter ? base.height : base.width) * scale));
    const h = Math.max(1, Math.floor((isRotatedQuarter ? base.width : base.height) * scale));
    setSize((cur) =>
      Math.abs(cur.width - w) < 0.5 && Math.abs(cur.height - h) < 0.5 ? cur : { width: w, height: h },
    );
  }, [shouldRender, scale, isRotatedQuarter]);

  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      shellRef.current = el;
      registerPageEl(pageNumber, el);
    },
    [pageNumber, registerPageEl],
  );

  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: PdfTextLayer | null = null;

    void pdfDoc
      .getPage(pageNumber)
      .then(async (page) => {
        if (cancelled) return;
        const pageRotate = normalizeRotation(page.rotate ?? 0);
        setInherentRotate((prev) => (prev === pageRotate ? prev : pageRotate));
        const effectiveRot = effectivePageRotation(pageRotate, rotation);

        const baseVp = page.getViewport({ scale: 1, rotation: 0 });
        baseDimsRef.current = { width: baseVp.width, height: baseVp.height };

        const viewport = page.getViewport({ scale, rotation: effectiveRot });
        const exactWidth = Math.max(1, Math.floor(viewport.width));
        const exactHeight = Math.max(1, Math.floor(viewport.height));
        setSize({ width: exactWidth, height: exactHeight });

        const canvas = canvasRef.current;
        if (canvas && !cancelled) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.max(1, Math.floor(exactWidth * dpr));
          canvas.height = Math.max(1, Math.floor(exactHeight * dpr));
          canvas.style.width = `${exactWidth}px`;
          canvas.style.height = `${exactHeight}px`;

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            renderTask = page.render({
              canvas,
              canvasContext: ctx,
              viewport,
            });
            try {
              await renderTask.promise;
            } catch (err) {
              if ((err as { name?: string })?.name === "RenderingCancelledException") return;
              throw err;
            }
          }
        }

        if (cancelled) return;
        const textContainer = textLayerRef.current;
        if (textContainer) {
          textContainer.replaceChildren();
          textContainer.removeAttribute("data-main-rotation");
          textContainer.style.transformOrigin = "0 0";
          const exactScaleStr = String(viewport.scale);
          textContainer.style.setProperty("--scale-factor", exactScaleStr);
          textContainer.style.setProperty("--total-scale-factor", exactScaleStr);
          textContainer.style.setProperty("--user-unit", "1");
          textContainer.style.setProperty("--scale-round-x", "1px");
          textContainer.style.setProperty("--scale-round-y", "1px");

          const [vbX0 = 0, vbY0 = 0, vbX1 = baseVp.width, vbY1 = baseVp.height] = viewport.viewBox;
          const rawDims = {
            pageX: vbX0,
            pageY: vbY0,
            pageWidth: Math.max(1, vbX1 - vbX0),
            pageHeight: Math.max(1, vbY1 - vbY0),
          };

          const textContent = await page.getTextContent();
          if (cancelled) return;

          let graphicBoxes: PdfGraphicBox[] = [];
          if (pdfOps) {
            try {
              const opList = await page.getOperatorList();
              if (!cancelled) {
                graphicBoxes = extractPdfGraphicBoxesFromOperatorList(opList, pdfOps, rawDims);
              }
            } catch {
              graphicBoxes = [];
            }
          }
          if (cancelled) return;

          const layout = layoutPdfTextItems(
            textContent as unknown as PdfRawTextContent,
            rawDims,
            graphicBoxes,
          );
          laidOutItemsRef.current = layout.items;
          onPageLayout(pageNumber, layout.items, pageRotate);
          onTextLayerStats(pageNumber, layout.items.length > 0);

          if (layout.items.length > 0 && textLayerCtor) {
            textLayerInstance = new textLayerCtor({
              textContentSource:
                layout.textContent as unknown as ConstructorParameters<PdfTextLayerCtor>[0]["textContentSource"],
              container: textContainer,
              viewport,
            });
            await textLayerInstance.render();
            if (cancelled) return;

            const divs = textLayerInstance.textDivs;
            for (let i = 0; i < divs.length && i < layout.items.length; i += 1) {
              const span = divs[i];
              const meta = layout.items[i];
              span.dataset.pdfPage = String(pageNumber);
              span.dataset.pdfItemIdx = String(meta.readingIndex);
              span.dataset.pdfRegion = String(meta.regionId);
              span.dataset.pdfKind = meta.blockKind;
            }
            const endOfContent = document.createElement("div");
            endOfContent.className = "endOfContent";
            textContainer.append(endOfContent);
          }
        }
      })
      .catch(() => {
        // Individual page render failure is non-fatal.
      });

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [
    pdfDoc,
    textLayerCtor,
    pdfOps,
    pageNumber,
    scale,
    rotation,
    shouldRender,
    onTextLayerStats,
    onPageLayout,
  ]);

  const handleBoxPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (toolMode !== "box" || e.button !== 0) return;
    const shell = shellRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    const x = Math.min(rect.width, Math.max(0, e.clientX - rect.left));
    const y = Math.min(rect.height, Math.max(0, e.clientY - rect.top));
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart({ x, y });
    setDragCurrent({ x, y });
  };

  const handleBoxPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const shell = shellRef.current;
    if (!shell) return;
    const rect = shell.getBoundingClientRect();
    const x = Math.min(rect.width, Math.max(0, e.clientX - rect.left));
    const y = Math.min(rect.height, Math.max(0, e.clientY - rect.top));
    setDragCurrent({ x, y });
  };

  const handleBoxPointerUp = () => {
    if (!dragStart || !dragCurrent) {
      setDragStart(null);
      setDragCurrent(null);
      return;
    }
    const left = Math.min(dragStart.x, dragCurrent.x);
    const top = Math.min(dragStart.y, dragCurrent.y);
    const w = Math.abs(dragCurrent.x - dragStart.x);
    const h = Math.abs(dragCurrent.y - dragStart.y);
    setDragStart(null);
    setDragCurrent(null);

    if (w < 8 || h < 8 || size.width <= 0 || size.height <= 0) return;
    const displayNorm: PdfNormRect = {
      x: left / size.width,
      y: top / size.height,
      w: w / size.width,
      h: h / size.height,
    };
    const canonical = unrotateNormRectFromDisplay(displayNorm, effectiveRotation);
    const boxInfo = extractBoxSelectionInfo(laidOutItemsRef.current, canonical);
    onCreateBoxDraft({
      page: pageNumber,
      rect: canonical,
      boxInfo,
    });
  };

  const marqueeStyle = useMemo(() => {
    if (!dragStart || !dragCurrent) return null;
    return {
      left: Math.min(dragStart.x, dragCurrent.x),
      top: Math.min(dragStart.y, dragCurrent.y),
      width: Math.abs(dragCurrent.x - dragStart.x),
      height: Math.abs(dragCurrent.y - dragStart.y),
    };
  }, [dragStart, dragCurrent]);

  return (
    <div
      ref={setRefs}
      data-pdf-page={pageNumber}
      data-pdf-effective-rotation={effectiveRotation}
      className="v2-pdf-page-shell"
      style={{ width: size.width, height: size.height }}
    >
      {shouldRender ? (
        <>
          <canvas ref={canvasRef} className="v2-pdf-canvas" />
          <div
            ref={textLayerRef}
            data-prose-selecting={proseSelecting ? "true" : undefined}
            className={cn("v2-pdf-text-layer", isSelectingText && "is-selecting")}
          />
          <div className="v2-pdf-highlights-layer">
            {annotations.map((ann) =>
              (ann.rects ?? []).map((rect, idx) => {
                const display = rotateNormRectForDisplay(rect, effectiveRotation);
                return (
                  <button
                    key={`${ann.id}-${idx}`}
                    type="button"
                    data-active={activeAnnotationId === ann.id ? "true" : undefined}
                    aria-label={`第 ${pageNumber} 页划线批注：${ann.quote.slice(0, 30)}`}
                    title={ann.note ? `${ann.quote}\n批注：${ann.note}` : ann.quote}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAnnotation(ann);
                    }}
                    className="v2-pdf-hl-rect"
                    style={{
                      left: `${display.x * 100}%`,
                      top: `${display.y * 100}%`,
                      width: `${display.w * 100}%`,
                      height: `${display.h * 100}%`,
                      backgroundColor: HIGHLIGHT_FILL[ann.color] ?? HIGHLIGHT_FILL.amber,
                      borderBottom: `1.5px solid ${HIGHLIGHT_STROKE[ann.color] ?? HIGHLIGHT_STROKE.amber}`,
                    }}
                  />
                );
              }),
            )}
            {focusedRect ? (() => {
              const display = rotateNormRectForDisplay(focusedRect, effectiveRotation);
              return (
                <div
                  data-pdf-anchor-focus="true"
                  aria-hidden="true"
                  className="v2-pdf-anchor-focus"
                  style={{
                    left: `${display.x * 100}%`,
                    top: `${display.y * 100}%`,
                    width: `${display.w * 100}%`,
                    height: `${display.h * 100}%`,
                  }}
                />
              );
            })() : null}
          </div>
          {toolMode === "box" ? (
            <div
              className="v2-pdf-box-layer"
              onPointerDown={handleBoxPointerDown}
              onPointerMove={handleBoxPointerMove}
              onPointerUp={handleBoxPointerUp}
            >
              {marqueeStyle ? <div className="v2-pdf-marquee" style={marqueeStyle} /> : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className="h-full w-full flex items-center justify-center text-xs text-[var(--ink-muted)]">
          第 {pageNumber} 页
        </div>
      )}
      <span className="v2-pdf-page-badge tabular-nums">{pageNumber}</span>
    </div>
  );
}

function edgeCaret(target: Element | null, x: number, y: number) {
  const span = target?.closest<HTMLElement>("span[data-pdf-item-idx]");
  const node = span?.firstChild;
  if (!span || !(node instanceof Text) || span.dir === "rtl") return null;
  const page = span.closest<HTMLElement>("[data-pdf-effective-rotation]");
  const rotation = normalizeRotation(Number(page?.dataset.pdfEffectiveRotation));
  const edge = pdfRunEdge(span.getBoundingClientRect(), { x, y }, rotation);
  return edge ? { node, offset: edge === "end" ? node.length : 0 } : null;
}

function resolveSpanEndpointFromNode(
  node: Node | null,
  offset: number,
  stageEl: HTMLElement | null,
): PdfSelectionEndpoint | null {
  if (!node || !stageEl || !stageEl.contains(node)) return null;
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  const span = el?.closest<HTMLElement>("span[data-pdf-item-idx][data-pdf-page]") ?? null;
  if (!span || !stageEl.contains(span)) return null;
  const pageNumber = Number(span.dataset.pdfPage);
  const readingIndex = Number(span.dataset.pdfItemIdx);
  if (!Number.isInteger(pageNumber) || !Number.isInteger(readingIndex)) return null;

  const fullText = span.textContent ?? "";
  let charOffset = 0;
  if (node === span) {
    charOffset = offset <= 0 ? 0 : fullText.length;
  } else {
    try {
      const r = document.createRange();
      r.selectNodeContents(span);
      r.setEnd(node, Math.max(0, offset));
      charOffset = r.toString().length;
    } catch {
      charOffset = Math.max(0, Math.min(fullText.length, offset));
    }
  }
  return {
    pageNumber,
    readingIndex,
    charOffset: Math.max(0, Math.min(fullText.length, charOffset)),
  };
}

/**
 * Lazy-loaded PDF.js original viewer with virtualized pagination, XY-Cut reading-order
 * TextLayer selection, cross-page & reverse-drag correction, scanned-PDF marquee box
 * annotations, canonical unrotated highlight overlays, and automatic iframe fallback.
 */
export function PdfOriginalViewer({
  sourceId,
  versionId,
  filename,
  sourceTitle,
  jumpToPageSignal,
  onScrolledChange,
  onSwitchToMarkdown,
  onAskSelection,
  onSendExcerptToBoard,
}: {
  sourceId: string;
  versionId: string;
  filename?: string;
  sourceTitle?: string;
  jumpToPageSignal?: { page: number; rect?: PdfNormRect | null; nonce: number } | null;
  onScrolledChange?: (scrolled: boolean) => void;
  onSwitchToMarkdown: () => void;
  onAskSelection?: (selectedText: string, versionId?: string, start?: number | null) => void;
  onSendExcerptToBoard?: (anchor: {
    sourceId: string;
    versionId?: string;
    sourceTitle: string;
    quote?: string;
    page?: number | null;
    annotationId?: string;
  }) => void;
}) {
  const pushToast = useUiStore((s) => s.pushToast);
  const byDoc = useAnnotationStore((s) => s.byDoc);
  const addAnnotation = useAnnotationStore((s) => s.addAnnotation);
  const updateNote = useAnnotationStore((s) => s.updateNote);
  const updateColor = useAnnotationStore((s) => s.updateColor);

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [textLayerCtor, setTextLayerCtor] = useState<PdfTextLayerCtor | null>(null);
  const [pdfOps, setPdfOps] = useState<PdfjsOpsMap | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleRange, setVisibleRange] = useState<{ min: number; max: number }>({ min: 1, max: 3 });
  const [selectionPinnedRange, setSelectionPinnedRange] = useState<{
    min: number;
    max: number;
  } | null>(null);
  const [isSelectingText, setIsSelectingText] = useState(false);
  const [proseSelecting, setProseSelecting] = useState(false);
  const [scale, setScale] = useState<number>(PDF_DEFAULT_SCALE);
  const [rotation, setRotation] = useState<PdfRotation>(0);
  const [toolMode, setToolMode] = useState<"text" | "box">("text");
  const [activeColor, setActiveColor] = useState<HighlightColor>("amber");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fallbackReason, setFallbackReason] = useState("");
  const [forceIframe, setForceIframe] = useState(false);

  const [textLayerStats, setTextLayerStats] = useState<Record<number, boolean>>({});
  const [focusedAnchorRect, setFocusedAnchorRect] = useState<{
    page: number;
    rect: PdfNormRect;
  } | null>(null);
  const [draft, setDraft] = useState<PendingDraftAnnotation | null>(null);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [showAnnDrawer, setShowAnnDrawer] = useState(false);
  const [pageJumpOpen, setPageJumpOpen] = useState(false);
  const [pageJumpDraft, setPageJumpDraft] = useState("");
  const [toolPopoverOpen, setToolPopoverOpen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const stageScrolledRef = useRef(false);
  const pageElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const pageLayoutsRef = useRef<Map<number, PdfLaidOutItem[]>>(new Map());
  const pageRotatesRef = useRef<Map<number, PdfRotation>>(new Map());
  const visiblePagesRef = useRef<Set<number>>(new Set([1]));
  const isDraggingTextRef = useRef(false);
  const dragAnchorRef = useRef<PdfSelectionEndpoint | null>(null);
  const dragEdgeRef = useRef<ReturnType<typeof edgeCaret>>(null);
  const docKey = pdfPageStorageKey(sourceId, versionId);
  const restoredPageKeyRef = useRef("");
  const restoringPageRef = useRef(false);
  const pageSaveTimerRef = useRef<number | null>(null);
  const latestPageRef = useRef<{ sourceId: string; versionId: string; page: number } | null>(null);
  const flushInstanceIdRef = useRef(
    `pdf-page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  );
  const wheelAccumRef = useRef(0);
  const wheelLastTimeRef = useRef(0);
  const wheelCooldownUntilRef = useRef(0);
  const pendingZoomScrollRatioRef = useRef<number | null>(null);

  // The observer includes 200 px of prefetch space. Only the actual viewport
  // determines which page belongs in the toolbar and the reading bookmark.
  const syncReadingPage = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || restoringPageRef.current) return;
    const viewport = stage.getBoundingClientRect();
    let largest = 0;
    let selected = 0;
    for (const page of visiblePagesRef.current) {
      const rect = pageElsRef.current.get(page)?.getBoundingClientRect();
      if (!rect) continue;
      const overlap = Math.min(rect.bottom, viewport.bottom) - Math.max(rect.top, viewport.top);
      if (overlap > largest) {
        largest = overlap;
        selected = page;
      }
    }
    if (selected) setCurrentPage(selected);
  }, []);

  const handleStageScroll = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    syncReadingPage();
    const next = stage.scrollTop > 8;
    if (next !== stageScrolledRef.current) {
      stageScrolledRef.current = next;
      onScrolledChange?.(next);
    }
  }, [onScrolledChange, syncReadingPage]);

  useEffect(() => {
    stageScrolledRef.current = false;
    onScrolledChange?.(false);
    return () => {
      stageScrolledRef.current = false;
      onScrolledChange?.(false);
    };
  }, [sourceId, versionId, forceIframe, fallbackReason, onScrolledChange]);

  const flushSavedPdfPage = useCallback(() => {
    if (pageSaveTimerRef.current !== null) {
      window.clearTimeout(pageSaveTimerRef.current);
      pageSaveTimerRef.current = null;
    }
    if (latestPageRef.current) {
      writeSavedPdfPage(
        latestPageRef.current.sourceId,
        latestPageRef.current.versionId,
        latestPageRef.current.page,
      );
      latestPageRef.current = null;
    }
  }, []);

  useEffect(() => {
    return registerPendingFlush(flushInstanceIdRef.current, () => {
      flushSavedPdfPage();
    });
  }, [flushSavedPdfPage]);

  useEffect(() => {
    return () => {
      flushSavedPdfPage();
    };
  }, [flushSavedPdfPage]);

  const applyScaleChange = useCallback((computeNext: (cur: number) => number) => {
    const stage = stageRef.current;
    if (stage && stage.scrollHeight > stage.clientHeight) {
      pendingZoomScrollRatioRef.current =
        stage.scrollTop / Math.max(1, stage.scrollHeight - stage.clientHeight);
    }
    setScale((cur) => {
      const next = computeNext(cur);
      return Math.min(PDF_MAX_SCALE, Math.max(PDF_MIN_SCALE, next));
    });
  }, []);

  // Preserve vertical reading position smoothly across zoom step transitions.
  useEffect(() => {
    const ratio = pendingZoomScrollRatioRef.current;
    if (ratio == null) return;
    pendingZoomScrollRatioRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      const stage = stageRef.current;
      if (!stage) return;
      const maxTop = Math.max(0, stage.scrollHeight - stage.clientHeight);
      if (maxTop > 0) {
        stage.scrollTop = Math.round(ratio * maxTop);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scale]);

  // Damped Ctrl+Wheel (or Meta+Wheel pinch) zoom stepping smoothly through discrete scale steps.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || numPages === 0 || forceIframe || fallbackReason) return;

    const onWheel = (ev: WheelEvent) => {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      const now = performance.now();
      if (now - wheelLastTimeRef.current > 220) {
        wheelAccumRef.current = 0;
      }
      // Reset accumulator on direction reversal so zoom responds crisply.
      if (
        (wheelAccumRef.current > 0 && ev.deltaY < 0) ||
        (wheelAccumRef.current < 0 && ev.deltaY > 0)
      ) {
        wheelAccumRef.current = 0;
      }
      wheelLastTimeRef.current = now;
      wheelAccumRef.current += ev.deltaY;

      if (now < wheelCooldownUntilRef.current) return;
      if (Math.abs(wheelAccumRef.current) < 48) return;

      const direction: -1 | 1 = wheelAccumRef.current < 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelCooldownUntilRef.current = now + 95;
      applyScaleChange((cur) => stepPdfScale(cur, direction));
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [numPages, forceIframe, fallbackReason, applyScaleChange]);

  // Dismiss PDF draft editor, selected highlight, or annotations drawer cleanly with Escape.
  useEffect(() => {
    if (!draft && !selectedAnnId && !showAnnDrawer) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (draft) {
        setDraft(null);
      } else if (selectedAnnId) {
        setSelectedAnnId(null);
      } else if (showAnnDrawer) {
        setShowAnnDrawer(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draft, selectedAnnId, showAnnDrawer]);

  const docAnnotations = useMemo(
    () => getAnnotationsForDoc(byDoc, sourceId, versionId),
    [byDoc, sourceId, versionId],
  );
  const pdfAnnotations = useMemo(
    () => docAnnotations.filter((a) => typeof a.page === "number" && a.page >= 1 && (a.rects?.length ?? 0) > 0),
    [docAnnotations],
  );
  const annotationsByPage = useMemo(() => {
    const map = new Map<number, DocumentAnnotation[]>();
    for (const ann of pdfAnnotations) {
      if (!ann.page) continue;
      const list = map.get(ann.page) ?? [];
      list.push(ann);
      map.set(ann.page, list);
    }
    return map;
  }, [pdfAnnotations]);

  const selectedAnn = useMemo(
    () => (selectedAnnId ? docAnnotations.find((a) => a.id === selectedAnnId) ?? null : null),
    [docAnnotations, selectedAnnId],
  );

  const focusRequest = useRef<AbortController | null>(null);
  const [locating, setLocating] = useState(false);
  useEffect(() => {
    setLocating(false);
    return () => {
      focusRequest.current?.abort();
      focusRequest.current = null;
    };
  }, [sourceId, versionId, draft, selectedAnnId]);

  const askPdfSelection = async (segments: readonly PdfFocusSegment[]) => {
    if (!onAskSelection || focusRequest.current) return;
    const controller = new AbortController();
    focusRequest.current = controller;
    setLocating(true);
    try {
      const { version } = await api.sourceContent(sourceId, versionId, controller.signal, true);
      if (controller.signal.aborted) return;
      if (version.id !== versionId || version.source_id !== sourceId ||
          version.structure?.layout?.original.status !== "matched") {
        pushToast({ kind: "error", title: "无法核对当前 PDF 版本，请在排版视图中选取原文" });
        return;
      }
      const focus = resolvePdfFocus(version, segments);
      if (!focus) {
        pushToast({ kind: "error", title: "无法唯一定位连续原文，请分段选取或补选前后文" });
        return;
      }
      onAskSelection(focus.quote, versionId, focus.start);
      setDraft(null);
      setSelectedAnnId(null);
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      if (!controller.signal.aborted) {
        pushToast({ kind: "error", title: "核对 PDF 原文失败", description: errorMessage(err) });
      }
    } finally {
      if (focusRequest.current === controller) {
        focusRequest.current = null;
        setLocating(false);
      }
    }
  };

  const isLikelyScanned = useMemo(() => {
    const entries = Object.values(textLayerStats);
    return entries.length > 0 && entries.every((hasText) => !hasText);
  }, [textLayerStats]);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    flushSavedPdfPage();
    pageLayoutsRef.current.clear();
    pageRotatesRef.current.clear();
    isDraggingTextRef.current = false;
    dragAnchorRef.current = null;
    restoredPageKeyRef.current = "";
    restoringPageRef.current = false;
    setLoading(true);
    setError("");
    setFallbackReason("");
    setForceIframe(false);
    setBlobUrl(null);
    setPdfDoc(null);
    setPdfOps(null);
    setNumPages(0);
    setCurrentPage(1);
    setVisibleRange({ min: 1, max: 3 });
    setSelectionPinnedRange(null);
    setIsSelectingText(false);
    setProseSelecting(false);
    setTextLayerStats({});
    setFocusedAnchorRect(null);
    setDraft(null);
    setSelectedAnnId(null);
    setPageJumpOpen(false);
    setPageJumpDraft("");

    void api
      .downloadSource(sourceId, versionId)
      .then(async (raw) => {
        if (!alive) return;
        const pdfBlob =
          raw.type === "application/pdf"
            ? raw
            : new Blob([raw], { type: "application/pdf" });
        objectUrl = URL.createObjectURL(pdfBlob);
        setBlobUrl(objectUrl);

        try {
          const [pdfjs, buf] = await Promise.all([loadPdfjs(), pdfBlob.arrayBuffer()]);
          if (!alive) return;
          ensurePdfWorker(pdfjs.GlobalWorkerOptions);
          loadingTask = pdfjs.getDocument({
            data: new Uint8Array(buf),
            useSystemFonts: true,
          });
          const loadedDoc = await loadingTask.promise;
          if (!alive) {
            await loadingTask.destroy();
            return;
          }
          const savedPage = readSavedPdfPage(sourceId, versionId);
          const initialPage =
            savedPage && savedPage >= 1 && savedPage <= loadedDoc.numPages ? savedPage : 1;
          setTextLayerCtor(() => pdfjs.TextLayer);
          setPdfOps(() => pdfjs.OPS);
          setPdfDoc(loadedDoc);
          setNumPages(loadedDoc.numPages);
          setCurrentPage(initialPage);
          setVisibleRange({
            min: Math.max(1, initialPage - 1),
            max: Math.min(loadedDoc.numPages, initialPage + 1),
          });
        } catch (pdfErr) {
          if (!alive) return;
          const name = (pdfErr as { name?: string })?.name || "";
          setFallbackReason(
            name === "PasswordException"
              ? "当前 PDF 已加密，仅支持原样查看。"
              : "当前资料暂不支持文本层解析，已切换为原样查看。",
          );
        }
      })
      .catch((err) => {
        if (!alive) return;
        setError(errorMessage(err, "无法加载原件 PDF，可能未保留原件。"));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      if (loadingTask) void loadingTask.destroy();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceId, versionId, flushSavedPdfPage]);

  // IntersectionObserver to virtualize pages: render visible pages ±1
  useEffect(() => {
    const root = stageRef.current;
    if (!root || numPages === 0 || forceIframe || fallbackReason) return;
    visiblePagesRef.current.clear();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const p = Number((entry.target as HTMLElement).dataset.pdfPage);
          if (!Number.isFinite(p)) continue;
          if (entry.isIntersecting) visiblePagesRef.current.add(p);
          else visiblePagesRef.current.delete(p);
        }
        if (restoringPageRef.current) return;
        if (visiblePagesRef.current.size > 0) {
          const pages = Array.from(visiblePagesRef.current).sort((a, b) => a - b);
          const minVis = pages[0];
          const maxVis = pages[pages.length - 1];
          syncReadingPage();
          const nextMin = Math.max(1, minVis - 1);
          const nextMax = Math.min(numPages, maxVis + 1);
          setVisibleRange({ min: nextMin, max: nextMax });
          if (isDraggingTextRef.current) {
            setSelectionPinnedRange((prev) =>
              prev
                ? { min: Math.min(prev.min, nextMin), max: Math.max(prev.max, nextMax) }
                : { min: nextMin, max: nextMax },
            );
          }
        }
      },
      { root, rootMargin: "200px 0px", threshold: 0.05 },
    );

    for (const el of pageElsRef.current.values()) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [numPages, forceIframe, fallbackReason, loading, syncReadingPage]);

  // Restore saved per-source PDF page scroll position cleanly once pages mount.
  useEffect(() => {
    if (loading || numPages <= 0 || forceIframe || fallbackReason) return;
    if (!jumpToPageSignal && restoredPageKeyRef.current === docKey) return;
    restoredPageKeyRef.current = docKey;

    const savedPage = jumpToPageSignal?.page ?? readSavedPdfPage(sourceId, versionId);
    if (!savedPage || savedPage > numPages || (savedPage === 1 && !jumpToPageSignal)) return;

    restoringPageRef.current = true;
    setCurrentPage(savedPage);
    setVisibleRange({
      min: Math.max(1, savedPage - 1),
      max: Math.min(numPages, savedPage + 1),
    });

    const jumpRect =
      jumpToPageSignal?.rect &&
      jumpToPageSignal.rect.w > 0 &&
      jumpToPageSignal.rect.h > 0
        ? jumpToPageSignal.rect
        : null;
    setFocusedAnchorRect(jumpRect ? { page: savedPage, rect: jumpRect } : null);

    const alignSavedPage = () => {
      const target = pageElsRef.current.get(savedPage);
      const stage = stageRef.current;
      if (!target || !stage) return;
      if (jumpRect) {
        const focusEl = target.querySelector<HTMLElement>('[data-pdf-anchor-focus="true"]');
        if (focusEl) {
          focusEl.scrollIntoView({ block: "center", behavior: "auto" });
          return;
        }
      }
      target.scrollIntoView({ block: "start", behavior: "auto" });
    };

    let f2 = 0;
    const f1 = window.requestAnimationFrame(() => {
      alignSavedPage();
      f2 = window.requestAnimationFrame(alignSavedPage);
    });
    const releaseTimer = window.setTimeout(() => {
      alignSavedPage();
      restoringPageRef.current = false;
    }, 320);
    const clearFocusTimer = jumpRect
      ? window.setTimeout(() => {
          setFocusedAnchorRect((cur) =>
            cur && cur.page === savedPage && cur.rect === jumpRect ? null : cur,
          );
        }, 6000)
      : null;

    return () => {
      window.cancelAnimationFrame(f1);
      window.cancelAnimationFrame(f2);
      window.clearTimeout(releaseTimer);
      if (clearFocusTimer !== null) window.clearTimeout(clearFocusTimer);
      restoringPageRef.current = false;
    };
  }, [docKey, sourceId, versionId, numPages, forceIframe, fallbackReason, jumpToPageSignal, loading]);

  // Debounce persist exact per-source PDF page number whenever currentPage changes after restore.
  useEffect(() => {
    if (numPages <= 0 || forceIframe || fallbackReason) return;
    if (restoredPageKeyRef.current !== docKey || restoringPageRef.current) return;
    latestPageRef.current = { sourceId, versionId, page: currentPage };
    if (pageSaveTimerRef.current !== null) {
      window.clearTimeout(pageSaveTimerRef.current);
    }
    pageSaveTimerRef.current = window.setTimeout(() => {
      pageSaveTimerRef.current = null;
      if (latestPageRef.current) {
        writeSavedPdfPage(
          latestPageRef.current.sourceId,
          latestPageRef.current.versionId,
          latestPageRef.current.page,
        );
        latestPageRef.current = null;
      }
    }, 250);
  }, [currentPage, docKey, sourceId, versionId, numPages, forceIframe, fallbackReason]);

  const registerPageEl = useCallback((pageNumber: number, el: HTMLDivElement | null) => {
    if (el) pageElsRef.current.set(pageNumber, el);
    else pageElsRef.current.delete(pageNumber);
  }, []);

  const handlePageLayout = useCallback(
    (pageNumber: number, items: PdfLaidOutItem[], inherentRotate: PdfRotation) => {
      pageLayoutsRef.current.set(pageNumber, items);
      pageRotatesRef.current.set(pageNumber, inherentRotate);
    },
    [],
  );

  const handleTextLayerStats = useCallback((pageNumber: number, hasText: boolean) => {
    setTextLayerStats((prev) => (prev[pageNumber] === hasText ? prev : { ...prev, [pageNumber]: hasText }));
  }, []);

  // Safely cancel any active drag / pinned pages when zoom, rotation, or tool mode changes.
  useEffect(() => {
    isDraggingTextRef.current = false;
    dragAnchorRef.current = null;
    setIsSelectingText(false);
    setProseSelecting(false);
    setSelectionPinnedRange(null);
  }, [scale, rotation, toolMode, sourceId, versionId]);

  const resolvePointerFallbackEndpoint = useCallback(
    (
      clientX: number,
      clientY: number,
      anchor?: PdfSelectionEndpoint | null,
    ): PdfSelectionEndpoint | null => {
      let targetPage = 0;
      let bestDist = Infinity;
      let targetBox: DOMRect | null = null;
      for (const [page, el] of pageElsRef.current.entries()) {
        const box = el.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0) continue;
        const dy = clientY < box.top ? box.top - clientY : clientY > box.bottom ? clientY - box.bottom : 0;
        if (dy < bestDist) {
          bestDist = dy;
          targetPage = page;
          targetBox = box;
        }
      }
      if (!targetPage || !targetBox) return null;
      const items = pageLayoutsRef.current.get(targetPage);
      if (!items?.length) return null;
      const displayX = Math.max(0, Math.min(1, (clientX - targetBox.left) / targetBox.width));
      const displayY = Math.max(0, Math.min(1, (clientY - targetBox.top) / targetBox.height));
      const effectiveRot = effectivePageRotation(pageRotatesRef.current.get(targetPage), rotation);
      const canonical = unrotateNormRectFromDisplay(
        { x: displayX, y: displayY, w: 0, h: 0 },
        effectiveRot,
      );
      const anchorItem =
        anchor && anchor.pageNumber === targetPage
          ? pageLayoutsRef.current.get(anchor.pageNumber)?.[anchor.readingIndex] ?? null
          : null;
      const resolved = resolveNearestItemInCanonicalSpace(
        items,
        { x: canonical.x, y: canonical.y },
        anchorItem,
      );
      if (!resolved) return null;
      return {
        pageNumber: targetPage,
        readingIndex: resolved.readingIndex,
        charOffset: resolved.charOffset,
      };
    },
    [rotation],
  );

  const resolveActivePdfSelection = useCallback(
    (
      pointerClient?: { x: number; y: number },
      includeFiguresOverride?: boolean,
    ): {
      corrected: CorrectedPdfSelection;
      anchor: PdfSelectionEndpoint;
      focus: PdfSelectionEndpoint;
    } | null => {
      const stage = stageRef.current;
      const sel = window.getSelection();
      if (!stage || !sel || sel.isCollapsed || sel.rangeCount === 0) return null;
      const range = sel.getRangeAt(0);
      if (
        !stage.contains(range.startContainer) &&
        !stage.contains(range.endContainer) &&
        !stage.contains(sel.anchorNode)
      ) {
        return null;
      }

      const anchor =
        resolveSpanEndpointFromNode(sel.anchorNode, sel.anchorOffset, stage) ??
        dragAnchorRef.current ??
        resolveSpanEndpointFromNode(range.startContainer, range.startOffset, stage);
      if (!anchor) return null;

      let focus = resolveSpanEndpointFromNode(sel.focusNode, sel.focusOffset, stage);
      if (!focus && pointerClient) {
        focus = resolvePointerFallbackEndpoint(pointerClient.x, pointerClient.y, anchor);
      }
      if (!focus) {
        focus = resolveSpanEndpointFromNode(range.endContainer, range.endOffset, stage);
      }
      if (!focus) return null;

      const corrected = resolveCorrectedPdfSelection(
        anchor,
        focus,
        pageLayoutsRef.current,
        includeFiguresOverride !== undefined ? { includeFigures: includeFiguresOverride } : undefined,
      );
      if (!corrected) return null;
      return { corrected, anchor, focus };
    },
    [resolvePointerFallbackEndpoint],
  );

  const openTextSelectionDraft = useCallback(
    (pointerClient?: { x: number; y: number }) => {
      if (toolMode !== "text") return;
      const resolved = resolveActivePdfSelection(pointerClient);
      if (!resolved) return;
      const { corrected, anchor, focus } = resolved;
      setSelectedAnnId(null);
      setDraft({
        mode: "text",
        pages: corrected.pages,
        quote: corrected.text,
        note: "",
        color: activeColor,
        anchor,
        focus,
        includesFigureLabels: corrected.includesFigureLabels,
        excludedFigureItems: corrected.excludedFigureItems,
        excludedCaptionItems: corrected.excludedCaptionItems,
      });
    },
    [toolMode, resolveActivePdfSelection, activeColor],
  );

  const handleStagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (toolMode !== "text" || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      const shell = target?.closest<HTMLElement>("[data-pdf-page]") ?? null;
      if (!shell) return;
      const pageNum = Number(shell.dataset.pdfPage);
      if (!Number.isInteger(pageNum) || pageNum < 1) return;

      const span = target?.closest<HTMLElement>("span[data-pdf-item-idx][data-pdf-page]") ?? null;
      const startedOnFigure = span?.dataset.pdfKind === "figure";

      isDraggingTextRef.current = true;
      dragEdgeRef.current = edgeCaret(span, e.clientX, e.clientY);
      setIsSelectingText(true);
      setProseSelecting(!startedOnFigure);
      setSelectionPinnedRange({
        min: Math.max(1, pageNum - 1),
        max: Math.min(Math.max(1, numPages), pageNum + 1),
      });

      if (span) {
        const idx = Number(span.dataset.pdfItemIdx);
        dragAnchorRef.current = Number.isInteger(idx)
          ? { pageNumber: pageNum, readingIndex: idx, charOffset: 0 }
          : null;
      } else {
        dragAnchorRef.current = null;
      }
    },
    [toolMode, numPages],
  );

  useEffect(() => {
    const finishDrag = (ev: PointerEvent) => {
      if (!isDraggingTextRef.current) return;
      isDraggingTextRef.current = false;
      setIsSelectingText(false);
      setProseSelecting(false);
      const client = { x: ev.clientX, y: ev.clientY };
      const start = dragEdgeRef.current;
      dragEdgeRef.current = null;
      const end = edgeCaret(document.elementFromPoint(client.x, client.y), client.x, client.y);
      // Let Blink finalize the selection. Correct only a one-character rounding
      // error within the very same span, preserving reverse drags and Ctrl+C.
      window.setTimeout(() => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.anchorNode && sel.focusNode) {
          const a = start?.node === sel.anchorNode && Math.abs(start.offset - sel.anchorOffset) === 1
            ? start.offset : sel.anchorOffset;
          const b = end?.node === sel.focusNode && Math.abs(end.offset - sel.focusOffset) === 1
            ? end.offset : sel.focusOffset;
          if (a !== sel.anchorOffset || b !== sel.focusOffset) {
            sel.setBaseAndExtent(sel.anchorNode, a, sel.focusNode, b);
          }
        }
        openTextSelectionDraft(client);
        dragAnchorRef.current = null;
        setSelectionPinnedRange(null);
      }, 0);
    };
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [openTextSelectionDraft]);

  const handleStageDoubleClick = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (toolMode !== "text") return;
      openTextSelectionDraft({ x: e.clientX, y: e.clientY });
    },
    [toolMode, openTextSelectionDraft],
  );

  const handleStageCopy = useCallback(
    (e: ReactClipboardEvent<HTMLDivElement>) => {
      if (toolMode !== "text") return;
      const includeOverride =
        draft?.mode === "text" && draft.includesFigureLabels ? true : undefined;
      const resolved = resolveActivePdfSelection(undefined, includeOverride);
      if (!resolved) return;
      e.preventDefault();
      e.clipboardData.setData("text/plain", resolved.corrected.text);
    },
    [toolMode, draft, resolveActivePdfSelection],
  );

  const copyQuoteText = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      try {
        await navigator.clipboard.writeText(cleaned);
        pushToast({ kind: "success", title: "已复制校正后的原文" });
      } catch {
        pushToast({ kind: "error", title: "复制失败，请检查剪贴板权限" });
      }
    },
    [pushToast],
  );

  const scrollToPage = useCallback(
    (pageNumber: number) => {
      const clamped = Math.min(Math.max(1, pageNumber), Math.max(1, numPages));
      setCurrentPage(clamped);
      setVisibleRange({
        min: Math.max(1, clamped - 1),
        max: Math.min(Math.max(1, numPages), clamped + 1),
      });
      const target = pageElsRef.current.get(clamped);
      scrollIntoViewSafe(target, { block: "start" });
    },
    [numPages],
  );

  const handleFitWidth = useCallback(() => {
    if (!pdfDoc) return;
    const stage = stageRef.current;
    if (!stage) return;
    const targetPage = Math.min(Math.max(1, currentPage), Math.max(1, numPages));
    void pdfDoc
      .getPage(targetPage)
      .then((page) => {
        const effectiveRot = effectivePageRotation(page.rotate, rotation);
        const baseVp = page.getViewport({ scale: 1, rotation: effectiveRot });
        if (baseVp.width <= 0) return;
        const availWidth = Math.max(240, stage.clientWidth - 48);
        const nextScale = Math.round((availWidth / baseVp.width) * 100) / 100;
        applyScaleChange(() => nextScale);
      })
      .catch(() => {
        // Ignore transient page viewport lookup error cleanly.
      });
  }, [pdfDoc, currentPage, numPages, rotation, applyScaleChange]);

  const pageJumpCancelledRef = useRef(false);

  const commitPageJump = useCallback(() => {
    if (pageJumpCancelledRef.current) {
      pageJumpCancelledRef.current = false;
      return;
    }
    const parsed = Number.parseInt(pageJumpDraft.trim(), 10);
    setPageJumpOpen(false);
    setPageJumpDraft("");
    if (Number.isFinite(parsed) && parsed >= 1) {
      scrollToPage(parsed);
    }
  }, [pageJumpDraft, scrollToPage]);

  const triggerDownloadOriginal = useCallback(() => {
    if (!blobUrl) return;
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename || `${sourceId}.pdf`;
    link.click();
  }, [blobUrl, filename, sourceId]);

  const activeColorMeta =
    HIGHLIGHT_COLORS.find((c) => c.id === activeColor) ?? HIGHLIGHT_COLORS[0];

  const handleCreateBoxDraft = useCallback(
    (payload: { page: number; rect: PdfNormRect; boxInfo: PdfBoxSelectionResult }) => {
      setSelectedAnnId(null);
      const quote = payload.boxInfo.text || payload.boxInfo.caption || "";
      setDraft({
        mode: "box",
        pages: [
          {
            page: payload.page,
            text: quote,
            rects: [payload.rect],
            startReadingIndex: 0,
            endReadingIndex: 0,
          },
        ],
        quote,
        note: "",
        color: activeColor,
        boxKind: payload.boxInfo.kind,
        boxCaption: payload.boxInfo.caption,
      });
    },
    [activeColor],
  );

  const toggleDraftIncludeFigures = useCallback(() => {
    setDraft((cur) => {
      if (!cur || cur.mode !== "text" || !cur.anchor || !cur.focus) return cur;
      const nextInclude = !cur.includesFigureLabels;
      const next = resolveCorrectedPdfSelection(cur.anchor, cur.focus, pageLayoutsRef.current, {
        includeFigures: nextInclude,
      });
      if (!next) return cur;
      return {
        ...cur,
        pages: next.pages,
        quote: next.text,
        includesFigureLabels: next.includesFigureLabels,
        excludedFigureItems: next.excludedFigureItems,
        excludedCaptionItems: next.excludedCaptionItems,
      };
    });
  }, []);

  const handleConfirmDraft = () => {
    if (!draft || draft.pages.length === 0) return;
    if (draft.pages.length === 1) {
      const seg = draft.pages[0];
      addAnnotation({
        sourceId,
        versionId,
        quote: draft.quote,
        note: draft.note,
        color: draft.color,
        page: seg.page,
        rects: seg.rects,
      });
      window.getSelection()?.removeAllRanges();
      setDraft(null);
      pushToast({ kind: "success", title: `已在第 ${seg.page} 页保存划线批注` });
      return;
    }

    const startPage = draft.pages[0].page;
    const endPage = draft.pages[draft.pages.length - 1].page;
    const total = draft.pages.length;
    draft.pages.forEach((seg, idx) => {
      const prefix = `[跨页第 ${idx + 1}/${total} 段 · P${startPage}-P${endPage}]`;
      const combinedNote = draft.note.trim() ? `${prefix} ${draft.note.trim()}` : prefix;
      addAnnotation({
        sourceId,
        versionId,
        quote: seg.text,
        note: combinedNote,
        color: draft.color,
        page: seg.page,
        rects: seg.rects,
      });
    });
    window.getSelection()?.removeAllRanges();
    setDraft(null);
    pushToast({
      kind: "success",
      title: `已按页保存跨页划线批注（P${startPage}–P${endPage}，共 ${total} 页）`,
    });
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-sm text-[var(--ink-muted)] p-8">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        <span>正在载入原件 PDF…</span>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8 max-w-md mx-auto">
        <AlertCircle className="h-6 w-6 text-[var(--warn)]" />
        <p className="text-sm font-medium text-[var(--ink-primary)]">无法预览原件 PDF</p>
        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          {error || "当前版本暂无原件 PDF。"}
        </p>
        <Button size="sm" variant="primary" onClick={onSwitchToMarkdown}>
          <FileText className="h-3.5 w-3.5" />
          切回智能排版视图
        </Button>
      </div>
    );
  }

  // Graceful iframe fallback when PDF.js cannot render or user toggles native frame
  if (!pdfDoc || fallbackReason || forceIframe) {
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-4 py-1.5 flex items-center justify-between gap-2 bg-[var(--bg-app)] border-b border-[var(--border-default)] text-xs text-[var(--ink-muted)] shrink-0">
          <span>{fallbackReason || "当前资料仅支持原样查看（可切回智能排版或原件划线视图）"}</span>
          <div className="flex items-center gap-3 shrink-0">
            {pdfDoc && forceIframe ? (
              <button
                type="button"
                onClick={() => setForceIframe(false)}
                className="text-[var(--accent)] hover:underline"
              >
                返回原件划线视图
              </button>
            ) : null}
            <a
              href={blobUrl}
              download={filename || `${sourceId}.pdf`}
              className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
            >
              <Download className="h-3 w-3" />
              保存原件
            </a>
          </div>
        </div>
        <iframe
          src={`${blobUrl}#view=FitH`}
          title={filename || "PDF 原件预览"}
          className="v2-pdf-frame flex-1"
        />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden"
        data-reader-pdf-page={numPages && !forceIframe && !fallbackReason ? currentPage : undefined}>
      {/* Scanned PDF Notice */}
      {isLikelyScanned ? (
        <div className="px-4 py-2 bg-[var(--warn-soft)] border-b border-[var(--border-default)] flex items-center justify-between gap-3 text-xs text-[var(--ink-primary)] shrink-0">
          <span>此资料没有文本层，仅支持框选划线（无法直接划词复制）。</span>
          {toolMode !== "box" ? (
            <Button size="sm" variant="secondary" onClick={() => setToolMode("box")}>
              切换到框选划线
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Main Scrollable Virtualized Pages Stage (Full Viewport Returned to PDF Original) */}
      <div
        ref={stageRef}
        onScroll={handleStageScroll}
        onPointerDown={handleStagePointerDown}
        onDoubleClick={handleStageDoubleClick}
        onCopy={handleStageCopy}
        data-skip-figure={draft?.excludedFigureItems || undefined}
        data-skip-caption={draft?.excludedCaptionItems || undefined}
        className="v2-pdf-stage"
      >
        {Array.from({ length: numPages }, (_, idx) => {
          const pageNumber = idx + 1;
          const inVisible = pageNumber >= visibleRange.min && pageNumber <= visibleRange.max;
          const inPinned =
            selectionPinnedRange !== null &&
            pageNumber >= selectionPinnedRange.min &&
            pageNumber <= selectionPinnedRange.max;
          const shouldRender = inVisible || inPinned;
          return (
            <PdfPageCard
              key={pageNumber}
              pdfDoc={pdfDoc}
              textLayerCtor={textLayerCtor}
              pdfOps={pdfOps}
              pageNumber={pageNumber}
              scale={scale}
              rotation={rotation}
              shouldRender={shouldRender}
              toolMode={toolMode}
              isSelectingText={isSelectingText}
              proseSelecting={proseSelecting}
              annotations={annotationsByPage.get(pageNumber) ?? []}
              activeAnnotationId={selectedAnnId}
              focusedRect={
                focusedAnchorRect && focusedAnchorRect.page === pageNumber
                  ? focusedAnchorRect.rect
                  : null
              }
              onTextLayerStats={handleTextLayerStats}
              onPageLayout={handlePageLayout}
              onCreateBoxDraft={handleCreateBoxDraft}
              onSelectAnnotation={(ann) => {
                setDraft(null);
                setSelectedAnnId(ann.id);
              }}
              registerPageEl={registerPageEl}
            />
          );
        })}
      </div>

      {/* Single-Instance Bottom-Center Liquid Glass PDF Control Dock */}
      <div className="v2-pdf-dock-wrap">
        <LiquidGlassDock ariaLabel="PDF 阅读控制" className="v2-pdf-dock">
          {/* Pagination & Page Jump */}
          <SimpleTooltip label="上一页" disabled={currentPage <= 1}>
            <button
              type="button"
              aria-label="上一页"
              disabled={currentPage <= 1}
              onClick={() => scrollToPage(currentPage - 1)}
              className="kn-liquid-btn px-2"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>

          {pageJumpOpen ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitPageJump();
              }}
              className="inline-flex items-center gap-1 px-1"
            >
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                aria-label="输入目标页码"
                value={pageJumpDraft}
                onChange={(e) => setPageJumpDraft(e.target.value.replace(/[^\d]/g, ""))}
                onBlur={commitPageJump}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    pageJumpCancelledRef.current = true;
                    setPageJumpOpen(false);
                    setPageJumpDraft("");
                  }
                }}
                className="v2-pdf-page-input"
              />
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums pr-0.5">
                / {numPages}
              </span>
            </form>
          ) : (
            <SimpleTooltip label="点击输入页码快速跳转">
              <button
                type="button"
                aria-label={`第 ${currentPage} 页，共 ${numPages} 页，点击跳转页码`}
                onClick={() => {
                  pageJumpCancelledRef.current = false;
                  setPageJumpDraft(String(currentPage));
                  setPageJumpOpen(true);
                }}
                className="kn-liquid-btn px-2 tabular-nums text-[var(--ink-primary)]"
              >
                {currentPage} / {numPages}
              </button>
            </SimpleTooltip>
          )}

          <SimpleTooltip label="下一页" disabled={currentPage >= numPages}>
            <button
              type="button"
              aria-label="下一页"
              disabled={currentPage >= numPages}
              onClick={() => scrollToPage(currentPage + 1)}
              className="kn-liquid-btn px-2"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>

          <span className="kn-liquid-divider" aria-hidden="true" />

          {/* Zoom & Fit Width */}
          <SimpleTooltip label="缩小页面（支持 Ctrl+滚轮）" disabled={scale <= PDF_MIN_SCALE + 0.005}>
            <button
              type="button"
              aria-label="缩小"
              disabled={scale <= PDF_MIN_SCALE + 0.005}
              onClick={() => applyScaleChange((s) => stepPdfScale(s, -1))}
              className="kn-liquid-btn px-2"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip label="点击切换原尺寸 100% / 默认缩放（支持 Ctrl+滚轮）">
            <button
              type="button"
              aria-label={`当前缩放 ${Math.round(scale * 100)}%，点击切换默认或原尺寸`}
              onClick={() =>
                applyScaleChange((s) =>
                  Math.abs(s - PDF_DEFAULT_SCALE) < 0.01 ? 1 : PDF_DEFAULT_SCALE,
                )
              }
              className="kn-liquid-btn px-2 min-w-12 tabular-nums"
            >
              {Math.round(scale * 100)}%
            </button>
          </SimpleTooltip>

          <SimpleTooltip label="放大页面（支持 Ctrl+滚轮）" disabled={scale >= PDF_MAX_SCALE - 0.005}>
            <button
              type="button"
              aria-label="放大"
              disabled={scale >= PDF_MAX_SCALE - 0.005}
              onClick={() => applyScaleChange((s) => stepPdfScale(s, 1))}
              className="kn-liquid-btn px-2"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip label="适应视口宽度">
            <button
              type="button"
              aria-label="适应宽"
              onClick={handleFitWidth}
              className="kn-liquid-btn px-2"
            >
              <MoveHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">适应宽</span>
            </button>
          </SimpleTooltip>

          <span className="kn-liquid-divider" aria-hidden="true" />

          {/* Compact Annotation Tool & Color Popover */}
          <Popover open={toolPopoverOpen} onOpenChange={setToolPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-active={toolMode === "box" || toolPopoverOpen ? "true" : "false"}
                title={`划线工具（当前：${toolMode === "text" ? "划词" : "框选"} · ${activeColorMeta.label}）`}
                aria-label="划线工具与颜色设置"
                className="kn-liquid-btn px-2"
              >
                {toolMode === "box" ? (
                  <SquareDashedMousePointer className="h-3.5 w-3.5" />
                ) : (
                  <Highlighter className="h-3.5 w-3.5" />
                )}
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeColorMeta.swatch }}
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="center"
              sideOffset={12}
              className="w-56 rounded-2xl p-3 space-y-3 overflow-visible"
            >
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">原件划线模式</p>
                <AnimatedTabs<"text" | "box">
                  value={toolMode}
                  onValueChange={setToolMode}
                  nested
                  ariaLabel="原件划线工具模式"
                  className="w-full"
                  items={[
                    { value: "text", label: "划词", icon: <Highlighter className="h-3 w-3" /> },
                    {
                      value: "box",
                      label: "框选",
                      icon: <SquareDashedMousePointer className="h-3 w-3" />,
                    },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">默认划线颜色</p>
                <div className="flex items-center gap-2">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`默认划线颜色：${c.label}`}
                      title={c.label}
                      onClick={() => setActiveColor(c.id)}
                      className={cn(
                        "h-5 w-5 rounded-full transition-transform",
                        activeColor === c.id
                          ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                          : "opacity-75 hover:opacity-100",
                      )}
                      style={{ backgroundColor: c.swatch }}
                    />
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <SimpleTooltip label={showAnnDrawer ? "收起页内划线批注列表" : "展开页内划线批注列表"}>
            <button
              type="button"
              aria-label="原件划线批注列表"
              aria-expanded={showAnnDrawer}
              data-active={showAnnDrawer ? "true" : "false"}
              onClick={() => setShowAnnDrawer((v) => !v)}
              className="kn-liquid-btn px-2 tabular-nums"
            >
              <List className="h-3.5 w-3.5" />
              {pdfAnnotations.length > 0 ? <span>{pdfAnnotations.length}</span> : null}
            </button>
          </SimpleTooltip>

          {/* More PDF Controls Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                title="更多 PDF 操作"
                aria-label="更多 PDF 操作"
                className="kn-liquid-btn px-2"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={12} className="w-48">
              <DropdownMenuItem onSelect={() => setRotation((r) => normalizeRotation(r + 90))}>
                <RotateCw className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <span>顺时针旋转 90°</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => applyScaleChange(() => 1)}>
                <MoveHorizontal className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <span>原尺寸 (100%)</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setForceIframe(true)}>
                <FileText className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <span>原样预览 (原生视图)</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={triggerDownloadOriginal}>
                <Download className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <span>下载原件 PDF</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </LiquidGlassDock>
      </div>

      {/* New Draft Annotation Floating Composer */}
      {draft ? (
        <div className="v2-pdf-floating-card">
          <div
            data-glass-container="true"
            className="v2-glass-surface v2-spotlight-enter rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                {draft.pages.length > 1
                  ? `第 ${draft.pages[0].page}–${draft.pages[draft.pages.length - 1].page} 页 · 跨页文本划线`
                  : draft.mode === "box"
                    ? `第 ${draft.pages[0]?.page ?? 1} 页 · ${
                        draft.boxKind === "figure_with_text"
                          ? "图表区域框选（含图注/文字）"
                          : draft.boxKind === "text_excerpt"
                            ? "区域框选摘录"
                            : "图像区域框选"
                      }`
                    : `第 ${draft.pages[0]?.page ?? 1} 页 · 文本划线`}
              </span>
              <div className="flex items-center gap-1">
                {draft.mode === "text" &&
                draft.anchor &&
                draft.focus &&
                ((draft.excludedFigureItems ?? 0) + (draft.excludedCaptionItems ?? 0) > 0 || draft.includesFigureLabels) ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={toggleDraftIncludeFigures}
                    className="v2-pressable px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    title="切换是否包含被划过的图内文字和图注"
                  >
                    {draft.includesFigureLabels
                      ? "排除图中文字和图注"
                      : "包含图中文字和图注"}
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label="取消划线"
                  onClick={() => {
                    window.getSelection()?.removeAllRanges();
                    setDraft(null);
                  }}
                  className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {draft.quote ? (
              <p className="text-xs text-[var(--ink-secondary)] line-clamp-3 pl-2.5 border-l-2 border-[var(--accent)]">
                {draft.quote}
              </p>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                已捕获区域坐标（纯图像区域，无可选文本层）。
              </p>
            )}
            <input
              autoFocus={draft.mode === "box"}
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleConfirmDraft();
                }
              }}
              placeholder="补充一条批注（可选，回车直接保存）…"
              className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setDraft({ ...draft, color: c.id })}
                    className={cn(
                      "h-5 w-5 rounded-full transition-transform",
                      draft.color === c.id ? "ring-2 ring-[var(--ink-primary)] scale-110" : "opacity-75",
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {draft.quote ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void copyQuoteText(draft.quote);
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    复制
                  </Button>
                ) : null}
                {onAskSelection && draft.quote ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={locating}
                    onClick={() => void askPdfSelection(draft.pages)}
                  >
                    <Sparkles className="h-3 w-3" />
                    {locating ? "定位中…" : "问 AI"}
                  </Button>
                ) : null}
                {onSendExcerptToBoard ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const firstPage = draft.pages[0]?.page ?? 1;
                      const quote =
                        (draft.quote || draft.note).trim() || `第 ${firstPage} 页框选摘录`;
                      onSendExcerptToBoard({
                        sourceId,
                        versionId,
                        sourceTitle: sourceTitle || filename || "PDF 资料",
                        quote,
                        page: firstPage,
                      });
                      setDraft(null);
                    }}
                  >
                    摘录到白板
                  </Button>
                ) : null}
                <Button size="sm" variant="primary" onClick={handleConfirmDraft}>
                  保存批注
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Selected Existing Highlight Quick Inspector */}
      {selectedAnn ? (
        <div className="v2-pdf-floating-card">
          <div
            data-glass-container="true"
            className="v2-glass-surface v2-spotlight-enter rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                第 {selectedAnn.page ?? "?"} 页划线批注
              </span>
              <div className="flex items-center gap-1">
                <SimpleTooltip label="删除此划线批注">
                  <button
                    type="button"
                    aria-label="删除此划线批注"
                    onClick={() => {
                      void deleteAnnotationWithUndo({
                        id: selectedAnn.id,
                        sourceId,
                        versionId,
                      });
                      setSelectedAnnId(null);
                    }}
                    className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="关闭详情">
                  <button
                    type="button"
                    aria-label="关闭详情"
                    onClick={() => setSelectedAnnId(null)}
                    className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
              </div>
            </div>
            <p className="text-xs text-[var(--ink-secondary)] line-clamp-3 pl-2.5 border-l-2 border-[var(--accent)]">
              {selectedAnn.quote}
            </p>
            <input
              value={selectedAnn.note}
              onChange={(e) => updateNote(sourceId, versionId, selectedAnn.id, e.target.value)}
              placeholder="编辑批注内容…"
              className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => updateColor(sourceId, versionId, selectedAnn.id, c.id)}
                    className={cn(
                      "h-5 w-5 rounded-full transition-transform",
                      selectedAnn.color === c.id ? "ring-2 ring-[var(--ink-primary)] scale-110" : "opacity-75",
                    )}
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedAnn.quote ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void copyQuoteText(selectedAnn.quote);
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    复制
                  </Button>
                ) : null}
                {onAskSelection && selectedAnn.quote ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={locating}
                    onClick={() => void askPdfSelection([{
                      text: selectedAnn.quote, page: selectedAnn.page ?? 0, rects: selectedAnn.rects ?? [],
                    }])}
                  >
                    <Sparkles className="h-3 w-3" />
                    {locating ? "定位中…" : "问 AI"}
                  </Button>
                ) : null}
                {onSendExcerptToBoard ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onSendExcerptToBoard({
                        sourceId,
                        versionId,
                        sourceTitle: sourceTitle || filename || "PDF 资料",
                        quote: selectedAnn.quote || selectedAnn.note || `第 ${selectedAnn.page ?? 1} 页摘录`,
                        page: selectedAnn.page ?? null,
                        annotationId: selectedAnn.id,
                      });
                      setSelectedAnnId(null);
                    }}
                  >
                    摘录到白板
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Slide-over PDF Annotations List Drawer (GPU transform + opacity only) */}
      <aside
        aria-label="原件划线批注列表"
        aria-hidden={!showAnnDrawer}
        data-open={showAnnDrawer ? "true" : "false"}
        data-glass-container="true"
        className="v2-pdf-ann-drawer v2-glass-surface absolute top-3 right-3 bottom-20 w-72 z-20 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-3.5 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--ink-primary)]">
            原件划线批注（{pdfAnnotations.length}）
          </span>
          <button
            type="button"
            aria-label="关闭划线批注列表"
            onClick={() => setShowAnnDrawer(false)}
            className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {pdfAnnotations.length === 0 ? (
            <p className="py-8 px-3 text-center text-xs text-[var(--ink-muted)] leading-relaxed">
              在页面上划选文字，或切到「框选」拖拽矩形即可添加原件划线批注。
            </p>
          ) : (
            pdfAnnotations.map((ann) => (
              <button
                key={ann.id}
                type="button"
                onClick={() => {
                  if (ann.page) scrollToPage(ann.page);
                  setSelectedAnnId(ann.id);
                }}
                className={cn(
                  "w-full text-left p-2.5 rounded-xl border transition-colors space-y-1",
                  selectedAnnId === ann.id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]",
                )}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: HIGHLIGHT_STROKE[ann.color] ?? HIGHLIGHT_STROKE.amber }}
                    />
                    第 {ann.page} 页
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-primary)] line-clamp-2">{ann.quote}</p>
                {ann.note ? (
                  <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{ann.note}</p>
                ) : null}
              </button>
            ))
          )}
        </div>
      </aside>
      </div>
    </TooltipProvider>
  );
}
