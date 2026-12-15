/**
 * Central write-flush registry for debounced client stores.
 * Coordinates exit-time flushing across Tauri desktop close events and browser pagehide/beforeunload.
 */

export type PendingFlushHandler = () => Promise<void> | void;

export type FlushAllResult = {
  ok: boolean;
  failed: string[];
};

const flushHandlers = new Map<string, PendingFlushHandler>();

/**
 * Register a named pending-write flush handler.
 * Re-registering the same `id` replaces the previous handler cleanly.
 */
export function registerPendingFlush(id: string, fn: PendingFlushHandler): () => void {
  const cleanId = id.trim();
  if (!cleanId) {
    throw new Error("registerPendingFlush requires a non-empty id");
  }
  flushHandlers.set(cleanId, fn);
  return () => {
    if (flushHandlers.get(cleanId) === fn) {
      flushHandlers.delete(cleanId);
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
  const entries = Array.from(flushHandlers.entries());
  if (entries.length === 0) {
    return { ok: true, failed: [] };
  }

  const safeTimeoutMs = Number.isFinite(timeoutMs) ? Math.max(0, timeoutMs) : 2000;
  const pendingIds = new Set(entries.map(([id]) => id));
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

    const markDone = (id: string, err?: unknown) => {
      pendingIds.delete(id);
      if (err !== undefined) {
        failedIds.add(id);
        console.warn(`[KnowNexus][flush] Handler "${id}" failed`, err);
      }
      if (pendingIds.size === 0) {
        finish();
      }
    };

    for (const [id, fn] of entries) {
      try {
        const result = fn();
        if (result && typeof (result as Promise<void>).then === "function") {
          void (result as Promise<void>).then(
            () => markDone(id),
            (err) => markDone(id, err),
          );
        } else {
          markDone(id);
        }
      } catch (err) {
        markDone(id, err);
      }
    }
  });
}
