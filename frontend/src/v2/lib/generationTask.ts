import type { JobSnapshot } from "../../types";
import type { BackgroundTask } from "../stores/taskStore";

// Only the server's verified mapping can authorize continuing an existing graph.
// A trace line or a nested result flag may be stale after detaching the source.
export function generationTaskUpdate(task: BackgroundTask, snap: JobSnapshot): Partial<BackgroundTask> | null {
  if (task.jobId !== snap.id || task.status !== "generating") return null;
  if (task.attempt && snap.attempt && snap.attempt < task.attempt) return null;
  const status = snap.status.toLowerCase();
  const finished = ["done", "completed", "succeeded"].includes(status);
  const cancelled = ["cancelled", "canceled"].includes(status);
  const stopped = cancelled || ["timeout", "interrupted", "failed", "error"].includes(status);
  const progress = snap.progress ?? task.progress;
  const common = {
    attempt: snap.attempt ?? task.attempt,
    trace: snap.trace ?? task.trace,
    totalTokens: snap.total_tokens ?? snap.metrics?.provider_tokens?.total_tokens ?? task.totalTokens,
    elapsedMs: snap.elapsed_ms ?? task.elapsedMs,
    cancellationBlocked: snap.cancellation_blocked === true,
    retryable: false,
    resumable: false,
    error: undefined,
  };
  if (!finished && !stopped) {
    return { ...common, progress, stage: snap.stage || "正在提取脉络…" };
  }
  const graphId = snap.persisted_graph_id || snap.result?.id || undefined;
  if (finished && snap.result?.complete !== false && !snap.resumable) {
    return { ...common, status: "done", graphId, progress: 100, stage: "脉络生成完成" };
  }
  if (snap.core_saved && snap.persisted_graph_id) {
    const reason = status === "timeout" ? "后处理超时" : cancelled ? "后处理已取消" : "后处理未完成";
    return {
      ...common, status: "saved", graphId: snap.persisted_graph_id,
      progress: Math.max(90, progress ?? 0), stage: `脉络已保存，${reason}`,
      resumable: snap.resumable === true && !snap.phase_status_unavailable && Boolean(snap.attempt),
    };
  }
  return {
    ...common, status: cancelled ? "cancelled" : "error", progress,
    stage: cancelled ? "已取消" : status === "timeout" ? "任务超时" : "生成未完成",
    error: graphId ? "已有脉络记录，保存状态待核对" : snap.error || undefined,
    retryable: !graphId && snap.retryable !== false,
  };
}

export function resumeGenerationRequest(task: BackgroundTask) {
  if (task.status !== "saved" || !task.resumable || !task.graphId || !task.attempt) return null;
  // The database scopes idempotency keys to a job. Two windows or a lost
  // response must not start two attempts for the same interruption.
  return { graph_id: task.graphId, request_id: `post-save-${task.attempt}` };
}
