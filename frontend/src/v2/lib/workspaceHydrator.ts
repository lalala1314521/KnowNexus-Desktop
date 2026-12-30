import { api } from "../../api";
import type {
  SourceAnnotationColor,
  WorkspaceMigrateLocalPayload,
  WorkspaceSnapshot,
} from "../../types";
import { desktopBridge, type SyncDomain } from "./desktopBridge";
import {
  normalizeReasoningEffort,
  readAgentTarget,
  sanitizeAskTurns,
  sessionDisplayTitle,
  useAskSessionStore,
  type V2AskScope,
  type V2AskSession,
} from "../stores/askSessionStore";
import { normalizeBoardOverlay, useBoardStore, type GraphBoardOverlay } from "../stores/boardStore";
import { ISLAND_LAYOUT_KEY, useIslandStore } from "../stores/islandStore";
import {
  decodeRelationLabel,
  isTemporaryAnnotationId,
  useNotesExtensionStore,
  type AnnotationExtension,
  type NoteRelationLink,
  type StandaloneNote,
} from "../stores/notesExtensionStore";
import {
  DESKTOP_PREFS_LAYOUT_KEY,
  useUiStore,
  type SourceCollection,
} from "../stores/uiStore";

const MIGRATION_MARKER_KEY = "nexus-v2-migrated-v1";

let syncUnsubscribe: (() => void) | null = null;
let hydratingPromise: Promise<WorkspaceSnapshot | null> | null = null;
let refreshInFlight: Promise<WorkspaceSnapshot | null> | null = null;
let refreshSeq = 0;

// 只在确认请求在途期间记住别的窗口撤销的回执，避免迟到的确认覆盖新状态。
const pendingConfirmations = new Set<Set<string>>();
function rememberUndo(id: string) {
  for (const pending of pendingConfirmations) pending.add(id);
}

export function announceActionUndo(id: string) {
  rememberUndo(id);
  desktopBridge.window.emitStateSync("notes", "action:" + id);
}

export function watchActionUndos() {
  const undone = new Set<string>();
  pendingConfirmations.add(undone);
  return { has: (id: string) => undone.has(id), close: () => pendingConfirmations.delete(undone) };
}

// 确认/撤销返回后，已在途的旧快照不得重建已移除的对象。
export function invalidateWorkspaceRefresh() {
  refreshSeq++;
}
const queuedRefreshDomains = new Set<SyncDomain>();

function inferLinkEntityType(id: string): "note" | "annotation" {
  return id.startsWith("note_") || id.startsWith("note-") ? "note" : "annotation";
}

function encodeLinkLabel(link: NoteRelationLink): string {
  return link.label ? `${link.kind}:${link.label}` : link.kind;
}

