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
  describeTraceStep,
  formatCompactTokens,
  getReasoningEffortMeta,
  summarizeAskTurnUsage,
  type AskTurnUsageSummary,
} from "../../lib/askTelemetry";
import { cn } from "../../lib/cn";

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

/** Structured Tool-Call Chain, Turn Model Usage Summary & Model Reasoning Chain Accordion */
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
  const toolStepsCount = trace.filter(
    (s) => s.type === "tool" || s.type === "tool_result",
  ).length;
  const turnUsage = summarizeAskTurnUsage({ trace, contextUsage, live });

  const renderStepIcon = (kind: ReturnType<typeof describeTraceStep>["kind"]) => {
    switch (kind) {
      case "plan":
        return <Compass className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />;
      case "tool":
        return <Database className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />;
      case "web":
        return <Globe className="h-3 w-3 text-[var(--warm)] shrink-0 mt-0.5" />;
      case "reasoning":
        return <Brain className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />;
      case "done":
        return <CheckCircle2 className="h-3 w-3 text-[var(--ok)] shrink-0 mt-0.5" />;
      case "thought":
      default:
        return <Sparkles className="h-3 w-3 text-[var(--ink-muted)] shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className="space-y-2">
      {trace.length > 0 ? (
        <details
          open={live}
          className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
        >
          <summary className="cursor-pointer select-none flex items-center justify-between gap-2 font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Cpu className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">
                {live ? "执行中" : "执行记录"}（工具调用 {toolStepsCount} 次{secLabel}）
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
              const meta = describeTraceStep(step);
              const items = Array.isArray(step.items) ? step.items.filter(Boolean) : [];
              const rawToolId = (step.tool_name || step.tool || "").trim();
              const visibleDetail =
                typeof step.detail === "string" &&
                step.detail.trim() &&
                step.detail.trim() !== rawToolId
                  ? step.detail.trim()
                  : "";
              const queries = Array.isArray(step.tool_args?.queries)
                ? (step.tool_args.queries as unknown[]).filter(
                    (q): q is string => typeof q === "string" && q.trim().length > 0,
                  )
                : typeof step.tool_args?.query === "string" && step.tool_args.query.trim()
                  ? [step.tool_args.query.trim()]
                  : typeof step.tool_args?.q === "string" && step.tool_args.q.trim()
                    ? [step.tool_args.q.trim()]
                    : [];
              const timingMs =
                typeof step.duration_ms === "number" && step.duration_ms > 0
                  ? step.duration_ms
                  : typeof step.ms === "number" && step.ms > 0
                    ? step.ms
                    : null;
              const isDoneStep =
                typeof step.type === "string" && step.type.trim().toLowerCase() === "done";
              const stepTokenLabel = isDoneStep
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
                      {renderStepIcon(meta.kind)}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
                            {meta.badge}
                          </span>
                          <span className="font-medium text-[var(--ink-primary)] break-words">
                            {step.text || step.type || `步骤 ${idx + 1}`}
                          </span>
                        </div>
                        {visibleDetail && items.length === 0 ? (
                          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] break-words">
                            {visibleDetail}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-[10px] text-[var(--ink-muted)]">
                      {stepTokenLabel ? <span>{stepTokenLabel}</span> : null}
                      {timingMs !== null ? <span>{(timingMs / 1000).toFixed(1)}s</span> : null}
                    </div>
                  </div>

                  {queries.length > 0 && meta.kind !== "plan" ? (
                    <div className="pl-4 flex flex-wrap items-center gap-1">
                      <span className="text-[10px] text-[var(--ink-muted)]">查询词：</span>
                      {queries.slice(0, 3).map((q, qIdx) => (
                        <span
                          key={qIdx}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[10px] text-[var(--ink-secondary)] max-w-44 truncate"
                          title={q}
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {items.length > 0 ? (
                    <div className="pl-4 flex flex-wrap gap-1">
                      {items.slice(0, 6).map((item, iIdx) => (
                        <span
                          key={iIdx}
                          className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] text-[10px] text-[var(--ink-secondary)] max-w-44 truncate"
                          title={item}
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </details>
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
