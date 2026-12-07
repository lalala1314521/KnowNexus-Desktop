import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cog,
  Compass,
  FileText,
  Layers,
  Lock,
  Plus,
  Sigma,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import type { GraphNode } from "../../../types";
import { SimpleTooltip } from "../../components/ui/Tooltip";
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
  locked: boolean;
  connected: boolean;
  multiSelected: boolean;
};

export type SpatialCardNodeData = {
  note: BoardPinnedNote;
  isDark: boolean;
  locked: boolean;
  connected: boolean;
  autoEdit: boolean;
  onEditDone: (noteId: string) => void;
  onUpdate: (
    noteId: string,
    patch: Partial<Pick<BoardPinnedNote, "title" | "body" | "color" | "heading">>,
  ) => void;
  onSpawnChild: (parentNote: BoardPinnedNote) => void;
  onRemove: (noteId: string) => void;
  onJumpToAnchor?: (anchor: BoardSourceAnchor) => void;
};

export type BoardStackNodeData = {
  stack: BoardStack;
  items: BoardPinnedNote[];
  connected: boolean;
  onRename: (stackId: string, title: string) => void;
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
 * Kinopio-inspired top-right circular connector knob:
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
        className="v2-kinopio-target-handle"
        aria-label="连线接入点"
      />
      <Handle
        type="source"
        position={Position.Right}
        className={cn("v2-kinopio-connector", connected && "is-connected")}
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
    locked,
    connected,
    multiSelected,
  } = data as KnowledgeCardNodeData;

  const highlighted = isSelected || isEndpoint;
  const preview = (node.note || "").replace(/\s+/g, " ").trim();

  const cardStyle: CSSProperties = {
    width: spec.width,
    minHeight: spec.height,
    borderRadius: `${spec.borderRadius}px`,
    background: spec.cardBg,
    borderColor: highlighted ? "var(--accent)" : spec.borderColor,
    borderStyle: spec.accentBar === "dashed" ? "dashed" : "solid",
    borderWidth: highlighted ? 1.5 : 1,
    boxShadow: highlighted
      ? "0 0 0 3px var(--accent-soft), 0 8px 22px rgba(15, 23, 42, 0.10)"
      : isDark
        ? "0 4px 14px rgba(0, 0, 0, 0.36)"
        : "0 2px 8px rgba(15, 23, 42, 0.05)",
    opacity: isDimmed ? 0.28 : 1,
  };

  return (
    <div
      className="v2-spatial-card group relative select-none text-left leading-snug px-3 py-2.5 pr-7 transition-shadow"
      style={cardStyle}
    >
      <span
        aria-hidden="true"
        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full"
        style={{ backgroundColor: highlighted ? "var(--accent)" : spec.accent }}
      />
      <ConnectorKnob connected={connected} accent={spec.accent} />

      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium leading-none"
          style={{ backgroundColor: spec.softBg, color: spec.accent }}
        >
          {renderNodeIcon(spec.kind)}
          {spec.label}
        </span>
        <span className="inline-flex items-center gap-1 shrink-0">
          {locked ? <Lock className="h-3 w-3 text-[var(--ink-muted)]" aria-label="已锁定" /> : null}
          {isSelected && !multiSelected ? (
            <span className="text-[11px] font-medium text-[var(--accent)]">已选中</span>
          ) : null}
        </span>
      </div>

      <div className="text-[13px] font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug">
        {node.label || "未命名概念"}
      </div>
      {preview ? (
        <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
          {preview}
        </p>
      ) : null}
    </div>
  );
});

