import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type OnConnectEnd,
  type OnConnectStart,
  type OnSelectionChangeParams,
} from "@xyflow/react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  Eraser,
  Group,
  Highlighter,
  Layers,
  Lock,
  Magnet,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Network,
  Palette,
  PanelRightOpen,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Spline,
  Trash2,
  Ungroup,
  Unlock,
  X,
} from "lucide-react";
import { api } from "../../../api";
import type { GraphNode } from "../../../types";
import { MarkdownImage, MarkdownView } from "../../components/markdown/MarkdownView";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import {
  cleanKnowledgeNodePreview,
  DRAWING_INK_PALETTE,
  exportBoardToStructuredMarkdown,
  extractCardTags,
  extractImageFromHtml,
  extractStandaloneUrl,
  findContainingGroup,
  NEXUS_CONCEPT_MIME,
  NEXUS_IMAGE_MIME,
  resolveStickyCardSurface,
  selectCuratedKnowledgeIds,
  toAbsolutePoint,
  toRelativePoint,
  type AlignKind,
  type BoardCanvasBg,
  type BoardCanvasTint,
  type BoardViewMode,
  type BoxItem,
  type DroppedConceptPayload,
  type DroppedImagePayload,
} from "../../lib/boardOverlayUtils";
import { cn } from "../../lib/cn";
import { nodeTypeLabel, relationTypeLabel } from "../../lib/format";
import { motionDuration, prefersReducedMotion } from "../../lib/motion";
import type { BoardPosterNode, RenderedPoster } from "../../lib/posterExport";
import {
  CARD_COLOR_PALETTE,
  CLUE_EDGE_PRESETS,
  EMPTY_BOARD_OVERLAY,
  useBoardStore,
  type BoardPinnedNote,
  type BoardSourceAnchor,
} from "../../stores/boardStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import { NEXUS_SELECTION_MIME, type DroppedSelectionPayload } from "../workspace/NotesConnectIsland";
import { BoardDrawingLayer, type DrawingToolMode } from "./BoardDrawingLayer";
import {
  BoardSnapGuides,
  computeSmartSnap,
  type SnapBox,
  type SnapGuideLine,
} from "./BoardSnapGuides";
import { BoardToolDock } from "./BoardToolDock";
import {
  BoardDividerNode,
  BoardGroupNode,
  BoardStackNode,
  KnowledgeCardNode,
  SpatialCardNode,
  type BoardDividerNodeData,
  type BoardStackNodeData,
  type GroupNodeData,
  type KnowledgeCardNodeData,
  type NodeSemanticKind,
  type NodeVisualSpec,
  type SpatialCardNodeData,
} from "./SpatialBoardNodes";
import "../../styles/knowledge.css";

export type NormalizedEdge = {
  id: string;
  from: string;
  to: string;
  relationType: string;
  directed: boolean;
  status: "pending" | "confirmed" | "rejected" | "unmarked";
  reviewable: boolean;
  evidence: Array<{ quote: string; start?: number | null; end?: number | null }>;
  auditReason?: string;
  mention?: boolean;
};

export type PendingBoardExcerpt = {
  nonce: number;
  anchor: BoardSourceAnchor;
  color?: string;
  imageUrl?: string;
  imageAlt?: string;
};

type ElkLayoutResult = {
  children?: Array<{ id: string; x?: number; y?: number; height?: number }>;
};

type ElkLayoutEngine = {
  layout: (graph: Record<string, unknown>) => Promise<ElkLayoutResult>;
};

type ElkApiConstructor = new (options: {
  algorithms?: string[];
  workerFactory?: () => Worker;
}) => ElkLayoutEngine & { terminateWorker?: () => void };

const ELK_USED_ALGORITHMS = ["layered", "rectpacking"];

let elkInstancePromise: Promise<ElkLayoutEngine> | null = null;

async function getLazyElk(): Promise<ElkLayoutEngine> {
  if (!elkInstancePromise) {
    const current: Promise<ElkLayoutEngine> = import("elkjs/lib/elk-api.js")
      .then((mod) => {
        if (typeof Worker === "undefined") {
          throw new Error("Web Worker unavailable for ELK layout");
        }
        const rawDefault = mod.default as unknown;
        const ElkCtor = (
          typeof rawDefault === "function"
            ? rawDefault
            : (rawDefault as { default?: unknown } | null)?.default
        ) as ElkApiConstructor | undefined;
        if (typeof ElkCtor !== "function") {
          throw new Error("ELK layout API constructor unavailable");
        }

        let failure: Error | null = null;
        let idle: ReturnType<typeof setTimeout> | undefined;
        const pending = new Set<(error: Error) => void>();
        const worker = new Worker(new URL("elkjs/lib/elk-worker.min.js", import.meta.url));
        function stop(message: string) {
          if (failure) return;
          failure = new Error(message);
          if (elkInstancePromise === current) elkInstancePromise = null;
          clearTimeout(idle);
          worker.terminate();
          for (const reject of pending) reject(failure);
          pending.clear();
        }
        worker.onerror = (event) => stop(event.message || "ELK layout worker failed to load");
        worker.onmessageerror = () => stop("ELK layout worker message error");
        const engine = new ElkCtor({
          algorithms: ELK_USED_ALGORITHMS,
          workerFactory: () => worker,
        });
        return {
          layout(graph: Record<string, unknown>) {
            if (failure) return Promise.reject(failure);
            clearTimeout(idle);
            return new Promise<ElkLayoutResult>((resolve, reject) => {
              const timeout = setTimeout(() => stop("ELK layout timed out"), 30_000);
              const abort = (error: Error) => { clearTimeout(timeout); reject(error); };
              pending.add(abort);
              const finish = () => {
                clearTimeout(timeout);
                pending.delete(abort);
                if (!failure && pending.size === 0) {
                  idle = setTimeout(() => stop("ELK worker idle"), 60_000);
                }
              };
              Promise.resolve().then(() => engine.layout(graph)).then(
                (result) => { finish(); resolve(result); },
                (error: unknown) => { finish(); reject(error); },
              );
            });
          },
        };
      })
      .catch((err) => {
        if (elkInstancePromise === current) elkInstancePromise = null;
        throw err;
      });
    elkInstancePromise = current;
  }
  return elkInstancePromise;
}

const NODE_TYPES = {
  boardGroup: BoardGroupNode,
  knowledgeCard: KnowledgeCardNode,
  spatialCard: SpatialCardNode,
  boardStack: BoardStackNode,
  boardDivider: BoardDividerNode,
};

const LazyPosterPreviewDialog = lazy(() =>
  import("../../components/desktop/PosterPreviewDialog").then((m) => ({
    default: m.PosterPreviewDialog,
  })),
);

const RF_FIT_VIEW_OPTIONS = { padding: 0.22 };
const RF_PAN_ON_DRAG: number[] = [1, 2];
const RF_DELETE_KEYS = ["Backspace", "Delete"];
const RF_PRO_OPTIONS = { hideAttribution: true };

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  if (typeof el.closest === "function" && el.closest('[contenteditable="true"], [role="textbox"]')) {
    return true;
  }
  return false;
}

function resolveCanvasColor(raw: unknown, fallback = "#2563eb"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("var(") && typeof document !== "undefined") {
    const match = trimmed.match(/^var\(\s*(--[^,\s)]+)/);
    if (match) {
      const resolved = getComputedStyle(document.documentElement)
        .getPropertyValue(match[1])
        .trim();
      if (resolved) return resolved;
    }
    return fallback;
  }
  return trimmed;
}

function sameIdSet(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) {
    if (!b.has(id)) return false;
  }
  return true;
}

function classifyNodeType(nodeType?: string | null): NodeSemanticKind {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "question") return "question";
  if (t === "conclusion") return "conclusion";
  if (t === "method" || t === "mechanism") return "method";
  if (t === "case" || t === "example" || t === "evidence") return "case";
  if (t === "formula") return "formula";
  if (t === "source") return "source";
  return "concept";
}

function semanticDisplayLabel(nodeType?: string | null): string {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "mechanism") return "机制";
  if (t === "evidence") return "证据";
  if (t === "example") return "示例";
  return nodeTypeLabel(nodeType);
}

function getNodeVisualSpec(nodeType: string | null | undefined, isDark: boolean): NodeVisualSpec {
  const kind = classifyNodeType(nodeType);
  const label = semanticDisplayLabel(nodeType);

  switch (kind) {
    case "question":
      return {
        kind,
        width: 248,
        height: 92,
        accent: "#c2622d",
        softBg: "var(--warm-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(245, 158, 11, 0.34)" : "rgba(194, 98, 45, 0.22)",
        borderRadius: 12,
        accentBar: "left",
        label,
      };
    case "conclusion":
      return {
        kind,
        width: 240,
        height: 88,
        accent: "#d97706",
        softBg: "var(--warn-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(251, 191, 36, 0.3)" : "rgba(217, 119, 6, 0.22)",
        borderRadius: 12,
        accentBar: "top",
        label,
      };
    case "method":
      return {
        kind,
        width: 230,
        height: 86,
        accent: "var(--accent)",
        softBg: "var(--accent-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(96, 165, 250, 0.3)" : "rgba(30, 86, 160, 0.2)",
        borderRadius: 12,
        accentBar: "left",
        label,
      };
    case "case":
      return {
        kind,
        width: 224,
        height: 86,
        accent: isDark ? "#c4b5fd" : "#7c3aed",
        softBg: isDark ? "rgba(167, 139, 250, 0.16)" : "rgba(124, 58, 237, 0.08)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(167, 139, 250, 0.28)" : "rgba(124, 58, 237, 0.2)",
        borderRadius: 12,
        accentBar: "left",
        label,
      };
    case "formula":
      return {
        kind,
        width: 232,
        height: 86,
        accent: isDark ? "#38bdf8" : "#0284c7",
        softBg: isDark ? "rgba(56, 189, 248, 0.16)" : "rgba(2, 132, 199, 0.08)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(56, 189, 248, 0.42)" : "rgba(2, 132, 199, 0.34)",
        borderRadius: 12,
        accentBar: "dashed",
        label,
      };
    case "source":
      return {
        kind,
        width: 222,
        height: 84,
        accent: "var(--ink-secondary)",
        softBg: "var(--bg-subtle)",
        cardBg: "var(--bg-surface)",
        borderColor: "var(--border-strong)",
        borderRadius: 12,
        accentBar: "top",
        label,
      };
    case "concept":
    default:
      return {
        kind: "concept",
        width: 224,
        height: 86,
        accent: isDark ? "#34d399" : "#0f766e",
        softBg: isDark ? "rgba(52, 211, 153, 0.14)" : "rgba(15, 118, 110, 0.09)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(52, 211, 153, 0.26)" : "rgba(15, 118, 110, 0.2)",
        borderRadius: 12,
        accentBar: "top",
        label,
      };
  }
}

