import type { HighlightColor } from "../stores/annotationStore";

export type StandaloneNotePatch = Partial<{
  title: string;
  body: string;
  color: HighlightColor;
  tags: string[];
  pinned: boolean;
}>;

export type NoteFingerprintInput = {
  title: string;
  body: string;
  color: HighlightColor;
  tags: string[];
  pinned?: boolean;
};

export type RecentNoteCommitRecord = {
  staleFingerprints: Set<string>;
  committedFingerprint: string;
  serverUpdatedAtMs: number | null;
  committedAtMs: number;
};

export const STALE_HYDRATE_WINDOW_MS = 10_000;
const MAX_STALE_FINGERPRINTS = 8;

export function standaloneNoteFingerprint(note: NoteFingerprintInput): string {
  return JSON.stringify([
    note.title,
    note.body,
    note.color,
    note.tags,
    Boolean(note.pinned),
  ]);
}

/**
 * Parse SQLite UTC timestamps ("YYYY-MM-DD HH:MM:SS") or ISO-8601 strings
 * consistently as UTC epoch milliseconds so cross-format comparisons never drift by local TZ.
 */
export function parseServerTimestampMs(raw: string | undefined | null): number | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(trimmed)
    ? `${trimmed.replace(" ", "T")}Z`
    : trimmed;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

export function recordRecentNoteCommit(
  store: Map<string, RecentNoteCommitRecord>,
  id: string,
  params: {
    prevFingerprints: Iterable<string>;
    committedNote: NoteFingerprintInput;
    serverUpdatedAt?: string | null;
    nowMs?: number;
  },
): void {
  const nowMs = params.nowMs ?? Date.now();
  const committedFingerprint = standaloneNoteFingerprint(params.committedNote);
  const existing = store.get(id);
  const staleFingerprints = new Set<string>();
  if (existing && nowMs - existing.committedAtMs <= STALE_HYDRATE_WINDOW_MS) {
    for (const fp of existing.staleFingerprints) {
      if (fp !== committedFingerprint) staleFingerprints.add(fp);
    }
    if (existing.committedFingerprint !== committedFingerprint) {
      staleFingerprints.add(existing.committedFingerprint);
    }
  }
  for (const fp of params.prevFingerprints) {
    if (fp !== committedFingerprint) staleFingerprints.add(fp);
  }
  while (staleFingerprints.size > MAX_STALE_FINGERPRINTS) {
    const oldest = staleFingerprints.values().next().value;
    if (oldest === undefined) break;
    staleFingerprints.delete(oldest);
  }

  const parsedServerMs = parseServerTimestampMs(params.serverUpdatedAt);
  const prevServerMs = existing?.serverUpdatedAtMs ?? null;
  const serverUpdatedAtMs =
    parsedServerMs !== null && prevServerMs !== null
      ? Math.max(parsedServerMs, prevServerMs)
      : parsedServerMs ?? prevServerMs;

  store.set(id, {
    staleFingerprints,
    committedFingerprint,
    serverUpdatedAtMs,
    committedAtMs: nowMs,
  });
}

/**
 * Determine whether a hydrated server copy of a note is provably an older in-flight snapshot
 * predating a just-committed local write. Returns `true` to keep local editable fields.
 */
export function isStaleHydratedNote(
  store: Map<string, RecentNoteCommitRecord>,
  id: string,
  serverNote: NoteFingerprintInput & { updatedAt?: string | null },
  nowMs: number = Date.now(),
): boolean {
  const rec = store.get(id);
  if (!rec) return false;

  if (nowMs - rec.committedAtMs > STALE_HYDRATE_WINDOW_MS) {
    store.delete(id);
    return false;
  }

  const srvFp = standaloneNoteFingerprint(serverNote);
  if (srvFp === rec.committedFingerprint) {
    store.delete(id);
    return false;
  }

  const srvTs = parseServerTimestampMs(serverNote.updatedAt);
  if (rec.serverUpdatedAtMs !== null && srvTs !== null && srvTs < rec.serverUpdatedAtMs) {
    return true;
  }

  if (
    rec.staleFingerprints.has(srvFp) &&
    (rec.serverUpdatedAtMs === null || srvTs === null || srvTs <= rec.serverUpdatedAtMs)
  ) {
    return true;
  }

  // Server has a genuine newer remote edit from another window.
  store.delete(id);
  return false;
}

type PendingPatchBatch = {
  patch: StandaloneNotePatch;
  prevFingerprints: Set<string>;
  resolvers: Array<(ok: boolean) => void>;
};

type PendingDeleteOp = {
  run: () => Promise<boolean>;
  resolvers: Array<(ok: boolean) => void>;
};

type NoteQueueEntry = {
  running: boolean;
  pendingCreate: (() => Promise<void>) | null;
  pendingPatch: PendingPatchBatch | null;
  pendingDelete: PendingDeleteOp | null;
  idleWaiters: Array<() => void>;
};

/**
 * Per-note serialized mutation queue:
 * - Guarantees strict ordering for the same note ID: CREATE -> coalesced PATCH(es) -> DELETE.
 * - Eliminates out-of-order HTTP PATCH overwrites in SQLite and CREATE-vs-PATCH 404/500 races.
 * - Coalesces rapid bursts of patches while an earlier mutation is in flight.
 * - Exposes `hasPending(id)` and `flushAll()` for hydration protection and window-close flush.
 */
export class StandaloneNoteSyncQueue {
  private readonly entries = new Map<string, NoteQueueEntry>();