export const SpatialCardNode = memo(function SpatialCardNode({ data, selected }: NodeProps) {
  const {
    note,
    isDark,
    locked,
    connected,
    autoEdit,
    onEditDone,
    onUpdate,
    onSpawnChild,
    onRemove,
    onJumpToAnchor,
  } = data as SpatialCardNodeData;

  const isExcerpt = note.kind === "excerpt" || Boolean(note.sourceAnchor);
  const [editing, setEditing] = useState(autoEdit);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftBody, setDraftBody] = useState(note.body);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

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

  const commitEdits = () => {
    setEditing(false);
    onEditDone(note.id);
    const nextTitle = draftTitle.trim();
    const nextBody = draftBody.trim();
    if (!isExcerpt && !nextTitle && !nextBody) {
      onRemove(note.id);
      return;
    }
    if (nextTitle !== note.title || nextBody !== note.body) {
      onUpdate(note.id, { title: nextTitle, body: nextBody });
    }
  };

  const width = note.width ?? (isExcerpt ? 268 : 228);
  const tintBg = isDark ? `${note.color}1c` : `${note.color}10`;
  const borderColor = selected ? "var(--accent)" : `${note.color}55`;

  return (
    <div
      className={cn(
        "v2-spatial-card group relative rounded-xl border px-3 py-2.5 pr-7 text-left transition-shadow",
        isExcerpt && "v2-excerpt-card",
      )}
      style={{
        width,
        backgroundColor: "var(--bg-surface)",
        backgroundImage: `linear-gradient(180deg, ${tintBg}, transparent 58%)`,
        borderColor,
        boxShadow: selected
          ? "0 0 0 3px var(--accent-soft), 0 8px 20px rgba(15, 23, 42, 0.10)"
          : isDark
            ? "0 4px 12px rgba(0, 0, 0, 0.34)"
            : "0 2px 8px rgba(15, 23, 42, 0.05)",
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      <ConnectorKnob connected={connected} accent={note.color} />

      {/* Compact floating quick-action pill when selected */}
      {selected && !editing ? (
        <div
          className="nodrag nopan v2-glass-bar absolute -top-9 left-0 z-20 inline-flex items-center gap-1 px-1.5 h-7 rounded-full shadow-sm"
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
                "h-3.5 w-3.5 rounded-full transition-transform hover:scale-110",
                note.color === c.value && "ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]",
              )}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <span className="h-3.5 w-px bg-[var(--border-default)] mx-0.5" />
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

      {/* Excerpt quote block + live two-way source anchor chip */}
      {isExcerpt && note.sourceAnchor ? (
        <div className="mb-2 space-y-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onJumpToAnchor?.(note.sourceAnchor!);
            }}
            title="点击回跳原文并高亮此摘录"
            className="nodrag nopan inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors hover:brightness-95"
            style={{ backgroundColor: `${note.color}20`, color: note.color }}
          >
            <FileText className="h-3 w-3 shrink-0" />
            <span className="truncate max-w-36">{note.sourceAnchor.sourceTitle}</span>
            {typeof note.sourceAnchor.page === "number" && note.sourceAnchor.page > 0 ? (
              <span className="shrink-0 tabular-nums opacity-85">· P.{note.sourceAnchor.page}</span>
            ) : null}
            <ArrowUpRight className="h-3 w-3 shrink-0 opacity-75" />
          </button>

          {note.sourceAnchor.quote ? (
            <blockquote
              className="pl-2.5 py-0.5 border-l-2 text-xs text-[var(--ink-primary)] leading-relaxed line-clamp-4"
              style={{ borderLeftColor: note.color }}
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
              placeholder="标题（可选）"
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
            rows={3}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder={
              isExcerpt ? "写下你的批注或延伸想法…" : "输入想法…（Shift+Enter 生成关联子卡）"
            }
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter" && e.shiftKey) {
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
            className="w-full resize-none bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] leading-relaxed focus:outline-none"
          />
          <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-0.5">
            <span>Shift+Enter 子卡 · Esc 完成</span>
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
        <div className="space-y-1">
          {note.title && !isExcerpt ? (
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: note.color }}
              />
              <span
                className={cn(
                  "font-semibold text-[var(--ink-primary)] leading-snug break-words",
                  note.heading === "h1"
                    ? "text-base"
                    : note.heading === "h2"
                      ? "text-sm"
                      : "text-xs",
                )}
              >
                {note.title}
              </span>
              {locked ? <Lock className="h-3 w-3 text-[var(--ink-muted)] ml-auto shrink-0" /> : null}
            </div>
          ) : null}
          {note.body ? (
            <p
              className={cn(
                "whitespace-pre-wrap break-words leading-relaxed",
                isExcerpt
                  ? "text-xs text-[var(--ink-secondary)]"
                  : note.heading === "h1" && !note.title
                    ? "text-base font-semibold text-[var(--ink-primary)]"
                    : note.heading === "h2" && !note.title
                      ? "text-sm font-semibold text-[var(--ink-primary)]"
                      : "text-xs text-[var(--ink-primary)]",
              )}
            >
              {note.body}
            </p>
          ) : !isExcerpt && !note.title ? (
            <p className="text-xs text-[var(--ink-muted)] italic">双击输入内容…</p>
          ) : null}
        </div>
      )}
    </div>
  );
});

