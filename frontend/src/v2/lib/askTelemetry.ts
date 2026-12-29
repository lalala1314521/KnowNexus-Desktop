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
  }>;
  draft?: string | null;
  liveContextUsage?: AskContextUsage | null;
  activeModel?: { label?: string; model?: string; provider?: string } | null;
}): SessionContextSummary {
  const { turns, draft, liveContextUsage, activeModel } = input;
  const safeTurns = Array.isArray(turns) ? turns : [];
  let latestUsage: AskContextUsage | null = liveContextUsage ?? null;
  if (!latestUsage) {
    for (let i = safeTurns.length - 1; i >= 0; i -= 1) {
      if (safeTurns[i]?.contextUsage) {
        latestUsage = safeTurns[i].contextUsage ?? null;
        break;
      }
    }
  }

  const draftTokens = estimateClientTokens(typeof draft === "string" ? draft : "");
  if (latestUsage) {
    const contextWindow = Math.max(1024, latestUsage.context_window || 128_000);
    const usedTokens = Math.max(0, (latestUsage.context_tokens ?? latestUsage.total_tokens) + draftTokens);
    const usagePct = Math.min(100, (usedTokens / contextWindow) * 100);
    return {
      modelLabel: latestUsage.model || activeModel?.model || activeModel?.label || "默认模型",
      provider: latestUsage.provider || activeModel?.provider || "unknown",
      contextWindow,
      usedTokens,
      promptTokens: latestUsage.prompt_tokens,
      completionTokens: latestUsage.completion_tokens,
      reasoningTokens: latestUsage.reasoning_tokens ?? 0,
      usagePct,
      level: usagePct >= 80 ? "high" : usagePct >= 55 ? "warn" : "ok",
      estimated: Boolean(latestUsage.estimated),
      historyTurns: latestUsage.breakdown?.history_turns ?? Math.floor(turns.length / 2),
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
