import {
  memo,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cardResizePatch } from "../../lib/boardOverlayUtils";
import { Handle, Position, useViewport, type NodeProps } from "@xyflow/react";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cog,
  Compass,
  Copy,
  Expand,
  ExternalLink,
  EyeOff,
  FileText,
  Globe,
  Image as ImageIcon,
  Info,
  Layers,
  Lock,
  Pencil,
  Plus,
  Sigma,
  Sparkles,
  Table2,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { GraphNode } from "../../../types";
import { MarkdownImage, MarkdownView } from "../../components/markdown/MarkdownView";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import {
  cleanKnowledgeNodePreview,
  extractCardTags,
  resolveStickyCardSurface,
  toggleChecklistLine,
} from "../../lib/boardOverlayUtils";
import { cn } from "../../lib/cn";
import {
  CARD_COLOR_PALETTE,
  type BoardDivider,
  type BoardGroup,
  type BoardPinnedNote,
  type BoardSourceAnchor,
  type BoardStack,
} from "../../stores/boardStore";

export type NodeSemanticKind =
  | "question"
  | "conclusion"
  | "method"
  | "case"
  | "formula"
  | "concept"
  | "source";

export type NodeVisualSpec = {
  kind: NodeSemanticKind;
  width: number;
  height: number;
  accent: string;
  softBg: string;
  cardBg: string;
  borderColor: string;
  borderRadius: number;
  accentBar: "left" | "top" | "dashed";
  label: string;
};

export type GroupNodeData = {
  group: BoardGroup;
  childCount: number;
  onRename: (groupId: string, nextTitle: string) => void;
  onToggleCollapse: (groupId: string) => void;
  onRemove: (groupId: string) => void;
};

export type KnowledgeCardNodeData = {
  node: GraphNode;
  spec: NodeVisualSpec;
  isDark: boolean;
  isSelected: boolean;
  isEndpoint: boolean;
  isDimmed: boolean;
  isSearchMatch?: boolean;
  locked: boolean;
  connected: boolean;
  multiSelected: boolean;
  customColor?: string;
  customWidth?: number;
  customHeight?: number;
  collapsed?: boolean;
  customNote?: string;
  hasLinkedSource?: boolean;
  onRecolor?: (nodeId: string, color: string) => void;
  onResize?: (nodeId: string, patch: CardSize) => void;
  onToggleFold?: (nodeId: string, collapsed: boolean) => void;
  onUpdateCustomNote?: (nodeId: string, customNote: string) => void;
  onHideNode?: (nodeId: string) => void;
  onSpawnConnectedNote?: (nodeId: string) => void;
  onInspectDetails?: (nodeId: string) => void;
  onJumpToSource?: (nodeId: string) => void;
};

export type SpatialCardNodeData = {
  note: BoardPinnedNote;
  isDark: boolean;
  isDimmed?: boolean;
  isSearchMatch?: boolean;
  locked: boolean;
  connected: boolean;
  autoEdit: boolean;
  activeTag?: string | null;
  onEditDone: (noteId: string) => void;
  onUpdate: (
    noteId: string,
    patch: Partial<
      Pick<BoardPinnedNote, "title" | "body" | "color" | "heading" | "width" | "height" | "collapsed">
    >,
  ) => void;
  onSpawnChild: (parentNote: BoardPinnedNote) => void;
  onRemove: (noteId: string) => void;
  onJumpToAnchor?: (anchor: BoardSourceAnchor) => void;
  onPreviewImage?: (payload: { url: string; alt: string }) => void;
  onPreviewTable?: (note: BoardPinnedNote) => void;
  onSelectTag?: (tag: string) => void;
};

export type BoardStackNodeData = {
  stack: BoardStack;
  items: BoardPinnedNote[];
  isDark: boolean;
  connected: boolean;
  onRename: (stackId: string, title: string) => void;
  onRecolor: (stackId: string, color: string) => void;
  onToggleCollapse: (stackId: string) => void;
  onAddCard: (stackId: string) => void;
  onDetachCard: (noteId: string) => void;
  onRemoveCard: (noteId: string) => void;
  onRemoveStack: (stackId: string) => void;
  onJumpToAnchor?: (anchor: BoardSourceAnchor) => void;
};

export type BoardDividerNodeData = {
  divider: BoardDivider;
  onRename: (dividerId: string, title: string) => void;
  onRecolor: (dividerId: string, color: string) => void;
  onRemove: (dividerId: string) => void;
};

function renderNodeIcon(kind: NodeSemanticKind): ReactNode {
  switch (kind) {
    case "question":
      return <Compass className="h-3 w-3 shrink-0" />;
    case "conclusion":
      return <Sparkles className="h-3 w-3 shrink-0" />;
    case "method":
      return <Cog className="h-3 w-3 shrink-0" />;
    case "case":
      return <Bookmark className="h-3 w-3 shrink-0" />;
    case "formula":
      return <Sigma className="h-3 w-3 shrink-0" />;
    case "source":
      return <BookOpen className="h-3 w-3 shrink-0" />;
    case "concept":
    default:
      return <Tag className="h-3 w-3 shrink-0" />;
  }
}

/**
 * Top-right circular connector knob:
 * - Hollow ring when unconnected, half-filled moon when connected.
 * - Dragging from the knob connects to another card or spawns a new connected card on empty canvas.
 */
