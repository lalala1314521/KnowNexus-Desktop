import { Compass, Database } from "lucide-react";
import type {
  AgentProgressSummaryData,
  AgentWriteRecord,
  PlanStepStatus,
} from "../../lib/agentProgress";
import { cn } from "../../lib/cn";

export type AgentProgressSummaryProps = {
  progress: AgentProgressSummaryData;
  live?: boolean;
};

const MAX_VISIBLE_WRITE_SUMMARIES = 4;

function PlanStepGlyph({ status, live }: { status: PlanStepStatus; live: boolean }) {
  if (status === "completed") {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="h-3.5 w-3.5 text-[var(--ok)] shrink-0 mt-0.5"
      >
        <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M5.2 8.1L7.1 10L10.8 6.1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (status === "in_progress") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "h-3.5 w-3.5 shrink-0 mt-0.5 inline-flex items-center justify-center",
          live && "animate-pulse",
        )}
      >
        <span className="h-2.5 w-2.5 rounded-full border-2 border-[var(--accent)] bg-[var(--accent-soft)]" />
      </span>
    );
  }
  if (status === "skipped") {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0 mt-0.5"
      >
        <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 2" />
        <path d="M5.5 8H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0 mt-0.5"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function planStatusMeta(status: PlanStepStatus): { label: string; className: string } {
  switch (status) {
    case "completed":
      return {
        label: "已完成",
        className: "bg-[var(--ok-soft)] text-[var(--ok)]",
      };
    case "in_progress":
      return {
        label: "进行中",
        className: "bg-[var(--accent-soft)] text-[var(--accent)]",
      };
    case "skipped":
      return {
        label: "已跳过",
        className: "bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
      };
    case "pending":
    default:
      return {
        label: "待执行",
        className: "bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
      };
  }
}

function writeRecordTag(status: AgentWriteRecord["status"]): {
  label: string;
  className: string;
} {
  switch (status) {
    case "committed":
      return {
        label: "已保存",
        className: "bg-[var(--ok-soft)] text-[var(--ok)]",
      };
    case "undone":
      return {
        label: "已撤销",
        className: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
      };
    case "unchanged":
      return {
        label: "无需变更",
        className: "bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
      };
    case "failed":
    default:
      return {
        label: "未提交",
        className: "bg-[var(--danger-soft)] text-[var(--danger)]",
      };
  }
}

/**
 * Always-visible execution progress summary rendered outside the collapsible
 * trace details so long-task plan progress, blockages, adjustments, and real
 * cross-area backend commits stay readable in both live and collapsed history views.
 */
export function AgentProgressSummary({
  progress,
  live = false,
}: AgentProgressSummaryProps) {
  if (!progress.shouldShowSummary) return null;

  const { plan, adjustments, recoveries, blockage, persistence } = progress;
  const showPersistence = plan !== null || persistence.hasWriteActivity;

  const visibleWriteRecords: AgentWriteRecord[] = [
    ...persistence.committedSteps,
    ...persistence.undoneSteps,
    ...persistence.unchangedSteps,
    ...persistence.unresolvedFailedSteps,
  ];
  const shownWriteRecords = visibleWriteRecords.slice(0, MAX_VISIBLE_WRITE_SUMMARIES);
  const hiddenWriteCount = Math.max(0, visibleWriteRecords.length - shownWriteRecords.length);

  return (
    <section
      data-testid="agent-progress-summary"
      aria-label="执行进度摘要"
      className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] px-3 py-2.5 text-xs text-[var(--ink-secondary)] space-y-2"
    >
      {plan ? (
        <div data-testid="agent-plan-progress" className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Compass className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span className="font-medium text-[var(--ink-primary)]">模型计划</span>
              {plan.version !== null ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium tabular-nums">
                  第 {plan.version} 版
                </span>
              ) : plan.revisionCount > 1 ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium tabular-nums">
                  已更新 {plan.revisionCount} 次
                </span>
              ) : null}
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] text-[var(--ink-muted)]">
                按模型报告
              </span>
            </div>

            <span className="text-[11px] font-medium text-[var(--ink-secondary)] tabular-nums shrink-0">
              {plan.total > 0 ? (
                <>
                  步骤 {plan.completed}/{plan.total}
                  {plan.skipped > 0 ? ` · 跳过 ${plan.skipped}` : ""}
                </>
              ) : (
                "暂无步骤"
              )}
            </span>
          </div>

          {plan.activeStep ? (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-primary)] min-w-0">
              <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium shrink-0">
                {live ? "当前步骤" : "最后进度"}
              </span>
              <span className="truncate font-medium">
                {plan.activeStep.title}
                {plan.inProgress > 1 ? ` 等 ${plan.inProgress} 项` : ""}
              </span>
            </div>
          ) : plan.allModelStepsResolved ? (
            <p className="text-[11px] text-[var(--ink-muted)]">
              模型已标记全部步骤结束，实际变更请查看下方的保存结果。
            </p>
          ) : !live && plan.pending > 0 ? (
            <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
              还有 {plan.pending} 项未标记完成
            </p>
          ) : null}

          {plan.latestNote &&
          !(
            plan.latestNote === "执行计划" &&
            (plan.version === null || plan.version === 1) &&
            plan.revisionCount === 1
          ) ? (
            <p className="text-[11px] text-[var(--ink-muted)] break-words">
              {(plan.version !== null && plan.version > 1) || plan.revisionCount > 1
                ? "调整说明："
                : "计划说明："}
              {plan.latestNote}
            </p>
          ) : null}

          {plan.steps.length > 0 ? (
            <ol
              data-testid="agent-plan-steps"
              className="space-y-1 rounded-lg bg-[var(--bg-surface)]/80 border border-[var(--border-default)] px-2.5 py-2"
            >
              {plan.steps.map((step, idx) => {
                const badge = planStatusMeta(step.status);
                return (
                  <li key={idx} className="flex items-start gap-1.5 text-[11px] leading-snug">
                    <PlanStepGlyph status={step.status} live={live} />
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
                        badge.className,
                      )}
                    >
                      {!live && step.status === "in_progress" ? "未确认完成" : badge.label}
                    </span>
                    <span
                      className={cn(
                        "break-words min-w-0",
                        step.status === "in_progress"
                          ? "font-medium text-[var(--ink-primary)]"
                          : step.status === "completed"
                            ? "text-[var(--ink-primary)]"
                            : step.status === "skipped"
                              ? "text-[var(--ink-muted)] line-through"
                              : "text-[var(--ink-secondary)]",
                      )}
                    >
                      {step.title}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>
      ) : null}

      {blockage ? (
        <div
          data-testid="agent-progress-blockage"
          role={blockage.severity === "danger" ? "alert" : "status"}
          className={cn(
            "flex flex-wrap items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px]",
            blockage.severity === "danger"
              ? "bg-[var(--danger-soft)] border-[var(--border-default)] text-[var(--danger)]"
              : "bg-[var(--warn-soft)] border-[var(--border-default)] text-[var(--warn)]",
          )}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 mt-0.5"
          >
            <path
              d="M8 2.2L14.2 13H1.8L8 2.2Z"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path d="M8 6.1V9.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="11.2" r="0.7" fill="currentColor" />
          </svg>
          <span className="font-medium shrink-0">
            {blockage.kind === "failed" ? "执行遇阻" : "遇到问题"}
          </span>
          {blockage.areas.length > 0 ? (
            <span className="inline-flex flex-wrap items-center gap-1">
              {blockage.areas.map((area) => (
                <span
                  key={area}
                  className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] font-medium"
                >
                  {area}
                </span>
              ))}
            </span>
          ) : null}
          <span className="break-words min-w-0 text-[var(--ink-primary)]">{blockage.text}</span>
        </div>
      ) : recoveries.length > 0 ? (
        <div
          data-testid="agent-progress-recovery-note"
          className="flex flex-wrap items-start gap-1.5 rounded-lg bg-[var(--warn-soft)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]"
        >
          <span className="font-medium text-[var(--warn)] shrink-0 tabular-nums">
            遇到问题 {recoveries.length} 次
          </span>
          <span className="break-words min-w-0">{recoveries[recoveries.length - 1]}</span>
        </div>
      ) : null}

      {adjustments.length > 0 ? (
        <div
          data-testid="agent-progress-adjustment"
          className="flex flex-wrap items-start gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]"
        >
          <span className="font-medium text-[var(--accent)] shrink-0 tabular-nums">
            {adjustments.length > 1 ? `要求已调整（${adjustments.length}）` : "要求已调整"}
          </span>
          <span className="break-words min-w-0 text-[var(--ink-primary)]">
            {adjustments[adjustments.length - 1]}
          </span>
        </div>
      ) : null}

      {showPersistence ? (
        <div
          data-testid="agent-persistence-summary"
          className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-2 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Database className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
              <span className="font-medium text-[var(--ink-primary)]">保存结果</span>

              {persistence.state === "committed" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--ok)] text-[10px] font-medium tabular-nums">
                  已保存 {persistence.committedSteps.length} 组
                </span>
              ) : persistence.state === "partial_commit" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn)] text-[10px] font-medium tabular-nums">
                  部分保存（已保存 {persistence.committedSteps.length} 组，存在未提交项）
                </span>
              ) : persistence.state === "undone" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[10px] font-medium tabular-nums">
                  已撤销 {persistence.undoneSteps.length} 组
                </span>
              ) : persistence.state === "failed" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--danger-soft)] text-[var(--danger)] text-[10px] font-medium">
                  保存失败
                </span>
              ) : persistence.state === "unchanged" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[10px] font-medium">
                  无需变更
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] text-[10px] font-medium">
                  {live ? "暂未保存变更" : "没有保存变更"}
                </span>
              )}

              {persistence.hasRealCommit && persistence.hasRealUndo ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[10px] font-medium tabular-nums">
                  已撤销 {persistence.undoneSteps.length} 组
                </span>
              ) : null}

              {persistence.hasUnchanged && persistence.state !== "unchanged" ? (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] text-[10px] tabular-nums">
                  无需变更 {persistence.unchangedSteps.length} 项
                </span>
              ) : null}
            </div>

            {persistence.state === "read_only" && persistence.readStepsCount > 0 ? (
              <span className="text-[10px] text-[var(--ink-muted)] tabular-nums shrink-0">
                仅只读查阅 {persistence.readStepsCount} 次
              </span>
            ) : null}
          </div>

          {persistence.committedAreas.length > 0 ? (
            <div
              data-testid="agent-committed-areas"
              className="flex flex-wrap items-center gap-1"
            >
              <span className="text-[10px] text-[var(--ink-muted)]">已保存到</span>
              {persistence.committedAreas.map((area) => (
                <span
                  key={area}
                  className="px-1.5 py-0.5 rounded-md bg-[var(--ok-soft)] text-[var(--ok)] text-[10px] font-medium"
                >
                  {area}
                </span>
              ))}
            </div>
          ) : null}

          {persistence.undoneAreas.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-[var(--ink-muted)]">已撤销工作区</span>
              {persistence.undoneAreas.map((area) => (
                <span
                  key={area}
                  className="px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[10px] font-medium"
                >
                  {area}
                </span>
              ))}
            </div>
          ) : null}

          {persistence.unchangedAreas.length > 0 &&
          persistence.committedAreas.length === 0 &&
          persistence.failedAreas.length === 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-[var(--ink-muted)]">核对工作区</span>
              {persistence.unchangedAreas.map((area) => (
                <span
                  key={area}
                  className="px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[10px] font-medium"
                >
                  {area}
                </span>
              ))}
            </div>
          ) : null}

          {persistence.failedAreas.length > 0 ? (
            <div
              data-testid="agent-failed-areas"
              className="flex flex-wrap items-center gap-1"
            >
              <span className="text-[10px] text-[var(--ink-muted)]">未提交工作区</span>
              {persistence.failedAreas.map((area) => (
                <span
                  key={area}
                  className="px-1.5 py-0.5 rounded-md bg-[var(--danger-soft)] text-[var(--danger)] text-[10px] font-medium"
                >
                  {area}
                </span>
              ))}
            </div>
          ) : null}

          {shownWriteRecords.length > 0 ? (
            <ul className="space-y-1 pt-0.5">
              {shownWriteRecords.map((rec, idx) => {
                const tag = writeRecordTag(rec.status);
                return (
                  <li key={idx} className="flex items-start gap-1.5 text-[11px] leading-snug">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
                        tag.className,
                      )}
                    >
                      {tag.label}
                    </span>
                    <span className="break-words min-w-0 text-[var(--ink-primary)]">
                      {rec.summary}
                    </span>
                  </li>
                );
              })}
              {hiddenWriteCount > 0 ? (
                <li className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                  其余 {hiddenWriteCount} 项见下方执行记录
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
