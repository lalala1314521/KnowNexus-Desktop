import type { Achievement, AppUpdateCheckResult, AskFocus, AskReasoningEffort, AskResult, AskResumeCandidate, AskScope, AskScopePreview, BackupCreateResult, BackupRecord, BackupVerifyResult, ConceptAlignmentReviewDetail, ConceptAlignmentReviewPage, ConceptAlignmentReviewState, ConceptDetail, ConceptLinkSourceEvidenceResult, ConceptPath, ContentChunk, CurrentWeather, GalaxyData, GalaxyDomainRefreshRun, Graph, GraphDetail, JobSnapshot, LibraryOverview, MemorySnapshot, ModelProbeResult, ModelProfile, ModelProfileInput, ModelProfileState, ModelProvider, NewModelProfileInput, RelatedSourceItem, RelationAuditResult, ResolveConceptAlignmentReviewInput, ResolveConceptAlignmentReviewResult, SearchResponse, SourceAnnotation, SourceAnnotationColor, SourceDetail, SourceIndexStatus, SourceSummary, SourceVersionChunk, SourceVersionChunkPage, SystemDiagnostics, SystemRuntimeInfo, TrashItemType, TrashList, TrashSettings, WeatherLocation, WeeklyReport, WorkspaceAnnotationExtensionRecord, WorkspaceAskSessionRecord, WorkspaceBoardOverlayRecord, WorkspaceMigrateLocalPayload, WorkspaceNoteLinkRecord, WorkspaceSnapshot, WorkspaceSpaceItem, WorkspaceSpaceRecord, WorkspaceStandaloneNoteRecord, WorkspaceWatchedVaultRecord, WorkspaceWindowLayoutRecord } from "./types";

import type {
  GalaxyMergePair, GalaxyMergePreview, GalaxyMergeRecord, GalaxyReviewLink, GalaxyReviewStatus,
  GalaxySnapshotConcept, GalaxySnapshotPage, GalaxySnapshotSourceEvidence,
} from "./types";

export const SIDECAR_TOKEN_HEADER = "X-KnowNexus-Token";

let apiRoot = "/api/v1";
let sidecarAuthToken = "";

export function configureApiConnection(options: { apiBaseUrl?: string; authToken?: string }): void {
  if (typeof options.apiBaseUrl === "string") {
    const trimmed = options.apiBaseUrl.trim().replace(/\/+$/, "");
    if (!trimmed) {
      apiRoot = "/api/v1";
    } else {
      apiRoot = trimmed.endsWith("/api/v1") ? trimmed : `${trimmed}/api/v1`;
    }
  }
  if (typeof options.authToken === "string") {
    sidecarAuthToken = options.authToken.trim();
  }
}

export function getApiConnection(): { apiRoot: string; hasAuthToken: boolean } {
  return { apiRoot, hasAuthToken: Boolean(sidecarAuthToken) };
}

export function buildApiUrl(path: string): string {
  return `${apiRoot}${path.startsWith("/") ? path : `/${path}`}`;
}

function withAuthHeaders(headers?: HeadersInit, includeJson = false): Record<string, string> {
  const merged: Record<string, string> = {};
  if (includeJson) merged["Content-Type"] = "application/json";
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      merged[key] = value;
    });
  } else if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      merged[key] = value;
    }
  } else if (headers) {
    Object.assign(merged, headers);
  }
  if (sidecarAuthToken) {
    merged[SIDECAR_TOKEN_HEADER] = sidecarAuthToken;
  }
  return merged;
}

const API_REQUEST_TIMEOUT_MS = 30_000;
export const API_TIMEOUT_LONG_MS = 180_000;
export const API_TIMEOUT_GALAXY_REFRESH_MS = 210_000;
export const API_TIMEOUT_VAULT_IMPORT_MS = 300_000;

export type ApiRequestInit = RequestInit & {
  timeoutMs?: number;
};

async function request<T>(path: string, init?: ApiRequestInit): Promise<T> {
  const { timeoutMs = API_REQUEST_TIMEOUT_MS, ...fetchInit } = init ?? {};
  const includeJson = !(fetchInit.body instanceof URLSearchParams || fetchInit.body instanceof FormData);
  const controller = new AbortController();
  let timedOut = false;
  const effectiveTimeoutMs = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : API_REQUEST_TIMEOUT_MS;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, effectiveTimeoutMs);
  const external = fetchInit.signal;
  const onExternalAbort = () => controller.abort();
  let signal: AbortSignal = controller.signal;
  if (external) {
    if (typeof AbortSignal !== "undefined" && "any" in AbortSignal) {
      signal = AbortSignal.any([controller.signal, external]);
    } else if (external.aborted) {
      controller.abort();
    } else {
      external.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  try {
    const response = await fetch(`${apiRoot}${path}`, {
      ...fetchInit,
      signal,
      headers: withAuthHeaders(fetchInit.headers, includeJson),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.ok === false) {
      throw new ApiHttpError(
        typeof payload.error === "string" && payload.error ? payload.error : `请求失败（${response.status}）`,
        response.status,
      );
    }
    return payload.data as T;
  } catch (error) {
    if (timedOut) {
      const seconds = Math.max(1, Math.round(effectiveTimeoutMs / 1000));
      throw new ApiHttpError(`本地服务响应超时（${seconds} 秒），请稍后重试或重启服务。`, 0);
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    if (external) {
      external.removeEventListener("abort", onExternalAbort);
    }
  }
}

export class ApiHttpError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "ApiHttpError";
  }
}

export class MutationOutcomeUnknownError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MutationOutcomeUnknownError";
  }
}

function reviewErrorDetails(value: unknown, status: number): { message: string; code?: string } {
  if (typeof value === "string" && value.trim()) return { message: value };
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const error = value as { message?: unknown; code?: unknown };
    const message = typeof error.message === "string" && error.message.trim() ? error.message : undefined;
    const code = typeof error.code === "string" && error.code.trim() ? error.code : undefined;
    if (message) return { message, ...(code ? { code } : {}) };
  }
  return { message: `审核请求失败（${status}）` };
}

async function requestConceptAlignmentReview<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const response = await fetch(`${apiRoot}${path}`, {
    ...init,
    cache: method === "GET" ? "no-store" : init.cache,
    headers: withAuthHeaders(init.headers, true),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) throw new ApiHttpError(`审核请求失败（${response.status}）`, response.status);
    if (method !== "GET") {
      throw new MutationOutcomeUnknownError("审核请求已发送，但响应无法解析；正在重新读取状态，请勿盲目重复提交。");
    }
    throw new Error(`审核记录响应无法解析（${response.status}）`);
  }

  const envelope = payload && typeof payload === "object" && !Array.isArray(payload)
    ? payload as { ok?: unknown; data?: unknown; error?: unknown }
    : null;
  if (!response.ok || envelope?.ok === false) {
    const error = reviewErrorDetails(envelope?.error, response.status);
    throw new ApiHttpError(error.message, response.status, error.code);
  }
  if (envelope?.ok !== true || !Object.prototype.hasOwnProperty.call(envelope, "data")) {
    if (method !== "GET") {
      throw new MutationOutcomeUnknownError("审核请求响应缺少可确认的结果；正在重新读取状态，请勿盲目重复提交。");
    }
    throw new Error(`审核记录响应格式无效（${response.status}）`);
  }
  return envelope.data as T;
}