function ConnectorKnob({
  connected,
  accent,
}: {
  connected: boolean;
  accent?: string;
}) {
  return (
    <>
      <Handle
        type="target"
        position={Position.Left}
        className="v2-spatial-target-handle"
        aria-label="连线接入点"
      />
      <Handle
        type="source"
        position={Position.Right}
        className={cn("v2-spatial-connector", connected && "is-connected")}
        style={
          accent
            ? ({ "--connector-accent": accent } as CSSProperties)
            : undefined
        }
        title="拖动连线（拖到空白处可快速生成关联卡片）"
        aria-label="拖动连线"
      />
    </>
  );
}

type CardSize = { width?: number; height?: number };
type ResizeAxis = "width" | "height" | "both";

function CardResizeHandle({
  currentWidth, minWidth, maxWidth, disabled, collapsed, onPreview, onCommit,
}: {
  currentWidth: number;
  minWidth: number;
  maxWidth: number;
  disabled: boolean;
  collapsed: boolean;
  onPreview: (patch: CardSize) => void;
  onCommit: (patch: CardSize) => void;
}) {
  const { zoom } = useViewport();
  const start = useRef<{
    pointer: number; axis: ResizeAxis; x: number; y: number; width: number; height: number; zoom: number;
  } | null>(null);

  function update(e: ReactPointerEvent<HTMLDivElement>, finish = false) {
    const drag = start.current;
    if (!drag || drag.pointer !== e.pointerId) return;
    e.stopPropagation();
    const patch = cardResizePatch(drag.axis, drag.width, drag.height, e.clientX - drag.x,
      e.clientY - drag.y, drag.zoom, minWidth, maxWidth);
    if (finish) {
      start.current = null;
      onPreview({});
      if (patch.width !== undefined || patch.height !== undefined) onCommit(patch);
    } else onPreview(patch);
  }

  function cancel(e: ReactPointerEvent<HTMLDivElement>) {
    if (start.current?.pointer !== e.pointerId) return;
    start.current = null;
    onPreview({});
  }

  if (disabled) return null;
  const axes: ResizeAxis[] = collapsed ? ["width"] : ["width", "height", "both"];
  return axes.map((axis) => {
    const label = "拖动调整卡片" + ({ width: "宽度", height: "高度", both: "宽高" })[axis];
    return (
      <div
        key={axis}
        role="separator"
        aria-orientation={axis === "height" ? "horizontal" : "vertical"}
        aria-label={label}
        title={label}
        onPointerDown={(e) => {
          const card = e.currentTarget.parentElement;
          if (e.button !== 0 || !card || start.current) return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { pointer: e.pointerId, axis, x: e.clientX, y: e.clientY,
            width: currentWidth, height: card.offsetHeight, zoom };
        }}
        onPointerMove={(e) => update(e)}
        onPointerUp={(e) => update(e, true)}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={"nodrag nopan v2-card-resize-handle resize-" + axis}
      />
    );
  });
}

/** Bottom-edge tactile grip bar to fold/unfold long card content without leaving the canvas. */
function CardFoldBar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      title={collapsed ? "展开卡片内容" : "折叠卡片为紧凑胶囊"}
      aria-label={collapsed ? "展开卡片内容" : "折叠卡片内容"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn("nodrag nopan v2-card-fold-bar", collapsed && "is-collapsed")}
    >
      {collapsed ? (
        <ChevronDown className="h-3 w-3" />
      ) : (
        <ChevronUp className="h-3 w-3" />
      )}
    </button>
  );
}

function formatLinkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 32);
  }
}

export const BoardGroupNode = memo(function BoardGroupNode({ data, selected }: NodeProps) {
  const { group, childCount, onRename, onToggleCollapse, onRemove } = data as GroupNodeData;
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(group.title);

  useEffect(() => {
    setDraftTitle(group.title);
  }, [group.title]);

  const commitTitle = () => {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== group.title) {
      onRename(group.id, trimmed);
    } else {
      setDraftTitle(group.title);
    }
  };

  return (
    <div
      className="v2-board-group-node"
      style={{
        backgroundColor: `${group.color}12`,
        borderColor: selected ? "var(--accent)" : `${group.color}66`,
        boxShadow: selected ? "0 0 0 2px var(--accent-soft)" : undefined,
      }}
    >
      <div className="v2-board-group-header">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label={group.collapsed ? "展开分组" : "折叠分组"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(group.id);
            }}
            className="p-0.5 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            {group.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {editing ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setDraftTitle(group.title);
                  setEditing(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="nodrag nopan min-w-0 flex-1 h-6 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none"
            />
          ) : (
            <SimpleTooltip label="双击重命名分组" side="top">
              <span
                className="v2-stage-pill truncate cursor-text"
                style={{ backgroundColor: group.color }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditing(true);
                }}
              >
                {group.title}
              </span>
            </SimpleTooltip>
          )}

          <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
            {childCount} 项
          </span>
        </div>

        <SimpleTooltip label="解散分组（保留卡片）" side="top">
          <button
            type="button"
            aria-label="解散分组"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(group.id);
            }}
            className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
});

