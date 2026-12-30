import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileText,
  GitBranch,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { api, MutationOutcomeUnknownError } from "../../api";
import { generationTaskUpdate, resumeGenerationRequest } from "../lib/generationTask";
import { useInvalidateWorkspace } from "../api/queries";
import { Button } from "../components/ui/Button";
import { AnimatedCheck } from "../components/ui/MicroMotion";
import { cn } from "../lib/cn";
import { desktopBridge, isDetachedWindow, isMacPlatform } from "../lib/desktopBridge";
import { errorMessage } from "../lib/format";
import { useTaskStore, type BackgroundTask } from "../stores/taskStore";
import { useUiStore } from "../stores/uiStore";

const POLL_MS = 1200;

const PIPELINE_STEPS = [
  { key: "parse", label: "解析", icon: FileText },
  { key: "extract", label: "提取", icon: Sparkles },
  { key: "save", label: "对齐", icon: Database },
  { key: "done", label: "就绪", icon: GitBranch },
] as const;

function resolveStepIndex(task: BackgroundTask): number {
  if (task.status === "done") return 3;
  if (task.status === "parsing") return 0;
  const stage = (task.stage || "").toLowerCase();
  if (
    stage.includes("保存") ||
    stage.includes("对齐") ||
    stage.includes("记忆") ||
    (task.progress ?? 0) >= 85
  ) {
    return 2;
  }
  if (
    stage.includes("解析") ||
    stage.includes("准备") ||
    stage.includes("排队") ||
    stage.includes("读取正文")
  ) {
    return (task.progress ?? 0) >= 18 ? 1 : 0;
  }
  return 1;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, "0")}s`;
}

export function buildActiveJobIdsKey(
  tasks: ReadonlyArray<Pick<BackgroundTask, "id" | "status" | "jobId">>,
): string {
  return tasks
    .filter((t) => t.status === "generating" && Boolean(t.jobId))
    .map((t) => `${t.id}:${t.jobId ?? ""}`)
    .sort()
    .join("|");
}

/**
 * Native Desktop Activity Center:
 * - Zero layout shift: never pushes `<main>` content downward.
 * - Synchronizes native OS taskbar / dock progress via Tauri v2 `set_window_progress`.
 * - Anchors cleanly beside the left sidebar's integrated activity capsule on desktop,
 *   or falls back to a minimal floating glass pill on detached/zen/mobile surfaces.
 */
export function TaskTray() {
  const tasks = useTaskStore((s) => s.tasks);
  const activeTaskId = useTaskStore((s) => s.activeTaskId);
  const displayMode = useTaskStore((s) => s.displayMode);
  const updateTask = useTaskStore((s) => s.updateTask);
  const removeTask = useTaskStore((s) => s.removeTask);
  const clearFinished = useTaskStore((s) => s.clearFinished);
  const setActiveTask = useTaskStore((s) => s.setActiveTask);
  const setDisplayMode = useTaskStore((s) => s.setDisplayMode);

  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const zenMode = useUiStore((s) => s.zenMode);
  const pushToast = useUiStore((s) => s.pushToast);

  const invalidateWorkspace = useInvalidateWorkspace();
  const navigate = useNavigate();
  const location = useLocation();

  const pollingRef = useRef<Set<string>>(new Set());
  const popoverRef = useRef<HTMLElement>(null);
  const [traceExpanded, setTraceExpanded] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const detached = isDetachedWindow();
  const isWorkspaceRoute =
    location.pathname.startsWith("/sources/") || location.pathname === "/ask";
  // AppShell hides DesktopSidebar whenever detached OR zenMode is active on any route.
  const sidebarHidden = detached || zenMode;
  const zenHasBottomRightExitPill = zenMode && !detached && !isWorkspaceRoute;

  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktopViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const activeJobIdsKey = useMemo(() => buildActiveJobIdsKey(tasks), [tasks]);
  const runningTasks = useMemo(
    () => tasks.filter((t) => t.status === "parsing" || t.status === "generating"),
    [tasks],
  );
  const anyRunning = runningTasks.length > 0;
  const anyError = tasks.some((t) => t.status === "error");

  useEffect(() => {
    if (!anyRunning) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [anyRunning]);

  // Synchronize native Windows taskbar / macOS Dock progress indicator.
  useEffect(() => {
    if (runningTasks.length > 0) {
      const avg = Math.round(
        runningTasks.reduce((acc, item) => {
          const val = Math.min(96, Math.max(8, item.progress ?? (item.status === "parsing" ? 12 : 24)));
          return acc + val;
        }, 0) / runningTasks.length,
      );
      void desktopBridge.window.setProgressBar("normal", avg);
      return;
    }
    if (anyError) {
      void desktopBridge.window.setProgressBar("error", 100);
      return;
    }
    void desktopBridge.window.setProgressBar("none");
  }, [runningTasks, anyError]);

  useEffect(() => {
    return () => {
      void desktopBridge.window.setProgressBar("none");
    };
  }, []);

  // Dismiss expanded popover on Escape or outside click (ignoring sidebar trigger).
  useEffect(() => {
    if (displayMode !== "expanded") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDisplayMode("pill");
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest("[data-task-trigger='sidebar']")) return;
      setDisplayMode("pill");
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [displayMode, setDisplayMode]);

  useEffect(() => {
    if (!activeJobIdsKey) return;

    const pollOnce = () => {
      const currentJobs = useTaskStore
        .getState()
        .tasks.filter((t) => t.status === "generating" && Boolean(t.jobId));
      for (const task of currentJobs) {
        if (!task.jobId || pollingRef.current.has(task.id)) continue;
        pollingRef.current.add(task.id);
        const taskId = task.id;
        const jobId = task.jobId;
        void api
          .job(jobId)
          .then((snap) => {
            const latest = useTaskStore.getState().tasks.find((t) => t.id === taskId);
            const patch = latest && generationTaskUpdate(latest, snap);
            if (!latest || !patch) return;
            updateTask(taskId, patch);
            if (patch.status === "done" || patch.status === "saved") {
              invalidateWorkspace();
              const graphId = patch.graphId;
              pushToast({
                kind: patch.status === "saved" ? "info" : "success",
                title: `「${latest.title}」${patch.stage}`,
                action: graphId
                  ? {
                      label: "查看脉络",
                      onClick: () => navigate(`/knowledge?graph=${encodeURIComponent(graphId)}`),
                    }
                  : undefined,
              });
            }
          })
          .catch(() => {
            // Keep polling quietly on transient network hiccups.
          })
          .finally(() => {
            pollingRef.current.delete(taskId);
          });
      }
    };

    pollOnce();
    const timer = window.setInterval(pollOnce, POLL_MS);
    return () => window.clearInterval(timer);
  }, [activeJobIdsKey, invalidateWorkspace, navigate, pushToast, updateTask]);

  if (tasks.length === 0) return null;

  const focusedTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0];
  const runningCount = runningTasks.length;
  const isRunning = focusedTask.status === "parsing" || focusedTask.status === "generating";
  const isDone = focusedTask.status === "done";
  const isSaved = focusedTask.status === "saved";
  const isFailed = focusedTask.status === "error" || focusedTask.status === "cancelled";
  const stepIndex = resolveStepIndex(focusedTask);
  const progressValue = isDone
    ? 100
    : Math.min(
        96,
        Math.max(8, Math.round(focusedTask.progress ?? (focusedTask.status === "parsing" ? 12 : 24))),
      );
  const elapsedMs = isRunning
    ? Math.max(focusedTask.elapsedMs ?? 0, Math.max(0, nowTick - focusedTask.createdAt))
    : focusedTask.elapsedMs ?? Math.max(0, nowTick - focusedTask.createdAt);
  const traces = focusedTask.trace ?? [];
  const visibleTraces = traceExpanded ? traces : traces.slice(-4);
  const expanded = displayMode === "expanded";

  const handleCancel = async (task: BackgroundTask) => {
    if (!task.jobId) return;
    try {
      // Keep polling until the server confirms cancellation or a completed save.
      await api.cancelJob(task.jobId);
    } catch (err) {
      pushToast({ kind: "error", title: "取消任务失败", description: errorMessage(err) });
    }
  };

  const handleResume = async (task: BackgroundTask) => {
    const input = resumeGenerationRequest(task);
    if (!task.jobId || !input || resuming) return;
    setResuming(true);
    try {
      await api.resumeJob(task.jobId, input);
    } catch (err) {
      if (!(err instanceof MutationOutcomeUnknownError)) {
        pushToast({ kind: "error", title: "未能继续后处理", description: errorMessage(err) });
        return;
      }
      pushToast({ kind: "info", title: "正在核对后处理状态", description: errorMessage(err) });
    } finally {
      setResuming(false);
    }
    // The resume API keeps the original job and graph. A lost response
    // requires a fresh snapshot, never a new generation request.
    updateTask(task.id, {
      status: "generating",
      stage: "核对后处理进度…",
      resumable: false,
      createdAt: Date.now(),
      elapsedMs: 0,
    });
  };

  const handleRetry = async (task: BackgroundTask) => {
    if (!task.jobId || task.graphId || task.retryable === false) return;
    try {
      const next = await api.retryJob(task.jobId);
      updateTask(task.id, {
        status: "generating",
        jobId: next.id,
        stage: "已重新排队…",
        progress: 10,
        attempt: undefined,
        createdAt: Date.now(),
        elapsedMs: 0,
        totalTokens: 0,
        error: undefined,
        trace: [],
      });
    } catch (err) {
      pushToast({ kind: "error", title: "重试失败", description: errorMessage(err) });
    }
  };

  const openGraph = (task: BackgroundTask) => {
    if (task.graphId) {
      navigate(`/knowledge?graph=${encodeURIComponent(task.graphId)}`);
      setDisplayMode("pill");
    }
  };

  const openSource = (task: BackgroundTask) => {
    if (task.sourceId) {
      navigate(
        task.versionId
          ? `/sources/${encodeURIComponent(task.sourceId)}?version_id=${encodeURIComponent(task.versionId)}`
          : `/sources/${encodeURIComponent(task.sourceId)}`,
      );
      setDisplayMode("pill");
    }
  };

  const sidebarOffsetPx = sidebarCollapsed ? (isMacPlatform() ? 84 : 68) : 234;

  // Compact floating pill ONLY when sidebar is hidden (detached window, zen mode, or mobile).
  // On standard desktop viewports, DesktopSidebar hosts the integrated activity capsule directly.
  if (!expanded) {
    return (
      <div
        data-task-dock="desktop-popover"
        className={cn(
          "fixed bottom-4 z-40",
          zenHasBottomRightExitPill ? "left-4" : "right-4",
          !sidebarHidden && "md:hidden",
        )}
      >
        <button
          type="button"
          onClick={() => setDisplayMode("expanded")}
          aria-label="展开后台任务详情"
          className="v2-glass-surface v2-pressable flex items-center gap-2 h-9 px-3 rounded-full shadow-md text-xs text-[var(--ink-primary)] max-w-64"
        >
          {isRunning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)] shrink-0" />
          ) : isDone || isSaved ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" />
          )}
          <span className="truncate font-medium">{focusedTask.title}</span>
          <span
            className={cn(
              "shrink-0 font-semibold tabular-nums",
              isDone ? "text-[var(--ok)]" : isFailed ? "text-[var(--danger)]" : "text-[var(--accent)]",
            )}
          >
            {isSaved ? "已保存" : isDone ? "就绪" : isFailed ? "失败" : `${progressValue}%`}
          </span>
        </button>
      </div>
    );
  }

  const anchorToSidebar = !sidebarHidden && isDesktopViewport;

  return (
    <section
      ref={popoverRef}
      aria-label="后台任务中心"
      data-task-dock="desktop-popover"
      style={
        anchorToSidebar
          ? { left: `min(${sidebarOffsetPx}px, max(12px, calc(100vw - 368px)))` }
          : undefined
      }
      className={cn(
        "fixed z-40 bottom-3 w-[356px] max-w-[calc(100vw-24px)] rounded-2xl v2-glass-surface v2-popover-content overflow-hidden",
        anchorToSidebar ? "right-auto" : zenHasBottomRightExitPill ? "left-4" : "right-3",
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[var(--ink-primary)]">后台任务</span>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            {runningCount > 0 ? `${runningCount} 项进行中` : `共 ${tasks.length} 项`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {runningCount === 0 && tasks.length > 0 ? (
            <button
              type="button"
              onClick={clearFinished}
              className="h-6 px-2 rounded-md text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              清空
            </button>
          ) : null}
          <button
            type="button"
            aria-label="收起任务面板"
            onClick={() => setDisplayMode("pill")}
            className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-task switcher */}
      {tasks.length > 1 ? (
        <div className="flex items-center gap-1 px-3 pt-2.5 overflow-x-auto">
          {tasks.slice(0, 6).map((t) => {
            const selected = t.id === focusedTask.id;
            const tRunning = t.status === "parsing" || t.status === "generating";
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTask(t.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full text-xs whitespace-nowrap transition-colors shrink-0",
                  selected
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                {tRunning ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                ) : t.status === "done" || t.status === "saved" ? (
                  <AnimatedCheck className="h-3 w-3 text-[var(--ok)]" />
                ) : (
                  <AlertCircle className="h-3 w-3 text-[var(--danger)]" />
                )}
                <span className="max-w-28 truncate">{t.title}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Focused task body */}
      <div className="p-3.5 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--ink-primary)] truncate">{focusedTask.title}</p>
            <span
              className={cn(
                "text-xs font-semibold tabular-nums shrink-0",
                isDone ? "text-[var(--ok)]" : isFailed ? "text-[var(--danger)]" : "text-[var(--accent)]",
              )}
            >
              {progressValue}%
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isRunning && "bg-[var(--accent)]",
                isDone && "bg-[var(--ok)]",
                isFailed && "bg-[var(--danger)]",
              )}
              style={{ width: `${progressValue}%` }}
            />
          </div>

          <p className="text-xs text-[var(--ink-secondary)] truncate tabular-nums">
            {focusedTask.error || focusedTask.stage || "正在处理…"} · {formatDuration(elapsedMs)}
            {typeof focusedTask.totalTokens === "number" && focusedTask.totalTokens > 0
              ? ` · ${focusedTask.totalTokens.toLocaleString()} tok`
              : ""}
          </p>
        </div>

        {/* Restrained 4-step inline milestone row */}
        <ol className="grid grid-cols-4 gap-1.5 pt-0.5" aria-label="生成阶段">
          {PIPELINE_STEPS.map((step, idx) => {
            const completed = isDone || idx < stepIndex;
            const current = isRunning && idx === stepIndex;
            const failedHere = isFailed && idx === stepIndex;
            return (
              <li
                key={step.key}
                className={cn(
                  "flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg text-xs border transition-colors",
                  completed
                    ? "bg-[var(--ok-soft)] border-transparent text-[var(--ok)] font-medium"
                    : current
                      ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)] font-medium"
                      : failedHere
                        ? "bg-[var(--danger-soft)] border-transparent text-[var(--danger)] font-medium"
                        : "bg-[var(--bg-subtle)] border-transparent text-[var(--ink-muted)]",
                )}
              >
                {completed ? (
                  <AnimatedCheck className="h-3 w-3 shrink-0" />
                ) : current ? (
                  <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                ) : failedHere ? (
                  <AlertCircle className="h-3 w-3 shrink-0" />
                ) : null}
                <span>{step.label}</span>
              </li>
            );
          })}
        </ol>

        {/* Optional collapsible trace */}
        {traces.length > 0 ? (
          <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] px-2.5 py-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                处理动态（{traces.length}）
              </span>
              {traces.length > 4 ? (
                <button
                  type="button"
                  onClick={() => setTraceExpanded((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-xs text-[var(--accent)] hover:underline"
                >
                  {traceExpanded ? (
                    <>
                      收起 <ChevronUp className="h-3 w-3" />
                    </>
                  ) : (
                    <>
                      全部 <ChevronDown className="h-3 w-3" />
                    </>
                  )}
                </button>
              ) : null}
            </div>
            <ul className="space-y-0.5 max-h-24 overflow-y-auto text-xs">
              {visibleTraces.map((item, idx) => (
                <li key={idx} className="flex items-baseline justify-between gap-2 text-[var(--ink-secondary)]">
                  <span className="truncate">
                    <span className="text-[var(--ink-primary)]">{item.text || item.type || "执行步骤"}</span>
                    {item.detail ? <span className="text-[var(--ink-muted)]"> · {item.detail}</span> : null}
                  </span>
                  {typeof item.ms === "number" && item.ms > 0 ? (
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                      {(item.ms / 1000).toFixed(1)}s
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-default)]">
          <div className="flex items-center gap-1.5">
            {isRunning && !focusedTask.cancellationBlocked && focusedTask.jobId ? (
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void handleCancel(focusedTask)}>
                <Square className="h-3 w-3" />
                取消
              </Button>
            ) : null}
            {!isRunning ? (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs text-[var(--ink-muted)]"
                onClick={() => removeTask(focusedTask.id)}
              >
                移除
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isRunning && focusedTask.sourceId ? (
              <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" onClick={() => openSource(focusedTask)}>
                打开原文
              </Button>
            ) : null}
            {isSaved && focusedTask.resumable ? (
              <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" disabled={resuming}
                onClick={() => void handleResume(focusedTask)}>
                {resuming ? "正在继续…" : "继续后处理"}
              </Button>
            ) : null}
            {isFailed && focusedTask.jobId && focusedTask.retryable !== false ? (
              <Button size="sm" variant="primary" className="h-7 px-2.5 text-xs" onClick={() => void handleRetry(focusedTask)}>
                <RotateCcw className="h-3 w-3" />
                重试
              </Button>
            ) : null}
            {(isDone || isSaved) && focusedTask.graphId ? (
              <Button size="sm" variant="primary" className="h-7 px-2.5 text-xs" onClick={() => openGraph(focusedTask)}>
                查看脉络
                <ArrowRight className="h-3 w-3" />
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
