import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  BookmarkPlus,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  ExternalLink,
  GitBranch,
  Globe,
  Layers,
  Loader2,
  MessageSquarePlus,
  PanelLeft,
  Pencil,
  RotateCcw,
  Search,
  SendHorizontal,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api, createAskRequestId } from "../../../api";
import type { AskResult, JobSnapshot, SourceSummary } from "../../../types";
import { useGraphDetailQuery, useGraphsQuery } from "../../api/queries";
import { ContentWidthHandles } from "../../components/desktop/ContentWidthHandles";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { MarkdownView } from "../../components/markdown/MarkdownView";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { cn } from "../../lib/cn";
import {
  computeAutoTextareaHeight,
  resolveComposerMaxHeight,
} from "../../lib/contentWidthUtils";
import { copyPlainText } from "../../lib/desktopBridge";
import { cleanDisplayTitle, errorMessage, sourceTypeTint } from "../../lib/format";
import { scrollIntoViewSafe } from "../../lib/motion";
import { buildKnowledgeHref } from "../../lib/navigation";
import type { NoteObjectEmbed } from "../../lib/noteSyntax";
import { useAnnotationStore } from "../../stores/annotationStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import {
  buildAllScope,
  buildSourceScope,
  makeAssistantTurn,
  makeUserTurn,
  sessionDisplayTitle,
  useAskSessionStore,
  type V2AskScope,
  type V2AskSession,
  type V2AskTraceStep,
  type V2AskTurn,
  type V2Citation,
} from "../../stores/askSessionStore";
import { useUiStore } from "../../stores/uiStore";