export const KnowledgeCardNode = memo(function KnowledgeCardNode({ data }: NodeProps) {
  const {
    node,
    spec,
    isDark,
    isSelected,
    isEndpoint,
    isDimmed,
    isSearchMatch = false,
    locked,
    connected,
    multiSelected,
    customColor,
    customWidth,
    customHeight,
    collapsed = false,
    customNote,
    hasLinkedSource,
    onRecolor,
    onResize,
    onToggleFold,
    onUpdateCustomNote,
    onHideNode,
    onSpawnConnectedNote,
    onInspectDetails,
    onJumpToSource,
  } = data as KnowledgeCardNodeData;

  const [resize, setResize] = useState<CardSize>({});
  const [editingNote, setEditingNote] = useState(false);
  const cleanedPreview = cleanKnowledgeNodePreview(node.note);
  const displayPreview = customNote !== undefined ? customNote.trim() : cleanedPreview;
  const [draftNote, setDraftNote] = useState(displayPreview);

  useEffect(() => {
    if (!editingNote) {
      setDraftNote(displayPreview);
    }
  }, [displayPreview, editingNote]);

  const highlighted = isSelected || isEndpoint;
  const accentColor = customColor || spec.accent;
  const stickySurface = customColor ? resolveStickyCardSurface(customColor, isDark) : null;

  // Auto-compact width when there is no preview text and no user override.
  const titleLen = (node.label || "").length;
  const autoCompactWidth =
    !displayPreview || collapsed
      ? Math.max(156, Math.min(240, 68 + titleLen * 11))
      : spec.width;
  const effectiveWidth = resize.width ?? customWidth ?? autoCompactWidth;
  const height = collapsed || editingNote ? undefined : resize.height ?? customHeight;

  const cardBg = stickySurface ? stickySurface.bg : spec.cardBg;
  const borderCol = isSearchMatch
    ? "#f59e0b"
    : highlighted
      ? "var(--accent)"
      : stickySurface
        ? stickySurface.border
        : spec.borderColor;

  const cardStyle: CSSProperties = {
    width: effectiveWidth,
    height,
    borderRadius: `${spec.borderRadius}px`,
    backgroundColor: cardBg,
    borderColor: borderCol,
    borderStyle: spec.accentBar === "dashed" ? "dashed" : "solid",
    borderWidth: isSearchMatch || highlighted ? 1.5 : 1,
    boxShadow: isSearchMatch
      ? "0 0 0 3px rgba(245, 158, 11, 0.32), 0 10px 24px rgba(15, 23, 42, 0.14)"
      : highlighted
        ? "0 0 0 3px var(--accent-soft), 0 10px 26px rgba(15, 23, 42, 0.12)"
        : isDark
          ? "0 3px 12px rgba(0, 0, 0, 0.36)"
          : "0 2px 8px rgba(15, 23, 42, 0.06)",
    opacity: isDimmed ? 0.18 : 1,
  };

  const commitNote = () => {
    setEditingNote(false);
    const trimmed = draftNote.trim();
    if (trimmed !== displayPreview) {
      onUpdateCustomNote?.(node.id, trimmed);
    }
  };

  return (
    <div
      className={cn(
        "v2-spatial-card group relative select-none text-left leading-snug px-3 py-2 pr-7 transition-all",
        collapsed && "py-1.5",
      )}
      style={cardStyle}
    >
      <ConnectorKnob connected={connected} accent={accentColor} />

      <CardResizeHandle
        currentWidth={effectiveWidth}
        minWidth={156}
        maxWidth={480}
        disabled={locked || editingNote || !onResize}
        collapsed={collapsed}
        onPreview={setResize}
        onCommit={(patch) => onResize?.(node.id, patch)}
      />

      {/* Compact floating quick-action pill on selected concept card */}
      {isSelected && !multiSelected && !editingNote ? (
        <div
          className="nodrag nopan v2-glass-bar absolute -top-9 left-0 z-20 inline-flex items-center gap-1 px-1.5 h-7 rounded-full shadow-sm whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          {onRecolor ? (
            <>
              {CARD_COLOR_PALETTE.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  aria-label={`标记概念颜色为${c.label}`}
                  onClick={() => onRecolor(node.id, customColor === c.value ? "" : c.value)}
                  className={cn(
                    "h-3.5 w-3.5 rounded-full border border-black/15 transition-transform hover:scale-110",
                    customColor === c.value &&
                      "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
                  )}
                  style={{ backgroundColor: isDark ? c.border : c.lightBg }}
                />
              ))}
              <span className="h-3.5 w-px bg-[var(--border-default)] mx-0.5" />
            </>
          ) : null}
          {onSpawnConnectedNote ? (
            <button
              type="button"
              title="延伸一张关联随记卡"
              onClick={() => onSpawnConnectedNote(node.id)}
              className="inline-flex items-center gap-0.5 px-1.5 h-5 rounded text-[11px] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]"
            >
              <Plus className="h-3 w-3" />
              延伸
            </button>
          ) : null}
          {onUpdateCustomNote ? (
            <button
              type="button"
              title="就地改写卡片摘要备注"
              onClick={() => setEditingNote(true)}
              className="inline-flex items-center gap-0.5 px-1.5 h-5 rounded text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Pencil className="h-3 w-3" />
              备注
            </button>
          ) : null}
          {hasLinkedSource && onJumpToSource ? (
            <button
              type="button"
              title="在左侧原文分屏中跳转定位"
              onClick={() => onJumpToSource(node.id)}
              className="inline-flex items-center gap-0.5 px-1.5 h-5 rounded text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
            >
              回溯
              <ArrowUpRight className="h-3 w-3" />
            </button>
          ) : null}
          {onInspectDetails ? (
            <button
              type="button"
              title="查看完整说明与关联脉络"
              onClick={() => onInspectDetails(node.id)}
              className="inline-flex items-center gap-0.5 px-1.5 h-5 rounded text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Info className="h-3 w-3" />
              详情
            </button>
          ) : null}
          {onHideNode ? (
            <button
              type="button"
              title="收进概念抽屉（不删除资料，随时可拖回）"
              aria-label="收进概念抽屉"
              onClick={() => onHideNode(node.id)}
              className="inline-flex items-center gap-0.5 px-1.5 h-5 rounded text-[11px] text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
            >
              <EyeOff className="h-3 w-3" />
              收纳
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Minimalist tactile title row: color dot + crisp label (no heavy top badge bar) */}
      <div className={cn("flex items-start gap-1.5", height !== undefined && "v2-sized-card-content nowheel")}>
        <span
          aria-hidden="true"
          className="mt-[5px] h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: accentColor }}
          title={spec.label}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug">
              {node.label?.replace(/^\s*(?:[-*+]\s+)?/, "").replace(/\*\*/g, "") || "未命名概念"}
            </span>
            {locked ? <Lock className="h-3 w-3 text-[var(--ink-muted)] shrink-0" aria-label="已锁定" /> : null}
          </div>

          {!collapsed && editingNote ? (
            <div
              className="nodrag nopan mt-1.5 space-y-1"
              onClick={(e) => e.stopPropagation()}
            >
              <textarea
                autoFocus
                rows={2}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                onBlur={commitNote}
                placeholder="写一句自己的理解或笔记…"
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape") {
                    setDraftNote(displayPreview);
                    setEditingNote(false);
                  } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    commitNote();
                  }
                }}
                className="w-full resize-none rounded-md bg-[var(--bg-surface)]/80 border border-[var(--accent)] px-1.5 py-1 text-xs text-[var(--ink-primary)] leading-relaxed focus:outline-none"
              />
              <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  {renderNodeIcon(spec.kind)}
                  {spec.label}
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={commitNote}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  保存
                </button>
              </div>
            </div>
          ) : !collapsed && displayPreview ? (
            <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
              {displayPreview}
            </p>
          ) : null}
        </div>
      </div>

      {displayPreview && onToggleFold ? (
        <CardFoldBar
          collapsed={collapsed}
          onToggle={() => onToggleFold(node.id, !collapsed)}
        />
      ) : null}
    </div>
  );
});

