import { create } from "zustand";
import { api, createAskRequestId } from "../../api";
import type {
  AskContextUsage,
  AskFocus,
  AskReasoningEffort,
  AskResult,
  AskTraceStep,
  JobSnapshot,
  SourceSummary,
} from "../../types";
import { desktopBridge } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { resolveAskSessionTitle, sanitizeAskTurnRecord } from "../lib/askTelemetry";
import { selectDefaultAskSession } from "../lib/citationPreview";
import { errorMessage } from "../lib/format";
import { reportWriteFailure } from "./uiStore";

export { selectDefaultAskSession };

export type V2AskScope = {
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

export type V2AskTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  focusLabel?: string;
  citations?: V2Citation[];
  webUsed?: boolean;
  hasSources?: boolean;
  trace?: V2AskTraceStep[];
  reasoning?: string;
  reasoningEffort?: AskReasoningEffort;
  contextUsage?: AskContextUsage | null;
  elapsedMs?: number;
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
  stageText: string;
  liveTrace: V2AskTraceStep[];
  liveReasoning: string;
  liveAnswer: string;
  liveContextUsage: AskContextUsage | null;
  error: string;
  lastQuestion: string;
  lastFocus?: AskFocus;
  lastFocusLabel?: string;
  startedAt: number | null;
};

export const IDLE_ASK_RUNTIME: V2AskRuntime = {
  status: "idle",
  stageText: "",
  liveTrace: [],
  liveReasoning: "",
  liveAnswer: "",
  liveContextUsage: null,
  error: "",
  lastQuestion: "",
  startedAt: null,
};

const STORE_KEY = "nexus-v2-ask-sessions";
const LEGACY_KEY = "nexus-ask-sessions-v1";
const LAST_ACTIVE_THREAD_KEY = "nexus-v2-ask-active-thread";
const ASK_TIMEOUT_MS = 125_000;
const ASK_POLL_MS = 180;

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
    if (clean) out.push(clean);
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

const sessionSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inFlightSyncThreads = new Set<string>();
const inFlightSyncPromises = new Map<string, Promise<void>>();
const failedSyncThreads = new Set<string>();
const activeRunControllers = new Map<
  string,
  { controller: AbortController; requestId: string; userCancelled: boolean }
>();

