import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  BookmarkPlus,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  Crosshair,
  GitBranch,
  Globe,
  History,
  Layers,
  LayoutGrid,
  Loader2,
  MessageSquarePlus,
  PanelLeft,
  Pencil,
  Pin,
  RotateCcw,
  Search,
  SendHorizontal,
  SlidersHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import type { AskFocus, SourceSummary } from "../../../types";
import { useGraphDetailQuery, useGraphsQuery, useModelsQuery } from "../../api/queries";
import { ContentWidthHandles } from "../../components/desktop/ContentWidthHandles";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import {
  MarkdownView,
  type CitationContextPreview,
  type MarkdownCitation,
} from "../../components/markdown/MarkdownView";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import {
  computeBoardCardGroupLayout,
  extractAnswerKeyPoints,
} from "../../lib/askBoardExport";
import {
  computeSessionContextSummary,
  formatCompactTokens,
  getReasoningEffortMeta,
  MAX_ASK_AMENDMENTS,
  MAX_ASK_AMENDMENT_LENGTH,
  REASONING_EFFORT_OPTIONS,
} from "../../lib/askTelemetry";
import { AgentTraceAccordion } from "./AgentTraceAccordion";
import {
  AskDiscoveryEmptySection,
  AskDiscoveryGuideContent,
  buildAskComposerPlaceholder,
  formatFocusQuotePreview,
  getScopeSwitchNotice,
  isSameAskScopeSelection,
  mergePromptExampleIntoDraft,
  resolveAppliedAskScope,
  type AskDiscoveryContext,
} from "./AskDiscoveryGuide";
import { AskResumeBanner } from "./AskResumeBanner";
import { cn } from "../../lib/cn";
import {
  CitationChipWithPreview,
  resolveWorkspaceCitationContext,
} from "./CitationMicroPreview";
import { CitationComparePicker } from "./CitationComparePicker";
import { comparisonItems, formatThreadCitationMarkdown, isBoardCitation } from "../../lib/readerViews";
import {
  computeAutoTextareaHeight,
  resolveComposerMaxHeight,
} from "../../lib/contentWidthUtils";
import { copyPlainText, desktopBridge } from "../../lib/desktopBridge";
import { cleanCitationPreview } from "../../lib/citationPreview";
import { cleanDisplayTitle, cleanPlainSummary, sourceTypeTint } from "../../lib/format";
import { scrollIntoViewSafe } from "../../lib/motion";
import { actionBoardHref, buildKnowledgeHref } from "../../lib/navigation";
import type { NoteObjectEmbed } from "../../lib/noteSyntax";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { ActionProposalDialog } from "./ActionProposalDialog";
import { ActionHistoryDialog } from "./ActionHistoryDialog";
import { CompactSelect } from "../../components/ui/Select";
import { useActionHistory } from "./useActionHistory";
import { useActionProposal } from "./useActionProposal";
import { CARD_COLOR_PALETTE, useBoardStore } from "../../stores/boardStore";
import {
  buildAllScope,
  buildSourceScope,
  IDLE_ASK_RESUME,
  IDLE_ASK_RUNTIME,
  registerComposerDraft,
  sessionDisplayTitle,
  sortAskSessions,
  useAskSessionStore,
  type V2AskScope,
  type V2AskSession,
  type V2AskTurn,
  type V2Citation,
} from "../../stores/askSessionStore";
import { useUiStore } from "../../stores/uiStore";