export function buildLocalMigrationPayload(): WorkspaceMigrateLocalPayload {
  const ui = useUiStore.getState();
  const notes = useNotesExtensionStore.getState();
  const boards = useBoardStore.getState();
  const islands = useIslandStore.getState();
  const ask = useAskSessionStore.getState();

  const spaces = ui.collections.map((col, idx) => ({
    id: col.id,
    name: col.name,
    icon: "folder",
    color: col.color,
    sort_order: idx,
    items: col.sourceIds.map((sid) => ({ item_type: "source" as const, item_id: sid })),
  }));

  const standalone_notes = notes.standaloneNotes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.body,
    color: n.color,
    tags: n.tags,
    pinned: Boolean(n.pinned),
    source_id: n.sourceId ?? null,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
  }));

  const annotation_extensions: NonNullable<WorkspaceMigrateLocalPayload["annotation_extensions"]> =
    {};
  for (const [annId, ext] of Object.entries(notes.extensionsById)) {
    if (isTemporaryAnnotationId(annId)) continue;
    annotation_extensions[annId] = {
      style: ext.style,
      tags: ext.tags,
      pinned: Boolean(ext.pinned),
    };
  }

  const note_links = notes.links
    .filter((l) => !isTemporaryAnnotationId(l.fromId) && !isTemporaryAnnotationId(l.toId))
    .map((l) => ({
      id: l.id,
      from_type: inferLinkEntityType(l.fromId),
      from_id: l.fromId,
      to_type: inferLinkEntityType(l.toId),
      to_id: l.toId,
      relation_label: encodeLinkLabel(l),
    }));

  const board_overlays: Record<string, Record<string, unknown>> = {};
  for (const [graphId, overlay] of Object.entries(boards.byGraph)) {
    board_overlays[graphId] = overlay as unknown as Record<string, unknown>;
  }

  const window_layouts: Record<string, Record<string, unknown>> = {
    [ISLAND_LAYOUT_KEY]: islands.islands as unknown as Record<string, unknown>,
    [DESKTOP_PREFS_LAYOUT_KEY]: ui.exportPrefsPayload(),
  };

  const ask_ui_sessions = Object.values(ask.sessions).map((s) => ({
    thread_id: s.threadId,
    title: sessionDisplayTitle(s).slice(0, 180),
    scope: {
      ...s.scope,
      draft: typeof s.draft === "string" ? s.draft : "",
      webEnabled: s.webEnabled,
      reasoningEffort: s.reasoningEffort,
      ...(s.pinned ? { pinned: true } : {}),
      ...(s.customTitle ? { customTitle: s.customTitle } : {}),
    },
    messages: s.turns as unknown as Array<Record<string, unknown>>,
  }));

  return {
    spaces,
    standalone_notes,
    annotation_extensions,
    note_links,
    board_overlays,
    window_layouts,
    ask_ui_sessions,
  };
}

function hasMigratableLocalData(payload: WorkspaceMigrateLocalPayload): boolean {
  return Boolean(
    (payload.spaces && payload.spaces.length > 0) ||
      (payload.standalone_notes && payload.standalone_notes.length > 0) ||
      (payload.annotation_extensions && Object.keys(payload.annotation_extensions).length > 0) ||
      (payload.note_links && payload.note_links.length > 0) ||
      (payload.board_overlays && Object.keys(payload.board_overlays).length > 0) ||
      (payload.ask_ui_sessions && payload.ask_ui_sessions.length > 0),
  );
}

export function isServerWorkspaceEmpty(snapshot: WorkspaceSnapshot): boolean {
  return (
    (snapshot.spaces?.length ?? 0) === 0 &&
    (snapshot.standalone_notes?.length ?? 0) === 0 &&
    Object.keys(snapshot.annotation_extensions || {}).length === 0 &&
    (snapshot.note_links?.length ?? 0) === 0 &&
    Object.keys(snapshot.board_overlays || {}).length === 0 &&
    (snapshot.ask_ui_sessions?.length ?? 0) === 0 &&
    Object.keys(snapshot.window_layouts || {}).length === 0
  );
}

export function shouldRecoverLocalWorkspace(
  snapshot: WorkspaceSnapshot,
  localPayload: WorkspaceMigrateLocalPayload,
): boolean {
  return isServerWorkspaceEmpty(snapshot) && hasMigratableLocalData(localPayload);
}