const ASK_TIMEOUT_MS = 125_000;
const ASK_POLL_MS = 180;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("已取消", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("已取消", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

type RunStatus = "idle" | "running" | "cancelling" | "error" | "cancelled";

/** Antigravity / Claude style collapsible Agent retrieval & thinking trace block */
function AgentTraceAccordion({
  trace,
  elapsedMs,
  live = false,
}: {
  trace: V2AskTraceStep[];
  elapsedMs?: number;
  live?: boolean;
}) {
  if (trace.length === 0) return null;
  const secLabel =
    typeof elapsedMs === "number" && elapsedMs > 0
      ? ` · ${(elapsedMs / 1000).toFixed(1)}s`
      : "";

  return (
    <details
      open={live}
      className="rounded-xl bg-[var(--bg-subtle)]/75 px-3 py-2 text-xs text-[var(--ink-secondary)]"
    >
      <summary className="cursor-pointer select-none flex items-center gap-1.5 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
        <Cpu className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
        <span>
          {live ? "正在检索与推理" : "思考与检索过程"}（{trace.length} 步{secLabel}）
        </span>
      </summary>
      <ol className="mt-2 space-y-1.5 pl-4 border-l border-[var(--border-default)]">
        {trace.map((step, idx) => (
          <li key={idx} className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate">
              <span className="font-medium text-[var(--ink-primary)]">
                {step.text || step.type || `步骤 ${idx + 1}`}
              </span>
              {step.detail ? (
                <span className="text-[var(--ink-muted)]"> · {step.detail}</span>
              ) : null}
            </span>
            {typeof step.ms === "number" && step.ms > 0 ? (
              <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                {(step.ms / 1000).toFixed(1)}s
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function AskPane({
  session,
  sources,
  compactIsland = false,
  onSelectSession,
  onNewSession,
  onOpenCitation,
  incomingPrompt,
  onConsumeIncomingPrompt,
  showSourceToggle,
  sourcePaneOpen,
  onToggleSourcePane,
  activeDoc,
}: {
  session: V2AskSession;
  sources: SourceSummary[];
  compactIsland?: boolean;
  onSelectSession: (threadId: string) => void;
  onNewSession: (scope: V2AskScope) => void;
  onOpenCitation: (citation: V2Citation) => void;
  incomingPrompt?: { id: number; prompt: string } | null;
  onConsumeIncomingPrompt?: () => void;
  showSourceToggle?: boolean;
  sourcePaneOpen?: boolean;
  onToggleSourcePane?: () => void;
  activeDoc?: { sourceId: string; versionId?: string } | null;
}) {
  const navigate = useNavigate();
  const sessions = useAskSessionStore((s) => s.sessions);
  const updateSession = useAskSessionStore((s) => s.updateSession);
  const deleteSession = useAskSessionStore((s) => s.deleteSession);
  const addAnnotation = useAnnotationStore((s) => s.addAnnotation);
  const addStandaloneNote = useNotesExtensionStore((s) => s.addStandaloneNote);
  const pushToast = useUiStore((s) => s.pushToast);

  const [historyOpen, setHistoryOpen] = useState(!compactIsland && !sourcePaneOpen);
  const [historyQuery, setHistoryQuery] = useState("");
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeSearch, setScopeSearch] = useState("");
  const [draftScopeIds, setDraftScopeIds] = useState<string[]>([]);

  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [stageText, setStageText] = useState("");
  const [liveTrace, setLiveTrace] = useState<V2AskTraceStep[]>([]);
  const [liveAnswer, setLiveAnswer] = useState("");
  const [runError, setRunError] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNoteIds, setSavedNoteIds] = useState<Record<string, boolean>>({});
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editingTurnDraft, setEditingTurnDraft] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef("");
  const lastQuestionRef = useRef("");
  const userCancelledRef = useRef(false);
  const consumedPromptIdRef = useRef<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const conversationColumnRef = useRef<HTMLDivElement>(null);
  const threadScrollRef = useRef<HTMLDivElement>(null);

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
  }, [session.draft, session.threadId, syncTextareaHeight]);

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

  const sessionList = useMemo(
    () => Object.values(sessions).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [sessions],
  );

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessionList;
    return sessionList.filter(
      (s) =>
        sessionDisplayTitle(s).toLowerCase().includes(q) ||
        cleanDisplayTitle(s.scope.label, s.scope.label).toLowerCase().includes(q),
    );
  }, [sessionList, historyQuery]);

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
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    scrollIntoViewSafe(scrollEndRef.current, { block: "end" });
  }, [session.turns.length, runStatus, liveTrace.length, liveAnswer]);

  useEffect(() => {
    if (runStatus !== "running" && runStatus !== "cancelling") {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [runStatus]);

  useEffect(() => {
    if (!incomingPrompt || consumedPromptIdRef.current === incomingPrompt.id) return;
    consumedPromptIdRef.current = incomingPrompt.id;
    onConsumeIncomingPrompt?.();
    if (runStatus === "running" || runStatus === "cancelling") {
      updateSession(session.threadId, (cur) => ({
        ...cur,
        draft: incomingPrompt.prompt,
      }));
      textareaRef.current?.focus();
    } else {
      void submitQuestion(incomingPrompt.prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingPrompt]);

  const applyScopeChoice = (nextScope: V2AskScope) => {
    setScopeOpen(false);
    setScopeSearch("");
    if (session.turns.length === 0) {
      updateSession(session.threadId, (cur) => ({
        ...cur,
        scope: nextScope,
        updatedAt: new Date().toISOString(),
      }));
    } else {
      onNewSession(nextScope);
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
    if (draftScopeIds.length === 0) {
      applyScopeChoice(buildAllScope());
      return;
    }
    if (draftScopeIds.length === 1) {
      const only = sources.find((s) => s.id === draftScopeIds[0]);
      if (only) {
        applyScopeChoice(buildSourceScope(only));
        return;
      }
    }
    const chosen = sources.filter((s) => draftScopeIds.includes(s.id) && s.latest_version_id);
    if (chosen.length === 0) {
      applyScopeChoice(buildAllScope());
      return;
    }
    applyScopeChoice({
      kind: "selected",
      label: `已选 ${chosen.length} 份资料`,
      sourceIds: chosen.map((s) => s.id),
      sourceVersionIds: chosen.map((s) => s.latest_version_id!),
      sourceScopeId: null,
    });
  };

  const submitQuestion = async (
    rawQuestion: string,
    isRetry = false,
    replaceFromIndex?: number,
  ) => {
    const question = rawQuestion.trim();
    if (!question || runStatus === "running" || runStatus === "cancelling") return;

    const threadId = session.threadId;
    lastQuestionRef.current = question;
    userCancelledRef.current = false;
    setEditingTurnId(null);
    setEditingTurnDraft("");
    setRunError("");
    setLiveTrace([]);
    setLiveAnswer("");
    setRunStatus("running");
    setStageText("正在准备检索范围…");

    if (typeof replaceFromIndex === "number" && replaceFromIndex >= 0) {
      updateSession(threadId, (cur) => ({
        ...cur,
        turns: [...cur.turns.slice(0, replaceFromIndex), makeUserTurn(question)],
        updatedAt: new Date().toISOString(),
      }));
    } else if (!isRetry) {
      updateSession(threadId, (cur) => ({
        ...cur,
        turns: [...cur.turns, makeUserTurn(question)],
        draft: "",
        updatedAt: new Date().toISOString(),
      }));
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = createAskRequestId();
    requestIdRef.current = reqId;
    const deadline = window.setTimeout(() => controller.abort(), ASK_TIMEOUT_MS);

    try {
      let sourceScopeId = session.scope.sourceScopeId ?? undefined;
      const sourceVersionIds =
        session.scope.sourceVersionIds.length > 0 ? session.scope.sourceVersionIds : undefined;

      if (session.scope.kind === "all" && !sourceScopeId) {
        try {
          const createdScope = await api.createAskScope("all_latest");
          sourceScopeId = createdScope.id;
          updateSession(threadId, (cur) => ({
            ...cur,
            scope: { ...cur.scope, sourceScopeId: createdScope.id },
          }));
        } catch {
          // Fallback to default all-database query if scope creation fails.
        }
      }

      setStageText("正在检索资料并推理回答…");
      const started = await api.askAsync(
        question,
        true,
        controller.signal,
        threadId,
        session.webEnabled,
        sourceScopeId ? undefined : sourceVersionIds,
        reqId,
        sourceScopeId,
      );

      let finalResult: AskResult | null = null;
      let latestTrace: V2AskTraceStep[] = [];
      let latestElapsedMs: number | undefined;

      while (!controller.signal.aborted) {
        await sleep(ASK_POLL_MS, controller.signal);
        const snap: JobSnapshot = await api.job(started.id, controller.signal);
        if (Array.isArray(snap.trace) && snap.trace.length > 0) {
          latestTrace = snap.trace;
          setLiveTrace(snap.trace);
        }
        if (typeof snap.partial_answer === "string" && snap.partial_answer.length > 0) {
          setLiveAnswer(snap.partial_answer);
        }
        if (typeof snap.elapsed_ms === "number" && snap.elapsed_ms > 0) {
          latestElapsedMs = snap.elapsed_ms;
        }
        const st = (snap.status || "").toLowerCase();
        if (st === "completed" || st === "done" || st === "succeeded") {
          finalResult = (snap.result as AskResult | null) ?? null;
          break;
        }
        if (st === "cancelled" || st === "canceled") {
          setRunStatus("cancelled");
          setStageText("");
          setLiveTrace([]);
          setLiveAnswer("");
          return;
        }
        if (st === "failed" || st === "error") {
          throw new Error(snap.error || "问答任务执行失败");
        }
        if (snap.stage) setStageText(snap.stage);
      }

      if (controller.signal.aborted) return;
      if (!finalResult) throw new Error("未收到有效回答结果");

      const assistantTurn = makeAssistantTurn(finalResult, threadId, {
        trace: latestTrace,
        elapsedMs: latestElapsedMs,
      });
      updateSession(threadId, (cur) => ({
        ...cur,
        turns: [...cur.turns, assistantTurn],
        updatedAt: new Date().toISOString(),
      }));
      setRunStatus("idle");
      setStageText("");
      setLiveTrace([]);
      setLiveAnswer("");
    } catch (err) {
      if (controller.signal.aborted) {
        if (userCancelledRef.current) {
          setRunStatus("cancelled");
        } else {
          setRunStatus("error");
          setRunError("请求超时或已中止，请重试。");
        }
      } else {
        setRunStatus("error");
        setRunError(errorMessage(err, "问答请求失败，请检查模型配置或后端连接"));
      }
      setStageText("");
      setLiveTrace([]);
      setLiveAnswer("");
    } finally {
      window.clearTimeout(deadline);
      abortRef.current = null;
    }
  };

  const handleCancel = async () => {
    userCancelledRef.current = true;
    setRunStatus("cancelling");
    setStageText("正在取消…");
    abortRef.current?.abort();
    if (requestIdRef.current) {
      void api.cancelAskRequest(requestIdRef.current).catch(() => undefined);
    }
  };

  const noteTarget = useMemo(() => {
    if (session.scope.kind === "source" && session.scope.sourceIds[0]) {
      const sid = session.scope.sourceIds[0];
      const vid =
        session.scope.sourceVersionIds[0] ||
        (activeDoc?.sourceId === sid ? activeDoc.versionId : undefined) ||
        sources.find((s) => s.id === sid)?.latest_version_id ||
        "";
      if (sid && vid) return { sourceId: sid, versionId: vid };
    }
    if (activeDoc?.sourceId) {
      const vid =
        activeDoc.versionId ||
        sources.find((s) => s.id === activeDoc.sourceId)?.latest_version_id ||
        "";
      if (vid) return { sourceId: activeDoc.sourceId, versionId: vid };
    }
    return null;
  }, [session.scope, activeDoc, sources]);

  const handleSaveAsNote = (turn: V2AskTurn, turnIdx: number) => {
    if (!noteTarget) return;
    const prevTurn = turnIdx > 0 ? session.turns[turnIdx - 1] : null;
    const prevQuestion = prevTurn?.role === "user" ? prevTurn.text.trim() : "";
    const cleanAnswer = turn.text
      .replace(/\[(\d+(?:\s*[,，、]\s*\d+)*)\]/g, "")
      .replace(/[#*`>]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanAnswer) return;

    const matchingCite = turn.citations?.find(
      (c) => c.sourceId === noteTarget.sourceId && c.snippet.trim().length >= 8,
    );
    const quote = matchingCite ? matchingCite.snippet.trim().slice(0, 260) : cleanAnswer.slice(0, 260);
    const note = matchingCite
      ? `AI 伴读要点：${cleanAnswer.slice(0, 500)}`
      : prevQuestion
        ? `提问：${prevQuestion.slice(0, 120)}${cleanAnswer.length > 260 ? `\n${cleanAnswer.slice(260, 620)}` : ""}`
        : "来自 AI 伴读摘录";

    addAnnotation({
      sourceId: noteTarget.sourceId,
      versionId: noteTarget.versionId,
      quote,
      note,
      color: "emerald",
      charStart: matchingCite?.start ?? null,
      charEnd: matchingCite?.end ?? null,
    });
    setSavedNoteIds((prev) => ({ ...prev, [turn.id]: true }));
    pushToast({ kind: "success", title: "已收入本文随记库" });
  };

  const handleCopy = (turn: V2AskTurn) => {
    void copyPlainText(turn.text).then((ok) => {
      if (ok) {
        setCopiedId(turn.id);
        window.setTimeout(() => setCopiedId((cur) => (cur === turn.id ? null : cur)), 1500);
      }
    });
  };

  const handleObjectClick = (embed: NoteObjectEmbed) => {
    if (embed.kind === "source") navigate(`/sources/${encodeURIComponent(embed.id)}`);
    else if (embed.kind === "concept") navigate(`/galaxy?concept=${encodeURIComponent(embed.id)}`);
    else navigate("/notes");
  };

  const handleSaveThreadAsNote = () => {
    if (session.turns.length === 0) return;
    const noteTitle = `伴读整理：${sessionDisplayTitle(session)}`;
    const lines: string[] = [
      `> 问答范围：${cleanScopeLabel} · 共 ${session.turns.length} 条记录`,
      "",
    ];
    let qIndex = 0;
    for (const turn of session.turns) {
      if (turn.role === "user") {
        qIndex += 1;
        lines.push(`## 问 ${qIndex}：${turn.text.trim().replace(/\s+/g, " ")}`, "");
      } else {
        lines.push(turn.text.trim(), "");
        if (turn.citations && turn.citations.length > 0) {
          lines.push("**参考出处**");
          turn.citations.forEach((cite, idx) => {
            lines.push(
              `- [${idx + 1}] ${cleanDisplayTitle(cite.title, cite.title)}${cite.locator ? `（${cite.locator}）` : ""}`,
            );
          });
          lines.push("");
        }
      }
    }
    const created = addStandaloneNote({
      title: noteTitle,
      body: lines.join("\n").trim(),
      tags: ["AI伴读"],
      color: "sky",
    });
    pushToast({
      kind: "success",
      title: "已将整段对话沉淀为笔记",
      action: {
        label: "打开笔记",
        onClick: () => navigate(`/notes?id=${encodeURIComponent(created.id)}`),
      },
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (session.draft.trim() && runStatus !== "running" && runStatus !== "cancelling") {
        void submitQuestion(session.draft);
      }
    }
  };

  const isRunning = runStatus === "running" || runStatus === "cancelling";
  const cleanScopeLabel =
    session.scope.kind === "all"
      ? "全部资料"
      : cleanDisplayTitle(session.scope.label, session.scope.label);

  return (
    <section
      aria-label="AI 伴读问答"
      className={cn(
        "flex flex-col h-full min-h-0 overflow-hidden",
        compactIsland ? "bg-transparent" : "bg-[var(--bg-surface)]",
      )}
    >
      {!compactIsland ? (
        <DesktopPageHeader
          title={session.turns.length > 0 ? sessionDisplayTitle(session) : "AI 伴读工作台"}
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
              <span className="hidden lg:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] max-w-44 truncate">
                <Layers className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
                <span className="truncate">{cleanScopeLabel}</span>
              </span>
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
                  onClick={handleSaveThreadAsNote}
                  title="将整段伴读对话整理沉淀为一篇独立笔记"
                  className="h-7 px-2.5 text-xs"
                >
                  <StickyNote className="h-3.5 w-3.5 text-[var(--warm)]" />
                  <span className="hidden sm:inline">沉淀为笔记</span>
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
            className="hidden sm:flex flex-col w-56 shrink-0 h-full border-r border-[var(--border-default)] bg-[var(--bg-app)]"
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

            {sessionList.length > 4 ? (
              <div className="px-2 pb-2">
                <label className="relative block">
                  <Search className="h-3 w-3 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                    placeholder="搜索历史对话…"
                    aria-label="搜索历史对话"
                    className="w-full h-7 pl-7 pr-6 rounded-full bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  />
                  {historyQuery ? (
                    <button
                      type="button"
                      aria-label="清空搜索"
                      onClick={() => setHistoryQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </label>
              </div>
            ) : null}

            <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
              {filteredSessions.map((item) => {
                const active = item.threadId === session.threadId;
                const itemScope =
                  item.scope.kind === "all"
                    ? "全部资料"
                    : cleanDisplayTitle(item.scope.label, item.scope.label);
                return (
                  <div
                    key={item.threadId}
                    className={cn(
                      "group flex items-center gap-1 px-2.5 py-2 rounded-xl transition-colors",
                      active ? "v2-nav-active" : "hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSession(item.threadId)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p className="truncate text-xs font-medium text-[var(--ink-primary)]">
                        {sessionDisplayTitle(item)}
                      </p>
                      <p className="truncate text-[11px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                        {itemScope} · {item.turns.length} 条
                      </p>
                    </button>
                    {sessionList.length > 1 ? (
                      <button
                        type="button"
                        aria-label="删除会话"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(item.threadId);
                          if (active) {
                            const fallback = sessionList.find((x) => x.threadId !== item.threadId);
                            if (fallback) onSelectSession(fallback.threadId);
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] transition-opacity"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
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
            <div className="px-3 py-1.5 flex items-center justify-between gap-2 border-b border-[var(--border-default)] shrink-0">
              <span className="text-xs text-[var(--ink-secondary)] truncate">
                范围：{cleanScopeLabel}
              </span>
              <button
                type="button"
                onClick={() => onNewSession(session.scope)}
                className="v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <MessageSquarePlus className="h-3 w-3" />
                新对话
              </button>
            </div>
          ) : null}

        {/* Thread Stream */}
        <div
          ref={threadScrollRef}
          data-width-scrollport="true"
          className={cn(
            "flex-1 overflow-y-auto py-4",
            compactIsland ? "px-3.5" : "px-4 sm:px-6 kn-width-scrollport",
          )}
        >
          <div
            className="w-full mx-auto space-y-5"
            style={compactIsland ? undefined : { maxWidth: "var(--kn-content-width, 680px)" }}
          >
            {session.turns.length === 0 ? (
              <div className="py-4 space-y-5">
                {briefing ? (
                  <div className="rounded-2xl bg-[var(--bg-app)] p-4 sm:p-5 space-y-3 text-left v2-spotlight-enter">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="brand">
                        <Sparkles className="h-3 w-3" />
                        文献速览 · 核心主线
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
                ) : (
                  <div className="rounded-2xl bg-[var(--bg-app)] p-5 text-center space-y-2 v2-spotlight-enter">
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>AI 研读伴侣</span>
                    </div>
                    <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                      基于「{cleanScopeLabel}」展开深度问答
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] max-w-md mx-auto leading-relaxed">
                      实时展示检索与推理轨迹；回答中的 [1] 引用支持悬停预览与无损定位原文脉冲高亮。
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {[
                    "提炼核心论点、方法与关键结论",
                    "梳理其中最重要的 3 个概念及其因果关系",
                    "有哪些容易忽略的前提假设或边界反例？",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void submitQuestion(prompt)}
                      className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              session.turns.map((turn, turnIdx) => (
                <div key={turn.id} className={cn(turn.role === "user" ? "flex justify-end group" : "")}>
                  {turn.role === "user" ? (
                    editingTurnId === turn.id ? (
                      <div className="w-full max-w-[85%] rounded-2xl border border-[var(--accent)] bg-[var(--bg-surface)] p-2.5 space-y-2">
                        <textarea
                          rows={2}
                          autoFocus
                          value={editingTurnDraft}
                          onChange={(e) => setEditingTurnDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingTurnId(null);
                            } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              if (editingTurnDraft.trim() && !isRunning) {
                                void submitQuestion(editingTurnDraft, false, turnIdx);
                              }
                            }
                          }}
                          className="w-full bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] focus:outline-none resize-none"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => setEditingTurnId(null)}
                          >
                            取消
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!editingTurnDraft.trim() || isRunning}
                            className="h-7 px-2.5 text-xs"
                            onClick={() => void submitQuestion(editingTurnDraft, false, turnIdx)}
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
                            onClick={() => {
                              setEditingTurnId(turn.id);
                              setEditingTurnDraft(turn.text);
                            }}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-opacity shrink-0"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        ) : null}
                        <div className="rounded-2xl rounded-tr-sm bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap">
                          {turn.text}
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="h-2 w-2 rounded-full bg-[var(--accent)] shrink-0" />
                          <span className="text-xs font-medium text-[var(--ink-secondary)]">脉络 Agent</span>
                          <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">{turn.at}</span>
                          {turn.webUsed ? <Badge variant="brand">含联网检索</Badge> : null}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {noteTarget ? (
                            <button
                              type="button"
                              onClick={() => handleSaveAsNote(turn, turnIdx)}
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] transition-colors",
                                savedNoteIds[turn.id]
                                  ? "bg-[var(--ok-soft)] text-[var(--ok)] font-medium"
                                  : "text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)]",
                              )}
                            >
                              {savedNoteIds[turn.id] ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <BookmarkPlus className="h-3 w-3" />
                              )}
                              {savedNoteIds[turn.id] ? "已收随记" : "收进随记"}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleCopy(turn)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                          >
                            {copiedId === turn.id ? (
                              <Check className="h-3 w-3 text-[var(--ok)]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedId === turn.id ? "已复制" : "复制"}
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Agent Retrieval & Thinking Steps */}
                      {turn.trace && turn.trace.length > 0 ? (
                        <AgentTraceAccordion trace={turn.trace} elapsedMs={turn.elapsedMs} />
                      ) : null}

                      <MarkdownView
                        content={turn.text}
                        citations={turn.citations}
                        onObjectClick={handleObjectClick}
                        onCitationClick={(idx) => {
                          const cite = turn.citations?.[idx];
                          if (cite) onOpenCitation(cite);
                        }}
                      />

                      {turn.citations && turn.citations.length > 0 ? (
                        <div className="pt-2.5 border-t border-[var(--border-default)] space-y-2">
                          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                            引用出处（{turn.citations.length}）· 点击定位原文
                          </p>
                          <div className="grid grid-cols-1 gap-1.5">
                            {turn.citations.map((cite, index) => (
                              <button
                                key={cite.id}
                                type="button"
                                onClick={() => onOpenCitation(cite)}
                                className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-app)] hover:bg-[var(--bg-hover)] transition-colors group"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold tabular-nums shrink-0">
                                    {index + 1}
                                  </span>
                                  <span className="text-xs font-medium text-[var(--ink-primary)] truncate flex-1 group-hover:text-[var(--accent)] transition-colors">
                                    {cleanDisplayTitle(cite.title, cite.title)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[11px] text-[var(--ink-muted)] shrink-0">
                                    {cite.locator}
                                  </span>
                                  {cite.external ? (
                                    <ExternalLink className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
                                  ) : null}
                                </div>
                                {cite.snippet ? (
                                  <p className="mt-1.5 pl-2.5 border-l-2 border-[var(--border-strong)] text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                                    {cite.snippet}
                                  </p>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              ))
            )}

            {/* Live Running Indicator + Real-Time Agent Trace + Streaming Answer */}
            {isRunning ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]">
                  <div className="flex items-center gap-2.5 text-xs text-[var(--ink-secondary)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
                    <span>{stageText || "正在生成回答…"}</span>
                    {elapsedSec > 0 ? (
                      <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">{elapsedSec}s</span>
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
                {liveTrace.length > 0 ? <AgentTraceAccordion trace={liveTrace} live /> : null}
                {liveAnswer ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" />
                      <span className="text-xs font-medium text-[var(--ink-secondary)]">
                        脉络 Agent · 正在输出
                      </span>
                    </div>
                    <MarkdownView content={liveAnswer} onObjectClick={handleObjectClick} />
                  </div>
                ) : null}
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
                {lastQuestionRef.current ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void submitQuestion(lastQuestionRef.current, true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重试
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Clean Border-Reduced Composer (width locked to response column, auto-grow height) */}
        <div
          className={cn(
            "relative z-10 shrink-0",
            compactIsland ? "p-2.5" : "px-4 sm:px-6 pt-2 pb-3 bg-[var(--bg-surface)]",
          )}
        >
          <div
            className="w-full mx-auto rounded-2xl bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-surface)] border border-[var(--border-default)] focus-within:border-[var(--accent)] transition-colors overflow-hidden"
            style={compactIsland ? undefined : { maxWidth: "var(--kn-content-width, 680px)" }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={session.draft}
              onChange={(e) =>
                updateSession(session.threadId, (cur) => ({
                  ...cur,
                  draft: e.target.value,
                }))
              }
              onKeyDown={handleKeyDown}
              placeholder={`向「${cleanScopeLabel}」提问…（Enter 发送，Shift+Enter 换行）`}
              aria-label="输入提问内容"
              className="block w-full px-3.5 pt-2.5 pb-1.5 bg-transparent text-sm leading-6 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none resize-none"
            />
            <div className="px-2.5 pt-1 pb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Popover open={scopeOpen} onOpenChange={handleOpenScopePopover}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      title="切换问答资料范围"
                      className="v2-pressable inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] max-w-44 transition-colors"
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
                    className="w-72 rounded-2xl p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-[var(--ink-primary)]">
                        选择问答范围
                      </span>
                      <button
                        type="button"
                        onClick={() => applyScopeChoice(buildAllScope())}
                        className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        全部资料
                      </button>
                    </div>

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
                          const label = cleanDisplayTitle(src.title || src.source_name);
                          const tint = sourceTypeTint(src.type);
                          return (
                            <label
                              key={src.id}
                              className={cn(
                                "flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors",
                                checked
                                  ? "bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                                  : "hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]",
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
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

                <button
                  type="button"
                  aria-pressed={session.webEnabled}
                  onClick={() =>
                    updateSession(session.threadId, (cur) => ({
                      ...cur,
                      webEnabled: !cur.webEnabled,
                    }))
                  }
                  className={cn(
                    "inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-medium transition-colors",
                    session.webEnabled
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>联网{session.webEnabled ? "开" : ""}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {isRunning ? (
                  <Button size="sm" variant="danger" onClick={() => void handleCancel()} className="h-7">
                    <Square className="h-3 w-3" />
                    停止
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!session.draft.trim()}
                    onClick={() => void submitQuestion(session.draft)}
                    className="h-7"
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
    </section>
  );
}
