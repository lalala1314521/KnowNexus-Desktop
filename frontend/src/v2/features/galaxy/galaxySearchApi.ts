import { api, ApiHttpError } from "../../../api";
import type { GalaxySnapshotConcept, GalaxySnapshotPage } from "../../../types";
import {
  GalaxySnapshotSearchClient,
  GalaxySnapshotStaleError,
  type GalaxySearchTransportRequest,
} from "./galaxySearchController";

interface ApiEnvelope<T> {
  ok?: unknown;
  data?: T;
  error?: unknown;
}

function extractErrorMessage(body: unknown, status: number): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    const err = (body as { error?: unknown }).error;
    if (typeof err === "string" && err.trim()) return err;
    if (typeof err === "object" && err !== null && "message" in err) {
      const msg = (err as { message?: unknown }).message;
      if (typeof msg === "string" && msg.trim()) return msg;
    }
  }
  return `星图检索失败（${status}）`;
}

export async function fetchGalaxySnapshotSearch(
  request: GalaxySearchTransportRequest,
  signal: AbortSignal,
): Promise<GalaxySnapshotPage<GalaxySnapshotConcept>> {
  const query: Record<string, string | number | undefined> = {
    snapshot_token: request.snapshotToken,
    query: request.query,
    limit: request.limit,
    ...(request.cursor ? { cursor: request.cursor } : {}),
    ...(request.domainId ? { domain_id: request.domainId } : {}),
  };

  const { status, body } = await api.galaxySnapshotTransport(
    { kind: "search", path: "/galaxy/search", query },
    signal,
  );

  if (status === 409) {
    throw new GalaxySnapshotStaleError(
      request.snapshotToken,
      extractErrorMessage(body, status),
    );
  }

  const envelope = (typeof body === "object" && body !== null ? body : null) as
    | ApiEnvelope<GalaxySnapshotPage<GalaxySnapshotConcept>>
    | null;

  if (status < 200 || status >= 300 || !envelope || envelope.ok !== true || !envelope.data) {
    throw new ApiHttpError(extractErrorMessage(body, status), status);
  }

  return envelope.data;
}

/**
 * Shared snapshot-scoped `/api/v1/galaxy/search` client for GalaxyPage and MergePanel.
 * Automatically purges cached pages & aborts stale requests whenever `snapshotToken` changes.
 */
export const sharedGalaxySearchClient = new GalaxySnapshotSearchClient(
  fetchGalaxySnapshotSearch,
  { maxCacheEntries: 64 },
);
