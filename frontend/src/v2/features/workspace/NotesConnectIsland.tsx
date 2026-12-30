import { useEffect, useMemo, useState, type DragEvent } from "react";
import {
  ArrowUpRight,
  FileDown,
  Link2,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Unlink,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import {
  HIGHLIGHT_COLORS,
  registerAnnotationIdReconciler,
  type DocumentAnnotation,
  type HighlightColor,
} from "../../stores/annotationStore";
import {
  getAnnotationStyle,
  HIGHLIGHT_STYLE_OPTIONS,
  NOTE_RELATION_OPTIONS,
  useNotesExtensionStore,
  type HighlightStyle,
  type NoteRelationKind,
} from "../../stores/notesExtensionStore";

export const NEXUS_SELECTION_MIME = "application/x-nexus-selection";

export type DroppedSelectionPayload = {
  quote: string;
  charStart?: number | null;
  charEnd?: number | null;
  color?: HighlightColor;
  style?: HighlightStyle;
  sourceId?: string;
  versionId?: string;
  sourceTitle?: string;
  page?: number | null;
  annotationId?: string;
};

/**
 * LiquidText + Bear + Orbit Notes & Relation Connector Island.
 * - Accepts dragged text selections directly from DocumentPane
 * - Supports 4 highlight colors × 4 underline/marker styles
 * - Allows connecting any two excerpt cards with typed relation lines
 * - Clicking any excerpt smoothly jumps back & pulses the source passage
 */
export function NotesConnectIsland({
  annotations,
  activeNoteId,
  onSelectNote,
  onJumpToHighlight,
  onDropSelection,
  onUpdateNote,
  onUpdateColor,
  onRemove,
  onAskSelection,
  onExportMarkdown,
  onEnterSqueeze,
}: {
  annotations: DocumentAnnotation[];
  activeNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onJumpToHighlight: (id: string) => void;
  onDropSelection: (payload: DroppedSelectionPayload) => void;
  onUpdateNote: (id: string, note: string) => void;
  onUpdateColor: (id: string, color: HighlightColor) => void;
  onRemove: (id: string) => void;
  onAskSelection?: (text: string, versionId?: string, start?: number | null) => void;
  onExportMarkdown: () => void;
  onEnterSqueeze?: () => void;
}) {
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const links = useNotesExtensionStore((s) => s.links);
  const setAnnotationStyle = useNotesExtensionStore((s) => s.setAnnotationStyle);
  const addNoteLink = useNotesExtensionStore((s) => s.addNoteLink);
  const removeNoteLink = useNotesExtensionStore((s) => s.removeNoteLink);

  const [dragOver, setDragOver] = useState(false);
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);
  const [linkKind, setLinkKind] = useState<NoteRelationKind>("supports");

  useEffect(() => {
    return registerAnnotationIdReconciler((tempId, serverId) => {
      setLinkingFromId((cur) => (cur === tempId ? serverId : cur));
    });
  }, []);

  const docAnnotationIds = useMemo(() => new Set(annotations.map((a) => a.id)), [annotations]);
  const docLinks = useMemo(
    () => links.filter((l) => docAnnotationIds.has(l.fromId) || docAnnotationIds.has(l.toId)),
    [links, docAnnotationIds],
  );
  const annotationById = useMemo(
    () => new Map(annotations.map((a) => [a.id, a])),
    [annotations],
  );

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (
      e.dataTransfer.types.includes(NEXUS_SELECTION_MIME) ||
      e.dataTransfer.types.includes("text/plain")
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDragOver(true);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const custom = e.dataTransfer.getData(NEXUS_SELECTION_MIME);
    if (custom) {
      try {
        const parsed = JSON.parse(custom) as DroppedSelectionPayload;
        if (parsed.quote?.trim()) {
          onDropSelection(parsed);
          return;
        }
      } catch {
        // Fallback to plain text below.
      }
    }
    const plain = e.dataTransfer.getData("text/plain").trim();
    if (plain.length >= 2) {
      onDropSelection({ quote: plain });
    }
  };

  const handleCardConnectClick = (targetId: string) => {
    if (!linkingFromId) {
      setLinkingFromId(targetId);
      return;
    }
    if (linkingFromId === targetId) {
      setLinkingFromId(null);
      return;
    }
    addNoteLink({ fromId: linkingFromId, toId: targetId, kind: linkKind });
    setLinkingFromId(null);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={cn(
        "flex-1 min-h-0 flex flex-col overflow-hidden transition-colors",
        dragOver && "v2-drop-zone-active",
      )}
    >
      {/* Top Action Strip */}
      <div className="px-3 py-2 border-b border-[var(--border-default)] flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs text-[var(--ink-secondary)] tabular-nums">
          {annotations.length} 条摘录 · {docLinks.length} 条连线
        </span>
        <div className="flex items-center gap-1">
          {annotations.length > 0 && onEnterSqueeze ? (
            <button
              type="button"
              onClick={onEnterSqueeze}
              title="只看划线摘要"
              className="inline-flex items-center gap-1 h-7 px-2 rounded-full text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <Quote className="h-3 w-3" />
              摘要
            </button>
          ) : null}
          {annotations.length > 0 ? (
            <button
              type="button"
              onClick={onExportMarkdown}
              title="导出 Markdown 笔记"
              className="inline-flex items-center gap-1 h-7 px-2 rounded-full text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <FileDown className="h-3 w-3" />
              导出
            </button>
          ) : null}
        </div>
      </div>

      {/* Linking Mode Banner (LiquidText-inspired) */}
      {linkingFromId ? (
        <div className="px-3 py-2 bg-[var(--accent-soft)] border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1.5 text-[var(--accent)] font-medium">
            <Link2 className="h-3.5 w-3.5" />
            <span>点选另一张摘录卡建立连线</span>
          </div>
          <div className="flex items-center gap-1">
            {NOTE_RELATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLinkKind(opt.id)}
                className={cn(
                  "px-2 py-0.5 rounded-full text-[11px] transition-colors",
                  linkKind === opt.id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                    : "bg-[var(--bg-surface)] text-[var(--ink-secondary)]",
                )}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setLinkingFromId(null)}
              className="ml-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              取消
            </button>
          </div>
        </div>
      ) : null}

      {/* Scrollable Drop & Cards Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Subtle LiquidText Drag Target Hint */}
        <div
          className={cn(
            "rounded-xl border border-dashed px-3 py-2 text-center text-xs transition-colors",
            dragOver
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
              : "border-[var(--border-default)] text-[var(--ink-muted)]",
          )}
        >
          {dragOver
            ? "松开即可收进串联板，并保留原文锚点"
            : "在正文划词后拖动“拖入随记”句柄至此处，或点卡间连线按钮建立关联"}
        </div>

        {/* Visual Connected Relation Ribbons */}
        {docLinks.length > 0 ? (
          <div className="rounded-xl bg-[var(--bg-app)] p-2.5 space-y-1.5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">已串联关系</p>
            {docLinks.map((link) => {
              const fromItem = annotationById.get(link.fromId);
              const toItem = annotationById.get(link.toId);
              const meta =
                NOTE_RELATION_OPTIONS.find((r) => r.id === link.kind) ?? NOTE_RELATION_OPTIONS[0];
              return (
                <div
                  key={link.id}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => fromItem && onJumpToHighlight(fromItem.id)}
                    className="truncate max-w-28 text-[var(--ink-primary)] hover:text-[var(--accent)] text-left"
                    title={fromItem?.quote}
                  >
                    {fromItem ? fromItem.quote.slice(0, 18) : "跨文档摘录"}
                  </button>
                  <span
                    className="px-1.5 py-0.5 rounded-full text-[10px] font-medium shrink-0"
                    style={{ backgroundColor: `${meta.color}18`, color: meta.color }}
                  >
                    —{meta.label}→
                  </span>
                  <button
                    type="button"
                    onClick={() => toItem && onJumpToHighlight(toItem.id)}
                    className="truncate max-w-28 flex-1 text-[var(--ink-primary)] hover:text-[var(--accent)] text-left"
                    title={toItem?.quote}
                  >
                    {toItem ? toItem.quote.slice(0, 18) : "跨文档摘录"}
                  </button>
                  <SimpleTooltip label="断开连线">
                    <button
                      type="button"
                      aria-label="断开连线"
                      onClick={() => removeNoteLink(link.id)}
                      className="v2-pressable p-0.5 text-[var(--ink-muted)] hover:text-[var(--danger)] shrink-0"
                    >
                      <Unlink className="h-3 w-3" />
                    </button>
                  </SimpleTooltip>
                </div>
              );
            })}
          </div>
        ) : null}

        {annotations.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <Plus className="h-5 w-5 mx-auto text-[var(--ink-muted)]" />
            <p className="text-sm font-medium text-[var(--ink-secondary)]">暂无本文摘录与连线</p>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              在正文选中段落后，可用荧光笔、实线/波浪/虚线下划线标注，或直接拖进本窗口串联。
            </p>
          </div>
        ) : (
          annotations.map((item) => {
            const colorInfo =
              HIGHLIGHT_COLORS.find((c) => c.id === item.color) ?? HIGHLIGHT_COLORS[0];
            const style = getAnnotationStyle(extensionsById, item.id);
            const active = activeNoteId === item.id;
            const isLinkSource = linkingFromId === item.id;
            const isLinkTargetCandidate = Boolean(linkingFromId && linkingFromId !== item.id);

            return (
              <article
                key={item.clientKey ?? item.id}
                className={cn(
                  "rounded-xl bg-[var(--bg-surface)] border p-3 space-y-2.5 transition-all",
                  isLinkSource
                    ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]"
                    : isLinkTargetCandidate
                      ? "border-dashed border-[var(--accent)] cursor-pointer hover:bg-[var(--accent-soft)]"
                      : active
                        ? "border-[var(--accent)]"
                        : "border-[var(--border-default)]",
                )}
                onClick={() => {
                  if (isLinkTargetCandidate) {
                    handleCardConnectClick(item.id);
                  } else {
                    onSelectNote(item.id);
                  }
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isLinkTargetCandidate) {
                        handleCardConnectClick(item.id);
                      } else {
                        onJumpToHighlight(item.id);
                      }
                    }}
                    className="flex-1 text-left pl-2.5 border-l-2 text-xs leading-relaxed text-[var(--ink-primary)] line-clamp-4 hover:text-[var(--accent)] transition-colors"
                    style={{ borderLeftColor: colorInfo.swatch }}
                    title="点击直跳原文对应段落"
                  >
                    {item.quote}
                  </button>
                  <SimpleTooltip label="跳回原文">
                    <button
                      type="button"
                      aria-label="跳回原文"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToHighlight(item.id);
                      }}
                      className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--accent)] shrink-0"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </SimpleTooltip>
                </div>

                <textarea
                  rows={2}
                  value={item.note}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onUpdateNote(item.id, e.target.value)}
                  placeholder="记下批注、#标签# 或 [[source:id|标题]] 关联…"
                  aria-label="编辑摘录随记"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:bg-[var(--bg-surface)] focus:ring-1 focus:ring-[var(--accent)] focus:outline-none resize-none"
                />

                {/* Style + Color + LiquidText Connect Actions */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-wrap items-center justify-between gap-2 pt-0.5"
                >
                  <div className="flex items-center gap-1.5">
                    {HIGHLIGHT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`改为${c.label}`}
                        onClick={() => onUpdateColor(item.id, c.id)}
                        className={cn(
                          "h-3.5 w-3.5 rounded-full transition-transform",
                          item.color === c.id
                            ? "ring-2 ring-offset-1 ring-[var(--ink-primary)] scale-110"
                            : "opacity-60 hover:opacity-100",
                        )}
                        style={{ backgroundColor: c.swatch }}
                      />
                    ))}
                    <span className="h-3 w-px bg-[var(--border-default)] mx-0.5" />
                    {HIGHLIGHT_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.label}
                        onClick={() => setAnnotationStyle(item.id, opt.id)}
                        className={cn(
                          "px-1.5 h-5 rounded text-[10px] transition-colors",
                          style === opt.id
                            ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                            : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    {annotations.length > 1 ? (
                      <Button
                        size="sm"
                        variant={isLinkSource ? "primary" : "ghost"}
                        className="h-6 px-2 text-[11px]"
                        onClick={() => handleCardConnectClick(item.id)}
                      >
                        <Link2 className="h-3 w-3" />
                        {isLinkSource ? "取消" : isLinkTargetCandidate ? "连到此卡" : "连线"}
                      </Button>
                    ) : null}
                    {onAskSelection ? (
                      <SimpleTooltip label="基于这条摘录问 AI">
                        <button
                          type="button"
                          aria-label="基于这条摘录问 AI"
                          onClick={() => onAskSelection(item.quote, item.versionId, item.charStart)}
                          className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                      </SimpleTooltip>
                    ) : null}
                    <SimpleTooltip label="删除摘录">
                      <button
                        type="button"
                        aria-label="删除摘录"
                        onClick={() => {
                          onRemove(item.id);
                        }}
                        className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </SimpleTooltip>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
