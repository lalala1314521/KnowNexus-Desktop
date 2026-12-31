import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BookOpenText,
  Check,
  ChevronRight,
  Code2,
  Columns2,
  Copy,
  Download,
  FileDown,
  FileText,
  GripVertical,
  History,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pencil,
  Quote,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Stamp,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { api, ApiHttpError } from "../../../api";
import type { SourceIndexStatus, SourceVersion } from "../../../types";
import { inspectReaderVersionState, readerIndexState } from "../../lib/sourceRevision";
import {
  useInvalidateWorkspace,
  useSourceContentQuery,
  useSourceDetailQuery,
  useSourceIndexQuery,
} from "../../api/queries";
import {
  ContentWidthHandles,
  setStoredContentWidth,
} from "../../components/desktop/ContentWidthHandles";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { ErrorBoundary } from "../../components/desktop/ErrorBoundary";
import { InPageFindBar } from "../../components/desktop/InPageFindBar";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { ExLibrisSeal, FrostedPageSpine } from "../../components/tactile";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { EmptyState } from "../../components/ui/EmptyState";
import { DocumentSkeleton } from "../../components/ui/Skeleton";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge } from "../../lib/desktopBridge";
import { registerPendingFlush } from "../../lib/flushRegistry";
import { cleanDisplayTitle, errorMessage, formatDate } from "../../lib/format";
import { applyDomFindMarks, clearDomFindMarks } from "../../lib/inPageFind";
import { toggleLinePrefix, wrapSelection, type EditResult } from "../../lib/markdownEdit";
import { prefersReducedMotion, scrollIntoViewSafe } from "../../lib/motion";
import { hasMathSyntax, type NoteObjectEmbed } from "../../lib/noteSyntax";
import { deleteAnnotationWithUndo } from "../../lib/trashActions";
import {
  formatAnnotationsMarkdown,
  getAnnotationsForDoc,
  HIGHLIGHT_COLORS,
  registerAnnotationIdReconciler,
  useAnnotationStore,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import {
  getAnnotationStyle,
  HIGHLIGHT_STYLE_OPTIONS,
  useNotesExtensionStore,
  type AnnotationExtension,
  type HighlightStyle,
} from "../../stores/notesExtensionStore";
import { useTaskStore } from "../../stores/taskStore";
import {
  READER_FONT_OPTIONS,
  readerFontClass,
} from "../../lib/typography";
import {
  useUiStore,
  type ReaderFont,
  type ReaderHeadingStyle,
  type ReaderPaper,
  type ReaderWidth,
} from "../../stores/uiStore";
import { HighlightSqueezeView } from "./MarginNotesRail";
import { MemoizedDocumentBody } from "./MemoizedDocumentBody";
import { NEXUS_SELECTION_MIME } from "./NotesConnectIsland";
import {
  extractDocumentSections,
  matchHeadingIndex,
  type DocumentSection,
} from "../../lib/documentToc";
import { matchingPosition, selectedQuoteStart, type ReadingPoint } from "../../lib/readerViews";

export { extractDocumentSections, type DocumentSection };

const LazyPdfOriginalViewer = lazy(() =>
  import("./PdfOriginalViewer").then((mod) => ({ default: mod.PdfOriginalViewer })),
);

export type DocumentLocator = {
  chunkId?: string;
  start?: number;
  end?: number;
  snippet?: string;
  page?: number | null;
  rect?: { x: number; y: number; w: number; h: number } | null;
  nonce?: number;
};

type TextRange = { start: number; end: number };
type AnchorMetrics = {
  top: number;
  bottom: number;
  centerX: number;
};
type SelectionPopup = {
  text: string;
  before: string;
  after: string;
  anchor: AnchorMetrics;
  top: number;
  left: number;
  placement: "above" | "below";
};
type MarkPopoverState = {
  id: string;
  anchor: AnchorMetrics;
  top: number;
  left: number;
  placement: "above" | "below";
};
type CiteMatchState = "idle" | "markdown" | "raw-fallback" | "unmatched";

const POPOVER_MARGIN_PX = 12;
const POPOVER_GAP_PX = 10;

function computeClampedPopoverPosition({
  anchor,
  containerWidth,
  containerHeight,
  scrollTop,
  popoverWidth,
  popoverHeight,
  preferredPlacement,
}: {
  anchor: AnchorMetrics;
  containerWidth: number;
  containerHeight: number;
  scrollTop: number;
  popoverWidth: number;
  popoverHeight: number;
  preferredPlacement: "above" | "below";
}): { top: number; left: number; placement: "above" | "below" } {
  const safeWidth = Math.max(120, containerWidth - POPOVER_MARGIN_PX * 2);
  const effectiveWidth = Math.min(popoverWidth, safeWidth);
  const maxLeft = Math.max(POPOVER_MARGIN_PX, containerWidth - effectiveWidth - POPOVER_MARGIN_PX);
  const left = Math.round(
    Math.max(POPOVER_MARGIN_PX, Math.min(maxLeft, anchor.centerX - effectiveWidth / 2)),
  );

  const visTop = scrollTop + POPOVER_MARGIN_PX;
  const visBottom = Math.max(visTop, scrollTop + containerHeight - popoverHeight - POPOVER_MARGIN_PX);
  const aboveTop = anchor.top - popoverHeight - POPOVER_GAP_PX;
  const belowTop = anchor.bottom + POPOVER_GAP_PX;

  let placement: "above" | "below" = preferredPlacement;
  let top: number;

  if (preferredPlacement === "above") {
    if (aboveTop >= visTop) {
      placement = "above";
      top = Math.min(visBottom, aboveTop);
    } else if (belowTop <= visBottom) {
      placement = "below";
      top = Math.max(visTop, belowTop);
    } else {
      placement = "below";
      top = visTop;
    }
  } else if (belowTop <= visBottom) {
    placement = "below";
    top = Math.max(visTop, belowTop);
  } else if (aboveTop >= visTop) {
    placement = "above";
    top = Math.min(visBottom, aboveTop);
  } else {
    placement = "above";
    top = visTop;
  }

  return { top: Math.round(top), left, placement };
}

export type ReaderMetaSnapshot = {
  sourceId: string;
  versionId: string;
  editing: boolean;
  title: string;
  sections: DocumentSection[];
  activeOffset: number;
  annotations: DocumentAnnotation[];
  activeSectionTitle?: string;
  activeSectionContent?: string;
  activeSectionStart?: number;
  activeSelectionText?: string;
};

const SKIP_WALKER_SELECTOR =
  '.katex, .katex-mathml, pre, script, style, [data-v2-widget]';

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "PRE",
  "TR",
  "TD",
  "TH",
  "SECTION",
  "ARTICLE",
]);

function codePointRangeToUtf16(text: string, start?: number, end?: number): TextRange | null {
  if (
    start == null ||
    end == null ||
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start
  ) {
    return null;
  }
  let units = 0;
  let from = 0;
  let count = 0;
  for (const char of text) {
    if (count === start) from = units;
    units += char.length;
    if (++count === end) return { start: from, end: units };
  }
  return null;
}

const READER_CONTENT_WIDTH_KEY = "nexus-v2-reader-content-width";

const READER_WIDTH_PRESET_PX: Record<ReaderWidth, number | null> = {
  compact: 620,
  standard: 740,
  wide: 940,
  auto: null,
};

type ReaderPreset = {
  id: string;
  label: string;
  desc: string;
  font: ReaderFont;
  fontSize: number;
  lineHeight: number;
  width: ReaderWidth;
};

const READER_PRESETS: ReaderPreset[] = [
  { id: "tech", label: "论文研读", desc: "黑体 · 15px · 标准栏", font: "sans", fontSize: 15, lineHeight: 1.8, width: "standard" },
  { id: "editorial", label: "书刊精读", desc: "宋体 · 16px · 标准栏", font: "serif", fontSize: 16, lineHeight: 1.88, width: "standard" },
  { id: "literary", label: "人文手札", desc: "楷体 · 16px · 舒朗行距", font: "kai", fontSize: 16, lineHeight: 1.92, width: "standard" },
  { id: "comfort", label: "护眼大字", desc: "仿宋 · 18px · 宽幅", font: "fangsong", fontSize: 18, lineHeight: 1.95, width: "wide" },
];

/** Reader Typography & Surface Theme Controls */
export function ReaderTypographyPanel() {
  const readerFont = useUiStore((s) => s.readerFont);
  const readerPaper = useUiStore((s) => s.readerPaper);
  const readerHeadingStyle = useUiStore((s) => s.readerHeadingStyle);
  const readerFontSize = useUiStore((s) => s.readerFontSize);
  const readerLineHeight = useUiStore((s) => s.readerLineHeight);
  const readerWidth = useUiStore((s) => s.readerWidth);
  const setReaderFont = useUiStore((s) => s.setReaderFont);
  const setReaderPaper = useUiStore((s) => s.setReaderPaper);
  const setReaderHeadingStyle = useUiStore((s) => s.setReaderHeadingStyle);
  const setReaderFontSize = useUiStore((s) => s.setReaderFontSize);
  const setReaderLineHeight = useUiStore((s) => s.setReaderLineHeight);
  const setReaderWidth = useUiStore((s) => s.setReaderWidth);
  const applyReaderPreset = useUiStore((s) => s.applyReaderPreset);

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--ink-muted)]">快捷排版预设</p>
        <div className="grid grid-cols-2 gap-1.5">
          {READER_PRESETS.map((preset) => {
            const active =
              readerFont === preset.font &&
              readerFontSize === preset.fontSize &&
              Math.abs(readerLineHeight - preset.lineHeight) < 0.03 &&
              readerWidth === preset.width;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyReaderPreset({
                    font: preset.font,
                    fontSize: preset.fontSize,
                    lineHeight: preset.lineHeight,
                    width: preset.width,
                  });
                  setStoredContentWidth(
                    READER_CONTENT_WIDTH_KEY,
                    READER_WIDTH_PRESET_PX[preset.width],
                  );
                }}
                className={cn(
                  "px-2.5 py-2 rounded-xl text-left transition-colors",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)]",
                )}
              >
                <p className="text-xs font-medium">{preset.label}</p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] truncate">{preset.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Heading Style */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--ink-muted)]">标题风格</p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
          {(
            [
              { id: "modern", label: "现代净简" },
              { id: "editorial", label: "刊物衬线" },
              { id: "minimal", label: "章节符号" },
            ] as Array<{ id: ReaderHeadingStyle; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setReaderHeadingStyle(opt.id)}
              className={cn(
                "h-7 rounded-lg text-xs transition-colors",
                readerHeadingStyle === opt.id
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Font Size */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--ink-muted)]">字号</span>
          <span className="font-medium text-[var(--ink-primary)] tabular-nums">{readerFontSize}px</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={readerFontSize <= 12}
            onClick={() => setReaderFontSize(readerFontSize - 1)}
            className="h-7 w-8 rounded-lg bg-[var(--bg-subtle)] text-xs font-medium hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            A-
          </button>
          <input
            type="range"
            min={12}
            max={24}
            step={1}
            value={readerFontSize}
            aria-label="正文字号"
            onChange={(e) => setReaderFontSize(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)] cursor-pointer"
          />
          <button
            type="button"
            disabled={readerFontSize >= 24}
            onClick={() => setReaderFontSize(readerFontSize + 1)}
            className="h-7 w-8 rounded-lg bg-[var(--bg-subtle)] text-xs font-medium hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>

      {/* Font Family Gallery (6 curated local typefaces with live glyph preview) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--ink-muted)]">正文字体</span>
          <span className="text-[11px] text-[var(--ink-muted)]">
            {READER_FONT_OPTIONS.find((f) => f.id === readerFont)?.desc ?? ""}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {READER_FONT_OPTIONS.map((opt) => {
            const active = readerFont === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={`${opt.label} · ${opt.desc}`}
                onClick={() => setReaderFont(opt.id)}
                className={cn(
                  "px-2 py-1.5 rounded-xl text-left transition-colors flex items-center gap-1.5",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/25"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-5 text-center text-sm leading-none shrink-0",
                    opt.className,
                    active ? "text-[var(--accent)]" : "text-[var(--ink-primary)]",
                  )}
                >
                  {opt.sample}
                </span>
                <span className={cn("text-xs truncate", active && "font-medium", opt.className)}>
                  {opt.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Line Height */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--ink-muted)]">行距</p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
          {(
            [
              { val: 1.65, label: "紧" },
              { val: 1.8, label: "中" },
              { val: 1.95, label: "宽" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setReaderLineHeight(opt.val)}
              className={cn(
                "h-7 rounded-lg text-xs transition-colors",
                Math.abs(readerLineHeight - opt.val) < 0.08
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                  : "text-[var(--ink-secondary)]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Restrained Surface Themes */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--ink-muted)]">阅读底色主题</p>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
          {(
            [
              { id: "default", label: "纯净晴日", swatch: "#ffffff" },
              { id: "sepia", label: "柔润象牙", swatch: "#faf7f0" },
              { id: "bamboo", label: "静谧微雾", swatch: "#f4f7f6" },
            ] as Array<{ id: ReaderPaper; label: string; swatch: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setReaderPaper(opt.id)}
              className={cn(
                "h-7 px-1 rounded-lg text-xs inline-flex items-center justify-center gap-1 transition-colors",
                readerPaper === opt.id
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                  : "text-[var(--ink-secondary)]",
              )}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)] shrink-0"
                style={{ backgroundColor: opt.swatch }}
              />
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Width */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--ink-muted)]">版面栏宽</p>
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
          {(
            [
              { id: "compact", label: "聚焦" },
              { id: "standard", label: "标准" },
              { id: "wide", label: "宽幅" },
              { id: "auto", label: "自适应" },
            ] as Array<{ id: ReaderWidth; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setReaderWidth(opt.id);
                setStoredContentWidth(READER_CONTENT_WIDTH_KEY, READER_WIDTH_PRESET_PX[opt.id]);
              }}
              className={cn(
                "h-7 rounded-lg text-xs transition-colors",
                readerWidth === opt.id
                  ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                  : "text-[var(--ink-secondary)]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[var(--ink-muted)]">
          也可直接拖动阅读区左右边界调宽，双击边界恢复默认
        </p>
      </div>
    </div>
  );
}

/** Floating TOC Island Content */
export function ReaderTocPanel({
  sections,
  activeOffset,
  onJump,
}: {
  sections: DocumentSection[];
  activeOffset: number;
  onJump: (sec: DocumentSection) => void;
}) {
  const navRef = useRef<HTMLElement | null>(null);
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const nav = navRef.current;
    const btn = activeBtnRef.current;
    if (!nav || !btn || nav.scrollHeight <= nav.clientHeight) return;
    if (typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({ block: "nearest", behavior: "auto" });
    }
  }, [activeOffset, sections.length]);

  if (sections.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-[var(--ink-muted)]">当前资料暂无章节标题</div>
    );
  }
  return (
    <nav ref={navRef} aria-label="资料章节目录" className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
      {sections.map((sec, idx) => {
        const indentLevel = Math.max(0, Math.min(3, (sec.level ?? 2) - 1));
        const isActive = activeOffset === sec.offset;
        return (
          <button
            key={`${sec.offset}-${idx}`}
            ref={isActive ? activeBtnRef : undefined}
            type="button"
            onClick={() => onJump(sec)}
            style={{ paddingLeft: 10 + indentLevel * 10 }}
            className={cn(
              "w-full text-left pr-2.5 py-1.5 rounded-lg text-xs truncate transition-colors",
              isActive
                ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
            )}
            title={sec.label}
          >
            {sec.label}
          </button>
        );
      })}
    </nav>
  );
}

function unwrapMarks(root: HTMLElement, selector: string): void {
  const marks = root.querySelectorAll(selector);
  if (marks.length === 0) return;
  const touchedParents = new Set<Node>();
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    touchedParents.add(parent);
  });
  touchedParents.forEach((parent) => parent.normalize());
}

function unwrapHighlights(root: HTMLElement): void {
  unwrapMarks(root, "mark[data-v2-hl]");
}

