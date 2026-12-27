import { create } from "zustand";
import type { WorkspaceStandaloneNoteRecord } from "../../types";
import { api, ApiHttpError } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";
import { remapAnnotationReferences } from "../lib/noteSyntax";
import { registerAnnotationIdReconciler, type HighlightColor } from "./annotationStore";
import { reportWriteFailure } from "./uiStore";

export type HighlightStyle =
  | "highlight"
  | "solid-underline"
  | "wavy-underline"
  | "dashed-underline";

export type NoteRelationKind = "supports" | "causes" | "contrasts" | "extends";

export type AnnotationExtension = {
  style: HighlightStyle;
  tags: string[];
  pinned?: boolean;
};

export type StandaloneNote = {
  id: string;
  title: string;
  body: string;
  color: HighlightColor;
  tags: string[];
  pinned?: boolean;
  sourceId?: string;
  createdAt: string;
  updatedAt: string;
};

export type NoteRelationLink = {
  id: string;
  fromId: string;
  toId: string;
  kind: NoteRelationKind;
  label?: string;
  createdAt: string;
};

export const HIGHLIGHT_STYLE_OPTIONS: Array<{
  id: HighlightStyle;
  label: string;
  shortLabel: string;
}> = [
  { id: "highlight", label: "荧光高亮", shortLabel: "荧光" },
  { id: "solid-underline", label: "实线下划", shortLabel: "实线" },
  { id: "wavy-underline", label: "波浪下划", shortLabel: "波浪" },
  { id: "dashed-underline", label: "虚线下划", shortLabel: "虚线" },
];

export const NOTE_RELATION_OPTIONS: Array<{
  id: NoteRelationKind;
  label: string;
  color: string;
}> = [
  { id: "supports", label: "支撑", color: "#16794c" },
  { id: "causes", label: "因果", color: "#1e56a0" },
  { id: "contrasts", label: "对比", color: "#c2622d" },
  { id: "extends", label: "补充", color: "#7c3aed" },
];

const STORAGE_KEY = "nexus-v2-note-extensions";

type PersistedExtensions = {
  extensionsById: Record<string, AnnotationExtension>;
  standaloneNotes: StandaloneNote[];
  links: NoteRelationLink[];
};

export function isTemporaryAnnotationId(id: string): boolean {
  return !id || id.startsWith("hl-") || id.startsWith("temp-");
}

function inferLinkEntityType(id: string): "note" | "annotation" {
  return id.startsWith("note_") || id.startsWith("note-") ? "note" : "annotation";
}

function encodeRelationLabel(kind: NoteRelationKind, label?: string): string {
  const clean = label?.trim();
  return clean ? `${kind}:${clean}` : kind;
}

export function decodeRelationLabel(raw: string): { kind: NoteRelationKind; label?: string } {
  const idx = raw.indexOf(":");
  const prefix = idx >= 0 ? raw.slice(0, idx) : raw;
  const rest = idx >= 0 ? raw.slice(idx + 1).trim() : "";
  if (prefix === "supports" || prefix === "causes" || prefix === "contrasts" || prefix === "extends") {
    return { kind: prefix, label: rest || undefined };
  }
  return { kind: "supports", label: raw.trim() || undefined };
}

function loadPersisted(): PersistedExtensions {
  const empty: PersistedExtensions = {
    extensionsById: {},
    standaloneNotes: [],
    links: [],
  };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedExtensions>;
    return {
      extensionsById:
        parsed.extensionsById && typeof parsed.extensionsById === "object"
          ? parsed.extensionsById
          : {},
      standaloneNotes: Array.isArray(parsed.standaloneNotes) ? parsed.standaloneNotes : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
    };
  } catch {
    return empty;
  }
}

function savePersisted(data: PersistedExtensions): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota failures.
  }
}

