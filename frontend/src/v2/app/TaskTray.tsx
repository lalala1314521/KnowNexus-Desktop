import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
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
import { api } from "../../api";
import { useInvalidateWorkspace } from "../api/queries";
import { Button } from "../components/ui/Button";
import { AnimatedCheck, OrigamiPlane, SparkleBurst } from "../components/ui/MicroMotion";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/format";
import { useTaskStore, type BackgroundTask } from "../stores/taskStore";
import { useUiStore } from "../stores/uiStore";

const POLL_MS = 1200;

const PIPELINE_STEPS = [
  { key: "parse", label: "解析入库", icon: FileText },
  { key: "extract", label: "提取概念与关系", icon: Sparkles },
  { key: "save", label: "保存与对齐", icon: Database },
  { key: "done", label: "脉络就绪", icon: GitBranch },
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

/**
 * In-Flow Zero-Occlusion Generation Flight Runway.
 * Renders cleanly above `<main>` inside AppShell so it NEVER floats over page headers,
 * toolbars, or document content, while staying prominently in the user's top sightline.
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
  const pushToast = useUiStore((s) => s.pushToast);
  const invalidateWorkspace = useInvalidateWorkspace();
  const navigate = useNavigate();

  const pollingRef = useRef<Set<string>>(new Set());
  const [traceExpanded, setTraceExpanded] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const activeJobs = useMemo(
    () => tasks.filter((t) => t.status === "generating" && Boolean(t.jobId)),
    [tasks],
  );
  const anyRunning = tasks.some((t) => t.status === "parsing" || t.status === "generating");

  useEffect(() => {
    if (!anyRunning) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [anyRunning]);

  useEffect(() => {
    if (activeJobs.length === 0) return;

    const pollOnce = () => {
      for (const task of activeJobs) {
        if (!task.jobId || pollingRef.current.has(task.id)) continue;
        pollingRef.current.add(task.id);
        void api
          .job(task.jobId)
          .then((snap) => {
            const st = (snap.status || "").toLowerCase();
            const trace = Array.isArray(snap.trace) ? snap.trace : task.trace;
            const totalTokens =
              snap.total_tokens ?? snap.metrics?.provider_tokens?.total_tokens ?? task.totalTokens;
            const elapsedMs = snap.elapsed_ms ?? task.elapsedMs;

            if (st === "completed" || st === "done" || st === "succeeded") {
              const graphId = snap.result?.id || snap.persisted_graph_id || undefined;
              updateTask(task.id, {
                status: "done",
                stage: "脉络生成完成",
                progress: 100,
                graphId,
                trace,
                totalTokens,
                elapsedMs,
              });
              invalidateWorkspace();
              pushToast({ kind: "success", title: `「${task.title}」脉络已生成` });
            } else if (st === "cancelled" || st === "canceled") {
              updateTask(task.id, { status: "cancelled", stage: "已取消", trace, elapsedMs });
            } else if (st === "failed" || st === "error" || st === "timeout") {
              updateTask(task.id, {
                status: "error",
                stage: st === "timeout" ? "任务超时" : "生成失败",
                error: snap.error || "生成任务失败",
                retryable: snap.retryable !== false,
                trace,
                elapsedMs,
              });
            } else {
              updateTask(task.id, {
                stage: snap.stage || "正在提取脉络…",
                progress: typeof snap.progress === "number" ? snap.progress : task.progress,
                trace,
                totalTokens,
                elapsedMs,
              });
            }
          })
          .catch(() => {
            // Keep polling quietly on transient network hiccups.
          })
          .finally(() => {
            pollingRef.current.delete(task.id);
          });
      }
    };

    pollOnce();
    const timer = window.setInterval(pollOnce, POLL_MS);
    return () => window.clearInterval(timer);
  }, [activeJobs, invalidateWorkspace, pushToast, updateTask]);

  if (tasks.length === 0) return null;

  const focusedTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0];
  const runningCount = tasks.filter(
    (t) => t.status === "parsing" || t.status === "generating",
  ).length;
  const isRunning = focusedTask.status === "parsing" || focusedTask.status === "generating";
  const isDone = focusedTask.status === "done";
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
  const visibleTraces = traceExpanded ? traces : traces.slice(-3);
  const expanded = displayMode === "expanded";

  const handleCancel = async (task: BackgroundTask) => {
    if (!task.jobId) return;
    try {
      await api.cancelJob(task.jobId);
      updateTask(task.id, { status: "cancelled", stage: "已取消" });
    } catch (err) {
      pushToast({ kind: "error", title: "取消任务失败", description: errorMessage(err) });
    }
  };

  const handleRetry = async (task: BackgroundTask) => {
    if (!task.jobId) return;
    try {
      const next = await api.retryJob(task.jobId);
      updateTask(task.id, {
        status: "generating",
        jobId: next.id,
        stage: "已重新排队…",
        progress: 10,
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

  return (
    <section
      aria-label="脉络生成进度"
      data-task-dock="in-flow"
      className={cn(
        "shrink-0 w-full border-b transition-colors duration-300 v2-spotlight-enter",
        isDone
          ? "bg-[var(--ok-soft)] border-[var(--border-default)]"
          : isFailed
            ? "bg-[var(--danger-soft)] border-[var(--danger)]"
            : "bg-[var(--bg-app)] border-[var(--border-default)]",
      )}
    >
      {/* Compact Non-Occluding Top Flight Runway Strip */}
      <div
        className="px-4 sm:px-5 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center gap-3"
        style={{
          paddingLeft: "max(1.25rem, var(--win-controls-inset-left, 0px))",
          paddingRight: "max(1.25rem, var(--win-controls-inset-right, 0px))",
        }}
      >
        <button
          type="button"
          onClick={() => setDisplayMode(expanded ? "pill" : "expanded")}
          className="flex items-center gap-2.5 min-w-0 text-left group"
        >
          <span
            className={cn(
              "relative flex h-6 w-6 items-center justify-center rounded-full shrink-0",
              isRunning
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : isDone
                  ? "bg-[var(--ok)] text-white"
                  : "bg-[var(--danger-soft)] text-[var(--danger)]",
            )}
          >
            {isRunning ? (
              <>
                <span className="v2-pulse-ring absolute inset-0 rounded-full" aria-hidden="true" />
                <Sparkles className="h-3.5 w-3.5" />
              </>
            ) : isDone ? (
              <>
                <SparkleBurst active />
                <AnimatedCheck className="h-3.5 w-3.5" />
              </>
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--ink-primary)] truncate max-w-44 md:max-w-56">
                {focusedTask.title}
              </span>
              <span
                className={cn(
                  "text-xs font-semibold tabular-nums shrink-0",
                  isDone
                    ? "text-[var(--ok)]"
                    : isFailed
                      ? "text-[var(--danger)]"
                      : "text-[var(--accent)]",
                )}
              >
                {progressValue}%
              </span>
              {runningCount > 1 ? (
                <span className="text-xs font-medium px-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] tabular-nums">
                  +{runningCount - 1}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[var(--ink-secondary)] truncate max-w-56 sm:max-w-72 tabular-nums">
              {focusedTask.error || focusedTask.stage || "正在处理…"} · {formatDuration(elapsedMs)}
              {typeof focusedTask.totalTokens === "number" && focusedTask.totalTokens > 0
                ? ` · ${focusedTask.totalTokens.toLocaleString()} tok`
                : ""}
            </p>
          </div>
        </button>

        {/* Center: Organic Paper-Plane Contrail Flight Runway */}
        <div
          className="hidden md:flex flex-1 items-center px-3 min-w-44"
          aria-label={`当前生成进度 ${progressValue}%`}
        >
          <div className="relative w-full h-5 flex items-center">
            <div className="h-1.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden relative">
              {isRunning ? (
                <div className="v2-contrail-track absolute inset-0 opacity-40" aria-hidden="true" />
              ) : null}
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700 v2-ease-silk",
                  isRunning && "v2-shimmer-bar bg-[var(--accent)]",
                  isDone && "bg-[var(--ok)]",
                  isFailed && "bg-[var(--danger)]",
                )}
                style={{ width: `${progressValue}%` }}
              />
            </div>

            <div
              aria-hidden="true"
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 v2-ease-silk pointer-events-none"
              style={{ left: `clamp(12px, ${progressValue}%, calc(100% - 12px))` }}
            >
              {isDone ? (
                <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ok)] text-white shadow-xs v2-pop-in">
                  <SparkleBurst active />
                  <AnimatedCheck className="h-3 w-3" />
                </span>
              ) : (
                <OrigamiPlane
                  flying={isRunning}
                  className={isRunning ? "text-[var(--accent)]" : "text-[var(--danger)]"}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {isDone && focusedTask.graphId ? (
            <Button size="sm" variant="primary" className="h-7 px-2.5 text-xs" onClick={() => openGraph(focusedTask)}>
              查看脉络
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : null}

          {isFailed && focusedTask.jobId ? (
            <Button size="sm" variant="primary" className="h-7 px-2.5 text-xs" onClick={() => void handleRetry(focusedTask)}>
              <RotateCcw className="h-3 w-3" />
              重试
            </Button>
          ) : null}

          <button
            type="button"
            onClick={() => setDisplayMode(expanded ? "pill" : "expanded")}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 h-7 px-2 rounded-full text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <span>{expanded ? "收起流程" : "展开流程"}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {!isRunning ? (
            <button
              type="button"
              aria-label="关闭进度条"
              onClick={() => removeTask(focusedTask.id)}
              className="h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Smoothly Unfolding In-Flow 4-Step Pipeline Drawer */}
      {expanded ? (
        <div className="px-4 sm:px-5 pb-3.5 pt-2.5 border-t border-[var(--border-default)] space-y-3 bg-[var(--bg-surface)] v2-spotlight-enter">
          {tasks.length > 1 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {tasks.slice(0, 6).map((t) => {
                const selected = t.id === focusedTask.id;
                const tRunning = t.status === "parsing" || t.status === "generating";
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTask(t.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-xs whitespace-nowrap transition-colors",
                      selected
                        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium border border-[var(--border-strong)] shadow-xs"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    {tRunning ? (
                      <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                    ) : t.status === "done" ? (
                      <AnimatedCheck className="h-3 w-3 text-[var(--ok)]" />
                    ) : (
                      <AlertCircle className="h-3 w-3 text-[var(--danger)]" />
                    )}
                    <span className="max-w-32 truncate">{t.title}</span>
                  </button>
                );
              })}
              {runningCount === 0 ? (
                <button
                  type="button"
                  onClick={clearFinished}
                  className="ml-auto text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] px-1.5"
                >
                  清空全部
                </button>
              ) : null}
            </div>
          ) : null}

          <ol className="grid grid-cols-4 gap-2 max-w-3xl mx-auto" aria-label="生成阶段">
            {PIPELINE_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const completed = isDone || idx < stepIndex;
              const current = isRunning && idx === stepIndex;
              const failedHere = isFailed && idx === stepIndex;

              return (
                <li key={step.key} className="relative flex flex-col items-center text-center">
                  {idx < PIPELINE_STEPS.length - 1 ? (
                    <div
                      aria-hidden="true"
                      style={{ left: "calc(50% + 16px)", right: "calc(-50% + 16px)" }}
                      className="hidden sm:block absolute top-3.5 h-0.5 bg-[var(--border-default)] overflow-hidden rounded-full"
                    >
                      <div
                        className={cn(
                          "h-full transition-all duration-500 v2-ease-silk",
                          completed && "w-full bg-[var(--ok)]",
                          current && "v2-shimmer-bar w-full bg-[var(--accent)]",
                          !completed && !current && "w-0",
                        )}
                      />
                    </div>
                  ) : null}

                  <div
                    className={cn(
                      "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-300 v2-ease-spring",
                      completed
                        ? "bg-[var(--ok-soft)] border-[var(--ok)] text-[var(--ok)]"
                        : current
                          ? "bg-[var(--accent)] border-[var(--accent)] text-white shadow-xs scale-105"
                          : failedHere
                            ? "bg-[var(--danger-soft)] border-[var(--danger)] text-[var(--danger)]"
                            : "bg-[var(--bg-subtle)] border-[var(--border-strong)] text-[var(--ink-muted)]",
                    )}
                  >
                    {current ? (
                      <span className="v2-pulse-ring absolute inset-0 rounded-full" aria-hidden="true" />
                    ) : null}
                    {completed ? (
                      <AnimatedCheck className="h-3.5 w-3.5" />
                    ) : current ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : failedHere ? (
                      <AlertCircle className="h-3.5 w-3.5" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                  </div>

                  <span
                    className={cn(
                      "mt-1.5 text-xs leading-tight",
                      current
                        ? "font-semibold text-[var(--accent)]"
                        : completed
                          ? "font-medium text-[var(--ink-primary)]"
                          : failedHere
                            ? "font-medium text-[var(--danger)]"
                            : "text-[var(--ink-muted)]",
                    )}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {traces.length > 0 ? (
              <div className="flex-1 min-w-0 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] px-3 py-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    实时处理动态（{traces.length}）
                  </span>
                  {traces.length > 3 ? (
                    <button
                      type="button"
                      onClick={() => setTraceExpanded((v) => !v)}
                      className="inline-flex items-center gap-0.5 text-xs text-[var(--accent)] hover:underline"
                    >
                      {traceExpanded ? "收起" : "查看全部"}
                    </button>
                  ) : null}
                </div>
                <ul className="space-y-0.5 max-h-24 overflow-y-auto text-xs">
                  {visibleTraces.map((item, idx) => (
                    <li key={idx} className="flex items-baseline justify-between gap-2 text-[var(--ink-secondary)]">
                      <span className="truncate">
                        <span className="text-[var(--ink-primary)]">
                          {item.text || item.type || "执行步骤"}
                        </span>
                        {item.detail ? (
                          <span className="text-[var(--ink-muted)]"> · {item.detail}</span>
                        ) : null}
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
            ) : (
              <span className="text-xs text-[var(--ink-muted)]">
                {isRunning
                  ? "此进度条位于页面顶部流式区域，不会遮挡阅读、浮空岛或线索白板控件。"
                  : isDone
                    ? "知识脉络与概念关系已保存到本地库。"
                    : "原始资料已安全保存在资料库中。"}
              </span>
            )}

            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              {isRunning && focusedTask.jobId ? (
                <Button size="sm" variant="ghost" onClick={() => void handleCancel(focusedTask)}>
                  <Square className="h-3 w-3" />
                  取消任务
                </Button>
              ) : null}
              {!isRunning && focusedTask.sourceId ? (
                <Button size="sm" variant="outline" onClick={() => openSource(focusedTask)}>
                  打开原文
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
