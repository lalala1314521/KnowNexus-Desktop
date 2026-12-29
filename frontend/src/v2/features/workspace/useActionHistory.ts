import { useLayoutEffect, useRef, useState } from "react";
import { api, ApiHttpError, type ActionIntent, type ActionOperation, type ActionSpace, type UndoResult } from "../../../api";
import type { AgentReceipt } from "../../../types";
import { desktopBridge } from "../../lib/desktopBridge";
import { announceActionUndo, invalidateWorkspaceRefresh, refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { hasPendingAnnotationEdit, useAnnotationStore } from "../../stores/annotationStore";
import { hasPendingBoardSync, useBoardStore } from "../../stores/boardStore";
import { hasPendingNoteEdit, useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

// Window-local identifiers survive navigating away while a write is settling.
// Fresh application startup hydrates from SQLite. No answer text or tickets are kept.
const unresolved = new Set<string>();

const AGENT_CHANGES_ACTION = "agent_changes" as const;

type AffectedDomains = {
  boards: boolean;
  spaces: boolean;
  notes: boolean;
  annotations: boolean;
};

function isAgentChangesAction(action: ActionOperation["action"]): boolean {
  return action === AGENT_CHANGES_ACTION;
}

function refreshAgentChangesDomains() {
  invalidateWorkspaceRefresh();
  void refreshWorkspaceFromBackend("notes");
  void refreshWorkspaceFromBackend("spaces");
  void refreshWorkspaceFromBackend("boards");
  void useAnnotationStore.getState?.()?.hydrateAllFromServer?.();
  desktopBridge.window.emitStateSync("notes", "annotation:refresh");
  desktopBridge.window.emitStateSync("spaces");
  desktopBridge.window.emitStateSync("boards");
}

function affectedDomainsForOperation(
  op: Pick<ActionOperation, "action" | "graph_id" | "note_id" | "annotation_id" | "space_id">,
): AffectedDomains {
  if (isAgentChangesAction(op.action)) {
    return { boards: true, spaces: true, notes: true, annotations: true };
  }
  return {
    boards: op.action === "organize_answer" || op.action === "create_cards",
    spaces: op.action === "organize_answer",
    annotations: op.action === "save_annotation",
    notes: op.action !== "create_cards",
  };
}

function reconcileAction(
  action: ActionOperation["action"],
  undoneId?: string,
  op?: Pick<ActionOperation, "action" | "graph_id" | "note_id" | "annotation_id" | "space_id">,
) {
  // agent_changes may edit existing notes/spaces/boards; never emit announceActionUndo
  // which fences legacy confirmation flows or assumes a newly created item was deleted.
  if (isAgentChangesAction(action)) {
    refreshAgentChangesDomains();
    return;
  }
  // Refresh only affected projections. Pending local edits stay under store control.
  invalidateWorkspaceRefresh();
  const domains = affectedDomainsForOperation(
    op ?? { action, graph_id: null, note_id: null, annotation_id: null, space_id: null },
  );
  function reload(domain: "boards" | "spaces" | "notes", entity?: string) {
    void refreshWorkspaceFromBackend(domain);
    if (domain !== "notes" || !undoneId) desktopBridge.window.emitStateSync(domain, entity);
  }
  if (undoneId) announceActionUndo(undoneId);
  if (domains.boards) reload("boards");
  if (domains.spaces) reload("spaces");
  if (domains.annotations) {
    void useAnnotationStore.getState?.()?.hydrateAllFromServer?.();
    reload("notes", "annotation:refresh");
  } else if (domains.notes) {
    reload("notes");
  }
}

export async function reconcileAgentReceipts(
  targetThreadId: string,
  receipts: ReadonlyArray<AgentReceipt>,
  options?: {
    onHistory?: (items: ActionOperation[]) => void;
    onMembershipChange?: () => void;
  },
): Promise<{
  history: ActionOperation[] | null;
  domains: AffectedDomains;
  protectedDrafts: boolean;
}> {
  const ids = new Set(
    receipts
      .map((r) => (typeof r?.id === "string" ? r.id.trim() : ""))
      .filter((id) => id.length > 0),
  );
  if (ids.size === 0) {
    return {
      history: null,
      domains: { boards: false, spaces: false, notes: false, annotations: false },
      protectedDrafts: false,
    };
  }

  invalidateWorkspaceRefresh();
  let history: ActionOperation[] | null = null;
  try {
    history = await api.actionHistory(targetThreadId);
  } catch (err) {
    console.warn("[KnowNexus][actions] failed to load history for agent receipts", err);
  }

  const domains: AffectedDomains = {
    boards: false,
    spaces: false,
    notes: false,
    annotations: false,
  };
  let protectedDrafts = false;

  if (Array.isArray(history)) {
    const matched = history.filter((op) => ids.has(op.id));
    for (const op of matched) {
      if (pending(op)) protectedDrafts = true;
      const next = affectedDomainsForOperation(op);
      domains.boards ||= next.boards;
      domains.spaces ||= next.spaces;
      domains.notes ||= next.notes;
      domains.annotations ||= next.annotations;
    }
    if (matched.length < ids.size) {
      domains.boards = true;
      domains.spaces = true;
      domains.notes = true;
      domains.annotations = true;
    }
    options?.onHistory?.(history);
  } else {
    domains.boards = true;
    domains.spaces = true;
    domains.notes = true;
    domains.annotations = true;
  }

  const refreshes: Promise<unknown>[] = [];
  if (domains.boards) {
    refreshes.push(refreshWorkspaceFromBackend("boards"));
    desktopBridge.window.emitStateSync("boards");
  }
  if (domains.spaces) {
    refreshes.push(refreshWorkspaceFromBackend("spaces"));
    desktopBridge.window.emitStateSync("spaces");
  }
  if (domains.annotations) {
    const hydrateAnnotations = useAnnotationStore.getState?.()?.hydrateAllFromServer;
    if (typeof hydrateAnnotations === "function") {
      refreshes.push(hydrateAnnotations());
    }
    refreshes.push(refreshWorkspaceFromBackend("notes"));
    desktopBridge.window.emitStateSync("notes", "annotation:refresh");
  } else if (domains.notes) {
    refreshes.push(refreshWorkspaceFromBackend("notes"));
    desktopBridge.window.emitStateSync("notes");
  }
  desktopBridge.window.emitStateSync("actions", targetThreadId);

  if (domains.spaces || domains.notes || domains.annotations || domains.boards) {
    options?.onMembershipChange?.();
  }

  if (protectedDrafts) {
    useUiStore.getState?.()?.pushToast?.({
      kind: "info",
      title: "已按伴读回执刷新关联数据，当前编辑中的草稿已保留未覆盖。",
    });
  }

  await Promise.allSettled(refreshes);
  return { history, domains, protectedDrafts };
}

export function acceptActionSpace(space: ActionSpace | null) {
  if (!space) return;
  const ui = useUiStore.getState();
  ui.hydrateCollectionsFromWorkspace(ui.collections.map((c) =>
    c.id === space.id ? { ...c, sourceIds: space.source_ids } : c));
  // 发起窗口收不到自己的广播。确认回包在途时，其他窗口可能已增删专题资料。
  void refreshWorkspaceFromBackend("spaces");
  desktopBridge.window.emitStateSync("spaces", space.id);
}

function pending(item: ActionOperation) {
  return (item.graph_id && hasPendingBoardSync(item.graph_id))
    || (item.note_id && hasPendingNoteEdit(item.note_id))
    || (item.annotation_id && item.source_id && item.source_version_id &&
        hasPendingAnnotationEdit(item.source_id, item.source_version_id, item.annotation_id));
}

function applyUndo({ operation: op, board, space }: UndoResult) {
  invalidateWorkspaceRefresh();
  const dirty = pending(op);
  if (isAgentChangesAction(op.action)) {
    // agent_changes undo may revert edits to an existing note rather than deleting it,
    // and board/space may be null. Never call removeConfirmedNote or announceActionUndo;
    // refresh notes/spaces/boards (and annotations) from server truth while protecting drafts.
    acceptActionSpace(space);
    const applied = !board || (useBoardStore.getState?.()?.acceptConfirmedBoard?.(board, true) ?? true);
    refreshAgentChangesDomains();
    if (!applied || dirty) {
      useUiStore.getState?.()?.pushToast?.({
        kind: "info",
        title: "已撤销，检测到并发的本地编辑，请备份改动后重新载入。",
      });
    }
    return;
  }

  const notes = useNotesExtensionStore.getState();
  if (op.note_id) notes.removeConfirmedNote(op.note_id);
  if (op.annotation_id && op.source_id && op.source_version_id &&
      !hasPendingAnnotationEdit(op.source_id, op.source_version_id, op.annotation_id)) {
    useAnnotationStore.getState().removeConfirmedAnnotation(op.source_id, op.source_version_id, op.annotation_id);
    notes.removeAnnotationMetadata(op.annotation_id, { persist: false });
  }
  announceActionUndo(op.id);
  acceptActionSpace(space);
  const applied = !board || useBoardStore.getState().acceptConfirmedBoard(board, true);
  if (!applied || dirty) {
    useUiStore.getState().pushToast({ kind: "info", title: "已撤销，检测到并发的本地编辑，请备份改动后重新载入。" });
  }
}

export function useActionHistory(
  threadId: string,
  onUndone: (item: ActionOperation) => void,
  onHistory: (items: ActionOperation[]) => void,
) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ActionOperation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const lock = useRef(false);
  const revision = useRef(0);
  const changedDuringUndo = useRef(false);
  const historyCallback = useRef(onHistory);
  useLayoutEffect(() => { historyCallback.current = onHistory; }, [onHistory]);

  function receiptKey(item: ActionIntent | ActionOperation) {
    return JSON.stringify([threadId, item.turn_id, item.action,
      "source_id" in item ? item.source_id : null, "source_version_id" in item ? item.source_version_id : null,
      "graph_id" in item ? item.graph_id : null, "space_id" in item ? item.space_id : null]);
  }

  function checkAfterWrite(intent: ActionIntent) {
    // Record identifiers only. A successful history read may still precede COMMIT.
    unresolved.add(receiptKey(intent));
    reconcileAction(intent.action);
    desktopBridge.window.emitStateSync("actions", threadId);
  }

  async function readHistory() {
    const atStart = new Set(unresolved);
    const history = await api.actionHistory(threadId);
    let changed = false;
    for (const op of history) {
      if (!atStart.size) break;
      const undone = Number.isFinite(op.undone_at);
      const key = undone ? JSON.stringify([threadId, op.id]) : receiptKey(op);
      if (atStart.has(key) && unresolved.delete(key)) {
        reconcileAction(op.action, undone ? op.id : undefined, op);
        changed = true;
      }
    }
    if (changed) desktopBridge.window.emitStateSync("actions", threadId);
    return history;
  }

  useLayoutEffect(() => {
    setOpen(false);
    setItems([]);
    setBusyId(null);
    lock.current = false;
    changedDuringUndo.current = false;
    const unsubscribe = desktopBridge.window.onStateSync((event) => {
      if (event.domain !== "actions" || event.entityId !== threadId) return;
      if (lock.current) changedDuringUndo.current = true;
      else void refresh();
    });
    return () => {
      revision.current++;
      unsubscribe();
    };
  }, [threadId]);

  const refresh = async () => {
    const seq = ++revision.current;
    setItems([]);
    setLoading(true);
    setError(null);
    try {
      const history = await readHistory();
      if (seq === revision.current) {
        setItems(history);
        historyCallback.current(history);
      }
    } catch {
      if (seq === revision.current) setError("无法读取操作记录，请重新打开。");
    } finally {
      if (seq === revision.current) setLoading(false);
    }
  };

  const show = () => {
    setOpen(true);
    return refresh();
  };

  const onUndo = async (id: string) => {
    const item = items.find((i) => i.id === id && i.undone_at === null);
    if (!item || lock.current) return;
    if (pending(item)) {
      setError("还有未同步的编辑，请先保存后再撤销。");
      return;
    }
    lock.current = true;
    const seq = revision.current;
    setBusyId(id);
    setError(null);
    try {
      const result = await api.undoAction(id, threadId);
      if (result.operation.id !== id || result.operation.action !== item.action
          || result.operation.turn_id !== item.turn_id || !Number.isFinite(result.operation.undone_at)) {
        throw new Error("请重新核对操作记录。");
      }
      unresolved.delete(JSON.stringify([threadId, id]));
      applyUndo(result);
      desktopBridge.window.emitStateSync("actions", threadId);
      if (seq !== revision.current) return;
      setItems((old) => old.map((i) => i.id === id ? result.operation : i));
      onUndone(result.operation);
    } catch (e) {
      if (!(e instanceof ApiHttpError) || e.status === 409) {
        unresolved.add(JSON.stringify([threadId, id]));
        if (seq === revision.current) setItems([]);
        // A receipt verified by GET must fence late confirms just like a direct
        // undo response, even when this dialog has since been closed.
        const latest = await readHistory().catch(() => null);
        const undone = latest?.find((op) => op.id === id && Number.isFinite(op.undone_at));
        if (!undone) reconcileAction(item.action, undefined, item);
        if (seq !== revision.current) return;
        if (latest) setItems(latest);
        if (undone) {
          onUndone(undone);
          return;
        }
      }
      if (seq === revision.current) setError(e instanceof Error ? e.message : "请重新打开操作记录核对撤销结果。");
    } finally {
      if (seq === revision.current) {
        lock.current = false;
        setBusyId(null);
        if (changedDuringUndo.current) {
          changedDuringUndo.current = false;
          void refresh();
        }
      }
    }
  };
  const onClose = () => {
    if (lock.current) return;
    revision.current++;
    setOpen(false);
  };
  const syncAgentReceipts = (
    targetThreadId: string,
    receipts: ReadonlyArray<AgentReceipt>,
    onMembershipChange?: () => void,
  ) =>
    reconcileAgentReceipts(targetThreadId, receipts, {
      onHistory: (history) => {
        if (targetThreadId === threadId) {
          setItems(history);
          historyCallback.current(history);
        }
      },
      onMembershipChange,
    });

  return {
    show,
    checkAfterWrite,
    syncAgentReceipts,
    dialog: { open, items, loading, busyId, error, onClose, onUndo },
  };
}
