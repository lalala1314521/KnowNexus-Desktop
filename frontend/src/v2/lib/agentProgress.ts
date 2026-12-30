import type { AskTraceStep } from "../../types";

export type PlanStepStatus = NonNullable<AskTraceStep["steps"]>[number]["status"];
export type ToolExecutionStatus = NonNullable<AskTraceStep["status"]>;
export type ProgressTone = "neutral" | "accent" | "ok" | "warn" | "danger";

export type SanitizedPlanStep = {
  title: string;
  status: PlanStepStatus;
};

export type AgentPlanProgress = {
  version: number | null;
  revisionCount: number;
  latestNote: string | null;
  steps: SanitizedPlanStep[];
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  skipped: number;
  activeStep: SanitizedPlanStep | null;
  allModelStepsResolved: boolean;
  allModelStepsCompleted: boolean;
};

export type AgentWriteRecord = {
  status: "committed" | "undone" | "unchanged" | "failed";
  areas: string[];
  summary: string;
};

export type AgentBlockageState = {
  kind: "failed" | "recovery";
  severity: "danger" | "warn";
  text: string;
  areas: string[];
};

export type AgentPersistenceState =
  | "committed"
  | "partial_commit"
  | "undone"
  | "failed"
  | "unchanged"
  | "read_only";

export type AgentPersistenceSummary = {
  state: AgentPersistenceState;
  hasWriteActivity: boolean;
  hasRealCommit: boolean;
  hasRealUndo: boolean;
  hasUnchanged: boolean;
  hasFailed: boolean;
  hasUnresolvedFailure: boolean;
  readStepsCount: number;
  committedSteps: AgentWriteRecord[];
  undoneSteps: AgentWriteRecord[];
  unchangedSteps: AgentWriteRecord[];
  failedSteps: AgentWriteRecord[];
  unresolvedFailedSteps: AgentWriteRecord[];
  committedAreas: string[];
  undoneAreas: string[];
  unchangedAreas: string[];
  failedAreas: string[];
};

export type AgentProgressSummaryData = {
  live: boolean;
  hasDoneStep: boolean;
  shouldShowSummary: boolean;
  toolCallCount: number;
  reuseCount: number;
  plan: AgentPlanProgress | null;
  adjustments: string[];
  recoveries: string[];
  blockage: AgentBlockageState | null;
  persistence: AgentPersistenceSummary;
};

export type ExecutionTraceStepKind =
  | "agent_plan"
  | "adjustment"
  | "recovery"
  | "reuse"
  | "tool"
  | "web"
  | "plan"
  | "reasoning"
  | "thought"
  | "done"
  | "info"
  | "llm";

export type ExecutionTraceStepView = {
  kind: ExecutionTraceStepKind;
  badge: string;
  title: string;
  secondaryText: string | null;
  versionLabel: string | null;
  areas: string[];
  statusLabel: string | null;
  statusTone: ProgressTone;
  countsAsToolCall: boolean;
  isDoneStep: boolean;
  planCountsLabel: string | null;
};

const VALID_PLAN_STATUSES = new Set<PlanStepStatus>([
  "pending",
  "in_progress",
  "completed",
  "skipped",
]);

const VALID_TOOL_STATUSES = new Set<ToolExecutionStatus>([
  "read",
  "committed",
  "undone",
  "unchanged",
  "failed",
]);

const MODEL_PLAN_TOOL_NAMES = new Set<string>([
  "agent_plan",
  "update_plan",
  "set_plan",
  "plan_task",
  "manage_plan",
  "write_plan",
]);

const WRITE_TOOL_NAMES = new Set<string>(["change_workspace", "organize_current_note", "undo_changes"]);

const READ_ONLY_TOOL_NAMES = new Set<string>([
  "read_source",
  "read_note",
  "read_board",
  "find_sources",
  "find_notes",
  "find_spaces",
  "source_versions",
  "search_passages",
  "search_source_chunks",
  "search_annotations",
  "read_annotations",
  "inspect_concept",
  "search_knowledge_graph",
  "search_web",
  "web_search",
  "list_operations",
]);

