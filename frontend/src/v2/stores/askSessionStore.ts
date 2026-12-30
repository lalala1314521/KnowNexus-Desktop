import { create } from "zustand";
import { api, createAskRequestId } from "../../api";
import type {
  AgentReceipt,
  AskContextUsage,
  AskFocus,
  AskReasoningEffort,
  AskResult,
  AskResumeCandidate,
  AskTraceStep,
  JobSnapshot,
  SourceSummary,
} from "../../types";
import { desktopBridge } from "../lib/desktopBridge";
import { flushAllPendingWrites, registerPendingFlush } from "../lib/flushRegistry";
import {
  MAX_ASK_AMENDMENTS,
  MAX_ASK_AMENDMENT_LENGTH,
  normalizeAskAmendments,
  resolveAskSessionTitle,
  sanitizeAskTurnRecord,
} from "../lib/askTelemetry";
import { selectDefaultAskSession } from "../lib/citationPreview";
import { errorMessage } from "../lib/format";
import { reportWriteFailure } from "./uiStore";

export { selectDefaultAskSession };

type AgentTarget = import("../../types").AgentTarget;

export function readAgentTarget(raw: unknown): AgentTarget | undefined {
  const value = raw as Partial<AgentTarget> | null;
  if (!value?.kind || !["note", "annotation", "space", "concept", "board"].includes(value.kind) ||
      typeof value.id !== "string" || !/^[a-zA-Z0-9._:-]{1,128}$/.test(value.id)) return undefined;
  return { kind: value.kind, id: value.id };
}

export type V2AskScope = {
  target?: AgentTarget;
  kind: "all" | "source" | "selected";
  label: string;
  sourceIds: string[];
  sourceVersionIds: string[];
  sourceScopeId: string | null;
};

export type V2Citation = {
  id: string;
  title: string;
  locator: string;
  snippet: string;
  sourceId?: string;
  versionId?: string;
  versionNumber?: number;
  chunkId?: string;
  start?: number;
  end?: number;
  graphId?: string;
  nodeId?: string;
  conceptId?: string;
  locatorKind?: string;
  locatorStatus?: string;
  url?: string;
  external?: boolean;
};

export type V2AskTraceStep = AskTraceStep;

export type V2AgentReceipt = AgentReceipt;

export type V2AskTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  focusLabel?: string;
  amendments?: string[];
  citations?: V2Citation[];
  webUsed?: boolean;
  hasSources?: boolean;
  trace?: V2AskTraceStep[];
  reasoning?: string;
  reasoningEffort?: AskReasoningEffort;
  contextUsage?: AskContextUsage | null;
  elapsedMs?: number;
  partial?: boolean;
  agentReceipts?: V2AgentReceipt[];
};

export type PendingReceiptSync = {
  threadId: string;
  turnId: string;
  receipts: V2AgentReceipt[];
};

export type V2AskSession = {
  threadId: string;
  scope: V2AskScope;
  turns: V2AskTurn[];
  draft: string;
  webEnabled: boolean;
  reasoningEffort: AskReasoningEffort;
  updatedAt: string;
  customTitle?: string;
  pinned?: boolean;
};

export type AskSessionRecord = V2AskSession;

export type V2AskRunStatus = "idle" | "running" | "cancelling" | "error" | "cancelled";

export type V2AskRuntime = {
  status: V2AskRunStatus;
  activeRequestId: string | null;
  activeAgentTaskId: string | null;
  stageText: string;
  liveTrace: V2AskTraceStep[];
  stoppedTrace?: V2AskTraceStep[];
  liveReasoning: string;
  liveAnswer: string;
  liveContextUsage: AskContextUsage | null;
  error: string;
  lastQuestion: string;
  lastAmendments: string[];
  lastAgentTaskId?: string;
  lastFocus?: AskFocus;
  lastFocusLabel?: string;
  lastUserTurnId?: string;
  lastScopeSnapshot?: V2AskScope;
  startedAt: number | null;
};

export const IDLE_ASK_RUNTIME: V2AskRuntime = {
  status: "idle",
  activeRequestId: null,
  activeAgentTaskId: null,
  stageText: "",
  liveTrace: [],
  liveReasoning: "",
  liveAnswer: "",
  liveContextUsage: null,
  error: "",
  lastQuestion: "",
  lastAmendments: [],
  startedAt: null,
};

export type V2AskResumeState = {
  status: "idle" | "loading" | "ready" | "error";
  candidate: AskResumeCandidate | null;
  notice: string;
  dismissedRequestId: string | null;
};

export const IDLE_ASK_RESUME: V2AskResumeState = {
  status: "idle",
  candidate: null,
  notice: "",
  dismissedRequestId: null,
};

const STORE_KEY = "nexus-v2-ask-sessions";
const LEGACY_KEY = "nexus-ask-sessions-v1";
const LAST_ACTIVE_THREAD_KEY = "nexus-v2-ask-active-thread";
const ASK_TIMEOUT_MS = 125_000;
const ASK_POLL_MS = 180;
const PRE_SEND_FLUSH_TIMEOUT_MS = 2500;
const ASCII_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAsciiUuid(value: unknown): value is string {
  return typeof value === "string" && ASCII_UUID_RE.test(value.trim());
}

export function createAgentTaskId(preferred?: string): string {
  if (isAsciiUuid(preferred)) return preferred.trim().toLowerCase();
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function sanitizeAgentReceipts(raw: unknown): V2AgentReceipt[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, V2AgentReceipt>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    if (!id) continue;
    const summary = typeof rec.summary === "string" ? rec.summary.trim() : "";
    byId.set(id, {
      id,
      summary,
      undone: Boolean(rec.undone),
    });
  }
  return Array.from(byId.values());
}

const VALID_RESUME_STEP_STATUSES = new Set(["pending", "in_progress", "completed", "skipped"]);

export function sanitizeAskResumeCandidate(
  raw: unknown,
  expectedThreadId?: string,
): AskResumeCandidate | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const requestId = typeof rec.request_id === "string" ? rec.request_id.trim() : "";
  const agentTaskId = typeof rec.agent_task_id === "string" ? rec.agent_task_id.trim() : "";
  const threadId = typeof rec.thread_id === "string" ? rec.thread_id.trim() : "";
  const question = typeof rec.question === "string" && rec.question.trim().length > 0 ? rec.question : "";
  if (!requestId || !agentTaskId || !threadId || !question) return null;
  if (expectedThreadId && threadId !== expectedThreadId) return null;

  const sourceVersionIds = Array.isArray(rec.source_version_ids)
    ? rec.source_version_ids
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .filter((v) => v.length > 0)
    : null;
  const sourceScopeId =
    typeof rec.source_scope_id === "string" && rec.source_scope_id.trim().length > 0
      ? rec.source_scope_id.trim()
      : null;
  const rawEffort = typeof rec.reasoning_effort === "string" ? rec.reasoning_effort.trim() : "";
  const reasoningEffort: AskReasoningEffort | null =
    rawEffort === "off" || rawEffort === "low" || rawEffort === "medium" || rawEffort === "high"
      ? rawEffort
      : null;
  const steps: AskResumeCandidate["steps"] = [];
  if (Array.isArray(rec.steps)) {
    for (const item of rec.steps) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const s = item as Record<string, unknown>;
      const title = typeof s.title === "string" ? s.title.trim() : "";
      if (!title) continue;
      const rawStatus = typeof s.status === "string" ? s.status.trim() : "";
      const status = VALID_RESUME_STEP_STATUSES.has(rawStatus)
        ? (rawStatus as AskResumeCandidate["steps"][number]["status"])
        : "pending";
      steps.push({ title, status });
    }
  }

  return {
    request_id: requestId,
    agent_task_id: agentTaskId,
    thread_id: threadId,
    question,
    amendments: normalizeAskAmendments(rec.amendments),
    ...(rec.agent_target ? { agent_target: readAgentTarget(rec.agent_target) } : {}),
    source_version_ids: sourceVersionIds,
    source_scope_id: sourceScopeId,
    web_search_enabled: Boolean(rec.web_search_enabled),
    reasoning_effort: reasoningEffort,
    steps,
    receipts: sanitizeAgentReceipts(rec.receipts),
  };
}

function readHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== "object") return null;
  const status = (err as { status?: unknown }).status;
  return typeof status === "number" && Number.isFinite(status) ? status : null;
}

function isResumeConflictMessage(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : "";
  return /不可续接|已被接续|已过期|请刷新会话/.test(msg);
}