function renderHighlightedMatch(text: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();
  const idx = lower.indexOf(qLower);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded px-0.5 bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function findSessionContentSnippet(session: V2AskSession, rawQuery: string): string | null {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return null;
  for (const turn of session.turns) {
    const candidates = [
      turn.text ?? "",
      ...(Array.isArray(turn.amendments) ? turn.amendments : []),
    ];
    for (const candidate of candidates) {
      const clean = candidate.replace(/\s+/g, " ").trim();
      if (!clean) continue;
      const hit = clean.toLowerCase().indexOf(q);
      if (hit >= 0) {
        const start = Math.max(0, hit - 14);
        const end = Math.min(clean.length, hit + q.length + 28);
        const prefix = start > 0 ? "…" : "";
        const suffix = end < clean.length ? "…" : "";
        return `${prefix}${clean.slice(start, end)}${suffix}`;
      }
    }
  }
  return null;
}

const BOARD_POINT_CARD_COLORS: ReadonlyArray<string> = [
  CARD_COLOR_PALETTE[0].value, // 奶油黄
  CARD_COLOR_PALETTE[1].value, // 薄荷绿
  CARD_COLOR_PALETTE[3].value, // 薰衣紫
  CARD_COLOR_PALETTE[4].value, // 珊瑚粉
  CARD_COLOR_PALETTE[5].value, // 云朵白
];

function sanitizeCitationSnippet(raw?: string | null): string {
  if (!raw) return "";
  const preCleaned = raw
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /\[!\s*(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION|INFO|SUMMARY|TODO|SUCCESS|QUESTION|FAILURE|DANGER|BUG|EXAMPLE|QUOTE)\s*\]?/gi,
      " ",
    )
    .replace(/(^|\s)\.\.\s+[a-zA-Z0-9_-]+::/g, "$1")
    .replace(/\\([_*[\]()~`>#+\-=|{}.!\\])/g, "$1")
    .replace(/(^|\s)#{1,6}\s+/g, "$1");
  const viaPreview = cleanCitationPreview(preCleaned);
  return cleanPlainSummary(viaPreview || preCleaned);
}

function sanitizeCitationContextPreview(
  preview: CitationContextPreview | null,
): CitationContextPreview | null {
  if (!preview) return null;
  const before = preview.before ? sanitizeCitationSnippet(preview.before) : undefined;
  const highlight = sanitizeCitationSnippet(preview.highlight) || preview.highlight;
  const after = preview.after ? sanitizeCitationSnippet(preview.after) : undefined;
  const sectionTitle = preview.sectionTitle
    ? sanitizeCitationSnippet(preview.sectionTitle) || preview.sectionTitle
    : undefined;
  return {
    ...(before ? { before } : {}),
    highlight,
    ...(after ? { after } : {}),
    ...(sectionTitle ? { sectionTitle } : {}),
  };
}

type AskTurnRowProps = {
  turn: V2AskTurn;
  turnIdx: number;
  isRunning: boolean;
  isEditing: boolean;
  editingDraft: string;
  canSaveNote: boolean;
  isSavedNote: boolean;
  isBoardExported: boolean;
  isCopied: boolean;
  onStartEdit: (turn: V2AskTurn) => void;
  onChangeEditingDraft: (value: string) => void;
  onCancelEdit: () => void;
  onSubmitEdit: (text: string, turnIdx: number) => void;
  onSaveAsNote: (turn: V2AskTurn, turnIdx: number) => void;
  onExportToBoard: (turn: V2AskTurn, turnIdx: number) => void;
  onOrganize: (turn: V2AskTurn) => void;
  onCopy: (turn: V2AskTurn) => void;
  onOpenActionHistory: () => void;
  onObjectClick: (embed: NoteObjectEmbed) => void;
  onOpenCitation: (citation: V2Citation) => void;
  onCompareCitations: (left: V2Citation, right: V2Citation) => void;
  onFocusConcept: (conceptId: string) => void;
  resolveCitationContext: (
    citation: MarkdownCitation,
    index: number,
  ) => Promise<CitationContextPreview | null> | CitationContextPreview | null;
};

const AskTurnRow = memo(function AskTurnRow({
  turn,
  turnIdx,
  isRunning,
  isEditing,
  editingDraft,
  canSaveNote,
  isSavedNote,
  isBoardExported,
  isCopied,
  onStartEdit,
  onChangeEditingDraft,
  onCancelEdit,
  onSubmitEdit,
  onSaveAsNote,
  onExportToBoard,
  onOrganize,
  onCopy,
  onOpenActionHistory,
  onObjectClick,
  onOpenCitation,
  onCompareCitations,
  onFocusConcept,
  resolveCitationContext,
}: AskTurnRowProps) {
  const [citationsExpanded, setCitationsExpanded] = useState(false);

  const sanitizedCitations = useMemo<V2Citation[]>(() => {
    if (!turn.citations || turn.citations.length === 0) return [];
    return turn.citations.map((cite) => ({
      ...cite,
      snippet: sanitizeCitationSnippet(cite.snippet),
    }));
  }, [turn.citations]);

  const citationSourceNames = useMemo(() => {
    if (sanitizedCitations.length === 0) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const cite of sanitizedCitations) {
      const name = cleanDisplayTitle(cite.title, cite.title).trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      names.push(name);
      if (names.length >= 3) break;
    }
    return names;
  }, [sanitizedCitations]);

  const resolveSanitizedCitationContext = useCallback(
    (
      citation: MarkdownCitation,
      index: number,
    ): Promise<CitationContextPreview | null> | CitationContextPreview | null => {
      const rawCite = turn.citations?.[index] ?? citation;
      const result = resolveCitationContext(rawCite, index);
      if (result && typeof (result as Promise<CitationContextPreview | null>).then === "function") {
        return (result as Promise<CitationContextPreview | null>).then(
          sanitizeCitationContextPreview,
        );
      }
      return sanitizeCitationContextPreview(result as CitationContextPreview | null);
    },
    [turn.citations, resolveCitationContext],
  );

  const handleCitationIndexClick = useCallback(
    (idx: number) => {
      const cite = turn.citations?.[idx];
      if (cite) onOpenCitation(cite);
    },
    [turn.citations, onOpenCitation],
  );

  return (
    <div className={cn(turn.role === "user" ? "flex justify-end group" : "")}>
      {turn.role === "user" ? (
        isEditing ? (
          <div className="w-full max-w-[85%] rounded-2xl border border-[var(--accent)] bg-[var(--bg-surface)] p-2.5 space-y-2">
            <textarea
              rows={2}
              autoFocus
              value={editingDraft}
              onChange={(e) => onChangeEditingDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  onCancelEdit();
                } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (editingDraft.trim() && !isRunning) {
                    onSubmitEdit(editingDraft, turnIdx);
                  }
                }
              }}
              className="w-full bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none resize-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <Button size="sm" variant="ghost" className="h-7 px-2.5 text-xs" onClick={onCancelEdit}>
                取消
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={!editingDraft.trim() || isRunning}
                className="h-7 px-2.5 text-xs"
                onClick={() => onSubmitEdit(editingDraft, turnIdx)}
              >
                重新发送
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-end gap-1.5 max-w-[85%]">
            {!isRunning ? (
              <button
                type="button"
                title="编辑此条提问并重新发送"
                aria-label="编辑并重发此条提问"
                onClick={() => onStartEdit(turn)}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-opacity shrink-0"
              >
                <Pencil className="h-3 w-3" />
              </button>
            ) : null}
            <div className="rounded-2xl rounded-tr-sm bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
              {turn.focusLabel ? (
                <div className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium max-w-full">
                  <Crosshair className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">聚焦：{turn.focusLabel}</span>
                </div>
              ) : null}
              <div>{turn.text}</div>
              {turn.amendments && turn.amendments.length > 0 ? (
                <div className="mt-2 pt-2 border-t border-[var(--border-default)] space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--accent)]">
                    已补充调整（{turn.amendments.length}）
                  </div>
                  <ol className="space-y-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {turn.amendments.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-0.5 inline-flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <span className="break-words whitespace-pre-wrap">{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] shrink-0" />
              <span className="text-xs font-medium text-[var(--ink-secondary)]">脉络伴读</span>
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">{turn.at}</span>
              {turn.webUsed ? <Badge variant="brand">含联网检索</Badge> : null}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
              <button
                type="button"
                title="手动保存：预览中心主题和要点，确认后写入白板（不会重新发起伴读）"
                disabled={isBoardExported || isRunning}
                onClick={() => onExportToBoard(turn, turnIdx)}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] transition-colors",
                  isBoardExported
                    ? "bg-[var(--ok-soft)] text-[var(--ok)] font-medium"
                    : "text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]",
                )}
              >
                {isBoardExported ? <Check className="h-3 w-3" /> : <LayoutGrid className="h-3 w-3" />}
                {isBoardExported ? "已拆白板" : "拆成白板卡片组"}
              </button>
              <button
                type="button"
                title="手动整理：选择目标后预览变更，确认再写入随记与白板（不重新发起伴读）"
                disabled={isRunning}
                onClick={() => onOrganize(turn)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]"
              >
                <Layers className="h-3 w-3" />
                整理到笔记和白板
              </button>
              {canSaveNote ? (
                <button
                  type="button"
                  title="手动保存：预览后确认将本条答复收进本文随记（不重新发起伴读）"
                  disabled={isSavedNote || isRunning}
                  onClick={() => onSaveAsNote(turn, turnIdx)}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] transition-colors",
                    isSavedNote
                      ? "bg-[var(--ok-soft)] text-[var(--ok)] font-medium"
                      : "text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  {isSavedNote ? <Check className="h-3 w-3" /> : <BookmarkPlus className="h-3 w-3" />}
                  {isSavedNote ? "已收随记" : "收进随记"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onCopy(turn)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                {isCopied ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                {isCopied ? "已复制" : "复制"}
              </button>
            </div>
          </div>

          {(turn.trace && turn.trace.length > 0) || turn.reasoning ? (
            <AgentTraceAccordion
              trace={turn.trace ?? []}
              reasoning={turn.reasoning}
              reasoningEffort={turn.reasoningEffort}
              contextUsage={turn.contextUsage}
              elapsedMs={turn.elapsedMs}
            />
          ) : null}

          <MarkdownView
            content={turn.text}
            citations={sanitizedCitations}
            onObjectClick={onObjectClick}
            onCitationClick={handleCitationIndexClick}
            resolveCitationContext={resolveSanitizedCitationContext}
          />

          {turn.agentReceipts && turn.agentReceipts.length > 0 ? (
            <div
              data-testid="agent-receipts"
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)] min-w-0">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                  <span className="truncate tabular-nums">
                    {turn.agentReceipts.every((r) => r.undone)
                      ? `写入回执（${turn.agentReceipts.length} 条已撤销）`
                      : `已执行写入回执（${turn.agentReceipts.length}）`}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={onOpenActionHistory}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] disabled:opacity-50 transition-colors shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  查看操作记录
                </button>
              </div>
              <ul className="space-y-1.5">
                {turn.agentReceipts.map((receipt) => (
                  <li
                    key={receipt.id}
                    className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-1.5"
                  >
                    <span
                      className={cn(
                        "whitespace-pre-wrap break-words leading-relaxed",
                        receipt.undone
                          ? "text-[var(--ink-muted)] line-through"
                          : "text-[var(--ink-primary)]",
                      )}
                    >
                      {receipt.summary || "已记录伴读写入"}
                    </span>
                    {receipt.undone ? (
                      <Badge variant="neutral" className="shrink-0">
                        已撤销
                      </Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {sanitizedCitations.length > 0 ? (
            <div className="pt-2.5 border-t space-y-2" style={{ borderColor: "var(--border-default)" }}>
              <button
                type="button"
                aria-expanded={citationsExpanded}
                onClick={() => setCitationsExpanded((prev) => !prev)}
                className="v2-pressable w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-full text-xs transition-colors"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--ink-secondary)",
                }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 font-medium shrink-0"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent)" }} />
                    <span className="tabular-nums">引用 {sanitizedCitations.length} 处来源</span>
                  </span>
                  {citationSourceNames.length > 0 ? (
                    <span className="truncate" style={{ color: "var(--ink-muted)" }}>
                      {citationSourceNames.join(" · ")}
                      {sanitizedCitations.length > citationSourceNames.length ? " …" : ""}
                    </span>
                  ) : null}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                    citationsExpanded && "rotate-180",
                  )}
                  style={{ color: "var(--ink-muted)" }}
                />
              </button>
              <CitationComparePicker
                items={comparisonItems(sanitizedCitations)}
                onCompare={(i, j) => {
                  const left = turn.citations?.[i];
                  const right = turn.citations?.[j];
                  if (left && right) onCompareCitations(left, right);
                }}
              />

              {citationsExpanded ? (
                <div className="grid grid-cols-1 gap-1.5">
                  {sanitizedCitations.map((cite, index) => (
                    <div key={cite.id} className="min-w-0">
                      <CitationChipWithPreview
                        citation={cite}
                        index={index}
                        onOpenCitation={() => onOpenCitation(turn.citations?.[index] ?? cite)}
                        resolveCitationContext={resolveSanitizedCitationContext}
                      />
                      {isBoardCitation(cite) ? (
                        <div className="flex gap-3 px-3 py-1 text-xs text-[var(--accent)]">
                          <button type="button" onClick={() => onOpenCitation(cite)}>
                            {cite.nodeId ? "定位白板节点" : "打开白板"}
                          </button>
                          {cite.conceptId ? (
                            <button type="button" onClick={() => cite.conceptId && onFocusConcept(cite.conceptId)}>星图聚焦</button>
                          ) : null}
                          {cite.sourceId && cite.versionId ? (
                            <button type="button" onClick={() => onOpenCitation({
                              ...cite, graphId: undefined, nodeId: undefined, snippet: "", locatorStatus: "unverified",
                            })}>查看关联资料</button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
});

export function AskPane({
  session,
  sources,
  compactIsland = false,
  onSelectSession,
  onNewSession,
  onOpenCitation,
  onCompareCitations,
  onFocusConcept,
  incomingPrompt,
  onConsumeIncomingPrompt,
  showSourceToggle,
  sourcePaneOpen,
  onToggleSourcePane,
  activeDoc,
  activeSectionContext,
  activeSelectionText,
  onBoardCardsCreated,
}: {
  session: V2AskSession;
  sources: SourceSummary[];
  compactIsland?: boolean;
  onSelectSession: (threadId: string) => void;
  onNewSession: (scope: V2AskScope) => void;
  onOpenCitation: (citation: V2Citation) => void;
  onCompareCitations: (left: V2Citation, right: V2Citation) => void;
  onFocusConcept: (conceptId: string) => void;
  incomingPrompt?: { id: number; prompt: string; focus?: AskFocus } | null;
  onConsumeIncomingPrompt?: () => void;
  showSourceToggle?: boolean;
  sourcePaneOpen?: boolean;
  onToggleSourcePane?: () => void;
  activeDoc?: { sourceId: string; versionId?: string } | null;
  activeSectionContext?: { title: string; content: string; start?: number; versionId: string } | null;
  activeSelectionText?: string | null;
  onBoardCardsCreated?: (boardId: string, versionId: string) => boolean;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sessions = useAskSessionStore((s) => s.sessions);
  const syncTurnReceiptsFromHistory = useAskSessionStore((s) => s.syncTurnReceiptsFromHistory);
  const runtime = useAskSessionStore(
    (s) => s.runtimeByThread[session.threadId] ?? IDLE_ASK_RUNTIME,
  );
  const resumeState = useAskSessionStore(
    (s) => s.resumeByThread[session.threadId] ?? IDLE_ASK_RESUME,
  );
  const checkThreadResume = useAskSessionStore((s) => s.checkThreadResume);
  const resumeInterruptedTask = useAskSessionStore((s) => s.resumeInterruptedTask);
  const dismissResumeCandidate = useAskSessionStore((s) => s.dismissResumeCandidate);
  const clearResumeNotice = useAskSessionStore((s) => s.clearResumeNotice);
  const updateSession = useAskSessionStore((s) => s.updateSession);
  const renameSession = useAskSessionStore((s) => s.renameSession);
  const togglePinSession = useAskSessionStore((s) => s.togglePinSession);
  const deleteSession = useAskSessionStore((s) => s.deleteSession);
  const storeSubmitQuestion = useAskSessionStore((s) => s.submitQuestion);
  const storeAmendQuestion = useAskSessionStore((s) => s.amendQuestion);
  const storeCancelQuestion = useAskSessionStore((s) => s.cancelQuestion);
  const pushToast = useUiStore((s) => s.pushToast);

  const { data: modelState } = useModelsQuery();
  const activeModel = useMemo(() => {
    const profiles = modelState?.profiles ?? [];
    return profiles.find((p) => p.id === modelState?.active_id) ?? profiles[0] ?? null;
  }, [modelState]);

  const [historyOpen, setHistoryOpen] = useState(!compactIsland && !sourcePaneOpen);
  const [compactHistoryOpen, setCompactHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameCancelledRef = useRef(false);
  const [focusContextEnabled, setFocusContextEnabled] = useState(false);
  const [picked, setPicked] = useState<{ thread: string; focus: AskFocus } | null>(null);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeSearch, setScopeSearch] = useState("");
  const [draftScopeIds, setDraftScopeIds] = useState<string[]>([]);
  const [effortOpen, setEffortOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);

  const runStatus = runtime.status;
  const isRunning = runStatus === "running" || runStatus === "cancelling";
  const stageText = runtime.stageText;
  const liveTrace = runtime.liveTrace;
  const liveReasoning = runtime.liveReasoning;
  const liveAnswer = runtime.liveAnswer;
  const runError = runtime.error;

  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNoteIds, setSavedNoteIds] = useState<Record<string, boolean>>({});
  const [exportedBoardIds, setExportedBoardIds] = useState<Record<string, boolean>>({});
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editingTurnDraft, setEditingTurnDraft] = useState("");
  const [localDraft, setLocalDraft] = useState<string>(() => session.draft ?? "");

  const consumedPromptIdRef = useRef<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composerBoxRef = useRef<HTMLDivElement>(null);
  const focusTextareaAfterGuideCloseRef = useRef(false);
  const conversationColumnRef = useRef<HTMLDivElement>(null);
  const threadScrollRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const draftSyncTimerRef = useRef<number | null>(null);
  const draftStateRef = useRef({
    threadId: session.threadId,
    draft: session.draft ?? "",
    dirty: false,
  });

  const flushLocalDraft = useCallback(
    (targetThreadId: string, draftValue: string) => {
      if (draftSyncTimerRef.current !== null) {
        window.clearTimeout(draftSyncTimerRef.current);
        draftSyncTimerRef.current = null;
      }
      draftStateRef.current.dirty = false;
      updateSession(targetThreadId, (cur) =>
        cur.draft === draftValue ? cur : { ...cur, draft: draftValue },
      );
    },
    [updateSession],
  );

  // Switch threads: flush pending draft for previous thread and load new thread's draft.
  useEffect(() => {
    const prev = draftStateRef.current;
    if (prev.threadId !== session.threadId) {
      if (prev.dirty) {
        flushLocalDraft(prev.threadId, prev.draft);
      }
      const nextDraft = session.draft ?? "";
      draftStateRef.current = { threadId: session.threadId, draft: nextDraft, dirty: false };
      setLocalDraft(nextDraft);
      shouldAutoScrollRef.current = true;
    } else if (!prev.dirty && (session.draft ?? "") !== prev.draft) {
      const nextDraft = session.draft ?? "";
      draftStateRef.current.draft = nextDraft;
      setLocalDraft(nextDraft);
    }
  }, [session.threadId, session.draft, flushLocalDraft]);

  useEffect(() => {
    const unregister = registerComposerDraft({
      dirty: () => draftStateRef.current.dirty,
      flush: () => {
        const latest = draftStateRef.current;
        flushLocalDraft(latest.threadId, latest.draft);
      },
    });
    return () => {
      unregister();
      const latest = draftStateRef.current;
      if (latest.dirty) {
        flushLocalDraft(latest.threadId, latest.draft);
      } else if (draftSyncTimerRef.current !== null) {
        window.clearTimeout(draftSyncTimerRef.current);
        draftSyncTimerRef.current = null;
      }
    };
  }, [flushLocalDraft]);

  const handleDraftChange = useCallback(
    (nextDraft: string) => {
      setLocalDraft(nextDraft);
      const threadId = session.threadId;
      draftStateRef.current = { threadId, draft: nextDraft, dirty: true };
      if (draftSyncTimerRef.current !== null) {
        window.clearTimeout(draftSyncTimerRef.current);
      }
      draftSyncTimerRef.current = window.setTimeout(() => {
        draftSyncTimerRef.current = null;
        if (draftStateRef.current.threadId === threadId) {
          draftStateRef.current.dirty = false;
        }
        updateSession(threadId, (cur) =>
          cur.draft === nextDraft ? cur : { ...cur, draft: nextDraft },
        );
      }, 300);
    },
    [session.threadId, updateSession],
  );

  const handleInsertPromptExample = useCallback(
    (examplePrompt: string) => {
      const result = mergePromptExampleIntoDraft(draftStateRef.current.draft, examplePrompt);
      focusTextareaAfterGuideCloseRef.current = true;
      setGuideOpen(false);
      if (result.mode !== "unchanged") {
        handleDraftChange(result.nextDraft);
      }
      const nextLen = result.nextDraft.length;
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(nextLen, nextLen);
      });
    },
    [handleDraftChange],
  );

  const handleThreadScroll = useCallback(() => {
    const el = threadScrollRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceToBottom < 96;
  }, []);

  const syncTextareaHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = resolveComposerMaxHeight(window.innerHeight, compactIsland);
    const { height, overflowY } = computeAutoTextareaHeight(el.scrollHeight, 38, maxHeight);
    el.style.height = `${height}px`;
    el.style.overflowY = overflowY;
  }, [compactIsland]);

  useLayoutEffect(() => {
    syncTextareaHeight();
  }, [localDraft, session.threadId, syncTextareaHeight]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const onResize = () => syncTextareaHeight();
    window.addEventListener("resize", onResize);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(el);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [syncTextareaHeight]);

  useEffect(() => {
    if (compactIsland) setHistoryOpen(false);
    else setHistoryOpen(!sourcePaneOpen);
  }, [compactIsland, sourcePaneOpen]);

  const sessionList = useMemo(() => sortAskSessions(Object.values(sessions)), [sessions]);

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessionList;
    return sessionList.filter((s) => {
      if (sessionDisplayTitle(s).toLowerCase().includes(q)) return true;
      if (cleanDisplayTitle(s.scope.label, s.scope.label).toLowerCase().includes(q)) return true;
      return s.turns.some(
        (turn) =>
          (turn.text ?? "").toLowerCase().includes(q) ||
          (Array.isArray(turn.amendments) &&
            turn.amendments.some((item) => item.toLowerCase().includes(q))),
      );
    });
  }, [sessionList, historyQuery]);

  const focusTarget = useMemo(() => {
    if (picked?.thread === session.threadId) {
      return {
        kind: "selection" as const, pillLabel: "聚焦划词", badgeLabel: "当前划词",
        tooltip: picked.focus.quote.slice(0, 160), focus: picked.focus,
      };
    }
    const selection = (activeSelectionText ?? "").trim();
    const version = activeSectionContext?.versionId ?? activeDoc?.versionId;
    if (selection.length >= 3 && version) {
      return {
        kind: "selection" as const,
        pillLabel: "聚焦划词",
        badgeLabel: "当前划词",
        tooltip: `仅聚焦当前划词片段提问（${selection.length} 字 · 只读模式，不查阅其他资料，也不执行笔记/专题/白板写入）`,
        focus: { source_version_id: version, quote: selection } satisfies AskFocus,
      };
    }
    const secTitle = (activeSectionContext?.title ?? "").trim();
    const secContent = activeSectionContext?.content ?? "";
    if (secTitle && secContent && activeSectionContext) {
      const shortTitle = secTitle.length > 10 ? `${secTitle.slice(0, 10)}…` : secTitle;
      return {
        kind: "section" as const,
        pillLabel: `聚焦当前章节（${shortTitle}）`,
        badgeLabel: `章节：${secTitle}`,
        tooltip: `仅聚焦当前章节《${secTitle}》（${secContent.length} 字 · 只读模式，不查阅其他资料，也不执行笔记/专题/白板写入）`,
        focus: {
          source_version_id: activeSectionContext.versionId,
          char_start: activeSectionContext.start,
          quote: secContent,
        } satisfies AskFocus,
      };
    }
    return null;
  }, [activeSelectionText, activeSectionContext, activeDoc?.versionId, picked, session.threadId]);

  useEffect(() => {
    setPicked(null);
    setFocusContextEnabled(false);
  }, [session.threadId]);

  useEffect(() => {
    if (focusContextEnabled && !focusTarget) {
      setFocusContextEnabled(false);
    }
  }, [focusContextEnabled, focusTarget]);

  const filteredScopeSources = useMemo(() => {
    const q = scopeSearch.trim().toLowerCase();
    if (!q) return sources;
    return sources.filter((src) =>
      cleanDisplayTitle(src.title || src.source_name).toLowerCase().includes(q),
    );
  }, [sources, scopeSearch]);

  const scopedSourceId = session.scope.kind === "source" ? session.scope.sourceIds[0] : null;
  const { data: allGraphs = [] } = useGraphsQuery(false);
  const linkedGraph = useMemo(() => {
    if (!scopedSourceId) return null;
    return allGraphs.find((g) => g.source_id === scopedSourceId) ?? null;
  }, [allGraphs, scopedSourceId]);
  const { data: linkedGraphDetail } = useGraphDetailQuery(
    session.turns.length === 0 ? (linkedGraph?.id ?? null) : null,
  );
  const briefing = useMemo(() => {
    const contract = linkedGraphDetail?.content_contract;
    if (!contract || !linkedGraph) return null;
    const mainQuestion = typeof contract.main_question === "string" ? contract.main_question.trim() : "";
    const keyPoints = Array.isArray(contract.key_points)
      ? contract.key_points
          .map((kp) => (kp && typeof kp.text === "string" ? kp.text.trim() : ""))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    if (!mainQuestion && keyPoints.length === 0) return null;
    return {
      mainQuestion,
      keyPoints,
      graphId: linkedGraph.id,
      nodeCount: linkedGraphDetail?.nodes?.length ?? 0,
    };
  }, [linkedGraphDetail, linkedGraph]);

  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;
    scrollIntoViewSafe(scrollEndRef.current, { block: "end" });
  }, [session.turns.length, runStatus, liveTrace.length, liveReasoning.length, liveAnswer]);

  useEffect(() => {
    if (runStatus !== "running" && runStatus !== "cancelling") {
      setElapsedSec(0);
      return;
    }
    const start = runtime.startedAt ?? Date.now();
    setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [runStatus, runtime.startedAt]);

  useEffect(() => {
    if (!incomingPrompt || consumedPromptIdRef.current === incomingPrompt.id) return;
    consumedPromptIdRef.current = incomingPrompt.id;
    onConsumeIncomingPrompt?.();
    const existingDraft = draftStateRef.current.draft.trim();
    if (incomingPrompt.focus) {
      setPicked({ thread: session.threadId, focus: incomingPrompt.focus });
      setFocusContextEnabled(true);
      if (runStatus === "running" || runStatus === "cancelling") {
        pushToast({ kind: "info", title: "划词已留给下一轮，当前任务不会读取它" });
        return;
      }
      if (existingDraft) {
        pushToast({ kind: "info", title: "已附加划词选区（只读），并保留输入框中的已有草稿" });
      }
    }
    if (incomingPrompt.prompt && !existingDraft) handleDraftChange(incomingPrompt.prompt);
    textareaRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingPrompt]);

  const applyScopeChoice = (nextScope: V2AskScope, options?: { explicitAllButton?: boolean }) => {
    if (nextScope.kind !== "all" && nextScope.sourceVersionIds.length !== nextScope.sourceIds.length) {
      pushToast({ kind: "error", title: "部分资料没有可用版本，请重新选择" });
      return;
    }
    const decision = resolveAppliedAskScope(session.scope, nextScope, session.turns.length, options);
    setScopeOpen(false);
    setScopeSearch("");
    if (decision.kind === "noop") return;
    setPicked(null);
    setFocusContextEnabled(false);
    if (decision.kind === "update") {
      updateSession(session.threadId, (cur) => ({
        ...cur,
        scope: decision.scope,
        updatedAt: new Date().toISOString(),
      }));
    } else {
      onNewSession(decision.scope);
    }
  };

  const handleOpenScopePopover = (open: boolean) => {
    setScopeOpen(open);
    if (open) {
      setScopeSearch("");
      setDraftScopeIds(session.scope.kind === "all" ? [] : [...session.scope.sourceIds]);
    }
  };

  const handleApplyMultiScope = () => {
    if (isSameAskScopeSelection(session.scope, draftScopeIds)) {
      setScopeOpen(false);
      setScopeSearch("");
      return;
    }
    if (draftScopeIds.length === 0) {
      applyScopeChoice(buildAllScope());
      return;
    }
    const existingVersionBySourceId = new Map<string, string>();
    session.scope.sourceIds.forEach((sid, idx) => {
      const vid = session.scope.sourceVersionIds[idx];
      if (sid && vid) existingVersionBySourceId.set(sid, vid);
    });
    if (draftScopeIds.length === 1) {
      const sid = draftScopeIds[0];
      const only = sources.find((s) => s.id === sid);
      if (only) {
        applyScopeChoice(buildSourceScope(only, existingVersionBySourceId.get(sid)));
        return;
      }
      const pinnedVid = existingVersionBySourceId.get(sid);
      applyScopeChoice({
        kind: "source",
        label: "已选 1 份资料",
        sourceIds: [sid],
        sourceVersionIds: pinnedVid ? [pinnedVid] : [],
        sourceScopeId: null,
      });
      return;
    }
    const sourceOrder = new Map(sources.map((s, idx) => [s.id, idx]));
    const orderedIds = [...draftScopeIds].sort((a, b) => {
      const ia = sourceOrder.get(a) ?? Number.MAX_SAFE_INTEGER;
      const ib = sourceOrder.get(b) ?? Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
    const versionIds = orderedIds
      .map((sid) => {
        const existing = existingVersionBySourceId.get(sid);
        if (existing) return existing;
        return sources.find((s) => s.id === sid)?.latest_version_id || "";
      })
      .filter((vid) => vid.length > 0);
    applyScopeChoice({
      kind: "selected",
      label: `已选 ${orderedIds.length} 份资料`,
      sourceIds: orderedIds,
      sourceVersionIds: versionIds,
      sourceScopeId: null,
    });
  };

  const activeAmendments = runtime.lastAmendments ?? [];
  const trimmedDraft = localDraft.trim();
  const amendmentCountReached = activeAmendments.length >= MAX_ASK_AMENDMENTS;
  const amendmentTooLong = trimmedDraft.length > MAX_ASK_AMENDMENT_LENGTH;
  const canAmend =
    runStatus === "running" &&
    trimmedDraft.length > 0 &&
    !amendmentCountReached &&
    !amendmentTooLong;

  const submitQuestion = useCallback(
    async (rawQuestion: string, isRetry = false, replaceFromIndex?: number) => {
      const question = (rawQuestion ?? "").trim();
      if (!question || runStatus === "running" || runStatus === "cancelling") return;
      if (draftSyncTimerRef.current !== null) {
        window.clearTimeout(draftSyncTimerRef.current);
        draftSyncTimerRef.current = null;
      }
      if (!isRetry && replaceFromIndex === undefined) {
        draftStateRef.current = { threadId: session.threadId, draft: "", dirty: false };
        setLocalDraft("");
      }
      shouldAutoScrollRef.current = true;
      setEditingTurnId(null);
      setEditingTurnDraft("");

      const useComposerFocus = !isRetry && replaceFromIndex === undefined;
      const focus = isRetry
        ? runtime.lastFocus
        : useComposerFocus && focusContextEnabled
          ? focusTarget?.focus
          : undefined;
      const focusLabel = isRetry
        ? runtime.lastFocusLabel
        : useComposerFocus && focusContextEnabled && focusTarget
          ? focusTarget.badgeLabel
          : undefined;

      if (useComposerFocus && picked) {
        setPicked(null);
        setFocusContextEnabled(false);
      }
      await storeSubmitQuestion(session.threadId, question, {
        isRetry,
        replaceFromIndex,
        focus,
        focusLabel,
        ...(isRetry ? { amendments: runtime.lastAmendments } : {}),
      });
    },
    [
      runStatus,
      session.threadId,
      storeSubmitQuestion,
      picked,
      focusContextEnabled,
      focusTarget,
      runtime.lastFocus,
      runtime.lastFocusLabel,
      runtime.lastAmendments,
    ],
  );

  const handleAmendQuestion = useCallback(
    async (rawAmendment: string) => {
      const trimmed = (rawAmendment ?? "").trim();
      if (!trimmed || runStatus !== "running") return;
      if (activeAmendments.length >= MAX_ASK_AMENDMENTS) {
        pushToast({
          kind: "info",
          title: `本轮调整已达上限（最多 ${MAX_ASK_AMENDMENTS} 条）`,
          description: "可等待当前回答完成，或先停止后重新提问。",
        });
        return;
      }
      if (trimmed.length > MAX_ASK_AMENDMENT_LENGTH) {
        pushToast({
          kind: "info",
          title: `单条调整不超过 ${MAX_ASK_AMENDMENT_LENGTH} 字`,
          description: `当前已输入 ${trimmed.length} 字，请精简后再调整。`,
        });
        return;
      }
      if (draftSyncTimerRef.current !== null) {
        window.clearTimeout(draftSyncTimerRef.current);
        draftSyncTimerRef.current = null;
      }
      draftStateRef.current = { threadId: session.threadId, draft: "", dirty: false };
      setLocalDraft("");
      shouldAutoScrollRef.current = true;
      setEditingTurnId(null);
      setEditingTurnDraft("");
      await storeAmendQuestion(session.threadId, trimmed);
    },
    [
      runStatus,
      activeAmendments.length,
      pushToast,
      session.threadId,
      storeAmendQuestion,
    ],
  );

  useEffect(() => {
    const threadId = session.threadId;
    void checkThreadResume(threadId, { clearDismissed: true });
    if (typeof desktopBridge.window?.onStateSync !== "function") return;
    return desktopBridge.window.onStateSync((ev) => {
      if (ev.domain !== "ask" && ev.domain !== "all") return;
      if (ev.entityId && ev.entityId !== threadId) return;
      void checkThreadResume(threadId);
    });
  }, [session.threadId, checkThreadResume]);

  const visibleResumeCandidate =
    !isRunning &&
    resumeState.candidate &&
    resumeState.dismissedRequestId !== resumeState.candidate.request_id
      ? resumeState.candidate
      : null;

  const handleResumeInterruptedTask = useCallback(() => {
    if (isRunning || !visibleResumeCandidate) return;
    shouldAutoScrollRef.current = true;
    setEditingTurnId(null);
    setEditingTurnDraft("");
    void resumeInterruptedTask(session.threadId, visibleResumeCandidate);
  }, [isRunning, visibleResumeCandidate, resumeInterruptedTask, session.threadId]);

  const handleCancel = () => {
    storeCancelQuestion(session.threadId);
  };

  const contextSummary = useMemo(
    () =>
      computeSessionContextSummary({
        turns: session.turns,
        draft: session.draft,
        liveContextUsage: runtime.liveContextUsage,
        liveTrace: runtime.liveTrace,
        activeModel,
      }),
    [session.turns, session.draft, runtime.liveContextUsage, runtime.liveTrace, activeModel],
  );
  const currentEffortMeta = getReasoningEffortMeta(session.reasoningEffort);

  const noteTarget = useMemo(() => {
    if (session.scope.kind !== "all" && session.scope.sourceIds.length === 1 &&
        session.scope.sourceVersionIds.length <= 1) {
      const sid = session.scope.sourceIds[0];
      const vid =
        session.scope.sourceVersionIds[0] ||
        (activeDoc?.sourceId === sid ? activeDoc.versionId : undefined) ||
        sources.find((s) => s.id === sid)?.latest_version_id ||
        "";
      if (sid && vid) return { sourceId: sid, versionId: vid };
    }
    return null;
  }, [session.scope, activeDoc, sources]);

  const turnsRef = useRef(session.turns);
  turnsRef.current = session.turns;

  const [savedThreadTurn, setSavedThreadTurn] = useState("");
  const [selectBoardFor, setSelectBoardFor] = useState<V2AskTurn | null>(null);
  const actionContext = JSON.stringify([
    session.threadId, session.scope.kind, session.scope.sourceIds, session.scope.sourceVersionIds,
    noteTarget?.sourceId, noteTarget?.versionId, activeDoc?.sourceId, activeDoc?.versionId,
    session.turns.map((t) => t.id), isRunning,
  ]);
  const [organize, setOrganize] = useState<V2AskTurn | null>(null);
  const [organizeSource, setOrganizeSource] = useState("");
  const [organizeSpace, setOrganizeSpace] = useState("");
  const collections = useUiStore((s) => s.collections);
  useEffect(() => {
    setSelectBoardFor(null);
    setOrganize(null);
  }, [actionContext]);
  const refreshMembership = useCallback(() => {
    for (const key of ["sources", "libraryOverview", "askScopePreview", "graphs"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [queryClient]);
  const history = useActionHistory(session.threadId, (item) => {
    syncTurnReceiptsFromHistory(session.threadId, [item]);
    refreshMembership();
    if (item.action === "save_note") setSavedThreadTurn((id) => id === item.turn_id ? "" : id);
    if (item.action === "save_annotation") setSavedNoteIds((prev) => ({ ...prev, [item.turn_id]: false }));
    if (item.action === "create_cards") setExportedBoardIds((prev) => ({ ...prev, [item.turn_id]: false }));
  }, (items) => {
    syncTurnReceiptsFromHistory(session.threadId, items);
    if (items.some((op) => op.space_id || op.action === "agent_changes")) refreshMembership();
    const active = items.filter((op) => op.undone_at === null);
    setSavedThreadTurn(active.find((op) => op.action === "save_note")?.turn_id ?? "");
    setSavedNoteIds(Object.fromEntries(active.filter((op) => op.action === "save_annotation").map((op) => [op.turn_id, true])));
    setExportedBoardIds(Object.fromEntries(active.filter((op) => op.action === "create_cards").map((op) => [op.turn_id, true])));
  });

  const historyRef = useRef(history);
  historyRef.current = history;

  const handleOpenActionHistory = useCallback(() => {
    void historyRef.current.show();
  }, []);

  const historyButton = (
    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" title="操作记录"
      disabled={isRunning} onClick={() => void history.show()}>
      <RotateCcw className="h-3.5 w-3.5" />
      <span>操作记录</span>
    </Button>
  );
  const { propose, dialog } = useActionProposal(actionContext, history.checkAfterWrite, (result, intent) => {
    const turnId = intent.turn_id;
    if (result.action === "save_note") {
      setSavedThreadTurn(turnId);
      pushToast({
        kind: "success",
        title: "已将整段伴读沉淀为随记",
        action: { label: "打开随记", onClick: () => navigate(`/notes?id=${encodeURIComponent(result.record.id)}`) },
      });
    } else if (result.action === "organize_answer") {
      if (result.record.space) refreshMembership();
      pushToast({
        kind: "success", title: "已保存随记和白板卡片组",
        description: "可在操作记录中整组撤销。",
        action: { label: "打开随记", onClick: () => navigate(`/notes?id=${encodeURIComponent(result.record.note.id)}`) },
      });
    } else if (result.action === "save_annotation") {
      setSavedNoteIds((prev) => ({ ...prev, [turnId]: true }));
      pushToast({ kind: "success", title: "已收入本文随记库" });
    } else {
      setExportedBoardIds((prev) => ({ ...prev, [turnId]: true }));
      const id = result.record.graph_id;
      const opened = intent.action === "create_cards" && onBoardCardsCreated?.(id, intent.source_version_id);
      const href = actionBoardHref(result.operation);
      pushToast({
        kind: "success", title: "已生成白板卡片组",
        action: opened || !href ? undefined : {
          label: "前往白板",
          onClick: () => navigate(href),
        },
      });
    }
  });

  const handleSaveAsNote = useCallback((turn: V2AskTurn) => {
    if (!noteTarget || !turn.text.trim() || turn.role !== "assistant") return;
    const cite = turn.citations?.find((c) =>
      c.sourceId === noteTarget.sourceId && c.versionId === noteTarget.versionId && c.snippet?.trim(),
    );
    void propose({
      action: "save_annotation", thread_id: session.threadId, turn_id: turn.id,
      source_id: noteTarget.sourceId, source_version_id: noteTarget.versionId,
      quote: cite?.snippet?.trim() ?? "", start: cite?.start, end: cite?.end,
      note: `伴读要点：${turn.text.trim()}`,
    });
  }, [noteTarget, session.threadId, propose]);

  const handleExportToBoard = useCallback((
    turn: V2AskTurn, turnIdx: number, target = noteTarget, bundle?: { spaceId: string },
  ) => {
    if (turnIdx < 0 || turnsRef.current[turnIdx]?.id !== turn.id || !turn.text.trim() || turn.role !== "assistant") return;
    if (!target) {
      setSelectBoardFor(turn);
      return;
    }
    const prev = turnsRef.current[turnIdx - 1];
    const group = extractAnswerKeyPoints(turn.text.trim(), prev?.role === "user" ? prev.text.trim() : "");
    const { sourceId, versionId } = target;
    const graph = allGraphs.find((g) =>
      g.source_id === sourceId && g.source_version_id === versionId && !g.archived_at,
    );
    const id = graph?.id ?? `source-board:${sourceId}`;
    const board = useBoardStore.getState();
    const notes = board.byGraph[id]?.pinnedNotes ?? [];
    const originY = notes.reduce((y, n) => Math.max(y, n.y + 228), 80);
    const layout = computeBoardCardGroupLayout(group.points.length, { x: 80, y: originY });
    const draft = {
      thread_id: session.threadId, turn_id: turn.id,
      source_id: sourceId, source_version_id: versionId,
      graph_id: id, expected_version: board.versionByGraph[id] ?? 0,
      cards: [
        { ...group.center, ...layout.center, color: CARD_COLOR_PALETTE[2].value },
        ...group.points.map((pt, i) => ({
          ...pt, ...layout.points[i], color: BOARD_POINT_CARD_COLORS[i % BOARD_POINT_CARD_COLORS.length],
        })),
      ],
    };
    if (bundle) {
      const references = turn.citations?.map((cite, i) =>
        formatThreadCitationMarkdown(cite, i, cleanDisplayTitle(cite.title, cite.title))).join("\n");
      void propose({
        ...draft, action: "organize_answer", space_id: bundle.spaceId || undefined,
        title: group.center.title,
        content: [prev?.role === "user" && prev.text.trim() ? `## ${prev.text.trim()}` : "",
          turn.text.trim(), references ? `**参考出处**\n${references}` : ""].filter(Boolean).join("\n\n"),
      });
    } else {
      void propose({ ...draft, action: "create_cards" });
    }
  }, [noteTarget, allGraphs, session.threadId, propose]);

  const handleCopy = useCallback((turn: V2AskTurn) => {
    void copyPlainText(turn.text).then((ok) => {
      if (ok) {
        setCopiedId(turn.id);
        window.setTimeout(() => setCopiedId((cur) => (cur === turn.id ? null : cur)), 1500);
      }
    });
  }, []);

  const handleResolveCitationContext = useCallback(
    (citation: MarkdownCitation) =>
      resolveWorkspaceCitationContext(citation, queryClient),
    [queryClient],
  );

  const handleObjectClick = useCallback(
    (embed: NoteObjectEmbed) => {
      if (embed.kind === "source") navigate(`/sources/${encodeURIComponent(embed.id)}`);
      else if (embed.kind === "concept") navigate(`/galaxy?concept=${encodeURIComponent(embed.id)}`);
      else navigate("/notes");
    },
    [navigate],
  );

  const handleStartEditTurn = useCallback((turn: V2AskTurn) => {
    setEditingTurnId(turn.id);
    setEditingTurnDraft(turn.text);
  }, []);

  const handleCancelEditTurn = useCallback(() => {
    setEditingTurnId(null);
  }, []);

  const handleSubmitEditTurn = useCallback(
    (text: string, turnIdx: number) => {
      void submitQuestion(text, false, turnIdx);
    },
    [submitQuestion],
  );

  const handleSaveThreadAsNote = () => {
    if (session.turns.length === 0) return;
    const noteTitle = `伴读整理：${sessionDisplayTitle(session)}`;
    const lines: string[] = [
      `> AI 伴读整理 · 问答范围：${cleanScopeLabel} · 共 ${session.turns.length} 条记录（回答为模型综合生成，以下「参考出处」可点击直达对应原文）`,
      "",
    ];
    let qIndex = 0;
    for (const turn of session.turns) {
      if (turn.role === "user") {
        qIndex += 1;
        lines.push(`## 问 ${qIndex}：${(turn.text ?? "").trim().replace(/\s+/g, " ")}`, "");
        if (turn.amendments && turn.amendments.length > 0) {
          turn.amendments.forEach((item, idx) => {
            lines.push(`- 调整 ${idx + 1}：${item.trim().replace(/\s+/g, " ")}`);
          });
          lines.push("");
        }
      } else {
        lines.push((turn.text ?? "").trim(), "");
        if (turn.citations && turn.citations.length > 0) {
          lines.push("**参考出处**");
          turn.citations.forEach((cite, idx) => {
            lines.push(
              formatThreadCitationMarkdown(
                cite,
                idx,
                cleanDisplayTitle(cite.title, cite.title),
              ),
            );
          });
          lines.push("");
        }
      }
    }
    void propose({
      action: "save_note", thread_id: session.threadId,
      turn_id: session.turns[session.turns.length - 1].id,
      title: noteTitle, content: lines.join("\n").trim(),
    });
  };

  const hasQueuedSelection = Boolean(picked?.thread === session.threadId && focusContextEnabled);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.altKey &&
      !event.nativeEvent.isComposing &&
      event.nativeEvent.keyCode !== 229
    ) {
      event.preventDefault();
      if (runStatus === "running") {
        if (!localDraft.trim()) return;
        if (hasQueuedSelection) {
          pushToast({
            kind: "info",
            title: "当前回答进行中，已保留草稿与暂存划词供下轮使用",
            description: "若要修改正在执行的任务，请点击「调整」或先清除暂存划词。",
          });
          return;
        }
        void handleAmendQuestion(localDraft);
      } else if (runStatus !== "cancelling" && localDraft.trim()) {
        void submitQuestion(localDraft);
      }
    }
  };

  const startRenameSession = (item: V2AskSession) => {
    renameCancelledRef.current = false;
    setRenamingThreadId(item.threadId);
    setRenameDraft(sessionDisplayTitle(item));
  };

  const commitRenameSession = (threadId: string) => {
    if (renameCancelledRef.current) {
      renameCancelledRef.current = false;
      setRenamingThreadId(null);
      return;
    }
    renameSession(threadId, renameDraft);
    setRenamingThreadId(null);
  };

  const cancelRenameSession = () => {
    renameCancelledRef.current = true;
    setRenamingThreadId(null);
  };

  const renderSessionHistoryBody = (closePopover?: () => void) => (
    <>
      {sessionList.length > 0 ? (
        <div className="px-2 pb-2 shrink-0">
          <label className="relative block">
            <Search className="h-3 w-3 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="搜索标题或问答内容…"
              aria-label="搜索历史对话"
              className="w-full h-7 pl-7 pr-6 rounded-full bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            {historyQuery ? (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setHistoryQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            ) : null}
          </label>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {filteredSessions.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
            {historyQuery.trim() ? `未找到包含「${historyQuery.trim()}」的会话` : "暂无历史对话"}
          </p>
        ) : (
          filteredSessions.map((item) => {
            const active = item.threadId === session.threadId;
            const isRenaming = renamingThreadId === item.threadId;
            const title = sessionDisplayTitle(item);
            const itemScope =
              item.scope.kind === "all" && !item.scope.target
                ? "全部资料"
                : cleanDisplayTitle(item.scope.label, item.scope.label);
            const contentSnippet = historyQuery.trim()
              ? findSessionContentSnippet(item, historyQuery)
              : null;

            return (
              <div
                key={item.threadId}
                className={cn(
                  "group relative flex items-start px-2.5 py-2 rounded-xl transition-colors",
                  active ? "v2-nav-active" : "hover:bg-[var(--bg-hover)]",
                )}
              >
                {isRenaming ? (
                  <input
                    autoFocus
                    value={renameDraft}
                    maxLength={80}
                    aria-label="重命名会话标题"
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => commitRenameSession(item.threadId)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        commitRenameSession(item.threadId);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        cancelRenameSession();
                      }
                    }}
                    className="flex-1 min-w-0 h-6 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--ink-primary)] focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    title={title}
                    onClick={() => {
                      onSelectSession(item.threadId);
                      closePopover?.();
                    }}
                    className="w-full min-w-0 text-left"
                  >
                    <p className="flex items-center gap-1 text-xs font-medium text-[var(--ink-primary)]">
                      {item.pinned ? (
                        <Pin
                          className="h-3 w-3 text-[var(--accent)] fill-current shrink-0"
                          aria-label="已置顶"
                        />
                      ) : null}
                      <span className="truncate">{renderHighlightedMatch(title, historyQuery)}</span>
                    </p>
                    <p className="truncate text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                      {renderHighlightedMatch(itemScope, historyQuery)} · {item.turns.length} 条
                    </p>
                    {contentSnippet ? (
                      <p className="truncate text-[10px] text-[var(--ink-secondary)] mt-0.5">
                        {renderHighlightedMatch(contentSnippet, historyQuery)}
                      </p>
                    ) : null}
                  </button>
                )}

                {!isRenaming ? (
                  <div
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 pl-4 pr-1 py-0.5 rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity"
                    style={{
                      background: active
                        ? "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--accent-soft) 92%, var(--bg-subtle)) 28%, color-mix(in srgb, var(--accent-soft) 92%, var(--bg-subtle)) 100%)"
                        : "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--bg-hover) 92%, var(--bg-subtle)) 28%, color-mix(in srgb, var(--bg-hover) 92%, var(--bg-subtle)) 100%)",
                    }}
                  >
                    <button
                      type="button"
                      title={item.pinned ? "取消置顶" : "置顶会话"}
                      aria-label={item.pinned ? "取消置顶会话" : "置顶会话"}
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePinSession(item.threadId);
                      }}
                      className={cn(
                        "p-1 rounded transition-colors",
                        item.pinned
                          ? "text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--accent)]",
                      )}
                    >
                      <Pin className={cn("h-3 w-3", item.pinned && "fill-current")} />
                    </button>
                    <button
                      type="button"
                      title="重命名会话"
                      aria-label="重命名会话"
                      onClick={(e) => {
                        e.stopPropagation();
                        startRenameSession(item);
                      }}
                      className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {sessionList.length > 1 ? (
                      <button
                        type="button"
                        title="删除会话"
                        aria-label="删除会话"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(item.threadId);
                          if (active) {
                            const fallback = sessionList.find((x) => x.threadId !== item.threadId);
                            if (fallback) onSelectSession(fallback.threadId);
                          }
                        }}
                        className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </>
  );

  const cleanScopeLabel =
    session.scope.kind === "all" && !session.scope.target
      ? "全部资料"
      : cleanDisplayTitle(session.scope.label, session.scope.label);
  const scopeReadable =
    session.scope.kind === "all" ||
    Boolean(session.scope.sourceScopeId) ||
    session.scope.sourceVersionIds.length > 0;
  const focusActive = Boolean(focusContextEnabled && focusTarget);
  const focusOutsideScope = Boolean(
    focusActive &&
      focusTarget &&
      session.scope.sourceVersionIds.length > 0 &&
      !session.scope.sourceVersionIds.includes(focusTarget.focus.source_version_id),
  );
  const focusQuotePreview = focusTarget ? formatFocusQuotePreview(focusTarget.focus.quote) : "";
  const existingPinnedVersionBySourceId = useMemo(() => {
    const map = new Map<string, string>();
    session.scope.sourceIds.forEach((sid, idx) => {
      const vid = session.scope.sourceVersionIds[idx];
      if (sid && vid) map.set(sid, vid);
    });
    return map;
  }, [session.scope.sourceIds, session.scope.sourceVersionIds]);
  const scopeSwitchNotice = getScopeSwitchNotice({
    turnCount: session.turns.length,
    hasDraft: Boolean(trimmedDraft),
    targetKind: session.scope.target?.kind,
    scopeLabel: cleanScopeLabel,
    focusActive,
  });
  const discoveryContext = useMemo<AskDiscoveryContext>(
    () => ({
      scopeKind: session.scope.kind,
      targetKind: session.scope.target?.kind,
      scopeLabel: cleanScopeLabel,
      scopeReadable,
      focusActive,
      focusLabel: focusTarget?.badgeLabel ?? null,
      focusOutsideScope,
    }),
    [
      session.scope.kind,
      session.scope.target,
      cleanScopeLabel,
      scopeReadable,
      focusActive,
      focusTarget?.badgeLabel,
      focusOutsideScope,
    ],
  );
  const liveStatusText =
    runStatus === "cancelling"
      ? stageText || "正在停止…"
      : stageText || (liveAnswer ? "正在输出回答…" : "正在处理请求…");
  const composerPlaceholder = buildAskComposerPlaceholder({
    runStatus,
    amendmentCountReached,
    maxAmendments: MAX_ASK_AMENDMENTS,
    targetKind: session.scope.target?.kind,
    scopeKind: session.scope.kind,
    scopeLabel: cleanScopeLabel,
    scopeReadable,
    focusActive: isRunning ? hasQueuedSelection : focusActive,
    focusLabel: focusTarget?.badgeLabel ?? null,
    focusOutsideScope,
  });
  const hasCustomOptions = session.webEnabled || session.reasoningEffort !== "medium";
  const compactOptionsLabel = useMemo(() => {
    const parts: string[] = [];
    if (session.reasoningEffort !== "medium") parts.push(currentEffortMeta.shortLabel);
    if (session.webEnabled) parts.push("联网");
    return parts.join(" · ");
  }, [session.reasoningEffort, session.webEnabled, currentEffortMeta.shortLabel]);

  return (
    <section
      aria-label="伴读问答"
      className={cn(
        "flex flex-col h-full min-h-0 overflow-hidden",
        compactIsland ? "bg-transparent" : "bg-[var(--bg-surface)]",
      )}
    >
      {!compactIsland ? (
        <DesktopPageHeader
          borderless
          title={session.turns.length > 0 ? sessionDisplayTitle(session) : "伴读工作台"}
          leading={
            <Button
              size="sm"
              variant={historyOpen ? "secondary" : "ghost"}
              onClick={() => setHistoryOpen((v) => !v)}
              className="hidden sm:inline-flex h-7 px-2.5 text-xs"
            >
              <PanelLeft className="h-3.5 w-3.5" />
              <span>对话</span>
              {sessionList.length > 1 ? (
                <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                  {sessionList.length}
                </span>
              ) : null}
            </Button>
          }
          actions={
            <>
              <span
                title={`问答范围：${cleanScopeLabel}`}
                className="hidden lg:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--bg-subtle)]/80 text-xs text-[var(--ink-secondary)] max-w-44 truncate"
              >
                <Layers className="h-3 w-3 text-[var(--accent)] shrink-0" />
                <span className="truncate">{cleanScopeLabel}</span>
              </span>
              {historyButton}
              {showSourceToggle ? (
                <Button
                  size="sm"
                  variant={sourcePaneOpen ? "secondary" : "ghost"}
                  onClick={onToggleSourcePane}
                  className="h-7 px-2.5 text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{sourcePaneOpen ? "隐藏原文" : "查看原文"}</span>
                </Button>
              ) : null}
              {session.turns.length > 0 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={dialog.busy || isRunning || savedThreadTurn === session.turns.at(-1)?.id}
                  onClick={handleSaveThreadAsNote}
                  title="手动保存：预览整段伴读对话并确认沉淀为一篇随记（不重新发起伴读）"
                  className="h-7 px-2.5 text-xs"
                >
                  <StickyNote className="h-3.5 w-3.5 text-[var(--warm)]" />
                  <span className="hidden sm:inline">
                    {savedThreadTurn === session.turns.at(-1)?.id ? "已沉淀为随记" : "沉淀为随记"}
                  </span>
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onNewSession(session.scope)}
                className="h-7 px-2.5 text-xs"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">新对话</span>
              </Button>
            </>
          }
        />
      ) : null}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Collapsible Left History Sidebar (Desktop Agent Workbench) */}
        {historyOpen && !compactIsland ? (
          <aside
            aria-label="历史对话"
            className="hidden sm:flex flex-col w-60 lg:w-64 shrink-0 h-full border-r border-[var(--border-default)] bg-[var(--bg-subtle)]"
          >
            <div className="h-11 px-3 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                对话记录
                <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-muted)] tabular-nums">
                  {sessionList.length}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onNewSession(session.scope)}
                className="v2-pressable inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <MessageSquarePlus className="h-3 w-3 text-[var(--accent)]" />
                新对话
              </button>
            </div>

            {renderSessionHistoryBody()}
          </aside>
        ) : null}

        {/* Main Agent Conversation Column */}
        <div
          ref={conversationColumnRef}
          className="relative flex-1 min-w-0 flex flex-col h-full min-h-0"
        >
          <ContentWidthHandles
            containerRef={conversationColumnRef}
            scrollportRef={threadScrollRef}
            storageKey="nexus-v2-ask-content-width"
            disabled={compactIsland}
            minWidth={520}
            edgeBudget={96}
            handleGap={20}
            safeEdge={16}
          />
          {compactIsland ? (
            <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-[var(--border-default)]/60 shrink-0">
              <span
                className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[var(--bg-subtle)]/80 text-[11px] font-medium text-[var(--ink-secondary)] min-w-0 max-w-[60%]"
                title={`问答范围：${cleanScopeLabel}`}
              >
                <Layers className="h-3 w-3 text-[var(--accent)] shrink-0" />
                <span className="truncate">{cleanScopeLabel}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {historyButton}
                <Popover open={compactHistoryOpen} onOpenChange={setCompactHistoryOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title="历史对话（搜索、置顶、重命名）"
                      className="v2-pressable inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      <History className="h-3 w-3" />
                      <span>历史</span>
                      {sessionList.length > 1 ? (
                        <span className="tabular-nums text-[10px] text-[var(--ink-muted)]">
                          {sessionList.length}
                        </span>
                      ) : null}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    side="bottom"
                    sideOffset={6}
                    className="w-72 max-h-80 flex flex-col rounded-2xl p-2"
                  >
                    <div className="px-2 pb-1.5 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--ink-primary)]">
                        历史对话（{sessionList.length}）
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCompactHistoryOpen(false);
                          onNewSession(session.scope);
                        }}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        新对话
                      </button>
                    </div>
                    {renderSessionHistoryBody(() => setCompactHistoryOpen(false))}
                  </PopoverContent>
                </Popover>
                <button
                  type="button"
                  onClick={() => onNewSession(session.scope)}
                  className="v2-pressable inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  <MessageSquarePlus className="h-3 w-3" />
                  新对话
                </button>
              </div>
            </div>
          ) : null}

        {/* Thread Stream */}
        <div
          ref={threadScrollRef}
          onScroll={handleThreadScroll}
          data-width-scrollport="true"
          className={cn(
            "flex-1 min-h-0 overflow-y-auto py-4",
            compactIsland ? "px-3.5" : "px-4 sm:px-6 kn-width-scrollport",
          )}
        >
          <div
            className="w-full mx-auto space-y-5"
            style={compactIsland ? undefined : { maxWidth: "var(--kn-content-width, 680px)" }}
          >
            {session.turns.length === 0 ? (
              <div className="py-4 space-y-4">
                {focusActive ? (
                  <AskDiscoveryEmptySection
                    context={discoveryContext}
                    compactIsland={compactIsland}
                    hasBriefing={Boolean(briefing)}
                    hasDraft={Boolean(trimmedDraft)}
                    isRunning={isRunning}
                    isCancelling={runStatus === "cancelling"}
                    onInsertExample={handleInsertPromptExample}
                    onOpenGuide={() => setGuideOpen(true)}
                  />
                ) : null}
                {briefing ? (
                  <div className="rounded-2xl bg-[var(--bg-app)] p-4 sm:p-5 space-y-3 text-left v2-spotlight-enter">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="brand">
                        <Sparkles className="h-3 w-3" />
                        资料速览 · 核心主线
                      </Badge>
                      <Link
                        to={buildKnowledgeHref({ graph: briefing.graphId })}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        线索白板
                      </Link>
                    </div>
                    {briefing.mainQuestion ? (
                      <p className="pl-3 border-l-2 border-[var(--accent)] text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                        {briefing.mainQuestion}
                      </p>
                    ) : null}
                    {briefing.keyPoints.length > 0 ? (
                      <ol className="space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {briefing.keyPoints.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-0.5 inline-flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold tabular-nums shrink-0">
                              {idx + 1}
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                ) : null}

                {!focusActive ? (
                  <AskDiscoveryEmptySection
                    context={discoveryContext}
                    compactIsland={compactIsland}
                    hasBriefing={Boolean(briefing)}
                    hasDraft={Boolean(trimmedDraft)}
                    isRunning={isRunning}
                    isCancelling={runStatus === "cancelling"}
                    onInsertExample={handleInsertPromptExample}
                    onOpenGuide={() => setGuideOpen(true)}
                  />
                ) : null}
              </div>
            ) : (
              session.turns.map((turn, turnIdx) => (
                <AskTurnRow
                  key={turn.id}
                  turn={turn}
                  turnIdx={turnIdx}
                  isRunning={isRunning || dialog.busy}
                  isEditing={editingTurnId === turn.id}
                  editingDraft={editingTurnId === turn.id ? editingTurnDraft : ""}
                  canSaveNote={Boolean(noteTarget)}
                  isSavedNote={Boolean(savedNoteIds[turn.id])}
                  isBoardExported={Boolean(exportedBoardIds[turn.id])}
                  isCopied={copiedId === turn.id}
                  onStartEdit={handleStartEditTurn}
                  onChangeEditingDraft={setEditingTurnDraft}
                  onCancelEdit={handleCancelEditTurn}
                  onSubmitEdit={handleSubmitEditTurn}
                  onSaveAsNote={handleSaveAsNote}
                  onExportToBoard={handleExportToBoard}
                  onOrganize={(item) => {
                    setOrganizeSource("");
                    setOrganizeSpace("");
                    setOrganize(item);
                  }}
                  onCopy={handleCopy}
                  onOpenActionHistory={handleOpenActionHistory}
                  onObjectClick={handleObjectClick}
                  onOpenCitation={onOpenCitation}
                  onCompareCitations={onCompareCitations}
                  onFocusConcept={onFocusConcept}
                  resolveCitationContext={handleResolveCitationContext}
                />
              ))
            )}

            {/* Live Running Indicator + Real-Time Agent Trace + Streaming Answer */}
            {isRunning ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]">
                  <div className="flex items-center gap-2.5 text-xs text-[var(--ink-secondary)] min-w-0">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
                    <span className="truncate">{liveStatusText}</span>
                    {activeAmendments.length > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium tabular-nums shrink-0">
                        已调整 {activeAmendments.length}/{MAX_ASK_AMENDMENTS}
                      </span>
                    ) : null}
                    {elapsedSec > 0 ? (
                      <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">{elapsedSec}s</span>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleCancel()}
                    disabled={runStatus === "cancelling"}
                  >
                    <Square className="h-3 w-3" />
                    停止
                  </Button>
                </div>
                {liveTrace.length > 0 || liveReasoning ? (
                  <AgentTraceAccordion
                    trace={liveTrace}
                    reasoning={liveReasoning}
                    reasoningEffort={session.reasoningEffort}
                    contextUsage={runtime.liveContextUsage}
                    live
                  />
                ) : null}
                {liveAnswer ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" />
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        脉络伴读 · 正在输出
                      </span>
                    </div>
                    <MarkdownView content={liveAnswer} onObjectClick={handleObjectClick} />
                  </div>
                ) : null}
              </div>
            ) : null}

            {(runStatus === "error" || runStatus === "cancelled") && runtime.stoppedTrace?.length ? (
              <div className="space-y-2">
                <p className="text-xs text-[var(--ink-secondary)]">
                  已停止，以下为最后收到的进度。已提交的变更可在操作记录中核对或撤销。
                </p>
                <AgentTraceAccordion trace={runtime.stoppedTrace} />
              </div>
            ) : null}

            {runStatus === "error" || runStatus === "cancelled" ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--danger-soft)] text-xs"
              >
                <div className="flex items-center gap-2 text-[var(--danger)]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{runStatus === "cancelled" ? "已取消本次提问。" : runError}</span>
                </div>
                {runtime.lastQuestion && !visibleResumeCandidate ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void submitQuestion(runtime.lastQuestion, true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重试
                  </Button>
                ) : null}
              </div>
            ) : null}

            {!isRunning && (visibleResumeCandidate || resumeState.notice) ? (
              <AskResumeBanner
                candidate={visibleResumeCandidate}
                notice={resumeState.notice}
                disabled={isRunning || resumeState.status === "loading"}
                onResume={handleResumeInterruptedTask}
                onDismiss={() => dismissResumeCandidate(session.threadId)}
                onDismissNotice={() => clearResumeNotice(session.threadId)}
                onOpenActionHistory={handleOpenActionHistory}
              />
            ) : null}

            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Frosted-Glass Floating Composer Capsule (width locked to response column, auto-grow height) */}
        <div
          className={cn(
            "relative z-10 shrink-0",
            compactIsland
              ? "px-2.5 pb-2.5 pt-1"
              : "px-4 sm:px-6 pt-1.5 pb-4 bg-gradient-to-t from-[var(--bg-surface)] via-[var(--bg-surface)]/92 to-transparent",
          )}
        >
          <div
            ref={composerBoxRef}
            className="w-full mx-auto v2-ask-composer-glass overflow-hidden"
            style={compactIsland ? undefined : { maxWidth: "var(--kn-content-width, 680px)" }}
          >
            {runStatus === "running" ? (
              <div className="px-4 pt-2 pb-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                <span className="truncate">
                  {amendmentCountReached
                    ? `本轮已调整 ${MAX_ASK_AMENDMENTS}/${MAX_ASK_AMENDMENTS} 次，达到上限`
                    : hasQueuedSelection
                      ? "回答进行中：暂存划词留给下轮；如需修改当前任务请点「调整」"
                      : "回答进行中：输入补充后按 Enter 或点「调整」可立即改意重答"}
                </span>
                <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                  {activeAmendments.length > 0 ? (
                    <span className="text-[var(--accent)] font-medium">
                      调整 {activeAmendments.length}/{MAX_ASK_AMENDMENTS}
                    </span>
                  ) : null}
                  {amendmentTooLong ? (
                    <span className="text-[var(--danger)] font-medium">
                      {trimmedDraft.length}/{MAX_ASK_AMENDMENT_LENGTH} 字
                    </span>
                  ) : null}
                </span>
              </div>
            ) : null}
            {isRunning && hasQueuedSelection && focusTarget ? (
              <div
                data-testid="ask-queued-focus-bar"
                title={focusTarget.focus.quote}
                className="px-4 pt-1 pb-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--warn)]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Crosshair className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    已暂存下轮只读聚焦{focusQuotePreview ? `「${focusQuotePreview}」` : `（${focusTarget.badgeLabel}）`}，当前任务不会读取
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => { setPicked(null); setFocusContextEnabled(false); }}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
                >
                  清除暂存
                </button>
              </div>
            ) : !isRunning && focusActive && focusTarget ? (
              <div
                data-testid="ask-focus-readonly-bar"
                title={focusTarget.focus.quote}
                className="px-4 pt-2 pb-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--warn)]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Crosshair className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {focusOutsideScope
                      ? `跨范围只读聚焦${focusQuotePreview ? `「${focusQuotePreview}」` : `（${focusTarget.badgeLabel}）`}：独立解读，不改变会话范围也不执行写入`
                      : `聚焦选区只读：仅解读${focusTarget.badgeLabel}${focusQuotePreview ? `「${focusQuotePreview}」` : ""}，${session.scope.target ? "暂停对象绑定，" : ""}不查阅其他资料也不执行写入`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => { setPicked(null); setFocusContextEnabled(false); }}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
                >
                  关闭聚焦
                </button>
              </div>
            ) : !isRunning && !scopeReadable ? (
              <div
                data-testid="ask-readonly-scope-bar"
                className="px-4 pt-2 pb-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--warn)]"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    「{cleanScopeLabel}」暂无可读版本（只读模式，不查阅正文也不执行写入）
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenScopePopover(true)}
                  className="text-[var(--accent)] hover:underline shrink-0"
                >
                  切换范围
                </button>
              </div>
            ) : null}
            <textarea
              ref={textareaRef}
              rows={1}
              value={localDraft}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={composerPlaceholder}
              aria-label={runStatus === "running" ? "输入补充调整内容" : "输入提问内容"}
              className="block w-full px-4 pt-3 pb-1.5 bg-transparent text-sm leading-6 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none resize-none"
            />
            <div className="px-3 pt-1 pb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                <Popover open={scopeOpen} onOpenChange={handleOpenScopePopover}>
                  <PopoverAnchor virtualRef={composerBoxRef} />
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title={`当前范围：${cleanScopeLabel}${focusActive ? "（聚焦选区期间暂不读取该范围）" : ""}（点击切换资料范围）`}
                      className="v2-pressable inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--bg-subtle)]/80 hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--ink-primary)] max-w-44 transition-colors"
                    >
                      <Layers className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                      <span className="truncate">{cleanScopeLabel}</span>
                      <ChevronDown className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    side="top"
                    sideOffset={8}
                    collisionPadding={12}
                    className="w-72 max-w-[min(18rem,calc(100vw-24px),var(--radix-popover-content-available-width,18rem))] max-h-[min(65vh,var(--radix-popover-content-available-height,65vh))] overflow-y-auto rounded-2xl p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-[var(--ink-primary)]">
                        选择问答范围
                      </span>
                      <button
                        type="button"
                        onClick={() => applyScopeChoice(buildAllScope(), { explicitAllButton: true })}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        全部资料
                      </button>
                    </div>
                    <p className="px-1 text-[11px] leading-snug text-[var(--ink-muted)]">
                      仅限定可查阅的资料原文与关联白板；笔记与专题在任意可读范围内均可查阅与整理。
                    </p>
                    {scopeSwitchNotice ? (
                      <p
                        data-testid="ask-scope-switch-notice"
                        className="rounded-lg bg-[var(--warn-soft)]/70 px-2 py-1.5 text-[11px] leading-snug text-[var(--ink-primary)]"
                      >
                        {scopeSwitchNotice}
                      </p>
                    ) : null}

                    {sources.length > 5 ? (
                      <label className="relative block">
                        <Search className="h-3 w-3 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          value={scopeSearch}
                          onChange={(e) => setScopeSearch(e.target.value)}
                          placeholder="筛选资料…"
                          className="w-full h-7 pl-7 pr-2 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] focus:outline-none"
                        />
                      </label>
                    ) : null}

                    <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
                      {filteredScopeSources.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[var(--ink-muted)]">暂无可选资料</p>
                      ) : (
                        filteredScopeSources.map((src) => {
                          const checked = draftScopeIds.includes(src.id);
                          const readable = Boolean(
                            src.latest_version_id || existingPinnedVersionBySourceId.has(src.id),
                          );
                          const label = cleanDisplayTitle(src.title || src.source_name);
                          const tint = sourceTypeTint(src.type);
                          return (
                            <label
                              key={src.id}
                              className={cn(
                                "flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors",
                                !readable && !checked
                                  ? "opacity-55 cursor-not-allowed text-[var(--ink-muted)]"
                                  : checked
                                    ? "bg-[var(--accent-soft)] text-[var(--ink-primary)] cursor-pointer"
                                    : "hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)] cursor-pointer",
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!readable && !checked}
                                onChange={() =>
                                  setDraftScopeIds((prev) =>
                                    prev.includes(src.id)
                                      ? prev.filter((id) => id !== src.id)
                                      : [...prev, src.id],
                                  )
                                }
                                className="h-3.5 w-3.5 rounded accent-[var(--accent)] shrink-0"
                              />
                              <span
                                className="h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: tint }}
                              />
                              <span className="truncate flex-1">{label}</span>
                              {!readable ? (
                                <span className="text-[10px] text-[var(--warn)] shrink-0">暂无可读版本</span>
                              ) : null}
                            </label>
                          );
                        })
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-default)]">
                      <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {draftScopeIds.length === 0 ? "默认全部资料" : `已选 ${draftScopeIds.length} 份`}
                      </span>
                      <Button size="sm" variant="primary" className="h-7 px-3 text-xs" onClick={handleApplyMultiScope}>
                        应用
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                {focusTarget ? (
                  <button
                    type="button"
                    aria-pressed={focusContextEnabled}
                    title={focusTarget.tooltip}
                    onClick={() => {
                      if (focusContextEnabled) {
                        setPicked(null);
                        setFocusContextEnabled(false);
                      } else {
                        if (focusTarget.kind === "selection") {
                          setPicked({ thread: session.threadId, focus: focusTarget.focus });
                        }
                        setFocusContextEnabled(true);
                      }
                    }}
                    className={cn(
                      "v2-pressable inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-medium max-w-48 transition-colors",
                      focusContextEnabled
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    <Crosshair className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{focusTarget.pillLabel}</span>
                  </button>
                ) : null}

                {/* Folded Low-Frequency Retrieval & Reasoning Controls (Web Search + Reasoning Effort) */}
                <Popover open={effortOpen} onOpenChange={setEffortOpen}>
                  <PopoverAnchor virtualRef={composerBoxRef} />
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title={`检索与思考设置：${currentEffortMeta.label}${session.webEnabled ? " · 联网检索已开启" : ""}`}
                      aria-label={`检索与思考设置，当前${currentEffortMeta.label}${session.webEnabled ? "，联网已开" : ""}`}
                      className={cn(
                        "v2-pressable inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium transition-colors",
                        hasCustomOptions
                          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                      <span>{hasCustomOptions ? compactOptionsLabel : "选项"}</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    side="top"
                    sideOffset={8}
                    collisionPadding={12}
                    className="w-72 max-w-[min(18rem,calc(100vw-24px),var(--radix-popover-content-available-width,18rem))] max-h-[min(65vh,var(--radix-popover-content-available-height,65vh))] overflow-y-auto rounded-2xl p-2.5 space-y-2.5"
                  >
                    {/* Web Search Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={session.webEnabled}
                      onClick={() =>
                        updateSession(session.threadId, (cur) => ({
                          ...cur,
                          webEnabled: !cur.webEnabled,
                        }))
                      }
                      className={cn(
                        "w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors text-left",
                        session.webEnabled ? "bg-[var(--accent-soft)]" : "bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-hover)]",
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Globe
                          className={cn(
                            "h-3.5 w-3.5 shrink-0",
                            session.webEnabled ? "text-[var(--accent)]" : "text-[var(--ink-muted)]",
                          )}
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-[var(--ink-primary)]">
                            联网检索增强
                          </span>
                          <span className="block text-[11px] text-[var(--ink-muted)]">
                            本地库外同步检索最新网络资料
                          </span>
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors p-0.5",
                          session.webEnabled ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]",
                        )}
                      >
                        <span
                          className={cn(
                            "h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform",
                            session.webEnabled ? "translate-x-3.5" : "translate-x-0",
                          )}
                        />
                      </span>
                    </button>

                    {/* Reasoning Effort Selector */}
                    <div className="space-y-1 pt-1 border-t border-[var(--border-default)]">
                      <div className="px-2 py-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                        <Brain className="h-3 w-3 shrink-0" />
                        <span>思考强度</span>
                      </div>
                      {REASONING_EFFORT_OPTIONS.map((opt) => {
                        const active = session.reasoningEffort === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              updateSession(session.threadId, (cur) => ({
                                ...cur,
                                reasoningEffort: opt.value,
                              }));
                            }}
                            className={cn(
                              "w-full text-left px-2.5 py-2 rounded-xl transition-colors flex items-start justify-between gap-2",
                              active ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]",
                            )}
                          >
                            <div className="min-w-0">
                              <p
                                className={cn(
                                  "text-xs font-medium",
                                  active ? "text-[var(--accent)]" : "text-[var(--ink-primary)]",
                                )}
                              >
                                {opt.label}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 leading-snug">
                                {opt.description}
                              </p>
                            </div>
                            {active ? <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-0.5" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>

                <Popover open={guideOpen} onOpenChange={setGuideOpen}>
                  <PopoverAnchor virtualRef={composerBoxRef} />
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      data-testid="ask-discovery-trigger"
                      title="查看伴读自主能力、实际边界、手动按钮区别与指令示例"
                      aria-label="查看伴读自主能力与边界说明"
                      className={cn(
                        "v2-pressable inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-medium transition-colors",
                        guideOpen
                          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0" />
                      <span>能力说明</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    side="top"
                    sideOffset={8}
                    collisionPadding={12}
                    onCloseAutoFocus={(e) => {
                      if (focusTextareaAfterGuideCloseRef.current) {
                        e.preventDefault();
                        focusTextareaAfterGuideCloseRef.current = false;
                        textareaRef.current?.focus();
                      }
                    }}
                    className={cn(
                      "max-h-[min(65vh,var(--radix-popover-content-available-height,65vh))] overflow-y-auto rounded-2xl p-3",
                      compactIsland
                        ? "w-80 max-w-[min(20rem,calc(100vw-24px),var(--radix-popover-content-available-width,20rem))]"
                        : "w-96 max-w-[min(24rem,calc(100vw-24px),var(--radix-popover-content-available-width,24rem))]",
                    )}
                  >
                    <AskDiscoveryGuideContent
                      context={discoveryContext}
                      hasDraft={Boolean(trimmedDraft)}
                      isRunning={isRunning}
                      isCancelling={runStatus === "cancelling"}
                      onInsertExample={handleInsertPromptExample}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex items-center gap-1.5">
                <Popover open={contextOpen} onOpenChange={setContextOpen}>
                  <PopoverAnchor virtualRef={composerBoxRef} />
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title={`上下文窗口占用：${formatCompactTokens(contextSummary.usedTokens)} / ${formatCompactTokens(contextSummary.contextWindow)} tok（点击查看明细）`}
                      aria-label="查看上下文窗口占用与模型用量"
                      className={cn(
                        "v2-pressable inline-flex items-center gap-1.5 h-7 px-2 rounded-full text-[11px] tabular-nums transition-colors",
                        contextSummary.level === "high"
                          ? "bg-[var(--danger-soft)] text-[var(--danger)] font-medium"
                          : contextSummary.level === "warn"
                            ? "bg-[var(--warn-soft)] text-[var(--warn)] font-medium"
                            : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0 -rotate-90" aria-hidden="true">
                        <circle
                          cx="9"
                          cy="9"
                          r="6.5"
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity="0.22"
                          strokeWidth="2.2"
                        />
                        <circle
                          cx="9"
                          cy="9"
                          r="6.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeDasharray={40.84}
                          strokeDashoffset={40.84 * (1 - Math.min(1, Math.max(0.03, contextSummary.usagePct / 100)))}
                        />
                      </svg>
                      {contextSummary.usedTokens > 0 ? (
                        <span>
                          {contextSummary.usagePct < 1 ? contextSummary.usagePct.toFixed(1) : Math.round(contextSummary.usagePct)}%
                        </span>
                      ) : null}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    side="top"
                    sideOffset={8}
                    collisionPadding={12}
                    className="w-76 max-w-[min(19rem,calc(100vw-24px),var(--radix-popover-content-available-width,19rem))] max-h-[min(65vh,var(--radix-popover-content-available-height,65vh))] overflow-y-auto rounded-2xl p-3 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink-primary)]">上下文窗口占用</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[10px] text-[var(--ink-muted)] truncate max-w-32" title={contextSummary.modelLabel}>
                        {contextSummary.modelLabel}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between tabular-nums">
                        <span className="font-medium text-[var(--ink-primary)]">
                          {formatCompactTokens(contextSummary.usedTokens)} / {formatCompactTokens(contextSummary.contextWindow)} tok
                        </span>
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {contextSummary.usagePct.toFixed(1)}%
                          {contextSummary.usedTokens > 0 || contextSummary.sessionTurnCount > 0
                            ? ` · ${
                                contextSummary.contextUsageStatus === "actual"
                                  ? "实际"
                                  : contextSummary.contextUsageStatus === "estimated"
                                    ? "估算"
                                    : "缺失"
                              }`
                            : ""}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(contextSummary.usedTokens > 0 ? 3 : 0, contextSummary.usagePct))}%`,
                            backgroundColor:
                              contextSummary.level === "high"
                                ? "var(--danger)"
                                : contextSummary.level === "warn"
                                  ? "var(--warn)"
                                  : "var(--accent)",
                          }}
                        />
                      </div>
                    </div>

                    {contextSummary.sessionTurnCount > 0 ? (
                      <div className="pt-1.5 border-t border-[var(--border-default)] space-y-1 text-[11px] tabular-nums">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--ink-muted)]">本轮累计用量</span>
                          <span className="text-[var(--ink-primary)] text-right">
                            {contextSummary.latestTurnUsageStatus === "actual" &&
                            contextSummary.latestTurnTotalTokens !== null
                              ? `${formatCompactTokens(contextSummary.latestTurnTotalTokens)} tok · 实际`
                              : contextSummary.latestTurnUsageStatus === "estimated" &&
                                  contextSummary.latestTurnTotalTokens !== null
                                ? `约 ${formatCompactTokens(contextSummary.latestTurnTotalTokens)} tok · 估算`
                                : "缺失"}
                            {contextSummary.latestTurnModelCalls !== null
                              ? ` · ${contextSummary.latestTurnModelCalls} 次`
                              : ""}
                          </span>
                        </div>
                        {contextSummary.sessionTurnCount > 1 ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--ink-muted)]">
                              会话累计（{contextSummary.sessionTurnCount} 轮）
                            </span>
                            <span className="text-[var(--ink-primary)] text-right">
                              {contextSummary.sessionUsageStatus === "actual" &&
                              contextSummary.sessionTotalTokens !== null
                                ? `${formatCompactTokens(contextSummary.sessionTotalTokens)} tok · 实际`
                                : contextSummary.sessionUsageStatus === "estimated" &&
                                    contextSummary.sessionTotalTokens !== null
                                  ? `约 ${formatCompactTokens(contextSummary.sessionTotalTokens)} tok · 估算${
                                      contextSummary.sessionMissingUsageTurns > 0
                                        ? `（含 ${contextSummary.sessionMissingUsageTurns} 轮缺失）`
                                        : ""
                                    }`
                                  : "缺失"}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <dl className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border-default)] text-[11px]">
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--ink-muted)]">历史对话</dt>
                        <dd className="tabular-nums text-[var(--ink-primary)]">
                          {contextSummary.historyTurns} 轮 · {formatCompactTokens(contextSummary.historyTokens)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--ink-muted)]">检索依据</dt>
                        <dd className="tabular-nums text-[var(--ink-primary)]">
                          {contextSummary.retrievedSources} 份 · {formatCompactTokens(contextSummary.evidenceTokens)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--ink-muted)]">思考强度</dt>
                        <dd className="text-[var(--ink-primary)]">{currentEffortMeta.label}</dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-[var(--ink-muted)]">思考 / 输出</dt>
                        <dd className="tabular-nums text-[var(--ink-primary)]">
                          {contextSummary.latestTurnUsageStatus === "missing" &&
                          contextSummary.sessionTurnCount > 0
                            ? "缺失"
                            : `${formatCompactTokens(contextSummary.reasoningTokens)} / ${formatCompactTokens(contextSummary.completionTokens)}`}
                        </dd>
                      </div>
                    </dl>

                    {session.turns.length > 0 ? (
                      <div className="pt-2 border-t border-[var(--border-default)] flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {contextSummary.level === "high" ? "上下文接近上限，建议新开会话" : "可随时重置上下文"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setContextOpen(false);
                            onNewSession(session.scope);
                          }}
                          className="text-[11px] font-medium text-[var(--accent)] hover:underline shrink-0"
                        >
                          新对话
                        </button>
                      </div>
                    ) : null}
                  </PopoverContent>
                </Popover>

                {isRunning ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!canAmend}
                      title={
                        amendmentCountReached
                          ? `本轮调整已达 ${MAX_ASK_AMENDMENTS} 条上限`
                          : amendmentTooLong
                            ? `单条调整不超过 ${MAX_ASK_AMENDMENT_LENGTH} 字`
                            : "立即中止旧轮并按补充要求重新回答（Enter）"
                      }
                      onClick={() => void handleAmendQuestion(localDraft)}
                      className="h-8 px-3 rounded-full shadow-xs"
                    >
                      <SendHorizontal className="h-3.5 w-3.5" />
                      调整
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={runStatus === "cancelling"}
                      onClick={handleCancel}
                      className="h-8 px-3 rounded-full"
                    >
                      <Square className="h-3 w-3" />
                      停止
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!trimmedDraft}
                    onClick={() => void submitQuestion(localDraft)}
                    className="h-8 px-3.5 rounded-full shadow-xs"
                  >
                    <SendHorizontal className="h-3.5 w-3.5" />
                    发送
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
      <Dialog open={Boolean(selectBoardFor)} onOpenChange={(open) => { if (!open) setSelectBoardFor(null); }}>
        <DialogContent title="选择目标白板" description="选择资料后预览卡片，不会切换当前会话。">
          <div className="max-h-[50vh] overflow-y-auto">
            {sources.filter((s) => s.latest_version_id && !s.archived_at).length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">暂无可用资料，请先导入资料。</p>
            ) : null}
            {sources.map((s) => {
              if (s.archived_at || !s.latest_version_id) return null;
              const index = session.scope.sourceIds.indexOf(s.id);
              const versionId = session.scope.sourceVersionIds[index] || s.latest_version_id;
              return (
                <button
                  type="button"
                  key={s.id}
                  className="flex w-full items-center justify-between gap-2 rounded-lg p-3 text-left text-sm hover:bg-[var(--bg-hover)]"
                  onClick={() => {
                    if (!selectBoardFor) return;
                    setSelectBoardFor(null);
                    handleExportToBoard(selectBoardFor, session.turns.findIndex((t) => t.id === selectBoardFor.id),
                      { sourceId: s.id, versionId });
                  }}
                >
                  <span className="truncate">{cleanDisplayTitle(s.title || s.source_name, s.id)}</span>
                  <span className="shrink-0 text-xs text-[var(--ink-muted)]">
                    {versionId === s.latest_version_id ? `版本 ${s.version}` : "会话引用版本"}
                  </span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(organize)} onOpenChange={(open) => { if (!open) setOrganize(null); }}>
        <DialogContent title="整理到笔记和白板" description="将这条回答和出处保存为随记，并在所选资料的白板上添加要点卡片。">
          <div className="space-y-4 text-sm">
            <label className="block space-y-1.5">
              <span>目标资料</span>
              {noteTarget ? (
                <span className="block text-[var(--ink-secondary)]">
                  {sources.find((s) => s.id === noteTarget.sourceId)?.title || cleanScopeLabel}
                </span>
              ) : (
                <CompactSelect ariaLabel="目标资料" className="w-full" value={organizeSource}
                  onValueChange={setOrganizeSource} placeholder="请选择资料"
                  options={sources.filter((s) => !s.archived_at && s.latest_version_id)
                    .map((s) => ({ value: s.id, label: s.title || s.source_name || s.id }))} />
              )}
            </label>
            <label className="block space-y-1.5">
              <span>加入专题</span>
              <CompactSelect ariaLabel="加入专题" className="w-full" value={organizeSpace}
                onValueChange={setOrganizeSpace}
                options={[{ value: "", label: "不加入专题" },
                  ...collections.map((space) => ({ value: space.id, label: space.name }))]} />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOrganize(null)}>取消</Button>
              <Button disabled={(!noteTarget && !organizeSource) || dialog.busy || isRunning} onClick={() => {
                if (!organize) return;
                const sourceId = noteTarget?.sourceId || organizeSource;
                const versionId = noteTarget?.versionId ||
                  session.scope.sourceVersionIds[session.scope.sourceIds.indexOf(sourceId)] ||
                  sources.find((s) => s.id === sourceId)?.latest_version_id;
                if (!versionId) {
                  pushToast({ kind: "error", title: "资料版本不可用，请重新选择。" });
                  return;
                }
                setOrganize(null);
                handleExportToBoard(organize, session.turns.findIndex((t) => t.id === organize.id),
                  { sourceId, versionId }, { spaceId: organizeSpace });
              }}>预览整理</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ActionProposalDialog {...dialog} />
      <ActionHistoryDialog {...history.dialog} />
    </section>
  );
}