export const BoardStackNode = memo(function BoardStackNode({ data, selected }: NodeProps) {
  const {
    stack,
    items,
    connected,
    onRename,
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
      className="v2-board-stack relative rounded-2xl border overflow-visible transition-shadow"
      style={{
        width: stack.width,
        backgroundColor: "var(--bg-surface)",
        borderColor: selected ? "var(--accent)" : `${stack.color}55`,
        boxShadow: selected
          ? "0 0 0 3px var(--accent-soft), 0 8px 20px rgba(15, 23, 42, 0.10)"
          : "0 2px 10px rgba(15, 23, 42, 0.06)",
      }}
    >
      <ConnectorKnob connected={connected} accent={stack.color} />

      <div
        className="flex items-center justify-between gap-2 px-3 py-2 pr-8 rounded-t-2xl border-b"
        style={{
          backgroundColor: `${stack.color}16`,
          borderBottomColor: `${stack.color}30`,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label={stack.collapsed ? "展开卡片栈" : "折叠卡片栈"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(stack.id);
            }}
            className="p-0.5 rounded text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            {stack.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: stack.color }} />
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
              className="nodrag nopan min-w-0 flex-1 h-5 px-1.5 rounded bg-[var(--bg-surface)] border border-[var(--accent)] text-xs font-semibold text-[var(--ink-primary)] focus:outline-none"
            />
          ) : (
            <span
              className="text-xs font-semibold text-[var(--ink-primary)] truncate cursor-text"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              {stack.title}
            </span>
          )}
          <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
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
          className="nodrag nopan p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)]"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {!stack.collapsed ? (
        <div className="p-2 space-y-1.5">
          {items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-default)] py-4 px-3 text-center text-xs text-[var(--ink-muted)]">
              拖拽自由卡片或摘录卡到此自动堆叠
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="nodrag nopan group/item rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-2 text-left space-y-1"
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
                    <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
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
                  {item.sourceAnchor?.quote || item.body || item.title}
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
            className="nodrag nopan w-full h-7 rounded-lg border border-dashed border-[var(--border-default)] text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center justify-center gap-1 transition-colors"
          >
            <Plus className="h-3 w-3" />
            添加卡片
          </button>
        </div>
      ) : null}
    </div>
  );
});

export const BoardDividerNode = memo(function BoardDividerNode({ data, selected }: NodeProps) {
  const { divider, onRename, onRemove } = data as BoardDividerNodeData;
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
      className="v2-board-divider flex items-center gap-2 select-none"
      style={{ width: 1360 }}
    >
      <div
        className="inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full text-xs font-semibold text-white shrink-0 shadow-xs"
        style={{
          backgroundColor: divider.color,
          boxShadow: selected ? "0 0 0 2px var(--accent-soft)" : undefined,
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
            className="nodrag nopan w-28 bg-white/20 rounded px-1 text-xs text-white placeholder:text-white/70 focus:outline-none"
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
        className="flex-1 h-[1.5px] rounded-full opacity-55"
        style={{ backgroundColor: divider.color }}
      />
    </div>
  );
});