export function applyWorkspaceSnapshot(
  snapshot: WorkspaceSnapshot,
  domain: SyncDomain = "all",
  options: { preserveLocalOnEmpty?: boolean } = {},
): void {
  const preserveLocalOnEmpty = options.preserveLocalOnEmpty === true;
  if (domain === "all" || domain === "spaces" || domain === "notes") {
    const activeNotes = new Set((snapshot.standalone_notes || []).map((note) => note.id));
    const collections: SourceCollection[] = (snapshot.spaces || []).map((spc) => ({
      id: spc.id,
      name: spc.name,
      color: spc.color || "#1e56a0",
      sourceIds: (spc.items || [])
        .filter((it) => it.item_type === "source")
        .map((it) => it.item_id),
      noteIds: (spc.items || [])
        .filter((it) => it.item_type === "note" && activeNotes.has(it.item_id))
        .map((it) => it.item_id),
    }));
    // Never wipe local spaces with an empty server snapshot during startup; an
    // empty database can mean the sidecar just started, not that the user
    // deleted everything. Normal syncs still apply server truth.
    const localCollections = useUiStore.getState().collections;
    if (!(preserveLocalOnEmpty && collections.length === 0 && localCollections.length > 0)) {
      useUiStore.getState().hydrateCollectionsFromWorkspace(collections);
    }
  }

  if (domain === "all" || domain === "layouts") {
    const islandRec = snapshot.window_layouts?.[ISLAND_LAYOUT_KEY];
    if (islandRec?.payload && Object.keys(islandRec.payload).length > 0) {
      useIslandStore.getState().hydrateFromWorkspace(islandRec.payload);
    }
    const prefsRec = snapshot.window_layouts?.[DESKTOP_PREFS_LAYOUT_KEY];
    if (prefsRec?.payload && Object.keys(prefsRec.payload).length > 0) {
      useUiStore.getState().hydratePrefsFromWorkspace(prefsRec.payload);
    }
  }

  if (domain === "all" || domain === "notes") {
    const extensionsById: Record<string, AnnotationExtension> = {};
    for (const [annId, rec] of Object.entries(snapshot.annotation_extensions || {})) {
      extensionsById[annId] = {
        style: rec.style || "highlight",
        tags: Array.isArray(rec.tags) ? rec.tags : [],
        pinned: Boolean(rec.pinned),
      };
    }
    const standaloneNotes: StandaloneNote[] = (snapshot.standalone_notes || []).map((n) => ({
      id: n.id,
      title: n.title || "",
      body: n.content || "",
      color: (n.color || "amber") as SourceAnnotationColor,
      tags: Array.isArray(n.tags) ? n.tags : [],
      pinned: Boolean(n.pinned),
      sourceId: n.source_id ?? undefined,
      createdAt: n.created_at,
      updatedAt: n.updated_at,
    }));
    const links: NoteRelationLink[] = (snapshot.note_links || []).map((l) => {
      const decoded = decodeRelationLabel(l.relation_label || "");
      return {
        id: l.id,
        fromId: l.from_id,
        toId: l.to_id,
        kind: decoded.kind,
        label: decoded.label,
        createdAt: l.created_at,
      };
    });
    const local = useNotesExtensionStore.getState();
    const localNotesExist =
      local.standaloneNotes.length > 0 ||
      Object.keys(local.extensionsById).length > 0 ||
      local.links.length > 0;
    const serverNotesExist =
      standaloneNotes.length > 0 ||
      Object.keys(extensionsById).length > 0 ||
      links.length > 0;
    // Defensive startup guard: an empty server snapshot must not erase local
    // notes that have not been migrated yet (for example after a data-dir
    // change). Normal syncs still apply server truth, so deletions propagate.
    if (!(preserveLocalOnEmpty && localNotesExist && !serverNotesExist)) {
      useNotesExtensionStore.getState().hydrateFromWorkspace({
        extensionsById,
        standaloneNotes,
        links,
      });
    }
  }

  if (domain === "all" || domain === "boards") {
    const boards: Record<string, { overlay: GraphBoardOverlay; version: number }> = {};
    for (const [graphId, rec] of Object.entries(snapshot.board_overlays || {})) {
      boards[graphId] = {
        overlay: normalizeBoardOverlay(rec.payload),
        version: rec.version || 1,
      };
    }
    useBoardStore.getState().hydrateFromWorkspace(boards);
  }

  if (domain === "all" || domain === "ask") {
    const sessions: Record<string, V2AskSession> = {};
    for (const rec of snapshot.ask_ui_sessions || []) {
      const rawScope = (rec.scope || {}) as Partial<V2AskScope> & {
        draft?: unknown;
        webEnabled?: unknown;
        reasoningEffort?: unknown;
        pinned?: unknown;
        customTitle?: unknown;
      };
      sessions[rec.thread_id] = {
        threadId: rec.thread_id,
        scope: {
          kind:
            rawScope.kind === "source" || rawScope.kind === "selected" ? rawScope.kind : "all",
          label: typeof rawScope.label === "string" ? rawScope.label : "全部资料",
          sourceIds: Array.isArray(rawScope.sourceIds) ? rawScope.sourceIds : [],
          sourceVersionIds: Array.isArray(rawScope.sourceVersionIds)
            ? rawScope.sourceVersionIds
            : [],
          ...(rawScope.target ? { target: readAgentTarget(rawScope.target) } : {}),
          sourceScopeId:
            typeof rawScope.sourceScopeId === "string" ? rawScope.sourceScopeId : null,
        },
        turns: sanitizeAskTurns(rec.messages),
        draft: typeof rawScope.draft === "string" ? rawScope.draft : "",
        webEnabled: Boolean(rawScope.webEnabled),
        reasoningEffort: normalizeReasoningEffort(rawScope.reasoningEffort),
        ...(rawScope.pinned === true ? { pinned: true } : {}),
        ...(typeof rawScope.customTitle === "string" && rawScope.customTitle.trim()
          ? { customTitle: rawScope.customTitle.trim().slice(0, 80) } : {}),
        updatedAt: rec.updated_at?.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, "$1T$2.000Z")
          || new Date().toISOString(),
      };
    }
    useAskSessionStore.getState().hydrateFromWorkspace(sessions);
  }
}

