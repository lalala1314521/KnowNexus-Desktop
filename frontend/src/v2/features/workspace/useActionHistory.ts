import { useLayoutEffect, useRef, useState } from "react";
import { api, type ActionOperation, type ActionSpace, type UndoResult } from "../../../api";
import { desktopBridge } from "../../lib/desktopBridge";
import { invalidateWorkspaceRefresh, refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { hasPendingAnnotationEdit, useAnnotationStore } from "../../stores/annotationStore";
import { hasPendingBoardSync, useBoardStore } from "../../stores/boardStore";
import { hasPendingNoteEdit, useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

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
  if (op.note_id || op.annotation_id) desktopBridge.window.emitStateSync("notes", "action:" + op.id);
  acceptActionSpace(space);
  const applied = !board || useBoardStore.getState().acceptConfirmedBoard(board, true);
  if (!applied || dirty) {
    useUiStore.getState().pushToast({ kind: "info", title: "已撤销，检测到并发的本地编辑，请备份改动后重新载入。" });
  }
}

export function useActionHistory(threadId: string, onUndone: (item: ActionOperation) => void) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ActionOperation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const lock = useRef(false);
  const revision = useRef(0);

  useLayoutEffect(() => {
    setOpen(false);
    setItems([]);
    setBusyId(null);
    lock.current = false;
    return () => { revision.current++; };
  }, [threadId]);

  const show = async () => {
    const seq = ++revision.current;
    setOpen(true);
    setItems([]);
    setLoading(true);
    setError(null);
    try {
      const history = await api.actionHistory(threadId);
      if (seq === revision.current) setItems(history);
    } catch {
      if (seq === revision.current) setError("无法读取操作记录，请重新打开。");
    } finally {
      if (seq === revision.current) setLoading(false);
    }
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
      if (result.operation.id !== id || result.operation.undone_at === null) throw new Error("请重新核对操作记录。");
      applyUndo(result);
      if (seq !== revision.current) return;
      setItems((old) => old.map((i) => i.id === id ? result.operation : i));
      onUndone(result.operation);
    } catch (e) {
      if (seq === revision.current) setError(e instanceof Error ? e.message : "请重新打开操作记录核对撤销结果。");
    } finally {
      if (seq === revision.current) {
        lock.current = false;
        setBusyId(null);
      }
    }
  };
  const onClose = () => {
    if (lock.current) return;
    revision.current++;
    setOpen(false);
  };
  return { show, dialog: { open, items, loading, busyId, error, onClose, onUndo } };
}
