/**
 * Central write-flush registry for debounced client stores.
 * Coordinates exit-time flushing across Tauri desktop close events and browser pagehide/beforeunload.
 */

export type PendingFlushHandler = () => Promise<void | boolean> | void | boolean;

// A timed-out write may still be running. A retry must not treat its cleared debounce
// timer as proof that the write completed.
const running = new Map<string, Promise<void | boolean>>();

export function createPrepareCloseHandler(
  flush: () => Promise<boolean>,
  confirm: (requestId: number, ok: boolean) => Promise<boolean>,
) {
  const active = new Set<number>();
  let tail: Promise<boolean> | undefined;
  return async ({ requestId }: { requestId: number }): Promise<void> => {
    if (active.has(requestId)) return;
    active.add(requestId);
    const task = tail ? tail.then(flush, flush) : Promise.resolve().then(flush);
    tail = task;
    let ok = false;
    try {
      ok = await task;
    } catch (err) {
      console.warn("[KnowNexus][flush] Window write failed", err);
    } finally {
      if (tail === task) tail = undefined;
      active.delete(requestId);
    }
    await confirm(requestId, ok);
  };
}

export type FlushAllResult = {
  ok: boolean;
  failed: string[];
};

const flushHandlers = new Map<string, PendingFlushHandler>();
const savedChecks = new Map<string, () => boolean>();

/**
 * Register a named pending-write flush handler.
 * Re-registering the same `id` replaces the previous handler cleanly.
 */
export function registerPendingFlush(
  id: string,
  fn: PendingFlushHandler,
  isSaved?: () => boolean,
): () => void {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new Error("registerPendingFlush requires a non-empty id");
  }
  flushHandlers.set(cleanId, fn);
  if (isSaved) savedChecks.set(cleanId, isSaved);
  else savedChecks.delete(cleanId);
  return () => {
    if (flushHandlers.get(cleanId) === fn) {
      flushHandlers.delete(cleanId);
      savedChecks.delete(cleanId);
    }
  };
}

export function getRegisteredFlushIds(): string[] {
  return Array.from(flushHandlers.keys());
}

/**
 * Flush all registered pending writes concurrently with a hard timeout ceiling so
 * window close / app quit can never hang even if a network request stalls.
 */
export async function flushAllPendingWrites(timeoutMs = 2000): Promise<FlushAllResult> {
  const entries = new Map(flushHandlers);
  const checks = new Map(savedChecks);
  for (const [id, task] of running) {
    if (!entries.has(id)) entries.set(id, () => task);
  }
  if (entries.size === 0) {
    return { ok: true, failed: [] };
  }

  const safeTimeoutMs = Number.isFinite(timeoutMs) ? Math.max(0, timeoutMs) : 2000;
  const pendingIds = new Set(entries.keys());
  const failedIds = new Set<string>();

  return new Promise<FlushAllResult>((resolve) => {
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const stillPending of pendingIds) {
        failedIds.add(stillPending);
      }
      // Editors may enqueue a write while another store's handler is already idle.
      for (const [id, isSaved] of checks) {
        try {
          if (!isSaved()) failedIds.add(id);
        } catch {
          failedIds.add(id);
        }
      }
      const failed = Array.from(failedIds);
      resolve({ ok: failed.length === 0, failed });
    };

    const timer = setTimeout(() => {
      if (pendingIds.size > 0) {
        console.warn("[KnowNexus][flush] Timed out waiting for pending writes", {
          timeoutMs: safeTimeoutMs,
          timedOut: Array.from(pendingIds),
        });
      }
      finish();
    }, safeTimeoutMs);

    const markDone = (id: string, ok: boolean, err?: unknown) => {
      pendingIds.delete(id);
      if (!ok) {
        failedIds.add(id);
        console.warn(`[KnowNexus][flush] Handler "${id}" failed`, err);
      }
      if (pendingIds.size === 0) {
        finish();
      }
    };

    for (const [id, fn] of entries) {
      const previous = running.get(id);
      // Re-run after a successful older flush so edits made while waiting are included.
      // Start synchronously for pagehide, converting thrown errors to rejections.
      const run = async () => fn();
      const retry = () => settled ? false : run();
      const task = previous ? previous.then(retry, retry) : run();
      running.set(id, task);
      const done = (ok: boolean, err?: unknown) => {
        if (running.get(id) === task) running.delete(id);
        markDone(id, ok, err);
      };
      void task.then((ok) => done(ok !== false), (err) => done(false, err));
    }
  });
}