  private getOrCreate(id: string): NoteQueueEntry {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = {
        running: false,
        pendingCreate: null,
        pendingPatch: null,
        pendingDelete: null,
        idleWaiters: [],
      };
      this.entries.set(id, entry);
    }
    return entry;
  }

  private cleanupIfIdle(id: string, entry: NoteQueueEntry): void {
    if (
      !entry.running &&
      !entry.pendingCreate &&
      !entry.pendingPatch &&
      !entry.pendingDelete
    ) {
      const waiters = entry.idleWaiters.splice(0);
      this.entries.delete(id);
      for (const resolve of waiters) resolve();
    }
  }

  private pump(
    id: string,
    entry: NoteQueueEntry,
    runPatch: (id: string, patch: StandaloneNotePatch, prevFingerprints: Set<string>) => Promise<boolean>,
  ): void {
    if (entry.running) return;

    if (entry.pendingCreate) {
      const runCreate = entry.pendingCreate;
      entry.pendingCreate = null;
      entry.running = true;
      void Promise.resolve()
        .then(runCreate)
        .catch((err) => {
          console.warn("[KnowNexus][notes-queue] create task rejected", err);
        })
        .finally(() => {
          entry.running = false;
          this.pump(id, entry, runPatch);
        });
      return;
    }

    if (entry.pendingDelete) {
      // Any unsent patches before a delete are superseded.
      if (entry.pendingPatch) {
        const dropped = entry.pendingPatch;
        entry.pendingPatch = null;
        for (const resolve of dropped.resolvers) resolve(false);
      }
      const del = entry.pendingDelete;
      entry.pendingDelete = null;
      entry.running = true;
      void Promise.resolve()
        .then(del.run)
        .then(
          (ok) => {
            for (const resolve of del.resolvers) resolve(ok);
          },
          () => {
            for (const resolve of del.resolvers) resolve(false);
          },
        )
        .finally(() => {
          entry.running = false;
          this.pump(id, entry, runPatch);
        });
      return;
    }

    if (entry.pendingPatch) {
      const batch = entry.pendingPatch;
      entry.pendingPatch = null;
      entry.running = true;
      void Promise.resolve()
        .then(() => runPatch(id, batch.patch, batch.prevFingerprints))
        .then(
          (ok) => {
            for (const resolve of batch.resolvers) resolve(ok);
          },
          () => {
            for (const resolve of batch.resolvers) resolve(false);
          },
        )
        .finally(() => {
          entry.running = false;
          this.pump(id, entry, runPatch);
        });
      return;
    }

    this.cleanupIfIdle(id, entry);
  }

  enqueueCreate(
    id: string,
    runCreate: () => Promise<void>,
    runPatch: (id: string, patch: StandaloneNotePatch, prevFingerprints: Set<string>) => Promise<boolean>,
  ): void {
    const entry = this.getOrCreate(id);
    entry.pendingCreate = runCreate;
    this.pump(id, entry, runPatch);
  }

  enqueuePatch(
    id: string,
    patch: StandaloneNotePatch,
    prevFingerprint: string | null,
    runPatch: (id: string, patch: StandaloneNotePatch, prevFingerprints: Set<string>) => Promise<boolean>,
  ): Promise<boolean> {
    const entry = this.getOrCreate(id);
    return new Promise<boolean>((resolve) => {
      if (entry.pendingPatch) {
        entry.pendingPatch.patch = { ...entry.pendingPatch.patch, ...patch };
        if (prevFingerprint) entry.pendingPatch.prevFingerprints.add(prevFingerprint);
        entry.pendingPatch.resolvers.push(resolve);
      } else {
        const prevFingerprints = new Set<string>();
        if (prevFingerprint) prevFingerprints.add(prevFingerprint);
        entry.pendingPatch = {
          patch: { ...patch },
          prevFingerprints,
          resolvers: [resolve],
        };
      }
      this.pump(id, entry, runPatch);
    });
  }

  enqueueDelete(
    id: string,
    runDelete: () => Promise<boolean>,
    runPatch: (id: string, patch: StandaloneNotePatch, prevFingerprints: Set<string>) => Promise<boolean>,
  ): Promise<boolean> {
    const entry = this.getOrCreate(id);
    // Drop any unsent patches immediately since the note is scheduled for deletion.
    if (entry.pendingPatch) {
      const dropped = entry.pendingPatch;
      entry.pendingPatch = null;
      for (const resolve of dropped.resolvers) resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      if (entry.pendingDelete) {
        entry.pendingDelete.resolvers.push(resolve);
      } else {
        entry.pendingDelete = {
          run: runDelete,
          resolvers: [resolve],
        };
      }
      this.pump(id, entry, runPatch);
    });
  }

  hasPending(id: string): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;
    return Boolean(
      entry.running || entry.pendingCreate || entry.pendingPatch || entry.pendingDelete,
    );
  }

  hasQueuedFollowUp(id: string): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;
    return Boolean(entry.pendingCreate || entry.pendingPatch || entry.pendingDelete);
  }

  pendingIds(): string[] {
    const out: string[] = [];
    for (const [id, entry] of this.entries) {
      if (entry.running || entry.pendingCreate || entry.pendingPatch || entry.pendingDelete) {
        out.push(id);
      }
    }
    return out;
  }

  async waitForIdle(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (entry && this.hasPending(id)) {
      await new Promise<void>((resolve) => entry.idleWaiters.push(resolve));
    }
  }

  async flushAll(): Promise<void> {
    while (this.entries.size > 0) {
      const waits: Array<Promise<void>> = [];
      for (const entry of this.entries.values()) {
        if (entry.running || entry.pendingCreate || entry.pendingPatch || entry.pendingDelete) {
          waits.push(
            new Promise<void>((resolve) => {
              entry.idleWaiters.push(resolve);
            }),
          );
        }
      }
      if (waits.length === 0) break;
      await Promise.all(waits);
    }
  }
}