function formatResumeExpiredNotice(err: unknown, status: number): string {
  const raw = err instanceof Error ? err.message.trim() : "";
  const hasChinese = /[\u4e00-\u9fff]/.test(raw);
  const hasIdLike =
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(raw) ||
    /\b(?:req|request|task|thread|scope|rcpt|receipt|call)[_-][a-zA-Z0-9_-]{3,}\b/i.test(raw);
  if (hasChinese && !hasIdLike && raw.length <= 120) {
    const base = raw.replace(/[。！!]+$/, "");
    return base.includes("刷新") ? `${base}。` : `${base}，已刷新最新状态。`;
  }
  if (status === 404 || status === 410) {
    return "该未完成任务已过期或失效，无法续接，已刷新最新状态。";
  }
  return "该未完成任务已失效、已完成或正在其他窗口继续，已刷新最新状态。";
}

function describePendingFlushFailure(failed: ReadonlyArray<string>): string {
  const labels: string[] = [];
  for (const id of failed) {
    const lower = id.toLowerCase();
    if (lower.includes("note")) {
      if (!labels.includes("笔记草稿")) labels.push("笔记草稿");
    } else if (lower.includes("board")) {
      if (!labels.includes("白板草稿")) labels.push("白板草稿");
    } else if (lower.includes("annotation") || lower.includes("doc") || lower.includes("pdf")) {
      if (!labels.includes("批注草稿")) labels.push("批注草稿");
    } else if (lower.includes("ask")) {
      if (!labels.includes("会话记录")) labels.push("会话记录");
    }
  }
  const target = labels.length > 0 ? labels.join("、") : "当前窗口未保存草稿";
  return `发送前同步${target}失败，已阻止发送以避免覆盖编辑中的内容，请先保存后再重试。`;
}

