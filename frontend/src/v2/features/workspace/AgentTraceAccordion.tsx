import {
  Brain,
  CheckCircle2,
  Compass,
  Cpu,
  Database,
  Globe,
  Sparkles,
} from "lucide-react";
import type {
  AskContextUsage,
  AskReasoningEffort,
  AskTraceStep,
} from "../../../types";
import {
  deriveAgentProgress,
  describeExecutionTraceStep,
  type ExecutionTraceStepKind,
  type ProgressTone,
} from "../../lib/agentProgress";
import {
  formatCompactTokens,
  getReasoningEffortMeta,
  summarizeAskTurnUsage,
  type AskTurnUsageSummary,
} from "../../lib/askTelemetry";
import { cn } from "../../lib/cn";
import { AgentProgressSummary } from "./AgentProgressSummary";

export type AgentTraceAccordionProps = {
  trace: AskTraceStep[];
  reasoning?: string;
  reasoningEffort?: AskReasoningEffort;
  contextUsage?: AskContextUsage | null;
  elapsedMs?: number;
  live?: boolean;
};

function formatDoneStepTokenLabel(
  step: AskTraceStep,
  turnUsage: AskTurnUsageSummary,
): string {
  const stepTokens =
    typeof step.tokens === "number" && Number.isFinite(step.tokens) && step.tokens >= 0
      ? step.tokens
      : null;

  if (step.usage_complete === false) {
    if (stepTokens !== null && stepTokens > 0) {
      return `累计约 ${formatCompactTokens(stepTokens)} tok（估算）`;
    }
    return "用量缺失";
  }

  if (step.usage_complete === true) {
    if (stepTokens !== null && turnUsage.usageStatus === "actual") {
      return `累计 ${formatCompactTokens(stepTokens)} tok（实际）`;
    }
    if (stepTokens !== null && stepTokens > 0) {
      return `累计约 ${formatCompactTokens(stepTokens)} tok（估算）`;
    }
    return "用量缺失";
  }

  if (turnUsage.usageStatus === "actual" && stepTokens !== null) {
    return `累计 ${formatCompactTokens(stepTokens)} tok（实际）`;
  }
  if (stepTokens !== null && stepTokens > 0) {
    return `累计约 ${formatCompactTokens(stepTokens)} tok（估算）`;
  }
  return "用量缺失";
}

function tonePillClass(tone: ProgressTone): string {
  switch (tone) {
    case "ok":
      return "bg-[var(--ok-soft)] text-[var(--ok)]";
    case "warn":
      return "bg-[var(--warn-soft)] text-[var(--warn)]";
    case "danger":
      return "bg-[var(--danger-soft)] text-[var(--danger)]";
    case "accent":
      return "bg-[var(--accent-soft)] text-[var(--accent)]";
    case "neutral":
    default:
      return "bg-[var(--bg-surface)] text-[var(--ink-muted)]";
  }
}

