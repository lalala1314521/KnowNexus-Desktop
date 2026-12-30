import type { AskContextUsage, AskReasoningEffort, AskTraceStep } from "../../types";

export const MAX_ASK_AMENDMENTS = 8;
export const MAX_ASK_AMENDMENT_LENGTH = 2000;

export function normalizeAskAmendments(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    out.push(trimmed.slice(0, MAX_ASK_AMENDMENT_LENGTH));
    if (out.length >= MAX_ASK_AMENDMENTS) break;
  }
  return out;
}

export type ReasoningEffortMeta = {
  value: AskReasoningEffort;
  label: string;
  shortLabel: string;
  description: string;
};

export const REASONING_EFFORT_OPTIONS: ReadonlyArray<ReasoningEffortMeta> = [
  {
    value: "off",
    label: "关闭思考",
    shortLabel: "直答",
    description: "尽量直接作答，响应最快",
  },
  {
    value: "low",
    label: "轻度思考",
    shortLabel: "轻度",
    description: "简要分析后作答，适合事实查阅与释义",
  },
  {
    value: "medium",
    label: "标准思考",
    shortLabel: "标准",
    description: "平衡工具查阅与分析深度（推荐）",
  },
  {
    value: "high",
    label: "深度思考",
    shortLabel: "深度",
    description: "允许更深入的分析与多步查阅",
  },
];

export function getReasoningEffortMeta(effort: AskReasoningEffort | string | undefined): ReasoningEffortMeta {
  return (
    REASONING_EFFORT_OPTIONS.find((item) => item.value === effort) ?? REASONING_EFFORT_OPTIONS[2]
  );
}

export function inferContextWindowTokens(provider?: string | null, model?: string | null): number {
  const lower = (model || "").trim().toLowerCase();
  const prov = (provider || "").trim().toLowerCase();
  if (lower.includes("gemini")) return 1_000_000;
  if (lower.includes("claude") || prov === "anthropic_compatible") return 200_000;
  if (lower.includes("kimi-k2") || lower.includes("kimi-k3") || lower.includes("moonshot-v1-128k")) {
    return 128_000;
  }
  if (lower.includes("moonshot-v1-32k")) return 32_000;
  if (lower.includes("moonshot-v1-8k")) return 8_192;
  if (/^(o1|o3|o4|gpt-5)/.test(lower)) return 200_000;
  if (lower.includes("gpt-4.1")) return 1_000_000;
  if (lower.includes("gpt-4o") || lower.includes("gpt-4-turbo")) return 128_000;
  if (lower.includes("deepseek") || prov === "deepseek") {
    return lower.includes("reasoner") || lower.includes("r1") ? 64_000 : 128_000;
  }
  return 128_000;
}

export function estimateClientTokens(text: string): number {
  const clean = (text || "").trim();
  if (!clean) return 0;
  return Math.max(1, Math.round(clean.length / 1.5));
}

