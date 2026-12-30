import { create } from "zustand";
import type { WorkspaceStandaloneNoteRecord } from "../../types";
import { api, ApiHttpError } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { remapAnnotationReferences } from "../lib/noteSyntax";
import {
  isStaleHydratedNote,
  recordRecentNoteCommit,
  standaloneNoteFingerprint,
  StandaloneNoteSyncQueue,
  type RecentNoteCommitRecord,
  type StandaloneNotePatch,
} from "../lib/noteSyncQueue";
import { registerAnnotationIdReconciler, type HighlightColor } from "./annotationStore";
import { reportWriteFailure, useUiStore } from "./uiStore";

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
const unpersistedCreateIds = new Set<string>();
const noteSyncQueue = new StandaloneNoteSyncQueue();
// Remember what this editor actually saw before an optimistic write. A response
// to a different field must never rebase another, already queued, edit.
const editBases = new Map<string, StandaloneNote>();
const unsavedFields = new Map<string, StandaloneNotePatch>();
const draftChanges = new Map<string, number>();
const recentCommitsById = new Map<string, RecentNoteCommitRecord>();

export function hasPendingNoteEdit(id: string): boolean {
  return (
    dirtyStandaloneNoteIds.has(id) ||
    unpersistedCreateIds.has(id) ||
    noteSyncQueue.hasPending(id)
  );
}

function makeLocalNoteId(): string {
  const suffix =
    globalThis.crypto?.randomUUID?.().slice(0, 8) ??
    Math.random().toString(36).slice(2, 8);
  return `note-${Date.now()}-${suffix}`;
}

function mergeSavedStandaloneNote(
  fallback: StandaloneNote,
  saved: Partial<WorkspaceStandaloneNoteRecord> | null | undefined,
): StandaloneNote {
  if (!saved || typeof saved !== "object") return fallback;
  const nextColor: HighlightColor =
    saved.color === "amber" ||
    saved.color === "emerald" ||
    saved.color === "sky" ||
    saved.color === "rose"
      ? saved.color
      : fallback.color;
  return {
    id: typeof saved.id === "string" && saved.id ? saved.id : fallback.id,
    title: typeof saved.title === "string" ? saved.title : fallback.title,
    body: typeof saved.content === "string" ? saved.content : fallback.body,
    color: nextColor,
    tags: Array.isArray(saved.tags) ? saved.tags : fallback.tags,
    pinned: typeof saved.pinned === "boolean" ? saved.pinned : fallback.pinned,
    sourceId:
      saved.source_id !== undefined
        ? (saved.source_id ?? undefined)
        : fallback.sourceId,
    createdAt:
      typeof saved.created_at === "string" && saved.created_at
        ? saved.created_at
        : fallback.createdAt,
    updatedAt:
      typeof saved.updated_at === "string" && saved.updated_at
        ? saved.updated_at
        : fallback.updatedAt,
  };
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
  flushPendingSync: () => Promise<void>;
};

const initial = loadPersisted();