function unwrapCitationMarks(root: HTMLElement): void {
  unwrapMarks(root, 'mark[data-v2-cite="true"]');
}

const CONTAINER_BLOCK_TAGS = new Set([
  "DIV",
  "SECTION",
  "ARTICLE",
  "UL",
  "OL",
  "TABLE",
  "THEAD",
  "TBODY",
  "TFOOT",
  "TR",
  "BLOCKQUOTE",
  "DL",
]);

function isInterBlockWhitespaceNode(textNode: Text, root: HTMLElement): boolean {
  const val = textNode.nodeValue ?? "";
  if (val.trim().length > 0) return false;
  const parent = textNode.parentElement;
  if (!parent || parent === root) return true;
  if (CONTAINER_BLOCK_TAGS.has(parent.tagName)) return true;
  if (val.includes("\n") && parent.children.length > 0) return true;
  return false;
}

function nearestBlockAncestor(node: Text, root: HTMLElement): HTMLElement | null {
  let el = node.parentElement;
  while (el && el !== root) {
    if (BLOCK_TAGS.has(el.tagName)) return el;
    el = el.parentElement;
  }
  return root;
}

function stripMarkdownLight(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*$/g, " ")
    .replace(/\[\s*#+\s*\]\([^)]*\)?/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[\t ]{0,3}#{1,6}[\t ]+/gm, "")
    .replace(/^[\t ]{0,3}>[\t ]?/gm, "")
    .replace(/^[\t ]*[-*+][\t ]+/gm, "")
    .replace(/^[\t ]*\d+\.[\t ]+/gm, "")
    .replace(/```[^\n]*\n?/g, "")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|[\s(（【「『“])\*+|\*+($|[\s.,;:!?。，；：！？)）】」』”])/g, "$1$2")
    .replace(/^\|?[\t :|-]+\|?$/gm, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCitationCandidates(
  rawSlice: string,
  snippet?: string,
  chunkText?: string,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const push = (val: string, minLen = 4) => {
    const normalized = val.replace(/\s+/g, " ").trim();
    if (normalized.length < minLen || seen.has(normalized)) return;
    seen.add(normalized);
    out.push(normalized);
  };

  if (rawSlice.trim()) {
    push(rawSlice);
    push(stripMarkdownLight(rawSlice));
  }
  if (snippet?.trim()) {
    const cleanSnippet = snippet.replace(/^[.…\s]+|[.…\s]+$/g, "").trim();
    if (cleanSnippet) {
      push(cleanSnippet);
      push(stripMarkdownLight(cleanSnippet));
    }
  }
  if (chunkText?.trim() && chunkText !== rawSlice) {
    push(chunkText);
    push(stripMarkdownLight(chunkText));
  }

  const base = rawSlice.trim() || chunkText?.trim() || snippet?.trim() || "";
  if (base) {
    const lines = base
      .split(/\r?\n+/)
      .map((line) => stripMarkdownLight(line.replace(/^[.…\s]+|[.…\s]+$/g, "")))
      .filter((line) => line.replace(/\s+/g, "").length >= 12)
      .sort((a, b) => b.length - a.length)
      .slice(0, 4);
    for (const line of lines) push(line, 12);

    const cleanedFull = stripMarkdownLight(base);
    if (cleanedFull.length > 90) {
      push(cleanedFull.slice(0, 64), 12);
      const mid = Math.floor((cleanedFull.length - 56) / 2);
      push(cleanedFull.slice(mid, mid + 56), 12);
    }
  }
  return out;
}

function findClosestIndex(
  haystack: string,
  needle: string,
  expectedRatio: number | null,
): number {
  const first = haystack.indexOf(needle);
  if (first < 0) return -1;
  if (expectedRatio == null || haystack.length === 0) return first;

  let best = first;
  let bestDist = Math.abs(first / haystack.length - expectedRatio);
  let cursor = haystack.indexOf(needle, first + 1);
  while (cursor >= 0) {
    const dist = Math.abs(cursor / haystack.length - expectedRatio);
    if (dist < bestDist) {
      bestDist = dist;
      best = cursor;
    }
    cursor = haystack.indexOf(needle, cursor + 1);
  }
  return best;
}

function wrapTextNodeRange(
  textNode: Text,
  start: number,
  end: number,
  configure: (mark: HTMLElement) => void,
  root?: HTMLElement,
): boolean {
  const raw = textNode.nodeValue ?? "";
  const len = raw.length;
  const safeStart = Math.max(0, Math.min(start, len));
  const safeEnd = Math.max(safeStart, Math.min(end, len));
  if (safeEnd <= safeStart) return false;
  if (root && isInterBlockWhitespaceNode(textNode, root)) return false;
  if (!raw.slice(safeStart, safeEnd).trim() && raw.includes("\n")) return false;

  const range = document.createRange();
  range.setStart(textNode, safeStart);
  range.setEnd(textNode, safeEnd);
  const mark = document.createElement("mark");
  configure(mark);
  try {
    range.surroundContents(mark);
    return true;
  } catch {
    return false;
  }
}

function applyCitationHighlight(
  root: HTMLElement,
  candidates: string[],
  expectedRatio: number | null,
): boolean {
  if (candidates.length === 0) return false;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const segments: Array<{ node: Text; text: string; block: HTMLElement | null }> = [];
  let current = walker.nextNode() as Text | null;
  while (current) {
    const parentEl = current.parentElement;
    if (
      parentEl &&
      !parentEl.closest(`mark[data-v2-cite="true"], ${SKIP_WALKER_SELECTOR}`) &&
      !isInterBlockWhitespaceNode(current, root)
    ) {
      const val = current.nodeValue ?? "";
      if (val.length > 0) {
        segments.push({ node: current, text: val, block: nearestBlockAncestor(current, root) });
      }
    }
    current = walker.nextNode() as Text | null;
  }
  if (segments.length === 0) return false;

  const chars: string[] = [];
  const posMap: Array<{ node: Text; offset: number } | null> = [];
  let prevWasSpace = false;
  let prevBlock: HTMLElement | null = null;

  for (const seg of segments) {
    if (prevBlock && seg.block !== prevBlock && chars.length > 0 && !prevWasSpace) {
      chars.push(" ");
      posMap.push(null);
      prevWasSpace = true;
    }
    prevBlock = seg.block;
    for (let i = 0; i < seg.text.length; i += 1) {
      const ch = seg.text[i];
      if (/\s/.test(ch)) {
        if (chars.length === 0 || prevWasSpace) continue;
        chars.push(" ");
        posMap.push({ node: seg.node, offset: i });
        prevWasSpace = true;
      } else {
        chars.push(ch);
        posMap.push({ node: seg.node, offset: i });
        prevWasSpace = false;
      }
    }
  }

  const flat = chars.join("");
  const compactChars: string[] = [];
  const compactMap: Array<{ node: Text; offset: number }> = [];
  for (let i = 0; i < chars.length; i += 1) {
    const pos = posMap[i];
    if (chars[i] !== " " && pos !== null) {
      compactChars.push(chars[i]);
      compactMap.push(pos);
    }
  }
  const compactFlat = compactChars.join("");

  for (const needle of candidates) {
    const perNode = new Map<Text, { start: number; end: number }>();

    const flatIdx = findClosestIndex(flat, needle, expectedRatio);
    if (flatIdx >= 0) {
      for (let k = flatIdx; k < flatIdx + needle.length; k += 1) {
        const p = posMap[k];
        if (!p) continue;
        const entry = perNode.get(p.node);
        if (!entry) perNode.set(p.node, { start: p.offset, end: p.offset + 1 });
        else entry.end = Math.max(entry.end, p.offset + 1);
      }
    } else {
      const compactNeedle = needle.replace(/\s+/g, "");
      if (compactNeedle.length >= 4) {
        const cIdx = findClosestIndex(compactFlat, compactNeedle, expectedRatio);
        if (cIdx >= 0) {
          for (let k = cIdx; k < cIdx + compactNeedle.length; k += 1) {
            const p = compactMap[k];
            const entry = perNode.get(p.node);
            if (!entry) perNode.set(p.node, { start: p.offset, end: p.offset + 1 });
            else entry.end = Math.max(entry.end, p.offset + 1);
          }
        }
      }
    }

    if (perNode.size > 0) {
      let wrapped = 0;
      for (const [textNode, span] of perNode.entries()) {
        const ok = wrapTextNodeRange(
          textNode,
          span.start,
          span.end,
          (mark) => {
            mark.dataset.v2Cite = "true";
            mark.className = "doc-cite-mark v2-cite-pulse";
          },
          root,
        );
        if (ok) wrapped += 1;
      }
      if (wrapped > 0) return true;
    }
  }

  return false;
}

function applyHighlights(
  root: HTMLElement,
  items: DocumentAnnotation[],
  extensionsById: Record<string, AnnotationExtension>,
  sourceTextLength = 0,
): void {
  if (items.length === 0) return;

  // Walk the DOM ONCE per pass (O(L)) instead of re-walking per highlight (O(H*L)).
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const segments: Array<{ node: Text; text: string; block: HTMLElement | null }> = [];
  let current = walker.nextNode() as Text | null;
  while (current) {
    const parentEl = current.parentElement;
    if (
      parentEl &&
      !parentEl.closest(`mark[data-v2-hl], ${SKIP_WALKER_SELECTOR}`) &&
      !isInterBlockWhitespaceNode(current, root)
    ) {
      const val = current.nodeValue ?? "";
      if (val.length > 0) {
        segments.push({ node: current, text: val, block: nearestBlockAncestor(current, root) });
      }
    }
    current = walker.nextNode() as Text | null;
  }
  if (segments.length === 0) return;

  const chars: string[] = [];
  const posMap: Array<{ node: Text; offset: number } | null> = [];
  let prevWasSpace = false;
  let prevBlock: HTMLElement | null = null;

  for (const seg of segments) {
    if (prevBlock && seg.block !== prevBlock && chars.length > 0 && !prevWasSpace) {
      chars.push(" ");
      posMap.push(null);
      prevWasSpace = true;
    }
    prevBlock = seg.block;
    for (let i = 0; i < seg.text.length; i += 1) {
      const ch = seg.text[i];
      const isSpace = /\s/.test(ch);
      if (isSpace) {
        if (chars.length === 0 || prevWasSpace) continue;
        chars.push(" ");
        posMap.push({ node: seg.node, offset: i });
        prevWasSpace = true;
      } else {
        chars.push(ch);
        posMap.push({ node: seg.node, offset: i });
        prevWasSpace = false;
      }
    }
  }
  const flat = chars.join("");

  // Lazily build the whitespace-stripped index at most once if needed.
  let compactFlat: string | null = null;
  let compactMap: Array<{ node: Text; offset: number }> | null = null;
  const ensureCompactIndex = () => {
    if (compactFlat !== null && compactMap !== null) return;
    const compactChars: string[] = [];
    const nextMap: Array<{ node: Text; offset: number }> = [];
    for (let i = 0; i < chars.length; i += 1) {
      const pos = posMap[i];
      if (chars[i] !== " " && pos !== null) {
        compactChars.push(chars[i]);
        nextMap.push(pos);
      }
    }
    compactFlat = compactChars.join("");
    compactMap = nextMap;
  };

  type PlannedWrap = {
    start: number;
    end: number;
    item: DocumentAnnotation;
    style: HighlightStyle;
    quoteLen: number;
    order: number;
  };
  const wrapsByNode = new Map<Text, PlannedWrap[]>();
  const usedFlatMask = new Uint8Array(chars.length);

  const findUnusedMatch = (
    haystack: string,
    needle: string,
    expectedRatio: number | null,
    checkFlatIdx?: (idx: number) => boolean,
  ): number => {
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    let from = 0;
    while (from <= haystack.length - needle.length) {
      const hit = haystack.indexOf(needle, from);
      if (hit < 0) break;
      if (!checkFlatIdx || checkFlatIdx(hit)) {
        if (expectedRatio == null || haystack.length === 0) return hit;
        const dist = Math.abs(hit / haystack.length - expectedRatio);
        if (dist < bestDist) {
          bestDist = dist;
          best = hit;
        }
      }
      from = hit + 1;
    }
    return best;
  };

  const recordPerNode = (
    perNode: Map<Text, { start: number; end: number }>,
    item: DocumentAnnotation,
    style: HighlightStyle,
    quoteLen: number,
    order: number,
  ) => {
    for (const [textNode, span] of perNode.entries()) {
      const nodeLen = (textNode.nodeValue ?? "").length;
      const safeStart = Math.max(0, Math.min(span.start, nodeLen));
      const safeEnd = Math.max(safeStart, Math.min(span.end, nodeLen));
      if (safeEnd <= safeStart) continue;
      const list = wrapsByNode.get(textNode);
      const planned: PlannedWrap = {
        start: safeStart,
        end: safeEnd,
        item,
        style,
        quoteLen,
        order,
      };
      if (list) list.push(planned);
      else wrapsByNode.set(textNode, [planned]);
    }
  };

  const collectMappedRange = (
    mapSource: Array<{ node: Text; offset: number } | null>,
    fromIdx: number,
    length: number,
    markUsed: boolean,
  ): Map<Text, { start: number; end: number }> => {
    const perNode = new Map<Text, { start: number; end: number }>();
    for (let k = fromIdx; k < fromIdx + length; k += 1) {
      if (markUsed) usedFlatMask[k] = 1;
      const p = mapSource[k];
      if (!p) continue;
      const entry = perNode.get(p.node);
      if (!entry) {
        perNode.set(p.node, { start: p.offset, end: p.offset + 1 });
      } else {
        entry.start = Math.min(entry.start, p.offset);
        entry.end = Math.max(entry.end, p.offset + 1);
      }
    }
    return perNode;
  };

  items.forEach((item, order) => {
    const needle = item.quote.replace(/\s+/g, " ").trim();
    if (needle.length < 2) return;

    const style = getAnnotationStyle(extensionsById, item.id);
    const expectedRatio =
      typeof item.charStart === "number" && item.charStart >= 0 && sourceTextLength > 0
        ? Math.min(1, item.charStart / sourceTextLength)
        : null;

    // Tier 1a: Prefer unused flat match closest to saved charStart.
    let matchStart = findUnusedMatch(flat, needle, expectedRatio, (hit) => {
      for (let k = hit; k < hit + needle.length; k += 1) {
        if (usedFlatMask[k]) return false;
      }
      return true;
    });
    // Tier 1b: Allow exact overlapping match in flat before falling back to compact matching.
    if (matchStart < 0) {
      matchStart = findClosestIndex(flat, needle, expectedRatio);
    }

    if (matchStart >= 0) {
      const perNode = collectMappedRange(posMap, matchStart, needle.length, true);
      recordPerNode(perNode, item, style, needle.length, order);
      return;
    }

    const compactNeedle = needle.replace(/\s+/g, "");
    if (compactNeedle.length >= 2) {
      ensureCompactIndex();
      const cStart = findClosestIndex(compactFlat!, compactNeedle, expectedRatio);
      if (cStart >= 0) {
        const perNode = collectMappedRange(compactMap!, cStart, compactNeedle.length, false);
        recordPerNode(perNode, item, style, needle.length, order);
        return;
      }

      // Tier 3 fallback: strip Markdown artifacts or match the longest clean clause (>=12 chars)
      // so multi-paragraph selections spanning images, links, or code boundaries still highlight reliably.
      const fallbackNeedles: string[] = [];
      const stripped = stripMarkdownLight(item.quote).replace(/\s+/g, "");
      if (stripped.length >= 4 && stripped !== compactNeedle) {
        fallbackNeedles.push(stripped);
      }
      const clauses = item.quote
        .split(/[\r\n。！？!?；;]+/)
        .map((part) => stripMarkdownLight(part).replace(/\s+/g, ""))
        .filter((part) => part.length >= 12)
        .sort((a, b) => b.length - a.length)
        .slice(0, 3);
      for (const clause of clauses) {
        if (!fallbackNeedles.includes(clause)) fallbackNeedles.push(clause);
      }
      for (const candidate of fallbackNeedles) {
        const fStart = findClosestIndex(compactFlat!, candidate, expectedRatio);
        if (fStart >= 0) {
          const perNode = collectMappedRange(compactMap!, fStart, candidate.length, false);
          recordPerNode(perNode, item, style, needle.length, order);
          break;
        }
      }
    }
  });

  // Resolve overlapping spans per Text node via sweep-line atomic interval partitioning
  // so overlapping/nested annotations never crash surroundContents, drop outer spans, or nest duplicate <mark>s.
  for (const [textNode, spans] of wrapsByNode.entries()) {
    if (spans.length === 0) continue;
    const nodeLen = (textNode.nodeValue ?? "").length;
    if (nodeLen === 0) continue;

    const boundaries = new Set<number>();
    for (const s of spans) {
      const a = Math.max(0, Math.min(s.start, nodeLen));
      const b = Math.max(a, Math.min(s.end, nodeLen));
      if (b > a) {
        boundaries.add(a);
        boundaries.add(b);
      }
    }
    const sortedPts = Array.from(boundaries).sort((a, b) => a - b);
    if (sortedPts.length < 2) continue;

    type DisjointSlice = {
      start: number;
      end: number;
      winner: PlannedWrap;
      overlapIds: string[];
    };
    const slices: DisjointSlice[] = [];

    for (let i = 0; i < sortedPts.length - 1; i += 1) {
      const segStart = sortedPts[i];
      const segEnd = sortedPts[i + 1];
      if (segEnd <= segStart) continue;

      const covering = spans.filter((s) => s.start <= segStart && s.end >= segEnd);
      if (covering.length === 0) continue;

      // Prefer the more specific (shorter quote) annotation, breaking ties by newer order.
      covering.sort((a, b) => a.quoteLen - b.quoteLen || b.order - a.order);
      const winner = covering[0];
      const overlapIds = Array.from(new Set(covering.map((c) => c.item.id)));

      const prev = slices[slices.length - 1];
      if (
        prev &&
        prev.end === segStart &&
        prev.winner.item.id === winner.item.id &&
        prev.overlapIds.length === overlapIds.length
      ) {
        prev.end = segEnd;
      } else {
        slices.push({ start: segStart, end: segEnd, winner, overlapIds });
      }
    }

    // Wrap strictly disjoint slices right-to-left (descending start) so earlier offsets stay valid.
    for (let i = slices.length - 1; i >= 0; i -= 1) {
      const sl = slices[i];
      wrapTextNodeSlice(
        textNode,
        sl.start,
        sl.end,
        sl.winner.item,
        sl.winner.style,
        root,
        sl.overlapIds,
      );
    }
  }
}

function wrapTextNodeSlice(
  textNode: Text,
  start: number,
  end: number,
  item: DocumentAnnotation,
  style: HighlightStyle,
  root: HTMLElement,
  overlapIds?: string[],
): void {
  wrapTextNodeRange(
    textNode,
    start,
    end,
    (mark) => {
      mark.dataset.v2Hl = item.id;
      if (overlapIds && overlapIds.length > 1) {
        mark.dataset.v2HlIds = overlapIds.join(",");
      }
      mark.className = `v2-hl v2-hl-${item.color} v2-hl-style-${style}${overlapIds && overlapIds.length > 1 ? " v2-hl-overlap" : ""}`;
      mark.title = item.note ? `批注：${item.note}` : "点击查看或编辑划线批注";
    },
    root,
  );
}

export function DocumentPane({
  sourceId,
  versionId: requestedVersionId,
  locator,
  restorePoint,
  zenMode = false,
  showPageHeader = false,
  topLevel = true,
  compactBreadcrumbs = false,
  hideSectionStrip = false,
  headerLeading,
  headerExtraActions,
  tocOpen = false,
  jumpToHighlightSignal,
  jumpToSectionSignal,
  squeezeTriggerNonce,
  onToggleZen,
  onVersionChange,
  onClearLocator,
  onAskSelection,
  onSendExcerptToBoard,
  onSendImageToBoard,
  onOpenNotesIsland,
  onOpenTocIsland,
  onReaderMetaChange,
  onClose,
}: {
  sourceId: string;
  versionId?: string;
  locator?: DocumentLocator | null;
  restorePoint?: ReadingPoint;
  zenMode?: boolean;
  showPageHeader?: boolean;
  topLevel?: boolean;
  compactBreadcrumbs?: boolean;
  hideSectionStrip?: boolean;
  headerLeading?: ReactNode;
  headerExtraActions?: ReactNode;
  tocOpen?: boolean;
  jumpToHighlightSignal?: { id: string; nonce: number } | null;
  jumpToSectionSignal?: { section: DocumentSection; nonce: number } | null;
  squeezeTriggerNonce?: number;
  onToggleZen?: () => void;
  onVersionChange?: (versionId: string) => void;
  onClearLocator?: () => void;
  onAskSelection?: (selectedText: string, versionId?: string, start?: number | null) => void;
  onSendExcerptToBoard?: (anchor: {
    sourceId: string;
    versionId?: string;
    sourceTitle: string;
    quote?: string;
    page?: number | null;
    charStart?: number | null;
    charEnd?: number | null;
    annotationId?: string;
  }) => void;
  onSendImageToBoard?: (payload: {
    imageUrl: string;
    alt: string;
    sourceId: string;
    versionId?: string;
    sourceTitle: string;
  }) => void;
  onOpenNotesIsland?: (createdId?: string) => void;
  onOpenTocIsland?: () => void;
  onReaderMetaChange?: (meta: ReaderMetaSnapshot) => void;
  onClose?: () => void;
}) {
  const navigate = useNavigate();
  const invalidateWorkspace = useInvalidateWorkspace();
  const pushToast = useUiStore((s) => s.pushToast);
  const readerFont = useUiStore((s) => s.readerFont);
  const readerPaper = useUiStore((s) => s.readerPaper);
  const readerHeadingStyle = useUiStore((s) => s.readerHeadingStyle);
  const readerFontSize = useUiStore((s) => s.readerFontSize);
  const readerLineHeight = useUiStore((s) => s.readerLineHeight);
  const readerWidth = useUiStore((s) => s.readerWidth);
  const setSourceReadingProgress = useUiStore((s) => s.setSourceReadingProgress);
  const setSourceReadingScroll = useUiStore((s) => s.setSourceReadingScroll);
  const exLibrisBySource = useUiStore((s) => s.exLibrisBySource);
  const stampExLibris = useUiStore((s) => s.stampExLibris);
  const updateExLibrisReflection = useUiStore((s) => s.updateExLibrisReflection);
  const removeExLibris = useUiStore((s) => s.removeExLibris);
  const currentExLibris = exLibrisBySource[sourceId] ?? null;
  const isStamped = Boolean(currentExLibris);
  const [stampOverlayOpen, setStampOverlayOpen] = useState(false);
  const [reflectionCardOpen, setReflectionCardOpen] = useState(false);
  const [reflectionDraft, setReflectionDraft] = useState("");
  const [reflectionInteracting, setReflectionInteracting] = useState(false);
  const dwellSecondsRef = useRef(0);
  const autoStampedDocRef = useRef<string>("");
  const stampTimerRef = useRef<number | null>(null);
  const reflectionDismissTimerRef = useRef<number | null>(null);

  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);

  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErr,
    refetch: refetchDetail,
  } = useSourceDetailQuery(sourceId);

  const [editBase, setEditBase] = useState<{ sourceId: string; versionId: string } | null>(null);
  const editingContent = editBase?.sourceId === sourceId;
  const versionState = useMemo(
    () =>
      inspectReaderVersionState(
        detail,
        requestedVersionId,
        editingContent ? editBase.versionId : undefined,
      ),
    [detail, requestedVersionId, editingContent, editBase],
  );
  const activeVersionId = versionState.effectiveVersionId;
  const position = matchingPosition(restorePoint, sourceId, activeVersionId);
  const restoreRatio = position?.ratio;
  const pdfPage = locator?.page ?? (locator ? undefined : position?.pdfPage);
  const pageSignal = useMemo(
    () =>
      pdfPage
        ? { page: pdfPage, rect: locator?.rect ?? null, nonce: locator?.nonce ?? 0 }
        : null,
    [pdfPage, locator?.rect, locator?.nonce],
  );
  const selectedVersion = versionState.activeVersion;
  const historical = versionState.isHistorical;
  const viewing = useRef("");
  useLayoutEffect(() => {
    viewing.current = sourceId + ":" + activeVersionId;
    return () => { viewing.current = ""; };
  }, [sourceId, activeVersionId]);
  const {
    data: contentData,
    isLoading: contentLoading,
    isError: contentError,
    error: contentErr,
    refetch: refetchContent,
  } = useSourceContentQuery(sourceId, activeVersionId);

  const { data: indexStatus, refetch: refetchIndex } = useSourceIndexQuery(sourceId, activeVersionId);

  const [squeezeMode, setSqueezeMode] = useState(false);
  const [pdfMode, setPdfMode] = useState(false);
  const [activeStyle, setActiveStyle] = useState<HighlightStyle>("highlight");
  const [markPopover, setMarkPopover] = useState<MarkPopoverState | null>(null);
  const [activeOffset, setActiveOffset] = useState(0);
  const activeOffsetRef = useRef(0);
  activeOffsetRef.current = activeOffset;
  const [activeSelectionText, setActiveSelectionText] = useState("");
  const [busyAction, setBusyAction] = useState(false);
  const [manualView, setManualView] = useState<{ key: string; mode: "markdown" | "raw" } | null>(null);
  const [fallbackRawKey, setFallbackRawKey] = useState("");
  const [citeMatch, setCiteMatch] = useState<{ key: string; state: CiteMatchState }>({
    key: "",
    state: "idle",
  });
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const progressWrapRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrollRafRef = useRef<number | null>(null);
  const updateProgressBarDom = useCallback((pct: number) => {
    const clamped = Math.min(100, Math.max(0, pct));
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${clamped}%`;
    }
    if (progressWrapRef.current) {
      progressWrapRef.current.setAttribute("aria-valuenow", String(Math.round(clamped)));
    }
  }, []);
  const [selectionPopup, setSelectionPopup] = useState<SelectionPopup | null>(null);
  const [markdownRenderEpoch, setMarkdownRenderEpoch] = useState(0);
  const [renderedMathKey, setRenderedMathKey] = useState("");
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findMatchCount, setFindMatchCount] = useState(0);
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const [editConflict, setEditConflict] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [editSplitPreview, setEditSplitPreview] = useState(true);
  const [savingContent, setSavingContent] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "f") {
        if (pdfMode) return;
        event.preventDefault();
        setFindOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pdfMode]);

  useEffect(() => {
    setFindOpen(false);
    setFindQuery("");
    setFindMatchCount(0);
    setFindActiveIndex(0);
    setEditBase(null);
    setEditConflict(false);
    setEditDraft("");
  }, [sourceId, activeVersionId]);

  useEffect(() => {
    return registerAnnotationIdReconciler((tempId, serverId) => {
      setMarkPopover((cur) => (cur && cur.id === tempId ? { ...cur, id: serverId } : cur));
      if (pendingJumpHighlightIdRef.current === tempId) {
        pendingJumpHighlightIdRef.current = serverId;
      }
    });
  }, []);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const loadFromServer = useAnnotationStore((s) => s.loadFromServer);
  const addAnnotation = useAnnotationStore((s) => s.addAnnotation);
  const updateNote = useAnnotationStore((s) => s.updateNote);
  const updateColor = useAnnotationStore((s) => s.updateColor);

  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const setAnnotationStyle = useNotesExtensionStore((s) => s.setAnnotationStyle);

  const annotations = useMemo(
    () => getAnnotationsForDoc(byDoc, sourceId, activeVersionId),
    [byDoc, sourceId, activeVersionId],
  );

  useEffect(() => {
    if (!sourceId || !activeVersionId) return;
    void loadFromServer(sourceId, activeVersionId);
  }, [sourceId, activeVersionId, loadFromServer]);

  const readerStageRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLElement>(null);
  const selectionBarRef = useRef<HTMLDivElement>(null);
  const markPopoverRef = useRef<HTMLDivElement>(null);
  const lastScrolledLocatorKeyRef = useRef("");
  const pendingJumpHighlightIdRef = useRef<string | null>(null);
  const pdfAutoInitKeyRef = useRef("");
  const stabilizeCleanupRef = useRef<(() => void) | null>(null);
  const restoredScrollKeyRef = useRef("");
  const scrollSaveTimerRef = useRef<number | null>(null);
  const latestScrollRatioRef = useRef<{ sourceId: string; ratio: number } | null>(null);
  const latestReadingProgressRef = useRef<{ sourceId: string; pct: number } | null>(null);
  const flushInstanceIdRef = useRef<string>(
    `doc-reading-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  );

  const flushPendingReadingProgress = useCallback(() => {
    if (scrollSaveTimerRef.current !== null) {
      window.clearTimeout(scrollSaveTimerRef.current);
      scrollSaveTimerRef.current = null;
    }
    let wrote = false;
    if (latestReadingProgressRef.current) {
      setSourceReadingProgress(
        latestReadingProgressRef.current.sourceId,
        latestReadingProgressRef.current.pct,
      );
      latestReadingProgressRef.current = null;
      wrote = true;
    }
    if (latestScrollRatioRef.current) {
      setSourceReadingScroll(
        latestScrollRatioRef.current.sourceId,
        latestScrollRatioRef.current.ratio,
      );
      latestScrollRatioRef.current = null;
      wrote = true;
    }
    return wrote;
  }, [setSourceReadingProgress, setSourceReadingScroll]);

  useEffect(() => {
    return registerPendingFlush(flushInstanceIdRef.current, () => {
      const wrote = flushPendingReadingProgress();
      if (wrote) {
        return useUiStore.getState().flushPendingSync();
      }
      return undefined;
    });
  }, [flushPendingReadingProgress]);

  const stopScrollStabilization = useCallback(() => {
    stabilizeCleanupRef.current?.();
    stabilizeCleanupRef.current = null;
  }, []);

  const scrollElementStable = useCallback(
    (
      getTarget: () => HTMLElement | null,
      block: "center" | "start" = "center",
      durationMs = 2200,
    ) => {
      stopScrollStabilization();
      const container = scrollWrapRef.current;
      const body = bodyRef.current;
      if (!container) return;

      const alignNow = (allowSmooth: boolean): boolean => {
        const target = getTarget();
        if (!target || !container.contains(target)) return false;
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const delta =
          block === "start"
            ? targetRect.top - containerRect.top - 24
            : targetRect.top - containerRect.top - (container.clientHeight - targetRect.height) / 2;
        if (!allowSmooth && Math.abs(delta) <= 20) return true;
        const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
        const desiredTop = Math.max(0, Math.min(maxTop, container.scrollTop + delta));
        const useSmooth =
          allowSmooth && !prefersReducedMotion() && Math.abs(delta) <= container.clientHeight * 1.1;
        container.scrollTo({ top: desiredTop, behavior: useSmooth ? "smooth" : "auto" });
        return true;
      };

      if (!alignNow(true)) return;

      let active = true;
      let rafId: number | null = null;
      const scheduleAlign = () => {
        if (!active || rafId !== null) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          if (!active) return;
          alignNow(false);
        });
      };

      const cancel = () => {
        if (!active) return;
        active = false;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        window.clearTimeout(timer);
        observer?.disconnect();
        body?.removeEventListener("load", scheduleAlign, true);
        container.removeEventListener("wheel", cancel);
        container.removeEventListener("pointerdown", cancel);
        container.removeEventListener("touchstart", cancel);
        window.removeEventListener("keydown", onKeyDown);
        if (stabilizeCleanupRef.current === cancel) {
          stabilizeCleanupRef.current = null;
        }
      };

      const onKeyDown = (ev: KeyboardEvent) => {
        if (
          ev.key === "ArrowUp" ||
          ev.key === "ArrowDown" ||
          ev.key === "PageUp" ||
          ev.key === "PageDown" ||
          ev.key === "Home" ||
          ev.key === "End" ||
          ev.key === " "
        ) {
          cancel();
        }
      };

      let observer: ResizeObserver | null = null;
      if (body && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(scheduleAlign);
        observer.observe(body);
      }
      body?.addEventListener("load", scheduleAlign, true);
      container.addEventListener("wheel", cancel, { passive: true });
      container.addEventListener("pointerdown", cancel, { passive: true });
      container.addEventListener("touchstart", cancel, { passive: true });
      window.addEventListener("keydown", onKeyDown, { passive: true });
      const timer = window.setTimeout(cancel, durationMs);
      stabilizeCleanupRef.current = cancel;
    },
    [stopScrollStabilization],
  );

  useEffect(() => stopScrollStabilization, [stopScrollStabilization]);

  const version = contentData?.version?.id === activeVersionId ? contentData.version : undefined;
  const text = version?.parsed_content ?? "";

  useEffect(() => {
    const root = bodyRef.current;
    if (!findOpen || !findQuery.trim()) {
      clearDomFindMarks(root);
      setFindMatchCount(0);
      return;
    }
    const count = applyDomFindMarks(root, findQuery, findActiveIndex);
    setFindMatchCount(count);
    return () => {
      clearDomFindMarks(root);
    };
  }, [findOpen, findQuery, findActiveIndex, markdownRenderEpoch, text, squeezeMode]);
  const sections = useMemo(() => extractDocumentSections(text, version?.structure), [text, version?.structure]);
  const title = detail?.title || contentData?.source?.title || "原文阅读";

  const isPdfSource = useMemo(() => {
    const st = (detail?.source_type || "").toLowerCase();
    const mime = (version?.mime_type || "").toLowerCase();
    const fname = (version?.original_filename || detail?.source_name || "").toLowerCase();
    return st.includes("pdf") || mime.includes("pdf") || fname.endsWith(".pdf");
  }, [detail, version]);

  const canDownload = Boolean(version?.object_key && version.original_file_present !== false);

  const imageSourceContext = useMemo(
    () => ({
      sourceId,
      versionId: activeVersionId,
      sourceTitle: title,
    }),
    [sourceId, activeVersionId, title],
  );

  const handlePinImageToBoard = useMemo(() => {
    if (!onSendImageToBoard) return undefined;
    return ({ imageUrl, alt }: { imageUrl: string; alt: string }) => {
      onSendImageToBoard({
        imageUrl,
        alt,
        sourceId,
        versionId: activeVersionId,
        sourceTitle: title,
      });
    };
  }, [onSendImageToBoard, sourceId, activeVersionId, title]);

  const activeSectionSlice = useMemo(() => {
    if (!text || sections.length === 0) {
      return { title: "", content: "", start: 0, index: -1 };
    }
    let idx = sections.findIndex((sec) => sec.offset === activeOffset);
    if (idx < 0) {
      idx = 0;
      for (let i = sections.length - 1; i >= 0; i -= 1) {
        if (sections[i].offset <= activeOffset) {
          idx = i;
          break;
        }
      }
    }
    const cur = sections[idx];
    const next = sections[idx + 1];
    const start = Math.max(0, Math.min(text.length, cur.offset));
    const end = cur.endOffset ?? (next ? Math.max(start, Math.min(text.length, next.offset)) : text.length);
    return {
      title: cur.label,
      content: text.slice(start, end),
      chapterIndex: cur.chapterIndex,
      start: cur.charStart ?? start - (text.slice(0, start).match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0),
      index: idx,
    };
  }, [text, sections, activeOffset]);

  // Sync reader metadata to WorkspacePage so floating TOC, Compare & Ask islands stay in lockstep
  useEffect(() => {
    onReaderMetaChange?.({
      sourceId,
      versionId: version?.id ?? "",
      editing: editingContent,
      title,
      sections,
      activeOffset,
      annotations,
      activeSectionTitle: activeSectionSlice.title || undefined,
      activeSectionContent: activeSectionSlice.content || undefined,
      activeSectionStart: activeSectionSlice.start,
      activeSelectionText: activeSelectionText || undefined,
    });
  }, [
    sourceId,
    version?.id,
    editingContent,
    title,
    sections,
    activeOffset,
    annotations,
    activeSectionSlice.title,
    activeSectionSlice.content,
    activeSectionSlice.start,
    activeSelectionText,
    onReaderMetaChange,
  ]);

  const directRange = useMemo(
    () => codePointRangeToUtf16(text, locator?.start, locator?.end),
    [text, locator?.start, locator?.end],
  );
  const [resolvedChunk, setResolvedChunk] = useState<{
    key: string;
    range: TextRange | null;
    chunkText: string;
  } | null>(null);
  const chunkKey = `${sourceId}:${activeVersionId}:${locator?.chunkId ?? ""}`;

  useEffect(() => {
    if (directRange || !locator?.chunkId || !text || !activeVersionId) return;
    let alive = true;
    void api
      .sourceChunk(sourceId, activeVersionId, locator.chunkId)
      .then((chunk) => {
        if (!alive) return;
        let range = codePointRangeToUtf16(text, chunk.char_start ?? undefined, chunk.char_end ?? undefined);
        if (!range && chunk.text) {
          const found = text.indexOf(chunk.text);
          if (found >= 0) range = { start: found, end: found + chunk.text.length };
        }
        setResolvedChunk({ key: chunkKey, range, chunkText: chunk.text ?? "" });
      })
      .catch(() => {
        if (alive) setResolvedChunk({ key: chunkKey, range: null, chunkText: "" });
      });
    return () => {
      alive = false;
    };
  }, [directRange, locator?.chunkId, text, sourceId, activeVersionId, chunkKey]);

  const activeRange = directRange ?? (resolvedChunk?.key === chunkKey ? resolvedChunk.range : null);
  const resolvedChunkText = resolvedChunk?.key === chunkKey ? resolvedChunk.chunkText : "";
  const hasLocator = Boolean(
    locator?.chunkId ||
      locator?.start != null ||
      locator?.end != null ||
      locator?.snippet?.trim(),
  );
  const locatorLoading =
    hasLocator && !directRange && Boolean(locator?.chunkId) && resolvedChunk?.key !== chunkKey;
  const locatorKey = hasLocator
    ? `${sourceId}:${activeVersionId}:${locator?.chunkId ?? ""}:${locator?.start ?? ""}:${locator?.end ?? ""}:${locator?.snippet ?? ""}:${locator?.nonce ?? 0}`
    : "";

  const manualViewMode = manualView && manualView.key === locatorKey ? manualView.mode : null;
  const markdownFallbackRaw = Boolean(locatorKey && fallbackRawKey === locatorKey);
  const citeMatchState: CiteMatchState = citeMatch.key === locatorKey ? citeMatch.state : "idle";
  const setManualViewMode = (mode: "markdown" | "raw") => setManualView({ key: locatorKey, mode });

  useEffect(() => {
    if (!version) {
      setPdfMode(false);
      return;
    }
    if (pdfPage && isPdfSource && canDownload) {
      setSqueezeMode(false);
      setPdfMode(true);
      return;
    }
    if (hasLocator || restoreRatio != null) {
      setSqueezeMode(false);
      setPdfMode(false);
      return;
    }
    lastScrolledLocatorKeyRef.current = "";
    const docKey = `${sourceId}:${activeVersionId}`;
    if (activeVersionId && version && pdfAutoInitKeyRef.current !== docKey) {
      pdfAutoInitKeyRef.current = docKey;
      // PDF 原件可用时默认打开原件视图，保留原始排版与页码标注，随时可切换至智能排版。
      setPdfMode(isPdfSource && canDownload && version.version_kind !== "edit");
    }
  }, [hasLocator, locatorKey, pdfPage, restoreRatio, isPdfSource, canDownload, sourceId, activeVersionId, version]);

  const renderMode: "markdown" | "raw" =
    manualViewMode ?? (markdownFallbackRaw && activeRange ? "raw" : "markdown");

  useEffect(() => {
    if (!activeRange || renderMode !== "raw" || squeezeMode || pdfMode) return;
    const frame = window.requestAnimationFrame(() => {
      scrollElementStable(
        () => bodyRef.current?.querySelector<HTMLElement>("mark.doc-cite-mark") ?? null,
        "center",
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeRange, renderMode, squeezeMode, pdfMode, locatorKey, scrollElementStable]);

  useEffect(() => {
    stopScrollStabilization();
    flushPendingReadingProgress();
    restoredScrollKeyRef.current = "";
    updateProgressBarDom(0);
    setActiveOffset(0);
    activeOffsetRef.current = 0;
    setActiveSelectionText("");
    setSelectionPopup(null);
    setMarkPopover(null);
    setSqueezeMode(false);
    setManualView(null);
    setFallbackRawKey("");
    setCiteMatch({ key: "", state: "idle" });
    setHeaderScrolled(false);
    lastScrolledLocatorKeyRef.current = "";
  }, [sourceId, activeVersionId, updateProgressBarDom, stopScrollStabilization, flushPendingReadingProgress]);

  useEffect(() => {
    setHeaderScrolled(false);
  }, [pdfMode, editingContent, squeezeMode]);

  useEffect(() => {
    if (squeezeMode && annotations.length === 0) setSqueezeMode(false);
  }, [squeezeMode, annotations.length]);

  useEffect(() => {
    if (squeezeTriggerNonce && annotations.length > 0) {
      setPdfMode(false);
      setSqueezeMode(true);
    }
  }, [squeezeTriggerNonce, annotations.length]);

  const docContentKey = `${sourceId}:${activeVersionId}:${text.length}`;
  const needsMath = useMemo(() => hasMathSyntax(text), [text]);
  const mathPending = renderMode === "markdown" && needsMath && renderedMathKey !== docContentKey;

  const handleMarkdownRendered = useCallback(
    ({ phase }: { phase: "plain" | "math" }) => {
      if (phase === "math") {
        setRenderedMathKey(docContentKey);
      }
      setMarkdownRenderEpoch((n) => n + 1);
    },
    [docContentKey],
  );

  // Coordinate multi-style highlights & lossless citation pulse mark (safely skipping KaTeX/code/widgets)
  useLayoutEffect(() => {
    const root = bodyRef.current;
    if (!root || !text || squeezeMode || pdfMode) return;

    unwrapCitationMarks(root);
    unwrapHighlights(root);
    applyHighlights(root, annotations, extensionsById, text.length);

    let scrollFrame: number | null = null;
    if (renderMode === "markdown" && hasLocator && !locatorLoading && !mathPending) {
      const rawSlice = activeRange ? text.slice(activeRange.start, activeRange.end) : "";
      const candidates = buildCitationCandidates(rawSlice, locator?.snippet, resolvedChunkText);
      const expectedRatio =
        activeRange && text.length > 0 ? activeRange.start / text.length : null;
      const matched = applyCitationHighlight(root, candidates, expectedRatio);

      if (matched) {
        setCiteMatch((prev) =>
          prev.key === locatorKey && prev.state === "markdown"
            ? prev
            : { key: locatorKey, state: "markdown" },
        );
        if (lastScrolledLocatorKeyRef.current !== locatorKey) {
          scrollFrame = window.requestAnimationFrame(() => {
            scrollFrame = null;
            const mark = bodyRef.current?.querySelector<HTMLElement>('mark[data-v2-cite="true"]') ?? null;
            if (!mark) return;
            lastScrolledLocatorKeyRef.current = locatorKey;
            scrollElementStable(
              () => bodyRef.current?.querySelector<HTMLElement>('mark[data-v2-cite="true"]') ?? null,
              "center",
            );
          });
        }
      } else if (activeRange && manualViewMode !== "markdown") {
        setCiteMatch((prev) =>
          prev.key === locatorKey && prev.state === "raw-fallback"
            ? prev
            : { key: locatorKey, state: "raw-fallback" },
        );
        setFallbackRawKey(locatorKey);
      } else {
        setCiteMatch((prev) =>
          prev.key === locatorKey && prev.state === "unmatched"
            ? prev
            : { key: locatorKey, state: "unmatched" },
        );
      }
    }

    return () => {
      if (scrollFrame !== null) window.cancelAnimationFrame(scrollFrame);
      unwrapCitationMarks(root);
      unwrapHighlights(root);
    };
  }, [
    text,
    renderMode,
    squeezeMode,
    pdfMode,
    annotations,
    extensionsById,
    hasLocator,
    locatorLoading,
    locatorKey,
    activeRange,
    locator?.snippet,
    resolvedChunkText,
    manualViewMode,
    markdownRenderEpoch,
    mathPending,
    scrollElementStable,
  ]);

  const annotationsCountRef = useRef(annotations.length);
  annotationsCountRef.current = annotations.length;
  const textLengthRef = useRef(0);
  textLengthRef.current = text.trim().length;

  const triggerExLibrisStamp = useCallback(
    (autoTriggered: boolean) => {
      const cleanName = cleanDisplayTitle(title, "未命名资料");
      const saved = stampExLibris({
        sourceId,
        title: cleanName,
        reflection: useUiStore.getState().exLibrisBySource[sourceId]?.reflection ?? "",
        annotationCount: annotationsCountRef.current,
      });
      setReflectionDraft(saved.reflection);
      setReflectionInteracting(false);
      setReflectionCardOpen(true);

      if (stampTimerRef.current !== null) window.clearTimeout(stampTimerRef.current);
      setStampOverlayOpen(false);
      window.requestAnimationFrame(() => {
        setStampOverlayOpen(true);
        stampTimerRef.current = window.setTimeout(() => {
          setStampOverlayOpen(false);
          stampTimerRef.current = null;
        }, 1150);
      });

      if (autoTriggered) {
        pushToast({
          kind: "success",
          title: `已自动为《${cleanName}》落印收藏`,
          description: "已归入藏书票印册，可顺手写下一句读后感。",
          action: { label: "查看印册", onClick: () => navigate("/report#exlibris") },
          timeoutMs: 6000,
        });
      }
    },
    [sourceId, title, stampExLibris, pushToast, navigate],
  );

  const triggerExLibrisStampRef = useRef(triggerExLibrisStamp);
  triggerExLibrisStampRef.current = triggerExLibrisStamp;

  const handleStampButtonClick = () => {
    if (isStamped) {
      setReflectionDraft(currentExLibris?.reflection ?? "");
      setReflectionCardOpen((open) => !open);
      return;
    }
    triggerExLibrisStamp(false);
  };

  // Track active reading dwell time & auto-stamp short non-scrollable documents after focused reading.
  // Reads annotations count and callback via refs so creating highlights never resets the dwell timer.
  useEffect(() => {
    dwellSecondsRef.current = 0;
    autoStampedDocRef.current = "";
    setReflectionCardOpen(false);
    setReflectionInteracting(false);
    if (!sourceId) return;
    const timer = window.setInterval(() => {
      if (document.hidden || editingContent) return;
      dwellSecondsRef.current += 1;
      const el = scrollWrapRef.current;
      if (
        el &&
        !useUiStore.getState().exLibrisBySource[sourceId] &&
        autoStampedDocRef.current !== sourceId &&
        textLengthRef.current >= 80
      ) {
        const maxScroll = el.scrollHeight - el.clientHeight;
        const pct = maxScroll <= 10 ? 100 : (el.scrollTop / maxScroll) * 100;
        if ((maxScroll <= 10 && dwellSecondsRef.current >= 18) || (pct >= 96 && dwellSecondsRef.current >= 15)) {
          autoStampedDocRef.current = sourceId;
          triggerExLibrisStampRef.current(true);
        }
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      if (stampTimerRef.current !== null) window.clearTimeout(stampTimerRef.current);
      if (reflectionDismissTimerRef.current !== null) window.clearTimeout(reflectionDismissTimerRef.current);
    };
  }, [sourceId, activeVersionId, editingContent]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      flushPendingReadingProgress();
    };
  }, [flushPendingReadingProgress]);

  // A return jump may land in the same mounted document, including its very first line.
  useLayoutEffect(() => {
    if (restoreRatio != null) restoredScrollKeyRef.current = "";
  }, [restoreRatio]);
  useEffect(() => {
    if (!sourceId || !text || squeezeMode || pdfMode || mathPending) return;
    if (renderMode === "markdown" && markdownRenderEpoch === 0) return;
    if (restoredScrollKeyRef.current === docContentKey) return;

    if (hasLocator || jumpToHighlightSignal || jumpToSectionSignal) {
      restoredScrollKeyRef.current = docContentKey;
      return;
    }

    const uiState = useUiStore.getState();
    const savedScroll = restoreRatio ?? uiState.readingScrollBySource[sourceId];
    const savedProgress = uiState.readingProgressBySource[sourceId];
    const targetRatio =
      typeof savedScroll === "number" && Number.isFinite(savedScroll)
        ? savedScroll
        : typeof savedProgress === "number" && savedProgress >= 3 && savedProgress < 99
          ? savedProgress / 100
          : 0;

    if (restoreRatio == null && targetRatio <= 0.015) {
      restoredScrollKeyRef.current = docContentKey;
      return;
    }

    const container = scrollWrapRef.current;
    const body = bodyRef.current;
    if (!container) return;

    stopScrollStabilization();
    let active = true;
    let rafId: number | null = null;

    const applyRatio = () => {
      if (!active) return;
      const maxTop = container.scrollHeight - container.clientHeight;
      if (maxTop <= 24) return;
      const desiredTop = Math.round(Math.min(1, Math.max(0, targetRatio)) * maxTop);
      if (Math.abs(container.scrollTop - desiredTop) > (restoreRatio == null ? 16 : 0)) {
        container.scrollTop = desiredTop;
      }
      if (container.scrollTop > 8) {
        setHeaderScrolled(true);
      }
      updateProgressBarDom(targetRatio * 100);
    };

    applyRatio();
    restoredScrollKeyRef.current = docContentKey;

    const scheduleApply = () => {
      if (!active || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        applyRatio();
      });
    };

    const cancel = () => {
      if (!active) return;
      active = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.clearTimeout(timer);
      observer?.disconnect();
      body?.removeEventListener("load", scheduleApply, true);
      container.removeEventListener("wheel", cancel);
      container.removeEventListener("pointerdown", cancel);
      container.removeEventListener("touchstart", cancel);
      window.removeEventListener("keydown", onKeyDown);
      if (stabilizeCleanupRef.current === cancel) {
        stabilizeCleanupRef.current = null;
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (
        ev.key === "ArrowUp" ||
        ev.key === "ArrowDown" ||
        ev.key === "PageUp" ||
        ev.key === "PageDown" ||
        ev.key === "Home" ||
        ev.key === "End" ||
        ev.key === " "
      ) {
        cancel();
      }
    };

    let observer: ResizeObserver | null = null;
    if (body && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleApply);
      observer.observe(body);
    }
    body?.addEventListener("load", scheduleApply, true);
    container.addEventListener("wheel", cancel, { passive: true });
    container.addEventListener("pointerdown", cancel, { passive: true });
    container.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    const timer = window.setTimeout(cancel, 1800);
    stabilizeCleanupRef.current = cancel;
    scheduleApply();
  }, [
    sourceId,
    text,
    docContentKey,
    renderMode,
    markdownRenderEpoch,
    squeezeMode,
    pdfMode,
    mathPending,
    hasLocator,
    jumpToHighlightSignal,
    restoreRatio,
    jumpToSectionSignal,
    stopScrollStabilization,
    updateProgressBarDom,
  ]);

  // Gently auto-dismiss the bottom reflection prompt after 9s if user hasn't started typing
  useEffect(() => {
    if (reflectionDismissTimerRef.current !== null) {
      window.clearTimeout(reflectionDismissTimerRef.current);
      reflectionDismissTimerRef.current = null;
    }
    if (!reflectionCardOpen || reflectionInteracting) return;
    reflectionDismissTimerRef.current = window.setTimeout(() => {
      setReflectionCardOpen(false);
      reflectionDismissTimerRef.current = null;
    }, 9500);
    return () => {
      if (reflectionDismissTimerRef.current !== null) {
        window.clearTimeout(reflectionDismissTimerRef.current);
        reflectionDismissTimerRef.current = null;
      }
    };
  }, [reflectionCardOpen, reflectionInteracting]);

  const syncScrollSpy = useCallback(() => {
    const el = scrollWrapRef.current;
    const body = bodyRef.current;
    if (!el || !body || sections.length === 0 || squeezeMode || pdfMode || editingContent) return;

    const containerTop = el.getBoundingClientRect().top;
    const threshold = containerTop + 96;
    let nextOffset: number | null = null;

    if (renderMode === "raw") {
      const markers = body.querySelectorAll<HTMLElement>("[data-text-offset]");
      for (const marker of markers) {
        if (marker.getBoundingClientRect().top <= threshold) {
          const parsed = Number(marker.dataset.textOffset);
          if (Number.isFinite(parsed)) nextOffset = parsed;
        } else {
          break;
        }
      }
      if (nextOffset === null) {
        nextOffset = sections[0]?.offset ?? 0;
      }
    } else {
      const headings = Array.from(body.querySelectorAll<HTMLElement>("[data-heading-label]"));
      if (headings.length > 0) {
        let activeHeadingIdx = -1;
        for (let i = 0; i < headings.length; i += 1) {
          if (headings[i].getBoundingClientRect().top <= threshold) {
            activeHeadingIdx = i;
          } else {
            break;
          }
        }
        if (activeHeadingIdx < 0) {
          nextOffset = sections[0]?.offset ?? 0;
        } else {
          const renderedLabels = headings.map(
            (h) => h.dataset.headingLabel ?? h.textContent ?? "",
          );
          for (const sec of sections) {
            if (matchHeadingIndex(renderedLabels, sec) === activeHeadingIdx) {
              nextOffset = sec.offset;
              break;
            }
          }
          if (nextOffset === null) {
            const byOrdinal = sections.find((sec) => sec.headingIndex === activeHeadingIdx);
            if (byOrdinal) nextOffset = byOrdinal.offset;
          }
        }
      }
    }

    if (nextOffset === null && text.length > 0) {
      const maxScroll = el.scrollHeight - el.clientHeight;
      const ratio = maxScroll <= 10 ? 0 : Math.min(1, Math.max(0, el.scrollTop / maxScroll));
      const approxPos = ratio * text.length;
      let matchedOffset = sections[0]?.offset ?? 0;
      for (const sec of sections) {
        if (sec.offset <= approxPos) matchedOffset = sec.offset;
        else break;
      }
      nextOffset = matchedOffset;
    }

    if (nextOffset !== null && nextOffset !== activeOffsetRef.current) {
      activeOffsetRef.current = nextOffset;
      setActiveOffset(nextOffset);
    }
  }, [sections, renderMode, squeezeMode, pdfMode, editingContent, text.length]);

  useEffect(() => {
    if (!text || squeezeMode || pdfMode || editingContent) return;
    const frame = window.requestAnimationFrame(() => {
      syncScrollSpy();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [text, markdownRenderEpoch, renderMode, squeezeMode, pdfMode, editingContent, syncScrollSpy]);

  const handleScroll = useCallback(() => {
    setSelectionPopup((prev) => (prev ? null : prev));
    setMarkPopover((prev) => (prev ? null : prev));
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = scrollWrapRef.current;
      if (!el) return;
      const nextScrolled = el.scrollTop > 8;
      setHeaderScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
      syncScrollSpy();
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 10) {
        updateProgressBarDom(0);
      } else {
        const ratio = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
        const pct = ratio * 100;
        updateProgressBarDom(pct);
        latestReadingProgressRef.current = { sourceId, pct };
        if (restoredScrollKeyRef.current === docContentKey) {
          latestScrollRatioRef.current = { sourceId, ratio };
        }
        if (scrollSaveTimerRef.current !== null) {
          window.clearTimeout(scrollSaveTimerRef.current);
        }
        scrollSaveTimerRef.current = window.setTimeout(() => {
          scrollSaveTimerRef.current = null;
          if (latestReadingProgressRef.current?.sourceId === sourceId) {
            setSourceReadingProgress(sourceId, latestReadingProgressRef.current.pct);
            latestReadingProgressRef.current = null;
          }
          if (latestScrollRatioRef.current?.sourceId === sourceId) {
            setSourceReadingScroll(sourceId, latestScrollRatioRef.current.ratio);
            latestScrollRatioRef.current = null;
          }
        }, 250);
        if (
          pct >= 96 &&
          dwellSecondsRef.current >= 15 &&
          !useUiStore.getState().exLibrisBySource[sourceId] &&
          autoStampedDocRef.current !== sourceId
        ) {
          autoStampedDocRef.current = sourceId;
          triggerExLibrisStampRef.current(true);
        }
      }
    });
  }, [
    sourceId,
    docContentKey,
    setSourceReadingProgress,
    setSourceReadingScroll,
    updateProgressBarDom,
    syncScrollSpy,
  ]);

  const handleSelectionCheck = useCallback(() => {
    if (squeezeMode || pdfMode) return;
    const container = scrollWrapRef.current;
    const body = bodyRef.current;
    if (!container || !body) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setSelectionPopup(null);
      setActiveSelectionText("");
      return;
    }
    const selectedText = sel.toString().trim();
    if (selectedText.length < 3) {
      setSelectionPopup(null);
      setActiveSelectionText("");
      return;
    }
    const range = sel.getRangeAt(0);
    if (!body.contains(range.commonAncestorContainer)) {
      setSelectionPopup(null);
      return;
    }
    const wrapRect = container.getBoundingClientRect();
    const clientRects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 0.5 || r.height > 0.5,
    );
    const visibleRects = clientRects.filter(
      (r) => r.bottom >= wrapRect.top && r.top <= wrapRect.bottom,
    );
    const bounding = range.getBoundingClientRect();
    if (bounding.width === 0 && bounding.height === 0 && visibleRects.length === 0) {
      setSelectionPopup(null);
      return;
    }

    const focusRects = visibleRects.length > 0 ? visibleRects : clientRects;
    const topClient =
      focusRects.length > 0 ? Math.min(...focusRects.map((r) => r.top)) : bounding.top;
    const bottomClient =
      focusRects.length > 0 ? Math.max(...focusRects.map((r) => r.bottom)) : bounding.bottom;
    const firstRect = focusRects[0] ?? bounding;
    const centerClientX =
      focusRects.length === 1
        ? firstRect.left + firstRect.width / 2
        : bounding.left + bounding.width / 2;

    const anchor: AnchorMetrics = {
      top: topClient - wrapRect.top + container.scrollTop,
      bottom: bottomClient - wrapRect.top + container.scrollTop,
      centerX: centerClientX - wrapRect.left,
    };
    const pos = computeClampedPopoverPosition({
      anchor,
      containerWidth: container.clientWidth || wrapRect.width,
      containerHeight: container.clientHeight || wrapRect.height,
      scrollTop: container.scrollTop,
      popoverWidth: selectionBarRef.current?.offsetWidth || 416,
      popoverHeight: selectionBarRef.current?.offsetHeight || 42,
      preferredPlacement: "above",
    });

    // Keep local context before the toolbar takes focus and the DOM selection disappears.
    const raw = range.toString();
    const startText = range.startContainer.nodeValue ?? "";
    const endText = range.endContainer.nodeValue ?? "";
    const before = startText.slice(Math.max(0, range.startOffset - 64), range.startOffset) +
      raw.slice(0, raw.length - raw.trimStart().length);
    const after = raw.slice(raw.trimEnd().length) + endText.slice(range.endOffset, range.endOffset + 64);
    setActiveSelectionText(selectedText);
    setSelectionPopup({
      text: selectedText.slice(0, 600),
      before: before.slice(-64),
      after: after.slice(0, 64),
      anchor,
      top: pos.top,
      left: pos.left,
      placement: pos.placement,
    });
  }, [squeezeMode, pdfMode]);

  // Re-clamp floating selection toolbar against its actual measured DOM dimensions so it never clips.
  useLayoutEffect(() => {
    if (!selectionPopup) return;
    const container = scrollWrapRef.current;
    const bar = selectionBarRef.current;
    if (!container || !bar) return;
    const measuredWidth = bar.offsetWidth;
    const measuredHeight = bar.offsetHeight;
    if (measuredWidth <= 0 || measuredHeight <= 0) return;
    const next = computeClampedPopoverPosition({
      anchor: selectionPopup.anchor,
      containerWidth: container.clientWidth,
      containerHeight: container.clientHeight,
      scrollTop: container.scrollTop,
      popoverWidth: measuredWidth,
      popoverHeight: measuredHeight,
      preferredPlacement: "above",
    });
    if (
      Math.abs(next.left - selectionPopup.left) > 1 ||
      Math.abs(next.top - selectionPopup.top) > 1 ||
      next.placement !== selectionPopup.placement
    ) {
      setSelectionPopup((cur) =>
        cur
          ? { ...cur, left: next.left, top: next.top, placement: next.placement }
          : cur,
      );
    }
  }, [selectionPopup]);

  // Re-clamp highlight edit popover against its actual measured DOM dimensions.
  useLayoutEffect(() => {
    if (!markPopover) return;
    const container = scrollWrapRef.current;
    const pop = markPopoverRef.current;
    if (!container || !pop) return;
    const measuredWidth = pop.offsetWidth;
    const measuredHeight = pop.offsetHeight;
    if (measuredWidth <= 0 || measuredHeight <= 0) return;
    const next = computeClampedPopoverPosition({
      anchor: markPopover.anchor,
      containerWidth: container.clientWidth,
      containerHeight: container.clientHeight,
      scrollTop: container.scrollTop,
      popoverWidth: measuredWidth,
      popoverHeight: measuredHeight,
      preferredPlacement: "below",
    });
    if (
      Math.abs(next.left - markPopover.left) > 1 ||
      Math.abs(next.top - markPopover.top) > 1 ||
      next.placement !== markPopover.placement
    ) {
      setMarkPopover((cur) =>
        cur
          ? { ...cur, left: next.left, top: next.top, placement: next.placement }
          : cur,
      );
    }
  }, [markPopover]);

  const jumpToSection = useCallback(
    (sec: DocumentSection) => {
      setSqueezeMode(false);
      setPdfMode(false);
      activeOffsetRef.current = sec.offset;
      setActiveOffset(sec.offset);
      if (renderMode === "raw") {
        scrollElementStable(
          () => bodyRef.current?.querySelector<HTMLElement>(`[data-text-offset="${sec.offset}"]`) ?? null,
          "start",
        );
        return;
      }
      const headings = Array.from(
        bodyRef.current?.querySelectorAll<HTMLElement>("[data-heading-label]") ?? [],
      );
      if (headings.length > 0) {
        const matchedIdx = matchHeadingIndex(
          headings.map((h) => h.dataset.headingLabel ?? h.textContent ?? ""),
          sec,
        );
        if (matchedIdx >= 0 && headings[matchedIdx]) {
          scrollElementStable(() => headings[matchedIdx], "start");
          return;
        }
      }
      if (sec.offset === 0) {
        stopScrollStabilization();
        scrollWrapRef.current?.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
        return;
      }
      const container = scrollWrapRef.current;
      if (container && text.length > 0) {
        stopScrollStabilization();
        const ratio = Math.min(1, Math.max(0, sec.offset / text.length));
        const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTo({
          top: ratio * maxTop,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      }
    },
    [renderMode, scrollElementStable, stopScrollStabilization, text.length],
  );

  const handleJumpToHighlight = useCallback(
    (id: string) => {
      setPdfMode(false);
      const findMark = () =>
        bodyRef.current?.querySelector<HTMLElement>(`mark[data-v2-hl="${id}"]`) ?? null;
      const mark = findMark();
      if (mark) {
        scrollElementStable(findMark, "center");
        mark.classList.add("v2-hl-flash");
        window.setTimeout(() => mark.classList.remove("v2-hl-flash"), 950);
        return;
      }
      // Fallback: if DOM mark wasn't wrapped (e.g. legacy annotation spanning code/images),
      // scroll proportionally to its saved charStart offset so clicking 随记 always navigates.
      const ann = annotations.find((item) => item.id === id);
      const container = scrollWrapRef.current;
      if (ann && container && text.length > 0) {
        const approxIdx =
          typeof ann.charStart === "number" && ann.charStart >= 0
            ? ann.charStart
            : text.indexOf(ann.quote.slice(0, 24));
        if (approxIdx >= 0) {
          const ratio = Math.min(1, Math.max(0, approxIdx / text.length));
          const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
          container.scrollTo({ top: ratio * maxTop, behavior: "auto" });
        }
      }
    },
    [annotations, text, scrollElementStable],
  );

  // Listen to jump signals from NotesConnectIsland / TOC Island
  useEffect(() => {
    if (!jumpToHighlightSignal) return;
    if (squeezeMode || pdfMode) {
      pendingJumpHighlightIdRef.current = jumpToHighlightSignal.id;
      setSqueezeMode(false);
      setPdfMode(false);
    } else {
      handleJumpToHighlight(jumpToHighlightSignal.id);
    }
  }, [jumpToHighlightSignal, squeezeMode, pdfMode, handleJumpToHighlight]);

  useEffect(() => {
    if (!jumpToSectionSignal) return;
    jumpToSection(jumpToSectionSignal.section);
  }, [jumpToSectionSignal, jumpToSection]);

  useEffect(() => {
    if (squeezeMode || pdfMode || !pendingJumpHighlightIdRef.current) return;
    const targetId = pendingJumpHighlightIdRef.current;
    pendingJumpHighlightIdRef.current = null;
    const frame = window.requestAnimationFrame(() => handleJumpToHighlight(targetId));
    return () => window.cancelAnimationFrame(frame);
  }, [squeezeMode, pdfMode, handleJumpToHighlight]);

  const computeOffsets = (quoteText: string): { charStart: number | null; charEnd: number | null } => {
    const matchIdx = text ? text.indexOf(quoteText) : -1;
    if (matchIdx < 0 || text.indexOf(quoteText, matchIdx + 1) !== -1) {
      return { charStart: null, charEnd: null };
    }
    const charStart = Array.from(text.slice(0, matchIdx)).length;
    return { charStart, charEnd: charStart + Array.from(quoteText).length };
  };

  const handleHighlightSelection = (
    color: HighlightColor,
    openNotes = false,
    overrideStyle?: HighlightStyle,
  ) => {
    if (!selectionPopup) return;
    const quoteText = selectionPopup.text.trim();
    const { charStart, charEnd } = computeOffsets(quoteText);
    const created = addAnnotation({
      sourceId,
      versionId: activeVersionId,
      quote: quoteText,
      color,
      charStart,
      charEnd,
    });
    const styleToUse = overrideStyle ?? activeStyle;
    if (styleToUse !== "highlight") {
      setAnnotationStyle(created.id, styleToUse);
    }
    window.getSelection()?.removeAllRanges();
    setSelectionPopup(null);
    setActiveSelectionText("");
    invalidateWorkspace();
    if (openNotes) {
      if (onOpenNotesIsland) {
        onOpenNotesIsland(created.id);
      } else {
        // In /ask split-reader mode there is no separate Notes island; open the inline
        // annotation popover right on the newly painted <mark> so the user gets immediate
        // visual confirmation and can type a note right away.
        window.requestAnimationFrame(() => {
          const container = scrollWrapRef.current;
          const mark = bodyRef.current?.querySelector<HTMLElement>(`mark[data-v2-hl="${created.id}"]`);
          if (container && mark) {
            const rect = mark.getBoundingClientRect();
            const wrapRect = container.getBoundingClientRect();
            const anchor: AnchorMetrics = {
              top: rect.top - wrapRect.top + container.scrollTop,
              bottom: rect.bottom - wrapRect.top + container.scrollTop,
              centerX: rect.left - wrapRect.left + rect.width / 2,
            };
            const pos = computeClampedPopoverPosition({
              anchor,
              containerWidth: container.clientWidth || wrapRect.width,
              containerHeight: container.clientHeight || wrapRect.height,
              scrollTop: container.scrollTop,
              popoverWidth: 288,
              popoverHeight: 176,
              preferredPlacement: "below",
            });
            setMarkPopover({
              id: created.id,
              anchor,
              top: pos.top,
              left: pos.left,
              placement: pos.placement,
            });
          }
        });
        pushToast({ kind: "success", title: "已划线，可直接补充批注" });
      }
    } else {
      pushToast({ kind: "success", title: "已保存划线并同步至随记库" });
    }
  };

  const handleSelectionDragStart = (e: DragEvent<HTMLButtonElement>) => {
    if (!selectionPopup) return;
    const quote = selectionPopup.text.trim();
    const { charStart, charEnd } = computeOffsets(quote);
    e.dataTransfer.setData(
      NEXUS_SELECTION_MIME,
      JSON.stringify({
        quote,
        charStart,
        charEnd,
        color: "sky",
        style: activeStyle,
        sourceId,
        versionId: activeVersionId,
        sourceTitle: title,
      }),
    );
    e.dataTransfer.setData("text/plain", quote);
    e.dataTransfer.effectAllowed = "copy";
    // Only auto-open the floating Notes island when not dragging onto a parallel whiteboard.
    if (!onSendExcerptToBoard) {
      onOpenNotesIsland?.();
    }
  };

  const handleObjectClick = useCallback(
    (embed: NoteObjectEmbed) => {
      if (embed.kind === "source") {
        navigate(`/sources/${encodeURIComponent(embed.id)}`);
      } else if (embed.kind === "concept") {
        navigate(`/galaxy?concept=${encodeURIComponent(embed.id)}`);
      } else {
        navigate("/notes");
      }
    },
    [navigate],
  );

  const handleExportAnnotations = () => {
    if (annotations.length === 0) return;
    const md = formatAnnotationsMarkdown(title, annotations);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]/g, "_")}-随记摘录.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    pushToast({ kind: "success", title: `已导出 ${annotations.length} 条随记摘录` });
  };

  const handleDownload = async () => {
    if (!version) return;
    setBusyAction(true);
    try {
      const blob = await api.downloadSource(sourceId, version.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        version.original_filename || `${detail?.title || sourceId}-v${version.version_number}.bin`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (err) {
      pushToast({ kind: "error", title: "下载原件失败", description: errorMessage(err) });
    } finally {
      setBusyAction(false);
    }
  };

  const exportBody = () => {
    if (!version) return;
    const data = new Blob([editingContent ? editDraft : text], { type: "text/markdown;charset=utf-8" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(data);
    link.href = url;
    const basename = title.replace(/[\\/:*?"<>|]/g, "_");
    link.download = `${basename}-v${version.version_number}${editingContent ? "-草稿" : ""}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const refreshSource = () => {
    invalidateWorkspace();
    void refetchDetail();
    desktopBridge.window.emitStateSync("sources", sourceId);
  };

  const showRevision = (saved: SourceVersion, status: SourceIndexStatus) => {
    refreshSource();
    if (viewing.current !== sourceId + ":" + activeVersionId) return;
    const changed = saved.id !== activeVersionId;
    setEditBase(null);
    if (changed) onVersionChange?.(saved.id);
    else void refetchIndex();
    const info = readerIndexState(status);
    pushToast({
      kind: info.complete ? "success" : "info",
      title: changed ? `已保存正文 v${saved.version_number}` : "正文没有变化，已保留当前版本",
      description: info.description,
    });
  };

  const handleRebuildIndex = async () => {
    if (!version) return;
    setBusyAction(true);
    try {
      const status = await api.rebuildSourceIndex(sourceId, version.id);
      refreshSource();
      void refetchIndex();
      const info = readerIndexState(status);
      pushToast({
        kind: info.complete ? "success" : status.status === "failed" ? "error" : "info",
        title: info.label,
        description: info.description,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "重建索引失败", description: errorMessage(err) });
    } finally {
      setBusyAction(false);
    }
  };

  const handleReparseVersion = async () => {
    if (!version || !canDownload) return;
    setBusyAction(true);
    try {
      const saved = await api.reparseSourceVersion(sourceId, version.id);
      showRevision(saved.version, saved.index_status);
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 409) void refetchDetail();
      pushToast({ kind: "error", title: "重新解析失败", description: errorMessage(err) });
    } finally {
      setBusyAction(false);
    }
  };

  const applyDocEditAction = (
    kind: "h2" | "h3" | "bold" | "italic" | "code" | "quote" | "bullet" | "todo" | "table",
  ) => {
    const el = editTextareaRef.current;
    if (!el) return;
    const value = editDraft;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    let res: EditResult | null = null;
    if (kind === "h2") res = toggleLinePrefix(value, start, end, "## ");
    else if (kind === "h3") res = toggleLinePrefix(value, start, end, "### ");
    else if (kind === "quote") res = toggleLinePrefix(value, start, end, "> ");
    else if (kind === "bullet") res = toggleLinePrefix(value, start, end, "- ");
    else if (kind === "todo") res = toggleLinePrefix(value, start, end, "- [ ] ");
    else if (kind === "bold") res = wrapSelection(value, start, end, "**");
    else if (kind === "italic") res = wrapSelection(value, start, end, "*");
    else if (kind === "code") res = wrapSelection(value, start, end, "`");
    else if (kind === "table") {
      const snippet = "\n| 列 1 | 列 2 | 列 3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n";
      res = {
        text: value.slice(0, start) + snippet + value.slice(end),
        selectionStart: start + snippet.length,
        selectionEnd: start + snippet.length,
      };
    }
    if (!res) return;
    setEditDraft(res.text);
    const nextStart = res.selectionStart;
    const nextEnd = res.selectionEnd;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextStart, nextEnd);
    });
  };

  const handleSaveEditedContent = async () => {
    if (!version || savingContent) return;
    const cleaned = editDraft.trim();
    if (!cleaned) {
      pushToast({ kind: "error", title: "正文不能为空" });
      return;
    }
    setSavingContent(true);
    try {
      const saved = await api.updateSourceVersionContent(sourceId, version.id, editDraft);
      showRevision(saved.version, saved.index_status);
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 409) {
        setEditConflict(true);
        void refetchDetail();
      }
      pushToast({
        kind: "error",
        title: err instanceof ApiHttpError && err.status === 0 ? "保存结果待核对，草稿已保留" : "保存正文失败",
        description: errorMessage(err),
      });
    } finally {
      setSavingContent(false);
    }
  };

  const handleGenerateGraph = async (chapterIndex?: number) => {
    if (!version || !text.trim()) return;
    const taskId = `gen-${sourceId}-${Date.now()}`;
    addTask({
      id: taskId,
      title: chapterIndex === undefined ? title : `${title} · ${activeSectionSlice.title}`,
      status: "generating",
      stage: "正在启动脉络生成…",
      progress: 12,
      sourceId,
      versionId: version.id,
    });
    try {
      const job = await api.generateAsync(text, {
        sourceId,
        ...(chapterIndex !== undefined && version.structure
          ? { chapterIndex, structureId: version.structure.id }
          : {}),
        sourceVersionId: version.id,
      });
      updateTask(taskId, { jobId: job.id, stage: "正在提取概念与关系…", progress: 22 });
    } catch (err) {
      updateTask(taskId, { status: "error", error: errorMessage(err) });
    }
  };

  const offsets = useMemo(() => [...new Set([0, ...sections.map((s) => s.offset)])], [sections]);
  const resolvedSourceUrl = useMemo(
    () =>
      detail?.source_name && /^https?:\/\//i.test(detail.source_name)
        ? detail.source_name
        : null,
    [detail?.source_name],
  );
  const rawActiveRange = renderMode === "raw" ? activeRange : null;
  const rawLocatorKey = renderMode === "raw" ? locatorKey : "";
  const rawLocatorNonce = renderMode === "raw" ? (locator?.nonce ?? 0) : 0;
  const displayTitle = cleanDisplayTitle(title, "原文阅读");
  const versionOptions = useMemo(
    () =>
      (detail?.versions ?? []).map((v) => ({
        value: v.id,
        label: `v${v.version_number}${v.id === detail?.current_version_id ? " · 当前" : ""} (${formatDate(v.captured_at)})`,
      })),
    [detail?.versions, detail?.current_version_id],
  );

  const canExtractChapter =
    sections.length > 1 && activeSectionSlice.chapterIndex !== undefined && Boolean(version?.structure);
  const indexSummary = indexStatus ? readerIndexState(indexStatus) : null;

  const compactHeader = !showPageHeader || !topLevel;
  const splitHeaderClass = cn(
    "@max-[330px]/reader:h-auto @max-[330px]/reader:flex-col",
    "@max-[330px]/reader:items-stretch @max-[330px]/reader:gap-1 @max-[330px]/reader:py-1.5",
  );
  const headerActions = (
    <>
      {editingContent ? (
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={savingContent}
            onClick={() => setEditBase(null)}
            className="h-7 px-2.5 text-xs"
          >
            取消
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={savingContent}
            onClick={() => void handleSaveEditedContent()}
            className="h-7 px-2.5 text-xs"
          >
            <Save className="h-3 w-3" />
            {savingContent ? "保存中…" : "保存"}
          </Button>
        </div>
      ) : (
        <>
          {/* 1. PDF Dual-Mode Toggle (Original PDF vs Smart Typeset) */}
          {isPdfSource && canDownload ? (
            <AnimatedTabs<"markdown" | "pdf">
              value={pdfMode ? "pdf" : "markdown"}
              onValueChange={(next) => {
                if (next === "pdf") {
                  setSqueezeMode(false);
                  setPdfMode(true);
                } else {
                  setPdfMode(false);
                }
              }}
              ariaLabel="阅读模式切换"
              className="mr-0.5"
              items={[
                { value: "markdown", label: "排版" },
                { value: "pdf", label: "原文" },
              ]}
            />
          ) : null}

          {/* 2. Ex-Libris Finished Seal (tactile wax-glass seal when stamped, quiet ghost trigger before) */}
          {!pdfMode ? (
            isStamped ? (
              <ExLibrisSeal
                size="sm"
                reflection={currentExLibris?.reflection}
                stampedAt={currentExLibris?.stampedAt}
                onClick={handleStampButtonClick}
              />
            ) : (
              <SimpleTooltip label="标记读完并落印收藏（精读至文末也会自动落印）">
                <Button
                  size={compactHeader ? "icon" : "sm"}
                  variant="ghost"
                  aria-label="标记读完并落印收藏"
                  onClick={handleStampButtonClick}
                  className={cn(
                    "h-7 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                    compactHeader ? "w-7" : "px-2",
                  )}
                >
                  <Stamp className="h-3.5 w-3.5" />
                  {!compactHeader ? <span className="hidden sm:inline">已读落印</span> : null}
                </Button>
              </SimpleTooltip>
            )
          ) : null}

          {/* 3. Extract Knowledge Graph */}
          <SimpleTooltip label="从当前资料提取知识脉络">
            <Button
              size={compactHeader ? "icon" : "sm"}
              variant="ghost"
              aria-label="从当前资料提取知识脉络"
              onClick={() => void handleGenerateGraph()}
              disabled={!text.trim()}
              className={cn("h-7 text-xs", compactHeader ? "w-7" : "px-2.5")}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              {!compactHeader ? <span className="hidden lg:inline">提取脉络</span> : null}
            </Button>
          </SimpleTooltip>

          {/* 4. Zen Immersion Toggle */}
          {onToggleZen ? (
            <SimpleTooltip label={zenMode ? "退出沉浸无框阅读 (Esc)" : "沉浸无框阅读"}>
              <Button
                size="icon"
                variant={zenMode ? "secondary" : "ghost"}
                aria-label={zenMode ? "退出沉浸无框阅读" : "沉浸无框阅读"}
                onClick={onToggleZen}
                className="h-7 w-7"
              >
                {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </Button>
            </SimpleTooltip>
          ) : null}
        </>
      )}

      {/* Overflow Document Actions Menu (`···`) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            title="更多文档操作"
            aria-label="更多文档操作"
            className="h-7 w-7 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {!editingContent && !pdfMode ? (
            <>
              {text && version ? (
                historical ? (
                  <DropdownMenuLabel className="flex items-center gap-2 text-[var(--ink-muted)]">
                    <Pencil className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    <span>历史版本 · 只读</span>
                  </DropdownMenuLabel>
                ) : (
                  <DropdownMenuItem
                    disabled={busyAction}
                    onSelect={() => {
                      setSqueezeMode(false);
                      setSelectionPopup(null);
                      setMarkPopover(null);
                      setEditDraft(text);
                      setEditConflict(false);
                      setEditBase({ sourceId, versionId: version.id });
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                    <span className="flex-1">编辑正文</span>
                  </DropdownMenuItem>
                )
              ) : null}

              <DropdownMenuItem onSelect={() => setFindOpen(true)}>
                <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <span className="flex-1">页内查找</span>
                <kbd className="text-[10px] font-mono text-[var(--ink-muted)]">Ctrl+F</kbd>
              </DropdownMenuItem>

              {annotations.length > 0 ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setSqueezeMode((v) => !v);
                    setMarkPopover(null);
                    setSelectionPopup(null);
                  }}
                >
                  <Quote className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                  <span className="flex-1">
                    {squeezeMode ? "返回全文视图" : `只看摘录 (${annotations.length})`}
                  </span>
                </DropdownMenuItem>
              ) : null}

              <DropdownMenuItem
                onSelect={() => {
                  setSqueezeMode(false);
                  setManualViewMode(renderMode === "markdown" ? "raw" : "markdown");
                }}
              >
                {renderMode === "markdown" ? (
                  <Code2 className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                ) : (
                  <BookOpenText className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                )}
                <span className="flex-1">
                  {renderMode === "markdown" ? "原文偏移视图" : "切回排版视图"}
                </span>
              </DropdownMenuItem>

              {canExtractChapter ? (
                <DropdownMenuItem
                  disabled={!activeSectionSlice.content.trim()}
                  onSelect={() => void handleGenerateGraph(activeSectionSlice.chapterIndex)}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="flex-1 truncate" title={activeSectionSlice.title}>
                    仅提取当前章节
                  </span>
                </DropdownMenuItem>
              ) : null}

              <DropdownMenuSeparator />
            </>
          ) : null}

          {!editingContent ? (
            <>
              {versionOptions.length > 1 && onVersionChange ? (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger disabled={busyAction}>
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <History className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                      <span>版本历史</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                      {selectedVersion ? `v${selectedVersion.version_number}` : ""}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-60 max-h-64 overflow-y-auto">
                    <DropdownMenuLabel>切换文档版本</DropdownMenuLabel>
                    {versionOptions.map((opt) => {
                      const active = opt.value === activeVersionId;
                      return (
                        <DropdownMenuItem
                          key={opt.value}
                          onSelect={() => onVersionChange(opt.value)}
                        >
                          <Check
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              active ? "text-[var(--accent)] opacity-100" : "opacity-0",
                            )}
                          />
                          <span className="truncate tabular-nums text-xs">{opt.label}</span>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              ) : selectedVersion ? (
                <DropdownMenuLabel className="tabular-nums">
                  当前版本 · v{selectedVersion.version_number}
                </DropdownMenuLabel>
              ) : null}

              {canDownload && !pdfMode && !historical ? (
                <DropdownMenuItem
                  disabled={busyAction}
                  onSelect={() => void handleReparseVersion()}
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0", busyAction && "animate-spin")}
                  />
                  <span className="flex-1">从原件重新解析</span>
                </DropdownMenuItem>
              ) : null}

              {version ? (
                <DropdownMenuItem
                  disabled={busyAction}
                  title={indexSummary ? `${indexSummary.description} 点击重建索引。` : "索引状态待核对，点击重试"}
                  onSelect={() => void handleRebuildIndex()}
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0", busyAction && "animate-spin")}
                  />
                  <span className="flex-1 truncate">
                    {indexSummary ? `${indexSummary.label} · 重建索引` : "核对 / 重建检索索引"}
                  </span>
                </DropdownMenuItem>
              ) : null}

              {(version && (text || editingContent)) || canDownload ? <DropdownMenuSeparator /> : null}
            </>
          ) : null}

          {version && (text || editingContent) ? (
            <DropdownMenuItem onSelect={exportBody}>
              <FileDown className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              <span className="flex-1">
                {editingContent ? "导出当前草稿 (.md)" : "导出当前版本正文 (.md)"}
              </span>
            </DropdownMenuItem>
          ) : null}

          {canDownload ? (
            <DropdownMenuItem disabled={busyAction} onSelect={() => void handleDownload()}>
              <Download className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
              <span className="flex-1">下载本地原件</span>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {headerExtraActions}

      {onClose ? (
        <SimpleTooltip label="收起原文栏">
          <Button
            size="icon"
            variant="ghost"
            aria-label="收起原文栏"
            onClick={onClose}
            className="h-7 w-7"
          >
            <X className="h-4 w-4" />
          </Button>
        </SimpleTooltip>
      ) : null}
    </>
  );

  const showSectionStrip =
    !hideSectionStrip &&
    !tocOpen &&
    !pdfMode &&
    !editingContent &&
    !squeezeMode &&
    sections.length > 0 &&
    Boolean(activeSectionSlice.title);

  return (
    <section
      aria-label="原文阅读"
      data-reader-editing={editingContent || undefined}
      className={cn(
        "flex flex-col flex-1 h-full min-h-0 overflow-hidden bg-[var(--bg-surface)] transition-colors duration-200",
        compactHeader && "@container/reader",
        readerPaper === "sepia" && "v2-paper-sepia",
        readerPaper === "bamboo" && "v2-paper-bamboo",
      )}
    >
      {/* Unified Frameless Desktop Page Header (primary reader) OR Compact Split Header (embedded/compare) */}
      {showPageHeader ? (
        <DesktopPageHeader
          title={displayTitle}
          backTo="/sources"
          breadcrumbs={
            compactBreadcrumbs
              ? undefined
              : [
                  { label: "资料", to: "/sources" },
                  { label: displayTitle },
                ]
          }
          className={compactHeader ? splitHeaderClass : undefined}
          leading={headerLeading}
          topLevel={topLevel}
          scrolled={headerScrolled}
          borderless={showSectionStrip}
          onTitleCommit={async (nextTitle) => {
            try {
              await api.updateSource(sourceId, { title: nextTitle });
              invalidateWorkspace();
              void refetchDetail();
              pushToast({ kind: "success", title: `已更新标题为「${nextTitle}」` });
            } catch (err) {
              pushToast({
                kind: "error",
                title: "修改标题失败",
                description: errorMessage(err, "请稍后重试"),
              });
              throw err;
            }
          }}
          actions={headerActions}
        />
      ) : (
        <div
          data-tauri-drag-region={topLevel ? "" : undefined}
          data-scrolled={headerScrolled ? "true" : undefined}
          className={cn(
            "v2-embedded-reader-header relative z-30 h-12 flex items-center justify-between gap-2 shrink-0 overflow-visible transition-colors",
            topLevel ? "v2-header-safe" : "px-4",
            compactHeader && splitHeaderClass,
            headerScrolled && "v2-backdrop-blur",
            headerScrolled && !showSectionStrip && "border-b border-[var(--border-default)]",
          )}
          style={{
            ...(topLevel
              ? {
                  paddingLeft: "max(1rem, var(--win-controls-inset-left, 0px))",
                  paddingRight: "max(1rem, var(--win-controls-inset-right, 0px))",
                }
              : undefined),
            backgroundColor: headerScrolled
              ? "color-mix(in srgb, var(--bg-surface) 84%, transparent)"
              : undefined,
          }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {headerLeading}
            <h2
              className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate"
              title={displayTitle}
            >
              {displayTitle}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">{headerActions}</div>
        </div>
      )}

      {/* Ultra-fine Reading Progress Hairline */}
      <div
        ref={progressWrapRef}
        role="progressbar"
        aria-label="阅读进度"
        aria-valuenow={0}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-0.5 w-full bg-transparent shrink-0 overflow-hidden"
      >
        <div
          ref={progressBarRef}
          className="h-full bg-[var(--accent)] transition-all duration-150 ease-out"
          style={{ width: "0%" }}
        />
      </div>

      {/* Explicit Historical / Missing Citation Version Banner */}
      {versionState.requestedMissing ? (
        <div
          role="status"
          aria-label="引用版本不可用"
          className="mx-4 sm:mx-6 mt-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--warn-soft)] border border-[var(--warn)]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-primary)] shrink-0"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertCircle className="h-3.5 w-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />
            <span className="truncate">
              原引用版本不可用，未替换正文或引用位置。
            </span>
          </span>
          {versionState.latestVersionId && onVersionChange ? (
            <button
              type="button"
              onClick={() => onVersionChange(versionState.latestVersionId)}
              className="text-[var(--accent)] font-medium hover:underline shrink-0"
            >
              确认查看当前版本
            </button>
          ) : null}
        </div>
      ) : versionState.isHistorical && selectedVersion ? (
        <div
          role="status"
          aria-label="历史版本阅读提示"
          className="mx-4 sm:mx-6 mt-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)] shrink-0"
        >
          <span className="truncate tabular-nums">
            当前阅读：旧版 · 第 {selectedVersion.version_number} 版
            {selectedVersion.captured_at ? ` · ${formatDate(selectedVersion.captured_at)}` : ""}（只读）
          </span>
          {versionState.latestVersionId && onVersionChange ? (
            <button
              type="button"
              onClick={() => onVersionChange(versionState.latestVersionId)}
              className="text-[var(--accent)] font-medium hover:underline shrink-0"
            >
              切回最新版
              {versionState.latestVersion ? `（第 ${versionState.latestVersion.version_number} 版）` : ""}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Citation Locator Strip */}
      {hasLocator && !pdfMode && !versionState.requestedMissing ? (
        <div
          role="status"
          className="mx-4 sm:mx-6 mt-1.5 px-3.5 py-1.5 rounded-full bg-[var(--accent-soft)] flex items-center justify-between gap-2 text-xs text-[var(--accent)] shrink-0"
        >
          <span className="truncate">
            {locatorLoading
              ? "正在定位原文引用…"
              : renderMode === "markdown" && citeMatchState === "markdown"
                  ? "已定位原文对应段落"
                  : renderMode === "raw" && activeRange
                    ? "已定位至精确字符偏移视图"
                    : "已打开对应资料"}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            {renderMode === "raw" ? (
              <button
                type="button"
                onClick={() => setManualViewMode("markdown")}
                className="underline underline-offset-2"
              >
                切回排版
              </button>
            ) : activeRange ? (
              <button
                type="button"
                onClick={() => setManualViewMode("raw")}
                className="underline underline-offset-2"
              >
                精确偏移
              </button>
            ) : null}
            {onClearLocator ? (
              <button
                type="button"
                onClick={onClearLocator}
                className="underline underline-offset-2"
              >
                清除
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Single-Line Current Section Strip when TOC is collapsed (opaque paper at rest, crisp frosted edge on scroll) */}
      {showSectionStrip ? (
        <div
          aria-label="当前所在章节"
          data-scrolled={headerScrolled ? "true" : undefined}
          style={{
            backgroundColor: headerScrolled
              ? "color-mix(in srgb, var(--bg-surface) 96%, transparent)"
              : undefined,
          }}
          className={cn(
            "relative z-20 min-h-8 h-8 px-5 bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0 transition-colors",
            headerScrolled && "v2-backdrop-blur border-b border-[var(--border-default)]",
          )}
        >
          {onOpenTocIsland ? (
            <button
              type="button"
              onClick={onOpenTocIsland}
              title={`当前章节：${activeSectionSlice.title}（点击展开目录）`}
              className="group flex items-center gap-1.5 min-w-0 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <List className="h-3.5 w-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent)] shrink-0 transition-colors" aria-hidden="true" />
              <span className="text-[11px] text-[var(--ink-muted)] shrink-0">当前章节</span>
              <span className="font-medium truncate">{activeSectionSlice.title}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 text-xs text-[var(--ink-secondary)]">
              <List className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
              <span className="text-[11px] text-[var(--ink-muted)] shrink-0">当前章节</span>
              <span className="font-medium truncate">{activeSectionSlice.title}</span>
            </div>
          )}
          <div className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--ink-muted)] tabular-nums">
            {sections.length > 1 && activeSectionSlice.index >= 0 ? (
              <span>
                {activeSectionSlice.index + 1} / {sections.length}
              </span>
            ) : null}
            {onOpenTocIsland ? (
              <button
                type="button"
                onClick={onOpenTocIsland}
                className="text-[var(--accent)] hover:underline font-medium"
              >
                展开目录
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Content Stage: Native PDF Original OR Borderless Smart Typeset Canvas */}
      {pdfMode && activeVersionId ? (
        <ErrorBoundary
          variant="panel"
          title="原件 PDF 阅读器渲染异常"
          resetKey={`${sourceId}:${activeVersionId}`}
          onClosePanel={() => setPdfMode(false)}
        >
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-xs text-[var(--ink-muted)] p-8">
                正在加载原件 PDF 阅读器…
              </div>
            }
          >
            <LazyPdfOriginalViewer
              sourceId={sourceId}
              versionId={activeVersionId}
              filename={version?.original_filename}
              sourceTitle={title}
              jumpToPageSignal={pageSignal}
              onScrolledChange={setHeaderScrolled}
              onSwitchToMarkdown={() => setPdfMode(false)}
              onAskSelection={onAskSelection}
              onSendExcerptToBoard={onSendExcerptToBoard}
            />
          </Suspense>
        </ErrorBoundary>
      ) : editingContent ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-surface)]">
          {editConflict || historical ? (
            <div role="alert" className="px-4 py-2 text-xs bg-[var(--bg-subtle)] text-[var(--ink-primary)]">
              资料版本已变化，草稿保留在编辑器中。请先导出草稿，再取消编辑并核对最新版。
              <Button size="sm" variant="ghost" onClick={exportBody}>导出草稿</Button>
            </div>
          ) : null}
          {/* Compact Markdown Formatting Bar */}
          <div className="px-4 sm:px-6 py-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: "h2", label: "H2" },
                  { id: "h3", label: "H3" },
                  { id: "bold", label: "加粗" },
                  { id: "italic", label: "斜体" },
                  { id: "code", label: "代码" },
                  { id: "quote", label: "引用" },
                  { id: "bullet", label: "列表" },
                  { id: "todo", label: "任务" },
                  { id: "table", label: "表格" },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={savingContent}
                  onClick={() => applyDocEditAction(btn.id)}
                  className="h-7 px-2 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden md:inline text-[11px] text-[var(--ink-muted)]">
                Ctrl+S 保存修改
              </span>
              <button
                type="button"
                onClick={() => setEditSplitPreview((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-medium transition-colors",
                  editSplitPreview
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]",
                )}
              >
                <Columns2 className="h-3.5 w-3.5" />
                分栏预览
              </button>
            </div>
          </div>

          <div
            data-split={editSplitPreview ? "true" : "false"}
            className="flex-1 min-h-0 v2-doc-edit-grid overflow-hidden"
          >
            <textarea
              ref={editTextareaRef}
              readOnly={savingContent}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                  e.preventDefault();
                  void handleSaveEditedContent();
                } else if (e.key === "Escape" && !savingContent && !editConflict && !historical) {
                  e.preventDefault();
                  setEditBase(null);
                }
              }}
              spellCheck={false}
              aria-label="编辑资料 Markdown 正文"
              className="w-full h-full min-h-0 p-6 sm:p-8 bg-[var(--bg-surface)] text-sm font-mono leading-relaxed text-[var(--ink-primary)] focus:outline-none resize-none overflow-y-auto"
            />
            {editSplitPreview ? (
              <div className="min-h-0 overflow-y-auto px-6 sm:px-8 py-6 bg-[var(--bg-canvas)]">
                <div
                  style={
                    {
                      "--doc-font-size": `${readerFontSize}px`,
                      "--doc-line-height": String(readerLineHeight),
                    } as CSSProperties
                  }
                  className={cn("max-w-3xl mx-auto", readerFontClass(readerFont))}
                >
                  <MarkdownView
                    content={editDraft}
                    sourceUrl={
                      detail?.source_name && /^https?:\/\//i.test(detail.source_name)
                        ? detail.source_name
                        : null
                    }
                    headingStyle={readerHeadingStyle}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div
          ref={readerStageRef}
          className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden"
        >
          {stampOverlayOpen ? (
            <div className="v2-reader-stamp-overlay" aria-live="polite">
              <div className="v2-reader-stamp-seal">
                <span className="v2-reader-stamp-bloom" aria-hidden="true" />
                <div className="relative z-10 flex flex-col items-center gap-1">
                  <Stamp className="h-6 w-6" />
                  <span className="text-base font-bold tracking-widest">已读落印</span>
                  <span className="text-[11px] opacity-80">EX LIBRIS · 脉络藏书</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Post-Stamp Ex-Libris Reflection Bar (auto-appears on finish or when clicking 已落印) */}
          {reflectionCardOpen && currentExLibris ? (
            <div
              role="region"
              aria-label="藏书票读后感"
              data-glass-container="true"
              onMouseEnter={() => setReflectionInteracting(true)}
              style={{ width: "min(560px, calc(100% - 2rem))" }}
              className="v2-glass-surface v2-spotlight-enter absolute bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-2xl p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-6 w-6 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] inline-flex items-center justify-center shrink-0">
                    <Stamp className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                    已收入藏书票印册 · {formatDate(currentExLibris.stampedAt)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate("/report#exlibris")}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    查看印册
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      removeExLibris(sourceId);
                      setReflectionCardOpen(false);
                      pushToast({ kind: "info", title: "已撤销该资料的落印状态" });
                    }}
                    className="text-xs text-[var(--ink-muted)] hover:text-[var(--danger)] px-1"
                  >
                    撤销
                  </button>
                  <button
                    type="button"
                    aria-label="关闭藏书票栏"
                    onClick={() => setReflectionCardOpen(false)}
                    className="h-6 w-6 rounded-md inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateExLibrisReflection(sourceId, reflectionDraft);
                  setReflectionCardOpen(false);
                  pushToast({
                    kind: "success",
                    title: "已保存藏书票一句话读后感",
                    action: { label: "前往印册", onClick: () => navigate("/report#exlibris") },
                  });
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={reflectionDraft}
                  onFocus={() => setReflectionInteracting(true)}
                  onChange={(e) => {
                    setReflectionInteracting(true);
                    setReflectionDraft(e.target.value);
                  }}
                  maxLength={140}
                  placeholder="顺手写一句核心收获或读后感（将印在你的藏书票卡片上，可留空）…"
                  className="flex-1 min-w-0 h-8 px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <Button size="sm" variant="primary" type="submit" className="h-8 px-3 text-xs shrink-0">
                  保存感言
                </Button>
              </form>
            </div>
          ) : null}
          <InPageFindBar
            open={findOpen}
            query={findQuery}
            matchCount={findMatchCount}
            activeIndex={findActiveIndex}
            placeholder="在当前资料中查找…"
            onQueryChange={(next) => {
              setFindQuery(next);
              setFindActiveIndex(0);
            }}
            onPrev={() =>
              setFindActiveIndex((idx) =>
                findMatchCount > 0 ? (idx - 1 + findMatchCount) % findMatchCount : 0,
              )
            }
            onNext={() =>
              setFindActiveIndex((idx) => (findMatchCount > 0 ? (idx + 1) % findMatchCount : 0))
            }
            onClose={() => {
              setFindOpen(false);
              setFindQuery("");
            }}
          />
          <ContentWidthHandles
            containerRef={readerStageRef}
            scrollportRef={scrollWrapRef}
            storageKey={READER_CONTENT_WIDTH_KEY}
            disabled={detailLoading || contentLoading || !text}
            minWidth={520}
            edgeBudget={96}
            defaultMin={readerWidth === "compact" ? 620 : readerWidth === "wide" ? 920 : 740}
            defaultMax={readerWidth === "auto" ? 1040 : readerWidth === "wide" ? 960 : 860}
            defaultRatio={readerWidth === "auto" ? 0.74 : 0.66}
            handleGap={20}
            safeEdge={16}
          />
          {!pdfMode && !editingContent && !squeezeMode && annotations.length > 0 && text.length > 0 ? (
            <FrostedPageSpine
              annotations={annotations}
              textLength={text.length}
              onJumpToHighlight={handleJumpToHighlight}
              className={zenMode ? "right-4" : undefined}
            />
          ) : null}
          <div
            ref={scrollWrapRef}
            data-reader-scroll=""
            data-width-scrollport="true"
            onScroll={handleScroll}
            onMouseUp={handleSelectionCheck}
            onKeyUp={handleSelectionCheck}
            onClick={(e) => {
              if (squeezeMode) return;
              const mark = (e.target as HTMLElement | null)?.closest<HTMLElement>("mark[data-v2-hl]");
              if (mark?.dataset.v2Hl) {
                const container = scrollWrapRef.current;
                if (container) {
                  const rect = mark.getBoundingClientRect();
                  const wrapRect = container.getBoundingClientRect();
                  const anchor: AnchorMetrics = {
                    top: rect.top - wrapRect.top + container.scrollTop,
                    bottom: rect.bottom - wrapRect.top + container.scrollTop,
                    centerX: rect.left - wrapRect.left + rect.width / 2,
                  };
                  const pos = computeClampedPopoverPosition({
                    anchor,
                    containerWidth: container.clientWidth || wrapRect.width,
                    containerHeight: container.clientHeight || wrapRect.height,
                    scrollTop: container.scrollTop,
                    popoverWidth: markPopoverRef.current?.offsetWidth || 288,
                    popoverHeight: markPopoverRef.current?.offsetHeight || 176,
                    preferredPlacement: "below",
                  });
                  setMarkPopover({
                    id: mark.dataset.v2Hl,
                    anchor,
                    top: pos.top,
                    left: pos.left,
                    placement: pos.placement,
                  });
                }
              } else if (!(e.target as HTMLElement | null)?.closest("[data-mark-popover]")) {
                setMarkPopover(null);
              }
            }}
            className="flex-1 min-w-0 overflow-y-auto px-6 sm:px-12 lg:px-16 py-8 relative kn-width-scrollport"
          >
          {/* Click Highlight Popover: Edit Note, Change Color/Style, Open Notes Island or Ask */}
          {!squeezeMode && markPopover ? (() => {
            const activeItem = annotations.find((a) => a.id === markPopover.id);
            if (!activeItem) return null;
            const curStyle = getAnnotationStyle(extensionsById, activeItem.id);
            return (
              <div
                ref={markPopoverRef}
                data-mark-popover="true"
                data-glass-container="true"
                data-placement={markPopover.placement}
                style={{
                  top: `${markPopover.top}px`,
                  left: `${markPopover.left}px`,
                  maxWidth: "calc(100% - 24px)",
                }}
                className="v2-glass-surface absolute z-30 w-72 rounded-2xl p-3 space-y-2.5 v2-spotlight-enter"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {HIGHLIGHT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`改为${c.label}`}
                        onClick={() => updateColor(sourceId, activeVersionId, activeItem.id, c.id)}
                        className={cn(
                          "h-4 w-4 rounded-full transition-transform",
                          activeItem.color === c.id
                            ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                            : "opacity-65 hover:opacity-100",
                        )}
                        style={{ backgroundColor: c.swatch }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {HIGHLIGHT_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnnotationStyle(activeItem.id, opt.id)}
                        className={cn(
                          "px-1.5 h-5 rounded text-[11px] transition-colors",
                          curStyle === opt.id
                            ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                            : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="删除划线批注"
                      onClick={() => {
                        void deleteAnnotationWithUndo({
                          id: activeItem.id,
                          sourceId,
                          versionId: activeVersionId,
                        }).then((removed) => {
                          if (removed) setMarkPopover(null);
                        });
                      }}
                      className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={activeItem.note}
                  onChange={(e) => updateNote(sourceId, activeVersionId, activeItem.id, e.target.value)}
                  placeholder="补充划线批注、#标签# 或 [[source:id|标题]]…"
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:bg-[var(--bg-surface)] focus:outline-none resize-none"
                />

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMarkPopover(null);
                      onOpenNotesIsland?.(activeItem.id);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 h-7 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--ink-primary)] transition-colors"
                  >
                    <StickyNote className="h-3.5 w-3.5 text-[var(--warm)]" />
                    随记串联
                  </button>
                  {onAskSelection ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMarkPopover(null);
                        onAskSelection(activeItem.quote, activeVersionId, activeItem.charStart);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 h-7 rounded-xl bg-[var(--accent-soft)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--accent)] transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      伴读解释
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })() : null}

          {/* Floating Glass Selection Bar (strictly viewport-clamped) */}
          {!squeezeMode && selectionPopup ? (
            <div
              ref={selectionBarRef}
              role="toolbar"
              aria-label="划词划线工具条"
              data-glass-container="true"
              data-placement={selectionPopup.placement}
              onMouseDown={(e) => {
                // Keep text selection alive unless initiating drag on the excerpt drag handle
                if (!(e.target as HTMLElement | null)?.closest('[draggable="true"]')) {
                  e.preventDefault();
                }
              }}
              style={{
                top: `${selectionPopup.top}px`,
                left: `${selectionPopup.left}px`,
                maxWidth: "calc(100% - 24px)",
              }}
              className="v2-glass-surface absolute z-30 flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-full v2-spotlight-enter"
            >
              {/* 4 Colors */}
              <div className="flex items-center gap-1 pr-1.5 border-r border-[var(--border-default)]">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`用${c.label}划线`}
                    title={`用${c.label}划线`}
                    onClick={() => handleHighlightSelection(c.id, false)}
                    className="h-4 w-4 rounded-full hover:scale-110 transition-transform"
                    style={{ backgroundColor: c.swatch }}
                  />
                ))}
              </div>

              {/* 4 Highlight Styles (Highlight / Solid / Wavy / Dashed) */}
              <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--border-default)]">
                {HIGHLIGHT_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    onClick={() => {
                      setActiveStyle(opt.id);
                      handleHighlightSelection("amber", false, opt.id);
                    }}
                    className={cn(
                      "px-1.5 h-6 rounded-full text-[11px] transition-colors whitespace-nowrap",
                      activeStyle === opt.id
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>

              {/* Drag-to-Board / Notes Handle + Click Fallback */}
              <button
                type="button"
                draggable
                data-excerpt-drag="true"
                onDragStart={handleSelectionDragStart}
                onClick={() => {
                  if (onSendExcerptToBoard) {
                    const quote = selectionPopup.text.trim();
                    const { charStart, charEnd } = computeOffsets(quote);
                    onSendExcerptToBoard({
                      sourceId,
                      versionId: activeVersionId,
                      sourceTitle: title,
                      quote,
                      charStart,
                      charEnd,
                    });
                    window.getSelection()?.removeAllRanges();
                    setSelectionPopup(null);
                    setActiveSelectionText("");
                  } else {
                    handleHighlightSelection("sky", true);
                  }
                }}
                title={
                  onSendExcerptToBoard
                    ? "点击或拖动到右侧线索白板生成带原文定位的摘录卡"
                    : "拖动到随记串联岛，或点击直接收入随记"
                }
                className="inline-flex items-center gap-1 px-2 h-6 rounded-full text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap cursor-grab"
              >
                <GripVertical className="h-3 w-3 text-[var(--ink-muted)]" />
                <span>{onSendExcerptToBoard ? "摘录到白板" : "拖入随记"}</span>
              </button>

              {onAskSelection ? (
                <button
                  type="button"
                  onClick={() => {
                    const q = activeSelectionText || selectionPopup.text;
                    window.getSelection()?.removeAllRanges();
                    setSelectionPopup(null);
                    setActiveSelectionText("");
                    onAskSelection(q, activeVersionId,
                      selectedQuoteStart(text, q, selectionPopup.before, selectionPopup.after));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium whitespace-nowrap"
                >
                  <Sparkles className="h-3 w-3" />
                  问伴读
                </button>
              ) : null}

              <button
                type="button"
                aria-label="复制选区"
                onClick={() => {
                  void copyPlainText(selectionPopup.text).then((ok) => {
                    if (ok) pushToast({ kind: "success", title: "已复制所选摘录" });
                  });
                  window.getSelection()?.removeAllRanges();
                  setSelectionPopup(null);
                  setActiveSelectionText("");
                }}
                className="h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <Copy className="h-3 w-3" />
              </button>
            </div>
          ) : null}

          {detailLoading || contentLoading ? (
            <DocumentSkeleton />
          ) : versionState.requestedMissing || (contentData && !version) ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5" />}
              title="无法显示引用版本"
              description="请检查原资料的版本记录。切换版本后将清除这条引用的定位。"
            />
          ) : detailError || contentError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5 text-[var(--danger)]" />}
              title="原文加载失败"
              description={errorMessage(contentErr || detailErr, "该资料可能已被移除，或暂时无法读取该版本正文。")}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void refetchDetail();
                      if (activeVersionId) void refetchContent();
                    }}
                  >
                    重试
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => navigate("/sources")}>
                    返回资料库
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => navigate("/")}>
                    回到首页
                  </Button>
                </div>
              }
            />
          ) : !text ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="当前版本没有可提取的纯文本"
              description={
                isPdfSource && canDownload
                  ? "此 PDF 可能是扫描件，可以点击上方「原件 PDF」直接保真阅读。"
                  : version?.parse_error || "文件尚未解析完成或不支持纯文本提取。"
              }
              action={
                isPdfSource && canDownload ? (
                  <Button size="sm" variant="primary" onClick={() => setPdfMode(true)}>
                    打开原件 PDF
                  </Button>
                ) : undefined
              }
            />
          ) : squeezeMode && annotations.length > 0 ? (
            <div
              style={{
                maxWidth: "var(--kn-content-width, 740px)",
              }}
              className="mx-auto w-full"
            >
              <HighlightSqueezeView
                title={title}
                annotations={annotations}
                onJumpToFullText={(id) => {
                  pendingJumpHighlightIdRef.current = id;
                  setSqueezeMode(false);
                }}
                onExitSqueeze={() => setSqueezeMode(false)}
                onExportMarkdown={handleExportAnnotations}
                onUpdateNote={(id, note) => updateNote(sourceId, activeVersionId, id, note)}
                onUpdateColor={(id, color) => updateColor(sourceId, activeVersionId, id, color)}
                onRemove={(id) => {
                  void deleteAnnotationWithUndo({
                    id,
                    sourceId,
                    versionId: activeVersionId,
                  });
                }}
                onAskSelection={onAskSelection}
              />
            </div>
          ) : (
            <MemoizedDocumentBody
              bodyRef={bodyRef}
              docContentKey={docContentKey}
              sourceId={sourceId}
              versionId={activeVersionId}
              content={text}
              viewMode={renderMode}
              headingStyle={readerHeadingStyle}
              readerFont={readerFont}
              readerFontSize={readerFontSize}
              readerLineHeight={readerLineHeight}
              sourceUrl={resolvedSourceUrl}
              imageSourceContext={imageSourceContext}
              offsets={offsets}
              rawActiveRange={rawActiveRange}
              rawLocatorKey={rawLocatorKey}
              rawLocatorNonce={rawLocatorNonce}
              onPinImageToBoard={handlePinImageToBoard}
              onObjectClick={handleObjectClick}
              onRendered={handleMarkdownRendered}
            />
          )}
          </div>
        </div>
      )}
    </section>
  );
}
