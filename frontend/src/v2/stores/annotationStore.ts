import { create } from "zustand";
import { api } from "../../api";
import type { SourceAnnotation, SourceAnnotationColor } from "../../types";
import { desktopBridge } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { reportWriteFailure } from "./uiStore";

export type HighlightColor = SourceAnnotationColor;

export type DocumentAnnotation = {
  id: string;
  /** Stable React reconciliation key across optimistic tempId -> serverId promotion. */
  clientKey?: string;
  sourceId: string;
  versionId: string;
  quote: string;
  note: string;
  color: HighlightColor;
  charStart?: number | null;
  charEnd?: number | null;
  page?: number | null;
  rects?: Array<{ x: number; y: number; w: number; h: number }> | null;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
};

type IdReconciler = (tempId: string, serverId: string) => void;

const STORAGE_KEY = "nexus-v2-doc-annotations";
const noteTimers = new Map<
  string,
  { timer: ReturnType<typeof setTimeout>; sourceId: string; versionId: string; id: string }
>();
const pendingCreates = new Set<string>();
const pendingNoteEdits = new Set<string>();
const pendingColorEdits = new Set<string>();
const idReconcilers = new Set<IdReconciler>();
const deletedDraftIds = new Set<string>();

export function registerAnnotationIdReconciler(listener: IdReconciler): () => void {
  idReconcilers.add(listener);
  return () => {
    idReconcilers.delete(listener);
  };
}

function docKey(sourceId: string, versionId: string): string {
  return `${sourceId}:${versionId || "latest"}`;
}

function fromServer(raw: SourceAnnotation): DocumentAnnotation {
  return {
    id: raw.id,
    sourceId: raw.source_id,
    versionId: raw.source_version_id,
    quote: raw.quote,
    note: raw.note ?? "",
    color: raw.color,
    charStart: raw.char_start ?? null,
    charEnd: raw.char_end ?? null,
    page: raw.page ?? null,
    rects: raw.rects ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    synced: true,
  };
}

function loadAll(): Record<string, DocumentAnnotation[]> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, DocumentAnnotation[]>;
  } catch {
    return {};
  }
}