function syncAnnotationExtension(id: string, ext: AnnotationExtension): void {
  if (isTemporaryAnnotationId(id)) return;
  void api
    .workspaceUpsertAnnotationExtension(id, {
      style: ext.style,
      tags: ext.tags,
      pinned: Boolean(ext.pinned),
    })
    .then(() => {
      desktopBridge.window.emitStateSync("notes", id);
    })
    .catch((err) => {
      reportWriteFailure({
        scope: `notes:ext:${id}`,
        title: "保存标注样式与标签失败",
        error: err,
        onRetry: () => syncAnnotationExtension(id, ext),
      });
    });
}

const dirtyStandaloneNoteIds = new Set<string>();
const pendingStandaloneSaves = new Map<string, number>();

export function hasPendingNoteEdit(id: string): boolean {
  return dirtyStandaloneNoteIds.has(id) || pendingStandaloneSaves.has(id);
}
const inFlightTempLinkIds = new Set<string>();

function deleteServerNoteLinkWithRetry(linkId: string, scope: string, title: string): void {
  void api
    .workspaceDeleteNoteLink(linkId)
    .then(() => {
      desktopBridge.window.emitStateSync("notes", linkId);
    })
    .catch((err) => {
      reportWriteFailure({
        scope,
        title,
        error: err,
        onRetry: () => deleteServerNoteLinkWithRetry(linkId, scope, title),
      });
    });
}

function persistNoteLinkToServer(
  item: NoteRelationLink,
  get: () => NotesExtensionState,
  set: (partial: Partial<NotesExtensionState>) => void,
): void {
  if (isTemporaryAnnotationId(item.fromId) || isTemporaryAnnotationId(item.toId)) {
    return;
  }
  if (inFlightTempLinkIds.has(item.id)) return;
  inFlightTempLinkIds.add(item.id);
  void api
    .workspaceCreateNoteLink({
      from_type: inferLinkEntityType(item.fromId),
      from_id: item.fromId,
      to_type: inferLinkEntityType(item.toId),
      to_id: item.toId,
      relation_label: encodeRelationLabel(item.kind, item.label),
    })
    .then((saved) => {
      const cur = get();
      const stillPresent = cur.links.some((l) => l.id === item.id);
      if (!stillPresent) {
        // The link was removed locally before POST finished; delete the server copy too.
        if (saved.id) {
          deleteServerNoteLinkWithRetry(saved.id, "notes:link:cleanup", "清理已移除笔记关联失败");
        }
        return;
      }
      if (saved.id && saved.id !== item.id) {
        const reconciled = cur.links.map((l) => (l.id === item.id ? { ...l, id: saved.id } : l));
        savePersisted({
          extensionsById: cur.extensionsById,
          standaloneNotes: cur.standaloneNotes,
          links: reconciled,
        });
        set({ links: reconciled });
      }
      desktopBridge.window.emitStateSync("notes", saved.id);
    })
    .catch((err) => {
      reportWriteFailure({
        scope: "notes:link:create",
        title: "保存笔记关联失败",
        error: err,
        onRetry: () => {
          const latest = get().links.find((l) => l.id === item.id);
          if (latest) {
            persistNoteLinkToServer(latest, get, set);
          }
        },
      });
    })
    .finally(() => {
      inFlightTempLinkIds.delete(item.id);
    });
}