export type ResumeJobInput = { graph_id: string; request_id: string };

async function requestResumeJob(jobId: string, input: ResumeJobInput, signal?: AbortSignal): Promise<JobSnapshot> {
  const controller = new AbortController();
  let rejectCallerAbort: (reason: unknown) => void = () => undefined;
  const callerAbort = new Promise<never>((_, reject) => { rejectCallerAbort = reject; });
  const abortFromCaller = () => {
    controller.abort();
    rejectCallerAbort(new MutationOutcomeUnknownError("续跑等待已停止；服务端结果尚未确认，请先重新读取任务状态。"));
  };
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener("abort", abortFromCaller, { once: true });
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    deadlineTimer = setTimeout(() => {
      controller.abort();
      reject(new MutationOutcomeUnknownError("续跑等待超时；服务端结果尚未确认，请先重新读取任务状态。"));
    }, MODEL_REQUEST_TIMEOUT_MS);
  });
  const withinDeadline = <T,>(promise: Promise<T>) => Promise.race([promise, deadline, callerAbort]);
  try {
    const response = await withinDeadline(fetch(`${apiRoot}/jobs/${encodeURIComponent(jobId)}/resume`, {
      method: "POST",
      headers: withAuthHeaders(undefined, true),
      body: JSON.stringify(input),
      signal: controller.signal,
    }));

    let payload: unknown;
    try {
      payload = await withinDeadline(response.json());
    } catch {
      if (response.status >= 500 || response.ok) {
        throw new MutationOutcomeUnknownError("续跑响应尚未确认；请先重新读取任务状态，不要换请求编号重复提交。");
      }
      throw new ApiHttpError(`请求失败（${response.status}）`, response.status);
    }

    if (!response.ok) {
      const error = payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as { error?: unknown }).error
        : undefined;
      if (response.status >= 500) {
        throw new MutationOutcomeUnknownError("续跑服务暂时无法确认结果；请先重新读取任务状态，不要换请求编号重复提交。");
      }
      throw new ApiHttpError(typeof error === "string" ? error : `请求失败（${response.status}）`, response.status);
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new MutationOutcomeUnknownError("续跑响应格式无法确认；请先重新读取任务状态，不要重复提交。");
    }
    const envelope = payload as { ok?: unknown; data?: unknown; error?: unknown };
    if (envelope.ok === false) {
      throw new ApiHttpError(typeof envelope.error === "string" ? envelope.error : "续跑请求未被接受。", response.status);
    }
    if (envelope.ok !== true || !envelope.data || typeof envelope.data !== "object" || Array.isArray(envelope.data)) {
      throw new MutationOutcomeUnknownError("续跑响应缺少可确认的任务状态；请先重新读取任务状态，不要重复提交。");
    }
    const snapshot = envelope.data as Partial<JobSnapshot>;
    if (snapshot.id !== jobId || typeof snapshot.status !== "string") {
      throw new MutationOutcomeUnknownError("续跑响应中的任务身份无法确认；请先重新读取任务状态。");
    }
    return snapshot as JobSnapshot;
  } catch (error) {
    if (error instanceof ApiHttpError || error instanceof MutationOutcomeUnknownError) throw error;
    throw new MutationOutcomeUnknownError("续跑响应尚未确认；请先重新读取任务状态，不要换请求编号重复提交。");
  } finally {
    if (deadlineTimer !== undefined) clearTimeout(deadlineTimer);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

const MODEL_REQUEST_TIMEOUT_MS = 20_000;

export type GalaxySnapshotTransportRequest = {
  kind: string;
  path: string;
  query: object;
};

async function galaxySnapshotTransport(
  request: GalaxySnapshotTransportRequest,
  signal: AbortSignal,
): Promise<{ status: number; body: unknown }> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(request.query)) {
    if (value !== undefined) query.set(key, String(value));
  }
  const suffix = query.size ? `?${query.toString()}` : "";
  const response = await fetch(`${apiRoot}${request.path}${suffix}`, {
    method: "GET",
    cache: "no-store",
    headers: withAuthHeaders(),
    signal,
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

export class ModelMutationOutcomeUnknownError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelMutationOutcomeUnknownError";
  }
}

async function requestModel<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const isMutation = method !== "GET";
  const controller = new AbortController();
  const timeoutError = () => isMutation
    ? new ModelMutationOutcomeUnknownError("模型操作超时，结果尚未确认。请先刷新读取模型列表，确认状态后再操作；不要重复提交。")
    : new Error("读取模型配置超时，请重试读取。");

  const responsePromise = (async () => {
    let response: Response;
    try {
      response = await fetch(`${apiRoot}${path}`, {
        ...init,
        cache: method === "GET" ? "no-store" : init?.cache,
        headers: withAuthHeaders(init?.headers, true),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) throw timeoutError();
      if (isMutation) {
        throw new ModelMutationOutcomeUnknownError("模型操作未收到可确认的响应，结果尚未确认。请先刷新读取模型列表，不要重复提交。");
      }
      throw error;
    }

    if (controller.signal.aborted) throw timeoutError();
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      if (controller.signal.aborted) throw timeoutError();
      if (isMutation) {
        throw new ModelMutationOutcomeUnknownError("模型操作已发送，但响应无法解析，结果尚未确认。请先刷新读取模型列表，不要重复提交。");
      }
      throw new Error(`模型配置响应无法解析（${response.status}）`);
    }
    if (controller.signal.aborted) throw timeoutError();

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      if (isMutation) {
        throw new ModelMutationOutcomeUnknownError("模型操作返回了无法确认的响应，结果尚未确认。请先刷新读取模型列表，不要重复提交。");
      }
      throw new Error(`模型配置响应格式无效（${response.status}）`);
    }

    const envelope = payload as { ok?: unknown; data?: T; error?: unknown };
    if (!response.ok || envelope.ok === false) {
      const message = typeof envelope.error === "string" ? envelope.error : `请求失败（${response.status}）`;
      if (isMutation && response.status >= 500) {
        throw new ModelMutationOutcomeUnknownError(`模型服务返回错误，操作结果尚未确认。请先刷新读取模型列表，不要重复提交。${message ? ` ${message}` : ""}`);
      }
      throw new Error(message);
    }

    if (envelope.ok !== true || !Object.prototype.hasOwnProperty.call(payload, "data")) {
      if (isMutation) {
        throw new ModelMutationOutcomeUnknownError("模型操作返回了无法确认的响应，结果尚未确认。请先刷新读取模型列表，不要重复提交。");
      }
      throw new Error(`模型配置响应格式无效（${response.status}）`);
    }
    return envelope.data as T;
  })();

  return new Promise<T>((resolve, reject) => {
    const timeoutHandle = setTimeout(() => {
      controller.abort();
      reject(timeoutError());
    }, MODEL_REQUEST_TIMEOUT_MS);
    responsePromise.then(
      (value) => { clearTimeout(timeoutHandle); resolve(value); },
      (error: unknown) => { clearTimeout(timeoutHandle); reject(error); },
    );
  });
}