const KNOWN_TOOL_LABELS: Record<string, { badge: string; kind: "tool" | "web" }> = {
  read_board: { badge: "白板查阅", kind: "tool" },
  change_workspace: { badge: "工作区变更", kind: "tool" },
  undo_changes: { badge: "撤销变更", kind: "tool" },
  list_operations: { badge: "操作记录", kind: "tool" },
  find_sources: { badge: "查找资料", kind: "tool" },
  source_versions: { badge: "资料版本", kind: "tool" },
  read_source: { badge: "读取原文", kind: "tool" },
  search_passages: { badge: "片段检索", kind: "tool" },
  search_source_chunks: { badge: "原文检索", kind: "tool" },
  find_notes: { badge: "查找笔记", kind: "tool" },
  read_note: { badge: "读取笔记", kind: "tool" },
  find_spaces: { badge: "查找专题", kind: "tool" },
  search_annotations: { badge: "批注检索", kind: "tool" },
  read_annotations: { badge: "批注查阅", kind: "tool" },
  inspect_concept: { badge: "星图查证", kind: "tool" },
  organize_current_note: { badge: "整理笔记", kind: "tool" },
  search_knowledge_graph: { badge: "脉络检索", kind: "tool" },
  search_web: { badge: "联网检索", kind: "web" },
  web_search: { badge: "联网检索", kind: "web" },
};

const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const LONG_HEX_ID_RE = /\b[0-9a-f]{16,}\b/gi;
const SOURCE_BOARD_ID_RE = /\bsource-board:[^\s)）\]】,"'`，。；：]+/gi;
const KEY_VALUE_ID_RE =
  /\b(?:call|tool_call|receipt|rcpt|op|note|space|graph|source|source_version|version|card|node|concept|chunk|request|job|agent_task|task|scope|source_scope|thread|turn|run)_id\s*[:=]\s*[^\s)）\]】,"'`，。；：]+/gi;
const PREFIXED_UNDERSCORE_ID_RE =
  /\b(?:call|tool_call|receipt|rcpt|op|note|space|graph|source|src|ver|version|card|node|chunk|req|job|task|scope|thread|turn|cite|run)_[a-zA-Z0-9_-]{2,}\b/g;
const PREFIXED_HYPHEN_ID_RE =
  /\b(?:call|tool_call|receipt|rcpt|op|note|space|graph|source|src|ver|version|card|node|chunk|req|job|task|scope|thread|turn|cite|run)-(?=[a-zA-Z0-9_-]*\d)[a-zA-Z0-9_-]{2,}\b/g;
const RAW_SNAKE_IDENT_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;
const KNOWN_TOOL_TOKEN_RE =
  /\b(?:read_source|read_note|read_board|find_sources|find_notes|find_spaces|source_versions|search_passages|search_source_chunks|read_annotations|inspect_concept|organize_current_note|search_annotations|search_knowledge_graph|search_web|web_search|change_workspace|undo_changes|list_operations|update_plan|agent_plan|set_plan|plan_retrieval|model_reasoning|synthesize_answer)\b/g;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizedType(step: AskTraceStep): string {
  return typeof step.type === "string" ? step.type.trim().toLowerCase() : "";
}

function normalizedToolName(step: AskTraceStep): string {
  const raw =
    typeof step.tool_name === "string" && step.tool_name.trim()
      ? step.tool_name
      : typeof step.tool === "string"
        ? step.tool
        : "";
  return raw.trim().toLowerCase();
}

function positiveInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) return null;
  return Math.floor(value);
}