export const useNotesExtensionStore = create<NotesExtensionState>((set, get) => {
  const buildLocalNote = ({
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
    return {
      id: makeLocalNoteId(),
      title: cleanTitle || cleanBody ? cleanTitle : "未命名笔记",
      body: cleanBody,
      color,
      tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))),
      pinned: Boolean(pinned),
      sourceId,
      createdAt: now,
      updatedAt: now,
    };
  };

  const createLocalNote = (input: {
    title?: string;
    body: string;
    color?: HighlightColor;
    tags?: string[];
    pinned?: boolean;
    sourceId?: string;
  }): StandaloneNote => {
    const note = buildLocalNote(input);
    const { extensionsById, standaloneNotes, links } = get();
    const nextNotes = [note, ...standaloneNotes];
    savePersisted({ extensionsById, standaloneNotes: nextNotes, links });
    set({ standaloneNotes: nextNotes });
    return note;
  };

  const persistStandaloneNoteRecord = async (input: {
    title?: string;
    body: string;
    color?: HighlightColor;
    tags?: string[];
    pinned?: boolean;
    sourceId?: string;
    spaceId?: string | null;
  }): Promise<StandaloneNote> => {
    const localNote = buildLocalNote(input);
    const createPayload = {
      id: localNote.id,
      title: localNote.title,
      content: localNote.body,
      color: localNote.color,
      tags: localNote.tags,
      pinned: Boolean(localNote.pinned),
      source_id: localNote.sourceId ?? null,
      ...(input.spaceId ? { space_id: input.spaceId } : {}),
    };
    const saved = await api.workspaceCreateNote(createPayload);
    const note = mergeSavedStandaloneNote(localNote, saved);
    const { extensionsById, standaloneNotes, links } = get();
    const nextNotes = [note, ...standaloneNotes.filter((n) => n.id !== note.id)];
    savePersisted({ extensionsById, standaloneNotes: nextNotes, links });
    set({ standaloneNotes: nextNotes });
    desktopBridge.window.emitStateSync(input.spaceId ? "all" : "notes", note.id);
    return note;
  };

  const runSerializedPatch = async (
    id: string,
    patch: StandaloneNotePatch,
    prevFingerprints: Set<string>,
  ): Promise<boolean> => {
    const currentBeforeSend = get().standaloneNotes.find((n) => n.id === id);
    if (!currentBeforeSend) return false;
    const base = editBases.get(id) ?? currentBeforeSend;
    const draftChange = draftChanges.get(id);
    patch = { ...unsavedFields.get(id), ...patch };
    // A queued retry can outlive the failed batch it was meant to recover.
    if (!Object.keys(patch).length) return true;

    const mergedTitle = patch.title !== undefined ? patch.title : currentBeforeSend.title;
    const mergedBody = patch.body !== undefined ? patch.body : currentBeforeSend.body;
    const safeTitle =
      !mergedTitle.trim() && !mergedBody.trim() ? "未命名笔记" : mergedTitle;

    let conflictCopyFailed = false;
    try {
      let saved: Partial<WorkspaceStandaloneNoteRecord> | undefined;
      let forked = false;
      const sendsTitle = patch.title !== undefined || safeTitle !== mergedTitle;
      try {
        saved = await api.workspaceUpdateNote(id, {
          ...(sendsTitle ? { title: safeTitle } : {}),
          ...(patch.body !== undefined ? { content: patch.body } : {}),
          ...(patch.color !== undefined ? { color: patch.color } : {}),
          ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
          ...(patch.pinned !== undefined ? { pinned: Boolean(patch.pinned) } : {}),
          expected: {
            ...(sendsTitle ? { title: base.title } : {}),
            ...(patch.body !== undefined ? { content: base.body } : {}),
            ...(patch.color !== undefined ? { color: base.color } : {}),
            ...(patch.tags !== undefined ? { tags: base.tags } : {}),
            ...(patch.pinned !== undefined ? { pinned: Boolean(base.pinned) } : {}),
          },
        });
      } catch (err) {
        // Recover cleanly if a note was created while Sidecar was temporarily unavailable.
        // A persisted note can also be missing because another window deleted it.
        if (err instanceof ApiHttpError && err.status === 409) {
          // Never replay a losing PATCH against the winner. Persist the local
          // variant before replacing the displayed original, even on close.
          saved = await api.workspaceGetNote(id);
          const draft = get().standaloneNotes.find((n) => n.id === id);
          if (!draft) return false;
          if (noteSyncQueue.hasQueuedFollowUp(id)) {
            unsavedFields.set(id, patch);
            return false;
          }
          const suffix = "（冲突副本）";
          let copy: StandaloneNote;
          try {
            copy = await persistStandaloneNoteRecord({
              ...draft,
              title: draft.title.length + suffix.length <= 200 ? draft.title + suffix : draft.title,
            });
          } catch (copyErr) {
            conflictCopyFailed = true;
            throw copyErr;
          }
          forked = true;
          useUiStore.getState().pushToast({
            kind: "info",
            title: "其他窗口已修改同一字段",
            description: `已保留原笔记，本窗口的修改另存为「${copy.title}」。`,
            timeoutMs: 9000,
          });
        } else if (err instanceof ApiHttpError && err.status === 404 && unpersistedCreateIds.has(id)) {
          const latestLocal = get().standaloneNotes.find((n) => n.id === id);
          if (!latestLocal) {
            throw err;
          }
          saved = await api.workspaceCreateNote({
            id: latestLocal.id,
            title: latestLocal.title,
            content: latestLocal.body,
            color: latestLocal.color,
            tags: latestLocal.tags,
            pinned: Boolean(latestLocal.pinned),
            source_id: latestLocal.sourceId ?? null,
          });
          unpersistedCreateIds.delete(id);
        } else if (err instanceof ApiHttpError && err.status === 404) {
          // Verify with GET that this already-persisted note is truly gone on the server
          // (deleted or undone in another window) before saving local edits as a new copy.
          let confirmedMissing = false;
          if (typeof api.workspaceGetNote === "function") {
            try {
              await api.workspaceGetNote(id);
            } catch (getErr) {
              if (getErr instanceof ApiHttpError && getErr.status === 404) {
                confirmedMissing = true;
              } else {
                throw getErr;
              }
            }
          }
          if (!confirmedMissing) {
            throw err;
          }
          const draft = get().standaloneNotes.find((n) => n.id === id);
          if (!draft) return false;
          if (noteSyncQueue.hasQueuedFollowUp(id)) {
            unsavedFields.set(id, patch);
            return false;
          }
          const suffix = "（冲突副本）";
          let copy: StandaloneNote;
          try {
            copy = await persistStandaloneNoteRecord({
              ...draft,
              title: draft.title.length + suffix.length <= 200 ? draft.title + suffix : draft.title,
            });
          } catch (copyErr) {
            conflictCopyFailed = true;
            throw copyErr;
          }
          useUiStore.getState().pushToast({
            kind: "info",
            title: "原笔记已在其他窗口删除或撤销",
            description: `已将本窗口的修改另存为「${copy.title}」。`,
            timeoutMs: 9000,
          });
          unsavedFields.delete(id);
          const newerDraft = draftChanges.get(id) !== draftChange && dirtyStandaloneNoteIds.has(id);
          const textCopied = sendsTitle || patch.body !== undefined;
          const keepLocal =
            noteSyncQueue.hasQueuedFollowUp(id) ||
            newerDraft ||
            (dirtyStandaloneNoteIds.has(id) && !textCopied);
          if (!keepLocal) {
            dirtyStandaloneNoteIds.delete(id);
            editBases.delete(id);
            draftChanges.delete(id);
            recentCommitsById.delete(id);
            const cur = get();
            const nextNotes = cur.standaloneNotes.filter((n) => n.id !== id);
            const nextLinks = cur.links.filter((l) => l.fromId !== id && l.toId !== id);
            savePersisted({
              extensionsById: cur.extensionsById,
              standaloneNotes: nextNotes,
              links: nextLinks,
            });
            set({ standaloneNotes: nextNotes, links: nextLinks });
          }
          return true;
        } else {
          throw err;
        }
      }

      unsavedFields.delete(id);
      if (noteSyncQueue.hasQueuedFollowUp(id)) {
        if (!forked) {
          const acknowledged = mergeSavedStandaloneNote(currentBeforeSend, saved);
          editBases.set(id, {
            ...base,
            ...(sendsTitle ? { title: acknowledged.title } : {}),
            ...(patch.body !== undefined ? { body: acknowledged.body } : {}),
            ...(patch.tags !== undefined ? { tags: acknowledged.tags } : {}),
            ...(patch.color !== undefined ? { color: acknowledged.color } : {}),
            ...(patch.pinned !== undefined ? { pinned: acknowledged.pinned } : {}),
          });
        }
      } else {
        const newerDraft = draftChanges.get(id) !== draftChange && dirtyStandaloneNoteIds.has(id);
        if (!newerDraft) editBases.delete(id);
        const cur = get();
        const curNote = cur.standaloneNotes.find((n) => n.id === id);
        if (curNote) {
          const merged = mergeSavedStandaloneNote(curNote, saved);
          const textAcknowledged = (sendsTitle || patch.body !== undefined)
            && (!sendsTitle || merged.title === safeTitle.trim())
            && (patch.body === undefined || merged.body === patch.body.trim());
          if (newerDraft) {
            editBases.set(id, {
              ...merged,
              title: sendsTitle && !forked ? merged.title : base.title,
              body: patch.body !== undefined && !forked ? merged.body : base.body,
            });
          }
          // A metadata conflict saves only the visible store snapshot. Text
          // still in the editor has not been submitted or copied yet. Keep
          // the original values as the basis for its next conditional write.
          const textCopied = forked && (sendsTitle || patch.body !== undefined);
          const protectDraft = newerDraft
            || (dirtyStandaloneNoteIds.has(id) && !textCopied && !textAcknowledged);
          const nextNote: StandaloneNote = protectDraft
            ? { ...merged, title: curNote.title, body: curNote.body }
            : merged;
          const nextNotes = cur.standaloneNotes.map((n) => (n.id === id ? nextNote : n));
          savePersisted({
            extensionsById: cur.extensionsById,
            standaloneNotes: nextNotes,
            links: cur.links,
          });
          set({ standaloneNotes: nextNotes });
          recordRecentNoteCommit(recentCommitsById, id, {
            prevFingerprints,
            committedNote: nextNote,
            serverUpdatedAt: saved?.updated_at ?? null,
          });
        }
      }

      desktopBridge.window.emitStateSync("notes", id);
      return true;
    } catch (err) {
      unsavedFields.set(id, patch);
      const failedKeys = Object.keys(patch) as Array<keyof StandaloneNotePatch>;
      reportWriteFailure({
        scope: `notes:update:${id}`,
        title: conflictCopyFailed
          ? "冲突副本保存失败，本地修改已保留"
          : "保存笔记修改失败",
        error: err,
        onRetry: () => {
          const latest = get().standaloneNotes.find((n) => n.id === id);
          if (!latest) return;
          const retryPatch: StandaloneNotePatch = {};
          for (const key of failedKeys) {
            if (key === "title") retryPatch.title = latest.title;
            else if (key === "body") retryPatch.body = latest.body;
            else if (key === "color") retryPatch.color = latest.color;
            else if (key === "tags") retryPatch.tags = latest.tags;
            else if (key === "pinned") retryPatch.pinned = latest.pinned;
          }
          void get().updateStandaloneNote(id, retryPatch);
        },
      });
      return false;
    }
  };

  const enqueuePersistLocalCreate = (noteId: string): void => {
    noteSyncQueue.enqueueCreate(
      noteId,
      async () => {
        const latest = get().standaloneNotes.find((n) => n.id === noteId);
        if (!latest) return;
        try {
          const saved = await api.workspaceCreateNote({
            id: latest.id,
            title: latest.title,
            content: latest.body,
            color: latest.color,
            tags: latest.tags,
            pinned: Boolean(latest.pinned),
            source_id: latest.sourceId ?? null,
          });
          if (saved.id === noteId) unpersistedCreateIds.delete(noteId);
          else unpersistedCreateIds.add(noteId);
          if (noteSyncQueue.hasQueuedFollowUp(noteId)) {
            editBases.set(noteId, mergeSavedStandaloneNote(latest, saved));
          }
          if (!noteSyncQueue.hasQueuedFollowUp(noteId) && !dirtyStandaloneNoteIds.has(noteId)) {
            const cur = get();
            const curNote = cur.standaloneNotes.find((n) => n.id === noteId);
            if (curNote) {
              const synced = mergeSavedStandaloneNote(curNote, saved);
              const nextNotes = cur.standaloneNotes.map((n) => (n.id === noteId ? synced : n));
              savePersisted({
                extensionsById: cur.extensionsById,
                standaloneNotes: nextNotes,
                links: cur.links,
              });
              set({ standaloneNotes: nextNotes });
            }
          }
          desktopBridge.window.emitStateSync("notes", noteId);
        } catch (err) {
          unpersistedCreateIds.add(noteId);
          reportWriteFailure({
            scope: "notes:create",
            title: "保存新建笔记失败",
            error: err,
            onRetry: () => {
              if (!unpersistedCreateIds.has(noteId)) return;
              if (!get().standaloneNotes.some((n) => n.id === noteId)) return;
              enqueuePersistLocalCreate(noteId);
            },
          });
        }
      },
      runSerializedPatch,
    );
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
      enqueuePersistLocalCreate(note.id);
      return note;
    },

    addStandaloneNoteAsync: async (input) => {
      try {
        return await persistStandaloneNoteRecord(input);
      } catch (err) {
        reportWriteFailure({
          scope: "notes:create",
          title: "保存新建笔记失败",
          error: err,
        });
        throw err;
      }
    },

    setStandaloneNoteDirty: (id, dirty) => {
      if (!id) return;
      if (dirty) {
        dirtyStandaloneNoteIds.add(id);
        draftChanges.set(id, (draftChanges.get(id) ?? 0) + 1);
      } else {
        dirtyStandaloneNoteIds.delete(id);
        draftChanges.delete(id);
      }
    },

    updateStandaloneNote: async (id, patch) => {
      const { extensionsById, standaloneNotes, links } = get();
      const target = standaloneNotes.find((n) => n.id === id);
      if (!target) return false;
      // The editor flushes both text fields. Do not claim an unchanged sibling
      // field when another window can legitimately edit it at the same time.
      patch = { ...patch };
      if (patch.title === target.title) delete patch.title;
      if (patch.body === target.body) delete patch.body;
      if (!Object.keys(patch).length) {
        if (noteSyncQueue.hasPending(id)) {
          await noteSyncQueue.waitForIdle(id);
          return !unsavedFields.has(id);
        }
        if (!unsavedFields.has(id)) return true;
      }
      if (!editBases.has(id)) editBases.set(id, target);
      const prevFingerprint = standaloneNoteFingerprint(target);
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

      const effectivePatch: StandaloneNotePatch = {
        ...patch,
        ...(patch.title !== undefined || safeTitle !== mergedTitle ? { title: safeTitle } : {}),
      };

      return noteSyncQueue.enqueuePatch(id, effectivePatch, prevFingerprint, runSerializedPatch);
    },

    toggleStandalonePinned: (id) => {
      const target = get().standaloneNotes.find((n) => n.id === id);
      if (!target) return;
      void get().updateStandaloneNote(id, { pinned: !target.pinned });
    },

    removeStandaloneNote: async (id) =>
      noteSyncQueue.enqueueDelete(
        id,
        async () => {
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
          dirtyStandaloneNoteIds.delete(id);
          editBases.delete(id);
          unsavedFields.delete(id);
          draftChanges.delete(id);
          unpersistedCreateIds.delete(id);
          recentCommitsById.delete(id);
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
        runSerializedPatch,
      ),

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
        ...unsavedFields.keys(),
        ...dirtyStandaloneNoteIds.values(),
        ...unpersistedCreateIds.values(),
        ...noteSyncQueue.pendingIds(),
      ]);
      const nowMs = Date.now();
      const mergedNotes = data.standaloneNotes.map((srv) => {
        if (unpersistedCreateIds.has(srv.id)) {
          unpersistedCreateIds.delete(srv.id);
        }
        const local = localById.get(srv.id);
        if (!local) return srv;
        if (unsavedFields.has(srv.id) || noteSyncQueue.hasPending(srv.id) || isStaleHydratedNote(recentCommitsById, srv.id, srv, nowMs)) {
          return { ...local, sourceId: srv.sourceId };
        }
        // A text draft does not own another window's tags, pin, color or source.
        return dirtyStandaloneNoteIds.has(srv.id)
          ? { ...srv, title: local.title, body: local.body }
          : srv;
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

    flushPendingSync: () => noteSyncQueue.flushAll(),
  };
});

// Flush queued standalone note writes before detached/main desktop window close completes.
registerPendingFlush(
  "notes-extension-store",
  () => useNotesExtensionStore.getState().flushPendingSync(),
  () => unsavedFields.size === 0 && unpersistedCreateIds.size === 0 && dirtyStandaloneNoteIds.size === 0,
);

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