/** Structured Execution Progress, Tool-Call Chain, Turn Usage & Model Reasoning Accordion */
export function AgentTraceAccordion({
  trace,
  reasoning,
  reasoningEffort,
  contextUsage,
  elapsedMs,
  live = false,
}: AgentTraceAccordionProps) {
  const cleanReasoning = (reasoning || "").trim();
  if (trace.length === 0 && !cleanReasoning) return null;

  const secLabel =
    typeof elapsedMs === "number" && elapsedMs > 0
      ? ` · ${(elapsedMs / 1000).toFixed(1)}s`
      : "";
  const effortMeta = reasoningEffort ? getReasoningEffortMeta(reasoningEffort) : null;
  const progress = deriveAgentProgress(trace, { live });
  const reuseLabel = progress.reuseCount > 0 ? ` · 复用 ${progress.reuseCount} 次` : "";
  const turnUsage = summarizeAskTurnUsage({ trace, contextUsage, live });

  const renderStepIcon = (kind: ExecutionTraceStepKind, tone: ProgressTone) => {
    switch (kind) {
      case "agent_plan":
      case "plan":
        return <Compass className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />;
      case "adjustment":
        return (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5"
          >
            <path
              d="M3 11.5L11.5 3M11.5 3H6.5M11.5 3V8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case "recovery":
        return (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="h-3 w-3 text-[var(--warn)] shrink-0 mt-0.5"
          >
            <path
              d="M13 8A5 5 0 1 1 10.6 3.7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M10.8 2.2V4.8H13.4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case "reuse":
        return (
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="h-3 w-3 text-[var(--ink-muted)] shrink-0 mt-0.5"
          >
            <rect
              x="3"
              y="3"
              width="7"
              height="7"
              rx="1.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M6.5 13H11.5C12.3 13 13 12.3 13 11.5V6.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        );
      case "tool":
        return (
          <Database
            className={cn(
              "h-3 w-3 shrink-0 mt-0.5",
              tone === "danger"
                ? "text-[var(--danger)]"
                : tone === "ok"
                  ? "text-[var(--ok)]"
                  : "text-[var(--accent)]",
            )}
          />
        );
      case "web":
        return <Globe className="h-3 w-3 text-[var(--warm)] shrink-0 mt-0.5" />;
      case "reasoning":
        return <Brain className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />;
      case "done":
        return (
          <CheckCircle2
            className={cn(
              "h-3 w-3 shrink-0 mt-0.5",
              progress.persistence.hasUnresolvedFailure
                ? "text-[var(--ink-muted)]"
                : "text-[var(--ok)]",
            )}
          />
        );
      case "llm":
      case "info":
      case "thought":
      default:
        return <Sparkles className="h-3 w-3 text-[var(--ink-muted)] shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className="space-y-2">
      {trace.length > 0 ? (
        <>
          <AgentProgressSummary progress={progress} live={live} />

          <details
            open={live}
            className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
          >
            <summary className="cursor-pointer select-none flex items-center justify-between gap-2 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Cpu className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="truncate tabular-nums">
                  {live ? "执行中" : "执行记录"}（工具调用 {progress.toolCallCount} 次
                  {reuseLabel}
                  {secLabel}）
                </span>
              </span>
            </summary>

            <div
              data-testid="agent-turn-usage"
              className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[var(--bg-surface)]/80 border border-[var(--border-default)] px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)] tabular-nums"
            >
              <span className="inline-flex items-center gap-1">
                <span className="text-[var(--ink-muted)]">模型请求</span>
                <span className="font-medium text-[var(--ink-primary)]">
                  {turnUsage.modelCalls !== null ? `${turnUsage.modelCalls} 次` : "未记录"}
                </span>
              </span>

              <span className="inline-flex items-center gap-1">
                <span className="text-[var(--ink-muted)]">
                  {live ? "当前累计" : "本轮累计"}
                </span>
                {turnUsage.usageStatus === "missing" ? (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-medium text-[var(--ink-muted)]">
                    {live ? "待回传" : turnUsage.usageIncomplete ? "缺失 · 未回传" : "缺失"}
                  </span>
                ) : (
                  <>
                    <span className="font-medium text-[var(--ink-primary)]">
                      {turnUsage.usageStatus === "estimated" ? "约 " : ""}
                      {formatCompactTokens(turnUsage.totalTokens ?? 0)} tok
                    </span>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-medium",
                        turnUsage.usageStatus === "actual"
                          ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                          : "bg-[var(--warn-soft)] text-[var(--warn)]",
                      )}
                    >
                      {turnUsage.usageStatus === "actual"
                        ? "实际"
                        : turnUsage.usageIncomplete
                          ? "估算 · 未完整回传"
                          : "估算"}
                    </span>
                  </>
                )}
              </span>

              {turnUsage.usageStatus === "actual" &&
              turnUsage.promptTokens !== null &&
              turnUsage.completionTokens !== null &&
              (turnUsage.promptTokens > 0 || turnUsage.completionTokens > 0) ? (
                <span className="text-[10px] text-[var(--ink-muted)]">
                  输入 {formatCompactTokens(turnUsage.promptTokens)} / 输出{" "}
                  {formatCompactTokens(turnUsage.completionTokens)}
                  {turnUsage.reasoningTokens !== null && turnUsage.reasoningTokens > 0
                    ? `（含思考 ${formatCompactTokens(turnUsage.reasoningTokens)}）`
                    : ""}
                </span>
              ) : null}

              {turnUsage.contextTokens !== null ? (
                <span className="inline-flex items-center gap-1">
                  <span className="text-[var(--ink-muted)]">窗口占用</span>
                  <span className="text-[var(--ink-primary)]">
                    {turnUsage.usageStatus === "estimated" ? "约 " : ""}
                    {formatCompactTokens(turnUsage.contextTokens)}
                    {turnUsage.contextWindow !== null
                      ? ` / ${formatCompactTokens(turnUsage.contextWindow)}`
                      : ""}{" "}
                    tok
                  </span>
                </span>
              ) : null}
            </div>

            <ol className="mt-2.5 space-y-2 pl-2.5 border-l border-[var(--border-default)]">
              {trace.map((step, idx) => {
                const view = describeExecutionTraceStep(step, idx);
                const timingMs =
                  typeof step.duration_ms === "number" && step.duration_ms > 0
                    ? step.duration_ms
                    : typeof step.ms === "number" && step.ms > 0
                      ? step.ms
                      : null;
                const stepTokenLabel = view.isDoneStep
                  ? formatDoneStepTokenLabel(step, turnUsage)
                  : typeof step.tokens === "number" &&
                      Number.isFinite(step.tokens) &&
                      step.tokens > 0
                    ? `${turnUsage.usageStatus === "estimated" ? "约 " : ""}${formatCompactTokens(step.tokens)} tok`
                    : null;

                return (
                  <li key={idx} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5 min-w-0">
                        {renderStepIcon(view.kind, view.statusTone)}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
                                view.kind === "recovery"
                                  ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                                  : view.kind === "adjustment" || view.kind === "agent_plan"
                                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                    : "bg-[var(--bg-surface)] text-[var(--ink-muted)]",
                              )}
                            >
                              {view.badge}
                            </span>

                            {view.versionLabel ? (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] font-medium text-[var(--ink-secondary)] shrink-0 tabular-nums">
                                {view.versionLabel}
                              </span>
                            ) : null}

                            {view.planCountsLabel ? (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] text-[var(--ink-muted)] shrink-0 tabular-nums">
                                {view.planCountsLabel}
                              </span>
                            ) : null}

                            {view.statusLabel ? (
                              <span
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
                                  tonePillClass(view.statusTone),
                                )}
                              >
                                {view.statusLabel}
                              </span>
                            ) : null}

                            {view.areas.map((area) => (
                              <span
                                key={area}
                                className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[10px] text-[var(--ink-secondary)] shrink-0"
                              >
                                {area}
                              </span>
                            ))}

                            <span className="font-medium text-[var(--ink-primary)] break-words">
                              {view.title}
                            </span>
                          </div>

                          {view.secondaryText ? (
                            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] break-words">
                              {view.secondaryText}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-[10px] text-[var(--ink-muted)]">
                        {stepTokenLabel ? <span>{stepTokenLabel}</span> : null}
                        {timingMs !== null ? <span>{(timingMs / 1000).toFixed(1)}s</span> : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </details>
        </>
      ) : null}

      {cleanReasoning ? (
        <details
          open={live}
          className="rounded-xl bg-[var(--accent-soft)] border border-[var(--border-default)] px-3 py-2 text-xs"
        >
          <summary className="cursor-pointer select-none flex items-center justify-between gap-2 font-medium text-[var(--ink-primary)]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Brain
                className={cn(
                  "h-3.5 w-3.5 text-[var(--accent)] shrink-0",
                  live && "animate-pulse",
                )}
              />
              <span>{live ? "模型思考中…" : "模型思考链"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
              {effortMeta ? (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-surface)] text-[10px]">
                  {effortMeta.label}
                </span>
              ) : null}
              <span>{cleanReasoning.length} 字</span>
            </span>
          </summary>
          <div className="mt-2 pl-2.5 border-l-2 border-[var(--accent)] text-xs leading-relaxed text-[var(--ink-secondary)] whitespace-pre-wrap max-h-64 overflow-y-auto">
            {cleanReasoning}
          </div>
        </details>
      ) : null}
    </div>
  );
}