export async function refreshWorkspaceFromBackend(
  domain: SyncDomain = "all",
): Promise<WorkspaceSnapshot | null> {
  queuedRefreshDomains.add(domain);
  if (refreshInFlight) return refreshInFlight;

  const runLoop = async (): Promise<WorkspaceSnapshot | null> => {
    let latestSnapshot: WorkspaceSnapshot | null = null;
    try {
      while (queuedRefreshDomains.size > 0) {
        const batch = Array.from(queuedRefreshDomains);
        queuedRefreshDomains.clear();
        const mySeq = ++refreshSeq;
        const snapshot = await api.workspaceSnapshot();
        if (mySeq !== refreshSeq) {
          batch.forEach((domain) => queuedRefreshDomains.add(domain));
          continue;
        }
        latestSnapshot = snapshot;
        if (batch.includes("all")) {
          applyWorkspaceSnapshot(snapshot, "all");
        } else {
          for (const d of batch) {
            applyWorkspaceSnapshot(snapshot, d);
          }
        }
      }
      return latestSnapshot;
    } catch {
      return latestSnapshot;
    } finally {
      refreshInFlight = null;
    }
  };

  refreshInFlight = runLoop();
  return refreshInFlight;
}

export async function initWorkspaceHydration(): Promise<WorkspaceSnapshot | null> {
  if (hydratingPromise) return hydratingPromise;
  hydratingPromise = (async () => {
    try {
      let alreadyMigrated = false;
      try {
        alreadyMigrated = window.localStorage.getItem(MIGRATION_MARKER_KEY) === "1";
      } catch {
        alreadyMigrated = false;
      }

      let snapshot: WorkspaceSnapshot;
      const localPayload = buildLocalMigrationPayload();
      if (!alreadyMigrated) {
        if (hasMigratableLocalData(localPayload)) {
          const migrated = await api.workspaceMigrateLocal(localPayload);
          snapshot = migrated.snapshot;
        } else {
          snapshot = await api.workspaceSnapshot();
        }
        try {
          window.localStorage.setItem(MIGRATION_MARKER_KEY, "1");
        } catch {
          // Ignore restricted storage.
        }
      } else {
        snapshot = await api.workspaceSnapshot();
        // Recovery: only re-migrate local data when the remote database is
        // completely empty (e.g. switched to a brand-new data directory or reset).
        // Never re-POST individual rows missing from a populated remote database,
        // otherwise items deleted in another window or prior session resurrect.
        if (shouldRecoverLocalWorkspace(snapshot, localPayload)) {
          const migrated = await api.workspaceMigrateLocal(localPayload);
          snapshot = migrated.snapshot;
        }
      }

      applyWorkspaceSnapshot(snapshot, "all", { preserveLocalOnEmpty: !alreadyMigrated });

      return snapshot;
    } catch {
      return null;
    } finally {
      if (!syncUnsubscribe) {
        syncUnsubscribe = desktopBridge.window.onStateSync((ev) => {
          if (ev.domain === "galaxy") return;
          if (ev.domain === "actions") {
            // Manual undo may arrive while this window is on another page.
            // Read only the affected history, never replace a local draft.
            const id = ev.entityId;
            if (id && useAskSessionStore.getState().sessions[id]?.turns.some((t) => t.agentReceipts?.length)) {
              void api.actionHistory(id).then((items) => {
                useAskSessionStore.getState().syncTurnReceiptsFromHistory(id, items);
              }).catch(() => refreshWorkspaceFromBackend("ask"));
            }
            return;
          }
          invalidateWorkspaceRefresh();
          if (ev.domain === "notes" && ev.entityId?.startsWith("action:")) {
            rememberUndo(ev.entityId.slice("action:".length));
          }
          if (ev.domain === "notes" && (ev.entityId?.startsWith("action:") || ev.entityId?.startsWith("annotation:"))) {
            void import("../stores/annotationStore").then(({ useAnnotationStore }) =>
              useAnnotationStore.getState().hydrateAllFromServer());
          }
          void refreshWorkspaceFromBackend(ev.domain);
        });
      }
      hydratingPromise = null;
    }
  })();
  return hydratingPromise;
}