function saveAll(map: Record<string, DocumentAnnotation[]>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export const HIGHLIGHT_COLORS: Array<{
  id: HighlightColor;
  label: string;
  swatch: string;
  border: string;
}> = [
  { id: "amber", label: "琥珀黄", swatch: "#f59e0b", border: "#d97706" },
  { id: "emerald", label: "薄荷绿", swatch: "#10b981", border: "#059669" },
  { id: "sky", label: "钴蓝", swatch: "#3b82f6", border: "#2563eb" },
  { id: "rose", label: "珊瑚粉", swatch: "#f43f5e", border: "#e11d48" },
];

type AnnotationState = {
  byDoc: Record<string, DocumentAnnotation[]>;
  acceptAnnotation: (saved: SourceAnnotation) => void;
  removeConfirmedAnnotation: (sourceId: string, versionId: string, id: string) => void;
  syncingDocs: Record<string, boolean>;
  loadFromServer: (sourceId: string, versionId: string) => Promise<void>;
  hydrateAllFromServer: () => Promise<void>;
  hydrateMultipleFromServer: (
    targets: Array<{ sourceId: string; versionId: string }>,
    concurrency?: number,
  ) => Promise<void>;
  addAnnotation: (input: {
    sourceId: string;
    versionId: string;
    quote: string;
    color: HighlightColor;
    note?: string;
    charStart?: number | null;
    charEnd?: number | null;
    page?: number | null;
    rects?: Array<{ x: number; y: number; w: number; h: number }> | null;
  }) => DocumentAnnotation;
  updateNote: (sourceId: string, versionId: string, id: string, note: string) => void;
  updateColor: (sourceId: string, versionId: string, id: string, color: HighlightColor) => void;
  removeAnnotation: (sourceId: string, versionId: string, id: string) => Promise<boolean>;
  flushPendingSync: () => Promise<void>;
};

export function hasPendingAnnotationEdit(sourceId: string, versionId: string, id: string) {
  const key = `${docKey(sourceId, versionId)}:${id}`;
  return pendingNoteEdits.has(key) || pendingColorEdits.has(key) || noteTimers.has(key);
}

export const useAnnotationStore = create<AnnotationState>((set, get) => {
  let revision = 0;
  let latestHydration = 0;
  const documentRevisions = new Map<string, number>();
  const activeDocumentLoads = new Map<string, number>();

  const changedSince = (key: string, startedAt: number) =>
    (documentRevisions.get(key) ?? 0) > startedAt;

  const flushNoteEdit = async (
    sourceId: string,
    versionId: string,
    id: string,
    rethrow = false,
  ): Promise<void> => {
    const key = docKey(sourceId, versionId);
    const timerKey = `${key}:${id}`;
    const existing = noteTimers.get(timerKey);
    if (existing) {
      clearTimeout(existing.timer);
      noteTimers.delete(timerKey);
    }
    const cur = (get().byDoc[key] ?? []).find((x) => x.id === id);
    if (!cur || !cur.synced) {
      pendingNoteEdits.delete(timerKey);
      return;
    }
    const sentNote = cur.note;
    try {
      await api.updateSourceAnnotation(sourceId, id, { note: sentNote });
      const latest = (get().byDoc[key] ?? []).find((x) => x.id === id);
      if (!latest || latest.note === sentNote) {
        pendingNoteEdits.delete(timerKey);
      }
      desktopBridge.window.emitStateSync("notes", sourceId);
    } catch (err) {
      reportWriteFailure({
        scope: `annotation:note:${sourceId}`,
        title: "保存标注随记失败",
        error: err,
        onRetry: () => flushNoteEdit(sourceId, versionId, id, false),
      });
      if (rethrow) {
        throw err;
      }
    }
  };

  const syncDraftAnnotation = (sourceId: string, versionId: string, tempId: string): void => {
    const key = docKey(sourceId, versionId);
    const current = (get().byDoc[key] ?? []).find((x) => x.id === tempId);
    if (!current || current.synced) return;

    const cleanupServerCopy = (serverId: string): void => {
      void api
        .deleteSourceAnnotation(sourceId, serverId)
        .then(() => {
          desktopBridge.window.emitStateSync("notes", sourceId);
        })
        .catch((err) => {
          reportWriteFailure({
            scope: `annotation:cleanup:${sourceId}`,
            title: "同步删除已撤销标注失败",
            error: err,
            onRetry: () => cleanupServerCopy(serverId),
          });
        });
    };

    const applyPendingPatch = (
      serverId: string,
      patch: { note?: string; color?: HighlightColor },
    ): void => {
      const editKey = `${key}:${serverId}`;
      if (patch.note !== undefined) pendingNoteEdits.add(editKey);
      if (patch.color !== undefined) pendingColorEdits.add(editKey);
      void api
        .updateSourceAnnotation(sourceId, serverId, patch)
        .then(() => {
          const latest = (get().byDoc[key] ?? []).find((x) => x.id === serverId);
          if (patch.note !== undefined && latest?.note === patch.note) pendingNoteEdits.delete(editKey);
          if (patch.color !== undefined && latest?.color === patch.color) pendingColorEdits.delete(editKey);
          desktopBridge.window.emitStateSync("notes", sourceId);
        })
        .catch((err) => {
          reportWriteFailure({
            scope: `annotation:patch:${sourceId}`,
            title: "同步标注后续修改失败",
            error: err,
            onRetry: () => applyPendingPatch(serverId, patch),
          });
        });
    };

    pendingCreates.add(tempId);
    void api
      .createSourceAnnotation(sourceId, {
        source_version_id: versionId,
        quote: current.quote,
        note: current.note,
        color: current.color,
        char_start: current.charStart ?? null,
        char_end: current.charEnd ?? null,
        page: current.page ?? null,
        rects: current.rects ?? null,
      })
      .then((created) => {
        if (!created?.id) throw new Error("本地服务未返回标注 ID");
        pendingCreates.delete(tempId);

        // If user deleted the optimistic draft while POST was in flight, delete the created server record cleanly.
        if (deletedDraftIds.has(tempId)) {
          deletedDraftIds.delete(tempId);
          cleanupServerCopy(created.id);
          return;
        }

        let deletedBeforeSettle = false;
        let pendingPatch: { note?: string; color?: HighlightColor } | null = null;

        set((state) => {
          const list = state.byDoc[key];
          if (!list) {
            deletedBeforeSettle = true;
            return state;
          }
          const currentDraft = list.find((x) => x.id === tempId);
          if (!currentDraft) {
            deletedBeforeSettle = true;
            return state;
          }
          const serverItem = fromServer(created);
          const latestNote = currentDraft.note;
          const latestColor = currentDraft.color;
          const promoted: DocumentAnnotation = {
            ...serverItem,
            clientKey: currentDraft.clientKey ?? tempId,
            note: latestNote,
            color: latestColor,
          };
          const nextList = list.map((x) => (x.id === tempId ? promoted : x));
          const next = { ...state.byDoc, [key]: nextList };
          saveAll(next);

          if (latestNote !== serverItem.note || latestColor !== serverItem.color) {
            pendingPatch = {
              ...(latestNote !== serverItem.note ? { note: latestNote } : {}),
              ...(latestColor !== serverItem.color ? { color: latestColor } : {}),
            };
          }
          return { byDoc: next };
        });

        const tempTimerKey = `${key}:${tempId}`;
        pendingNoteEdits.delete(tempTimerKey);
        const prevTempTimer = noteTimers.get(tempTimerKey);
        if (prevTempTimer) {
          clearTimeout(prevTempTimer.timer);
          noteTimers.delete(tempTimerKey);
        }

        if (deletedBeforeSettle) {
          cleanupServerCopy(created.id);
          return;
        }

        if (pendingPatch) {
          applyPendingPatch(created.id, pendingPatch);
        }

        if (created.id !== tempId) {
          for (const listener of idReconcilers) {
            listener(tempId, created.id);
          }
        }
        desktopBridge.window.emitStateSync("notes", sourceId);
      })
      .catch((err) => {
        reportWriteFailure({
          scope: `annotation:create:${sourceId}`,
          title: "保存文档标注失败",
          error: err,
          onRetry: () => syncDraftAnnotation(sourceId, versionId, tempId),
        });
      });
  };

  return {
  byDoc: typeof window !== "undefined" ? loadAll() : {},
  acceptAnnotation: (saved) => {
    const item = fromServer(saved);
    const key = docKey(item.sourceId, item.versionId);
    documentRevisions.set(key, ++revision);
    const { byDoc } = get();
    const next = { ...byDoc, [key]: [item, ...(byDoc[key] ?? []).filter((x) => x.id !== item.id)] };
    saveAll(next);
    set({ byDoc: next });
    desktopBridge.window.emitStateSync("notes", "annotation:" + item.sourceId);
  },
  syncingDocs: {},

  loadFromServer: async (sourceId, versionId) => {
    if (!sourceId || !versionId) return;
    const key = docKey(sourceId, versionId);
    const startedAt = ++revision;
    activeDocumentLoads.set(key, startedAt);
    set((s) => ({ syncingDocs: { ...s.syncingDocs, [key]: true } }));
    try {
      const remote = await api.sourceAnnotations(sourceId, versionId);
      if (
        activeDocumentLoads.get(key) !== startedAt ||
        latestHydration > startedAt ||
        changedSince(key, startedAt)
      ) return;
      if (!Array.isArray(remote)) return;
      const mapped = remote.map(fromServer);
      documentRevisions.set(key, startedAt);
      set((state) => {
        const existingList = state.byDoc[key] ?? [];
        const existingById = new Map(existingList.map((item) => [item.id, item]));
        const unsyncedLocal = existingList.filter((item) => item.synced === false);
        const remoteIds = new Set(mapped.map((m) => m.id));
        // Preserve in-flight or debounced local edits so refreshes never clobber unsaved typing.
        const protectedMapped = mapped.map((m) => {
          const timerKey = `${key}:${m.id}`;
          const local = existingById.get(m.id);
          if (!local) return m;
          const keepNote = pendingNoteEdits.has(timerKey);
          const keepColor = pendingColorEdits.has(timerKey);
          if (!keepNote && !keepColor) return m;
          return {
            ...m,
            ...(keepNote ? { note: local.note, updatedAt: local.updatedAt } : {}),
            ...(keepColor ? { color: local.color, updatedAt: local.updatedAt } : {}),
          };
        });
        const merged = [
          ...unsyncedLocal.filter((u) => !remoteIds.has(u.id)),
          ...protectedMapped,
        ];
        const next = { ...state.byDoc, [key]: merged };
        saveAll(next);
        return { byDoc: next };
      });
    } catch (err) {
      console.warn("[KnowNexus][annotations] loadFromServer failed", { sourceId, versionId, err });
    } finally {
      if (activeDocumentLoads.get(key) === startedAt) {
        activeDocumentLoads.delete(key);
        set((s) => ({ syncingDocs: { ...s.syncingDocs, [key]: false } }));
      }
    }
  },

  hydrateAllFromServer: async () => {
    // A full refresh fences older document requests, including documents absent from its reply.
    const startedAt = ++revision;
    latestHydration = startedAt;
    try {
      const remote = await api.listAllAnnotations();
      if (latestHydration !== startedAt) return;
      if (!Array.isArray(remote)) return;
      const mapped = remote.map(fromServer);
      set((state) => {
        const remoteIds = new Set(mapped.map((m) => m.id));
        const grouped: Record<string, DocumentAnnotation[]> = {};

        for (const item of mapped) {
          const key = docKey(item.sourceId, item.versionId);
          if (changedSince(key, startedAt)) continue;
          const existingList = state.byDoc[key] ?? [];
          const local = existingList.find((x) => x.id === item.id);
          const timerKey = `${key}:${item.id}`;
          const keepNote = Boolean(local && pendingNoteEdits.has(timerKey));
          const keepColor = Boolean(local && pendingColorEdits.has(timerKey));
          const protectedItem: DocumentAnnotation = {
            ...item,
            ...(local?.clientKey ? { clientKey: local.clientKey } : {}),
            ...(keepNote && local ? { note: local.note, updatedAt: local.updatedAt } : {}),
            ...(keepColor && local ? { color: local.color, updatedAt: local.updatedAt } : {}),
          };
          (grouped[key] ??= []).push(protectedItem);
        }

        // Keep newer document results and unsynced drafts while applying the rest of the snapshot.
        for (const [key, existingList] of Object.entries(state.byDoc)) {
          if (changedSince(key, startedAt)) {
            grouped[key] = existingList;
            continue;
          }
          const drafts = existingList.filter(
            (item) => (item.synced === false || item.id.startsWith("hl-")) && !remoteIds.has(item.id),
          );
          if (drafts.length > 0) {
            grouped[key] = [...drafts, ...(grouped[key] ?? [])];
          }
        }

        saveAll(grouped);
        return { byDoc: grouped };
      });
    } catch (err) {
      console.warn("[KnowNexus][annotations] hydrateAllFromServer failed", err);
    }
  },

  hydrateMultipleFromServer: async (targets, concurrency = 4) => {
    const queue = targets.filter((t) => t.sourceId && t.versionId);
    if (queue.length === 0) return;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
      while (cursor < queue.length) {
        const idx = cursor;
        cursor += 1;
        const target = queue[idx];
        await get().loadFromServer(target.sourceId, target.versionId);
      }
    });
    await Promise.all(workers);
  },

  addAnnotation: ({
    sourceId,
    versionId,
    quote,
    color,
    note = "",
    charStart = null,
    charEnd = null,
    page = null,
    rects = null,
  }) => {
    const now = new Date().toISOString();
    const tempId = `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanQuote = quote.trim() || (page && rects?.length ? `[第 ${page} 页框选区域]` : "");
    const item: DocumentAnnotation = {
      id: tempId,
      clientKey: tempId,
      sourceId,
      versionId,
      quote: cleanQuote,
      note: note.trim(),
      color,
      charStart,
      charEnd,
      page,
      rects,
      createdAt: now,
      updatedAt: now,
      synced: false,
    };
    const key = docKey(sourceId, versionId);
    set((state) => {
      const existing = state.byDoc[key] ?? [];
      const next = { ...state.byDoc, [key]: [item, ...existing] };
      saveAll(next);
      return { byDoc: next };
    });

    if (sourceId && versionId) {
      syncDraftAnnotation(sourceId, versionId, tempId);
    }

    return item;
  },

  updateNote: (sourceId, versionId, id, note) => {
    const key = docKey(sourceId, versionId);
    set((state) => {
      const list = state.byDoc[key];
      if (!list) return state;
      const nextList = list.map((item) =>
        item.id === id ? { ...item, note, updatedAt: new Date().toISOString() } : item,
      );
      const next = { ...state.byDoc, [key]: nextList };
      saveAll(next);
      return { byDoc: next };
    });

    const timerKey = `${key}:${id}`;
    pendingNoteEdits.add(timerKey);
    const prevTimer = noteTimers.get(timerKey);
    if (prevTimer) clearTimeout(prevTimer.timer);
    const timer = setTimeout(() => {
      noteTimers.delete(timerKey);
      void flushNoteEdit(sourceId, versionId, id, false);
    }, 450);
    noteTimers.set(timerKey, { timer, sourceId, versionId, id });
  },

  updateColor: (sourceId, versionId, id, color) => {
    const key = docKey(sourceId, versionId);
    const timerKey = `${key}:${id}`;
    const cur = (get().byDoc[key] ?? []).find((x) => x.id === id);
    if (cur?.synced) {
      pendingColorEdits.add(timerKey);
    }
    set((state) => {
      const list = state.byDoc[key];
      if (!list) return state;
      const nextList = list.map((item) =>
        item.id === id ? { ...item, color, updatedAt: new Date().toISOString() } : item,
      );
      const next = { ...state.byDoc, [key]: nextList };
      saveAll(next);
      return { byDoc: next };
    });
    if (cur?.synced) {
      const syncColor = (): Promise<void> =>
        api
          .updateSourceAnnotation(sourceId, id, { color })
          .then(() => {
            const latest = (get().byDoc[key] ?? []).find((x) => x.id === id);
            if (!latest || latest.color === color) {
              pendingColorEdits.delete(timerKey);
            }
            desktopBridge.window.emitStateSync("notes", sourceId);
          })
          .catch((err) => {
            reportWriteFailure({
              scope: `annotation:color:${sourceId}`,
              title: "保存标注颜色失败",
              error: err,
              onRetry: () => syncColor(),
            });
          });
      void syncColor();
    }
  },

  removeAnnotation: async (sourceId, versionId, id) => {
    const key = docKey(sourceId, versionId);
    const cur = (get().byDoc[key] ?? []).find((x) => x.id === id);
    if (cur?.synced) {
      // Persist first; keep the local highlight visible when the request fails.
      try {
        await api.deleteSourceAnnotation(sourceId, id);
        desktopBridge.window.emitStateSync("notes", sourceId);
      } catch (err) {
        reportWriteFailure({
          scope: `annotation:remove:${sourceId}`,
          title: "删除文档标注失败",
          error: err,
          onRetry: () => void get().removeAnnotation(sourceId, versionId, id),
        });
        return false;
      }
    }
    if (cur && cur.synced === false) {
      deletedDraftIds.add(id);
    }
    get().removeConfirmedAnnotation(sourceId, versionId, id);
    return true;
  },

  removeConfirmedAnnotation: (sourceId, versionId, id) => {
    const key = docKey(sourceId, versionId);
    documentRevisions.set(key, ++revision);
    const timerKey = `${key}:${id}`;
    pendingCreates.delete(id);
    pendingNoteEdits.delete(timerKey);
    pendingColorEdits.delete(timerKey);
    const prevTimer = noteTimers.get(timerKey);
    if (prevTimer) {
      clearTimeout(prevTimer.timer);
      noteTimers.delete(timerKey);
    }
    set((state) => {
      const list = state.byDoc[key];
      if (!list) return state;
      const nextList = list.filter((item) => item.id !== id);
      const next = { ...state.byDoc, [key]: nextList };
      saveAll(next);
      return { byDoc: next };
    });
  },

  flushPendingSync: async () => {
    const entries = Array.from(noteTimers.values());
    if (entries.length === 0) return;
    const results = await Promise.allSettled(
      entries.map((entry) => flushNoteEdit(entry.sourceId, entry.versionId, entry.id, true)),
    );
    const rejected = results.find((r) => r.status === "rejected");
    if (rejected && rejected.status === "rejected") {
      throw rejected.reason;
    }
  },
};
});

registerPendingFlush(
  "annotations",
  () => useAnnotationStore.getState().flushPendingSync(),
  () => pendingNoteEdits.size === 0 && pendingColorEdits.size === 0 && pendingCreates.size === 0,
);

export function getAnnotationsForDoc(
  byDoc: Record<string, DocumentAnnotation[]>,
  sourceId: string,
  versionId: string,
): DocumentAnnotation[] {
  return byDoc[docKey(sourceId, versionId)] ?? [];
}

export function getAllAnnotations(
  byDoc: Record<string, DocumentAnnotation[]>,
): DocumentAnnotation[] {
  const seen = new Map<string, DocumentAnnotation>();
  for (const list of Object.values(byDoc)) {
    for (const item of list) {
      const prev = seen.get(item.id);
      if (!prev || item.updatedAt > prev.updatedAt) {
        seen.set(item.id, item);
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function formatAnnotationsMarkdown(title: string, items: DocumentAnnotation[]): string {
  const lines = [
    `# ${title} — 划线与随记笔记`,
    "",
    `> 共 ${items.length} 条摘录 · 导出时间：${new Date().toLocaleString("zh-CN")}`,
    "",
  ];
  for (const item of items) {
    const colorLabel =
      HIGHLIGHT_COLORS.find((c) => c.id === item.color)?.label ?? item.color;
    lines.push(`- **[${colorLabel}]** ${item.quote}`);
    if (item.note.trim()) {
      lines.push(`  - 随记：${item.note.trim()}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
