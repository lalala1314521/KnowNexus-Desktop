import { api } from "../../api";
import { useAnnotationStore } from "../stores/annotationStore";
import { useNotesExtensionStore } from "../stores/notesExtensionStore";
import { useUiStore } from "../stores/uiStore";
import { refreshWorkspaceFromBackend } from "./workspaceHydrator";

/**
 * Delete flows that keep the UI consistent with the server and always expose
 * an undo path. The server soft-deletes first; only then do we drop local state.
 */
export async function deleteNoteWithUndo(note: { id: string; title: string }): Promise<boolean> {
  const removed = await useNotesExtensionStore.getState().removeStandaloneNote(note.id);
  if (!removed) {
    useUiStore.getState().pushToast({
      kind: "error",
      title: "删除失败",
      description: "本地服务未确认删除，随记仍然保留。",
    });
    return false;
  }

  useUiStore.getState().pushToast({
    kind: "info",
    title: `已删除随记「${note.title || "未命名随记"}」`,
    action: {
      label: "撤销",
      onClick: async () => {
        try {
          await api.restoreTrashItem("note", note.id);
          await refreshWorkspaceFromBackend("notes");
          useUiStore.getState().pushToast({ kind: "success", title: "已恢复随记" });
        } catch {
          useUiStore.getState().pushToast({
            kind: "error",
            title: "恢复失败",
            description: "可稍后在回收站中重试。",
          });
        }
      },
    },
    timeoutMs: 8000,
  });
  return true;
}

export async function deleteAnnotationWithUndo(target: {
  id: string;
  sourceId: string;
  versionId: string;
}): Promise<boolean> {
  const removed = await useAnnotationStore
    .getState()
    .removeAnnotation(target.sourceId, target.versionId, target.id);
  if (!removed) {
    useUiStore.getState().pushToast({
      kind: "error",
      title: "删除失败",
      description: "本地服务未确认删除，划线仍然保留。",
    });
    return false;
  }

  // Keep server-side extension metadata for restore; drop only the local copy.
  useNotesExtensionStore
    .getState()
    .removeAnnotationMetadata(target.id, { persist: false });

  useUiStore.getState().pushToast({
    kind: "info",
    title: "已删除原文划线",
    action: {
      label: "撤销",
      onClick: async () => {
        try {
          await api.restoreTrashItem("annotation", target.id);
          await useAnnotationStore
            .getState()
            .loadFromServer(target.sourceId, target.versionId);
          await refreshWorkspaceFromBackend("notes");
          useUiStore.getState().pushToast({ kind: "success", title: "已恢复划线" });
        } catch {
          useUiStore.getState().pushToast({
            kind: "error",
            title: "恢复失败",
            description: "可稍后在回收站中重试。",
          });
        }
      },
    },
    timeoutMs: 8000,
  });
  return true;
}