const ASCII_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAsciiUuid(value: unknown): value is string {
  return typeof value === "string" && ASCII_UUID_RE.test(value.trim());
}

export function createAskRequestId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `ask_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export type AskAsyncOptions = {
  agentTarget?: import("./types").AgentTarget;
  agentMode?: boolean;
  amendments?: ReadonlyArray<string>;
  agentTaskId?: string;
  resumeRequestId?: string;
};

function sanitizeAgentTaskId(agentTaskId?: string): string | undefined {
  if (!isAsciiUuid(agentTaskId)) return undefined;
  return agentTaskId.trim();
}

function sanitizeResumeRequestId(resumeRequestId?: string): string | undefined {
  if (typeof resumeRequestId !== "string") return undefined;
  const trimmed = resumeRequestId.trim();
  if (!trimmed || trimmed.length > 80 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) return undefined;
  return trimmed;
}

function sanitizeAskAsyncAmendments(amendments?: ReadonlyArray<string>): string[] | undefined {
  if (amendments === undefined) return undefined;
  return amendments
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 8)
    .map((item) => item.slice(0, 2000));
}

export function createJobResumeRequestId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `resume_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export type ActionIntent = { thread_id: string; turn_id: string } & (
  | { action: "save_note"; title: string; content: string }
  | { action: "save_annotation"; source_id: string; source_version_id: string;
      quote: string; note: string; start?: number; end?: number }
  | ({ source_id: string; source_version_id: string; graph_id: string;
       expected_version: number; cards: { title: string; body: string; color: string; x: number; y: number; width: number }[] }
      & ({ action: "create_cards" } | { action: "organize_answer"; title: string; content: string; space_id?: string }))
);
export type ActionPreview = {
  id: string; token: string; level: "L2"; title: string; destination: string;
  changes: { label: string; content: string }[]; expires_at: number;
};
export type ActionSpace = { id: string; source_ids: string[] };
export type ActionOperation = {
  id: string; title: string; destination: string; summary: string; turn_id: string;
  action: ActionIntent["action"] | "agent_changes"; created_at: number; undone_at: number | null;
  graph_ids?: string[]; note_ids?: string[];
  graph_id: string | null; note_id: string | null; annotation_id: string | null;
  source_id: string | null; source_version_id: string | null; space_id: string | null;
};
export type UndoResult = {
  operation: ActionOperation; board: WorkspaceBoardOverlayRecord | null; space: ActionSpace | null;
};
export type ActionResult = { operation: ActionOperation } & (
  | { action: "save_note"; record: WorkspaceStandaloneNoteRecord }
  | { action: "save_annotation"; record: SourceAnnotation }
  | { action: "create_cards"; record: WorkspaceBoardOverlayRecord }
  | { action: "organize_answer"; record: {
      note: WorkspaceStandaloneNoteRecord; board: WorkspaceBoardOverlayRecord; space: ActionSpace | null;
    } }
);

export type OrganizationItem = {
  id: string;
  kind: "title" | "space" | "link" | "duplicate" | "concept";
  label: string;
  subject: string;
  before: string;
  after: string;
  reason: string;
  actionable: boolean;
  source_id: string | null;
  version_id: string | null;
  other_id: string | null;
  other_version_id: string | null;
  concept_id?: string;
};
export type OrganizationBatch = {
  id: string;
  created_at: number;
  undone_at: number | null;
  items: OrganizationItem[];
};
type OrganizationScan = {
  items: OrganizationItem[];
  history: OrganizationBatch[];
  processed: number;
  more: boolean;
};

// A lost write response must never cause a second POST. Keep known rejections
// distinct from a commit whose receipt can only be checked by reading history.
async function actionWrite<T extends { id: string } | { operation: ActionOperation }>(
  path: string, body: object, receipt: "id" | "operation", expectedId?: string,
): Promise<T> {
  try {
    const result = await request<T>(path, { method: "POST", body: JSON.stringify(body) });
    const id = receipt === "operation"
      ? result && "operation" in result && result.operation?.id
      : result && "id" in result && result.id;
    if (typeof id === "string" && id && (!expectedId || expectedId === id)) return result;
  } catch (error) {
    if (error instanceof ApiHttpError && error.status >= 400 && error.status < 500) throw error;
  }
  throw new MutationOutcomeUnknownError("操作结果未确认，请核对记录，勿重复提交。");
}