function looksLikeRawParamsOrJson(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]") && trimmed.includes('":'))
  ) {
    return true;
  }
  if (/^(?:输入|参数|结果)\s*[:：]\s*[{[]/.test(trimmed)) return true;
  if (/\b(?:tool_args|tool_input)\b/.test(trimmed)) return true;
  return false;
}

function looksLikeInternalId(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (RAW_SNAKE_IDENT_RE.test(trimmed)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return true;
  if (/^[0-9a-f]{16,}$/i.test(trimmed)) return true;
  if (/^source-board:[^\s]+$/i.test(trimmed)) return true;
  if (
    /^(?:call|tool_call|receipt|rcpt|op|note|space|graph|source|src|ver|version|card|node|chunk|req|job|task|scope|thread|turn|cite|run)_[a-zA-Z0-9_-]{2,}$/.test(
      trimmed,
    ) ||
    /^(?:call|tool_call|receipt|rcpt|op|note|space|graph|source|src|ver|version|card|node|chunk|req|job|task|scope|thread|turn|cite|run)-(?=[a-zA-Z0-9_-]*\d)[a-zA-Z0-9_-]{2,}$/.test(
      trimmed,
    )
  ) {
    return true;
  }
  return false;
}

function stripInternalIdPatterns(raw: string): string {
  return raw
    .replace(/\bag_[0-9a-f]{24}\b/gi, "")
    .replace(SOURCE_BOARD_ID_RE, "")
    .replace(KEY_VALUE_ID_RE, "")
    .replace(UUID_RE, "")
    .replace(PREFIXED_UNDERSCORE_ID_RE, "")
    .replace(PREFIXED_HYPHEN_ID_RE, "")
    .replace(LONG_HEX_ID_RE, "")
    .replace(KNOWN_TOOL_TOKEN_RE, "")
    .replace(/[（(\[【]\s*[)）\]】]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([，。、；：！？])/g, (_match, punct: string) => punct)
    .trim();
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

export function sanitizeTraceText(raw: unknown, maxLen = 160): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  if (looksLikeRawParamsOrJson(collapsed)) return null;
  if (looksLikeInternalId(collapsed)) return null;
  const cleaned = stripInternalIdPatterns(collapsed);
  if (!cleaned || looksLikeInternalId(cleaned)) return null;
  return truncateText(cleaned, maxLen);
}

function sanitizeAreas(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 24) continue;
    if (looksLikeRawParamsOrJson(trimmed) || looksLikeInternalId(trimmed)) continue;
    const cleaned = stripInternalIdPatterns(trimmed);
    if (!cleaned || cleaned.length > 24 || looksLikeInternalId(cleaned)) continue;
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

function appendUniqueAreas(target: string[], incoming: ReadonlyArray<string>): void {
  for (const area of incoming) {
    if (!target.includes(area)) target.push(area);
  }
}

function sanitizePlanSteps(raw: unknown): SanitizedPlanStep[] {
  if (!Array.isArray(raw)) return [];
  const out: SanitizedPlanStep[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    if (!rec) continue;
    const title = sanitizeTraceText(rec.title, 120);
    if (!title) continue;
    const rawStatus = typeof rec.status === "string" ? rec.status.trim() : "";
    const status: PlanStepStatus = VALID_PLAN_STATUSES.has(rawStatus as PlanStepStatus)
      ? (rawStatus as PlanStepStatus)
      : "pending";
    out.push({ title, status });
  }
  return out;
}

export function isModelPlanStep(step: AskTraceStep): boolean {
  if (!step || typeof step !== "object") return false;
  const type = normalizedType(step);
  if (type === "agent_plan") return true;
  const tool = normalizedToolName(step);
  return MODEL_PLAN_TOOL_NAMES.has(tool);
}

export function isReuseStep(step: AskTraceStep): boolean {
  if (!step || typeof step !== "object") return false;
  const type = normalizedType(step);
  if (type === "reuse") return true;
  const rec = asRecord(step);
  if (rec?.reused === true) return true;
  if (typeof rec?.status === "string" && rec.status.trim().toLowerCase() === "reused") {
    return true;
  }
  if (type === "info" && typeof step.text === "string" && step.text.includes("复用")) {
    return true;
  }
  return false;
}

export function isToolCallStep(step: AskTraceStep): boolean {
  if (!step || typeof step !== "object") return false;
  if (isModelPlanStep(step) || isReuseStep(step)) return false;
  const type = normalizedType(step);
  return type === "tool" || type === "tool_result" || type === "tool_call";
}

function resolveToolStatus(step: AskTraceStep): ToolExecutionStatus | "unknown" {
  if (step.ok === false) return "failed";
  const rawStatus = typeof step.status === "string" ? step.status.trim().toLowerCase() : "";
  if (rawStatus === "failed" || rawStatus === "not_applied" || rawStatus === "error") {
    return "failed";
  }
  if (VALID_TOOL_STATUSES.has(rawStatus as ToolExecutionStatus)) {
    return rawStatus as ToolExecutionStatus;
  }
  return "unknown";
}

function resolveToolBadge(tool: string): { badge: string; kind: "tool" | "web" } {
  if (tool && KNOWN_TOOL_LABELS[tool]) return KNOWN_TOOL_LABELS[tool];
  if (tool.includes("annotation")) return { badge: "批注检索", kind: "tool" };
  if (tool.includes("graph") || tool.includes("concept") || tool.includes("galaxy")) {
    return { badge: "脉络检索", kind: "tool" };
  }
  if (tool.includes("board")) return { badge: "白板查阅", kind: "tool" };
  if (tool.includes("note")) return { badge: "笔记查阅", kind: "tool" };
  if (tool.includes("space") || tool.includes("topic")) return { badge: "专题查阅", kind: "tool" };
  if (tool.includes("source") || tool.includes("chunk") || tool.includes("document")) {
    return { badge: "资料查阅", kind: "tool" };
  }
  return { badge: "工具调用", kind: "tool" };
}

function sanitizeFailureFallback(step: AskTraceStep): string | null {
  const summary = sanitizeTraceText(step.summary, 160);
  if (summary) return summary;
  const rawTool = normalizedToolName(step);
  const rawDetail = typeof step.detail === "string" ? step.detail.trim() : "";
  if (rawDetail && rawDetail.toLowerCase() !== rawTool) {
    const cleanDetail = sanitizeTraceText(rawDetail, 140);
    if (cleanDetail) return cleanDetail;
  }
  return sanitizeTraceText(step.text, 140);
}

type FailedToolEntry = {
  idx: number;
  areas: string[];
  summary: string;
  isReadOnly: boolean;
};

type SuccessfulToolEntry = {
  idx: number;
  status: ToolExecutionStatus | "unknown";
  areas: string[];
};

type RecoveryEntry = {
  idx: number;
  text: string;
};

export function deriveAgentProgress(
  trace?: ReadonlyArray<AskTraceStep> | null,
  options?: { live?: boolean },
): AgentProgressSummaryData {
  const safeTrace = Array.isArray(trace) ? trace : [];
  const live = Boolean(options?.live);

  let hasDoneStep = false;
  let toolCallCount = 0;
  let reuseCount = 0;
  let readStepsCount = 0;

  let planRevisionCount = 0;
  let latestPlanVersion: number | null = null;
  let latestPlanNote: string | null = null;
  let latestPlanSteps: SanitizedPlanStep[] = [];

  const adjustments: string[] = [];
  const recoveryEntries: RecoveryEntry[] = [];
  const committedSteps: AgentWriteRecord[] = [];
  const undoneSteps: AgentWriteRecord[] = [];
  const unchangedSteps: AgentWriteRecord[] = [];
  const failedEntries: FailedToolEntry[] = [];
  const successfulTools: SuccessfulToolEntry[] = [];

  const committedAreas: string[] = [];
  const undoneAreas: string[] = [];
  const unchangedAreas: string[] = [];

  for (let idx = 0; idx < safeTrace.length; idx += 1) {
    const step = safeTrace[idx];
    if (!step || typeof step !== "object") continue;

    const type = normalizedType(step);
    if (type === "done") {
      hasDoneStep = true;
      continue;
    }

    if (isModelPlanStep(step)) {
      planRevisionCount += 1;
      const version = positiveInt(step.plan_version);
      if (version !== null) latestPlanVersion = version;
      const note = sanitizeTraceText(step.text, 140);
      if (note) latestPlanNote = note;
      if (Array.isArray(step.steps)) {
        const cleanedSteps = sanitizePlanSteps(step.steps);
        if (cleanedSteps.length > 0 || latestPlanSteps.length === 0) {
          latestPlanSteps = cleanedSteps;
        }
      }
      continue;
    }

    if (type === "adjustment") {
      const text = sanitizeTraceText(step.text, 140);
      adjustments.push(text || "已按补充要求调整任务");
      continue;
    }

    if (type === "recovery") {
      const text = sanitizeTraceText(step.text, 140);
      recoveryEntries.push({ idx, text: text || "遇阻后调整重试" });
      continue;
    }

    if (isReuseStep(step)) {
      reuseCount += 1;
      continue;
    }

    if (isToolCallStep(step)) {
      toolCallCount += 1;
      const toolName = normalizedToolName(step);
      const areas = sanitizeAreas(step.areas);
      const toolStatus = resolveToolStatus(step);
      const cleanSummary =
        sanitizeTraceText(step.summary, 160) ?? sanitizeTraceText(step.text, 140) ?? "";

      if (toolStatus === "committed") {
        committedSteps.push({
          status: "committed",
          areas,
          summary: cleanSummary || "已提交工作区变更",
        });
        appendUniqueAreas(committedAreas, areas);
        successfulTools.push({ idx, status: "committed", areas });
      } else if (toolStatus === "undone") {
        undoneSteps.push({
          status: "undone",
          areas,
          summary: cleanSummary || "已撤销一组变更",
        });
        appendUniqueAreas(undoneAreas, areas);
        successfulTools.push({ idx, status: "undone", areas });
      } else if (toolStatus === "unchanged") {
        unchangedSteps.push({
          status: "unchanged",
          areas,
          summary: cleanSummary || "目标状态一致，无需变更",
        });
        appendUniqueAreas(unchangedAreas, areas);
        successfulTools.push({ idx, status: "unchanged", areas });
      } else if (toolStatus === "failed") {
        const failSummary = sanitizeFailureFallback(step) || "本次操作未完成";
        failedEntries.push({
          idx,
          areas,
          summary: failSummary,
          isReadOnly: READ_ONLY_TOOL_NAMES.has(toolName),
        });
      } else {
        if (toolStatus === "read") readStepsCount += 1;
        successfulTools.push({ idx, status: toolStatus, areas });
      }
    }
  }

  let plan: AgentPlanProgress | null = null;
  if (planRevisionCount > 0) {
    let completed = 0;
    let inProgress = 0;
    let pending = 0;
    let skipped = 0;
    let activeStep: SanitizedPlanStep | null = null;
    for (const item of latestPlanSteps) {
      if (item.status === "completed") completed += 1;
      else if (item.status === "in_progress") {
        inProgress += 1;
        if (!activeStep) activeStep = item;
      } else if (item.status === "skipped") skipped += 1;
      else pending += 1;
    }
    const total = latestPlanSteps.length;
    plan = {
      version: latestPlanVersion,
      revisionCount: planRevisionCount,
      latestNote: latestPlanNote,
      steps: latestPlanSteps,
      total,
      completed,
      inProgress,
      pending,
      skipped,
      activeStep,
      allModelStepsResolved: total > 0 && inProgress === 0 && pending === 0,
      allModelStepsCompleted: total > 0 && completed === total,
    };
  }

  // Determine unresolved failures vs recovered retries.
  const unresolvedFailures: FailedToolEntry[] = [];
  const unresolvedFailedAreas: string[] = [];

  for (const entry of failedEntries) {
    if (entry.isReadOnly) {
      const recovered = successfulTools.some((s) => s.idx > entry.idx);
      if (!recovered) {
        unresolvedFailures.push(entry);
        appendUniqueAreas(unresolvedFailedAreas, entry.areas);
      }
      continue;
    }

    const laterWrites = successfulTools.filter(
      (s) =>
        s.idx > entry.idx &&
        (s.status === "committed" || s.status === "undone" || s.status === "unchanged"),
    );

    if (laterWrites.length === 0) {
      unresolvedFailures.push(entry);
      appendUniqueAreas(unresolvedFailedAreas, entry.areas);
      continue;
    }

    if (entry.areas.length === 0 || laterWrites.some((s) => s.areas.length === 0)) {
      continue;
    }

    const coveredAreas = new Set<string>();
    for (const write of laterWrites) {
      for (const area of write.areas) coveredAreas.add(area);
    }
    const missingAreas = entry.areas.filter((area) => !coveredAreas.has(area));
    if (missingAreas.length > 0) {
      unresolvedFailures.push({ ...entry, areas: missingAreas });
      appendUniqueAreas(unresolvedFailedAreas, missingAreas);
    }
  }

  const failedSteps: AgentWriteRecord[] = failedEntries.map((entry) => ({
    status: "failed",
    areas: entry.areas,
    summary: entry.summary,
  }));

  const unresolvedWriteFailures = unresolvedFailures.filter((entry) => !entry.isReadOnly);
  const unresolvedWriteFailedAreas: string[] = [];
  for (const entry of unresolvedWriteFailures) {
    appendUniqueAreas(unresolvedWriteFailedAreas, entry.areas);
  }
  const unresolvedFailedSteps: AgentWriteRecord[] = unresolvedWriteFailures.map((entry) => ({
    status: "failed",
    areas: entry.areas,
    summary: entry.summary,
  }));

  const hasUnresolvedFailure = unresolvedWriteFailures.length > 0;
  const hasAnyUnresolvedFailure = unresolvedFailures.length > 0;
  const lastUnresolvedFailure =
    unresolvedFailures.length > 0 ? unresolvedFailures[unresolvedFailures.length - 1] : null;
  const lastRecovery =
    recoveryEntries.length > 0 ? recoveryEntries[recoveryEntries.length - 1] : null;
  const recoveryStillActive =
    lastRecovery !== null &&
    !successfulTools.some((s) => s.idx > lastRecovery.idx) &&
    (live || !hasDoneStep);

  let blockage: AgentBlockageState | null = null;
  if (
    recoveryStillActive &&
    lastRecovery &&
    (!lastUnresolvedFailure ||
      (lastRecovery.idx > lastUnresolvedFailure.idx &&
        (live || lastUnresolvedFailure.isReadOnly)))
  ) {
    blockage = {
      kind: "recovery",
      severity: "warn",
      text: lastRecovery.text,
      areas: unresolvedFailedAreas,
    };
  } else if (lastUnresolvedFailure) {
    blockage = {
      kind: "failed",
      severity: "danger",
      text: lastUnresolvedFailure.summary,
      areas: unresolvedFailedAreas,
    };
  }

  const hasRealCommit = committedSteps.length > 0;
  const hasRealUndo = undoneSteps.length > 0;
  const hasUnchanged = unchangedSteps.length > 0;
  const hasWriteFailure = failedEntries.some((entry) => !entry.isReadOnly);
  const hasFailed = failedSteps.length > 0;
  const hasWriteActivity = hasRealCommit || hasRealUndo || hasUnchanged || hasWriteFailure;

  let persistenceState: AgentPersistenceState = "read_only";
  if (hasRealCommit && hasUnresolvedFailure) {
    persistenceState = "partial_commit";
  } else if (hasRealCommit) {
    persistenceState = "committed";
  } else if (hasRealUndo && !hasUnresolvedFailure) {
    persistenceState = "undone";
  } else if (hasUnresolvedFailure) {
    persistenceState = "failed";
  } else if (hasUnchanged) {
    persistenceState = "unchanged";
  }

  const persistence: AgentPersistenceSummary = {
    state: persistenceState,
    hasWriteActivity,
    hasRealCommit,
    hasRealUndo,
    hasUnchanged,
    hasFailed,
    hasUnresolvedFailure,
    readStepsCount,
    committedSteps,
    undoneSteps,
    unchangedSteps,
    failedSteps,
    unresolvedFailedSteps,
    committedAreas,
    undoneAreas,
    unchangedAreas,
    failedAreas: unresolvedWriteFailedAreas,
  };

  const shouldShowSummary =
    plan !== null ||
    hasWriteActivity ||
    hasAnyUnresolvedFailure ||
    recoveryEntries.length > 0 ||
    adjustments.length > 0;

  return {
    live,
    hasDoneStep,
    shouldShowSummary,
    toolCallCount,
    reuseCount,
    plan,
    adjustments,
    recoveries: recoveryEntries.map((r) => r.text),
    blockage,
    persistence,
  };
}

export function describeExecutionTraceStep(
  step: AskTraceStep,
  index = 0,
): ExecutionTraceStepView {
  const type = normalizedType(step);
  const tool = normalizedToolName(step);

  if (isModelPlanStep(step)) {
    const version = positiveInt(step.plan_version);
    const steps = sanitizePlanSteps(step.steps);
    const completed = steps.filter((s) => s.status === "completed").length;
    const skipped = steps.filter((s) => s.status === "skipped").length;
    const planCountsLabel =
      steps.length > 0
        ? skipped > 0
          ? `步骤 ${completed}/${steps.length} · 跳过 ${skipped}`
          : `步骤 ${completed}/${steps.length}`
        : null;
    const note = sanitizeTraceText(step.text, 140);
    return {
      kind: "agent_plan",
      badge: "模型计划",
      title: note || (steps.length > 0 ? `更新计划（共 ${steps.length} 步）` : "更新模型计划"),
      secondaryText: null,
      versionLabel: version !== null ? `第 ${version} 版` : null,
      areas: [],
      statusLabel: null,
      statusTone: "accent",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel,
    };
  }

  if (type === "adjustment") {
    return {
      kind: "adjustment",
      badge: "要求已调整",
      title: sanitizeTraceText(step.text, 140) || "按补充要求调整任务",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "accent",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "recovery") {
    return {
      kind: "recovery",
      badge: "遇到问题",
      title: sanitizeTraceText(step.text, 140) || "遇阻后调整重试",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "warn",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (isReuseStep(step)) {
    const cleanText = sanitizeTraceText(step.text, 140);
    return {
      kind: "reuse",
      badge: "结果复用",
      title: cleanText || "复用本轮未变化的读取结果",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: "已复用",
      statusTone: "neutral",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (isToolCallStep(step)) {
    const { badge, kind } = resolveToolBadge(tool);
    const areas = sanitizeAreas(step.areas);
    const toolStatus = resolveToolStatus(step);
    const cleanSummary = sanitizeTraceText(step.summary, 160);
    const cleanText = sanitizeTraceText(step.text, 140);
    const isWriteTool = WRITE_TOOL_NAMES.has(tool);

    let statusLabel: string | null = null;
    let statusTone: ProgressTone = "neutral";
    if (toolStatus === "committed") {
      statusLabel = "已保存";
      statusTone = "ok";
    } else if (toolStatus === "undone") {
      statusLabel = "已撤销";
      statusTone = "neutral";
    } else if (toolStatus === "unchanged") {
      statusLabel = "无需变更";
      statusTone = "neutral";
    } else if (toolStatus === "failed") {
      statusLabel = isWriteTool ? "未提交" : "未完成";
      statusTone = "danger";
    } else if (toolStatus === "read") {
      statusLabel = "已读取";
      statusTone = "neutral";
    }

    const fallbackFailure = toolStatus === "failed" ? sanitizeFailureFallback(step) : null;
    const primary = cleanSummary || cleanText || fallbackFailure || badge;
    const secondary =
      !cleanSummary && fallbackFailure && fallbackFailure !== primary
        ? fallbackFailure
        : null;

    return {
      kind,
      badge,
      title: primary,
      secondaryText: secondary,
      versionLabel: null,
      areas,
      statusLabel,
      statusTone,
      countsAsToolCall: true,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "done") {
    return {
      kind: "done",
      badge: "本轮结束",
      title: sanitizeTraceText(step.text, 100) || "本轮回答结束",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "neutral",
      countsAsToolCall: false,
      isDoneStep: true,
      planCountsLabel: null,
    };
  }

  if (type === "llm") {
    return {
      kind: "llm",
      badge: "模型响应",
      title: sanitizeTraceText(step.text, 100) || "请求模型",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "neutral",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "plan" || tool === "plan_retrieval") {
    return {
      kind: "plan",
      badge: "检索规划",
      title: sanitizeTraceText(step.text, 120) || "规划检索",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "accent",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "reasoning" || tool === "model_reasoning") {
    return {
      kind: "reasoning",
      badge: "思考阶段",
      title: "模型思考",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "accent",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "thought" || tool === "synthesize_answer") {
    return {
      kind: "thought",
      badge: "综合整理",
      title: tool === "synthesize_answer" ? "综合生成回答" : "模型处理",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "neutral",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  if (type === "info") {
    return {
      kind: "info",
      badge: "提示",
      title: sanitizeTraceText(step.text, 120) || "过程提示",
      secondaryText: null,
      versionLabel: null,
      areas: [],
      statusLabel: null,
      statusTone: "neutral",
      countsAsToolCall: false,
      isDoneStep: false,
      planCountsLabel: null,
    };
  }

  return {
    kind: "thought",
    badge: "步骤",
    title: sanitizeTraceText(step.text, 120) || `步骤 ${index + 1}`,
    secondaryText: null,
    versionLabel: null,
    areas: [],
    statusLabel: null,
    statusTone: "neutral",
    countsAsToolCall: false,
    isDoneStep: false,
    planCountsLabel: null,
  };
}