export const SpatialCardNode = memo(function SpatialCardNode({ data, selected }: NodeProps) {
  const {
    note,
    isDark,
    isDimmed = false,
    isSearchMatch = false,
    locked,
    connected,
    autoEdit,
    activeTag,
    onEditDone,
    onUpdate,
    onSpawnChild,
    onRemove,
    onJumpToAnchor,
    onPreviewImage,
    onPreviewTable,
    onSelectTag,
  } = data as SpatialCardNodeData;

  const isTable = note.kind === "table";
  const isImage = !isTable && (note.kind === "image" || Boolean(note.imageUrl));
  const isLink = !isTable && !isImage && (note.kind === "link" || Boolean(note.linkUrl));
  const isExcerpt = !isTable && !isImage && !isLink && (note.kind === "excerpt" || Boolean(note.sourceAnchor));
  const [editing, setEditing] = useState(autoEdit);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftBody, setDraftBody] = useState(note.body);
  const [resize, setResize] = useState<CardSize>({});
  const [copiedTable, setCopiedTable] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (autoEdit) {
      setEditing(true);
    }
  }, [autoEdit]);

  useEffect(() => {
    if (!editing) {
      setDraftTitle(note.title);
      setDraftBody(note.body);
    }
  }, [note.title, note.body, editing]);

  useEffect(() => {
    if (editing && bodyRef.current) {
      bodyRef.current.focus();
      const len = bodyRef.current.value.length;
      bodyRef.current.setSelectionRange(len, len);
    }
  }, [editing]);

  const handleCopyRawTableBody = () => {
    if (!note.body) return;
    void navigator.clipboard?.writeText(note.body).then(() => {
      setCopiedTable(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedTable(false);
      }, 1500);
    }).catch(() => {
      // Ignore clipboard permission errors silently.
    });
  };

  const commitEdits = () => {
    setEditing(false);
    onEditDone(note.id);
    const nextTitle = draftTitle.trim();
    // Never rewrite raw Markdown table body formatting unless explicitly modified.
    const nextBody = isTable ? draftBody : draftBody.trim();
    if (!isTable && !isExcerpt && !isImage && !isLink && !nextTitle && !nextBody) {
      onRemove(note.id);
      return;
    }
    if (nextTitle !== note.title || nextBody !== note.body) {
      onUpdate(note.id, { title: nextTitle, body: nextBody });
    }
  };

  // Compact auto-sizing: short single-line thoughts hug their text tightly like real sticky notes!
  const textLen = Math.max(note.title.length, note.body.length);
  const defaultWidth = isTable
    ? 420
    : isImage
      ? 288
      : isExcerpt
        ? 268
        : isLink
          ? 256
          : editing
            ? 244
            : textLen > 0 && textLen <= 16 && !note.body.includes("\n")
              ? Math.max(152, Math.min(220, 62 + textLen * 11))
              : 232;
  const width = resize.width ?? note.width ?? defaultWidth;
  const collapsed = note.collapsed === true && !editing;
  const height = collapsed || editing ? undefined : resize.height ?? note.height;

  const surface = resolveStickyCardSurface(note.color, isDark);
  const borderColor = isSearchMatch
    ? "#f59e0b"
    : selected
      ? "var(--accent)"
      : surface.border;
  const cardTags = isTable ? [] : extractCardTags(`${note.title}\n${note.body}`);
  const bodyLines = note.body ? note.body.split(/\r?\n/) : [];
  const hasChecklist = !isTable && bodyLines.some((l) => /^\s*[-*]\s+\[[ xX]\]\s+/.test(l));
  const isFoldable = !editing && (bodyLines.length > 2 || note.body.length > 72 || isExcerpt || isImage || isTable);

  const handleToggleChecklistMode = () => {
    if (!note.body.trim()) {
      onUpdate(note.id, { body: "- [ ] 待办事项 1\n- [ ] 待办事项 2" });
      setEditing(true);
      return;
    }
    const nextBody = note.body
      .split(/\r?\n/)
      .map((line) => {
        if (!line.trim()) return line;
        if (/^\s*[-*]\s+\[[ xX]\]\s+/.test(line)) return line;
        return `- [ ] ${line.replace(/^\s*[-*]\s+/, "")}`;
      })
      .join("\n");
    onUpdate(note.id, { body: nextBody });
  };

  return (
    <div
      className={cn(
        "v2-spatial-card group relative rounded-xl border px-3 py-2 pr-7 text-left transition-all",
        isExcerpt && "v2-excerpt-card",
        isImage && "v2-image-card",
        isLink && "v2-link-card",
        isTable && "v2-table-card",
        collapsed && "py-1.5",
      )}
      style={{
        width,
        height,
        backgroundColor: surface.bg,
        borderColor,
        borderWidth: isSearchMatch || selected ? 1.5 : 1,
        opacity: isDimmed ? 0.18 : 1,
        boxShadow: isSearchMatch
          ? "0 0 0 3px rgba(245, 158, 11, 0.34), 0 10px 24px rgba(15, 23, 42, 0.14)"
          : selected
            ? "0 0 0 3px var(--accent-soft), 0 10px 24px rgba(15, 23, 42, 0.12)"
            : isDark
              ? "0 3px 12px rgba(0, 0, 0, 0.36)"
              : "0 2px 8px rgba(15, 23, 42, 0.07)",
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      <ConnectorKnob connected={connected} accent={surface.accent} />

      <CardResizeHandle
        currentWidth={width}
        minWidth={isTable ? 220 : 148}
        maxWidth={isTable ? 960 : 520}
        disabled={locked || editing}
        collapsed={collapsed}
        onPreview={setResize}
        onCommit={(patch) => onUpdate(note.id, patch)}
      />

      {/* Compact floating quick-action pill when selected */}
      {selected && !editing ? (
        <div
          className="nodrag nopan v2-glass-bar absolute -top-9 left-0 z-20 inline-flex items-center gap-1 px-1.5 h-7 rounded-full shadow-sm whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          {CARD_COLOR_PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              aria-label={`切换卡片颜色为${c.label}`}
              onClick={() => onUpdate(note.id, { color: c.value })}
              className={cn(
                "h-3.5 w-3.5 rounded-full border border-black/15 transition-transform hover:scale-110",
                note.color === c.value &&
                  "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
              )}
              style={{ backgroundColor: isDark ? c.border : c.lightBg }}
            />
          ))}
          <span className="h-3.5 w-px bg-[var(--border-default)] mx-0.5" />
          <button
            type="button"
            title="延伸一张关联子卡"
            aria-label="延伸关联子卡"
            onClick={() => onSpawnChild(note)}
            className="h-5 w-5 inline-flex items-center justify-center rounded text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]"
          >
            <Plus className="h-3 w-3" />
          </button>
          {!isImage && !isTable ? (
            <button
              type="button"
              title="转为可勾选待办清单"
              aria-label="切换待办清单"
              onClick={handleToggleChecklistMode}
              className={cn(
                "h-5 w-5 inline-flex items-center justify-center rounded transition-colors",
                hasChecklist
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
              )}
            >
              <CheckSquare className="h-3 w-3" />
            </button>
          ) : null}
          <button
            type="button"
            title="切换标题字阶"
            onClick={() => {
              const nextHeading =
                note.heading === "h1" ? "normal" : note.heading === "h2" ? "h1" : "h2";
              onUpdate(note.id, { heading: nextHeading });
            }}
            className="px-1.5 h-5 rounded text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            {note.heading === "h1" ? "H1" : note.heading === "h2" ? "H2" : "T"}
          </button>
          <button
            type="button"
            title="编辑卡片（双击）"
            onClick={() => setEditing(true)}
            className="px-1.5 h-5 rounded text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            编辑
          </button>
          <button
            type="button"
            aria-label="删除卡片"
            onClick={() => onRemove(note.id)}
            className="h-5 w-5 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      ) : null}

      <div className={cn(height ? "v2-sized-card-content nowheel" : undefined, isTable && Boolean(height) && "flex flex-col")}>
        {/* Structured Markdown Table Card Header */}
        {isTable ? (
          <div className="mb-1.5 flex items-center justify-between gap-1.5 min-w-0 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Table2 className="h-3.5 w-3.5 shrink-0" style={{ color: surface.accent }} />
              <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {note.title || "表格"}
              </span>
              {note.sourceAnchor ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJumpToAnchor?.(note.sourceAnchor!);
                  }}
                  title="点击回跳原文表格来源"
                  className="nodrag nopan inline-flex items-center gap-1 max-w-36 px-1.5 py-0.5 rounded-full text-[11px] font-medium transition-opacity hover:opacity-90 bg-[var(--bg-surface)]/75 shrink-0"
                  style={{ color: surface.accent }}
                >
                  <span className="truncate">{note.sourceAnchor.sourceTitle}</span>
                  {typeof note.sourceAnchor.page === "number" && note.sourceAnchor.page > 0 ? (
                    <span className="shrink-0 tabular-nums opacity-85">· P.{note.sourceAnchor.page}</span>
                  ) : null}
                  <ArrowUpRight className="h-2.5 w-2.5 shrink-0 opacity-75" />
                </button>
              ) : null}
            </div>
            <div className="nodrag nopan flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                title={copiedTable ? "已复制原始 Markdown 表格" : "复制原始 Markdown 表格"}
                aria-label="复制表格 Markdown"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyRawTableBody();
                }}
                className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface)]/75"
              >
                {copiedTable ? (
                  <Check className="h-3 w-3 text-[var(--accent)]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
              {onPreviewTable ? (
                <button
                  type="button"
                  title="放大展开完整表格"
                  aria-label="展开查看完整表格"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewTable(note);
                  }}
                  className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface)]/75"
                >
                  <Expand className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* URL Link Card Header */}
        {isLink && note.linkUrl ? (
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <a
              href={note.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="nodrag nopan inline-flex items-center gap-1.5 min-w-0 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface)]/80 border border-[var(--border-default)] text-[var(--accent)] hover:underline"
            >
              <Globe className="h-3 w-3 shrink-0" />
              <span className="truncate">{formatLinkHost(note.linkUrl)}</span>
              <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
            </a>
            {note.sourceAnchor ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToAnchor?.(note.sourceAnchor!);
                }}
                title="点击回跳原文来源"
                className="nodrag nopan inline-flex items-center gap-1 max-w-44 px-2 py-0.5 rounded-full text-[11px] font-medium transition-opacity hover:opacity-90 bg-[var(--bg-surface)]/75"
                style={{ color: surface.accent }}
              >
                <FileText className="h-3 w-3 shrink-0" />
                <span className="truncate">{note.sourceAnchor.sourceTitle}</span>
                {typeof note.sourceAnchor.page === "number" && note.sourceAnchor.page > 0 ? (
                  <span className="shrink-0 tabular-nums opacity-85">· P.{note.sourceAnchor.page}</span>
                ) : null}
                <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Rich Image Card Preview */}
        {!collapsed && isImage && note.imageUrl ? (
          <div className="mb-2 space-y-1.5">
            {note.sourceAnchor ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToAnchor?.(note.sourceAnchor!);
                }}
                title="点击回跳原文来源"
                className="nodrag nopan inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-full text-[11px] font-medium transition-opacity hover:opacity-90 bg-[var(--bg-surface)]/75"
                style={{ color: surface.accent }}
              >
                <ImageIcon className="h-3 w-3 shrink-0" />
                <span className="truncate max-w-40">{note.sourceAnchor.sourceTitle}</span>
                {typeof note.sourceAnchor.page === "number" && note.sourceAnchor.page > 0 ? (
                  <span className="shrink-0 tabular-nums opacity-85">· P.{note.sourceAnchor.page}</span>
                ) : null}
                <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
              </button>
            ) : null}
            <div className="v2-image-card-frame group/pic relative overflow-hidden rounded-lg border border-black/10 bg-[var(--bg-subtle)]">
              <MarkdownImage
                src={note.imageUrl}
                alt={note.imageAlt || note.title || "白板图片"}
                className="!my-0 w-full max-h-64 !rounded-none !border-0 object-contain"
              />
              {onPreviewImage ? (
                <button
                  type="button"
                  aria-label="放大预览图片"
                  title="放大预览原图"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPreviewImage({
                      url: note.imageUrl!,
                      alt: note.imageAlt || note.title || "白板图片",
                    });
                  }}
                  className="nodrag nopan opacity-0 group-hover/pic:opacity-100 focus:opacity-100 transition-opacity absolute bottom-2 right-2 h-6 w-6 rounded-full v2-glass-bar inline-flex items-center justify-center text-[var(--ink-primary)] hover:text-[var(--accent)]"
                >
                  <Expand className="h-3 w-3" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Excerpt quote block + live two-way source anchor chip */}
        {isExcerpt && note.sourceAnchor ? (
          <div className="mb-1.5 space-y-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJumpToAnchor?.(note.sourceAnchor!);
              }}
              title="点击回跳原文并高亮此摘录"
              className="nodrag nopan inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-full text-[11px] font-medium transition-opacity hover:opacity-90 bg-[var(--bg-surface)]/75"
              style={{ color: surface.accent }}
            >
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate max-w-36">{note.sourceAnchor.sourceTitle}</span>
              {typeof note.sourceAnchor.page === "number" && note.sourceAnchor.page > 0 ? (
                <span className="shrink-0 tabular-nums opacity-85">· P.{note.sourceAnchor.page}</span>
              ) : null}
              <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
            </button>

            {!collapsed && note.sourceAnchor.quote ? (
              <blockquote
                className="pl-2.5 py-0.5 border-l-2 text-xs text-[var(--ink-primary)] leading-relaxed line-clamp-4"
                style={{ borderLeftColor: surface.accent }}
              >
                {note.sourceAnchor.quote}
              </blockquote>
            ) : null}
          </div>
        ) : null}

        {editing ? (
          <div
            className="nodrag nopan space-y-1.5"
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                commitEdits();
              }
            }}
          >
            {!isExcerpt ? (
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={isImage ? "图片标题（可选）" : isLink ? "链接标题（可选）" : "标题（可选）"}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    bodyRef.current?.focus();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    commitEdits();
                  }
                }}
                className="w-full bg-transparent text-xs font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
            ) : null}
            <textarea
              ref={bodyRef}
              rows={isTable ? 8 : 3}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder={
                isTable
                  ? "编辑原始 Markdown 表格（表头、单位、脚注）…"
                  : isImage
                    ? "为这张图片补充说明或 #标签…"
                    : isExcerpt
                      ? "写下你的批注、#标签 或延伸想法…"
                      : "输入想法、#标签 或 - [ ] 待办…（Shift+Enter 生成关联子卡）"
              }
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter" && e.shiftKey && !isTable) {
                  e.preventDefault();
                  const trimmedTitle = draftTitle.trim();
                  const trimmedBody = draftBody.trim();
                  onUpdate(note.id, { title: trimmedTitle, body: trimmedBody });
                  setEditing(false);
                  onEditDone(note.id);
                  onSpawnChild({ ...note, title: trimmedTitle, body: trimmedBody });
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  commitEdits();
                } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  commitEdits();
                }
              }}
              className={cn(
                "w-full resize-none bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] leading-relaxed focus:outline-none",
                isTable && "font-mono",
              )}
            />
            <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-0.5">
              <span>Shift+Enter 子卡 · #标签 · Esc 完成</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitEdits}
                className="font-medium text-[var(--accent)] hover:underline"
              >
                完成
              </button>
            </div>
          </div>
        ) : (
          <div className={cn("space-y-1", isTable && Boolean(height) && "flex-1 min-h-0 flex flex-col")}>
            {note.title && !isExcerpt && !isTable ? (
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "font-semibold text-[var(--ink-primary)] leading-snug break-words",
                    note.heading === "h1"
                      ? "text-base"
                      : note.heading === "h2"
                        ? "text-sm"
                        : "text-[13px]",
                  )}
                >
                  {note.title}
                </span>
                {locked ? <Lock className="h-3 w-3 text-[var(--ink-muted)] ml-auto shrink-0" /> : null}
              </div>
            ) : null}

            {collapsed ? (
              <p className="text-xs text-[var(--ink-secondary)] truncate">
                {isTable
                  ? `[表格] ${note.title || note.sourceAnchor?.sourceTitle || "已折叠"}`
                  : isImage
                    ? `[图片] ${note.imageAlt || note.title || "已折叠"}`
                    : note.sourceAnchor?.quote || note.body || note.linkUrl || "已折叠内容"}
              </p>
            ) : isTable ? (
              note.body ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={cn(
                    "nodrag nopan nowheel v2-board-table-scroll rounded-lg border border-black/10 bg-[var(--bg-surface)]/85 px-2 py-1.5",
                    height ? "flex-1 min-h-0" : "max-h-72",
                  )}
                >
                  <MarkdownView content={note.body} className="v2-board-table-md" />
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)] italic">空表格卡片</p>
              )
            ) : note.body ? (
              hasChecklist ? (
                <div className="space-y-1">
                  {bodyLines.map((line, lineIdx) => {
                    const taskMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
                    if (!taskMatch) {
                      return line.trim() ? (
                        <p key={lineIdx} className="text-xs text-[var(--ink-primary)] leading-relaxed break-words">
                          {line}
                        </p>
                      ) : null;
                    }
                    const checked = taskMatch[1].toLowerCase() === "x";
                    return (
                      <label
                        key={lineIdx}
                        onClick={(e) => e.stopPropagation()}
                        className="nodrag nopan flex items-start gap-1.5 text-xs leading-relaxed cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            onUpdate(note.id, { body: toggleChecklistLine(note.body, lineIdx) })
                          }
                          className="mt-0.5 h-3.5 w-3.5 rounded accent-[var(--accent)] shrink-0"
                        />
                        <span
                          className={cn(
                            "break-words",
                            checked
                              ? "line-through text-[var(--ink-muted)]"
                              : "text-[var(--ink-primary)]",
                          )}
                        >
                          {taskMatch[2]}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p
                  className={cn(
                    "whitespace-pre-wrap break-words leading-relaxed",
                    isExcerpt || isImage || isLink
                      ? "text-xs text-[var(--ink-secondary)]"
                      : note.heading === "h1" && !note.title
                        ? "text-base font-semibold text-[var(--ink-primary)]"
                        : note.heading === "h2" && !note.title
                          ? "text-sm font-semibold text-[var(--ink-primary)]"
                          : "text-[13px] text-[var(--ink-primary)]",
                  )}
                >
                  {note.body}
                </p>
              )
            ) : !isExcerpt && !isImage && !isLink && !note.title ? (
              <p className="text-xs text-[var(--ink-muted)] italic">双击输入内容…</p>
            ) : null}

            {!collapsed && cardTags.length > 0 ? (
              <div className="pt-1 flex flex-wrap gap-1">
                {cardTags.map((tag) => {
                  const isActive = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTag?.(tag);
                      }}
                      className={cn(
                        "nodrag nopan v2-card-tag-chip",
                        isActive && "is-active",
                      )}
                      style={
                        isActive
                          ? { backgroundColor: surface.accent, color: "#ffffff", borderColor: surface.accent }
                          : { borderColor: `${surface.accent}44`, color: surface.accent }
                      }
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {isFoldable ? (
        <CardFoldBar
          collapsed={collapsed}
          onToggle={() => onUpdate(note.id, { collapsed: !collapsed })}
        />
      ) : null}
    </div>
  );
});

export const BoardStackNode = memo(function BoardStackNode({ data, selected }: NodeProps) {
  const {
    stack,
    items,
    isDark,
    connected,
    onRename,
    onRecolor,
    onToggleCollapse,
    onAddCard,
    onDetachCard,
    onRemoveCard,
    onRemoveStack,
    onJumpToAnchor,
  } = data as BoardStackNodeData;

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(stack.title);

  useEffect(() => {
    setDraftTitle(stack.title);
  }, [stack.title]);

  const commit = () => {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== stack.title) {
      onRename(stack.id, trimmed);
    } else {
      setDraftTitle(stack.title);
    }
  };

  return (
    <div
      className="v2-board-stack relative rounded-2xl border overflow-visible transition-all"
      style={{
        width: stack.width,
        backgroundColor: isDark ? `${stack.color}28` : stack.color,
        borderColor: selected ? "var(--accent)" : stack.color,
        boxShadow: selected
          ? "0 0 0 3px var(--accent-soft), 0 10px 24px rgba(15, 23, 42, 0.16)"
          : "0 6px 18px rgba(15, 23, 42, 0.12)",
      }}
    >
      <ConnectorKnob connected={connected} accent={stack.color} />

      {selected && !editing ? (
        <div
          className="nodrag nopan v2-glass-bar absolute -top-9 left-0 z-20 inline-flex items-center gap-1 px-2 h-7 rounded-full shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {CARD_COLOR_PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => onRecolor(stack.id, c.value)}
              className={cn(
                "h-3.5 w-3.5 rounded-full transition-transform hover:scale-110",
                stack.color === c.value &&
                  "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
              )}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 px-3 py-2 pr-8 rounded-t-2xl">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label={stack.collapsed ? "展开卡片栈" : "折叠卡片栈"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(stack.id);
            }}
            className="p-0.5 rounded text-white/85 hover:text-white hover:bg-white/15"
          >
            {stack.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          <Layers className="h-3.5 w-3.5 shrink-0 text-white" />
          {editing ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commit();
                if (e.key === "Escape") {
                  setDraftTitle(stack.title);
                  setEditing(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="nodrag nopan min-w-0 flex-1 h-5 px-1.5 rounded bg-white/95 text-xs font-semibold text-slate-900 focus:outline-none"
            />
          ) : (
            <span
              className="text-xs font-semibold text-white truncate cursor-text"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              {stack.title}
            </span>
          )}
          <span className="text-[11px] text-white/80 tabular-nums shrink-0">
            {items.length}
          </span>
        </div>

        <button
          type="button"
          title="解散卡片栈（保留内部卡片）"
          aria-label="解散卡片栈"
          onClick={(e) => {
            e.stopPropagation();
            onRemoveStack(stack.id);
          }}
          className="nodrag nopan p-1 rounded-full text-white/80 hover:text-white hover:bg-white/15"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {!stack.collapsed ? (
        <div className="px-2 pb-2 space-y-1.5">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/40 bg-white/10 py-4 px-3 text-center text-xs text-white/90">
              拖拽卡片到此自动归拢
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="nodrag nopan group/item rounded-xl border border-black/10 bg-[var(--bg-surface)] px-2.5 py-2 text-left space-y-1 shadow-xs"
              >
                <div className="flex items-start justify-between gap-1.5">
                  {item.sourceAnchor ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToAnchor?.(item.sourceAnchor!);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline truncate"
                      style={{ color: item.color }}
                    >
                      <FileText className="h-3 w-3 shrink-0" />
                      <span className="truncate max-w-32">{item.sourceAnchor.sourceTitle}</span>
                      {typeof item.sourceAnchor.page === "number" && item.sourceAnchor.page > 0 ? (
                        <span className="tabular-nums">P.{item.sourceAnchor.page}</span>
                      ) : null}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {item.title || "卡片"}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5 opacity-0 group-hover/item:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      title="移出卡片栈"
                      aria-label="移出卡片栈"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDetachCard(item.id);
                      }}
                      className="h-5 w-5 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="删除卡片"
                      aria-label="删除卡片"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCard(item.id);
                      }}
                      className="h-5 w-5 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed line-clamp-3">
                  {item.kind === "table"
                    ? `[表格] ${item.title || item.sourceAnchor?.sourceTitle || "Markdown 表格"}`
                    : item.sourceAnchor?.quote || item.body || item.title}
                </p>
              </div>
            ))
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddCard(stack.id);
            }}
            className="nodrag nopan w-full h-7 rounded-xl border border-dashed border-white/45 bg-white/12 text-xs font-medium text-white hover:bg-white/22 inline-flex items-center justify-center gap-1 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            添加卡片
          </button>
        </div>
      ) : null}
    </div>
  );
});

