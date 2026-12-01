import { create } from "zustand";
import { api } from "../../api";
import type { AskResult, SourceSummary } from "../../types";
import { desktopBridge } from "../lib/desktopBridge";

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
  url?: string;
  external?: boolean;
};

export type V2AskTraceStep = {
  type?: string;
  text?: string;
  detail?: string;
  ms?: number;
};

export type V2AskTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  citations?: V2Citation[];
  webUsed?: boolean;
  hasSources?: boolean;
  trace?: V2AskTraceStep[];
  elapsedMs?: number;
};

export type V2AskSession = {
  threadId: string;
  scope: V2AskScope;
  turns: V2AskTurn[];
  draft: string;
  webEnabled: boolean;
  updatedAt: string;
};

const STORE_KEY = "nexus-v2-ask-sessions";
const LEGACY_KEY = "nexus-ask-sessions-v1";

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

function readStoredSessions(): Record<string, V2AskSession> {
  try {
    const raw = window.localStorage.getItem(STORE_KEY) || window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, V2AskSession> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== "object" || Array.isArray(val)) continue;
      const s = val as Partial<V2AskSession>;
      if (typeof s.threadId !== "string" || !s.scope || !Array.isArray(s.turns)) continue;
      out[key] = {
        threadId: s.threadId,
        scope: {
          kind: s.scope.kind === "source" || s.scope.kind === "selected" ? s.scope.kind : "all",
          label: typeof s.scope.label === "string" ? s.scope.label : "全部资料",
          sourceIds: Array.isArray(s.scope.sourceIds) ? s.scope.sourceIds : [],
          sourceVersionIds: Array.isArray(s.scope.sourceVersionIds) ? s.scope.sourceVersionIds : [],
          sourceScopeId: typeof s.scope.sourceScopeId === "string" ? s.scope.sourceScopeId : null,
        },
        turns: s.turns,
        draft: typeof s.draft === "string" ? s.draft : "",
        webEnabled: Boolean(s.webEnabled),
        updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : new Date().toISOString(),
      };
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

function scheduleAskSessionSync(session: V2AskSession): void {
  const prev = sessionSyncTimers.get(session.threadId);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    sessionSyncTimers.delete(session.threadId);
    void api
      .workspaceUpsertAskSession(session.threadId, {
        title: sessionDisplayTitle(session),
        scope: {
          ...session.scope,
          draft: session.draft,
          webEnabled: session.webEnabled,
        },
        messages: session.turns as unknown as Array<Record<string, unknown>>,
      })
      .then(() => desktopBridge.window.emitStateSync("ask", session.threadId))
      .catch(() => {});
  }, 350);
  sessionSyncTimers.set(session.threadId, timer);
}

export function sessionDisplayTitle(session: V2AskSession): string {
  const firstUser = session.turns.find((t) => t.role === "user" && t.text.trim());
  if (firstUser) return firstUser.text.trim().slice(0, 48);
  return `${session.scope.label} · 新会话`;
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
      url: src.url,
      external: isExternal,
    };
  });
}

export function makeUserTurn(text: string): V2AskTurn {
  return {
    id: makeId("u"),
    role: "user",
    text,
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
  };
}

export function makeAssistantTurn(
  result: AskResult,
  threadId: string,
  extras?: { trace?: V2AskTraceStep[]; elapsedMs?: number },
): V2AskTurn {
  return {
    id: makeId("a"),
    role: "assistant",
    text: result.answer || "未生成回答内容。",
    at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    citations: citationsFromAskResult(result, threadId),
    webUsed: Boolean(result.web_fallback_used),
    hasSources: result.has_sources,
    trace: extras?.trace && extras.trace.length > 0 ? extras.trace : undefined,
    elapsedMs: extras?.elapsedMs,
  };
}

type AskStoreState = {
  sessions: Record<string, V2AskSession>;
  createSession: (scope: V2AskScope, initialDraft?: string) => V2AskSession;
  ensureSourceSession: (scope: V2AskScope) => V2AskSession;
  updateSession: (threadId: string, updater: (session: V2AskSession) => V2AskSession) => void;
  deleteSession: (threadId: string) => void;
  hydrateFromWorkspace: (sessions: Record<string, V2AskSession>) => void;
};

export const useAskSessionStore = create<AskStoreState>((set, get) => ({
  sessions: readStoredSessions(),

  createSession: (scope, initialDraft = "") => {
    const session: V2AskSession = {
      threadId: makeId("ask"),
      scope,
      turns: [],
      draft: initialDraft,
      webEnabled: false,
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

  deleteSession: (threadId) => {
    const next = { ...get().sessions };
    delete next[threadId];
    persistSessions(next);
    set({ sessions: next });
    const pending = sessionSyncTimers.get(threadId);
    if (pending) {
      clearTimeout(pending);
      sessionSyncTimers.delete(threadId);
    }
    void api
      .workspaceDeleteAskSession(threadId)
      .then(() => desktopBridge.window.emitStateSync("ask", threadId))
      .catch(() => {});
  },

  hydrateFromWorkspace: (sessions) => {
    const current = get().sessions;
    const merged: Record<string, V2AskSession> = { ...sessions };
    for (const threadId of sessionSyncTimers.keys()) {
      if (current[threadId]) {
        merged[threadId] = current[threadId];
      }
    }
    persistSessions(merged);
    set({ sessions: merged });
  },
}));