async function syncAskSessionNow(threadId: string, options?: { rethrow?: boolean }): Promise<void> {
  const rethrow = options?.rethrow === true;
  const pendingTimer = sessionSyncTimers.get(threadId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    sessionSyncTimers.delete(threadId);
  }
  const latest = useAskSessionStore.getState().sessions[threadId];
  if (!latest) {
    failedSyncThreads.delete(threadId);
    return;
  }
  inFlightSyncThreads.add(threadId);
  const run = (async () => {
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
    } finally {
      inFlightSyncThreads.delete(threadId);
    }
  })();
  inFlightSyncPromises.set(threadId, run);
  try {
    await run;
  } finally {
    if (inFlightSyncPromises.get(threadId) === run) {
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
    const remoteSession = merged[threadId];
    const hasPendingSync = pendingSyncIds.has(threadId);
    const isRunning =
      runtimeByThread[threadId]?.status === "running" ||
      runtimeByThread[threadId]?.status === "cancelling";

    if (!remoteSession) {
      // Do not resurrect sessions that were deleted remotely; keep only active
      // local runs or freshly created/edited sessions that have not synced yet.
      if (hasPendingSync || isRunning) {
        merged[threadId] = cleanLocal;
      }
      continue;
    }

    const localHasMoreTurns = cleanLocal.turns.length > remoteSession.turns.length;
    const localIsNewer = cleanLocal.updatedAt > remoteSession.updatedAt;
    if (hasPendingSync || isRunning || localHasMoreTurns || localIsNewer) {
      merged[threadId] = cleanLocal;
    } else if (cleanLocal.pinned || cleanLocal.customTitle) {
      merged[threadId] = {
        ...remoteSession,
        ...(remoteSession.pinned !== undefined ? {} : cleanLocal.pinned ? { pinned: true } : {}),
        ...(remoteSession.customTitle
          ? {}
          : cleanLocal.customTitle
            ? { customTitle: cleanLocal.customTitle }
            : {}),
      };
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

export function makeUserTurn(text: string, focusLabel?: string): V2AskTurn {
  const cleanFocus = typeof focusLabel === "string" ? focusLabel.trim() : "";
  return {
    id: makeId("u"),
    role: "user",
    text,
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    ...(cleanFocus ? { focusLabel: cleanFocus } : {}),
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
    extras?.trace && extras.trace.length > 0
      ? extras.trace
      : Array.isArray(result.trace) && result.trace.length > 0
        ? result.trace
        : undefined;
  const reasoning = (result.reasoning || extras?.reasoning || "").trim() || undefined;
  const contextUsage = result.context_usage ?? extras?.contextUsage ?? undefined;
  const reasoningEffort = result.reasoning_effort ?? extras?.reasoningEffort;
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
  };
}

type AskStoreState = {
  sessions: Record<string, V2AskSession>;
  runtimeByThread: Record<string, V2AskRuntime>;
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
  submitQuestion: (
    threadId: string,
    rawQuestion: string,
    options?: {
      isRetry?: boolean;
      replaceFromIndex?: number;
      focus?: AskFocus;
      focusLabel?: string;
    },
  ) => Promise<void>;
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

  return {
    sessions: readStoredSessions(),
    runtimeByThread: {},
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
        scope,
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
        active.controller.abort();
        activeRunControllers.delete(threadId);
        void api.cancelAskRequest(active.requestId).catch((err) => {
          console.debug("[KnowNexus][ask] cancelAskRequest best-effort failed", err);
        });
      }
      const next = { ...get().sessions };
      delete next[threadId];
      const nextRuntime = { ...get().runtimeByThread };
      delete nextRuntime[threadId];
      const nextLastActive = get().lastActiveThreadId === threadId ? null : get().lastActiveThreadId;
      if (nextLastActive !== get().lastActiveThreadId) {
        persistLastActiveThreadId(nextLastActive);
      }
      persistSessions(next);
      set({ sessions: next, runtimeByThread: nextRuntime, lastActiveThreadId: nextLastActive });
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

      persistSessions(merged);
      set({ sessions: merged, runtimeByThread: nextRuntime });
    },

    clearRuntimeError: (threadId) => {
      setThreadRuntime(threadId, (cur) =>
        cur.status === "error" || cur.status === "cancelled"
          ? { ...cur, status: "idle", error: "" }
          : cur,
      );
    },

    cancelQuestion: (threadId) => {
      const active = activeRunControllers.get(threadId);
      if (!active) return;
      active.userCancelled = true;
      setThreadRuntime(threadId, (cur) => ({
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

    submitQuestion: async (threadId, rawQuestion, options) => {
      const question = (rawQuestion ?? "").trim();
      const session = get().sessions[threadId];
      if (!question || !session) return;
      get().setLastActiveThreadId(threadId);
      const existingRuntime = get().runtimeByThread[threadId];
      if (existingRuntime?.status === "running" || existingRuntime?.status === "cancelling") {
        return;
      }

      const isRetry = options?.isRetry === true;
      const replaceFromIndex = options?.replaceFromIndex;
      const focusLabel = options?.focusLabel?.trim() || undefined;

      setThreadRuntime(threadId, () => ({
        status: "running",
        stageText: "正在准备检索范围…",
        liveTrace: [],
        liveReasoning: "",
        liveAnswer: "",
        liveContextUsage: null,
        error: "",
        lastQuestion: question,
        lastFocus: options?.focus,
        lastFocusLabel: focusLabel,
        startedAt: Date.now(),
      }));

      if (typeof replaceFromIndex === "number" && replaceFromIndex >= 0) {
        get().updateSession(threadId, (cur) => ({
          ...cur,
          turns: [...cur.turns.slice(0, replaceFromIndex), makeUserTurn(question, focusLabel)],
          updatedAt: new Date().toISOString(),
        }));
      } else if (!isRetry) {
        get().updateSession(threadId, (cur) => ({
          ...cur,
          turns: [...cur.turns, makeUserTurn(question, focusLabel)],
          draft: "",
          updatedAt: new Date().toISOString(),
        }));
      }

      const controller = new AbortController();
      const requestId = createAskRequestId();
      const runRecord = { controller, requestId, userCancelled: false };
      activeRunControllers.set(threadId, runRecord);
      const deadline = window.setTimeout(() => controller.abort(), ASK_TIMEOUT_MS);

      try {
        const latestSession = get().sessions[threadId] ?? session;
        let sourceScopeId = latestSession.scope.sourceScopeId ?? undefined;
        const sourceVersionIds =
          latestSession.scope.sourceVersionIds.length > 0
            ? latestSession.scope.sourceVersionIds
            : undefined;

        if (latestSession.scope.kind === "all" && !sourceScopeId) {
          try {
            const createdScope = await api.createAskScope("all_latest");
            sourceScopeId = createdScope.id;
            get().updateSession(threadId, (cur) => ({
              ...cur,
              scope: { ...cur.scope, sourceScopeId: createdScope.id },
            }));
          } catch {
            // Fallback to default all-database query if scope creation fails.
          }
        }

        const reasoningEffort = latestSession.reasoningEffort;
        setThreadRuntime(threadId, (cur) => ({
          ...cur,
          stageText: "正在检索资料并推理回答…",
        }));

        const started = await api.askAsync(
          question,
          true,
          controller.signal,
          threadId,
          latestSession.webEnabled,
          sourceScopeId ? undefined : sourceVersionIds,
          requestId,
          sourceScopeId,
          reasoningEffort,
          options?.focus,
        );

        let finalResult: AskResult | null = null;
        let latestTrace: V2AskTraceStep[] = [];
        let latestReasoning = "";
        let latestContextUsage: AskContextUsage | null = null;
        let latestElapsedMs: number | undefined;

        while (!controller.signal.aborted) {
          await sleep(ASK_POLL_MS, controller.signal);
          const snap: JobSnapshot = await api.job(started.id, controller.signal);
          let traceUpdated = false;
          if (Array.isArray(snap.trace) && snap.trace.length > 0) {
            latestTrace = snap.trace;
            traceUpdated = true;
          }
          if (typeof snap.partial_reasoning === "string" && snap.partial_reasoning.length > 0) {
            latestReasoning = snap.partial_reasoning;
          }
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
            setThreadRuntime(threadId, (cur) => ({
              ...IDLE_ASK_RUNTIME,
              status: "cancelled",
              lastQuestion: cur.lastQuestion,
              lastFocus: cur.lastFocus,
              lastFocusLabel: cur.lastFocusLabel,
            }));
            return;
          }
          if (st === "failed" || st === "error") {
            throw new Error(snap.error || "问答任务执行失败");
          }

          setThreadRuntime(threadId, (cur) => ({
            ...cur,
            stageText: snap.stage || cur.stageText,
            liveTrace: traceUpdated ? latestTrace : cur.liveTrace,
            liveReasoning: latestReasoning || cur.liveReasoning,
            liveAnswer:
              typeof snap.partial_answer === "string" && snap.partial_answer.length > 0
                ? snap.partial_answer
                : cur.liveAnswer,
            liveContextUsage: latestContextUsage ?? cur.liveContextUsage,
          }));
        }

        if (controller.signal.aborted || !get().sessions[threadId]) return;
        if (!finalResult) throw new Error("未收到有效回答结果");

        const assistantTurn = makeAssistantTurn(finalResult, threadId, {
          trace: latestTrace,
          reasoning: latestReasoning,
          reasoningEffort,
          contextUsage: latestContextUsage,
          elapsedMs: latestElapsedMs,
        });
        if (!get().sessions[threadId]) return;
        get().updateSession(threadId, (cur) => ({
          ...cur,
          turns: [...cur.turns, assistantTurn],
          updatedAt: new Date().toISOString(),
        }));
        setThreadRuntime(threadId, () => IDLE_ASK_RUNTIME);
      } catch (err) {
        if (!get().sessions[threadId]) return;
        if (controller.signal.aborted) {
          if (runRecord.userCancelled) {
            setThreadRuntime(threadId, (cur) => ({
              ...IDLE_ASK_RUNTIME,
              status: "cancelled",
              lastQuestion: cur.lastQuestion,
              lastFocus: cur.lastFocus,
              lastFocusLabel: cur.lastFocusLabel,
            }));
          } else {
            setThreadRuntime(threadId, (cur) => ({
              ...IDLE_ASK_RUNTIME,
              status: "error",
              error: "请求超时或已中止，请重试。",
              lastQuestion: cur.lastQuestion,
              lastFocus: cur.lastFocus,
              lastFocusLabel: cur.lastFocusLabel,
            }));
          }
        } else {
          setThreadRuntime(threadId, (cur) => ({
            ...IDLE_ASK_RUNTIME,
            status: "error",
            error: errorMessage(err, "问答请求失败，请检查模型配置或后端连接"),
            lastQuestion: cur.lastQuestion,
            lastFocus: cur.lastFocus,
            lastFocusLabel: cur.lastFocusLabel,
          }));
        }
      } finally {
        window.clearTimeout(deadline);
        if (activeRunControllers.get(threadId) === runRecord) {
          activeRunControllers.delete(threadId);
        }
      }
    },
  };
});

registerPendingFlush("ask-sessions", () => useAskSessionStore.getState().flushPendingSync());