export const BoardDividerNode = memo(function BoardDividerNode({ data, selected }: NodeProps) {
  const { divider, onRename, onRecolor, onRemove } = data as BoardDividerNodeData;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(divider.title);

  useEffect(() => {
    setDraft(divider.title);
  }, [divider.title]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed && trimmed !== divider.title) {
      onRename(divider.id, trimmed);
    } else {
      setDraft(divider.title);
    }
  };

  return (
    <div
      className="v2-board-divider relative flex items-center gap-2.5 select-none"
      style={{ width: 2200 }}
    >
      {selected && !editing ? (
        <div
          className="nodrag nopan v2-glass-bar absolute -top-9 left-0 z-20 inline-flex items-center gap-1 px-2 h-7 rounded-full shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {CARD_COLOR_PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => onRecolor(divider.id, c.value)}
              className={cn(
                "h-3.5 w-3.5 rounded-full transition-transform hover:scale-110",
                divider.color === c.value &&
                  "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
              )}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      ) : null}

      <div
        className="w-28 h-[2px] rounded-full opacity-55 shrink-0"
        style={{ backgroundColor: divider.color }}
      />
      <div
        className="inline-flex items-center gap-1.5 px-3 h-7 rounded-full text-xs font-semibold text-white shrink-0 shadow-xs"
        style={{
          backgroundColor: divider.color,
          boxShadow: selected ? "0 0 0 3px var(--accent-soft)" : undefined,
        }}
      >
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(divider.title);
                setEditing(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="nodrag nopan w-32 bg-white/20 rounded px-1.5 text-xs text-white placeholder:text-white/70 focus:outline-none"
          />
        ) : (
          <span
            className="cursor-text"
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
          >
            {divider.title}
          </span>
        )}
        <button
          type="button"
          aria-label="删除分隔线"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(divider.id);
          }}
          className="nodrag nopan opacity-75 hover:opacity-100"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <div
        className="flex-1 h-[2px] rounded-full opacity-60"
        style={{ backgroundColor: divider.color }}
      />
    </div>
  );
});