function readLastActiveThreadId(): string | null {
  try {
    const val = window.localStorage.getItem(LAST_ACTIVE_THREAD_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function persistLastActiveThreadId(threadId: string | null): void {
  try {
    if (threadId && threadId.trim()) {
      window.localStorage.setItem(LAST_ACTIVE_THREAD_KEY, threadId.trim());
    } else {
      window.localStorage.removeItem(LAST_ACTIVE_THREAD_KEY);
    }
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

export function normalizeReasoningEffort(raw: unknown): AskReasoningEffort {
  if (raw === "off" || raw === "low" || raw === "medium" || raw === "high") return raw;
  return "medium";
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("已取消", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("已取消", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function sanitizeAskTurns(rawTurns: unknown): V2AskTurn[] {
  if (!Array.isArray(rawTurns)) return [];
  const out: V2AskTurn[] = [];
  for (let i = 0; i < rawTurns.length; i += 1) {
    const clean = sanitizeAskTurnRecord<V2AskTurn>(rawTurns[i], i);
    if (!clean) continue;
    const receipts =
      clean.role === "assistant" ? sanitizeAgentReceipts(clean.agentReceipts) : [];
    const normalized: V2AskTurn = { ...clean };
    delete normalized.agentReceipts;
    if (clean.role !== "assistant" || normalized.partial !== true) {
      delete normalized.partial;
    }
    if (receipts.length > 0) {
      normalized.agentReceipts = receipts;
    }
    out.push(normalized);
  }
  return out;
}

export function sanitizeSession(raw: unknown): V2AskSession | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw as Partial<V2AskSession>;
  if (typeof s.threadId !== "string" || !s.scope || !Array.isArray(s.turns)) return null;
  const cleanCustomTitle =
    typeof s.customTitle === "string" && s.customTitle.trim()
      ? s.customTitle.trim().slice(0, 80)
      : undefined;
  return {
    threadId: s.threadId,
    scope: {
      kind: s.scope.kind === "source" || s.scope.kind === "selected" ? s.scope.kind : "all",
      ...(s.scope.target ? { target: readAgentTarget(s.scope.target) } : {}),
      label: typeof s.scope.label === "string" ? s.scope.label : "全部资料",
      sourceIds: Array.isArray(s.scope.sourceIds) ? s.scope.sourceIds : [],
      sourceVersionIds: Array.isArray(s.scope.sourceVersionIds) ? s.scope.sourceVersionIds : [],
      sourceScopeId: typeof s.scope.sourceScopeId === "string" ? s.scope.sourceScopeId : null,
    },
    turns: sanitizeAskTurns(s.turns),
    draft: typeof s.draft === "string" ? s.draft : "",
    webEnabled: Boolean(s.webEnabled),
    reasoningEffort: normalizeReasoningEffort(s.reasoningEffort),
    updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : new Date().toISOString(),
    ...(cleanCustomTitle ? { customTitle: cleanCustomTitle } : {}),
    ...(s.pinned ? { pinned: true } : {}),
  };
}

export function sortAskSessions(sessions: ReadonlyArray<V2AskSession>): V2AskSession[] {
  return [...sessions].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function readStoredSessions(): Record<string, V2AskSession> {
  try {
    const raw = window.localStorage.getItem(STORE_KEY) || window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, V2AskSession> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const clean = sanitizeSession(val);
      if (clean) out[key] = clean;
    }
    return out;
  } catch {
    return {};
  }
}

function persistSessions(sessions: Record<string, V2AskSession>): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

type ActiveAskRun = {
  latestTrace?: V2AskTraceStep[];
  controller: AbortController;
  requestId: string;
  agentTaskId: string;
  question: string;
  amendments: string[];
  focus?: AskFocus;
  focusLabel?: string;
  userTurnId?: string;
  scopeSnapshot: V2AskScope;
  explicitRequestScope?: { sourceScopeId?: string; sourceVersionIds?: string[] };
  webSearchEnabledOverride?: boolean;
  reasoningEffortOverride?: AskReasoningEffort | null;
  resumeRequestId?: string;
  resumeCandidate?: AskResumeCandidate;
  userCancelled: boolean;
  superseded: boolean;
  timedOut: boolean;
};

const sessionSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inFlightSyncThreads = new Set<string>();
const inFlightSyncPromises = new Map<string, Promise<void>>();
const failedSyncThreads = new Set<string>();
const activeRunControllers = new Map<string, ActiveAskRun>();

type ComposerDraft = { dirty: () => boolean; flush: () => void };
const composerDrafts = new Set<ComposerDraft>();

export function registerComposerDraft(draft: ComposerDraft) {
  composerDrafts.add(draft);
  return () => { composerDrafts.delete(draft); };
}

export function hasActiveAskRun(): boolean {
  return activeRunControllers.size > 0 ||
    Object.keys(useAskSessionStore.getState().pendingReceiptSyncs).length > 0;
}

// The turn outlives its originating pane. Listen once per window, even when
// the user is already looking at the destination note or board.
const syncingReceipts = new Set<string>();
export function watchAgentReceipts(sync: (entry: PendingReceiptSync) => Promise<void>) {
  const drain = () => {
    for (const entry of Object.values(useAskSessionStore.getState().pendingReceiptSyncs)) {
      if (syncingReceipts.has(entry.turnId)) continue;
      syncingReceipts.add(entry.turnId);
      void sync(entry).catch((err) => {
        console.warn("[KnowNexus][actions] receipt sync failed", err);
      }).finally(() => {
        useAskSessionStore.getState().consumePendingReceiptSync(entry.turnId);
        syncingReceipts.delete(entry.turnId);
      });
    }
  };
  const unsubscribe = useAskSessionStore.subscribe((next, prev) => {
    if (next.pendingReceiptSyncs !== prev.pendingReceiptSyncs) drain();
  });
  drain();
  return unsubscribe;
}
const resumeCheckControllers = new Map<string, AbortController>();
const resumeCheckSeqByThread = new Map<string, number>();

function invalidateResumeCheck(threadId: string): number {
  const nextSeq = (resumeCheckSeqByThread.get(threadId) ?? 0) + 1;
  resumeCheckSeqByThread.set(threadId, nextSeq);
  const existing = resumeCheckControllers.get(threadId);
  if (existing) {
    resumeCheckControllers.delete(threadId);
    existing.abort();
  }
  return nextSeq;
}

async function syncAskSessionNow(threadId: string, options?: { rethrow?: boolean }): Promise<void> {
  const rethrow = options?.rethrow === true;
  const pendingTimer = sessionSyncTimers.get(threadId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    sessionSyncTimers.delete(threadId);
  }
  // Serialize saves per thread. A slow draft PUT must never land after the final turn.
  const previous = inFlightSyncPromises.get(threadId);
  inFlightSyncThreads.add(threadId);
  const run = (async () => {
    if (previous) {
      // A failed earlier save has already been reported. Still try the newer draft.
      await Promise.allSettled([previous]);
    }
    const latest = useAskSessionStore.getState().sessions[threadId];
    if (!latest) {
      failedSyncThreads.delete(threadId);
      return;
    }
    try {
      await api.workspaceUpsertAskSession(latest.threadId, {
        title: sessionDisplayTitle(latest).slice(0, 180),
        scope: {
          ...latest.scope,
          draft: latest.draft,
          webEnabled: latest.webEnabled,
          reasoningEffort: latest.reasoningEffort,
          ...(latest.pinned ? { pinned: true } : {}),
          ...(latest.customTitle ? { customTitle: latest.customTitle } : {}),
        },
        messages: latest.turns as unknown as Array<Record<string, unknown>>,
      });
      failedSyncThreads.delete(threadId);
      desktopBridge.window.emitStateSync("ask", latest.threadId);
    } catch (err) {
      failedSyncThreads.add(threadId);
      reportWriteFailure({
        scope: "ask:save",
        title: "保存问答会话失败",
        error: err,
        onRetry: () => syncAskSessionNow(threadId),
      });
      if (rethrow) {
        throw err;
      }
    }
  })();
  inFlightSyncPromises.set(threadId, run);
  try {
    await run;
  } finally {
    if (inFlightSyncPromises.get(threadId) === run) {
      inFlightSyncThreads.delete(threadId);
      inFlightSyncPromises.delete(threadId);
    }
  }
}

function scheduleAskSessionSync(session: V2AskSession): void {
  const prev = sessionSyncTimers.get(session.threadId);
  if (prev) clearTimeout(prev);
  const threadId = session.threadId;
  const timer = setTimeout(() => {
    sessionSyncTimers.delete(threadId);
    void syncAskSessionNow(threadId);
  }, 350);
  sessionSyncTimers.set(threadId, timer);
}

export function mergeHydratedAskSessions(
  serverSessions: Record<string, V2AskSession>,
  currentSessions: Record<string, V2AskSession>,
  runtimeByThread: Record<string, V2AskRuntime>,
  pendingSyncIds: ReadonlySet<string>,
): Record<string, V2AskSession> {
  const merged: Record<string, V2AskSession> = {};
  for (const [threadId, srv] of Object.entries(serverSessions)) {
    merged[threadId] = {
      ...srv,
      turns: sanitizeAskTurns(srv.turns),
      draft: typeof srv.draft === "string" ? srv.draft : "",
    };
  }

  for (const [threadId, localSession] of Object.entries(currentSessions)) {
    const cleanLocal: V2AskSession = {
      ...localSession,
      turns: sanitizeAskTurns(localSession.turns),
      draft: typeof localSession.draft === "string" ? localSession.draft : "",
    };
    // Once a write has been acknowledged, the server owns the idle thread.
    // ISO local time and SQLite UTC strings are not comparable revisions.
    const hasPendingSync = pendingSyncIds.has(threadId);
    const isRunning =
      runtimeByThread[threadId]?.status === "running" ||
      runtimeByThread[threadId]?.status === "cancelling";
    if (hasPendingSync || isRunning) {
      merged[threadId] = cleanLocal;
    }
  }

  return merged;
}

export function sessionDisplayTitle(session: V2AskSession): string {
  const custom = typeof session.customTitle === "string" ? session.customTitle.trim() : "";
  if (custom) return custom.slice(0, 80);
  return resolveAskSessionTitle(session);
}

export function buildSourceScope(source: SourceSummary, overrideVersionId?: string): V2AskScope {
  const versionId = overrideVersionId || source.latest_version_id || "";
  return {
    kind: "source",
    label: source.title || source.source_name || "未命名资料",
    sourceIds: [source.id],
    sourceVersionIds: versionId ? [versionId] : [],
    sourceScopeId: null,
  };
}

export function buildAllScope(sourceScopeId: string | null = null): V2AskScope {
  return {
    kind: "all",
    label: "全部资料",
    sourceIds: [],
    sourceVersionIds: [],
    sourceScopeId,
  };
}

function cloneAskScope(scope: V2AskScope): V2AskScope {
  return {
    ...(scope.target ? { target: { ...scope.target } } : {}),
    kind: scope.kind,
    label: scope.label,
    sourceIds: [...scope.sourceIds],
    sourceVersionIds: [...scope.sourceVersionIds],
    sourceScopeId: scope.sourceScopeId,
  };
}

export function resolveAskRequestScope(scope: V2AskScope): {
  sourceScopeId?: string;
  sourceVersionIds?: string[];
} {
  const fixedScopeId =
    typeof scope.sourceScopeId === "string" && scope.sourceScopeId.trim().length > 0
      ? scope.sourceScopeId.trim()
      : undefined;
  const explicitVersionIds = Array.isArray(scope.sourceVersionIds)
    ? scope.sourceVersionIds
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter((id) => id.length > 0)
    : [];

  if (scope.kind === "all") {
    return fixedScopeId ? { sourceScopeId: fixedScopeId } : {};
  }

  if (explicitVersionIds.length > 0) {
    return { sourceVersionIds: explicitVersionIds };
  }
  if (fixedScopeId) {
    return { sourceScopeId: fixedScopeId };
  }
  return { sourceVersionIds: [] };
}

function formatLocatorLabel(source: AskResult["sources"][number]): string {
  const loc = source.locator;
  if (loc?.kind === "web") return "联网来源";
  if (loc?.kind === "graph_node") return `概念节点 · ${source.label || "未命名"}`;
  if (loc?.kind === "graph") return "知识脉络";
  if (loc?.kind === "memory") return "学习记忆";
  if (loc?.chunk_index != null) return `片段 ${loc.chunk_index + 1}`;
  if (source.version_number != null) return `第 ${source.version_number} 版`;
  return "原文依据";
}

export function citationsFromAskResult(result: AskResult, threadId: string): V2Citation[] {
  const items = Array.isArray(result.sources) ? result.sources : [];
  return items.map((src, idx) => {
    const loc = src.locator;
    const isExternal = Boolean(src.url && !src.source_id && !src.graph_id && !loc?.graph_id);
    return {
      id: `cite-${threadId}-${Date.now()}-${idx}`,
      title: src.title || src.source_name || src.label || "参考来源",
      locator: formatLocatorLabel(src),
      snippet: src.snippet || src.summary || "",
      sourceId: src.source_id,
      versionId: src.source_version_id,
      versionNumber: src.version_number,
      chunkId: loc?.chunk_id,
      start: loc?.char_start ?? undefined,
      end: loc?.char_end ?? undefined,
      graphId: src.graph_id || loc?.graph_id,
      nodeId: src.node_id || loc?.node_id,
      conceptId: src.concept_id || undefined,
      locatorKind: loc?.kind ?? src.type,
      locatorStatus: loc?.locator_status,
      url: src.url,
      external: isExternal,
    };
  });
}

export function makeUserTurn(
  text: string,
  focusLabel?: string,
  amendments?: ReadonlyArray<string>,
): V2AskTurn {
  const cleanFocus = typeof focusLabel === "string" ? focusLabel.trim() : "";
  const cleanAmendments = normalizeAskAmendments(amendments);
  return {
    id: makeId("u"),
    role: "user",
    text,
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    ...(cleanFocus ? { focusLabel: cleanFocus } : {}),
    ...(cleanAmendments.length > 0 ? { amendments: cleanAmendments } : {}),
  };
}

export function makeAssistantTurn(
  result: AskResult,
  threadId: string,
  extras?: {
    trace?: V2AskTraceStep[];
    reasoning?: string;
    reasoningEffort?: AskReasoningEffort;
    contextUsage?: AskContextUsage | null;
    elapsedMs?: number;
  },
): V2AskTurn {
  const trace =
    Array.isArray(result.trace) && result.trace.length > 0
      ? result.trace
      : extras?.trace && extras.trace.length > 0
        ? extras.trace
        : undefined;
  const reasoning = (result.reasoning || extras?.reasoning || "").trim() || undefined;
  const contextUsage = result.context_usage ?? extras?.contextUsage ?? undefined;
  const reasoningEffort = result.reasoning_effort ?? extras?.reasoningEffort;
  const agentReceipts = sanitizeAgentReceipts(result.agent_receipts);
  return {
    id: makeId("a"),
    role: "assistant",
    text: result.answer || "未生成回答内容。",
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    citations: citationsFromAskResult(result, threadId),
    webUsed: Boolean(result.web_fallback_used),
    hasSources: result.has_sources,
    trace,
    reasoning,
    reasoningEffort,
    contextUsage,
    elapsedMs: extras?.elapsedMs,
    ...(result.partial ? { partial: true } : {}),
    ...(agentReceipts.length > 0 ? { agentReceipts } : {}),
  };
}

function isInterruptedPartialAssistantTurn(
  turn: V2AskTurn | undefined,
  candidateReceiptIds: ReadonlySet<string>,
): boolean {
  if (!turn || turn.role !== "assistant") return false;
  if (turn.partial === true) return true;
  if (
    candidateReceiptIds.size > 0 &&
    Array.isArray(turn.agentReceipts) &&
    turn.agentReceipts.some((r) => candidateReceiptIds.has(r.id))
  ) {
    return true;
  }
  if (turn.text.startsWith("模型未能继续回答。")) return true;
  if (
    Array.isArray(turn.trace) &&
    turn.trace.some(
      (step) =>
        typeof step?.type === "string" &&
        step.type.trim().toLowerCase() === "done" &&
        typeof step.text === "string" &&
        step.text.includes("截断"),
    )
  ) {
    return true;
  }
  return false;
}

function findReusableInterruptedUserTurn(
  turns: ReadonlyArray<V2AskTurn>,
  candidate: AskResumeCandidate,
): V2AskTurn | null {
  const targetQuestion = candidate.question.trim();
  if (!targetQuestion || turns.length === 0) return null;
  const candidateReceiptIds = new Set(
    candidate.receipts.map((r) => r.id).filter((id) => id.length > 0),
  );
  let idx = turns.length - 1;
  while (idx >= 0 && isInterruptedPartialAssistantTurn(turns[idx], candidateReceiptIds)) {
    idx -= 1;
  }
  const tailUser = idx >= 0 ? turns[idx] : undefined;
  if (tailUser?.role === "user" && tailUser.text.trim() === targetQuestion) {
    return tailUser;
  }
  return null;
}

type AskStoreState = {
  sessions: Record<string, V2AskSession>;
  runtimeByThread: Record<string, V2AskRuntime>;
  resumeByThread: Record<string, V2AskResumeState>;
  pendingReceiptSyncs: Record<string, PendingReceiptSync>;
  lastActiveThreadId: string | null;
  setLastActiveThreadId: (threadId: string | null) => void;
  createSession: (scope: V2AskScope, initialDraft?: string) => V2AskSession;
  ensureSourceSession: (scope: V2AskScope) => V2AskSession;
  updateSession: (threadId: string, updater: (session: V2AskSession) => V2AskSession) => void;
  renameSession: (threadId: string, title: string) => void;
  togglePinSession: (threadId: string) => void;
  deleteSession: (threadId: string) => void;
  flushPendingSync: () => Promise<void>;
  hydrateFromWorkspace: (sessions: Record<string, V2AskSession>) => void;
  consumePendingReceiptSync: (turnId: string) => void;
  syncTurnReceiptsFromHistory: (
    threadId: string,
    operations: ReadonlyArray<{ id: string; undone_at: number | null }>,
  ) => void;
  checkThreadResume: (
    threadId: string,
    options?: { preserveNotice?: boolean; clearDismissed?: boolean; rejectedRequestId?: string },
  ) => Promise<AskResumeCandidate | null>;
  resumeInterruptedTask: (
    threadId: string,
    explicitCandidate?: AskResumeCandidate,
  ) => Promise<boolean>;
  dismissResumeCandidate: (threadId: string) => void;
  clearResumeNotice: (threadId: string) => void;
  submitQuestion: (
    threadId: string,
    rawQuestion: string,
    options?: {
      isRetry?: boolean;
      replaceFromIndex?: number;
      focus?: AskFocus;
      focusLabel?: string;
      amendments?: ReadonlyArray<string>;
    },
  ) => Promise<void>;
  amendQuestion: (threadId: string, rawAmendment: string) => Promise<boolean>;
  cancelQuestion: (threadId: string) => void;
  clearRuntimeError: (threadId: string) => void;
};

export const useAskSessionStore = create<AskStoreState>((set, get) => {
  const setThreadRuntime = (
    threadId: string,
    updater: (cur: V2AskRuntime) => V2AskRuntime,
  ) => {
    set((state) => {
      if (!state.sessions[threadId]) return state;
      const cur = state.runtimeByThread[threadId] ?? IDLE_ASK_RUNTIME;
      return {
        runtimeByThread: {
          ...state.runtimeByThread,
          [threadId]: updater(cur),
        },
      };
    });
  };

  const setThreadResume = (
    threadId: string,
    updater: (cur: V2AskResumeState) => V2AskResumeState,
  ) => {
    set((state) => {
      if (!state.sessions[threadId]) return state;
      const cur = state.resumeByThread[threadId] ?? IDLE_ASK_RESUME;
      return {
        resumeByThread: {
          ...state.resumeByThread,
          [threadId]: updater(cur),
        },
      };
    });
  };

  const isCurrentRun = (threadId: string, runRecord: ActiveAskRun): boolean => {
    const current = activeRunControllers.get(threadId);
    if (!current || current !== runRecord || current.requestId !== runRecord.requestId) {
      return false;
    }
    const rt = get().runtimeByThread[threadId];
    if (!rt || rt.activeRequestId !== runRecord.requestId) {
      return false;
    }
    return Boolean(get().sessions[threadId]);
  };

  const setCurrentRunRuntime = (
    threadId: string,
    runRecord: ActiveAskRun,
    updater: (cur: V2AskRuntime) => V2AskRuntime,
  ): void => {
    if (!isCurrentRun(threadId, runRecord)) return;
    set((state) => {
      if (!state.sessions[threadId]) return state;
      const cur = state.runtimeByThread[threadId];
      if (!cur || cur.activeRequestId !== runRecord.requestId) return state;
      if (activeRunControllers.get(threadId) !== runRecord) return state;
      return {
        runtimeByThread: {
          ...state.runtimeByThread,
          [threadId]: updater(cur),
        },
      };
    });
  };

  const buildTerminalRuntime = (
    status: "cancelled" | "error",
    runRecord: ActiveAskRun,
    error = "",
  ): V2AskRuntime => ({
    ...IDLE_ASK_RUNTIME,
    status,
    error,
    stoppedTrace: runRecord.latestTrace,
    lastQuestion: runRecord.question,
    lastAmendments: [...runRecord.amendments],
    lastAgentTaskId: runRecord.agentTaskId,
    lastFocus: runRecord.focus,
    lastFocusLabel: runRecord.focusLabel,
    lastUserTurnId: runRecord.userTurnId,
    lastScopeSnapshot: cloneAskScope(runRecord.scopeSnapshot),
  });

  const handleAbortedRun = (threadId: string, runRecord: ActiveAskRun): void => {
    if (!isCurrentRun(threadId, runRecord) || runRecord.superseded) return;
    if (runRecord.userCancelled) {
      setCurrentRunRuntime(threadId, runRecord, () => buildTerminalRuntime("cancelled", runRecord));
    } else if (runRecord.timedOut) {
      setCurrentRunRuntime(threadId, runRecord, () =>
        buildTerminalRuntime("error", runRecord, "问答请求超时，请重试。"),
      );
    } else {
      setCurrentRunRuntime(threadId, runRecord, () =>
        buildTerminalRuntime("error", runRecord, "请求超时或已中止，请重试。"),
      );
    }
  };

  const executeAskRun = async (threadId: string, runRecord: ActiveAskRun): Promise<void> => {
    const { controller, requestId, agentTaskId, question, amendments, focus, scopeSnapshot } = runRecord;
    const startedAt = Date.now();
    const expire = () => {
      if (activeRunControllers.get(threadId) !== runRecord) return;
      runRecord.timedOut = true;
      controller.abort();
      void api.cancelAskRequest(requestId).catch((err) => {
        console.debug("[KnowNexus][ask] timeout cancelAskRequest best-effort failed", err);
      });
    };
    let deadline = window.setTimeout(expire, ASK_TIMEOUT_MS);
    let extended = false;
    let askAsyncSubmitted = false;
    let shouldCheckResume = false;

    try {
      if (!isCurrentRun(threadId, runRecord)) return;
      if (!get().sessions[threadId]) return;

      // Coordinate window-wide pending writes (notes/boards/annotations) before
      // launching a write-capable A2 agent turn so unsaved drafts are never overwritten.
      let flushResult: { ok: boolean; failed: string[] };
      try {
        flushResult = await flushAllPendingWrites(PRE_SEND_FLUSH_TIMEOUT_MS);
      } catch (flushErr) {
        console.warn("[KnowNexus][ask] pre-send flushAllPendingWrites threw", flushErr);
        flushResult = { ok: false, failed: ["pending-writes"] };
      }

      if (!isCurrentRun(threadId, runRecord)) return;
      if (controller.signal.aborted) {
        handleAbortedRun(threadId, runRecord);
        return;
      }
      if (!flushResult || flushResult.ok !== true) {
        throw new Error(describePendingFlushFailure(flushResult?.failed ?? []));
      }

      const latestSession = get().sessions[threadId];
      if (!latestSession) return;

      const { sourceScopeId, sourceVersionIds } =
        runRecord.explicitRequestScope !== undefined
          ? runRecord.explicitRequestScope
          : resolveAskRequestScope(scopeSnapshot);
      const webSearchEnabled =
        runRecord.webSearchEnabledOverride !== undefined
          ? runRecord.webSearchEnabledOverride
          : latestSession.webEnabled;
      const reasoningEffort =
        runRecord.reasoningEffortOverride !== undefined
          ? (runRecord.reasoningEffortOverride ?? undefined)
          : latestSession.reasoningEffort;

      // A right-pane selection is an isolated, read-only turn. Never rebind the left thread.
      const separateFocus = focus && (sourceScopeId ||
        (sourceVersionIds?.length && !sourceVersionIds.includes(focus.source_version_id)));
      const started = await api.askAsync(
        question,
        true,
        controller.signal,
        separateFocus ? undefined : threadId,
        webSearchEnabled,
        separateFocus ? [focus.source_version_id] : sourceVersionIds,
        requestId,
        separateFocus ? undefined : sourceScopeId,
        reasoningEffort,
        focus,
        {
          agentMode: true,
          ...(!focus && scopeSnapshot.target ? { agentTarget: scopeSnapshot.target } : {}),
          agentTaskId,
          amendments,
          ...(runRecord.resumeRequestId ? { resumeRequestId: runRecord.resumeRequestId } : {}),
        },
      );
      askAsyncSubmitted = true;
      if (!isCurrentRun(threadId, runRecord)) return;
      if (controller.signal.aborted) {
        if (!runRecord.userCancelled && !runRecord.superseded) shouldCheckResume = true;
        handleAbortedRun(threadId, runRecord);
        return;
      }
      if (runRecord.resumeCandidate) {
        const currentSession = get().sessions[threadId];
        if (currentSession) {
          const reusable = findReusableInterruptedUserTurn(
            currentSession.turns,
            runRecord.resumeCandidate,
          );
          if (reusable) {
            runRecord.userTurnId = reusable.id;
            const prevAmendments = reusable.amendments ?? [];
            const amendmentsChanged =
              amendments.length !== prevAmendments.length ||
              amendments.some((item, idx) => item !== prevAmendments[idx]);
            if (amendmentsChanged) {
              get().updateSession(threadId, (cur) => ({
                ...cur,
                turns: cur.turns.map((turn) => {
                  if (turn.id !== reusable.id) return turn;
                  const nextTurn: V2AskTurn = { ...turn };
                  delete nextTurn.amendments;
                  if (amendments.length > 0) nextTurn.amendments = [...amendments];
                  return nextTurn;
                }),
                updatedAt: new Date().toISOString(),
              }));
            }
          } else {
            const userTurn = makeUserTurn(runRecord.resumeCandidate.question, undefined, amendments);
            runRecord.userTurnId = userTurn.id;
            get().updateSession(threadId, (cur) => ({
              ...cur,
              turns: [...cur.turns, userTurn],
              updatedAt: new Date().toISOString(),
            }));
          }
          setCurrentRunRuntime(threadId, runRecord, (cur) => ({
            ...cur,
            lastUserTurnId: runRecord.userTurnId,
          }));
        }
      }
      if (runRecord.resumeRequestId) {
        desktopBridge.window.emitStateSync("ask", threadId);
      }

      let finalResult: AskResult | null = null;
      let latestTrace: V2AskTraceStep[] = [];
      let latestReasoning = "";
      let latestContextUsage: AskContextUsage | null = null;
      let latestElapsedMs: number | undefined;

      while (!controller.signal.aborted && isCurrentRun(threadId, runRecord)) {
        await sleep(ASK_POLL_MS, controller.signal);
        if (!isCurrentRun(threadId, runRecord)) return;
        if (controller.signal.aborted) break;

        const snap: JobSnapshot = await api.job(started.id, controller.signal);
        if (!isCurrentRun(threadId, runRecord)) return;
        if (controller.signal.aborted) break;
        if (!extended && snap.timeout_seconds === 240) {
          extended = true;
          window.clearTimeout(deadline);
          deadline = window.setTimeout(expire, Math.max(0, startedAt + 245_000 - Date.now()));
        }

        let traceUpdated = false;
        if (Array.isArray(snap.trace)) {
          latestTrace = snap.trace;
          runRecord.latestTrace = latestTrace;
          traceUpdated = true;
        }
        const hasPartialReasoning = typeof snap.partial_reasoning === "string";
        if (hasPartialReasoning) {
          latestReasoning = snap.partial_reasoning ?? "";
        }
        const hasPartialAnswer = typeof snap.partial_answer === "string";
        if (snap.context_usage) {
          latestContextUsage = snap.context_usage;
        }
        if (typeof snap.elapsed_ms === "number" && snap.elapsed_ms > 0) {
          latestElapsedMs = snap.elapsed_ms;
        }

        const st = (snap.status || "").toLowerCase();
        if (st === "completed" || st === "done" || st === "succeeded") {
          finalResult = (snap.result as AskResult | null) ?? null;
          break;
        }
        if (st === "cancelled" || st === "canceled") {
          setCurrentRunRuntime(threadId, runRecord, () =>
            buildTerminalRuntime("cancelled", runRecord),
          );
          return;
        }
        if (st === "timeout" || st === "timed_out") {
          throw new Error(snap.error || "问答任务执行超时，请重试。");
        }
        if (st === "failed" || st === "error" || st === "interrupted") {
          throw new Error(
            snap.error || (st === "interrupted" ? "问答任务已中断，请重试。" : "问答任务执行失败"),
          );
        }

        setCurrentRunRuntime(threadId, runRecord, (cur) => ({
          ...cur,
          stageText: typeof snap.stage === "string" ? snap.stage : cur.stageText,
          liveTrace: traceUpdated ? latestTrace : cur.liveTrace,
          liveReasoning: hasPartialReasoning ? latestReasoning : cur.liveReasoning,
          liveAnswer: hasPartialAnswer ? (snap.partial_answer ?? "") : cur.liveAnswer,
          liveContextUsage: latestContextUsage ?? cur.liveContextUsage,
        }));
      }

      if (!isCurrentRun(threadId, runRecord)) return;
      if (controller.signal.aborted) {
        if (!runRecord.userCancelled && !runRecord.superseded) shouldCheckResume = true;
        handleAbortedRun(threadId, runRecord);
        return;
      }
      if (!finalResult) throw new Error("未收到有效回答结果");

      const assistantTurn = makeAssistantTurn(finalResult, threadId, {
        trace: latestTrace,
        reasoning: latestReasoning,
        reasoningEffort,
        contextUsage: latestContextUsage,
        elapsedMs: latestElapsedMs,
      });

      if (!isCurrentRun(threadId, runRecord)) return;
      const returnedScopeId =
        typeof finalResult.source_scope_id === "string" &&
        finalResult.source_scope_id.trim().length > 0
          ? finalResult.source_scope_id.trim()
          : null;

      get().updateSession(threadId, (cur) => ({
        ...cur,
        scope:
          cur.scope.kind === "all" && returnedScopeId
            ? { ...cur.scope, sourceScopeId: returnedScopeId }
            : cur.scope,
        turns: [...cur.turns, assistantTurn],
        updatedAt: new Date().toISOString(),
      }));
      if (assistantTurn.agentReceipts && assistantTurn.agentReceipts.length > 0) {
        const receipts = assistantTurn.agentReceipts;
        set((state) => ({
          pendingReceiptSyncs: {
            ...state.pendingReceiptSyncs,
            [assistantTurn.id]: {
              threadId,
              turnId: assistantTurn.id,
              receipts,
            },
          },
        }));
      }
      if (finalResult.partial === true) {
        shouldCheckResume = true;
      }
      setCurrentRunRuntime(threadId, runRecord, () => IDLE_ASK_RUNTIME);
    } catch (err) {
      if (!isCurrentRun(threadId, runRecord)) return;
      if (controller.signal.aborted) {
        if (!runRecord.userCancelled && !runRecord.superseded) shouldCheckResume = true;
        handleAbortedRun(threadId, runRecord);
      } else {
        const httpStatus = readHttpStatus(err);
        const isExpiredOrConflict =
          Boolean(runRecord.resumeRequestId) &&
          ((!askAsyncSubmitted && (httpStatus === 409 || httpStatus === 404 || httpStatus === 410)) ||
            (askAsyncSubmitted && isResumeConflictMessage(err)));
        if (isExpiredOrConflict) {
          const notice = formatResumeExpiredNotice(err, httpStatus ?? 409);
          setCurrentRunRuntime(threadId, runRecord, () => IDLE_ASK_RUNTIME);
          if (activeRunControllers.get(threadId) === runRecord) {
            activeRunControllers.delete(threadId);
          }
          setThreadResume(threadId, () => ({
            status: "idle",
            candidate: null,
            notice,
            dismissedRequestId: null,
          }));
          await get().checkThreadResume(threadId, {
            preserveNotice: true,
            clearDismissed: true,
            rejectedRequestId: runRecord.resumeRequestId,
          });
          return;
        }
        if (runRecord.resumeCandidate && !askAsyncSubmitted) {
          const restored = runRecord.resumeCandidate;
          setThreadResume(threadId, () => ({
            status: "ready",
            candidate: restored,
            notice: "",
            dismissedRequestId: null,
          }));
          setCurrentRunRuntime(threadId, runRecord, () => ({
            ...buildTerminalRuntime(
              "error",
              runRecord,
              errorMessage(err, "问答请求失败，请检查模型配置或后端连接"),
            ),
            lastQuestion: "",
          }));
          return;
        }
        shouldCheckResume = true;
        setCurrentRunRuntime(threadId, runRecord, () =>
          buildTerminalRuntime(
            "error",
            runRecord,
            errorMessage(err, "问答请求失败，请检查模型配置或后端连接"),
          ),
        );
      }
    } finally {
      window.clearTimeout(deadline);
      const wasActive = activeRunControllers.get(threadId) === runRecord;
      if (wasActive) {
        activeRunControllers.delete(threadId);
      }
      if (
        wasActive &&
        shouldCheckResume &&
        !runRecord.superseded &&
        !runRecord.userCancelled
      ) {
        await get().checkThreadResume(threadId, { clearDismissed: true });
      }
    }
  };

  return {
    sessions: readStoredSessions(),
    runtimeByThread: {},
    resumeByThread: {},
    pendingReceiptSyncs: {},
    lastActiveThreadId: readLastActiveThreadId(),

    setLastActiveThreadId: (threadId) => {
      const normalized = threadId && threadId.trim() ? threadId.trim() : null;
      if (get().lastActiveThreadId === normalized) return;
      persistLastActiveThreadId(normalized);
      set({ lastActiveThreadId: normalized });
    },

    createSession: (scope, initialDraft = "") => {
      const session: V2AskSession = {
        threadId: makeId("ask"),
        scope: scope.kind === "all" ? { ...scope, sourceScopeId: null } : scope,
        turns: [],
        draft: initialDraft,
        webEnabled: false,
        reasoningEffort: "medium",
        updatedAt: new Date().toISOString(),
      };
      const next = { ...get().sessions, [session.threadId]: session };
      persistSessions(next);
      set({ sessions: next });
      scheduleAskSessionSync(session);
      return session;
    },

    ensureSourceSession: (scope) => {
      const existing = Object.values(get().sessions)
        .filter(
          (s) =>
            s.scope.kind === "source" &&
            s.scope.sourceIds[0] === scope.sourceIds[0] &&
            (!scope.sourceVersionIds[0] || s.scope.sourceVersionIds[0] === scope.sourceVersionIds[0]),
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      if (existing) return existing;
      return get().createSession(scope);
    },

    updateSession: (threadId, updater) => {
      const current = get().sessions[threadId];
      if (!current) return;
      const updated = updater(current);
      const next = { ...get().sessions, [threadId]: updated };
      persistSessions(next);
      set({ sessions: next });
      scheduleAskSessionSync(updated);
    },

    renameSession: (threadId, title) => {
      const current = get().sessions[threadId];
      if (!current) return;
      const cleanTitle = (title ?? "").trim().slice(0, 80);
      const nextSession: V2AskSession = { ...current };
      if (cleanTitle) {
        nextSession.customTitle = cleanTitle;
      } else {
        delete nextSession.customTitle;
      }
      const next = { ...get().sessions, [threadId]: nextSession };
      persistSessions(next);
      set({ sessions: next });
      scheduleAskSessionSync(nextSession);
    },

    togglePinSession: (threadId) => {
      const current = get().sessions[threadId];
      if (!current) return;
      const nextSession: V2AskSession = { ...current };
      if (current.pinned) {
        delete nextSession.pinned;
      } else {
        nextSession.pinned = true;
      }
      const next = { ...get().sessions, [threadId]: nextSession };
      persistSessions(next);
      set({ sessions: next });
      scheduleAskSessionSync(nextSession);
    },

    deleteSession: (threadId) => {
      const active = activeRunControllers.get(threadId);
      if (active) {
        active.userCancelled = true;
        active.superseded = true;
        activeRunControllers.delete(threadId);
        active.controller.abort();
        void api.cancelAskRequest(active.requestId).catch((err) => {
          console.debug("[KnowNexus][ask] cancelAskRequest best-effort failed", err);
        });
      }
      const next = { ...get().sessions };
      delete next[threadId];
      const nextRuntime = { ...get().runtimeByThread };
      delete nextRuntime[threadId];
      invalidateResumeCheck(threadId);
      const nextResume = { ...get().resumeByThread };
      delete nextResume[threadId];
      const nextPendingReceiptSyncs: Record<string, PendingReceiptSync> = {};
      for (const [turnId, entry] of Object.entries(get().pendingReceiptSyncs)) {
        if (entry.threadId !== threadId) nextPendingReceiptSyncs[turnId] = entry;
      }
      const nextLastActive = get().lastActiveThreadId === threadId ? null : get().lastActiveThreadId;
      if (nextLastActive !== get().lastActiveThreadId) {
        persistLastActiveThreadId(nextLastActive);
      }
      persistSessions(next);
      set({
        sessions: next,
        runtimeByThread: nextRuntime,
        resumeByThread: nextResume,
        pendingReceiptSyncs: nextPendingReceiptSyncs,
        lastActiveThreadId: nextLastActive,
      });
      const pending = sessionSyncTimers.get(threadId);
      if (pending) {
        clearTimeout(pending);
        sessionSyncTimers.delete(threadId);
      }
      failedSyncThreads.delete(threadId);
      const syncDelete = (): Promise<void> =>
        api
          .workspaceDeleteAskSession(threadId)
          .then(() => {
            desktopBridge.window.emitStateSync("ask", threadId);
          })
          .catch((err) => {
            reportWriteFailure({
              scope: "ask:delete",
              title: "删除问答会话同步失败",
              error: err,
              onRetry: () => syncDelete(),
            });
          });
      void syncDelete();
    },

    flushPendingSync: async () => {
      // The editor debounce must drain before enumerating pending session PUTs.
      // Separate flush handlers run concurrently and cannot enforce this order.
      for (const draft of composerDrafts) if (draft.dirty()) draft.flush();
      const threadIds = new Set<string>([
        ...sessionSyncTimers.keys(),
        ...failedSyncThreads.values(),
        ...inFlightSyncThreads.values(),
      ]);
      if (threadIds.size === 0) return;
      const results = await Promise.allSettled(
        Array.from(threadIds).map(async (threadId) => {
          const pendingTimer = sessionSyncTimers.get(threadId);
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            sessionSyncTimers.delete(threadId);
            await syncAskSessionNow(threadId, { rethrow: true });
            return;
          }
          if (failedSyncThreads.has(threadId)) {
            await syncAskSessionNow(threadId, { rethrow: true });
            return;
          }
          const inFlight = inFlightSyncPromises.get(threadId);
          if (inFlight) {
            await inFlight;
            if (failedSyncThreads.has(threadId)) {
              await syncAskSessionNow(threadId, { rethrow: true });
            }
          }
        }),
      );
      const rejected = results.find((r) => r.status === "rejected");
      if (rejected && rejected.status === "rejected") {
        throw rejected.reason;
      }
    },

    hydrateFromWorkspace: (serverSessions) => {
      const current = get().sessions;
      const runtimeByThread = get().runtimeByThread;
      const pendingSyncIds = new Set<string>([
        ...sessionSyncTimers.keys(),
        ...inFlightSyncThreads.values(),
        ...failedSyncThreads.values(),
      ]);
      const merged = mergeHydratedAskSessions(
        serverSessions,
        current,
        runtimeByThread,
        pendingSyncIds,
      );
      const nextRuntime: Record<string, V2AskRuntime> = {};
      for (const [threadId, rt] of Object.entries(runtimeByThread)) {
        if (merged[threadId]) nextRuntime[threadId] = rt;
      }
      const nextResume: Record<string, V2AskResumeState> = {};
      for (const [threadId, rs] of Object.entries(get().resumeByThread)) {
        if (merged[threadId]) nextResume[threadId] = rs;
        else invalidateResumeCheck(threadId);
      }

      persistSessions(merged);
      set({ sessions: merged, runtimeByThread: nextRuntime, resumeByThread: nextResume });
    },

    checkThreadResume: async (threadId, options) => {
      if (!threadId || !get().sessions[threadId]) return null;
      if (typeof api.askThreadResume !== "function") return null;
      const rt = get().runtimeByThread[threadId];
      if (
        activeRunControllers.has(threadId) ||
        rt?.status === "running" ||
        rt?.status === "cancelling"
      ) {
        invalidateResumeCheck(threadId);
        setThreadResume(threadId, (cur) => ({
          ...cur,
          status: "idle",
          candidate: null,
        }));
        return null;
      }

      const seq = invalidateResumeCheck(threadId);
      const controller = new AbortController();
      resumeCheckControllers.set(threadId, controller);
      const preserveNotice = options?.preserveNotice === true;
      const clearDismissed = options?.clearDismissed === true;

      setThreadResume(threadId, (cur) => ({
        status: "loading",
        candidate: cur.candidate,
        notice: preserveNotice ? cur.notice : "",
        dismissedRequestId: clearDismissed ? null : cur.dismissedRequestId,
      }));

      try {
        const raw = await api.askThreadResume(threadId, controller.signal);
        const latestRt = get().runtimeByThread[threadId];
        if (
          controller.signal.aborted ||
          resumeCheckSeqByThread.get(threadId) !== seq ||
          !get().sessions[threadId] ||
          activeRunControllers.has(threadId) ||
          latestRt?.status === "running" ||
          latestRt?.status === "cancelling"
        ) {
          return null;
        }
        const parsedCandidate = sanitizeAskResumeCandidate(raw, threadId);
        const candidate =
          parsedCandidate &&
          options?.rejectedRequestId &&
          parsedCandidate.request_id === options.rejectedRequestId
            ? null
            : parsedCandidate;
        setThreadResume(threadId, (cur) => ({
          status: "ready",
          candidate,
          notice: preserveNotice ? cur.notice : "",
          dismissedRequestId:
            !clearDismissed && candidate && cur.dismissedRequestId === candidate.request_id
              ? cur.dismissedRequestId
              : null,
        }));
        return candidate;
      } catch {
        if (
          controller.signal.aborted ||
          resumeCheckSeqByThread.get(threadId) !== seq ||
          !get().sessions[threadId]
        ) {
          return null;
        }
        setThreadResume(threadId, (cur) => ({
          status: "error",
          candidate: null,
          notice: preserveNotice ? cur.notice : "",
          dismissedRequestId: cur.dismissedRequestId,
        }));
        return null;
      } finally {
        if (resumeCheckControllers.get(threadId) === controller) {
          resumeCheckControllers.delete(threadId);
        }
      }
    },

    dismissResumeCandidate: (threadId) => {
      const candidate = get().resumeByThread[threadId]?.candidate;
      setThreadResume(threadId, (cur) => ({
        ...cur,
        notice: "",
        dismissedRequestId: candidate ? candidate.request_id : cur.dismissedRequestId,
      }));
    },

    clearResumeNotice: (threadId) => {
      setThreadResume(threadId, (cur) => (cur.notice ? { ...cur, notice: "" } : cur));
    },

    resumeInterruptedTask: async (threadId, explicitCandidate) => {
      const session = get().sessions[threadId];
      if (!session) return false;
      const existingRuntime = get().runtimeByThread[threadId];
      if (
        activeRunControllers.has(threadId) ||
        existingRuntime?.status === "running" ||
        existingRuntime?.status === "cancelling"
      ) {
        return false;
      }
      const candidate = sanitizeAskResumeCandidate(
        explicitCandidate ?? get().resumeByThread[threadId]?.candidate,
        threadId,
      );
      if (!candidate) return false;

      invalidateResumeCheck(threadId);
      setThreadResume(threadId, () => IDLE_ASK_RESUME);
      get().setLastActiveThreadId(threadId);

      const amendments = normalizeAskAmendments(candidate.amendments);
      const userTurnId = findReusableInterruptedUserTurn(session.turns, candidate)?.id;

      const explicitRequestScope: { sourceScopeId?: string; sourceVersionIds?: string[] } =
        candidate.source_scope_id
          ? { sourceScopeId: candidate.source_scope_id }
          : candidate.source_version_ids !== null
            ? { sourceVersionIds: [...candidate.source_version_ids] }
            : {};

      const scopeSnapshot: V2AskScope = candidate.source_scope_id
        ? {
            ...cloneAskScope(session.scope),
            kind: "all",
            sourceScopeId: candidate.source_scope_id,
            sourceVersionIds: [],
          }
        : candidate.source_version_ids !== null
          ? {
              ...cloneAskScope(session.scope),
              kind: candidate.source_version_ids.length === 1 ? "source" : "selected",
              sourceVersionIds: [...candidate.source_version_ids],
              sourceScopeId: null,
            }
          : cloneAskScope(session.scope);

      // Resume the original object even when another window has changed the current scope.
      if (candidate.agent_target) scopeSnapshot.target = { ...candidate.agent_target };
      else delete scopeSnapshot.target;

      const rawEffort = candidate.reasoning_effort;
      const reasoningEffortOverride: AskReasoningEffort | null =
        rawEffort === "off" || rawEffort === "low" || rawEffort === "medium" || rawEffort === "high"
          ? rawEffort
          : null;

      const controller = new AbortController();
      let requestId = createAskRequestId();
      if (requestId === candidate.request_id) requestId = createAskRequestId();
      const runRecord: ActiveAskRun = {
        controller,
        requestId,
        agentTaskId: candidate.agent_task_id,
        question: candidate.question,
        amendments,
        userTurnId,
        scopeSnapshot,
        explicitRequestScope,
        webSearchEnabledOverride: candidate.web_search_enabled,
        reasoningEffortOverride,
        resumeRequestId: candidate.request_id,
        resumeCandidate: candidate,
        userCancelled: false,
        superseded: false,
        timedOut: false,
      };
      activeRunControllers.set(threadId, runRecord);

      setThreadRuntime(threadId, () => ({
        status: "running",
        activeRequestId: requestId,
        activeAgentTaskId: candidate.agent_task_id,
        stageText: "",
        liveTrace: [],
        liveReasoning: "",
        liveAnswer: "",
        liveContextUsage: null,
        error: "",
        lastQuestion: candidate.question,
        lastAmendments: [...amendments],
        lastAgentTaskId: candidate.agent_task_id,
        lastUserTurnId: userTurnId,
        lastScopeSnapshot: cloneAskScope(scopeSnapshot),
        startedAt: Date.now(),
      }));

      await executeAskRun(threadId, runRecord);
      return true;
    },

    clearRuntimeError: (threadId) => {
      setThreadRuntime(threadId, (cur) =>
        cur.status === "error" || cur.status === "cancelled"
          ? { ...cur, status: "idle", error: "" }
          : cur,
      );
    },

    consumePendingReceiptSync: (turnId) => {
      if (!turnId || !get().pendingReceiptSyncs[turnId]) return;
      set((state) => {
        if (!state.pendingReceiptSyncs[turnId]) return state;
        const next = { ...state.pendingReceiptSyncs };
        delete next[turnId];
        return { pendingReceiptSyncs: next };
      });
    },

    syncTurnReceiptsFromHistory: (threadId, operations) => {
      const current = get().sessions[threadId];
      if (!current || !Array.isArray(operations) || operations.length === 0) return;
      const undoneById = new Map<string, boolean>();
      for (const op of operations) {
        if (typeof op?.id === "string" && op.id.trim()) {
          undoneById.set(op.id.trim(), op.undone_at !== null && Number.isFinite(op.undone_at));
        }
      }
      if (undoneById.size === 0) return;
      let changed = false;
      const nextTurns = current.turns.map((turn) => {
        if (turn.role !== "assistant" || !turn.agentReceipts || turn.agentReceipts.length === 0) {
          return turn;
        }
        let turnChanged = false;
        const nextReceipts = turn.agentReceipts.map((receipt) => {
          const nextUndone = undoneById.get(receipt.id);
          if (!nextUndone || receipt.undone) return receipt;
          turnChanged = true;
          return { ...receipt, undone: nextUndone };
        });
        if (!turnChanged) return turn;
        changed = true;
        return { ...turn, agentReceipts: nextReceipts };
      });
      if (!changed) return;
      // Receipt state is derived from the server's operation log. Saving this
      // projection as a whole chat would overwrite edits from the other window.
      const sessions = { ...get().sessions, [threadId]: { ...current, turns: nextTurns } };
      persistSessions(sessions);
      set({ sessions });
    },

    cancelQuestion: (threadId) => {
      const active = activeRunControllers.get(threadId);
      if (!active || active.userCancelled) return;
      active.userCancelled = true;
      setCurrentRunRuntime(threadId, active, (cur) => ({
        ...cur,
        status: "cancelling",
        stageText: "正在取消…",
      }));
      active.controller.abort();
      if (active.requestId) {
        void api.cancelAskRequest(active.requestId).catch((err) => {
          console.debug("[KnowNexus][ask] cancelAskRequest best-effort failed", err);
        });
      }
    },

    amendQuestion: (threadId, rawAmendment) => {
      const cleanAmendment = (rawAmendment ?? "").trim().slice(0, MAX_ASK_AMENDMENT_LENGTH);
      const session = get().sessions[threadId];
      const existingRuntime = get().runtimeByThread[threadId];
      const active = activeRunControllers.get(threadId);
      if (
        !cleanAmendment ||
        !session ||
        !active ||
        active.userCancelled ||
        active.superseded ||
        existingRuntime?.status !== "running"
      ) {
        return Promise.resolve(false);
      }
      if (active.amendments.length >= MAX_ASK_AMENDMENTS) {
        return Promise.resolve(false);
      }

      get().setLastActiveThreadId(threadId);
      const nextAmendments = [...active.amendments, cleanAmendment];
      const nextRequestId = createAskRequestId();
      const nextController = new AbortController();
      const nextRun: ActiveAskRun = {
        controller: nextController,
        requestId: nextRequestId,
        agentTaskId: active.agentTaskId,
        question: active.question,
        amendments: nextAmendments,
        focus: active.focus,
        focusLabel: active.focusLabel,
        userTurnId: active.userTurnId,
        scopeSnapshot: cloneAskScope(active.scopeSnapshot),
        explicitRequestScope: active.explicitRequestScope
          ? {
              ...(active.explicitRequestScope.sourceScopeId
                ? { sourceScopeId: active.explicitRequestScope.sourceScopeId }
                : {}),
              ...(active.explicitRequestScope.sourceVersionIds !== undefined
                ? { sourceVersionIds: [...active.explicitRequestScope.sourceVersionIds] }
                : {}),
            }
          : undefined,
        webSearchEnabledOverride: active.webSearchEnabledOverride,
        reasoningEffortOverride: active.reasoningEffortOverride,
        userCancelled: false,
        superseded: false,
        timedOut: false,
      };

      // Switch active request identity BEFORE aborting the previous controller so
      // any synchronous or microtask abort handler on the old run is fenced out.
      active.superseded = true;
      activeRunControllers.set(threadId, nextRun);

      setThreadRuntime(threadId, () => ({
        status: "running",
        activeRequestId: nextRequestId,
        activeAgentTaskId: nextRun.agentTaskId,
        stageText: "",
        liveTrace: [],
        liveReasoning: "",
        liveAnswer: "",
        liveContextUsage: null,
        error: "",
        lastQuestion: nextRun.question,
        lastAmendments: [...nextAmendments],
        lastAgentTaskId: nextRun.agentTaskId,
        lastFocus: nextRun.focus,
        lastFocusLabel: nextRun.focusLabel,
        lastUserTurnId: nextRun.userTurnId,
        lastScopeSnapshot: cloneAskScope(nextRun.scopeSnapshot),
        startedAt: Date.now(),
      }));

      get().updateSession(threadId, (cur) => {
        let updatedTurn = false;
        const nextTurns = cur.turns.map((turn) => {
          if (turn.role === "user" && nextRun.userTurnId && turn.id === nextRun.userTurnId) {
            updatedTurn = true;
            return { ...turn, amendments: [...nextAmendments] };
          }
          return turn;
        });
        if (!updatedTurn) {
          for (let i = nextTurns.length - 1; i >= 0; i -= 1) {
            if (nextTurns[i].role === "user") {
              nextTurns[i] = { ...nextTurns[i], amendments: [...nextAmendments] };
              break;
            }
          }
        }
        return {
          ...cur,
          turns: nextTurns,
          draft: "",
          updatedAt: new Date().toISOString(),
        };
      });

      active.controller.abort();
      if (active.requestId) {
        void api.cancelAskRequest(active.requestId).catch((err) => {
          console.debug("[KnowNexus][ask] amend cancelAskRequest best-effort failed", err);
        });
      }

      return executeAskRun(threadId, nextRun).then(() => true);
    },

    submitQuestion: async (threadId, rawQuestion, options) => {
      const question = (rawQuestion ?? "").trim();
      const session = get().sessions[threadId];
      if (!question || !session) return;
      get().setLastActiveThreadId(threadId);
      const existingRuntime = get().runtimeByThread[threadId];
      if (existingRuntime?.status === "running" || existingRuntime?.status === "cancelling") {
        return;
      }
      invalidateResumeCheck(threadId);
      setThreadResume(threadId, () => IDLE_ASK_RESUME);

      const isRetry = options?.isRetry === true;
      const replaceFromIndex = options?.replaceFromIndex;
      const focus = isRetry ? (options?.focus ?? existingRuntime?.lastFocus) : options?.focus;
      const focusLabel = isRetry
        ? (options?.focusLabel?.trim() || existingRuntime?.lastFocusLabel)
        : options?.focusLabel?.trim() || undefined;
      const amendments = isRetry
        ? normalizeAskAmendments(options?.amendments ?? existingRuntime?.lastAmendments ?? [])
        : normalizeAskAmendments(options?.amendments ?? []);
      const scopeSnapshot =
        isRetry && existingRuntime?.lastScopeSnapshot
          ? cloneAskScope(existingRuntime.lastScopeSnapshot)
          : cloneAskScope(session.scope);

      let userTurnId: string | undefined = isRetry ? existingRuntime?.lastUserTurnId : undefined;
      if (typeof replaceFromIndex === "number" && replaceFromIndex >= 0) {
        const userTurn = makeUserTurn(question, focusLabel, amendments);
        userTurnId = userTurn.id;
        get().updateSession(threadId, (cur) => ({
          ...cur,
          turns: [...cur.turns.slice(0, replaceFromIndex), userTurn],
          updatedAt: new Date().toISOString(),
        }));
      } else if (!isRetry) {
        const userTurn = makeUserTurn(question, focusLabel, amendments);
        userTurnId = userTurn.id;
        get().updateSession(threadId, (cur) => ({
          ...cur,
          turns: [...cur.turns, userTurn],
          draft: "",
          updatedAt: new Date().toISOString(),
        }));
      } else if (!userTurnId) {
        const lastUser = [...session.turns].reverse().find((t) => t.role === "user");
        userTurnId = lastUser?.id;
      }

      const controller = new AbortController();
      const requestId = createAskRequestId();
      const agentTaskId =
        isRetry && isAsciiUuid(existingRuntime?.lastAgentTaskId)
          ? existingRuntime.lastAgentTaskId
          : createAgentTaskId(requestId);
      const runRecord: ActiveAskRun = {
        controller,
        requestId,
        agentTaskId,
        question,
        amendments,
        focus,
        focusLabel,
        userTurnId,
        scopeSnapshot,
        userCancelled: false,
        superseded: false,
        timedOut: false,
      };
      activeRunControllers.set(threadId, runRecord);

      setThreadRuntime(threadId, () => ({
        status: "running",
        activeRequestId: requestId,
        activeAgentTaskId: agentTaskId,
        stageText: "",
        liveTrace: [],
        liveReasoning: "",
        liveAnswer: "",
        liveContextUsage: null,
        error: "",
        lastQuestion: question,
        lastAmendments: [...amendments],
        lastAgentTaskId: agentTaskId,
        lastFocus: focus,
        lastFocusLabel: focusLabel,
        lastUserTurnId: userTurnId,
        lastScopeSnapshot: cloneAskScope(scopeSnapshot),
        startedAt: Date.now(),
      }));

      await executeAskRun(threadId, runRecord);
    },
  };
});

registerPendingFlush("ask-sessions", () => useAskSessionStore.getState().flushPendingSync(),
  () => !sessionSyncTimers.size && !failedSyncThreads.size && !inFlightSyncThreads.size &&
    !Array.from(composerDrafts).some((draft) => draft.dirty()));