export async function exportWorkspaceBundleJson(): Promise<string> {
  let payload: WorkspaceMigrateLocalPayload;
  try {
    const snap = await api.workspaceSnapshot();
    payload = {
      spaces: snap.spaces.map((s) => ({
        id: s.id,
        name: s.name,
        icon: s.icon,
        color: s.color,
        description: s.description,
        sort_order: s.sort_order,
        items: s.items.map((it) => ({ item_type: it.item_type, item_id: it.item_id })),
      })),
      standalone_notes: snap.standalone_notes.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        color: n.color,
        tags: n.tags,
        pinned: n.pinned,
        source_id: n.source_id ?? null,
        created_at: n.created_at,
        updated_at: n.updated_at,
      })),
      annotation_extensions: Object.fromEntries(
        Object.entries(snap.annotation_extensions).map(([k, v]) => [
          k,
          { style: v.style, tags: v.tags, pinned: v.pinned },
        ]),
      ),
      note_links: snap.note_links.map((l) => ({
        id: l.id,
        from_type: l.from_type,
        from_id: l.from_id,
        to_type: l.to_type,
        to_id: l.to_id,
        relation_label: l.relation_label,
      })),
      board_overlays: Object.fromEntries(
        Object.entries(snap.board_overlays).map(([k, v]) => [k, v.payload]),
      ),
      window_layouts: Object.fromEntries(
        Object.entries(snap.window_layouts).map(([k, v]) => [k, v.payload]),
      ),
      ask_ui_sessions: snap.ask_ui_sessions.map((s) => ({
        thread_id: s.thread_id,
        title: s.title,
        scope: s.scope,
        messages: s.messages,
      })),
    };
  } catch {
    payload = buildLocalMigrationPayload();
  }

  return JSON.stringify(
    {
      format: "knownexus-workspace-v1",
      exported_at: new Date().toISOString(),
      payload,
    },
    null,
    2,
  );
}

export async function importWorkspaceBundleJson(rawJson: string): Promise<Record<string, number>> {
  const parsed = JSON.parse(rawJson) as {
    format?: string;
    payload?: WorkspaceMigrateLocalPayload;
  } & WorkspaceMigrateLocalPayload;
  const payload: WorkspaceMigrateLocalPayload =
    parsed && typeof parsed === "object" && parsed.payload ? parsed.payload : parsed;
  const res = await api.workspaceMigrateLocal(payload);
  applyWorkspaceSnapshot(res.snapshot, "all");
  desktopBridge.window.emitStateSync("all");
  return res.stats;
}