export function formatCompactTokens(tokens: number): string {
  const n = Math.max(0, Math.round(tokens));
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}k`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export type AskUsageStatus = "actual" | "estimated" | "missing";

export type AskModelCallsSource = "done" | "context_usage" | "trace_llm" | "missing";

export type AskTurnUsageSummary = {
  modelCalls: number | null;
  modelCallsSource: AskModelCallsSource;
  totalTokens: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  reasoningTokens: number | null;
  contextTokens: number | null;
  contextWindow: number | null;
  usageStatus: AskUsageStatus;
  usageIncomplete: boolean;
  live: boolean;
};

function finiteNonNegative(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function finitePositive(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function finiteNonNegativeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.floor(value);
}

function findDoneTraceStep(trace?: ReadonlyArray<AskTraceStep> | null): AskTraceStep | null {
  if (!Array.isArray(trace)) return null;
  let found: AskTraceStep | null = null;
  for (const step of trace) {
    if (!step || typeof step !== "object") continue;
    if (typeof step.type === "string" && step.type.trim().toLowerCase() === "done") {
      found = step;
    }
  }
  return found;
}

export function summarizeAskTurnUsage(input: {
  trace?: ReadonlyArray<AskTraceStep> | null;
  contextUsage?: AskContextUsage | null;
  live?: boolean;
}): AskTurnUsageSummary {
  const safeTrace = Array.isArray(input.trace) ? input.trace : [];
  const usage = input.contextUsage ?? null;
  const live = Boolean(input.live);

  let doneStep: AskTraceStep | null = null;
  let llmStepCount = 0;
  for (const step of safeTrace) {
    if (!step || typeof step !== "object") continue;
    const stepType = typeof step.type === "string" ? step.type.trim().toLowerCase() : "";
    if (stepType === "llm") llmStepCount += 1;
    if (stepType === "done") doneStep = step;
  }

  const doneModelCalls = finiteNonNegativeInt(doneStep?.model_calls);
  const usageModelCalls = finiteNonNegativeInt(usage?.model_calls);
  let modelCalls: number | null = null;
  let modelCallsSource: AskModelCallsSource = "missing";
  if (doneModelCalls !== null) {
    modelCalls = doneModelCalls;
    modelCallsSource = "done";
  } else if (usageModelCalls !== null) {
    modelCalls = usageModelCalls;
    modelCallsSource = "context_usage";
  } else if (llmStepCount > 0) {
    modelCalls = llmStepCount;
    modelCallsSource = "trace_llm";
  }

  const doneUsageComplete =
    typeof doneStep?.usage_complete === "boolean" ? doneStep.usage_complete : undefined;
  const doneTokens = finiteNonNegative(doneStep?.tokens);
  const usageTotalTokens = finiteNonNegative(usage?.total_tokens);
  const usagePromptTokens = finiteNonNegative(usage?.prompt_tokens);
  const usageCompletionTokens = finiteNonNegative(usage?.completion_tokens);
  const usageReasoningTokens = finiteNonNegative(usage?.reasoning_tokens);
  const usageContextTokens = finiteNonNegative(usage?.context_tokens);
  const usageContextWindow = finitePositive(usage?.context_window);
  const usageEstimated = typeof usage?.estimated === "boolean" ? usage.estimated : undefined;
  const summedUsageTokens =
    usagePromptTokens !== null && usageCompletionTokens !== null
      ? usagePromptTokens + usageCompletionTokens
      : null;

  let totalTokens: number | null = null;
  let usageStatus: AskUsageStatus = "missing";
  let usageIncomplete = false;

  if (doneUsageComplete === false) {
    usageIncomplete = true;
    const candidate =
      doneTokens !== null && doneTokens > 0
        ? doneTokens
        : usageTotalTokens !== null && usageTotalTokens > 0
          ? usageTotalTokens
          : summedUsageTokens !== null && summedUsageTokens > 0
            ? summedUsageTokens
            : null;
    if (candidate !== null) {
      totalTokens = candidate;
      usageStatus = "estimated";
    } else {
      totalTokens = null;
      usageStatus = "missing";
    }
  } else if (doneUsageComplete === true) {
    const candidate = doneTokens ?? usageTotalTokens ?? summedUsageTokens;
    if (candidate === null) {
      totalTokens = null;
      usageStatus = "missing";
    } else if (usageEstimated === true) {
      totalTokens = candidate;
      usageStatus = candidate > 0 ? "estimated" : "missing";
    } else {
      totalTokens = candidate;
      usageStatus = "actual";
    }
  } else {
    // Legacy message or live turn without done.usage_complete.
    const positiveDone = doneTokens !== null && doneTokens > 0 ? doneTokens : null;
    const positiveUsage = usageTotalTokens !== null && usageTotalTokens > 0 ? usageTotalTokens : null;
    const positiveSum = summedUsageTokens !== null && summedUsageTokens > 0 ? summedUsageTokens : null;
    if (usageEstimated === false) {
      const zeroConfirmed =
        (doneTokens === 0 || usageTotalTokens === 0 || summedUsageTokens === 0) &&
        (modelCalls === null || modelCalls === 0);
      const candidate = positiveDone ?? positiveUsage ?? positiveSum ?? (zeroConfirmed ? 0 : null);
      if (candidate !== null) {
        totalTokens = candidate;
        usageStatus = "actual";
      }
    } else {
      const candidate = positiveDone ?? positiveUsage ?? positiveSum;
      if (candidate !== null) {
        totalTokens = candidate;
        usageStatus = "estimated";
      }
    }
  }

  const hasValidUsageNumbers = usageStatus !== "missing";
  const contextTokens =
    hasValidUsageNumbers && usageContextTokens !== null && (usageContextTokens > 0 || totalTokens === 0)
      ? usageContextTokens
      : null;

  return {
    modelCalls,
    modelCallsSource,
    totalTokens,
    promptTokens: hasValidUsageNumbers ? usagePromptTokens : null,
    completionTokens: hasValidUsageNumbers ? usageCompletionTokens : null,
    reasoningTokens: hasValidUsageNumbers ? usageReasoningTokens : null,
    contextTokens,
    contextWindow: usageContextWindow,
    usageStatus,
    usageIncomplete,
    live,
  };
}

export type SessionContextSummary = {
  modelLabel: string;
  provider: string;
  contextWindow: number;
  usedTokens: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  usagePct: number;
  level: "ok" | "warn" | "high";
  estimated: boolean;
  contextUsageStatus: AskUsageStatus;
  latestTurnTotalTokens: number | null;
  latestTurnModelCalls: number | null;
  latestTurnUsageStatus: AskUsageStatus;
  latestTurnUsageIncomplete: boolean;
  sessionTotalTokens: number | null;
  sessionModelCalls: number | null;
  sessionUsageStatus: AskUsageStatus;
  sessionTurnCount: number;
  sessionMissingUsageTurns: number;
  historyTurns: number;
  retrievedSources: number;
  systemTokens: number;
  historyTokens: number;
  evidenceTokens: number;
  questionTokens: number;
};

export function computeSessionContextSummary(input: {
  turns: ReadonlyArray<{
    role: "user" | "assistant";
    text?: string | null;
    contextUsage?: AskContextUsage | null;
    trace?: ReadonlyArray<AskTraceStep> | null;
  }>;
  draft?: string | null;
  liveContextUsage?: AskContextUsage | null;
  liveTrace?: ReadonlyArray<AskTraceStep> | null;
  activeModel?: { label?: string; model?: string; provider?: string } | null;
}): SessionContextSummary {
  const { turns, draft, liveContextUsage, liveTrace, activeModel } = input;
  const safeTurns = Array.isArray(turns) ? turns : [];
  const hasLiveTurn =
    Boolean(liveContextUsage) || (Array.isArray(liveTrace) && liveTrace.length > 0);

  // Aggregate per-turn cumulative model usage across the continuous session.
  const assistantSummaries: AskTurnUsageSummary[] = [];
  for (const turn of safeTurns) {
    if (turn?.role === "assistant") {
      assistantSummaries.push(
        summarizeAskTurnUsage({
          trace: turn.trace,
          contextUsage: turn.contextUsage,
          live: false,
        }),
      );
    }
  }
  const liveTurnSummary = hasLiveTurn
    ? summarizeAskTurnUsage({
        trace: liveTrace,
        contextUsage: liveContextUsage,
        live: true,
      })
    : null;
  if (liveTurnSummary) {
    assistantSummaries.push(liveTurnSummary);
  }

  const latestTurnSummary =
    assistantSummaries.length > 0 ? assistantSummaries[assistantSummaries.length - 1] : null;
  const sessionTurnCount = assistantSummaries.length;

  let sessionTokenSum = 0;
  let sessionMeasuredTurns = 0;
  let sessionMissingUsageTurns = 0;
  let sessionHasEstimated = false;
  let sessionCallSum = 0;
  let allTurnsHaveModelCalls = sessionTurnCount > 0;

  for (const item of assistantSummaries) {
    if (item.usageStatus === "missing" || item.totalTokens === null) {
      sessionMissingUsageTurns += 1;
    } else {
      sessionTokenSum += item.totalTokens;
      sessionMeasuredTurns += 1;
      if (item.usageStatus === "estimated") {
        sessionHasEstimated = true;
      }
    }
    if (item.modelCalls !== null) {
      sessionCallSum += item.modelCalls;
    } else {
      allTurnsHaveModelCalls = false;
    }
  }

  const sessionTotalTokens = sessionMeasuredTurns > 0 ? sessionTokenSum : null;
  const sessionUsageStatus: AskUsageStatus =
    sessionMeasuredTurns === 0
      ? "missing"
      : !sessionHasEstimated && sessionMissingUsageTurns === 0
        ? "actual"
        : "estimated";
  const sessionModelCalls = allTurnsHaveModelCalls ? sessionCallSum : null;

  const turnAggregates = {
    latestTurnTotalTokens: latestTurnSummary?.totalTokens ?? null,
    latestTurnModelCalls: latestTurnSummary?.modelCalls ?? null,
    latestTurnUsageStatus: latestTurnSummary?.usageStatus ?? ("missing" as AskUsageStatus),
    latestTurnUsageIncomplete: latestTurnSummary?.usageIncomplete ?? false,
    sessionTotalTokens,
    sessionModelCalls,
    sessionUsageStatus,
    sessionTurnCount,
    sessionMissingUsageTurns,
  };

  let latestUsage: AskContextUsage | null = null;
  let latestUsageTrace: ReadonlyArray<AskTraceStep> | null | undefined = undefined;
  let latestUsageTurnIndex = -1;

  const hasUsableContextTokens = (
    u: AskContextUsage | null | undefined,
    trace?: ReadonlyArray<AskTraceStep> | null,
  ): boolean => {
    if (!u) return false;
    const base = finiteNonNegative(u.context_tokens) ?? finiteNonNegative(u.total_tokens);
    if (base === null) return false;
    const doneStep = findDoneTraceStep(trace);
    if (doneStep?.usage_complete === false && base === 0) return false;
    return true;
  };

  if (hasUsableContextTokens(liveContextUsage, liveTrace)) {
    latestUsage = liveContextUsage ?? null;
    latestUsageTrace = liveTrace;
    latestUsageTurnIndex = safeTurns.length;
  } else {
    for (let i = safeTurns.length - 1; i >= 0; i -= 1) {
      const turn = safeTurns[i];
      if (hasUsableContextTokens(turn?.contextUsage, turn?.trace)) {
        latestUsage = turn.contextUsage ?? null;
        latestUsageTrace = turn.trace;
        latestUsageTurnIndex = i;
        break;
      }
    }
  }

  const draftTokens = estimateClientTokens(typeof draft === "string" ? draft : "");
  if (latestUsage) {
    const contextWindow = Math.max(
      1024,
      finitePositive(latestUsage.context_window) ??
        inferContextWindowTokens(latestUsage.provider, latestUsage.model),
    );
    const baseContextTokens =
      finiteNonNegative(latestUsage.context_tokens) ??
      finiteNonNegative(latestUsage.total_tokens) ??
      0;

    let trailingTurnsTokens = 0;
    let hasTrailingTurns = false;
    if (latestUsageTurnIndex >= 0 && latestUsageTurnIndex < safeTurns.length - 1) {
      hasTrailingTurns = true;
      for (let i = latestUsageTurnIndex + 1; i < safeTurns.length; i += 1) {
        trailingTurnsTokens += estimateClientTokens(
          typeof safeTurns[i]?.text === "string" ? safeTurns[i].text ?? "" : "",
        );
      }
    }

    const usedTokens = Math.max(0, baseContextTokens + trailingTurnsTokens + draftTokens);
    const usagePct = Math.min(100, (usedTokens / contextWindow) * 100);
    const doneStep = findDoneTraceStep(latestUsageTrace);
    const doneUsageComplete =
      typeof doneStep?.usage_complete === "boolean" ? doneStep.usage_complete : undefined;

    let contextEstimated: boolean;
    if (hasTrailingTurns || doneUsageComplete === false) {
      contextEstimated = true;
    } else if (typeof latestUsage.estimated === "boolean") {
      contextEstimated = latestUsage.estimated;
    } else if (doneUsageComplete === true) {
      contextEstimated = false;
    } else {
      contextEstimated = true;
    }

    return {
      modelLabel: latestUsage.model || activeModel?.model || activeModel?.label || "默认模型",
      provider: latestUsage.provider || activeModel?.provider || "unknown",
      contextWindow,
      usedTokens,
      promptTokens: finiteNonNegative(latestUsage.prompt_tokens) ?? 0,
      completionTokens: finiteNonNegative(latestUsage.completion_tokens) ?? 0,
      reasoningTokens: finiteNonNegative(latestUsage.reasoning_tokens) ?? 0,
      usagePct,
      level: usagePct >= 80 ? "high" : usagePct >= 55 ? "warn" : "ok",
      estimated: contextEstimated,
      contextUsageStatus: contextEstimated ? "estimated" : "actual",
      ...turnAggregates,
      historyTurns: latestUsage.breakdown?.history_turns ?? Math.floor(safeTurns.length / 2),
      retrievedSources: latestUsage.breakdown?.retrieved_sources ?? 0,
      systemTokens: latestUsage.breakdown?.system_tokens ?? 0,
      historyTokens: latestUsage.breakdown?.history_tokens ?? 0,
      evidenceTokens: latestUsage.breakdown?.evidence_tokens ?? 0,
      questionTokens: (latestUsage.breakdown?.question_tokens ?? 0) + draftTokens,
    };
  }

  const contextWindow = inferContextWindowTokens(activeModel?.provider, activeModel?.model);
  const recentTurns = safeTurns.slice(-12);
  const historyTokens = recentTurns.reduce(
    (acc, t) => acc + estimateClientTokens(typeof t?.text === "string" ? t.text : ""),
    0,
  );
  const systemTokens = 320;
  const usedTokens =
    safeTurns.length > 0 || draftTokens > 0 ? systemTokens + historyTokens + draftTokens : 0;
  const usagePct = Math.min(100, (usedTokens / contextWindow) * 100);
  return {
    modelLabel: activeModel?.model || activeModel?.label || "默认模型",
    provider: activeModel?.provider || "default",
    contextWindow,
    usedTokens,
    promptTokens: usedTokens,
    completionTokens: 0,
    reasoningTokens: 0,
    usagePct,
    level: usagePct >= 80 ? "high" : usagePct >= 55 ? "warn" : "ok",
    estimated: true,
    contextUsageStatus: usedTokens > 0 ? "estimated" : "missing",
    ...turnAggregates,
    historyTurns: Math.floor(safeTurns.length / 2),
    retrievedSources: 0,
    systemTokens: usedTokens > 0 ? systemTokens : 0,
    historyTokens,
    evidenceTokens: 0,
    questionTokens: draftTokens,
  };
}

export function sanitizeAskTurnRecord<T extends Record<string, unknown>>(
  raw: unknown,
  fallbackIndex = 0,
): (T & { id: string; role: "user" | "assistant"; text: string; at: string }) | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const role: "user" | "assistant" = rec.role === "user" ? "user" : "assistant";
  const textCandidate =
    typeof rec.text === "string"
      ? rec.text
      : typeof rec.content === "string"
        ? rec.content
        : typeof rec.answer === "string"
          ? rec.answer
          : "";
  const id =
    typeof rec.id === "string" && rec.id.trim().length > 0
      ? rec.id
      : `${role === "user" ? "u" : "a"}-legacy-${fallbackIndex}`;
  const at = typeof rec.at === "string" ? rec.at : "";
  const rawCitations = Array.isArray(rec.citations)
    ? rec.citations
        .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === "object" && !Array.isArray(c))
        .map((c, idx) => ({
          ...c,
          id: typeof c.id === "string" && c.id ? c.id : `cite-${id}-${idx}`,
          title: typeof c.title === "string" ? c.title : "参考来源",
          locator: typeof c.locator === "string" ? c.locator : "原文依据",
          snippet: typeof c.snippet === "string" ? c.snippet : "",
        }))
    : undefined;
  const normalizedAmendments = normalizeAskAmendments(rec.amendments);
  const rest = { ...(rec as T) };
  delete (rest as Record<string, unknown>).amendments;
  return {
    ...rest,
    id,
    role,
    text: textCandidate,
    at,
    ...(rawCitations ? { citations: rawCitations } : {}),
    ...(role === "user" && normalizedAmendments.length > 0
      ? { amendments: normalizedAmendments }
      : {}),
  };
}

export function resolveAskSessionTitle(session: {
  turns?: ReadonlyArray<{ role?: unknown; text?: unknown; content?: unknown }> | null;
  scope?: { label?: unknown } | null;
}): string {
  const turns = Array.isArray(session?.turns) ? session.turns : [];
  for (const t of turns) {
    if (!t || t.role !== "user") continue;
    const raw =
      typeof t.text === "string"
        ? t.text
        : typeof t.content === "string"
          ? t.content
          : "";
    const trimmed = raw.trim();
    if (trimmed) return trimmed.slice(0, 48);
  }
  const scopeLabel =
    typeof session?.scope?.label === "string" && session.scope.label.trim()
      ? session.scope.label.trim()
      : "全部资料";
  return `${scopeLabel} · 新会话`.slice(0, 80);
}

export function describeTraceStep(step: AskTraceStep): {
  badge: string;
  kind: "plan" | "tool" | "web" | "reasoning" | "thought" | "done";
} {
  const tool = (step.tool_name || step.tool || "").trim().toLowerCase();
  const type = (step.type || "").trim().toLowerCase();
  if (tool === "plan_retrieval" || type === "plan") return { badge: "规划", kind: "plan" };
  if (tool === "search_source_chunks") return { badge: "原文检索", kind: "tool" };
  if (tool === "search_passages") return { badge: "片段检索", kind: "tool" };
  if (tool === "find_sources") return { badge: "查找资料", kind: "tool" };
  if (tool === "source_versions") return { badge: "资料版本", kind: "tool" };
  if (tool === "read_source") return { badge: "读取原文", kind: "tool" };
  if (tool === "find_notes") return { badge: "查找笔记", kind: "tool" };
  if (tool === "read_note") return { badge: "读取笔记", kind: "tool" };
  if (tool === "find_spaces") return { badge: "查找专题", kind: "tool" };
  if (tool === "search_annotations" || tool.includes("annotation")) {
    return { badge: "批注检索", kind: "tool" };
  }
  if (
    tool === "search_knowledge_graph" ||
    tool.includes("graph") ||
    tool.includes("concept") ||
    tool.includes("galaxy")
  ) {
    return { badge: "脉络检索", kind: "tool" };
  }
  if (tool === "web_search" || tool === "search_web") return { badge: "联网检索", kind: "web" };
  if (tool.includes("note")) return { badge: "笔记查阅", kind: "tool" };
  if (tool.includes("space") || tool.includes("topic")) return { badge: "专题查阅", kind: "tool" };
  if (tool.includes("source") || tool.includes("chunk") || tool.includes("document")) {
    return { badge: "资料查阅", kind: "tool" };
  }
  if (tool === "model_reasoning" || type === "reasoning") return { badge: "思考链", kind: "reasoning" };
  if (type === "llm") return { badge: "模型响应", kind: "thought" };
  if (type === "info") return { badge: "提示", kind: "thought" };
  if (tool === "synthesize_answer" || type === "thought") return { badge: "综合推理", kind: "thought" };
  if (type === "done") return { badge: "完成", kind: "done" };
  if (
    type === "tool" ||
    type === "tool_call" ||
    type === "tool_result" ||
    type === "action" ||
    Boolean(tool)
  ) {
    return { badge: "工具调用", kind: "tool" };
  }
  return { badge: "步骤", kind: "thought" };
}
