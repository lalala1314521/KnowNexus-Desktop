import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { api, MutationOutcomeUnknownError, type ActionIntent, type ActionPreview, type ActionResult } from "../../../api";
import { desktopBridge } from "../../lib/desktopBridge";
import { useAnnotationStore } from "../../stores/annotationStore";
import { hasPendingBoardSync, useBoardStore } from "../../stores/boardStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import type { ActionProposal } from "./ActionProposalDialog";
import { invalidateWorkspaceRefresh, watchActionUndos } from "../../lib/workspaceHydrator";
import { acceptActionSpace } from "./useActionHistory";

type Request = {
  intent: ActionIntent;
  preview?: ActionPreview;
  state: "loading" | "ready" | "executing" | "failed";
};

function checkBoard(intent: ActionIntent) {
  if (intent.action !== "create_cards" && intent.action !== "organize_answer") return;
  const id = intent.graph_id;
  if (hasPendingBoardSync(id) || (useBoardStore.getState().versionByGraph[id] ?? 0) !== intent.expected_version) {
    throw new Error("白板有未同步或已更新的内容，请同步后重新预览。");
  }
}

function discard(request: Request | null) {
  if (!request?.preview || request.state === "executing") return;
  const { id, token } = request.preview;
  // 离线取消也立即丢弃本地凭据。服务端剩余提案只会过期，不会自动执行。
  void api.cancelAction(id, request.intent.thread_id, token).catch(() => undefined);
}

function accept(result: ActionResult) {
  invalidateWorkspaceRefresh();
  switch (result.action) {
    case "organize_answer":
      if (!useBoardStore.getState().acceptConfirmedBoard(result.record.board, true)) {
        throw new MutationOutcomeUnknownError("白板有更新，已请求同步工作区。请在操作记录中核对结果。");
      }
      useNotesExtensionStore.getState().acceptStandaloneNote(result.record.note);
      acceptActionSpace(result.record.space);
      break;
    case "save_note":
      useNotesExtensionStore.getState().acceptStandaloneNote(result.record);
      break;
    case "save_annotation":
      useAnnotationStore.getState().acceptAnnotation(result.record);
      break;
    case "create_cards":
      if (!useBoardStore.getState().acceptConfirmedBoard(result.record)) {
        throw new MutationOutcomeUnknownError("卡片已写入，但本地白板有新改动。请核对并刷新白板，勿重复执行。");
      }
  }
}

export function useActionProposal(
  contextKey: string,
  checkAfterWrite: (intent: ActionIntent) => void,
  onSaved: (result: ActionResult, intent: ActionIntent) => void,
) {
  const current = useRef<Request | null>(null);
  const savedCallback = useRef(onSaved);
  // 等待落库时脉络查询可能刷新，只让当前阅读页判断能否在原处展开白板。
  useLayoutEffect(() => { savedCallback.current = onSaved; }, [onSaved]);
  const [proposal, setProposal] = useState<ActionProposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pushToast = useUiStore((s) => s.pushToast);

  useLayoutEffect(() => {
    setProposal(null);
    setError(null);
    setBusy(false);
    return () => {
      discard(current.current);
      current.current = null;
    };
  }, [contextKey]);

  const propose = useCallback(async (intent: ActionIntent) => {
    if (current.current) return;
    const request: Request = { intent, state: "loading" };
    current.current = request;
    setBusy(true);
    setError(null);
    try {
      checkBoard(intent);
      const preview = await api.previewAction(intent);
      request.preview = preview;
      if (current.current !== request) return discard(request);
      if (preview.level !== "L2" || !preview.id || !preview.token || !preview.destination || !preview.changes?.length) {
        throw new Error("操作预览不完整，请重新发起。");
      }
      request.state = "ready";
      setProposal({
        level: preview.level, title: preview.title, destination: preview.destination,
        changes: preview.changes, expiresAt: preview.expires_at,
      });
    } catch (e) {
      if (current.current !== request) return;
      current.current = null;
      pushToast({ kind: "error", title: e instanceof Error ? e.message : "无法生成操作预览" });
    } finally {
      if (!current.current || current.current === request) setBusy(false);
    }
  }, [pushToast]);

  const onCancel = () => {
    if (current.current?.state === "executing") return;
    discard(current.current);
    current.current = null;
    setProposal(null);
    setError(null);
  };

  const onConfirm = async () => {
    const request = current.current;
    if (!request?.preview || request.state !== "ready") return;
    const { preview, intent } = request;
    if (!(Date.now() < preview.expires_at)) return;
    request.state = "executing";
    const undos = watchActionUndos();
    setBusy(true);
    try {
      checkBoard(intent);
      const result = await api.confirmAction(preview.id, intent.thread_id, preview.token);
      if (!result.record || result.action !== intent.action || result.operation.action !== intent.action
          || result.operation.turn_id !== intent.turn_id || result.operation.undone_at !== null) {
        throw new MutationOutcomeUnknownError("操作回执不匹配，请查看操作记录，勿重复提交。");
      }
      if (undos.has(result.operation.id)) {
        throw new Error("该操作已在其他窗口撤销，请查看操作记录。");
      }
      accept(result);
      desktopBridge.window.emitStateSync("actions", intent.thread_id);
      if (current.current !== request) return;
      setProposal(null);
      savedCallback.current(result, intent);
      current.current = null;
    } catch (e) {
      request.state = "failed";
      if (e instanceof MutationOutcomeUnknownError) checkAfterWrite(intent);
      if (current.current === request) {
        setError(e instanceof Error ? e.message : "未能确认执行结果，请核对后再操作。");
      }
    } finally {
      undos.close();
      if (!current.current || current.current === request) setBusy(false);
    }
  };

  return { propose, dialog: { proposal, busy, error, onCancel, onConfirm } };
}