function ZoomDock({
  showMinimap,
  onToggleMinimap,
  canvasBg,
  canvasTint,
  onChangeAppearance,
}: {
  showMinimap: boolean;
  onToggleMinimap: () => void;
  canvasBg: BoardCanvasBg;
  canvasTint: BoardCanvasTint;
  onChangeAppearance: (patch: { canvasBg?: BoardCanvasBg; canvasTint?: BoardCanvasTint }) => void;
}) {
  const { zoom } = useViewport();
  const { zoomTo, fitView } = useReactFlow();
  const pct = Math.round(zoom * 100);

  return (
    <div className="v2-board-zoom-dock">
      <div data-glass-container="true" className="v2-glass-bar v2-board-zoom-bar">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              title="画布纸面与氛围"
              aria-label="切换画布背景风格"
              className="h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" side="top" sideOffset={10} className="w-56 p-3 space-y-2.5 rounded-2xl">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--ink-muted)]">画布底纹</p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--glass-nested-bg)]">
                {(
                  [
                    { id: "dots", label: "点阵" },
                    { id: "grid", label: "方格" },
                    { id: "plain", label: "素纸" },
                  ] as Array<{ id: BoardCanvasBg; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAppearance({ canvasBg: opt.id })}
                    className={cn(
                      "h-6 rounded-lg text-xs transition-colors",
                      canvasBg === opt.id
                        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium shadow-xs"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[var(--ink-muted)]">空间纸色</p>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "default", label: "默认", swatch: "#f5f4f0" },
                    { id: "warm", label: "暖纸", swatch: "#faf7f0" },
                    { id: "mist", label: "雾蓝", swatch: "#f3f7fb" },
                    { id: "sage", label: "微青", swatch: "#f3f8f5" },
                  ] as Array<{ id: BoardCanvasTint; label: string; swatch: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAppearance({ canvasTint: opt.id })}
                    className={cn(
                      "flex flex-col items-center gap-1 py-1 rounded-lg border text-[10px] transition-colors",
                      canvasTint === opt.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                        : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: opt.swatch }}
                    />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <SimpleTooltip label={showMinimap ? "隐藏迷你地图 (M)" : "显示迷你地图 (M)"} side="top">
          <button
            type="button"
            aria-label="切换迷你地图"
            onClick={onToggleMinimap}
            className={cn(
              "h-6 w-6 inline-flex items-center justify-center rounded-full transition-colors",
              showMinimap
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
            )}
          >
            <MapIcon className="h-3.5 w-3.5" />
          </button>
        </SimpleTooltip>

        <input
          type="range"
          min={25}
          max={180}
          step={5}
          value={Math.min(180, Math.max(25, pct))}
          aria-label="画布缩放比例"
          onChange={(e) => {
            const next = Number(e.target.value) / 100;
            void zoomTo(next, { duration: 0 });
          }}
          className="v2-board-zoom-slider"
        />

        <SimpleTooltip label="点击复位至 100%" side="top">
          <button
            type="button"
            onClick={() => void zoomTo(1, { duration: motionDuration(220) })}
            className="min-w-10 text-center text-xs font-medium tabular-nums text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {pct}%
          </button>
        </SimpleTooltip>

        <SimpleTooltip label="适应全部内容" side="top">
          <button
            type="button"
            aria-label="适应画布"
            onClick={() => void fitView({ padding: 0.2, duration: motionDuration(260) })}
            className="h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
}

export type RelationGraphCanvasProps = {
  graphId: string;
  boardTitle?: string;
  linkedSourceId?: string;
  nodes: GraphNode[];
  edges: NormalizedEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  focusNodeId?: string | null;
  pendingExcerpt?: PendingBoardExcerpt | null;
  compact?: boolean;
  hasLinkedSource?: boolean;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onRequestAddNode?: () => void;
  onJumpToSourceAnchor?: (anchor: BoardSourceAnchor) => void;
  onHoverSourceAnchor?: (info: { anchor: BoardSourceAnchor; x: number; y: number } | null) => void;
  onInspectNodeDetails?: (nodeId: string) => void;
  onJumpNodeToSource?: (nodeId: string) => void;
};

function RelationGraphCanvasInner({
  graphId,
  boardTitle,
  linkedSourceId,
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  focusNodeId,
  pendingExcerpt,
  compact = false,
  hasLinkedSource = false,
  onSelectNode,
  onSelectEdge,
  onRequestAddNode,
  onJumpToSourceAnchor,
  onHoverSourceAnchor,
  onInspectNodeDetails,
  onJumpNodeToSource,
}: RelationGraphCanvasProps) {
  const navigate = useNavigate();
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const pushToast = useUiStore((s) => s.pushToast);
  const isDark = resolvedTheme === "dark";

  const { screenToFlowPosition, setCenter, getNodes, getEdges } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const connectingFromRef = useRef<string | null>(null);
  const lastFocusedRef = useRef<string | null>(null);
  const lastHandledExcerptNonceRef = useRef<number>(0);
  const excerptCascadeRef = useRef<number>(0);
  const onSelectNodeRef = useRef(onSelectNode);
  onSelectNodeRef.current = onSelectNode;
  const onSelectEdgeRef = useRef(onSelectEdge);
  onSelectEdgeRef.current = onSelectEdge;
  const selectedNodeIdRef = useRef(selectedNodeId);
  selectedNodeIdRef.current = selectedNodeId;
  const selectedEdgeIdRef = useRef(selectedEdgeId);
  selectedEdgeIdRef.current = selectedEdgeId;
  const onHoverSourceAnchorRef = useRef(onHoverSourceAnchor);
  onHoverSourceAnchorRef.current = onHoverSourceAnchor;

  const overlay = useBoardStore((s) => s.byGraph[graphId] ?? EMPTY_BOARD_OVERLAY);
  const history = useBoardStore((s) => s.historyByGraph[graphId]);
  const setBatchPositions = useBoardStore((s) => s.setBatchPositions);
  const resetNodePositions = useBoardStore((s) => s.resetNodePositions);
  const removeStage = useBoardStore((s) => s.removeStage);
  const addGroup = useBoardStore((s) => s.addGroup);
  const createGroupFromSelection = useBoardStore((s) => s.createGroupFromSelection);
  const updateGroup = useBoardStore((s) => s.updateGroup);
  const removeGroup = useBoardStore((s) => s.removeGroup);
  const setNodeParent = useBoardStore((s) => s.setNodeParent);
  const detachNodesFromGroup = useBoardStore((s) => s.detachNodesFromGroup);
  const updateNodeMeta = useBoardStore((s) => s.updateNodeMeta);
  const batchRecolorSelection = useBoardStore((s) => s.batchRecolorSelection);
  const adjustNodeLayer = useBoardStore((s) => s.adjustNodeLayer);
  const applyAlignment = useBoardStore((s) => s.applyAlignment);
  const deleteOverlaySelection = useBoardStore((s) => s.deleteOverlaySelection);
  const addCustomEdge = useBoardStore((s) => s.addCustomEdge);
  const updateCustomEdge = useBoardStore((s) => s.updateCustomEdge);
  const reverseCustomEdge = useBoardStore((s) => s.reverseCustomEdge);
  const removeCustomEdge = useBoardStore((s) => s.removeCustomEdge);
  const addPinnedNote = useBoardStore((s) => s.addPinnedNote);
  const spawnConnectedNote = useBoardStore((s) => s.spawnConnectedNote);
  const updatePinnedNote = useBoardStore((s) => s.updatePinnedNote);
  const removePinnedNote = useBoardStore((s) => s.removePinnedNote);
  const addStack = useBoardStore((s) => s.addStack);
  const updateStack = useBoardStore((s) => s.updateStack);
  const removeStack = useBoardStore((s) => s.removeStack);
  const attachNoteToStack = useBoardStore((s) => s.attachNoteToStack);
  const addDivider = useBoardStore((s) => s.addDivider);
  const updateDivider = useBoardStore((s) => s.updateDivider);
  const removeDivider = useBoardStore((s) => s.removeDivider);
  const setCanvasAppearance = useBoardStore((s) => s.setCanvasAppearance);
  const addStroke = useBoardStore((s) => s.addStroke);
  const removeStroke = useBoardStore((s) => s.removeStroke);
  const clearStrokes = useBoardStore((s) => s.clearStrokes);
  const hideNodes = useBoardStore((s) => s.hideNodes);
  const showNodes = useBoardStore((s) => s.showNodes);
  const showAllHiddenNodes = useBoardStore((s) => s.showAllHiddenNodes);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [layoutReady, setLayoutReady] = useState(false);
  const [isNarrowCanvas, setIsNarrowCanvas] = useState(compact);
  const [cluePresetIdx, setCluePresetIdx] = useState(0);
  const [selectedCustomEdgeId, setSelectedCustomEdgeId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [showMinimap, setShowMinimap] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [confirmAutoLayout, setConfirmAutoLayout] = useState(false);
  const [autoLayoutTrigger, setAutoLayoutTrigger] = useState(0);
  const [previewPoster, setPreviewPoster] = useState<RenderedPoster | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; alt: string } | null>(null);
  const [previewTable, setPreviewTable] = useState<BoardPinnedNote | null>(null);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [drawingActive, setDrawingActive] = useState(false);
  const [drawingTool, setDrawingTool] = useState<DrawingToolMode>("pen");
  const [drawingColor, setDrawingColor] = useState<string>(DRAWING_INK_PALETTE[0].value);
  const [drawingWidth, setDrawingWidth] = useState<number>(4);
  const [focusMode, setFocusMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatchIdx, setSearchMatchIdx] = useState(0);
  const [conceptTrayOpen, setConceptTrayOpen] = useState(false);
  const [trayQuery, setTrayQuery] = useState("");
  const [spacePanning, setSpacePanning] = useState(false);
  const [spaceGrabbing, setSpaceGrabbing] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuideLine[]>([]);
  const snappedPositionRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const laidOutSignatureRef = useRef<string | null>(null);

  const canvasBg: BoardCanvasBg = overlay.canvasBg ?? "dots";
  const canvasTint: BoardCanvasTint = overlay.canvasTint ?? "default";
  const snapToGrid = overlay.snapToGrid !== false;
  const defaultCardColor = overlay.defaultCardColor || CARD_COLOR_PALETTE[0].value;
  const strokes = overlay.strokes ?? [];
  const hiddenNodeIdSet = useMemo(() => new Set(overlay.hiddenNodeIds ?? []), [overlay.hiddenNodeIds]);

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;
  const activeCluePreset = CLUE_EDGE_PRESETS[cluePresetIdx] ?? CLUE_EDGE_PRESETS[0];

  const selectedCustomEdge = useMemo(
    () =>
      selectedCustomEdgeId
        ? overlay.customEdges.find((ce) => ce.id === selectedCustomEdgeId) ?? null
        : null,
    [overlay.customEdges, selectedCustomEdgeId],
  );

  useEffect(() => {
    setSelectedCustomEdgeId(null);
    setSelectedIds(new Set());
    setEditingNoteId(null);
    setActiveTagFilter(null);
    setDrawingActive(false);
    setFocusMode(false);
    setSearchOpen(false);
    setSearchQuery("");
    setSearchMatchIdx(0);
    setConceptTrayOpen(false);
    setTrayQuery("");
    setSpacePanning(false);
    setSpaceGrabbing(false);
    setSnapGuides([]);
    snappedPositionRef.current.clear();
    lastFocusedRef.current = null;
  }, [graphId]);

  const viewportCenterFlow = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return { x: 240, y: 180 };
    return screenToFlowPosition({
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.44,
    });
  }, [screenToFlowPosition]);

  // Handle imperative excerpt & image pulls ("摘录到白板" / "钉入白板" / 关联雷达拉入) after the canvas is mounted & ready.
  useEffect(() => {
    if (!layoutReady || !pendingExcerpt || pendingExcerpt.nonce === lastHandledExcerptNonceRef.current) {
      return;
    }
    lastHandledExcerptNonceRef.current = pendingExcerpt.nonce;
    const center = viewportCenterFlow();
    const step = excerptCascadeRef.current % 6;
    excerptCascadeRef.current += 1;
    const isImagePull = Boolean(pendingExcerpt.imageUrl);
    const width = isImagePull ? 288 : 272;
    const x = center.x - width / 2 + step * 24;
    const y = center.y - 72 + step * 28;
    const created = addPinnedNote(graphId, {
      title: isImagePull
        ? pendingExcerpt.imageAlt?.trim() || pendingExcerpt.anchor.sourceTitle
        : pendingExcerpt.anchor.sourceTitle,
      body: "",
      color: pendingExcerpt.color || (isImagePull ? "#1e56a0" : "#d97706"),
      kind: isImagePull ? "image" : "excerpt",
      width,
      x,
      y,
      ...(isImagePull
        ? { imageUrl: pendingExcerpt.imageUrl, imageAlt: pendingExcerpt.imageAlt }
        : {}),
      sourceAnchor: pendingExcerpt.anchor,
    });
    setSelectedIds(new Set([created.id]));
    window.requestAnimationFrame(() => {
      void setCenter(x + width / 2, y + 72, { zoom: 0.96, duration: motionDuration(240) });
    });
    pushToast({
      kind: "success",
      title: isImagePull
        ? "已将图片钉入白板（点击来源标签可回跳原文）"
        : "已摘录到白板（点击来源标签可随时回跳原文）",
    });
  }, [layoutReady, pendingExcerpt, graphId, addPinnedNote, viewportCenterFlow, setCenter, pushToast]);

  const selectedEdgeObj = useMemo(
    () => (selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) ?? null : null),
    [edges, selectedEdgeId],
  );

  const connectedNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (const e of edges) {
      set.add(e.from);
      set.add(e.to);
    }
    for (const ce of overlay.customEdges) {
      set.add(ce.from);
      set.add(ce.to);
    }
    return set;
  }, [edges, overlay.customEdges]);

  const focusNodeIds = useMemo(() => {
    if (selectedIds.size > 1) return null;
    if (selectedNodeId) {
      const set = new Set<string>([selectedNodeId]);
      for (const e of edges) {
        if (e.from === selectedNodeId) set.add(e.to);
        if (e.to === selectedNodeId) set.add(e.from);
      }
      for (const ce of overlay.customEdges) {
        if (ce.from === selectedNodeId) set.add(ce.to);
        if (ce.to === selectedNodeId) set.add(ce.from);
      }
      return set;
    }
    if (selectedEdgeObj) return new Set<string>([selectedEdgeObj.from, selectedEdgeObj.to]);
    return null;
  }, [edges, overlay.customEdges, selectedNodeId, selectedEdgeObj, selectedIds.size]);

  const connectedKnowledgeIds = useMemo(() => {
    const valid = new Set(nodes.map((n) => n.id));
    const set = new Set<string>();
    for (const e of edges) {
      if (e.from !== e.to && valid.has(e.from) && valid.has(e.to)) {
        set.add(e.from);
        set.add(e.to);
      }
    }
    for (const ce of overlay.customEdges) {
      if (ce.from !== ce.to) {
        if (valid.has(ce.from)) set.add(ce.from);
        if (valid.has(ce.to)) set.add(ce.to);
      }
    }
    return set;
  }, [nodes, edges, overlay.customEdges]);

  const unlinkedKnowledgeCount = Math.max(0, nodes.length - connectedKnowledgeIds.size);
  const supportsDensityModes = nodes.length > 24;
  const effectiveViewMode: BoardViewMode = useMemo(() => {
    if (overlay.viewMode) return overlay.viewMode;
    if (nodes.length > 48) return "curated";
    if (nodes.length > 20 && connectedKnowledgeIds.size >= 3 && unlinkedKnowledgeCount >= 30) {
      return "core";
    }
    return "all";
  }, [overlay.viewMode, nodes.length, connectedKnowledgeIds.size, unlinkedKnowledgeCount]);

  const curatedKnowledgeIds = useMemo(() => {
    if (effectiveViewMode !== "curated") return null;
    return selectCuratedKnowledgeIds(nodes, edges, overlay, {
      maxHubs: 24,
      extraKeepIds: [selectedNodeId, focusNodeId],
    });
  }, [effectiveViewMode, nodes, edges, overlay, selectedNodeId, focusNodeId]);

  const visibleKnowledgeNodes = useMemo(() => {
    const base = nodes.filter((n) => !hiddenNodeIdSet.has(n.id));
    if (effectiveViewMode === "curated" && curatedKnowledgeIds) {
      return base.filter((n) => curatedKnowledgeIds.has(n.id));
    }
    if (effectiveViewMode === "core" && connectedKnowledgeIds.size >= 3) {
      return base.filter(
        (n) =>
          connectedKnowledgeIds.has(n.id) ||
          n.id === selectedNodeId ||
          n.id === focusNodeId ||
          Boolean(overlay.node_meta[n.id]?.color) ||
          Boolean(overlay.node_meta[n.id]?.parentId) ||
          Boolean(overlay.pinnedKnowledgeIds?.includes(n.id)),
      );
    }
    return base;
  }, [
    nodes,
    hiddenNodeIdSet,
    effectiveViewMode,
    curatedKnowledgeIds,
    connectedKnowledgeIds,
    selectedNodeId,
    focusNodeId,
    overlay.node_meta,
    overlay.pinnedKnowledgeIds,
  ]);

  const visibleKnowledgeIdSet = useMemo(
    () => new Set(visibleKnowledgeNodes.map((n) => n.id)),
    [visibleKnowledgeNodes],
  );

  const relationCountByNodeId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of edges) {
      if (e.from === e.to) continue;
      counts.set(e.from, (counts.get(e.from) ?? 0) + 1);
      counts.set(e.to, (counts.get(e.to) ?? 0) + 1);
    }
    return counts;
  }, [edges]);

  const offBoardConcepts = useMemo(() => {
    const list = nodes.filter((n) => !visibleKnowledgeIdSet.has(n.id));
    list.sort(
      (a, b) =>
        (relationCountByNodeId.get(b.id) ?? 0) - (relationCountByNodeId.get(a.id) ?? 0) ||
        a.label.localeCompare(b.label, "zh-CN"),
    );
    return list;
  }, [nodes, visibleKnowledgeIdSet, relationCountByNodeId]);

  const filteredTrayConcepts = useMemo(() => {
    const q = trayQuery.trim().toLowerCase();
    if (!q) return offBoardConcepts.slice(0, 120);
    return offBoardConcepts
      .filter((n) => {
        const cleaned = cleanKnowledgeNodePreview(n.note).toLowerCase();
        return n.label.toLowerCase().includes(q) || cleaned.includes(q);
      })
      .slice(0, 120);
  }, [offBoardConcepts, trayQuery]);

  // Lazy ELK layout over currently visible knowledge nodes so curated views form a clean, compact constellation!
  const layoutScopeNodes = visibleKnowledgeNodes;
  const layoutSignature = `${graphId}:${effectiveViewMode}:${layoutScopeNodes.length}:${autoLayoutTrigger}`;
  useEffect(() => {
    let alive = true;
    const isScopeSwitch = laidOutSignatureRef.current !== layoutSignature;
    if (layoutScopeNodes.length === 0) {
      setPositions((prev) => (prev.size === 0 ? prev : new Map()));
      laidOutSignatureRef.current = layoutSignature;
      setLayoutReady(true);
      return () => {
        alive = false;
      };
    }

    const allSaved =
      autoLayoutTrigger === 0 && layoutScopeNodes.every((n) => Boolean(overlay.positions[n.id]));
    if (allSaved) {
      const next = new Map<string, { x: number; y: number }>();
      for (const n of layoutScopeNodes) {
        const pt = overlay.positions[n.id];
        if (pt) next.set(n.id, pt);
      }
      setPositions(next);
      laidOutSignatureRef.current = layoutSignature;
      setLayoutReady(true);
      return () => {
        alive = false;
      };
    }

    if (isScopeSwitch && !layoutReady) {
      setLayoutReady(false);
    }

    const nodeIds = new Set(layoutScopeNodes.map((n) => n.id));
    const validEdges = edges.filter(
      (e) => nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to,
    );
    const linkedSet = new Set<string>();
    for (const e of validEdges) {
      linkedSet.add(e.from);
      linkedSet.add(e.to);
    }
    const primaryNodes =
      linkedSet.size > 0 ? layoutScopeNodes.filter((n) => linkedSet.has(n.id)) : layoutScopeNodes;
    const secondaryNodes =
      linkedSet.size > 0 ? layoutScopeNodes.filter((n) => !linkedSet.has(n.id)) : [];

    const layoutBox = (n: (typeof layoutScopeNodes)[number]) => {
      const spec = getNodeVisualSpec(n.node_type, false);
      const meta = overlay.node_meta[n.id];
      const preview = meta?.customNote ?? cleanKnowledgeNodePreview(n.note);
      return {
        id: n.id, width: meta?.width ?? spec.width,
        height: meta?.collapsed ? 62 : meta?.height ?? (preview ? Math.max(104, spec.height) : 62),
      };
    };
    const graph = {
      id: "root",
      layoutOptions: {
        "elk.algorithm": validEdges.length > 0 ? "layered" : "rectpacking",
        "elk.direction": "DOWN",
        "elk.spacing.nodeNode": "48",
        "elk.layered.spacing.nodeNodeBetweenLayers": "78",
        "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      },
      children: primaryNodes.map(layoutBox),
      edges: validEdges.map((e) => ({ id: e.id, sources: [e.from], targets: [e.to] })),
    };

    void getLazyElk()
      .then((engine) => engine.layout(graph))
      .then((layout) => {
        if (!alive) return;
        const next = new Map<string, { x: number; y: number }>();
        let maxY = 0;
        let minX = Infinity;
        for (const child of layout.children ?? []) {
          const cx = child.x ?? 0;
          const cy = child.y ?? 0;
          next.set(child.id, { x: cx, y: cy });
          maxY = Math.max(maxY, cy + (child.height ?? 104));
          if (cx < minX) minX = cx;
        }
        if (secondaryNodes.length > 0) {
          const baseX = Number.isFinite(minX) ? minX : 0;
          const baseY = maxY + 110;
          const cols = Math.max(3, Math.min(7, Math.ceil(Math.sqrt(secondaryNodes.length))));
          const boxes = secondaryNodes.map(layoutBox);
          const stride = Math.max(...boxes.map((box) => box.width)) + 32;
          let rowTop = baseY;
          for (let i = 0; i < boxes.length; i += cols) {
            const row = boxes.slice(i, i + cols);
            row.forEach((box, col) => next.set(box.id, { x: baseX + col * stride, y: rowTop }));
            rowTop += Math.max(...row.map((box) => box.height)) + 32;
          }
        }
        setPositions(next);
        laidOutSignatureRef.current = layoutSignature;
        setLayoutReady(true);
      })
      .catch(() => {
        if (!alive) return;
        const cols = Math.max(1, Math.ceil(Math.sqrt(layoutScopeNodes.length)));
        const next = new Map<string, { x: number; y: number }>();
        layoutScopeNodes.forEach((n, idx) => {
          next.set(n.id, { x: (idx % cols) * 252, y: Math.floor(idx / cols) * 112 });
        });
        setPositions(next);
        laidOutSignatureRef.current = layoutSignature;
        setLayoutReady(true);
      });

    return () => {
      alive = false;
    };
  }, [layoutSignature, layoutScopeNodes, edges, autoLayoutTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

  const groupMap = useMemo(
    () => new Map(overlay.groups.map((g) => [g.id, g])),
    [overlay.groups],
  );
  const collapsedGroupIds = useMemo(
    () => new Set(overlay.groups.filter((g) => g.collapsed).map((g) => g.id)),
    [overlay.groups],
  );
  const childCountByGroup = useMemo(() => {
    const counts = new Map<string, number>();
    for (const meta of Object.values(overlay.node_meta)) {
      if (meta.parentId) {
        counts.set(meta.parentId, (counts.get(meta.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [overlay.node_meta]);

  const pinnedNoteMap = useMemo(
    () => new Map(overlay.pinnedNotes.map((pn) => [pn.id, pn])),
    [overlay.pinnedNotes],
  );
  const pinnedNoteIds = useMemo(
    () => new Set(overlay.pinnedNotes.map((pn) => pn.id)),
    [overlay.pinnedNotes],
  );

  // Stacked notes are rendered inside their BoardStackNode rather than as loose top-level cards.
  const stackedNoteIds = useMemo(() => {
    const set = new Set<string>();
    for (const st of overlay.stacks) {
      for (const id of st.itemIds) set.add(id);
    }
    return set;
  }, [overlay.stacks]);

  const handleGroupRename = useCallback(
    (groupId: string, nextTitle: string) => updateGroup(graphId, groupId, { title: nextTitle }),
    [graphId, updateGroup],
  );
  const handleGroupToggleCollapse = useCallback(
    (groupId: string) => {
      const grp = overlay.groups.find((g) => g.id === groupId);
      if (grp) updateGroup(graphId, groupId, { collapsed: !grp.collapsed });
    },
    [graphId, overlay.groups, updateGroup],
  );
  const handleGroupRemove = useCallback(
    (groupId: string) => {
      removeGroup(graphId, groupId);
      pushToast({ kind: "info", title: "已解散分组，组内卡片已保留" });
    },
    [graphId, removeGroup, pushToast],
  );

  const handleSpatialCardUpdate = useCallback(
    (
      noteId: string,
      patch: Partial<
        Pick<BoardPinnedNote, "title" | "body" | "color" | "heading" | "width" | "height" | "collapsed">
      >,
    ) => {
      updatePinnedNote(graphId, noteId, patch);
    },
    [graphId, updatePinnedNote],
  );

  const handleRecolorKnowledgeNode = useCallback(
    (nodeId: string, color: string) => {
      updateNodeMeta(graphId, [nodeId], { color: color || undefined });
    },
    [graphId, updateNodeMeta],
  );

  const handleResizeKnowledgeNode = useCallback(
    (nodeId: string, size: { width?: number; height?: number }) => {
      updateNodeMeta(graphId, [nodeId], size);
    },
    [graphId, updateNodeMeta],
  );

  const handleToggleFoldKnowledgeNode = useCallback(
    (nodeId: string, collapsed: boolean) => {
      updateNodeMeta(graphId, [nodeId], { collapsed });
    },
    [graphId, updateNodeMeta],
  );

  const handleUpdateKnowledgeCustomNote = useCallback(
    (nodeId: string, customNote: string) => {
      updateNodeMeta(graphId, [nodeId], { customNote });
    },
    [graphId, updateNodeMeta],
  );

  const handleHideKnowledgeNode = useCallback(
    (nodeId: string) => {
      hideNodes(graphId, [nodeId]);
      setSelectedIds((prev) => {
        if (!prev.has(nodeId)) return prev;
        const next = new Set(prev);
        next.delete(nodeId);
        return next;
      });
      if (selectedNodeIdRef.current === nodeId) onSelectNodeRef.current(null);
      pushToast({ kind: "info", title: "已收进概念抽屉（随时可放回或 Ctrl+Z 撤销）" });
    },
    [graphId, hideNodes, pushToast],
  );

  const handleSelectTag = useCallback((tag: string) => {
    setActiveTagFilter((cur) => (cur === tag ? null : tag));
  }, []);

  const handleSpatialCardEditDone = useCallback((noteId: string) => {
    setEditingNoteId((cur) => (cur === noteId ? null : cur));
  }, []);

  const handleSpawnChildCard = useCallback(
    (parentNote: BoardPinnedNote) => {
      const child = spawnConnectedNote(graphId, {
        fromId: parentNote.id,
        edgeLabel: "",
        edgeColor: activeCluePreset.color,
        edgeCurve: "bezier",
        edgeDirected: true,
        note: {
          title: "",
          body: "",
          color: parentNote.color,
          kind: "note",
          x: parentNote.x,
          y: parentNote.y + 136,
        },
      });
      setSelectedIds(new Set([child.id]));
      setEditingNoteId(child.id);
    },
    [graphId, spawnConnectedNote, activeCluePreset.color],
  );

  const handleStackAddCard = useCallback(
    (stackId: string) => {
      const stack = overlay.stacks.find((s) => s.id === stackId);
      const created = addPinnedNote(graphId, {
        title: "新条目",
        body: "点击右上角移出或双击编辑内容",
        color: stack?.color ?? "#0f766e",
        kind: "note",
        x: (stack?.x ?? 120) + 12,
        y: (stack?.y ?? 100) + 60,
        stackId,
      });
      setSelectedIds(new Set([created.id]));
    },
    [graphId, overlay.stacks, addPinnedNote],
  );

  const handleStackDetachCard = useCallback(
    (noteId: string) => {
      const note = pinnedNoteMap.get(noteId);
      const stack = note?.stackId ? overlay.stacks.find((s) => s.id === note.stackId) : null;
      attachNoteToStack(
        graphId,
        noteId,
        null,
        stack ? { x: stack.x + stack.width + 28, y: stack.y + 24 } : undefined,
      );
      setEditingNoteId(noteId);
    },
    [graphId, pinnedNoteMap, overlay.stacks, attachNoteToStack],
  );

  useEffect(() => {
    if (compact) {
      setIsNarrowCanvas(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      setIsNarrowCanvas(false);
      return;
    }
    const check = (width: number) => setIsNarrowCanvas(width > 0 && width < 680);
    check(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? el.getBoundingClientRect().width;
      check(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [compact, layoutReady]);

  const nodeBoxMap = useMemo(() => {
    const map = new Map<string, BoxItem & { parentId?: string | null; isPinned?: boolean }>();
    nodes.forEach((n, index) => {
      const meta = overlay.node_meta[n.id];
      const savedPos = overlay.positions[n.id];
      const pos = savedPos ?? positions.get(n.id) ?? {
        x: (index % 4) * 276,
        y: Math.floor(index / 4) * 140,
      };
      const spec = getNodeVisualSpec(n.node_type, false);
      map.set(n.id, {
        id: n.id,
        x: pos.x,
        y: pos.y,
        width: meta?.width ?? spec.width,
        height: meta?.collapsed ? 62 : meta?.height ?? spec.height,
        locked: meta?.locked === true,
        parentId: meta?.parentId ?? null,
      });
    });
    for (const pn of overlay.pinnedNotes) {
      if (stackedNoteIds.has(pn.id)) continue;
      const meta = overlay.node_meta[pn.id];
      map.set(pn.id, {
        id: pn.id,
        x: pn.x,
        y: pn.y,
        width: pn.width ?? (pn.kind === "excerpt" ? 268 : 228),
        height: pn.collapsed ? 62 : pn.height ?? (pn.kind === "excerpt" ? 124 : 92),
        locked: meta?.locked === true,
        parentId: meta?.parentId ?? null,
        isPinned: true,
      });
    }
    return map;
  }, [nodes, overlay.node_meta, overlay.positions, overlay.pinnedNotes, stackedNoteIds, positions]);

  const getNodeAbsoluteCenter = useCallback(
    (id: string) => {
      const box = nodeBoxMap.get(id);
      if (!box) return null;
      const abs = toAbsolutePoint({ x: box.x, y: box.y }, box.parentId, overlay.groups);
      return { x: abs.x + box.width / 2, y: abs.y + box.height / 2 };
    },
    [nodeBoxMap, overlay.groups],
  );

  const handleSpawnConnectedFromKnowledge = useCallback(
    (nodeId: string) => {
      const center = getNodeAbsoluteCenter(nodeId) ?? viewportCenterFlow();
      const child = spawnConnectedNote(graphId, {
        fromId: nodeId,
        edgeLabel: activeCluePreset.label,
        edgeColor: activeCluePreset.color,
        edgeCurve: "bezier",
        edgeDirected: true,
        note: {
          title: "",
          body: "",
          color: activeCluePreset.color,
          kind: "note",
          x: center.x + 150,
          y: center.y - 36,
        },
      });
      setSelectedIds(new Set([child.id]));
      setEditingNoteId(child.id);
    },
    [getNodeAbsoluteCenter, viewportCenterFlow, spawnConnectedNote, graphId, activeCluePreset],
  );

  // Live in-board Ctrl+F spotlight search across visible concepts, free/excerpt/image/link cards, stacks & dividers
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const searchMatchIds = useMemo(() => {
    if (!normalizedSearch) return [] as string[];
    const matches: string[] = [];
    for (const n of visibleKnowledgeNodes) {
      const meta = overlay.node_meta[n.id];
      const hay = `${n.label} ${meta?.customNote ?? cleanKnowledgeNodePreview(n.note)}`.toLowerCase();
      if (hay.includes(normalizedSearch)) matches.push(n.id);
    }
    for (const pn of overlay.pinnedNotes) {
      if (stackedNoteIds.has(pn.id)) continue;
      const hay = `${pn.title} ${pn.body} ${pn.sourceAnchor?.quote ?? ""} ${pn.sourceAnchor?.sourceTitle ?? ""} ${pn.linkUrl ?? ""} ${pn.imageAlt ?? ""}`.toLowerCase();
      if (hay.includes(normalizedSearch)) matches.push(pn.id);
    }
    for (const st of overlay.stacks) {
      const itemHay = st.itemIds
        .map((id) => pinnedNoteMap.get(id))
        .filter(Boolean)
        .map((it) => `${it?.title ?? ""} ${it?.body ?? ""}`)
        .join(" ");
      if (`${st.title} ${itemHay}`.toLowerCase().includes(normalizedSearch)) {
        matches.push(st.id);
      }
    }
    for (const div of overlay.dividers) {
      if (div.title.toLowerCase().includes(normalizedSearch)) matches.push(div.id);
    }
    return matches;
  }, [
    normalizedSearch,
    visibleKnowledgeNodes,
    overlay.node_meta,
    overlay.pinnedNotes,
    overlay.stacks,
    overlay.dividers,
    stackedNoteIds,
    pinnedNoteMap,
  ]);

  const searchMatchSet = useMemo(() => new Set(searchMatchIds), [searchMatchIds]);

  const offBoardSearchHits = useMemo(() => {
    if (!normalizedSearch) return 0;
    return offBoardConcepts.filter((n) =>
      `${n.label} ${cleanKnowledgeNodePreview(n.note)}`.toLowerCase().includes(normalizedSearch),
    ).length;
  }, [normalizedSearch, offBoardConcepts]);

  const focusBoardElementById = useCallback(
    (id: string) => {
      const center = getNodeAbsoluteCenter(id);
      if (center) {
        void setCenter(center.x, center.y, { zoom: 1.04, duration: motionDuration(260) });
        return;
      }
      const st = overlay.stacks.find((s) => s.id === id);
      if (st) {
        void setCenter(st.x + st.width / 2, st.y + 110, { zoom: 1.0, duration: motionDuration(260) });
        return;
      }
      const div = overlay.dividers.find((d) => d.id === id);
      if (div) {
        void setCenter(240, div.y + 80, { zoom: 0.96, duration: motionDuration(260) });
      }
    },
    [getNodeAbsoluteCenter, setCenter, overlay.stacks, overlay.dividers],
  );

  useEffect(() => {
    if (!normalizedSearch || searchMatchIds.length === 0) {
      setSearchMatchIdx(0);
      return;
    }
    const safeIdx = Math.min(searchMatchIdx, searchMatchIds.length - 1);
    if (safeIdx !== searchMatchIdx) setSearchMatchIdx(safeIdx);
  }, [normalizedSearch, searchMatchIds.length, searchMatchIdx]);

  // Smoothly focus node requested via URL param or parent selection.
  useEffect(() => {
    if (!focusNodeId || !layoutReady) return;
    if (lastFocusedRef.current === focusNodeId) return;
    const center = getNodeAbsoluteCenter(focusNodeId);
    if (!center) return;
    lastFocusedRef.current = focusNodeId;
    void setCenter(center.x, center.y, { zoom: 1.05, duration: motionDuration(320) });
  }, [focusNodeId, layoutReady, getNodeAbsoluteCenter, setCenter]);

  const baseRfNodes: Node[] = useMemo(() => {
    // 1. Legacy Stage Zones
    const stageNodes: Node[] = overlay.stages.map((st) => ({
      id: st.id,
      className: "v2-stage-rf-node",
      position: { x: st.x, y: st.y },
      zIndex: -8,
      selected: selectedIds.has(st.id),
      selectable: true,
      connectable: false,
      data: {
        label: (
          <div className="flex items-center justify-between gap-2">
            <span className="v2-stage-pill" style={{ backgroundColor: st.color }}>
              {st.title}
            </span>
            <button
              type="button"
              aria-label="删除分区"
              onClick={(e) => {
                e.stopPropagation();
                removeStage(graphId, st.id);
              }}
              className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ),
      },
      style: {
        width: st.width,
        height: st.height,
        background: `${st.color}10`,
        borderColor: `${st.color}55`,
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderRadius: 16,
        padding: 10,
      },
    }));

    // 2. Horizontal Section Dividers (Full-Width Spatial Banners anchored in viewport)
    const dividerNodes: Node[] = overlay.dividers.map((div) => ({
      id: div.id,
      type: "boardDivider",
      position: { x: div.x ?? -120, y: div.y },
      zIndex: -5,
      selected: selectedIds.has(div.id),
      connectable: false,
      data: {
        divider: div,
        onRename: (id, title) => updateDivider(graphId, id, { title }),
        onRecolor: (id, color) => updateDivider(graphId, id, { color }),
        onRemove: (id) => removeDivider(graphId, id),
      } satisfies BoardDividerNodeData,
    }));

    // 3. Collapsible Box Groups
    const groupNodes: Node[] = overlay.groups.map((grp) => ({
      id: grp.id,
      type: "boardGroup",
      position: { x: grp.x, y: grp.y },
      zIndex: -3,
      selected: selectedIds.has(grp.id),
      connectable: false,
      style: {
        width: grp.width,
        height: grp.collapsed ? 48 : grp.height,
        padding: 0,
        background: "transparent",
        border: "none",
      },
      data: {
        group: grp,
        childCount: childCountByGroup.get(grp.id) ?? 0,
        onRename: handleGroupRename,
        onToggleCollapse: handleGroupToggleCollapse,
        onRemove: handleGroupRemove,
      } satisfies GroupNodeData,
    }));

    // 4. Vertical Card Stacks / Lists
    const stackNodes: Node[] = overlay.stacks.map((stack) => {
      const items = stack.itemIds
        .map((id) => pinnedNoteMap.get(id))
        .filter((item): item is BoardPinnedNote => Boolean(item));
      return {
        id: stack.id,
        type: "boardStack",
        position: { x: stack.x, y: stack.y },
        zIndex: 1,
        selected: selectedIds.has(stack.id),
        data: {
          stack,
          items,
          isDark,
          connected: connectedNodeIds.has(stack.id),
          onRename: (id, title) => updateStack(graphId, id, { title }),
          onRecolor: (id, color) => updateStack(graphId, id, { color }),
          onToggleCollapse: (id) => updateStack(graphId, id, { collapsed: !stack.collapsed }),
          onAddCard: handleStackAddCard,
          onDetachCard: handleStackDetachCard,
          onRemoveCard: (noteId) => removePinnedNote(graphId, noteId),
          onRemoveStack: (id) => {
            removeStack(graphId, id);
            pushToast({ kind: "info", title: "已解散卡片栈，内部卡片已保留在画布上" });
          },
          onJumpToAnchor: onJumpToSourceAnchor,
        } satisfies BoardStackNodeData,
      };
    });

    // 5. AI Knowledge Graph Cards (compact tactile cards with resize, fold, inline note & hide-to-tray)
    const graphNodes: Node[] = visibleKnowledgeNodes.map((n, index) => {
      const meta = overlay.node_meta[n.id];
      const parentId = meta?.parentId && groupMap.has(meta.parentId) ? meta.parentId : undefined;
      const hidden = Boolean(parentId && collapsedGroupIds.has(parentId));
      const locked = meta?.locked === true;
      const savedPos = overlay.positions[n.id];
      const pos = savedPos ?? positions.get(n.id) ?? {
        x: (index % 4) * 260,
        y: Math.floor(index / 4) * 124,
      };
      const spec = getNodeVisualSpec(n.node_type, isDark);
      const isSelected = selectedNodeId === n.id || selectedIds.has(n.id);
      const isEndpoint =
        selectedEdgeObj !== null && (selectedEdgeObj.from === n.id || selectedEdgeObj.to === n.id);
      const isSearchMatch = Boolean(normalizedSearch && searchMatchSet.has(n.id));
      const isDimmed =
        Boolean(activeTagFilter) ||
        (Boolean(normalizedSearch) && !isSearchMatch) ||
        (!normalizedSearch && focusNodeIds !== null && !focusNodeIds.has(n.id));

      return {
        id: n.id,
        type: "knowledgeCard",
        position: pos,
        parentId,
        extent: parentId ? "parent" : undefined,
        hidden,
        draggable: !locked,
        selected: selectedIds.has(n.id),
        zIndex: isSelected || isSearchMatch ? 15 : (meta?.zIndex ?? 2),
        data: {
          node: n,
          spec,
          isDark,
          isSelected,
          isEndpoint,
          isDimmed,
          isSearchMatch,
          locked,
          connected: connectedNodeIds.has(n.id),
          multiSelected: selectedIds.size > 1,
          customColor: meta?.color,
          customWidth: meta?.width,
          customHeight: meta?.height,
          collapsed: meta?.collapsed,
          customNote: meta?.customNote,
          hasLinkedSource,
          onRecolor: handleRecolorKnowledgeNode,
          onResize: handleResizeKnowledgeNode,
          onToggleFold: handleToggleFoldKnowledgeNode,
          onUpdateCustomNote: handleUpdateKnowledgeCustomNote,
          onHideNode: handleHideKnowledgeNode,
          onSpawnConnectedNote: handleSpawnConnectedFromKnowledge,
          onInspectDetails: onInspectNodeDetails,
          onJumpToSource: onJumpNodeToSource,
        } satisfies KnowledgeCardNodeData,
      };
    });

    // 6. Free Spatial Cards, Live Source Excerpt Cards, Image Cards & Link Cards
    const freeCards: Node[] = overlay.pinnedNotes
      .filter((pn) => !stackedNoteIds.has(pn.id))
      .map((pn) => {
        const meta = overlay.node_meta[pn.id];
        const parentId = meta?.parentId && groupMap.has(meta.parentId) ? meta.parentId : undefined;
        const hidden = Boolean(parentId && collapsedGroupIds.has(parentId));
        const locked = meta?.locked === true;
        const isSearchMatch = Boolean(normalizedSearch && searchMatchSet.has(pn.id));
        const tagDimmed = Boolean(
          activeTagFilter && !extractCardTags(`${pn.title}\n${pn.body}`).includes(activeTagFilter),
        );
        const searchDimmed = Boolean(normalizedSearch && !isSearchMatch);

        return {
          id: pn.id,
          type: "spatialCard",
          position: { x: pn.x, y: pn.y },
          parentId,
          extent: parentId ? "parent" : undefined,
          hidden,
          draggable: !locked && editingNoteId !== pn.id,
          selected: selectedIds.has(pn.id),
          zIndex:
            editingNoteId === pn.id
              ? 20
              : selectedIds.has(pn.id) || isSearchMatch
                ? 16
                : (meta?.zIndex ?? 3),
          data: {
            note: pn,
            isDark,
            isDimmed: tagDimmed || searchDimmed,
            isSearchMatch,
            locked,
            connected: connectedNodeIds.has(pn.id),
            autoEdit: editingNoteId === pn.id,
            activeTag: activeTagFilter,
            onEditDone: handleSpatialCardEditDone,
            onUpdate: handleSpatialCardUpdate,
            onSpawnChild: handleSpawnChildCard,
            onRemove: (noteId) => removePinnedNote(graphId, noteId),
            onJumpToAnchor: onJumpToSourceAnchor,
            onPreviewImage: setPreviewImage,
            onPreviewTable: setPreviewTable,
            onSelectTag: handleSelectTag,
          } satisfies SpatialCardNodeData,
        };
      });

    return [...stageNodes, ...dividerNodes, ...groupNodes, ...stackNodes, ...graphNodes, ...freeCards];
  }, [
    overlay.stages,
    overlay.dividers,
    overlay.groups,
    overlay.stacks,
    overlay.node_meta,
    overlay.positions,
    overlay.pinnedNotes,
    selectedIds,
    childCountByGroup,
    handleGroupRename,
    handleGroupToggleCollapse,
    handleGroupRemove,
    pinnedNoteMap,
    connectedNodeIds,
    handleStackAddCard,
    handleStackDetachCard,
    visibleKnowledgeNodes,
    groupMap,
    collapsedGroupIds,
    positions,
    isDark,
    selectedNodeId,
    selectedEdgeObj,
    focusNodeIds,
    activeTagFilter,
    normalizedSearch,
    searchMatchSet,
    hasLinkedSource,
    handleRecolorKnowledgeNode,
    handleResizeKnowledgeNode,
    handleToggleFoldKnowledgeNode,
    handleUpdateKnowledgeCustomNote,
    handleHideKnowledgeNode,
    handleSpawnConnectedFromKnowledge,
    onInspectNodeDetails,
    onJumpNodeToSource,
    handleSelectTag,
    stackedNoteIds,
    editingNoteId,
    handleSpatialCardEditDone,
    handleSpatialCardUpdate,
    handleSpawnChildCard,
    onJumpToSourceAnchor,
    graphId,
    removeStage,
    updateDivider,
    removeDivider,
    updateStack,
    removePinnedNote,
    removeStack,
    pushToast,
  ]);

  const [rfNodesState, setRfNodesState] = useState<Node[]>(baseRfNodes);

  const effectiveRfNodes = useMemo(
    () =>
      spacePanning
        ? rfNodesState.map((n) => ({
            ...n,
            style: { ...n.style, pointerEvents: "none" as const },
          }))
        : rfNodesState,
    [spacePanning, rfNodesState],
  );

  useEffect(() => {
    setRfNodesState((prev) => {
      if (prev.length === 0) return baseRfNodes;
      const prevById = new Map(prev.map((n) => [n.id, n]));
      return baseRfNodes.map((nextNode) => {
        const old = prevById.get(nextNode.id);
        if (!old) return nextNode;
        return {
          ...nextNode,
          ...(old.measured ? { measured: old.measured } : {}),
          ...(old.dragging ? { position: old.position, dragging: true } : {}),
        };
      });
    });
  }, [baseRfNodes]);

  const validNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const st of overlay.stages) ids.add(st.id);
    for (const div of overlay.dividers) ids.add(div.id);
    for (const grp of overlay.groups) ids.add(grp.id);
    for (const st of overlay.stacks) ids.add(st.id);
    for (const n of visibleKnowledgeNodes) ids.add(n.id);
    for (const pn of overlay.pinnedNotes) {
      if (!stackedNoteIds.has(pn.id)) ids.add(pn.id);
    }
    return ids;
  }, [
    overlay.stages,
    overlay.dividers,
    overlay.groups,
    overlay.stacks,
    visibleKnowledgeNodes,
    overlay.pinnedNotes,
    stackedNoteIds,
  ]);

  const reduceMotion = prefersReducedMotion();

  const rfEdges: Edge[] = useMemo(() => {
    const visibleKnowledgeEdges = edges.filter(
      (e) => validNodeIds.has(e.from) && validNodeIds.has(e.to),
    );
    const showAllEdgeLabels = visibleKnowledgeEdges.length <= 36;

    const knowledgeEdges: Edge[] = visibleKnowledgeEdges.map((e) => {
      const isSelected = selectedEdgeId === e.id;
      const isIncident =
        selectedNodeId !== null && (e.from === selectedNodeId || e.to === selectedNodeId);
      const isDimmed =
        Boolean(normalizedSearch) ||
        (focusNodeIds !== null && !(focusNodeIds.has(e.from) && focusNodeIds.has(e.to)));

      const stroke = isSelected
        ? "var(--accent)"
        : e.status === "confirmed"
          ? isDark
            ? "#34d399"
            : "#10b981"
          : e.status === "pending"
            ? isIncident
              ? "#f59e0b"
              : isDark
                ? "#64748b"
                : "#94a3b8"
            : isDark
              ? "#94a3b8"
              : "#64748b";

      const labelText = relationTypeLabel(e.relationType);
      const showLabel = isSelected || isIncident || showAllEdgeLabels;

      return {
        id: e.id,
        source: e.from,
        target: e.to,
        type: "default",
        label: showLabel ? labelText : undefined,
        animated: !reduceMotion && e.status === "pending" && (isSelected || isIncident),
        selectable: true,
        markerEnd: e.directed
          ? { type: MarkerType.ArrowClosed, color: stroke, width: 14, height: 14 }
          : undefined,
        style: {
          stroke,
          strokeWidth: isSelected ? 4 : isIncident ? 3.2 : e.status === "confirmed" ? 2.8 : 2.1,
          strokeLinecap: "round",
          strokeDasharray: e.mention ? "2 6" : e.status === "pending" && !isSelected ? "6 5" : undefined,
          opacity: isDimmed ? 0.14 : e.status === "confirmed" || isIncident || isSelected ? 0.92 : 0.68,
        },
        labelStyle: {
          fill: isSelected ? "#ffffff" : isDark ? "#e5e7eb" : "#334155",
          fontSize: 11,
          fontWeight: isSelected || isIncident ? 600 : 500,
          opacity: isDimmed ? 0.18 : 1,
        },
        labelBgStyle: {
          fill: isSelected ? "var(--accent)" : isDark ? "#1a1c21" : "#ffffff",
          fillOpacity: isDimmed ? 0.18 : 0.94,
          stroke: isSelected ? "var(--accent)" : isDark ? "#334155" : "#cbd5e1",
          strokeWidth: 1,
        },
        labelBgPadding: [7, 3] as [number, number],
        labelBgBorderRadius: 999,
      };
    });

    const userClueEdges: Edge[] = overlay.customEdges
      .filter((ce) => validNodeIds.has(ce.from) && validNodeIds.has(ce.to))
      .map((ce) => {
        const isSelected = selectedCustomEdgeId === ce.id;
        const directed = ce.directed !== false;
        return {
          id: ce.id,
          source: ce.from,
          target: ce.to,
          type: ce.curve === "straight" ? "straight" : "default",
          label: ce.label || undefined,
          animated: !reduceMotion && ce.animated === true,
          selectable: true,
          markerEnd: directed
            ? { type: MarkerType.ArrowClosed, color: ce.color, width: 15, height: 15 }
            : undefined,
          style: {
            stroke: ce.color,
            strokeWidth: isSelected ? 4.8 : 3.6,
            strokeLinecap: "round",
            opacity: 0.95,
          },
          labelStyle: {
            fill: "#ffffff",
            fontSize: 11,
            fontWeight: 600,
          },
          labelBgStyle: {
            fill: ce.color,
            fillOpacity: 0.96,
            stroke: isSelected ? "var(--ink-primary)" : ce.color,
            strokeWidth: isSelected ? 1.5 : 0,
          },
          labelBgPadding: [8, 3] as [number, number],
          labelBgBorderRadius: 999,
        };
      });

    return [...knowledgeEdges, ...userClueEdges];
  }, [
    validNodeIds,
    edges,
    overlay.customEdges,
    selectedEdgeId,
    selectedNodeId,
    selectedCustomEdgeId,
    focusNodeIds,
    normalizedSearch,
    isDark,
    reduceMotion,
  ]);

  const selectedCardItems = useMemo(() => {
    const list: Array<BoxItem & { parentId?: string | null; isPinned?: boolean }> = [];
    for (const id of selectedIds) {
      const box = nodeBoxMap.get(id);
      if (box) list.push(box);
    }
    return list;
  }, [selectedIds, nodeBoxMap]);

  const unlockedSelectedCards = useMemo(
    () => selectedCardItems.filter((it) => !it.locked),
    [selectedCardItems],
  );
  const allSelectedLocked =
    selectedCardItems.length > 0 && selectedCardItems.every((it) => it.locked);
  const hasGroupedSelection = selectedCardItems.some((it) => Boolean(it.parentId));
  const hasDeletableOverlay = useMemo(
    () =>
      Array.from(selectedIds).some(
        (id) =>
          id.startsWith("stage-") ||
          id.startsWith("grp-") ||
          id.startsWith("pnote-") ||
          id.startsWith("stack-") ||
          id.startsWith("div-"),
      ),
    [selectedIds],
  );

  const handleGroupSelected = useCallback(() => {
    const candidates = unlockedSelectedCards.filter((it) => !it.parentId);
    if (candidates.length === 0) {
      pushToast({ kind: "info", title: "请先框选未分组且未锁定的卡片" });
      return;
    }
    const created = createGroupFromSelection(graphId, candidates);
    if (created) {
      setSelectedIds(new Set([created.id]));
      pushToast({ kind: "success", title: `已创建分组「${created.title}」` });
    }
  }, [unlockedSelectedCards, createGroupFromSelection, graphId, pushToast]);

  const handleStackSelected = useCallback(() => {
    const pinnedSelected = selectedCardItems.filter((it) => it.isPinned && !it.parentId);
    if (pinnedSelected.length === 0) {
      const center = viewportCenterFlow();
      const created = addStack(graphId, { x: center.x - 136, y: center.y - 90 });
      setSelectedIds(new Set([created.id]));
      pushToast({ kind: "info", title: `已新建卡片栈「${created.title}」，拖拽卡片即可自动堆叠` });
      return;
    }
    const minX = Math.min(...pinnedSelected.map((p) => p.x));
    const minY = Math.min(...pinnedSelected.map((p) => p.y));
    const created = addStack(graphId, {
      title: `摘录栈 (${pinnedSelected.length})`,
      x: minX,
      y: minY,
      itemIds: pinnedSelected.map((p) => p.id),
    });
    setSelectedIds(new Set([created.id]));
    pushToast({ kind: "success", title: `已将 ${pinnedSelected.length} 张卡片叠入卡片栈` });
  }, [selectedCardItems, viewportCenterFlow, addStack, graphId, pushToast]);

  const handleDetachSelected = useCallback(() => {
    const grouped = selectedCardItems.filter((it) => Boolean(it.parentId));
    if (grouped.length === 0) return;
    const posRecord: Record<string, { x: number; y: number }> = {};
    for (const item of grouped) posRecord[item.id] = { x: item.x, y: item.y };
    detachNodesFromGroup(
      graphId,
      grouped.map((g) => g.id),
      posRecord,
    );
    pushToast({ kind: "info", title: `已将 ${grouped.length} 张卡片移出分组` });
  }, [selectedCardItems, detachNodesFromGroup, graphId, pushToast]);

  const handleAlign = useCallback(
    (kind: AlignKind) => {
      if (unlockedSelectedCards.length < 2) return;
      const firstParent = unlockedSelectedCards[0]?.parentId ?? null;
      const sameParent = unlockedSelectedCards.every((it) => (it.parentId ?? null) === firstParent);
      if (!sameParent) {
        pushToast({ kind: "info", title: "请只对齐同一层级（全在画布或同一分组内）的卡片" });
        return;
      }
      applyAlignment(graphId, unlockedSelectedCards, kind, pinnedNoteIds);
    },
    [unlockedSelectedCards, applyAlignment, graphId, pinnedNoteIds, pushToast],
  );

  const handleToggleLock = useCallback(() => {
    const ids = selectedCardItems.map((it) => it.id);
    if (ids.length === 0) return;
    const nextLocked = !allSelectedLocked;
    updateNodeMeta(graphId, ids, { locked: nextLocked });
    pushToast({
      kind: "info",
      title: nextLocked ? `已锁定 ${ids.length} 项位置` : `已解锁 ${ids.length} 项位置`,
    });
  }, [selectedCardItems, allSelectedLocked, updateNodeMeta, graphId, pushToast]);

  const handleBatchRecolorSelected = useCallback(
    (color: string) => {
      if (selectedCardItems.length === 0) return;
      const pinnedIdsToRecolor: string[] = [];
      const conceptIds: string[] = [];
      for (const item of selectedCardItems) {
        if (item.isPinned) {
          pinnedIdsToRecolor.push(item.id);
        } else {
          conceptIds.push(item.id);
        }
      }
      batchRecolorSelection(
        graphId,
        { pinnedNoteIds: pinnedIdsToRecolor, nodeIds: conceptIds },
        color,
      );
      pushToast({
        kind: "info",
        title: `已为 ${selectedCardItems.length} 张卡片统一更换配色`,
      });
    },
    [selectedCardItems, batchRecolorSelection, graphId, pushToast],
  );

  const handleExportToStructuredNote = useCallback(() => {
    const resolvedTitle =
      boardTitle?.trim() ||
      (graphId.startsWith("source-board:") ? "空间阅读白板" : "线索脉络白板");
    const markdown = exportBoardToStructuredMarkdown({
      title: resolvedTitle,
      overlay,
      visibleConcepts: visibleKnowledgeNodes.map((n) => ({
        id: n.id,
        label: n.label,
        nodeType: n.node_type,
        note: n.note,
      })),
      conceptPositions: positions,
    });
    const created = useNotesExtensionStore.getState().addStandaloneNote({
      title: `${resolvedTitle} · 结构化笔记`,
      body: markdown,
      color: "sky",
      tags: ["白板导出"],
      sourceId: linkedSourceId,
    });
    pushToast({
      kind: "success",
      title: `已导出结构化笔记「${created.title}」`,
      description: "已按白板章节与卡片拓扑生成 Markdown 笔记。",
      timeoutMs: 8000,
      action: {
        label: "打开笔记",
        onClick: () => navigate(`/notes?id=${encodeURIComponent(created.id)}`),
      },
    });
  }, [boardTitle, graphId, overlay, visibleKnowledgeNodes, positions, linkedSourceId, pushToast, navigate]);

  const handleDeleteSelectedOverlay = useCallback(() => {
    const stageIds: string[] = [];
    const groupIds: string[] = [];
    const pinnedIdsToDelete: string[] = [];
    const stackIds: string[] = [];
    const dividerIds: string[] = [];
    for (const id of selectedIds) {
      if (id.startsWith("stage-")) stageIds.push(id);
      else if (id.startsWith("grp-")) groupIds.push(id);
      else if (id.startsWith("pnote-")) pinnedIdsToDelete.push(id);
      else if (id.startsWith("stack-")) stackIds.push(id);
      else if (id.startsWith("div-")) dividerIds.push(id);
    }
    if (
      stageIds.length === 0 &&
      groupIds.length === 0 &&
      pinnedIdsToDelete.length === 0 &&
      stackIds.length === 0 &&
      dividerIds.length === 0
    ) {
      return;
    }
    deleteOverlaySelection(graphId, {
      stageIds,
      groupIds,
      pinnedNoteIds: pinnedIdsToDelete,
      stackIds,
      dividerIds,
    });
    setSelectedIds(new Set());
  }, [selectedIds, deleteOverlaySelection, graphId]);

  const createFreeCardAt = useCallback(
    (flowPoint: { x: number; y: number }) => {
      const created = addPinnedNote(graphId, {
        title: "",
        body: "",
        color: defaultCardColor,
        kind: "note",
        x: flowPoint.x - 114,
        y: flowPoint.y - 36,
      });
      setSelectedIds(new Set([created.id]));
      setEditingNoteId(created.id);
    },
    [graphId, addPinnedNote, defaultCardColor],
  );

  // Canvas-scoped precision shortcuts:
  // Space (hold to pan), Arrow/Shift+Arrow (1px/10px nudge), N (new card), D (draw), P (focus),
  // B (box), L (stack), - (divider), M (minimap), Ctrl+F / Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z / Ctrl+G / Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const inEditable = isEditableTarget(e.target);
      const mod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();

      if (mod && lower === "f") {
        e.preventDefault();
        setSearchOpen(true);
        window.requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
        return;
      }

      if (e.key === "Escape") {
        if (searchOpen) {
          e.preventDefault();
          setSearchOpen(false);
          setSearchQuery("");
          return;
        }
        if (drawingActive) {
          e.preventDefault();
          setDrawingActive(false);
          return;
        }
        if (focusMode) {
          e.preventDefault();
          setFocusMode(false);
          return;
        }
      }

      if (inEditable) return;

      // Hold Space + Drag to hand-pan the canvas smoothly (even over cards or during drawing mode)
      if ((e.code === "Space" || e.key === " ") && !mod && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) {
          setSpacePanning(true);
        }
        return;
      }

      if (mod) {
        if (lower === "z" && !e.shiftKey) {
          if (undo(graphId)) {
            e.preventDefault();
            pushToast({ kind: "info", title: "已撤销白板操作" });
          }
        } else if ((lower === "z" && e.shiftKey) || lower === "y") {
          if (redo(graphId)) {
            e.preventDefault();
            pushToast({ kind: "info", title: "已重做白板操作" });
          }
        } else if (lower === "g" && !e.shiftKey && selectedIds.size > 0) {
          e.preventDefault();
          handleGroupSelected();
        }
        return;
      }

      if (e.altKey) return;

      // Arrow keys nudge selected nodes 1px (Shift+Arrow: 10px) with atomic undo support
      if (
        (e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight") &&
        selectedIds.size > 0
      ) {
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const nodePositions: Record<string, { x: number; y: number }> = {};
        const stagePositions: Record<string, { x: number; y: number }> = {};
        const groupPositions: Record<string, { x: number; y: number }> = {};
        const pinnedNotePositions: Record<string, { x: number; y: number }> = {};
        const stackPositions: Record<string, { x: number; y: number }> = {};
        const dividerPositions: Record<string, { x: number; y: number }> = {};
        let movedCount = 0;

        for (const n of getNodes()) {
          if (!selectedIds.has(n.id)) continue;
          if (overlay.node_meta[n.id]?.locked) continue;
          const nextPt = { x: Math.round(n.position.x + dx), y: Math.round(n.position.y + dy) };
          movedCount += 1;
          if (n.id.startsWith("stage-")) stagePositions[n.id] = nextPt;
          else if (n.id.startsWith("grp-")) groupPositions[n.id] = nextPt;
          else if (n.id.startsWith("pnote-")) pinnedNotePositions[n.id] = nextPt;
          else if (n.id.startsWith("stack-")) stackPositions[n.id] = nextPt;
          else if (n.id.startsWith("div-")) dividerPositions[n.id] = nextPt;
          else nodePositions[n.id] = nextPt;
        }

        if (movedCount > 0) {
          e.preventDefault();
          e.stopPropagation();
          setBatchPositions(
            graphId,
            {
              nodePositions,
              stagePositions,
              groupPositions,
              pinnedNotePositions,
              stackPositions,
              dividerPositions,
            },
            { exact: true },
          );
        }
        return;
      }

      if (lower === "d") {
        e.preventDefault();
        setDrawingActive((v) => !v);
      } else if (lower === "p") {
        e.preventDefault();
        setFocusMode((v) => !v);
      } else if (lower === "n") {
        e.preventDefault();
        setDrawingActive(false);
        createFreeCardAt(viewportCenterFlow());
      } else if (lower === "b") {
        e.preventDefault();
        const grp = addGroup(graphId);
        pushToast({ kind: "info", title: `已新建分组框「${grp.title}」` });
      } else if (lower === "l") {
        e.preventDefault();
        handleStackSelected();
      } else if (e.key === "-") {
        e.preventDefault();
        const center = viewportCenterFlow();
        const div = addDivider(graphId, { x: center.x - 220, y: center.y });
        pushToast({ kind: "info", title: `已添加分隔线「${div.title}」` });
      } else if (lower === "m") {
        e.preventDefault();
        setShowMinimap((v) => !v);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === " ") {
        setSpacePanning(false);
        setSpaceGrabbing(false);
      }
    };

    const resetSpacePan = () => {
      setSpacePanning(false);
      setSpaceGrabbing(false);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", resetSpacePan);
    document.addEventListener("visibilitychange", resetSpacePan);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetSpacePan);
      document.removeEventListener("visibilitychange", resetSpacePan);
    };
  }, [
    graphId,
    undo,
    redo,
    pushToast,
    selectedIds,
    overlay.node_meta,
    getNodes,
    setBatchPositions,
    handleGroupSelected,
    createFreeCardAt,
    viewportCenterFlow,
    addGroup,
    handleStackSelected,
    addDivider,
    searchOpen,
    drawingActive,
    focusMode,
  ]);

  const handleConnectStart: OnConnectStart = useCallback((_event, params) => {
    connectingFromRef.current = params.nodeId ?? null;
  }, []);

  const handleConnect = useCallback(
    (conn: Connection) => {
      connectingFromRef.current = null;
      if (!conn.source || !conn.target || conn.source === conn.target) return;
      const created = addCustomEdge(graphId, {
        from: conn.source,
        to: conn.target,
        label: activeCluePreset.label,
        color: activeCluePreset.color,
        curve: "bezier",
        directed: true,
      });
      if (created) {
        setSelectedCustomEdgeId(created.id);
      }
    },
    [addCustomEdge, graphId, activeCluePreset],
  );

  // Dragging connector knob to empty canvas spawns & focuses a connected card.
  const handleConnectEnd: OnConnectEnd = useCallback(
    (event) => {
      const fromId = connectingFromRef.current;
      connectingFromRef.current = null;
      if (!fromId) return;
      const target = event.target as HTMLElement | null;
      if (!target || !target.classList.contains("react-flow__pane")) return;

      const clientPoint =
        "changedTouches" in event && event.changedTouches[0]
          ? { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY }
          : "clientX" in event
            ? { x: event.clientX, y: event.clientY }
            : null;
      if (!clientPoint) return;

      const flowPoint = screenToFlowPosition(clientPoint);
      const created = spawnConnectedNote(graphId, {
        fromId,
        edgeLabel: activeCluePreset.label,
        edgeColor: activeCluePreset.color,
        edgeCurve: "bezier",
        edgeDirected: true,
        note: {
          title: "",
          body: "",
          color: defaultCardColor,
          kind: "note",
          x: flowPoint.x - 114,
          y: flowPoint.y - 36,
        },
      });
      setSelectedIds(new Set([created.id]));
      setEditingNoteId(created.id);
    },
    [screenToFlowPosition, spawnConnectedNote, graphId, activeCluePreset, defaultCardColor],
  );

  const handlePaneDoubleClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target || !target.classList.contains("react-flow__pane")) return;
      const pt = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      createFreeCardAt(pt);
    },
    [screenToFlowPosition, createFreeCardAt],
  );

  const createImageCardFromFile = useCallback(
    async (file: File, flowPt: { x: number; y: number }) => {
      let imageUrl = "";
      try {
        const uploaded = await api.uploadWorkspaceAttachment(file);
        imageUrl = uploaded?.url || "";
      } catch {
        // Offline / fallback: inline as data URL so the user's dropped image still renders immediately.
        imageUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
      }
      if (!imageUrl) {
        pushToast({ kind: "error", title: "图片导入白板失败" });
        return;
      }
      const cleanAlt = file.name.replace(/\.[^.]+$/, "").trim();
      const created = addPinnedNote(graphId, {
        title: cleanAlt || "图片卡片",
        body: "",
        color: "#1e56a0",
        kind: "image",
        width: 288,
        x: flowPt.x - 144,
        y: flowPt.y - 80,
        imageUrl,
        imageAlt: cleanAlt || "图片卡片",
      });
      setSelectedIds(new Set([created.id]));
      pushToast({ kind: "success", title: "已将图片固定到白板" });
    },
    [graphId, addPinnedNote, pushToast],
  );

  // Paste images or standalone URLs directly onto the spatial canvas (Ctrl+V)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target)) {
        return;
      }
      const root = wrapperRef.current;
      if (!root) return;
      const items = event.clipboardData?.items;
      if (items && items.length > 0) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              void createImageCardFromFile(file, viewportCenterFlow());
              return;
            }
          }
        }
      }
      const pastedText = event.clipboardData?.getData("text/plain") || "";
      const url = extractStandaloneUrl(pastedText);
      if (url) {
        event.preventDefault();
        const center = viewportCenterFlow();
        const created = addPinnedNote(graphId, {
          title: "",
          body: "",
          color: "#1e56a0",
          kind: "link",
          width: 264,
          x: center.x - 132,
          y: center.y - 44,
          linkUrl: url,
        });
        setSelectedIds(new Set([created.id]));
        pushToast({ kind: "success", title: "已粘贴为链接卡片" });
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [createImageCardFromFile, viewportCenterFlow, addPinnedNote, graphId, pushToast]);

  // Unified drag-from-document/tray/OS-to-canvas drop handler (concepts, text excerpts, article images, local image files)
  const handleCanvasDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    const types = Array.from(event.dataTransfer.types || []);
    if (
      types.includes(NEXUS_CONCEPT_MIME) ||
      types.includes(NEXUS_SELECTION_MIME) ||
      types.includes(NEXUS_IMAGE_MIME) ||
      types.includes("Files") ||
      types.includes("text/uri-list") ||
      types.includes("text/html") ||
      types.includes("text/plain")
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setDropActive(true);
    }
  }, []);

  const handleCanvasDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as globalThis.Node | null)) {
      setDropActive(false);
    }
  }, []);

  const handleCanvasDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      setDropActive(false);
      const rawConceptPayload = event.dataTransfer.getData(NEXUS_CONCEPT_MIME);
      const rawImagePayload = event.dataTransfer.getData(NEXUS_IMAGE_MIME);
      const rawNexus = event.dataTransfer.getData(NEXUS_SELECTION_MIME);
      const rawHtml = event.dataTransfer.getData("text/html");
      const rawUriList = event.dataTransfer.getData("text/uri-list");
      const rawText = event.dataTransfer.getData("text/plain");
      const imageFiles = Array.from(event.dataTransfer.files || []).filter((f) =>
        f.type.startsWith("image/"),
      );

      if (
        !rawConceptPayload &&
        !rawImagePayload &&
        !rawNexus &&
        !rawHtml &&
        !rawUriList &&
        !rawText?.trim() &&
        imageFiles.length === 0
      ) {
        return;
      }

      event.preventDefault();
      const flowPt = screenToFlowPosition({ x: event.clientX, y: event.clientY });

      // 0. Concept dragged directly from the right-side Concept Drawer
      if (rawConceptPayload) {
        try {
          const parsed = JSON.parse(rawConceptPayload) as Partial<DroppedConceptPayload>;
          const nodeId = typeof parsed.nodeId === "string" ? parsed.nodeId.trim() : "";
          if (nodeId) {
            const dropPos = { x: flowPt.x - 110, y: flowPt.y - 40 };
            const targetGroup = findContainingGroup(flowPt, overlay.groups);
            if (targetGroup) {
              const rel = toRelativePoint(dropPos, targetGroup);
              showNodes(graphId, [nodeId], rel, targetGroup.id);
            } else if (overlay.node_meta[nodeId]?.parentId) {
              showNodes(graphId, [nodeId], dropPos, null);
            } else {
              showNodes(graphId, [nodeId], dropPos);
            }
            setSelectedIds(new Set([nodeId]));
            onSelectNode(nodeId);
            pushToast({
              kind: "success",
              title: targetGroup
                ? `已将概念「${parsed.label || "节点"}」放入分组「${targetGroup.title}」`
                : `已将概念「${parsed.label || "节点"}」摆放到白板`,
            });
            return;
          }
        } catch {
          // Ignore malformed concept drag payload.
        }
      }

      // 1. Article image dragged directly from MarkdownView
      if (rawImagePayload) {
        try {
          const parsed = JSON.parse(rawImagePayload) as Partial<DroppedImagePayload>;
          const imgUrl = (parsed.imageUrl || "").trim();
          if (imgUrl) {
            const alt = (parsed.alt || "").trim();
            const created = addPinnedNote(graphId, {
              title: alt || parsed.sourceTitle || "图片卡片",
              body: "",
              color: "#1e56a0",
              kind: "image",
              width: 288,
              x: flowPt.x - 144,
              y: flowPt.y - 80,
              imageUrl: imgUrl,
              imageAlt: alt || undefined,
              ...(parsed.sourceId
                ? {
                    sourceAnchor: {
                      sourceId: parsed.sourceId,
                      versionId: parsed.versionId,
                      sourceTitle: parsed.sourceTitle || "关联资料",
                      quote: alt || undefined,
                    },
                  }
                : {}),
            });
            setSelectedIds(new Set([created.id]));
            pushToast({ kind: "success", title: "已从原文拖入图片卡片" });
            return;
          }
        } catch {
          // Fall through to HTML/URI/file handlers
        }
      }

      // 2. Local image file(s) dropped from OS file explorer
      if (imageFiles.length > 0) {
        imageFiles.slice(0, 4).forEach((file, idx) => {
          void createImageCardFromFile(file, {
            x: flowPt.x + idx * 28,
            y: flowPt.y + idx * 28,
          });
        });
        return;
      }

      // 3. Structured text excerpt from reader selection pill
      if (rawNexus) {
        try {
          const parsed = JSON.parse(rawNexus) as Partial<DroppedSelectionPayload>;
          const quote = (parsed.quote || "").trim();
          if (quote && parsed.sourceId) {
            const created = addPinnedNote(graphId, {
              title: parsed.sourceTitle || "原文摘录",
              body: "",
              color: "#d97706",
              kind: "excerpt",
              width: 272,
              x: flowPt.x - 136,
              y: flowPt.y - 54,
              sourceAnchor: {
                sourceId: parsed.sourceId,
                versionId: parsed.versionId,
                sourceTitle: parsed.sourceTitle || "关联资料",
                quote,
                page: typeof parsed.page === "number" ? parsed.page : null,
                charStart: typeof parsed.charStart === "number" ? parsed.charStart : null,
                charEnd: typeof parsed.charEnd === "number" ? parsed.charEnd : null,
                annotationId: parsed.annotationId,
              },
            });
            setSelectedIds(new Set([created.id]));
            pushToast({ kind: "success", title: "已从原文拖入摘录卡" });
            return;
          }
        } catch {
          // Fall through to HTML/text handlers below.
        }
      }

      // 4. HTML drag payload containing <img> (e.g. selecting text + image together or dragging browser image)
      const htmlImage = extractImageFromHtml(rawHtml);
      if (htmlImage) {
        const accompanyingText = (rawText || "").trim();
        const created = addPinnedNote(graphId, {
          title: htmlImage.alt || "图片卡片",
          body:
            accompanyingText && accompanyingText !== htmlImage.src
              ? accompanyingText.slice(0, 400)
              : "",
          color: "#1e56a0",
          kind: "image",
          width: 288,
          x: flowPt.x - 144,
          y: flowPt.y - 80,
          imageUrl: htmlImage.src,
          imageAlt: htmlImage.alt || undefined,
        });
        setSelectedIds(new Set([created.id]));
        pushToast({ kind: "success", title: "已将所选图片拖入白板" });
        return;
      }

      // 5. URI list pointing to an image URL
      const firstUri = (rawUriList || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line && !line.startsWith("#"));
      if (
        firstUri &&
        (/^data:image\//i.test(firstUri) ||
          /\/api\/v1\/workspace\/attachments\//i.test(firstUri) ||
          /^https?:\/\/.+\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?.*)?$/i.test(firstUri))
      ) {
        const created = addPinnedNote(graphId, {
          title: "图片卡片",
          body: "",
          color: "#1e56a0",
          kind: "image",
          width: 288,
          x: flowPt.x - 144,
          y: flowPt.y - 80,
          imageUrl: firstUri,
        });
        setSelectedIds(new Set([created.id]));
        pushToast({ kind: "success", title: "已将图片链接拖入白板" });
        return;
      }

      // 6. Standalone URL -> Link Card, otherwise Plain text card fallback
      const droppedUrl = extractStandaloneUrl(firstUri || rawText);
      if (droppedUrl) {
        const created = addPinnedNote(graphId, {
          title: "",
          body: "",
          color: "#1e56a0",
          kind: "link",
          width: 264,
          x: flowPt.x - 132,
          y: flowPt.y - 44,
          linkUrl: droppedUrl,
        });
        setSelectedIds(new Set([created.id]));
        pushToast({ kind: "success", title: "已拖入网页链接卡片" });
        return;
      }

      if (rawText?.trim()) {
        const created = addPinnedNote(graphId, {
          title: "",
          body: rawText.trim(),
          color: defaultCardColor,
          kind: "note",
          x: flowPt.x - 114,
          y: flowPt.y - 36,
        });
        setSelectedIds(new Set([created.id]));
      }
    },
    [
      screenToFlowPosition,
      showNodes,
      overlay.groups,
      overlay.node_meta,
      onSelectNode,
      addPinnedNote,
      createImageCardFromFile,
      graphId,
      pushToast,
      defaultCardColor,
    ],
  );

  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    const incrementalChanges: NodeChange[] = [];
    let hasSelectChange = false;
    for (const change of changes) {
      if (change.type === "position" || change.type === "dimensions") {
        incrementalChanges.push(change);
      } else if (change.type === "select") {
        hasSelectChange = true;
      }
    }
    if (incrementalChanges.length > 0) {
      setRfNodesState((prev) => applyNodeChanges(incrementalChanges, prev));
    }
    if (hasSelectChange) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const change of changes) {
          if (change.type === "select") {
            if (change.selected) next.add(change.id);
            else next.delete(change.id);
          }
        }
        return sameIdSet(prev, next) ? prev : next;
      });
    }
  }, []);

  const handleSelectionChange = useCallback((params: OnSelectionChangeParams) => {
    const nextIds = new Set(params.nodes.map((n) => n.id));
    setSelectedIds((prev) => (sameIdSet(prev, nextIds) ? prev : nextIds));
    if (params.nodes.length === 1) {
      const only = params.nodes[0];
      if (
        !only.id.startsWith("stage-") &&
        !only.id.startsWith("grp-") &&
        !only.id.startsWith("pnote-") &&
        !only.id.startsWith("stack-") &&
        !only.id.startsWith("div-")
      ) {
        if (selectedEdgeIdRef.current !== null) onSelectEdgeRef.current(null);
        if (selectedNodeIdRef.current !== only.id) onSelectNodeRef.current(only.id);
      }
    }
  }, []);

  const handleNodeMouseEnter = useCallback((event: ReactMouseEvent, node: Node) => {
    const cb = onHoverSourceAnchorRef.current;
    if (!cb) return;
    const dataObj = node.data as
      | { note?: BoardPinnedNote; sourceAnchor?: BoardSourceAnchor }
      | undefined;
    const anchor = dataObj?.note?.sourceAnchor ?? dataObj?.sourceAnchor;
    if (!anchor) return;
    const targetEl = (event.target as HTMLElement | null)?.closest(".react-flow__node");
    const rect = targetEl?.getBoundingClientRect();
    cb({
      anchor,
      x: rect ? rect.left : event.clientX,
      y: rect ? rect.top + rect.height / 2 : event.clientY,
    });
  }, []);

  const handleNodeMouseLeave = useCallback(() => {
    onHoverSourceAnchorRef.current?.(null);
  }, []);

  useEffect(() => {
    return () => {
      onHoverSourceAnchorRef.current?.(null);
    };
  }, []);

  const handleNodeClick = useCallback((_event: ReactMouseEvent, node: Node) => {
    setSelectedCustomEdgeId(null);
    if (
      node.id.startsWith("stage-") ||
      node.id.startsWith("grp-") ||
      node.id.startsWith("pnote-") ||
      node.id.startsWith("stack-") ||
      node.id.startsWith("div-")
    ) {
      return;
    }
    if (selectedEdgeIdRef.current !== null) onSelectEdgeRef.current(null);
    if (selectedNodeIdRef.current !== node.id) onSelectNodeRef.current(node.id);
  }, []);

  const handleNodeDoubleClick = useCallback(
    (event: ReactMouseEvent, node: Node) => {
      event.stopPropagation();
      if (
        node.id.startsWith("stage-") ||
        node.id.startsWith("grp-") ||
        node.id.startsWith("pnote-") ||
        node.id.startsWith("stack-") ||
        node.id.startsWith("div-")
      ) {
        return;
      }
      if (selectedEdgeIdRef.current !== null) onSelectEdgeRef.current(null);
      if (selectedNodeIdRef.current !== node.id) onSelectNodeRef.current(node.id);
      const center = getNodeAbsoluteCenter(node.id);
      if (center) {
        void setCenter(center.x, center.y, { zoom: 1.08, duration: motionDuration(240) });
      }
    },
    [getNodeAbsoluteCenter, setCenter],
  );

  const handleEdgeClick = useCallback(
    (_event: ReactMouseEvent, edge: Edge) => {
      const custom = overlay.customEdges.find((ce) => ce.id === edge.id) ?? null;
      if (custom) {
        if (selectedNodeIdRef.current !== null) onSelectNodeRef.current(null);
        if (selectedEdgeIdRef.current !== null) onSelectEdgeRef.current(null);
        setSelectedCustomEdgeId(custom.id);
        return;
      }
      setSelectedCustomEdgeId(null);
      if (selectedNodeIdRef.current !== null) onSelectNodeRef.current(null);
      if (selectedEdgeIdRef.current !== edge.id) onSelectEdgeRef.current(edge.id);
    },
    [overlay.customEdges],
  );

  const handlePaneClick = useCallback(() => {
    onHoverSourceAnchorRef.current?.(null);
    setSelectedCustomEdgeId(null);
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
    if (selectedNodeIdRef.current !== null) onSelectNodeRef.current(null);
    if (selectedEdgeIdRef.current !== null) onSelectEdgeRef.current(null);
  }, []);

  const handleNodeDrag = useCallback(
    (_event: unknown, draggedNode: Node, draggedNodes?: Node[]) => {
      if (
        !snapToGrid ||
        (draggedNodes && draggedNodes.length > 1) ||
        draggedNode.id.startsWith("div-") ||
        draggedNode.id.startsWith("stage-")
      ) {
        snappedPositionRef.current.clear();
        setSnapGuides((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      const targetParentId = draggedNode.parentId ?? null;
      const getDims = (n: Node): { width: number; height: number } => {
        const box = nodeBoxMap.get(n.id);
        return {
          width: Number(n.measured?.width ?? n.width ?? box?.width ?? 224),
          height: Number(n.measured?.height ?? n.height ?? box?.height ?? 88),
        };
      };

      const dragDims = getDims(draggedNode);
      const draggingBox: SnapBox = {
        id: draggedNode.id,
        x: draggedNode.position.x,
        y: draggedNode.position.y,
        width: dragDims.width,
        height: dragDims.height,
      };

      const peerBoxes: SnapBox[] = [];
      for (const n of getNodes()) {
        if (
          n.id === draggedNode.id ||
          n.hidden ||
          (n.parentId ?? null) !== targetParentId ||
          n.id.startsWith("div-") ||
          n.id.startsWith("stage-")
        ) {
          continue;
        }
        const dims = getDims(n);
        peerBoxes.push({
          id: n.id,
          x: n.position.x,
          y: n.position.y,
          width: dims.width,
          height: dims.height,
        });
      }

      const snap = computeSmartSnap(draggingBox, peerBoxes, 6);
      if (snap.snappedX || snap.snappedY) {
        snappedPositionRef.current.set(draggedNode.id, { x: snap.x, y: snap.y });
        const parentGroup = targetParentId ? groupMap.get(targetParentId) : null;
        const offX = parentGroup ? parentGroup.x : 0;
        const offY = parentGroup ? parentGroup.y : 0;
        const absGuides: SnapGuideLine[] = snap.guides.map((g) =>
          g.orientation === "vertical"
            ? { ...g, coord: g.coord + offX, from: g.from + offY, to: g.to + offY }
            : { ...g, coord: g.coord + offY, from: g.from + offX, to: g.to + offX },
        );
        setSnapGuides(absGuides);
        setRfNodesState((prev) =>
          prev.map((n) =>
            n.id === draggedNode.id ? { ...n, position: { x: snap.x, y: snap.y } } : n,
          ),
        );
      } else {
        snappedPositionRef.current.delete(draggedNode.id);
        setSnapGuides((prev) => (prev.length === 0 ? prev : []));
      }
    },
    [snapToGrid, nodeBoxMap, getNodes, groupMap],
  );

  const handleNodeDragStop = useCallback(
    (_event: unknown, draggedNode: Node, draggedNodes?: Node[]) => {
      setSnapGuides([]);
      const snappedMap = new Map(snappedPositionRef.current);
      snappedPositionRef.current.clear();

      const resolveFinalPos = (n: Node) => snappedMap.get(n.id) ?? n.position;
      const movedList = draggedNodes && draggedNodes.length > 0 ? draggedNodes : [draggedNode];
      const primaryPos = resolveFinalPos(draggedNode);

      // 1. Dropping a free/excerpt card onto a Card Stack snaps it into the stack!
      if (movedList.length === 1 && draggedNode.id.startsWith("pnote-") && !draggedNode.parentId) {
        const box = nodeBoxMap.get(draggedNode.id);
        const cx = primaryPos.x + (box?.width ?? 228) / 2;
        const cy = primaryPos.y + (box?.height ?? 92) / 2;
        const targetStack = overlay.stacks.find((st) => {
          const stackH = st.collapsed ? 52 : Math.max(140, 88 + st.itemIds.length * 84);
          return cx >= st.x && cx <= st.x + st.width && cy >= st.y && cy <= st.y + stackH;
        });
        if (targetStack) {
          attachNoteToStack(graphId, draggedNode.id, targetStack.id);
          pushToast({ kind: "info", title: `已叠入卡片栈「${targetStack.title}」` });
          return;
        }
      }

      // 2. Dropping a card inside a Group Box attaches it automatically
      if (
        movedList.length === 1 &&
        !draggedNode.id.startsWith("stage-") &&
        !draggedNode.id.startsWith("grp-") &&
        !draggedNode.id.startsWith("stack-") &&
        !draggedNode.id.startsWith("div-") &&
        !draggedNode.parentId
      ) {
        const box = nodeBoxMap.get(draggedNode.id);
        const w = box?.width ?? 220;
        const h = box?.height ?? 86;
        const center = {
          x: primaryPos.x + w / 2,
          y: primaryPos.y + h / 2,
        };
        const targetGroup = findContainingGroup(center, overlay.groups);
        if (targetGroup) {
          const rel = toRelativePoint(primaryPos, targetGroup);
          setNodeParent(
            graphId,
            draggedNode.id,
            targetGroup.id,
            rel,
            draggedNode.id.startsWith("pnote-"),
          );
          pushToast({ kind: "info", title: `已将卡片归入分组「${targetGroup.title}」` });
          return;
        }
      }

      const nodePositions: Record<string, { x: number; y: number }> = {};
      const stagePositions: Record<string, { x: number; y: number }> = {};
      const groupPositions: Record<string, { x: number; y: number }> = {};
      const pinnedNotePositions: Record<string, { x: number; y: number }> = {};
      const stackPositions: Record<string, { x: number; y: number }> = {};
      const dividerPositions: Record<string, { x: number; y: number }> = {};
      let usedSmartSnap = false;

      for (const n of movedList) {
        if (snappedMap.has(n.id)) usedSmartSnap = true;
        const pos = resolveFinalPos(n);
        if (n.id.startsWith("stage-")) {
          stagePositions[n.id] = pos;
        } else if (n.id.startsWith("grp-")) {
          groupPositions[n.id] = pos;
        } else if (n.id.startsWith("pnote-")) {
          pinnedNotePositions[n.id] = pos;
        } else if (n.id.startsWith("stack-")) {
          stackPositions[n.id] = pos;
        } else if (n.id.startsWith("div-")) {
          dividerPositions[n.id] = pos;
        } else {
          nodePositions[n.id] = pos;
        }
      }

      setBatchPositions(
        graphId,
        {
          nodePositions,
          stagePositions,
          groupPositions,
          pinnedNotePositions,
          stackPositions,
          dividerPositions,
        },
        usedSmartSnap ? { exact: true } : undefined,
      );
    },
    [
      graphId,
      nodeBoxMap,
      overlay.stacks,
      overlay.groups,
      attachNoteToStack,
      setNodeParent,
      setBatchPositions,
      pushToast,
    ],
  );

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      const stageIds: string[] = [];
      const groupIds: string[] = [];
      const pinnedIdsToDelete: string[] = [];
      const stackIds: string[] = [];
      const dividerIds: string[] = [];
      const knowledgeIdsToHide: string[] = [];
      for (const n of deleted) {
        if (n.id.startsWith("stage-")) stageIds.push(n.id);
        else if (n.id.startsWith("grp-")) groupIds.push(n.id);
        else if (n.id.startsWith("pnote-")) pinnedIdsToDelete.push(n.id);
        else if (n.id.startsWith("stack-")) stackIds.push(n.id);
        else if (n.id.startsWith("div-")) dividerIds.push(n.id);
        else knowledgeIdsToHide.push(n.id);
      }
      if (
        stageIds.length > 0 ||
        groupIds.length > 0 ||
        pinnedIdsToDelete.length > 0 ||
        stackIds.length > 0 ||
        dividerIds.length > 0 ||
        knowledgeIdsToHide.length > 0
      ) {
        deleteOverlaySelection(graphId, {
          stageIds,
          groupIds,
          pinnedNoteIds: pinnedIdsToDelete,
          stackIds,
          dividerIds,
          hideNodeIds: knowledgeIdsToHide,
        });
      }
      if (knowledgeIdsToHide.length > 0) {
        pushToast({
          kind: "info",
          title: `已将 ${knowledgeIdsToHide.length} 张概念卡收进概念抽屉`,
          description: "不会删除知识库原数据，可随时在右上角「概念抽屉」放回或 Ctrl+Z 撤销。",
        });
      }
    },
    [graphId, deleteOverlaySelection, pushToast],
  );

  const handleEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      const customIds = deleted.filter((e) => e.id.startsWith("cedge-")).map((e) => e.id);
      if (customIds.length > 0) {
        deleteOverlaySelection(graphId, { customEdgeIds: customIds });
        setSelectedCustomEdgeId(null);
      }
    },
    [graphId, deleteOverlaySelection],
  );

  const tocSections = useMemo(() => {
    const items: Array<{ id: string; title: string; color: string; x: number; y: number }> = [];
    for (const div of overlay.dividers) {
      items.push({
        id: div.id,
        title: div.title,
        color: div.color,
        x: (div.x ?? -120) + 260,
        y: div.y + 80,
      });
    }
    for (const grp of overlay.groups) {
      items.push({
        id: grp.id,
        title: grp.title,
        color: grp.color,
        x: grp.x + grp.width / 2,
        y: grp.y + grp.height / 2,
      });
    }
    for (const st of overlay.stacks) {
      items.push({
        id: st.id,
        title: st.title,
        color: st.color,
        x: st.x + st.width / 2,
        y: st.y + 110,
      });
    }
    items.sort((a, b) => a.y - b.y);
    return items;
  }, [overlay.dividers, overlay.groups, overlay.stacks]);

  const handleDockCreateNote = useCallback(() => {
    setDrawingActive(false);
    createFreeCardAt(viewportCenterFlow());
  }, [createFreeCardAt, viewportCenterFlow]);

  const handleDockToggleDrawing = useCallback(() => {
    setDrawingActive((v) => !v);
  }, []);

  const handleDockInsertImage = useCallback(() => {
    imageInputRef.current?.click();
  }, []);

  const handleDockToggleSearch = useCallback(() => {
    setSearchOpen((v) => {
      const next = !v;
      if (next) {
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        setSearchQuery("");
      }
      return next;
    });
  }, []);

  const handleDockUndo = useCallback(() => {
    if (undo(graphId)) pushToast({ kind: "info", title: "已撤销白板操作" });
  }, [graphId, undo, pushToast]);

  const handleDockRedo = useCallback(() => {
    if (redo(graphId)) pushToast({ kind: "info", title: "已重做白板操作" });
  }, [graphId, redo, pushToast]);

  const handleDockAddGroup = useCallback(() => {
    const grp = addGroup(graphId);
    pushToast({ kind: "info", title: `已添加分组「${grp.title}」，可将卡片拖入其中` });
  }, [graphId, addGroup, pushToast]);

  const handleDockAddDivider = useCallback(() => {
    const center = viewportCenterFlow();
    const div = addDivider(graphId, { x: center.x - 220, y: center.y });
    pushToast({ kind: "info", title: `已添加分隔线「${div.title}」` });
  }, [graphId, viewportCenterFlow, addDivider, pushToast]);

  const handleDockRequestAutoLayout = useCallback(() => {
    setConfirmAutoLayout(true);
  }, []);

  const handleDockResetLayout = useCallback(() => {
    resetNodePositions(graphId, false);
    setAutoLayoutTrigger((v) => v + 1);
    pushToast({ kind: "info", title: "已重置全部卡片布局（可 Ctrl+Z 撤销）" });
  }, [graphId, resetNodePositions, pushToast]);

  const handleDockEnterFocusMode = useCallback(() => {
    setFocusMode(true);
  }, []);

  const handleExportPoster = useCallback(async () => {
    try {
      const exportDark = useUiStore.getState().resolvedTheme === "dark";
      const rfNodes = getNodes().filter((n) => !n.hidden);
      const rfEdgesList = getEdges();
      const absPosById = new Map<string, { x: number; y: number }>();
      for (const n of rfNodes) {
        absPosById.set(n.id, toAbsolutePoint(n.position, n.parentId, overlay.groups));
      }
      const nodeMap = new Map(rfNodes.map((n) => [n.id, n]));
      const posterNodes: BoardPosterNode[] = rfNodes.map((n) => {
        const abs = absPosById.get(n.id) ?? n.position;
        const w = Number(n.measured?.width ?? n.width ?? 228);
        const h = Number(n.measured?.height ?? n.height ?? 96);
        if (n.type === "knowledgeCard") {
          const d = n.data as KnowledgeCardNodeData;
          const customSurface = d.customColor
            ? resolveStickyCardSurface(d.customColor, exportDark)
            : null;
          return {
            id: n.id,
            label: d.node?.label || "未命名概念",
            subtext:
              (d.customNote?.trim() || cleanKnowledgeNodePreview(d.node?.note))
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 96) || undefined,
            x: abs.x,
            y: abs.y,
            width: w,
            height: h,
            accent: resolveCanvasColor(customSurface?.accent ?? d.spec?.accent, "#0f766e"),
            ...(customSurface ? { surfaceBg: customSurface.bg } : {}),
            kind: "concept",
          };
        }
        if (n.type === "spatialCard") {
          const d = n.data as SpatialCardNodeData;
          const note = d.note;
          const isImage = note?.kind === "image" && Boolean(note?.imageUrl);
          const isLink = note?.kind === "link" && Boolean(note?.linkUrl);
          const isExcerpt = !isImage && (note?.kind === "excerpt" || Boolean(note?.sourceAnchor));
          const surface = resolveStickyCardSurface(note?.color, exportDark);
          const label = isImage
            ? note?.title || note?.imageAlt || note?.sourceAnchor?.sourceTitle || "图片卡片"
            : isLink
              ? note?.title || note?.linkUrl || "网页链接"
              : (isExcerpt ? note?.sourceAnchor?.sourceTitle : note?.title) ||
                note?.title ||
                note?.sourceAnchor?.sourceTitle ||
                "随记卡片";
          const rawSub = isExcerpt
            ? [note?.sourceAnchor?.quote, note?.body].filter(Boolean).join(" — ")
            : isLink
              ? note?.body || note?.linkUrl || ""
              : note?.body || "";
          return {
            id: n.id,
            label,
            subtext: rawSub.replace(/\s+/g, " ").trim().slice(0, 110) || undefined,
            x: abs.x,
            y: abs.y,
            width: w,
            height: isImage ? Math.max(h, 176) : h,
            accent: resolveCanvasColor(surface.accent, "#d97706"),
            surfaceBg: surface.bg,
            kind: isImage ? "image" : isLink ? "link" : isExcerpt ? "excerpt" : "note",
            ...(isImage && note?.imageUrl ? { imageUrl: note.imageUrl } : {}),
          };
        }
        if (n.type === "boardGroup") {
          const d = n.data as GroupNodeData;
          return {
            id: n.id,
            label: d.group?.title || "分组",
            x: abs.x,
            y: abs.y,
            width: d.group?.width ?? w,
            height: d.group?.collapsed ? 48 : (d.group?.height ?? h),
            accent: resolveCanvasColor(d.group?.color, "#2563eb"),
            kind: "group",
          };
        }
        if (n.type === "boardStack") {
          const d = n.data as BoardStackNodeData;
          const preview = (d.items ?? [])
            .slice(0, 2)
            .map((it) => it.title || it.sourceAnchor?.quote || it.body)
            .filter(Boolean)
            .join(" · ");
          return {
            id: n.id,
            label: d.stack?.title || "卡片栈",
            subtext: preview.slice(0, 96) || undefined,
            x: abs.x,
            y: abs.y,
            width: d.stack?.width ?? w,
            height: h,
            accent: resolveCanvasColor(d.stack?.color, "#0f766e"),
            kind: "group",
          };
        }
        if (n.type === "boardDivider") {
          const d = n.data as BoardDividerNodeData;
          return {
            id: n.id,
            label: d.divider?.title || "章节分隔",
            x: abs.x,
            y: abs.y,
            width: Math.min(w, 320),
            height: 44,
            accent: resolveCanvasColor(d.divider?.color, "#0f766e"),
            kind: "group",
          };
        }
        const dataObj = (n.data ?? {}) as Record<string, unknown>;
        const label =
          typeof dataObj.title === "string" && dataObj.title.trim() ? dataObj.title : "白板卡片";
        return {
          id: n.id,
          label,
          x: abs.x,
          y: abs.y,
          width: w,
          height: h,
          accent: resolveCanvasColor(dataObj.color, "#2563eb"),
          kind: "concept",
        };
      });
      const posterEdges = rfEdgesList
        .map((e) => {
          const src = nodeMap.get(e.source);
          const dst = nodeMap.get(e.target);
          if (!src || !dst) return null;
          const srcAbs = absPosById.get(src.id) ?? src.position;
          const dstAbs = absPosById.get(dst.id) ?? dst.position;
          const sw = Number(src.measured?.width ?? src.width ?? 220);
          const sh = Number(src.measured?.height ?? src.height ?? 96);
          const dw = Number(dst.measured?.width ?? dst.width ?? 220);
          const dh = Number(dst.measured?.height ?? dst.height ?? 96);
          return {
            fromX: srcAbs.x + sw / 2,
            fromY: srcAbs.y + sh / 2,
            toX: dstAbs.x + dw / 2,
            toY: dstAbs.y + dh / 2,
            label: typeof e.label === "string" ? e.label : undefined,
            color:
              typeof e.style?.stroke === "string" ? resolveCanvasColor(e.style.stroke) : undefined,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      const { renderBoardPoster } = await import("../../lib/posterExport");
      const rendered = await renderBoardPoster({
        title:
          boardTitle?.trim() ||
          (graphId.startsWith("source-board:") ? "空间阅读白板" : "线索白板"),
        nodes: posterNodes,
        edges: posterEdges,
        strokes: strokes.map((st) => ({
          points: st.points,
          color: st.color,
          width: st.width,
          kind: st.kind,
          opacity: st.opacity,
        })),
        dark: exportDark,
      });
      setPreviewPoster(rendered);
    } catch {
      pushToast({ kind: "error", title: "白板海报生成失败" });
    }
  }, [getNodes, getEdges, overlay.groups, boardTitle, graphId, strokes, pushToast]);

  const currentDefaultPalette = useMemo(
    () => CARD_COLOR_PALETTE.find((c) => c.value === defaultCardColor) ?? CARD_COLOR_PALETTE[0],
    [defaultCardColor],
  );

  if (!layoutReady) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-[var(--ink-muted)] bg-[var(--bg-app)]">
        正在排布线索白板…
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div
        ref={wrapperRef}
        onDoubleClick={handlePaneDoubleClick}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
        onMouseLeave={handleNodeMouseLeave}
        onPointerDownCapture={() => {
          if (spacePanning) setSpaceGrabbing(true);
        }}
        onPointerUpCapture={() => {
          if (spaceGrabbing) setSpaceGrabbing(false);
        }}
        className={cn(
          "relative h-full w-full v2-board-stage",
          canvasTint === "warm" && "v2-board-tint-warm",
          canvasTint === "mist" && "v2-board-tint-mist",
          canvasTint === "sage" && "v2-board-tint-sage",
          dropActive && "v2-board-drop-active",
          spacePanning && "v2-board-space-pan",
          spacePanning && spaceGrabbing && "is-grabbing",
        )}
      >
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              void createImageCardFromFile(file, viewportCenterFlow());
            }
          }}
        />

        {/* Focus / Presentation Mode minimalist exit pill */}
        {focusMode ? (
          <button
            type="button"
            data-glass-container="true"
            onClick={() => setFocusMode(false)}
            className="v2-glass-bar v2-board-focus-exit absolute text-[var(--ink-primary)] hover:text-[var(--accent)]"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            退出演示 (P / Esc)
          </button>
        ) : null}

        {/* Top Compact Clue Preset Bar + View Density + Concept Tray + Tag Filter */}
        {!focusMode ? (
          <div
            data-glass-container="true"
            className={cn(
              "v2-glass-bar v2-board-clue-bar absolute",
              isNarrowCanvas && "flex-nowrap whitespace-nowrap",
            )}
          >
            {CLUE_EDGE_PRESETS.map((preset, idx) => (
              <button
                key={preset.label}
                type="button"
                title={`连线预设：${preset.label}（双击建卡 · 按 D 自由手绘 · Ctrl+F 搜索）`}
                onClick={() => setCluePresetIdx(idx)}
                className="v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors"
                style={{
                  backgroundColor: cluePresetIdx === idx ? `${preset.color}1f` : "transparent",
                  color: cluePresetIdx === idx ? preset.color : "var(--ink-secondary)",
                  fontWeight: cluePresetIdx === idx ? 600 : 400,
                }}
              >
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: preset.color }} />
                {preset.label}
              </button>
            ))}
            {supportsDensityModes ? (
              <>
                <span className="h-3.5 w-px bg-[var(--border-default)] shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    const nextMode: BoardViewMode =
                      effectiveViewMode === "curated"
                        ? "core"
                        : effectiveViewMode === "core"
                          ? "all"
                          : "curated";
                    setCanvasAppearance(graphId, { viewMode: nextMode });
                    pushToast({
                      kind: "info",
                      title:
                        nextMode === "curated"
                          ? "已切回「精选核心」工作台（其余概念随时在概念抽屉取用）"
                          : nextMode === "core"
                            ? "已展开全部关联网络"
                            : `已展开全量 ${nodes.length} 张概念卡`,
                    });
                  }}
                  title="点击切换展示密度：精选核心 → 关联网络 → 全量概念"
                  className={cn(
                    "v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors",
                    effectiveViewMode !== "all"
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <Network className="h-3 w-3 shrink-0" />
                  {effectiveViewMode === "curated"
                    ? `精选 (${visibleKnowledgeNodes.length}/${nodes.length})`
                    : effectiveViewMode === "core"
                      ? `关联 (${visibleKnowledgeNodes.length}/${nodes.length})`
                      : `全部 (${visibleKnowledgeNodes.length})`}
                </button>
              </>
            ) : null}
            {offBoardConcepts.length > 0 || conceptTrayOpen ? (
              <>
                <span className="h-3.5 w-px bg-[var(--border-default)] shrink-0" />
                <button
                  type="button"
                  onClick={() => setConceptTrayOpen((v) => !v)}
                  title="打开概念抽屉，按需搜出并摆上白板"
                  className={cn(
                    "v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors",
                    conceptTrayOpen
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <PanelRightOpen className="h-3 w-3 shrink-0" />
                  抽屉
                  <span className="tabular-nums opacity-80">{offBoardConcepts.length}</span>
                </button>
              </>
            ) : null}
            {activeTagFilter ? (
              <>
                <span className="h-3.5 w-px bg-[var(--border-default)] shrink-0" />
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <span>#{activeTagFilter}</span>
                  <X className="h-3 w-3" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}

        {/* Freehand SVG Drawing Toolbar when Drawing Mode (D) is active */}
        {drawingActive && !focusMode ? (
          <div
            role="toolbar"
            aria-label="自由手绘涂鸦工具条"
            data-glass-container="true"
            className="v2-glass-surface v2-board-drawing-bar v2-popover-content absolute"
          >
            {(
              [
                { id: "pen", label: "画笔", icon: PenTool },
                { id: "highlighter", label: "荧光笔", icon: Highlighter },
                { id: "arrow", label: "手绘箭头", icon: ArrowUpRight },
                { id: "eraser", label: "橡皮擦", icon: Eraser },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isAct = drawingTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDrawingTool(item.id)}
                  className={cn(
                    "h-6 px-2 rounded-full text-xs inline-flex items-center gap-1 transition-colors whitespace-nowrap",
                    isAct
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {item.label}
                </button>
              );
            })}
            <span className="h-4 w-px bg-[var(--border-default)] shrink-0" />
            {DRAWING_INK_PALETTE.map((ink) => (
              <button
                key={ink.value}
                type="button"
                title={ink.label}
                aria-label={`画笔颜色 ${ink.label}`}
                onClick={() => {
                  setDrawingColor(ink.value);
                  if (drawingTool === "eraser") setDrawingTool("pen");
                }}
                className={cn(
                  "h-4 w-4 rounded-full transition-transform hover:scale-110 shrink-0",
                  drawingColor === ink.value &&
                    drawingTool !== "eraser" &&
                    "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
                )}
                style={{ backgroundColor: ink.value }}
              />
            ))}
            <span className="h-4 w-px bg-[var(--border-default)] shrink-0" />
            {(
              [
                { w: 3, label: "细" },
                { w: 5, label: "中" },
                { w: 8, label: "粗" },
              ] as const
            ).map((sz) => (
              <button
                key={sz.w}
                type="button"
                onClick={() => setDrawingWidth(sz.w)}
                className={cn(
                  "h-6 px-1.5 rounded-full text-[11px] transition-colors",
                  drawingWidth === sz.w
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                {sz.label}
              </button>
            ))}
            {strokes.length > 0 ? (
              <>
                <span className="h-4 w-px bg-[var(--border-default)] shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    clearStrokes(graphId);
                    pushToast({ kind: "info", title: "已清空手绘涂鸦（可 Ctrl+Z 撤销）" });
                  }}
                  className="h-6 px-2 rounded-full text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] whitespace-nowrap"
                >
                  清空 ({strokes.length})
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => setDrawingActive(false)}
              className="h-6 px-2 rounded-full text-xs font-medium bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap"
            >
              完成
            </button>
          </div>
        ) : null}

        {/* In-Board Ctrl+F Spotlight Search Pill */}
        {searchOpen ? (
          <div
            role="search"
            aria-label="白板内搜索"
            data-glass-container="true"
            className="v2-glass-surface v2-board-search-pill v2-popover-content absolute"
          >
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
            <input
              ref={searchInputRef}
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchMatchIdx(0);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  setSearchOpen(false);
                  setSearchQuery("");
                } else if (e.key === "Enter" && searchMatchIds.length > 0) {
                  e.preventDefault();
                  const delta = e.shiftKey ? -1 : 1;
                  const nextIdx =
                    (searchMatchIdx + delta + searchMatchIds.length) % searchMatchIds.length;
                  setSearchMatchIdx(nextIdx);
                  focusBoardElementById(searchMatchIds[nextIdx]);
                }
              }}
              placeholder="搜索白板卡片、摘录、标签…"
              className="w-44 bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            {normalizedSearch ? (
              <span className="text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
                {searchMatchIds.length > 0 ? `${searchMatchIdx + 1}/${searchMatchIds.length}` : "0/0"}
              </span>
            ) : null}
            {searchMatchIds.length > 0 ? (
              <div className="inline-flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="上一个匹配"
                  onClick={() => {
                    const nextIdx =
                      (searchMatchIdx - 1 + searchMatchIds.length) % searchMatchIds.length;
                    setSearchMatchIdx(nextIdx);
                    focusBoardElementById(searchMatchIds[nextIdx]);
                  }}
                  className="h-5 w-5 rounded-full inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="下一个匹配"
                  onClick={() => {
                    const nextIdx = (searchMatchIdx + 1) % searchMatchIds.length;
                    setSearchMatchIdx(nextIdx);
                    focusBoardElementById(searchMatchIds[nextIdx]);
                  }}
                  className="h-5 w-5 rounded-full inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
            {offBoardSearchHits > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setTrayQuery(searchQuery);
                  setConceptTrayOpen(true);
                }}
                className="px-2 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium whitespace-nowrap"
              >
                抽屉 +{offBoardSearchHits}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="关闭白板搜索"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              className="h-5 w-5 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Inline Floating Glass Inspector when a Custom Edge is selected */}
        {selectedCustomEdge ? (
          <div
            role="region"
            aria-label="编辑连线属性"
            data-glass-container="true"
            className="v2-glass-surface v2-edge-inspector-pill v2-popover-content absolute"
          >
            <input
              value={selectedCustomEdge.label}
              onChange={(e) =>
                updateCustomEdge(graphId, selectedCustomEdge.id, { label: e.target.value })
              }
              placeholder="关系标签（可空）"
              aria-label="连线标签"
              className="h-6 w-28 px-2 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex items-center gap-1">
              {CARD_COLOR_PALETTE.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() =>
                    updateCustomEdge(graphId, selectedCustomEdge.id, { color: c.value })
                  }
                  className={cn(
                    "h-3.5 w-3.5 rounded-full transition-transform hover:scale-110",
                    selectedCustomEdge.color === c.value &&
                      "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
                  )}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
            <span className="h-4 w-px bg-[var(--border-default)]" />
            <SimpleTooltip label="切换曲线 / 直线" side="bottom">
              <button
                type="button"
                onClick={() =>
                  updateCustomEdge(graphId, selectedCustomEdge.id, {
                    curve: selectedCustomEdge.curve === "straight" ? "bezier" : "straight",
                  })
                }
                className={cn(
                  "h-6 px-2 rounded-lg text-xs inline-flex items-center gap-1 transition-colors",
                  selectedCustomEdge.curve !== "straight"
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <Spline className="h-3 w-3" />
                {selectedCustomEdge.curve === "straight" ? "直线" : "曲线"}
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="切换方向箭头" side="bottom">
              <button
                type="button"
                onClick={() =>
                  updateCustomEdge(graphId, selectedCustomEdge.id, {
                    directed: selectedCustomEdge.directed === false,
                  })
                }
                className={cn(
                  "h-6 px-2 rounded-lg text-xs inline-flex items-center gap-1 transition-colors",
                  selectedCustomEdge.directed !== false
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <ArrowRight className="h-3 w-3" />
                箭头
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="反转连线方向" side="bottom">
              <button
                type="button"
                aria-label="反转方向"
                onClick={() => reverseCustomEdge(graphId, selectedCustomEdge.id)}
                className="h-6 w-6 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <ArrowLeftRight className="h-3 w-3" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="切换流动光点" side="bottom">
              <button
                type="button"
                onClick={() =>
                  updateCustomEdge(graphId, selectedCustomEdge.id, {
                    animated: !selectedCustomEdge.animated,
                  })
                }
                className={cn(
                  "h-6 px-2 rounded-lg text-xs inline-flex items-center gap-1 transition-colors",
                  selectedCustomEdge.animated
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <Sparkles className="h-3 w-3" />
                流动
              </button>
            </SimpleTooltip>
            <button
              type="button"
              aria-label="删除连线"
              onClick={() => {
                removeCustomEdge(graphId, selectedCustomEdge.id);
                setSelectedCustomEdgeId(null);
              }}
              className="h-6 w-6 inline-flex items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Compact Progressive-Disclosure Left Tool Dock */}
        {!focusMode ? (
          <BoardToolDock
            drawingActive={drawingActive}
            searchOpen={searchOpen}
            canUndo={canUndo}
            canRedo={canRedo}
            onCreateNote={handleDockCreateNote}
            onToggleDrawing={handleDockToggleDrawing}
            onInsertImage={handleDockInsertImage}
            onToggleSearch={handleDockToggleSearch}
            onUndo={handleDockUndo}
            onRedo={handleDockRedo}
            onRequestAddNode={onRequestAddNode}
            onAddGroup={handleDockAddGroup}
            onAddStack={handleStackSelected}
            onAddDivider={handleDockAddDivider}
            onRequestAutoLayout={handleDockRequestAutoLayout}
            onResetLayout={handleDockResetLayout}
            onEnterFocusMode={handleDockEnterFocusMode}
            onExportStructuredNote={handleExportToStructuredNote}
            onExportPoster={() => void handleExportPoster()}
          />
        ) : null}

        {/* Right-Side Concept Curation Drawer: search & pull off-board concepts onto the canvas on demand */}
        {conceptTrayOpen && !focusMode ? (
          <aside aria-label="概念抽屉" className="v2-board-concept-tray">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-default)]">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  概念抽屉
                  <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-muted)] tabular-nums">
                    {offBoardConcepts.length} 个未摆上画布
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭概念抽屉"
                onClick={() => setConceptTrayOpen(false)}
                className="h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="p-2.5 border-b border-[var(--border-default)] space-y-2">
              <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)]">
                <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                <input
                  value={trayQuery}
                  onChange={(e) => setTrayQuery(e.target.value)}
                  placeholder="搜索未上板概念…"
                  className="w-full bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                />
                {trayQuery ? (
                  <button
                    type="button"
                    aria-label="清空抽屉搜索"
                    onClick={() => setTrayQuery("")}
                    className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
              {overlay.hiddenNodeIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    showAllHiddenNodes(graphId);
                    pushToast({ kind: "info", title: "已恢复全部已收纳概念" });
                  }}
                  className="w-full h-7 rounded-lg border border-[var(--border-default)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  恢复全部已收纳 ({overlay.hiddenNodeIds.length})
                </button>
              ) : null}
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {filteredTrayConcepts.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-[var(--ink-muted)]">
                  {offBoardConcepts.length === 0
                    ? "全部概念都已摆放在画布上。"
                    : "没有匹配的未上板概念。"}
                </div>
              ) : (
                filteredTrayConcepts.map((item) => {
                  const preview = cleanKnowledgeNodePreview(item.note);
                  const deg = relationCountByNodeId.get(item.id) ?? 0;
                  return (
                    <div
                      key={item.id}
                      draggable
                      title="拖拽到画布指定位置（支持直接放入分组框），或点击右侧「+ 上板」"
                      onDragStart={(e) => {
                        const payload: DroppedConceptPayload = {
                          nodeId: item.id,
                          label: item.label,
                        };
                        e.dataTransfer.setData(NEXUS_CONCEPT_MIME, JSON.stringify(payload));
                        e.dataTransfer.setData("text/plain", item.label);
                        e.dataTransfer.effectAllowed = "copyMove";
                      }}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 space-y-1 hover:border-[var(--accent)] transition-colors cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--ink-primary)] leading-snug line-clamp-2">
                          {item.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const center = viewportCenterFlow();
                            const target = {
                              x: center.x - 110 + (Math.random() * 40 - 20),
                              y: center.y - 44 + (Math.random() * 40 - 20),
                            };
                            showNodes(graphId, [item.id], target);
                            setSelectedIds(new Set([item.id]));
                            onSelectNode(item.id);
                            window.requestAnimationFrame(() => {
                              void setCenter(target.x + 110, target.y + 44, {
                                zoom: 1.0,
                                duration: motionDuration(220),
                              });
                            });
                          }}
                          className="shrink-0 h-6 px-2 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium hover:opacity-90 inline-flex items-center gap-0.5"
                        >
                          <Plus className="h-3 w-3" />
                          上板
                        </button>
                      </div>
                      {preview ? (
                        <p className="text-[11px] text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                          {preview}
                        </p>
                      ) : null}
                      {deg > 0 ? (
                        <p className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                          关联 {deg} 条线索
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        ) : null}

        {/* Right-Edge Minimalist Section TOC Dots */}
        {!focusMode && !conceptTrayOpen && tocSections.length > 0 ? (
          <nav
            aria-label="白板分区大纲"
            data-glass-container="true"
            className="v2-glass-bar v2-board-section-toc absolute"
          >
            {tocSections.map((sec) => (
              <SimpleTooltip key={sec.id} label={sec.title} side="left">
                <button
                  type="button"
                  aria-label={`跳转到 ${sec.title}`}
                  onClick={() =>
                    void setCenter(sec.x, sec.y, { zoom: 0.95, duration: motionDuration(280) })
                  }
                  className="h-3 w-3 rounded-full transition-transform hover:scale-110"
                  style={{ backgroundColor: sec.color }}
                />
              </SimpleTooltip>
            ))}
          </nav>
        ) : null}

        {/* Ultra-Compact Bottom-Left Studio Pill: Single Color-Dot Popover + Snap + Drawing Indicator */}
        {!focusMode ? (
          <div
            aria-label="画布快捷偏好"
            data-glass-container="true"
            className="v2-glass-bar v2-board-bottom-left-bar absolute"
          >
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title={`新建卡片默认色：${currentDefaultPalette.label}（点击切换）`}
                  aria-label="切换新建卡片默认配色"
                  className="h-5 w-5 rounded-full inline-flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20 shadow-xs"
                    style={{
                      backgroundColor: isDark
                        ? currentDefaultPalette.border
                        : currentDefaultPalette.lightBg,
                    }}
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                side="top"
                sideOffset={10}
                style={{ padding: 8 }}
                className="w-auto rounded-2xl"
              >
                <p className="text-[10px] font-medium text-[var(--ink-muted)] px-1 pb-1.5">
                  新建卡片默认配色
                </p>
                <div className="flex items-center gap-1.5">
                  {CARD_COLOR_PALETTE.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      title={c.label}
                      aria-label={`默认卡片色 ${c.label}`}
                      onClick={() => setCanvasAppearance(graphId, { defaultCardColor: c.value })}
                      className={cn(
                        "h-4.5 w-4.5 rounded-full border border-black/15 transition-transform hover:scale-110",
                        defaultCardColor === c.value &&
                          "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
                      )}
                      style={{ backgroundColor: isDark ? c.border : c.lightBg }}
                    />
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            <span className="h-3.5 w-px bg-[var(--border-default)]" aria-hidden="true" />

            <SimpleTooltip
              label={snapToGrid ? "智能对齐与网格吸附已开启（点击关闭）" : "开启智能对齐与网格吸附"}
              side="top"
            >
              <button
                type="button"
                aria-label="切换智能对齐与网格吸附"
                aria-pressed={snapToGrid}
                onClick={() => setCanvasAppearance(graphId, { snapToGrid: !snapToGrid })}
                className={cn(
                  "h-6 w-6 rounded-full inline-flex items-center justify-center transition-colors",
                  snapToGrid
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <Magnet className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>

            {drawingActive || strokes.length > 0 ? (
              <SimpleTooltip label={drawingActive ? "退出手绘 (D)" : "自由手绘 (D)"} side="top">
                <button
                  type="button"
                  aria-label="手绘状态切换"
                  aria-pressed={drawingActive}
                  onClick={() => setDrawingActive((v) => !v)}
                  className={cn(
                    "h-6 px-1.5 rounded-full text-[11px] inline-flex items-center gap-1 tabular-nums transition-colors",
                    drawingActive
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <PenTool className="h-3 w-3" />
                  {strokes.length > 0 ? <span>{strokes.length}</span> : null}
                </button>
              </SimpleTooltip>
            ) : null}
          </div>
        ) : null}

        {/* Bottom Floating Selection & Alignment Toolbar */}
        {!focusMode && selectedIds.size > 0 && (selectedCardItems.length > 0 || hasDeletableOverlay) ? (
          <div
            role="toolbar"
            aria-label="多选编排工具条"
            data-glass-container="true"
            className="v2-glass-bar v2-board-selection-bar absolute"
          >
            <span className="px-2 text-xs font-medium text-[var(--ink-primary)] tabular-nums">
              已选 {selectedIds.size} 项
            </span>

            {unlockedSelectedCards.some((it) => !it.parentId) ? (
              <SimpleTooltip label="将所选卡片编组（Ctrl+G）" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  onClick={handleGroupSelected}
                >
                  <Group className="h-3.5 w-3.5" />
                  编组
                </button>
              </SimpleTooltip>
            ) : null}

            {selectedCardItems.some((it) => it.isPinned && !it.parentId) ? (
              <SimpleTooltip label="将所选自由卡/摘录卡叠成卡片栈（L）" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  onClick={handleStackSelected}
                >
                  <Layers className="h-3.5 w-3.5" />
                  堆叠
                </button>
              </SimpleTooltip>
            ) : null}

            {hasGroupedSelection ? (
              <SimpleTooltip label="移出当前分组" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  onClick={handleDetachSelected}
                >
                  <Ungroup className="h-3.5 w-3.5" />
                  移出分组
                </button>
              </SimpleTooltip>
            ) : null}

            {unlockedSelectedCards.length >= 2 ? (
              <>
                <span className="v2-board-sel-sep" aria-hidden="true" />
                <SimpleTooltip label="左对齐" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="左对齐"
                    onClick={() => handleAlign("left")}
                  >
                    <AlignStartVertical className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="水平居中" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="水平居中"
                    onClick={() => handleAlign("centerX")}
                  >
                    <AlignCenterVertical className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="右对齐" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="右对齐"
                    onClick={() => handleAlign("right")}
                  >
                    <AlignEndVertical className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="顶对齐" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="顶对齐"
                    onClick={() => handleAlign("top")}
                  >
                    <AlignStartHorizontal className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="垂直居中" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="垂直居中"
                    onClick={() => handleAlign("centerY")}
                  >
                    <AlignCenterHorizontal className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="底对齐" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="底对齐"
                    onClick={() => handleAlign("bottom")}
                  >
                    <AlignEndHorizontal className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="水平均匀分布（需 3 项以上）" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="水平均匀分布"
                    disabled={unlockedSelectedCards.length < 3}
                    onClick={() => handleAlign("distributeH")}
                  >
                    <AlignHorizontalSpaceAround className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="垂直均匀分布（需 3 项以上）" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="垂直均匀分布"
                    disabled={unlockedSelectedCards.length < 3}
                    onClick={() => handleAlign("distributeV")}
                  >
                    <AlignVerticalSpaceAround className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
              </>
            ) : null}

            {selectedCardItems.length > 0 ? (
              <>
                <span className="v2-board-sel-sep" aria-hidden="true" />
                <div
                  role="group"
                  aria-label="批量修改卡片配色"
                  className="inline-flex items-center gap-1 px-1"
                >
                  {CARD_COLOR_PALETTE.map((c) => (
                    <SimpleTooltip key={c.value} label={`批量改色：${c.label}`} side="top">
                      <button
                        type="button"
                        aria-label={`批量改色 ${c.label}`}
                        onClick={() => handleBatchRecolorSelected(c.value)}
                        className="h-4 w-4 rounded-full border border-black/15 transition-transform hover:scale-110 shrink-0"
                        style={{ backgroundColor: isDark ? c.border : c.lightBg }}
                      />
                    </SimpleTooltip>
                  ))}
                </div>
                <span className="v2-board-sel-sep" aria-hidden="true" />
                <SimpleTooltip
                  label={allSelectedLocked ? "解锁位置" : "锁定位置（不可拖拽，仍可查看）"}
                  side="top"
                >
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    onClick={handleToggleLock}
                  >
                    {allSelectedLocked ? (
                      <Unlock className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    {allSelectedLocked ? "解锁" : "锁定"}
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="置于顶层" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="置于顶层"
                    onClick={() =>
                      adjustNodeLayer(
                        graphId,
                        selectedCardItems.map((i) => i.id),
                        "front",
                      )
                    }
                  >
                    <ArrowUpToLine className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip label="置于底层" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn"
                    aria-label="置于底层"
                    onClick={() =>
                      adjustNodeLayer(
                        graphId,
                        selectedCardItems.map((i) => i.id),
                        "back",
                      )
                    }
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
              </>
            ) : null}

            {hasDeletableOverlay ? (
              <>
                <span className="v2-board-sel-sep" aria-hidden="true" />
                <SimpleTooltip label="删除所选白板元素" side="top">
                  <button
                    type="button"
                    className="v2-pressable v2-board-sel-btn text-[var(--danger)]"
                    onClick={handleDeleteSelectedOverlay}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除
                  </button>
                </SimpleTooltip>
              </>
            ) : null}
          </div>
        ) : null}

        <ReactFlow
          nodes={effectiveRfNodes}
          edges={rfEdges}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={RF_FIT_VIEW_OPTIONS}
          minZoom={0.25}
          maxZoom={1.8}
          zoomOnScroll
          zoomOnDoubleClick={false}
          nodesDraggable={!spacePanning}
          nodesConnectable={!spacePanning}
          selectionOnDrag={!spacePanning}
          panOnDrag={spacePanning ? true : RF_PAN_ON_DRAG}
          multiSelectionKeyCode="Shift"
          deleteKeyCode={editingNoteId ? null : RF_DELETE_KEYS}
          snapToGrid={false}
          elevateNodesOnSelect
          onNodesChange={handleNodesChange}
          onSelectionChange={handleSelectionChange}
          onConnectStart={handleConnectStart}
          onConnect={handleConnect}
          onConnectEnd={handleConnectEnd}
          onNodeDragStart={handleNodeMouseLeave}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onMoveStart={handleNodeMouseLeave}
          onNodesDelete={handleNodesDelete}
          onEdgesDelete={handleEdgesDelete}
          onNodeMouseEnter={handleNodeMouseEnter}
          onNodeMouseLeave={handleNodeMouseLeave}
          onNodeClick={handleNodeClick}
          onNodeDoubleClick={handleNodeDoubleClick}
          onEdgeClick={handleEdgeClick}
          onPaneClick={handlePaneClick}
          proOptions={RF_PRO_OPTIONS}
        >
          {canvasBg !== "plain" ? (
            <Background
              variant={canvasBg === "grid" ? BackgroundVariant.Lines : BackgroundVariant.Dots}
              gap={canvasBg === "grid" ? 24 : 18}
              size={canvasBg === "grid" ? 0.6 : 1.1}
              color="var(--border-strong)"
            />
          ) : null}
          <BoardSnapGuides guides={snapGuides} />
          <BoardDrawingLayer
            strokes={strokes}
            active={drawingActive && !spacePanning}
            tool={drawingTool}
            color={drawingColor}
            strokeWidth={drawingWidth}
            isDark={isDark}
            onCommitStroke={(input) => addStroke(graphId, input)}
            onEraseStroke={(strokeId) => removeStroke(graphId, strokeId)}
          />
          {!focusMode && showMinimap ? (
            <MiniMap
              pannable
              zoomable
              position="bottom-right"
              style={{
                marginBottom: 52,
                marginRight: 14,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: 16,
              }}
              maskColor={isDark ? "rgba(10, 11, 14, 0.58)" : "rgba(236, 239, 244, 0.65)"}
            />
          ) : null}
          {!focusMode ? (
            <ZoomDock
              showMinimap={showMinimap}
              onToggleMinimap={() => setShowMinimap((v) => !v)}
              canvasBg={canvasBg}
              canvasTint={canvasTint}
              onChangeAppearance={(patch) => setCanvasAppearance(graphId, patch)}
            />
          ) : null}
        </ReactFlow>

        {/* Auto-layout confirmation dialog */}
        <Dialog open={confirmAutoLayout} onOpenChange={setConfirmAutoLayout}>
          <DialogContent
            title="确认自动整理白板？"
            description="将使用自动排布算法重新排列未锁定且未分组的卡片，可能覆盖当前手动调整的位置。已锁定卡片与分组内卡片保持不动，整理后也可按 Ctrl+Z 撤销。"
            className="max-w-md"
          >
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirmAutoLayout(false)}>
                取消
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  resetNodePositions(graphId, true);
                  setAutoLayoutTrigger((v) => v + 1);
                  setConfirmAutoLayout(false);
                  pushToast({ kind: "info", title: "已重新整理未锁定卡片布局（可 Ctrl+Z 撤销）" });
                }}
              >
                确认自动整理
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {previewPoster ? (
          <Suspense fallback={null}>
            <LazyPosterPreviewDialog
              poster={previewPoster}
              onClose={() => setPreviewPoster(null)}
            />
          </Suspense>
        ) : null}

        <Dialog open={Boolean(previewImage)} onOpenChange={(open) => !open && setPreviewImage(null)}>
          <DialogContent
            title={previewImage?.alt || "图片预览"}
            className="max-w-4xl"
          >
            {previewImage ? (
              <div className="flex items-center justify-center max-h-[75vh] overflow-auto rounded-xl bg-[var(--bg-subtle)] p-2">
                <MarkdownImage
                  src={previewImage.url}
                  alt={previewImage.alt}
                  className="!my-0 max-h-[70vh] !border-0"
                />
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(previewTable)} onOpenChange={(open) => !open && setPreviewTable(null)}>
          <DialogContent
            title={previewTable?.title || previewTable?.sourceAnchor?.sourceTitle || "完整表格"}
            className="max-w-5xl"
          >
            {previewTable ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {previewTable.sourceAnchor ? (
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToSourceAnchor?.(previewTable.sourceAnchor!);
                          setPreviewTable(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--accent)] hover:underline max-w-full"
                      >
                        <span className="truncate">{previewTable.sourceAnchor.sourceTitle}</span>
                        {typeof previewTable.sourceAnchor.page === "number" &&
                        previewTable.sourceAnchor.page > 0 ? (
                          <span className="shrink-0 tabular-nums">
                            · 第 {previewTable.sourceAnchor.page} 页
                          </span>
                        ) : null}
                        <ArrowUpRight className="h-3 w-3 shrink-0" />
                      </button>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!previewTable.body) return;
                      void navigator.clipboard
                        ?.writeText(previewTable.body)
                        .then(() => pushToast({ kind: "success", title: "已复制原始 Markdown 表格" }))
                        .catch(() => pushToast({ kind: "error", title: "复制失败，请检查剪贴板权限" }));
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    复制 Markdown
                  </Button>
                </div>
                <div className="v2-board-table-scroll max-h-[72vh] rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
                  <MarkdownView
                    content={previewTable.body}
                    className="v2-board-table-md is-expanded"
                  />
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}

export function RelationGraphCanvas(props: RelationGraphCanvasProps) {
  return (
    <ReactFlowProvider>
      <RelationGraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
