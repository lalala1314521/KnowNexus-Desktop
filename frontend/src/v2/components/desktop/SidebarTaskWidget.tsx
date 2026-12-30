import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { useTaskStore } from "../../stores/taskStore";

export type SidebarTaskWidgetProps = {
  collapsed: boolean;
};

export function SidebarTaskWidget({ collapsed }: SidebarTaskWidgetProps) {
  const tasks = useTaskStore((s) => s.tasks);
  const activeTaskId = useTaskStore((s) => s.activeTaskId);
  const taskDisplayMode = useTaskStore((s) => s.displayMode);
  const setDisplayMode = useTaskStore((s) => s.setDisplayMode);
  const removeTask = useTaskStore((s) => s.removeTask);

  const focusedTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0] ?? null;
  if (!focusedTask) return null;

  const runningTasksCount = tasks.filter(
    (t) => t.status === "parsing" || t.status === "generating",
  ).length;
  const focusedTaskRunning =
    focusedTask.status === "parsing" || focusedTask.status === "generating";
  const focusedTaskDone = focusedTask.status === "done";
  const saved = focusedTask.status === "saved";
  const focusedTaskFailed =
    focusedTask.status === "error" || focusedTask.status === "cancelled";
  const focusedTaskProgress = focusedTaskDone
    ? 100
    : Math.min(
        96,
        Math.max(
          8,
          Math.round(focusedTask.progress ?? (focusedTask.status === "parsing" ? 12 : 24)),
        ),
      );

  if (collapsed) {
    return (
      <div className="flex justify-center" data-task-trigger="sidebar">
        <button
          type="button"
          onClick={() => setDisplayMode(taskDisplayMode === "expanded" ? "pill" : "expanded")}
          title={`${focusedTask.title} · ${saved ? focusedTask.stage : focusedTaskDone ? "已完成" : focusedTaskFailed ? "失败" : `${focusedTaskProgress}%`}`}
          aria-label="后台任务进度"
          className={cn(
            "relative h-8 w-8 inline-flex items-center justify-center rounded-lg transition-colors",
            taskDisplayMode === "expanded"
              ? "bg-[var(--bg-active)]"
              : "hover:bg-[var(--bg-hover)]",
          )}
        >
          <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="9.5"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <circle
              cx="12"
              cy="12"
              r="9.5"
              fill="none"
              stroke={
                focusedTaskDone
                  ? "var(--ok)"
                  : focusedTaskFailed
                    ? "var(--danger)"
                    : "var(--accent)"
              }
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={59.7}
              strokeDashoffset={59.7 * (1 - focusedTaskProgress / 100)}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            {focusedTaskRunning ? (
              <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" aria-hidden="true" />
            ) : focusedTaskDone || saved ? (
              <CheckCircle2 className="h-3 w-3 text-[var(--ok)]" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3 w-3 text-[var(--danger)]" aria-hidden="true" />
            )}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div
      data-task-trigger="sidebar"
      style={{ backgroundColor: "var(--glass-nested-bg)" }}
      className={cn(
        "relative overflow-hidden rounded-2xl border transition-colors",
        taskDisplayMode === "expanded"
          ? "border-[var(--accent)]"
          : "border-[var(--border-default)] hover:border-[var(--border-strong)]",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-500"
        style={{
          width: `${focusedTaskProgress}%`,
          background: focusedTaskDone
            ? "linear-gradient(90deg, color-mix(in srgb, var(--ok) 12%, transparent), color-mix(in srgb, var(--ok) 4%, transparent))"
            : focusedTaskFailed
              ? "linear-gradient(90deg, color-mix(in srgb, var(--danger) 14%, transparent), transparent)"
              : "linear-gradient(90deg, color-mix(in srgb, var(--accent) 13%, transparent), color-mix(in srgb, var(--accent) 3%, transparent))",
        }}
      />
      <div className="relative z-10 flex items-center gap-1.5 px-2.5 py-2">
        <button
          type="button"
          onClick={() => setDisplayMode(taskDisplayMode === "expanded" ? "pill" : "expanded")}
          className="flex items-center gap-2 min-w-0 flex-1 text-left"
          title={`${focusedTask.title} · ${focusedTask.stage || "点击查看任务详情"}`}
        >
          {focusedTaskRunning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)] shrink-0" aria-hidden="true" />
          ) : focusedTaskDone || saved ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                {focusedTask.title}
              </span>
              <span
                className={cn(
                  "text-xs font-semibold tabular-nums shrink-0",
                  focusedTaskDone
                    ? "text-[var(--ok)]"
                    : focusedTaskFailed
                      ? "text-[var(--danger)]"
                      : "text-[var(--accent)]",
                )}
              >
                {saved ? "已保存" : focusedTaskDone ? "就绪" : focusedTaskFailed ? "失败" : `${focusedTaskProgress}%`}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)] truncate" style={{ fontSize: 11 }}>
              {runningTasksCount > 1
                ? `共 ${runningTasksCount} 项后台处理中`
                : focusedTask.stage || (focusedTaskDone ? "脉络已就绪" : "正在处理…")}
            </p>
          </div>
        </button>
        {!focusedTaskRunning ? (
          <button
            type="button"
            aria-label="关闭任务提示"
            onClick={(e) => {
              e.stopPropagation();
              removeTask(focusedTask.id);
            }}
            className="h-5 w-5 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="h-0.5 w-full bg-[var(--bg-hover)]">
        <div
          className={cn(
            "h-full transition-all duration-500",
            focusedTaskRunning && "bg-[var(--accent)]",
            focusedTaskDone && "bg-[var(--ok)]",
            focusedTaskFailed && "bg-[var(--danger)]",
          )}
          style={{ width: `${focusedTaskProgress}%` }}
        />
      </div>
    </div>
  );
}