export const api = {
  organizationScan: (signal: AbortSignal) =>
    request<OrganizationScan>("/ai/actions/organization/scan", { method: "POST", body: "{}", signal }),
  organizationApply: (ids: string[]) =>
    actionWrite<OrganizationBatch>("/ai/actions/organization/apply", { ids, confirmed: true }, "id"),
  organizationDismiss: (id: string) =>
    actionWrite<{ id: string }>("/ai/actions/organization/dismiss", { id }, "id", id),
  organizationUndo: (id: string) =>
    actionWrite<OrganizationBatch>("/ai/actions/organization/undo", { id, confirmed: true }, "id", id),
  actionHistory: (threadId: string) =>
    request<ActionOperation[]>(`/ai/actions/history?thread_id=${encodeURIComponent(threadId)}`),
  undoAction: (id: string, thread_id: string) =>
    actionWrite<UndoResult>(`/ai/actions/${encodeURIComponent(id)}/undo`, { thread_id, confirmed: true }, "operation", id),
  previewAction: (intent: ActionIntent) =>
    request<ActionPreview>("/ai/actions/preview", { method: "POST", body: JSON.stringify(intent) }),
  cancelAction: (id: string, thread_id: string, token: string) =>
    request<{ cancelled: true }>(`/ai/actions/${encodeURIComponent(id)}/cancel`, {
      method: "POST", body: JSON.stringify({ thread_id, token }),
    }),
  confirmAction: (id: string, thread_id: string, token: string) =>
    actionWrite<ActionResult>(`/ai/actions/${encodeURIComponent(id)}/confirm`, { thread_id, token, confirmed: true }, "operation"),
  conceptAlignmentReviews: (options: { limit?: number; afterId?: string; graphId?: string; state?: ConceptAlignmentReviewState } = {}, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    query.set("limit", String(Math.max(1, Math.min(50, options.limit ?? 50))));
    if (options.afterId) query.set("after_id", options.afterId);
    if (options.graphId) query.set("graph_id", options.graphId);
    if (options.state) query.set("state", options.state);
    return requestConceptAlignmentReview<ConceptAlignmentReviewPage>(`/concept-alignment-reviews?${query.toString()}`, { signal });
  },
  conceptAlignmentReview: (reviewId: string, signal?: AbortSignal) => requestConceptAlignmentReview<ConceptAlignmentReviewDetail>(
    `/concept-alignment-reviews/${encodeURIComponent(reviewId)}`, { signal },
  ),
  resolveConceptAlignmentReview: (reviewId: string, input: ResolveConceptAlignmentReviewInput) => requestConceptAlignmentReview<ResolveConceptAlignmentReviewResult>(
    `/concept-alignment-reviews/${encodeURIComponent(reviewId)}/resolve`, {
      method: "POST",
      body: JSON.stringify(input),
    },
  ),
  modelProfiles: () => requestModel<ModelProfileState>("/models"),
  addModelProfile: (value: NewModelProfileInput) =>
    requestModel<ModelProfile>("/models", { method: "POST", body: JSON.stringify(value) }),
  updateModelProfile: (id: string, value: ModelProfileInput) => requestModel<ModelProfile>(
    `/models/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(value) },
  ),
  replaceModelKey: (id: string, apiKey: string) => requestModel<{ id: string; configured: boolean }>(
    `/models/${encodeURIComponent(id)}/key`, { method: "PUT", body: JSON.stringify({ api_key: apiKey }) },
  ),
  selectModelProfile: (id: string) => requestModel<{ active_id: string }>(
    `/models/${encodeURIComponent(id)}/select`, { method: "POST" },
  ),
  deleteModelProfile: (id: string) => requestModel<{ id: string; deleted: boolean; active_id?: string }>(
    `/models/${encodeURIComponent(id)}`, { method: "DELETE" },
  ),
  probeModelEndpoint: (input: {
    action: "models" | "test";
    provider: ModelProvider;
    model?: string;
    endpoint_url?: string | null;
    api_key?: string;
    profile_id?: string | null;
  }) =>
    request<ModelProbeResult>("/models/probe", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  weatherLocations: (query: string, signal?: AbortSignal) => request<{ results: WeatherLocation[]; provider: string; location_attribution: string }>(
    `/environment/locations?q=${encodeURIComponent(query)}`, { signal },
  ),
  currentWeather: (place: Pick<WeatherLocation, "latitude" | "longitude" | "timezone">, signal?: AbortSignal) =>
    request<CurrentWeather>("/environment/weather", {
      method: "POST",
      signal,
      body: JSON.stringify({ latitude: place.latitude, longitude: place.longitude, timezone: place.timezone || "auto" }),
    }),
  graphs: (includeArchived = false, signal?: AbortSignal) => request<Graph[]>(`/graphs${includeArchived ? "?include_archived=true" : ""}`, { signal }),
  archivedGraphs: (offset: number, limit: number, signal?: AbortSignal) =>
    request<Graph[]>(`/graphs?archived_only=true&offset=${offset}&limit=${limit}`, { signal }),
  archiveGraph: (id: string) => request<{ id: string; archived: boolean }>(`/graphs/${encodeURIComponent(id)}/archive`, { method: "POST" }),
  restoreGraph: (id: string) => request<{ id: string; archived: boolean }>(`/graphs/${encodeURIComponent(id)}/restore`, { method: "POST" }),
  deleteGraph: (id: string) => request<{ id: string; deleted: true }>(`/graphs/${encodeURIComponent(id)}`, { method: "DELETE" }),
  memories: (limit = 50) => request<MemorySnapshot[]>(`/memories?limit=${Math.max(1, Math.min(limit, 100))}`),
  graph: (id: string) => request<GraphDetail>(`/graphs/${encodeURIComponent(id)}`),
  concept: (id: string, signal?: AbortSignal) => request<ConceptDetail>(`/concepts/${encodeURIComponent(id)}`, { signal }),
  conceptLinkSourceEvidence: (id: string, signal?: AbortSignal) => request<ConceptLinkSourceEvidenceResult>(`/concept-links/${encodeURIComponent(id)}/source-evidence`, { signal }),
  auditGraphRelations: (id: string) => request<RelationAuditResult>(`/graphs/${encodeURIComponent(id)}/relation-audit`, {
    method: "POST",
  }),
  reviewGraphRelation: (id: string, reviewStatus: "pending" | "confirmed" | "rejected") => request<{ id: string; review_status: "pending" | "confirmed" | "rejected" }>(`/relations/${encodeURIComponent(id)}`, {
    method: "PATCH", body: JSON.stringify({ review_status: reviewStatus }),
  }),
  reviewGraphContentContract: (id: string, reviewStatus: "pending" | "confirmed" | "rejected") => request<GraphDetail["content_contract"]>(`/graphs/${encodeURIComponent(id)}/content-contract`, {
    method: "PATCH", body: JSON.stringify({ review_status: reviewStatus }),
  }),
  chunks: (graphId: string, limit = 1000, signal?: AbortSignal) => request<ContentChunk[]>(`/chunks?graph_id=${encodeURIComponent(graphId)}&limit=${limit}`, { signal }),
  sources: (query = "", limit = 200, includeArchived = false, signal?: AbortSignal) => {
    const safeLimit = Math.max(1, Math.min(limit, 1000));
    return request<SourceSummary[]>(`/sources?limit=${safeLimit}${query ? `&q=${encodeURIComponent(query)}` : ""}${includeArchived ? "&include_archived=true" : ""}`, { signal });
  },
  sourcesPage: (
    options: {
      q?: string;
      limit?: number;
      offset?: number;
      type?: string;
      spaceId?: string;
      tag?: string;
      includeArchived?: boolean;
      archivedOnly?: boolean;
    } = {},
    signal?: AbortSignal,
  ) => {
    const params = new URLSearchParams();
    params.set("limit", String(Math.max(1, Math.min(options.limit ?? 100, 1000))));
    if (options.offset && options.offset > 0) params.set("offset", String(Math.floor(options.offset)));
    if (options.q?.trim()) params.set("q", options.q.trim());
    if (options.type && options.type !== "全部") params.set("type", options.type);
    if (options.spaceId && options.spaceId !== "all") params.set("space_id", options.spaceId);
    if (options.tag?.trim()) params.set("tag", options.tag.trim());
    if (options.archivedOnly) params.set("archived_only", "true");
    else if (options.includeArchived) params.set("include_archived", "true");
    return request<SourceSummary[]>(`/sources?${params.toString()}`, { signal });
  },
  libraryOverview: (signal?: AbortSignal) => request<LibraryOverview>("/library/overview", { signal }),
  archiveSource: (id: string) => request<{ id: string; archived: boolean }>(`/sources/${encodeURIComponent(id)}/archive`, { method: "POST" }),
  restoreSource: (id: string) => request<{ id: string; archived: boolean }>(`/sources/${encodeURIComponent(id)}/restore`, { method: "POST" }),
  deleteSource: (id: string) => request<{ id: string; deleted: true }>(`/sources/${encodeURIComponent(id)}`, { method: "DELETE" }),
  importVault: (path: string, limit?: number, options?: { generateGraphs?: boolean }) =>
    request<{ imported: number; duplicate_skipped: number; files_found: number; errors: string[] }>("/sources/import-vault", {
      method: "POST",
      timeoutMs: API_TIMEOUT_VAULT_IMPORT_MS,
      body: JSON.stringify({
        path,
        ...(limit ? { limit } : {}),
        generate_graphs: options?.generateGraphs ?? false,
      }),
    }),
  importStaged: (stagedId: string, originalName?: string) =>
    request<{
      source_id: string;
      version_id: string;
      version: number;
      title: string;
      source_name: string;
      deduplicated: boolean;
      parse_status: string;
      parse_error: string;
      index_state: SourceIndexStatus | null;
    }>("/sources/import-staged", {
      method: "POST",
      timeoutMs: API_TIMEOUT_LONG_MS,
      body: JSON.stringify({
        staged_id: stagedId,
        ...(originalName ? { original_name: originalName } : {}),
      }),
    }),
  downloadSource: async (sourceId: string, versionId: string) => {
    const response = await fetch(
      `${apiRoot}/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/download`,
      { headers: withAuthHeaders() },
    );
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || `下载失败（${response.status}）`);
    }
    return response.blob();
  },
  videoSubtitle: (url: string) => request<{ content: string; preview: Record<string, unknown>; source_name?: string }>("/sources/video-subtitle", {
    method: "POST",
    timeoutMs: API_TIMEOUT_LONG_MS,
    body: JSON.stringify({ url }),
  }),
  source: (id: string) => request<SourceDetail>(`/sources/${encodeURIComponent(id)}`),
  sourceIndexStatus: (sourceId: string, versionId: string) => request<SourceIndexStatus>(
    `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/index`,
  ),
  rebuildSourceIndex: (sourceId: string, versionId: string) => request<SourceIndexStatus>(
    `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/index/rebuild`,
    { method: "POST", timeoutMs: API_TIMEOUT_LONG_MS },
  ),
  reparseSourceVersion: (sourceId: string, versionId: string) =>
    request<{ version: SourceDetail["versions"][number]; index_status: SourceIndexStatus; content_length: number }>(
      `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/reparse`,
      { method: "POST", timeoutMs: API_TIMEOUT_LONG_MS },
    ),
  updateSourceVersionContent: (sourceId: string, versionId: string, parsedContent: string) =>
    request<{ version: SourceDetail["versions"][number]; index_status: SourceIndexStatus; content_length: number }>(
      `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/content`,
      { method: "PATCH", timeoutMs: API_TIMEOUT_LONG_MS, body: JSON.stringify({ parsed_content: parsedContent }) },
    ),
  sourceChunk: (sourceId: string, versionId: string, chunkId: string) => request<SourceVersionChunk>(`/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/chunks/${encodeURIComponent(chunkId)}`),
  sourceVersionChunks: (sourceId: string, versionId: string, limit = 500, afterId = "", signal?: AbortSignal) => request<SourceVersionChunkPage>(
    `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/chunks?limit=${Math.max(1, Math.min(limit, 500))}${afterId ? `&after_id=${encodeURIComponent(afterId)}` : ""}`,
    { signal },
  ),
  sourceContent: (sourceId: string, versionId: string, signal?: AbortSignal, includeLayout = false) =>
    request<{ source: SourceSummary; version: SourceDetail["versions"][number] }>(
      `/sources/${encodeURIComponent(sourceId)}/versions/${encodeURIComponent(versionId)}/content${includeLayout ? "?include_layout=true" : ""}`,
      { signal },
    ),
  updateSource: (sourceId: string, payload: { title: string }) =>
    request<{ id: string; title: string; updated_at: string }>(
      `/sources/${encodeURIComponent(sourceId)}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    ),
  listAllAnnotations: async (signal?: AbortSignal): Promise<SourceAnnotation[]> => {
    const data = await request<{ annotations: SourceAnnotation[] }>("/annotations", { signal });
    return Array.isArray(data?.annotations) ? data.annotations : [];
  },
  sourceAnnotations: (sourceId: string, versionId?: string, signal?: AbortSignal) =>
    request<SourceAnnotation[]>(
      `/sources/${encodeURIComponent(sourceId)}/annotations${versionId ? `?version_id=${encodeURIComponent(versionId)}` : ""}`,
      { signal },
    ),
  createSourceAnnotation: (
    sourceId: string,
    payload: {
      source_version_id: string;
      quote: string;
      note?: string;
      color?: SourceAnnotationColor;
      char_start?: number | null;
      char_end?: number | null;
      page?: number | null;
      rects?: Array<{ x: number; y: number; w: number; h: number }> | null;
    },
  ) =>
    request<SourceAnnotation>(`/sources/${encodeURIComponent(sourceId)}/annotations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSourceAnnotation: (
    sourceId: string,
    annotationId: string,
    payload: { note?: string; color?: SourceAnnotationColor },
  ) =>
    request<SourceAnnotation>(
      `/sources/${encodeURIComponent(sourceId)}/annotations/${encodeURIComponent(annotationId)}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    ),
  deleteSourceAnnotation: (sourceId: string, annotationId: string) =>
    request<{ id: string; deleted: boolean }>(
      `/sources/${encodeURIComponent(sourceId)}/annotations/${encodeURIComponent(annotationId)}`,
      { method: "DELETE" },
    ),
  galaxy: (signal?: AbortSignal) => request<GalaxyData>("/galaxy", { signal }),
  galaxyReviews: (id: string, snapshot: string, status: GalaxyReviewStatus | "all", offset: number, signal: AbortSignal) =>
    request<{ items: GalaxyReviewLink[]; total: number }>(
      `/galaxy/concepts/${encodeURIComponent(id)}/reviews?${new URLSearchParams({
        snapshot_token: snapshot, status, offset: String(offset), limit: "10",
      })}`, { signal }),
  galaxyEvidence: (id: string, snapshot: string, signal: AbortSignal) =>
    request<GalaxySnapshotSourceEvidence>(
      `/galaxy/links/${encodeURIComponent(id)}/source-evidence?${new URLSearchParams({ snapshot_token: snapshot })}`,
      { signal }),
  reviewGalaxyLink: (edge: GalaxyReviewLink, conceptId: string, snapshot: string, status: GalaxyReviewStatus) =>
    requestConceptAlignmentReview<{ id: string; status: GalaxyReviewStatus }>(
      `/galaxy/links/${encodeURIComponent(edge.id)}/review`, {
        method: "PATCH", signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS), body: JSON.stringify({
          snapshot_token: snapshot, concept_id: conceptId, expected_status: edge.status, status,
        }),
      }),
  galaxyMergeCandidates: (snapshot: string, query: string, cursor: string | null, signal: AbortSignal) =>
    request<GalaxySnapshotPage<GalaxySnapshotConcept>>(
      `/galaxy/search?${new URLSearchParams({ snapshot_token: snapshot, query, limit: "8", ...(cursor ? { cursor } : {}) })}`,
      { signal }),
  galaxyMergePreview: (pair: GalaxyMergePair, signal: AbortSignal) =>
    requestConceptAlignmentReview<GalaxyMergePreview>("/concepts/merge/preview", {
      method: "POST", body: JSON.stringify(pair), signal: AbortSignal.any([signal, AbortSignal.timeout(API_REQUEST_TIMEOUT_MS)]),
    }),
  galaxyMerge: (pair: GalaxyMergePair, token: string) =>
    requestConceptAlignmentReview<Pick<GalaxyMergeRecord, "merge_id" | "state">>("/concepts/merge", {
      method: "POST", body: JSON.stringify({ ...pair, preview_token: token }), signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS),
    }),
  galaxyMerges: (id: string, snapshot: string, offset: number, signal: AbortSignal) =>
    request<{ items: GalaxyMergeRecord[]; has_more: boolean }>(
      `/galaxy/concepts/${encodeURIComponent(id)}/merges?${new URLSearchParams({
        snapshot_token: snapshot, offset: String(offset), limit: "10",
      })}`, { signal }),
  undoGalaxyMerge: (mergeId: string) =>
    requestConceptAlignmentReview<Pick<GalaxyMergeRecord, "merge_id" | "state">>(
      `/concepts/merges/${encodeURIComponent(mergeId)}/undo`, { method: "POST", signal: AbortSignal.timeout(API_REQUEST_TIMEOUT_MS) }),
  galaxySnapshotTransport,
  galaxyDomainRefresh: (timeoutSeconds = 180, signal?: AbortSignal) => {
    const clampedSec = Math.max(1, Math.min(1800, Math.floor(timeoutSeconds)));
    return request<GalaxyDomainRefreshRun>(
      `/galaxy/domains/refresh?timeout_seconds=${clampedSec}`,
      { method: "POST", signal, timeoutMs: Math.max(API_TIMEOUT_GALAXY_REFRESH_MS, (clampedSec + 30) * 1000) },
    );
  },
  galaxyDomainRefreshRun: (runId: string, signal?: AbortSignal) => request<GalaxyDomainRefreshRun>(
    `/galaxy/domains/refresh/${encodeURIComponent(runId)}`, { signal },
  ),
  conceptPath: (startId: string, endId: string) => request<ConceptPath>(`/concepts/${encodeURIComponent(startId)}/path/${encodeURIComponent(endId)}`),
  weeklyReport: () => request<WeeklyReport>("/weekly-report"),
  achievements: () => request<Achievement[]>("/achievements"),
  recordLearningTime: (durationSeconds: number, route = "") => request<{ id: string; duration_seconds: number }>("/activity/learning-time", {
    method: "POST",
    keepalive: true,
    body: JSON.stringify({ duration_seconds: durationSeconds, route }),
  }),
  askScopePreview: () => request<AskScopePreview>("/ask/scopes/preview"),
  createAskScope: (mode: AskScope["mode"] = "all_latest") => request<AskScope>("/ask/scopes", {
    method: "POST",
    body: JSON.stringify({ mode }),
  }),
  getAskScope: (sourceScopeId: string) => request<AskScope>(`/ask/scopes/${encodeURIComponent(sourceScopeId)}`),
  askScopeMembers: (scopeId: string, offset: number, signal?: AbortSignal) =>
    request<{ items: { source_id: string; source_version_id: string; version_number: number; title: string }[]; total: number }>(
      `/ask/scopes/${encodeURIComponent(scopeId)}/members?offset=${offset}`, { signal },
    ),
  ask: (question: string, useDatabase = true, webSearchEnabled = false, sourceVersionIds?: string[], sourceScopeId?: string, reasoningEffort?: AskReasoningEffort, focus?: AskFocus) =>
    request<AskResult>("/ask", { method: "POST", body: JSON.stringify({ question, focus, use_database: useDatabase, web_search_enabled: webSearchEnabled, ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}), ...(sourceScopeId ? { source_scope_id: sourceScopeId } : sourceVersionIds !== undefined ? { source_version_ids: sourceVersionIds } : {}) }) }),
  askThreadResume: (threadId: string, signal?: AbortSignal) =>
    request<AskResumeCandidate | null>(
      `/ask/threads/${encodeURIComponent(threadId)}/resume`,
      { cache: "no-store", signal },
    ),
  askAsync: (
    question: string,
    useDatabase = true,
    signal?: AbortSignal,
    threadId?: string,
    webSearchEnabled = false,
    sourceVersionIds?: string[],
    requestId = createAskRequestId(),
    sourceScopeId?: string,
    reasoningEffort?: AskReasoningEffort,
    focus?: AskFocus,
    options?: AskAsyncOptions,
  ) => {
    const cleanAmendments = sanitizeAskAsyncAmendments(options?.amendments);
    const cleanAgentTaskId =
      options?.agentMode === true ? sanitizeAgentTaskId(options?.agentTaskId) : undefined;
    const cleanResumeRequestId =
      options?.agentMode === true ? sanitizeResumeRequestId(options?.resumeRequestId) : undefined;
    return request<{ id: string; request_id: string }>("/ask/async", {
      method: "POST",
      body: JSON.stringify({
        question,
        focus,
        use_database: useDatabase,
        web_search_enabled: webSearchEnabled,
        request_id: requestId,
        ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
        ...(threadId ? { thread_id: threadId } : {}),
        ...(sourceScopeId
          ? { source_scope_id: sourceScopeId }
          : sourceVersionIds !== undefined
            ? { source_version_ids: sourceVersionIds }
            : {}),
        ...(typeof options?.agentMode === "boolean" ? { agent_mode: options.agentMode } : {}),
        ...(options?.agentMode && options.agentTarget && useDatabase && !focus && sourceVersionIds?.length !== 0
          ? { agent_target: options.agentTarget } : {}),
        ...(cleanAgentTaskId ? { agent_task_id: cleanAgentTaskId } : {}),
        ...(cleanResumeRequestId ? { resume_request_id: cleanResumeRequestId } : {}),
        ...(cleanAmendments !== undefined ? { amendments: cleanAmendments } : {}),
      }),
      signal,
    });
  },
  cancelAskRequest: (requestId: string) => request<{ request_id: string; cancelled: boolean; job_id?: string | null; job_status?: string | null }>(`/ask/requests/${encodeURIComponent(requestId)}/cancel`, { method: "POST" }),
  clearAskThread: (threadId: string) => request<{ thread_id: string; cleared: boolean }>(`/ask/thread/${encodeURIComponent(threadId)}`, { method: "DELETE" }),
  parse: (text: string) => request<{ content: string; preview: Record<string, unknown>; source_name?: string; source_id?: string; version_id?: string; index_state?: SourceIndexStatus }>("/graphs/parse", {
    method: "POST",
    headers: {},
    timeoutMs: API_TIMEOUT_LONG_MS,
    body: new URLSearchParams({ text }),
  }),
  parseSource: (source: { file?: File; url?: string; text?: string; title?: string }) => {
    const form = new FormData();
    if (source.file) form.append("file", source.file);
    if (source.url) form.append("url", source.url);
    if (source.text) form.append("text", source.text);
    if (source.title?.trim()) form.append("title", source.title.trim());
    return request<{ content: string; preview: Record<string, unknown>; source_name?: string; source_id?: string; version_id?: string; parse_status?: string; parse_error?: string; index_state?: SourceIndexStatus }>("/graphs/parse", {
      method: "POST", headers: {}, timeoutMs: API_TIMEOUT_LONG_MS, body: form,
    });
  },
  generate: (content: string, options: { webSearchEnabled?: boolean; learningGoal?: string; generationDepth?: string; sourceId?: string; sourceVersionId?: string } = {}) =>
    request<{ id: string; title?: string; nodes: unknown[] }>("/graphs/generate", {
      method: "POST", timeoutMs: API_TIMEOUT_LONG_MS, body: JSON.stringify({ content, output_format: "both", web_search_enabled: options.webSearchEnabled ?? false, auto_link: true, learning_goal: options.learningGoal || "理解主线", generation_depth: options.generationDepth || "standard", ...(options.sourceId ? { source_id: options.sourceId } : {}), ...(options.sourceVersionId ? { source_version_id: options.sourceVersionId } : {}) }),
    }),
  generateAsync: (content: string, options: { chapterIndex?: number; structureId?: string; webSearchEnabled?: boolean; learningGoal?: string; generationDepth?: string; sourceId?: string; sourceVersionId?: string } = {}) =>
    request<{ id: string }>("/graphs/generate/async", {
      method: "POST", body: JSON.stringify({ content, output_format: "both", web_search_enabled: options.webSearchEnabled ?? false, auto_link: true, learning_goal: options.learningGoal || "理解主线", generation_depth: options.generationDepth || "standard", ...(options.sourceId ? { source_id: options.sourceId } : {}), ...(options.sourceVersionId ? { source_version_id: options.sourceVersionId } : {}), ...(options.chapterIndex !== undefined ? { selected_chapters: [options.chapterIndex], structure_id: options.structureId } : {}) }),
    }),
  job: (id: string, signal?: AbortSignal) => request<JobSnapshot>(`/jobs/${encodeURIComponent(id)}`, { signal }),
  cancelJob: (id: string) => request<Pick<JobSnapshot, "id" | "status" | "stage" | "cancellation_blocked">>(`/jobs/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  retryJob: (id: string) => request<{ id: string }>(`/jobs/${encodeURIComponent(id)}/retry`, { method: "POST" }),
  resumeJob: (id: string, input: ResumeJobInput, signal?: AbortSignal) => requestResumeJob(id, input, signal),
  systemInfo: () => request<SystemRuntimeInfo>("/system/info"),
  checkAppUpdate: (currentVersion?: string) =>
    request<AppUpdateCheckResult>(
      `/system/update-check${currentVersion ? `?current_version=${encodeURIComponent(currentVersion)}` : ""}`,
    ),
  updateStoragePaths: (payload: {
    data_dir?: string | null;
    backup_dir?: string | null;
    log_dir?: string | null;
    migrate_existing?: boolean;
  }) =>
    request<{
      data_dir: string | null;
      database_path: string;
      backup_dir: string;
      log_dir: string | null;
      migrated: boolean;
    }>("/system/storage-paths", {
      method: "PUT",
      timeoutMs: API_TIMEOUT_LONG_MS,
      body: JSON.stringify(payload),
    }),
  systemDiagnostics: () => request<SystemDiagnostics>("/system/diagnostics"),
  systemSourceObjectPath: (sourceId: string, versionId?: string) =>
    request<{ source_id: string; version_id: string; path: string; filename: string }>(
      `/system/source-object-path?source_id=${encodeURIComponent(sourceId)}${versionId ? `&version_id=${encodeURIComponent(versionId)}` : ""}`,
    ),
  trash: (limit = 100, offset = 0, signal?: AbortSignal) =>
    request<TrashList>(`/trash?limit=${Math.max(1, Math.min(limit, 200))}&offset=${Math.max(0, offset)}`, { signal }),
  trashSettings: () => request<TrashSettings>("/trash/settings"),
  updateTrashSettings: (retentionDays: number) =>
    request<TrashSettings>("/trash/settings", {
      method: "PUT",
      body: JSON.stringify({ retention_days: retentionDays }),
    }),
  search: (
    query: string,
    options: {
      types?: string[];
      limit?: number;
      offset?: number;
      spaceId?: string;
      timeRange?: "all" | "7d" | "30d" | "90d";
      titleOnly?: boolean;
    } = {},
    signal?: AbortSignal,
  ) => {
    const params = new URLSearchParams({ q: query });
    if (options.types && options.types.length > 0) params.set("types", options.types.join(","));
    params.set("limit", String(Math.max(1, Math.min(options.limit ?? 20, 50))));
    params.set("offset", String(Math.max(0, Math.min(options.offset ?? 0, 1000))));
    if (options.spaceId?.trim()) params.set("space_id", options.spaceId.trim());
    if (options.timeRange && options.timeRange !== "all") params.set("time_range", options.timeRange);
    if (options.titleOnly) params.set("title_only", "true");
    return request<SearchResponse>(`/search?${params.toString()}`, { signal });
  },
  createBackup: (label?: string) =>
    request<BackupCreateResult>("/system/backup", {
      method: "POST",
      timeoutMs: API_TIMEOUT_LONG_MS,
      body: JSON.stringify(label ? { label } : {}),
    }),
  listBackups: (signal?: AbortSignal) =>
    request<BackupRecord[]>("/system/backups", { signal }),
  verifyBackup: (backupId: string) =>
    request<BackupVerifyResult>(
      `/system/backups/${encodeURIComponent(backupId)}/verify`,
      { method: "POST", timeoutMs: API_TIMEOUT_LONG_MS },
    ),
  restoreTrashItem: (itemType: TrashItemType, itemId: string) =>
    request<{ type: TrashItemType; id: string; restored: boolean }>(
      `/trash/${encodeURIComponent(itemType)}/${encodeURIComponent(itemId)}/restore`,
      { method: "POST" },
    ),
  purgeTrashItem: (itemType: TrashItemType, itemId: string) =>
    request<{ type: TrashItemType; id: string; deleted: boolean }>(
      `/trash/${encodeURIComponent(itemType)}/${encodeURIComponent(itemId)}`,
      { method: "DELETE" },
    ),
  emptyTrash: () =>
    request<{ purged: number }>("/trash?confirm=true", { method: "DELETE", timeoutMs: API_TIMEOUT_LONG_MS }),
  purgeExpiredTrash: (days = 30) =>
    request<{ purged: number; days: number }>(
      `/trash/purge-expired?days=${Math.max(1, Math.min(days, 3650))}`,
      { method: "POST", timeoutMs: API_TIMEOUT_LONG_MS },
    ),
  workspaceSnapshot: () => request<WorkspaceSnapshot>("/workspace/snapshot"),
  workspaceMigrateLocal: (payload: WorkspaceMigrateLocalPayload) =>
    request<{ stats: Record<string, number>; snapshot: WorkspaceSnapshot }>(
      "/workspace/migrate-local",
      { method: "POST", timeoutMs: API_TIMEOUT_LONG_MS, body: JSON.stringify(payload) },
    ),
  workspaceCreateSpace: (input: {
    id?: string;
    name: string;
    icon?: string;
    color?: string;
    description?: string;
    sort_order?: number;
  }) =>
    request<WorkspaceSpaceRecord>("/workspace/spaces", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  workspaceUpdateSpace: (
    spaceId: string,
    patch: {
      name?: string;
      icon?: string;
      color?: string;
      description?: string;
      sort_order?: number;
    },
  ) =>
    request<WorkspaceSpaceRecord>(`/workspace/spaces/${encodeURIComponent(spaceId)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  workspaceDeleteSpace: (spaceId: string) =>
    request<{ deleted: boolean; id: string }>(`/workspace/spaces/${encodeURIComponent(spaceId)}`, {
      method: "DELETE",
    }),
  workspaceReplaceSpaceItems: (
    spaceId: string, items: WorkspaceSpaceItem[], sourceDelta?: "add" | "remove",
  ) => {
    const suffix = sourceDelta ? `?sources_only=true&source_delta=${sourceDelta}` : "";
    return request<WorkspaceSpaceRecord>(`/workspace/spaces/${encodeURIComponent(spaceId)}/items${suffix}`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    });
  },
  workspaceReorderSpaces: (spaceIds: string[]) =>
    request<{ spaces: WorkspaceSpaceRecord[] }>("/workspace/spaces/order", {
      method: "PUT",
      body: JSON.stringify({ space_ids: spaceIds }),
    }),
  workspaceCreateNote: (input: {
    id?: string;
    title?: string;
    content: string;
    color?: SourceAnnotationColor;
    tags?: string[];
    pinned?: boolean;
    source_id?: string | null;
    space_id?: string | null;
  }) =>
    request<WorkspaceStandaloneNoteRecord>("/workspace/notes", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  workspaceGetNote: (noteId: string) =>
    request<WorkspaceStandaloneNoteRecord>(`/workspace/notes/${encodeURIComponent(noteId)}`),
  workspaceUpdateNote: (
    noteId: string,
    patch: {
      title?: string;
      content?: string;
      color?: SourceAnnotationColor;
      tags?: string[];
      pinned?: boolean;
      expected?: Partial<Pick<WorkspaceStandaloneNoteRecord, "title" | "content" | "color" | "tags" | "pinned">>;
    },
  ) =>
    request<WorkspaceStandaloneNoteRecord>(`/workspace/notes/${encodeURIComponent(noteId)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  workspaceDeleteNote: (noteId: string) =>
    request<{ deleted: boolean; id: string }>(`/workspace/notes/${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    }),
  workspaceUpsertAnnotationExtension: (
    annotationId: string,
    payload: {
      style?: WorkspaceAnnotationExtensionRecord["style"];
      tags?: string[];
      pinned?: boolean;
    },
  ) =>
    request<WorkspaceAnnotationExtensionRecord>(
      `/workspace/annotation-extensions/${encodeURIComponent(annotationId)}`,
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  workspaceDeleteAnnotationExtension: (annotationId: string) =>
    request<{ deleted: boolean }>(
      `/workspace/annotation-extensions/${encodeURIComponent(annotationId)}`,
      { method: "DELETE" },
    ),
  workspaceCreateNoteLink: (input: {
    from_type: WorkspaceNoteLinkRecord["from_type"];
    from_id: string;
    to_type: WorkspaceNoteLinkRecord["to_type"];
    to_id: string;
    relation_label?: string;
  }) =>
    request<WorkspaceNoteLinkRecord>("/workspace/note-links", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  workspaceDeleteNoteLink: (linkId: string) =>
    request<{ deleted: boolean; id: string }>(
      `/workspace/note-links/${encodeURIComponent(linkId)}`,
      { method: "DELETE" },
    ),
  workspaceGetBoardOverlay: (graphId: string) =>
    request<WorkspaceBoardOverlayRecord>(`/workspace/boards/${encodeURIComponent(graphId)}`),
  workspaceUpsertBoardOverlay: (
    graphId: string,
    payload: Record<string, unknown>,
    expectedVersion?: number,
  ) =>
    request<WorkspaceBoardOverlayRecord>(`/workspace/boards/${encodeURIComponent(graphId)}`, {
      method: "PUT",
      body: JSON.stringify({
        payload,
        ...(expectedVersion !== undefined ? { expected_version: expectedVersion } : {}),
      }),
    }),
  workspaceUpsertWindowLayout: (layoutKey: string, payload: Record<string, unknown>) =>
    request<WorkspaceWindowLayoutRecord>(`/workspace/layouts/${encodeURIComponent(layoutKey)}`, {
      method: "PUT",
      body: JSON.stringify({ payload }),
    }),
  workspaceUpsertAskSession: (
    threadId: string,
    payload: {
      title?: string;
      scope?: Record<string, unknown>;
      messages?: Array<Record<string, unknown>>;
    },
  ) =>
    request<WorkspaceAskSessionRecord>(
      `/workspace/ask-sessions/${encodeURIComponent(threadId)}`,
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  workspaceDeleteAskSession: (threadId: string) =>
    request<{ deleted: boolean }>(`/workspace/ask-sessions/${encodeURIComponent(threadId)}`, {
      method: "DELETE",
    }),
  workspaceWatchedVaults: () =>
    request<{ vaults: WorkspaceWatchedVaultRecord[] }>("/workspace/watched-vaults"),
  workspaceAddWatchedVault: (folderPath: string, enabled = true) =>
    request<WorkspaceWatchedVaultRecord>("/workspace/watched-vaults", {
      method: "POST",
      body: JSON.stringify({ folder_path: folderPath, enabled }),
    }),
  workspaceDeleteWatchedVault: (vaultId: string) =>
    request<{ deleted: boolean; id: string }>(
      `/workspace/watched-vaults/${encodeURIComponent(vaultId)}`,
      { method: "DELETE" },
    ),
  uploadWorkspaceAttachment: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ id: string; filename: string; url: string; mime_type: string; size: number }>(
      "/workspace/attachments",
      { method: "POST", headers: {}, timeoutMs: API_TIMEOUT_LONG_MS, body: form },
    );
  },
  fetchWorkspaceAttachmentBlob: async (attachmentId: string, signal?: AbortSignal): Promise<Blob> => {
    const response = await fetch(
      `${apiRoot}/workspace/attachments/${encodeURIComponent(attachmentId)}`,
      { method: "GET", headers: withAuthHeaders(), signal },
    );
    if (!response.ok) {
      throw new ApiHttpError(`无法读取图片附件（${response.status}）`, response.status);
    }
    return response.blob();
  },
  fetchProxiedImageBlob: async (url: string, signal?: AbortSignal): Promise<Blob> => {
    const response = await fetch(
      `${apiRoot}/workspace/image-proxy?url=${encodeURIComponent(url)}`,
      { method: "GET", headers: withAuthHeaders(), signal },
    );
    if (!response.ok) {
      throw new ApiHttpError(`无法代理加载图片（${response.status}）`, response.status);
    }
    return response.blob();
  },
  relatedSources: (sourceId: string, limit = 6, signal?: AbortSignal) =>
    request<RelatedSourceItem[]>(
      `/sources/${encodeURIComponent(sourceId)}/related?limit=${encodeURIComponent(String(limit))}`,
      { signal },
    ),
};
