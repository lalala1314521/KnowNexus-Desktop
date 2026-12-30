import { useLayoutEffect, useRef, useState } from "react";
import { api, ApiHttpError, type ActionIntent, type ActionOperation, type ActionSpace, type UndoResult } from "../../../api";
import { desktopBridge } from "../../lib/desktopBridge";
import { announceActionUndo, invalidateWorkspaceRefresh, refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { hasPendingAnnotationEdit, useAnnotationStore } from "../../stores/annotationStore";
import { hasPendingBoardSync, useBoardStore } from "../../stores/boardStore";
import { hasPendingNoteEdit, useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

// Window-local identifiers survive navigating away while a write is settling.
// Fresh application startup hydrates from SQLite. No answer text or tickets are kept.
const unresolved = new Set<string>();

function reconcileAction(action: ActionOperation["action"], undoneId?: string) {
  // Refresh only affected projections. Pending local edits stay under store control.
  invalidateWorkspaceRefresh();
  function reload(domain: "boards" | "spaces" | "notes", entity?: string) {
    void refreshWorkspaceFromBackend(domain);
    if (domain !== "notes" || !undoneId) desktopBridge.window.emitStateSync(domain, entity);
  }
  if (undoneId) announceActionUndo(undoneId);
  if (action === "organize_answer" || action === "create_cards") reload("boards");
  if (action === "organize_answer") reload("spaces");
  if (action === "save_annotation") {
    void useAnnotationStore.getState().hydrateAllFromServer();
    reload("notes", "annotation:refresh");
  } else if (action !== "create_cards") reload("notes");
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
        reconcileAction(op.action, undone ? op.id : undefined);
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
        if (!undone) reconcileAction(item.action);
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
  return { show, checkAfterWrite, dialog: { open, items, loading, busyId, error, onClose, onUndo } };
}