type NotesExtensionState = PersistedExtensions & {
  setAnnotationStyle: (id: string, style: HighlightStyle) => void;
  setAnnotationTags: (id: string, tags: string[]) => void;
  toggleAnnotationPinned: (id: string) => void;
  setAnnotationPinned: (id: string, pinned: boolean) => void;
  removeAnnotationMetadata: (id: string, options?: { persist?: boolean }) => void;
  acceptStandaloneNote: (saved: WorkspaceStandaloneNoteRecord) => void;
  removeConfirmedNote: (id: string) => void;
  addStandaloneNote: (input: {
    title?: string;
    body: string;
    color?: HighlightColor;
    tags?: string[];
    pinned?: boolean;
    sourceId?: string;
  }) => StandaloneNote;
  addStandaloneNoteAsync: (input: {
    title?: string;
    body: string;
    color?: HighlightColor;
    tags?: string[];
    pinned?: boolean;
    sourceId?: string;
    spaceId?: string | null;
  }) => Promise<StandaloneNote>;
  updateStandaloneNote: (
    id: string,
    patch: Partial<Pick<StandaloneNote, "title" | "body" | "color" | "tags" | "pinned">>,
  ) => Promise<boolean>;
  setStandaloneNoteDirty: (id: string | null, dirty: boolean) => void;
  toggleStandalonePinned: (id: string) => void;
  removeStandaloneNote: (id: string) => Promise<boolean>;
  addNoteLink: (input: {
    fromId: string;
    toId: string;
    kind: NoteRelationKind;
    label?: string;
  }) => NoteRelationLink | null;
  removeNoteLink: (linkId: string) => void;
  reconcileAnnotationId: (tempId: string, serverId: string) => void;
  hydrateFromWorkspace: (data: PersistedExtensions) => void;
};

const initial = loadPersisted();

export const useNotesExtensionStore = create<NotesExtensionState>((set, get) => {
  const createLocalNote = ({
    title = "",
    body,
    color = "sky",
    tags = [],
    pinned = false,
    sourceId,
  }: {
    title?: string;
    body: string;
    color?: HighlightColor;
    tags?: string[];
    pinned?: boolean;
    sourceId?: string;
  }): StandaloneNote => {
    const now = new Date().toISOString();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const note: StandaloneNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle || cleanBody ? cleanTitle : "未命名笔记",
      body: cleanBody,
      color,
      tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))),
      pinned: Boolean(pinned),
      sourceId,
      createdAt: now,
      updatedAt: now,
    };
    const { extensionsById, standaloneNotes, links } = get();
    const nextNotes = [note, ...standaloneNotes];
    savePersisted({ extensionsById, standaloneNotes: nextNotes, links });
    set({ standaloneNotes: nextNotes });
    return note;
  };

  return {
    ...initial,
    removeConfirmedNote: (id) => {
      if (hasPendingNoteEdit(id)) return;
      const current = get();
      const next = {
        extensionsById: current.extensionsById,
        standaloneNotes: current.standaloneNotes.filter((n) => n.id !== id),
        links: current.links.filter((l) => l.fromId !== id && l.toId !== id),
      };
      savePersisted(next);
      set(next);
    },
    acceptStandaloneNote: (saved) => {
      const note: StandaloneNote = {
        id: saved.id, title: saved.title, body: saved.content, color: saved.color,
        tags: saved.tags, pinned: saved.pinned, sourceId: saved.source_id ?? undefined,
        createdAt: saved.created_at, updatedAt: saved.updated_at,
      };
      const { extensionsById, standaloneNotes, links } = get();
      const next = [note, ...standaloneNotes.filter((x) => x.id !== saved.id)];
      savePersisted({ extensionsById, standaloneNotes: next, links });
      set({ standaloneNotes: next });
      desktopBridge.window.emitStateSync("notes", saved.id);
    },

    setAnnotationStyle: (id, style) => {
      const { extensionsById, standaloneNotes, links } = get();
      const prev = extensionsById[id] ?? { style: "highlight", tags: [] };
      const nextItem: AnnotationExtension = { ...prev, style };
      const nextExt = { ...extensionsById, [id]: nextItem };
      savePersisted({ extensionsById: nextExt, standaloneNotes, links });
      set({ extensionsById: nextExt });
      syncAnnotationExtension(id, nextItem);
    },

    setAnnotationTags: (id, tags) => {
      const { extensionsById, standaloneNotes, links } = get();
      const prev = extensionsById[id] ?? { style: "highlight", tags: [] };
      const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));
      const nextItem: AnnotationExtension = { ...prev, tags: clean };
      const nextExt = { ...extensionsById, [id]: nextItem };
      savePersisted({ extensionsById: nextExt, standaloneNotes, links });
      set({ extensionsById: nextExt });
      syncAnnotationExtension(id, nextItem);
    },

    toggleAnnotationPinned: (id) => {
      const { extensionsById, standaloneNotes, links } = get();
      const prev = extensionsById[id] ?? { style: "highlight", tags: [] };
      const nextItem: AnnotationExtension = { ...prev, pinned: !prev.pinned };
      const nextExt = { ...extensionsById, [id]: nextItem };
      savePersisted({ extensionsById: nextExt, standaloneNotes, links });
      set({ extensionsById: nextExt });
      syncAnnotationExtension(id, nextItem);
    },

    setAnnotationPinned: (id, pinned) => {
      const { extensionsById, standaloneNotes, links } = get();
      const prev = extensionsById[id] ?? { style: "highlight", tags: [] };
      if (Boolean(prev.pinned) === pinned) return;
      const nextItem: AnnotationExtension = { ...prev, pinned };
      const nextExt = { ...extensionsById, [id]: nextItem };
      savePersisted({ extensionsById: nextExt, standaloneNotes, links });
      set({ extensionsById: nextExt });
      syncAnnotationExtension(id, nextItem);
    },

    removeAnnotationMetadata: (id, options) => {
      const persist = options?.persist !== false;
      const { extensionsById, standaloneNotes, links } = get();
      const nextExt = { ...extensionsById };
      delete nextExt[id];
      const removedLinks = links.filter((l) => l.fromId === id || l.toId === id);
      const nextLinks = links.filter((l) => l.fromId !== id && l.toId !== id);
      savePersisted({ extensionsById: nextExt, standaloneNotes, links: nextLinks });
      set({ extensionsById: nextExt, links: nextLinks });
      if (persist && !isTemporaryAnnotationId(id)) {
        const deleteExt = (): Promise<void> =>
          api
            .workspaceDeleteAnnotationExtension(id)
            .then(() => {
              desktopBridge.window.emitStateSync("notes", id);
            })
            .catch((err) => {
              reportWriteFailure({
                scope: "notes:ext:delete",
                title: "删除标注扩展元数据失败",
                error: err,
                onRetry: () => deleteExt(),
              });
            });
        void deleteExt();
      }
      if (persist) {
        for (const link of removedLinks) {
          if (!link.id.startsWith("nlink-")) {
            deleteServerNoteLinkWithRetry(link.id, "notes:link:delete", "删除标注关联失败");
          }
        }
      }
    },

    addStandaloneNote: (input) => {
      const note = createLocalNote(input);
      const persistCreated = (): Promise<void> =>
        api
          .workspaceCreateNote({
            id: note.id,
            title: note.title,
            content: note.body,
            color: note.color,
            tags: note.tags,
            pinned: Boolean(note.pinned),
            source_id: note.sourceId ?? null,
          })
          .then(() => {
            desktopBridge.window.emitStateSync("notes", note.id);
          })
          .catch((err) => {
            reportWriteFailure({
              scope: "notes:create",
              title: "保存新建笔记失败",
              error: err,
              onRetry: () => persistCreated(),
            });
          });
      void persistCreated();
      return note;
    },

    addStandaloneNoteAsync: async (input) => {
      const note = createLocalNote(input);
      const createPayload = {
        id: note.id,
        title: note.title,
        content: note.body,
        color: note.color,
        tags: note.tags,
        pinned: Boolean(note.pinned),
        source_id: note.sourceId ?? null,
        ...(input.spaceId ? { space_id: input.spaceId } : {}),
      };
      try {
        await api.workspaceCreateNote(createPayload);
        desktopBridge.window.emitStateSync(input.spaceId ? "all" : "notes", note.id);
      } catch (err) {
        reportWriteFailure({
          scope: "notes:create",
          title: "保存新建笔记失败",
          error: err,
          onRetry: async () => {
            await api.workspaceCreateNote(createPayload);
            desktopBridge.window.emitStateSync(input.spaceId ? "all" : "notes", note.id);
          },
        });
      }
      return note;
    },

    setStandaloneNoteDirty: (id, dirty) => {
      if (!id) return;
      if (dirty) dirtyStandaloneNoteIds.add(id);
      else dirtyStandaloneNoteIds.delete(id);
    },

    updateStandaloneNote: async (id, patch) => {
      const { extensionsById, standaloneNotes, links } = get();
      const target = standaloneNotes.find((n) => n.id === id);
      if (!target) return false;
      const mergedTitle = patch.title !== undefined ? patch.title : target.title;
      const mergedBody = patch.body !== undefined ? patch.body : target.body;
      const safeTitle =
        !mergedTitle.trim() && !mergedBody.trim() ? "未命名笔记" : mergedTitle;
      const updatedNote: StandaloneNote = {
        ...target,
        ...patch,
        title: safeTitle,
        updatedAt: new Date().toISOString(),
      };
      const nextNotes = standaloneNotes.map((n) => (n.id === id ? updatedNote : n));
      savePersisted({ extensionsById, standaloneNotes: nextNotes, links });
      set({ standaloneNotes: nextNotes });

      pendingStandaloneSaves.set(id, (pendingStandaloneSaves.get(id) ?? 0) + 1);
      try {
        try {
          await api.workspaceUpdateNote(id, {
            ...(patch.title !== undefined || safeTitle !== mergedTitle ? { title: safeTitle } : {}),
            ...(patch.body !== undefined ? { content: patch.body } : {}),
            ...(patch.color !== undefined ? { color: patch.color } : {}),
            ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
            ...(patch.pinned !== undefined ? { pinned: Boolean(patch.pinned) } : {}),
          });
        } catch (err) {
          // Recover cleanly if a note was created while Sidecar was temporarily unavailable.
          if (err instanceof ApiHttpError && err.status === 404 && id.startsWith("note-")) {
            await api.workspaceCreateNote({
              id: updatedNote.id,
              title: updatedNote.title,
              content: updatedNote.body,
              color: updatedNote.color,
              tags: updatedNote.tags,
              pinned: Boolean(updatedNote.pinned),
              source_id: updatedNote.sourceId ?? null,
            });
          } else {
            throw err;
          }
        }
        desktopBridge.window.emitStateSync("notes", id);
        return true;
      } catch (err) {
        reportWriteFailure({
          scope: `notes:update:${id}`,
          title: "保存笔记修改失败",
          error: err,
          onRetry: () => void get().updateStandaloneNote(id, patch),
        });
        return false;
      } finally {
        const remaining = (pendingStandaloneSaves.get(id) ?? 1) - 1;
        if (remaining <= 0) pendingStandaloneSaves.delete(id);
        else pendingStandaloneSaves.set(id, remaining);
      }
    },

    toggleStandalonePinned: (id) => {
      const target = get().standaloneNotes.find((n) => n.id === id);
      if (!target) return;
      void get().updateStandaloneNote(id, { pinned: !target.pinned });
    },

    removeStandaloneNote: async (id) => {
      // Persist first: a failed request must not make the note vanish locally.
      try {
        await api.workspaceDeleteNote(id);
      } catch (err) {
        reportWriteFailure({
          scope: "notes:delete",
          title: "删除笔记失败",
          error: err,
          onRetry: () => void get().removeStandaloneNote(id),
        });
        return false;
      }
      const { extensionsById, standaloneNotes, links } = get();
      const nextNotes = standaloneNotes.filter((n) => n.id !== id);
      const nextLinks = links.filter((l) => l.fromId !== id && l.toId !== id);
      savePersisted({ extensionsById, standaloneNotes: nextNotes, links: nextLinks });
      set({ standaloneNotes: nextNotes, links: nextLinks });
      desktopBridge.window.emitStateSync("notes", id);
      // Note links are kept server-side so a restore brings them back; active
      // link reads already filter links whose endpoint is soft-deleted.
      return true;
    },

    addNoteLink: ({ fromId, toId, kind, label }) => {
      if (!fromId || !toId || fromId === toId) return null;
      const { extensionsById, standaloneNotes, links } = get();
      const exists = links.some(
        (l) =>
          (l.fromId === fromId && l.toId === toId && l.kind === kind) ||
          (l.fromId === toId && l.toId === fromId && l.kind === kind),
      );
      if (exists) return null;
      const item: NoteRelationLink = {
        id: `nlink-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromId,
        toId,
        kind,
        label: label?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      const nextLinks = [item, ...links];
      savePersisted({ extensionsById, standaloneNotes, links: nextLinks });
      set({ links: nextLinks });
      persistNoteLinkToServer(item, get, set);
      return item;
    },

    removeNoteLink: (linkId) => {
      const { extensionsById, standaloneNotes, links } = get();
      const nextLinks = links.filter((l) => l.id !== linkId);
      savePersisted({ extensionsById, standaloneNotes, links: nextLinks });
      set({ links: nextLinks });
      if (!linkId.startsWith("nlink-")) {
        deleteServerNoteLinkWithRetry(linkId, "notes:link:delete", "删除笔记关联失败");
      }
    },

    reconcileAnnotationId: (tempId, serverId) => {
      const { extensionsById, standaloneNotes, links } = get();
      const remapped = remapAnnotationReferences(extensionsById, links, tempId, serverId);
      if (!remapped.changed) return;
      savePersisted({
        extensionsById: remapped.metaById,
        standaloneNotes,
        links: remapped.links,
      });
      set({ extensionsById: remapped.metaById, links: remapped.links });
      const migratedExt = remapped.metaById[serverId];
      if (migratedExt) {
        syncAnnotationExtension(serverId, migratedExt);
      }
      // Persist any previously deferred links that now have real server IDs on both ends.
      for (const link of remapped.links) {
        if (
          (link.fromId === serverId || link.toId === serverId) &&
          link.id.startsWith("nlink-")
        ) {
          persistNoteLinkToServer(link, get, set);
        }
      }
    },

    hydrateFromWorkspace: (data) => {
      const current = get();
      const localById = new Map(current.standaloneNotes.map((n) => [n.id, n]));
      const protectedIds = new Set<string>([
        ...dirtyStandaloneNoteIds.values(),
        ...pendingStandaloneSaves.keys(),
      ]);
      const mergedNotes = data.standaloneNotes.map((srv) => {
        const local = protectedIds.has(srv.id) && localById.get(srv.id);
        // A draft owns editable fields only. Organization may link or unlink
        // the note in another window while its body is still being typed.
        return local ? { ...local, sourceId: srv.sourceId } : srv;
      });
      const serverNoteIds = new Set(data.standaloneNotes.map((n) => n.id));
      for (const localNote of current.standaloneNotes) {
        if (protectedIds.has(localNote.id) && !serverNoteIds.has(localNote.id)) {
          mergedNotes.unshift(localNote);
        }
      }

      const mergedLinks = [...data.links];
      for (const localLink of current.links) {
        if (!localLink.id.startsWith("nlink-") || !inFlightTempLinkIds.has(localLink.id)) {
          continue;
        }
        const duplicated = mergedLinks.some(
          (l) =>
            (l.fromId === localLink.fromId && l.toId === localLink.toId && l.kind === localLink.kind) ||
            (l.fromId === localLink.toId && l.toId === localLink.fromId && l.kind === localLink.kind),
        );
        if (!duplicated) {
          mergedLinks.unshift(localLink);
        }
      }

      const nextData: PersistedExtensions = {
        extensionsById: data.extensionsById,
        standaloneNotes: mergedNotes,
        links: mergedLinks,
      };
      savePersisted(nextData);
      set(nextData);
    },
  };
});

// Keep styles and LiquidText cross-note links synchronized when optimistic annotations receive server UUIDs.
registerAnnotationIdReconciler((tempId, serverId) => {
  useNotesExtensionStore.getState().reconcileAnnotationId(tempId, serverId);
});

export function getAnnotationStyle(
  extensionsById: Record<string, AnnotationExtension>,
  id: string,
): HighlightStyle {
  return extensionsById[id]?.style ?? "highlight";
}
