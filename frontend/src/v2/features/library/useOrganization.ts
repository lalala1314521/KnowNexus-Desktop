import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ApiHttpError, MutationOutcomeUnknownError, api, type OrganizationItem, type OrganizationBatch } from "../../../api";
import { desktopBridge } from "../../lib/desktopBridge";
import { readerHref } from "../../lib/readerViews";
import { invalidateWorkspaceRefresh, refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { hasPendingNoteEdit } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

const ORGANIZATION_SYNC_ENTITY = "organization:changed";

function formatError(error: unknown, fallback: string): string {
  if (error instanceof ApiHttpError && error.status === 409) {
    const detail = error.message.trim();
    return detail.includes("检查更新")
      ? detail
      : `${detail ? `${detail}；` : ""}内容已变化，请点击「检查更新」获取最新提案与整理记录。`;
  }
  if (error instanceof Error && error.message.trim()) {
    const detail = error.message.trim();
    return detail.includes("检查更新") ? detail : `${detail}（请点击「检查更新」核对最新状态）`;
  }
  return fallback;
}

export function useOrganization() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<OrganizationItem[]>([]);
  const [history, setHistory] = useState<OrganizationBatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const openRef = useRef(false);
  const staleWhileBusy = useRef(false);
  const read = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const toast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      openRef.current = false;
      staleWhileBusy.current = false;
      read.current?.abort();
      read.current = null;
    };
  }, []);

  async function scan() {
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    setItems([]);
    setHistory([]);
    setLoading(true);
    setError(null);
    try {
      // 每批独立提交本地特征。关闭窗口即停止请求下一批，重开从余下内容继续。
      while (!controller.signal.aborted && mounted.current && openRef.current) {
        const page = await api.organizationScan(controller.signal);
        if (controller.signal.aborted || !mounted.current || !openRef.current) return;
        if (page.more && page.processed > 0) continue;
        if (page.more) throw new Error("未完成检查，请点击「检查更新」重试。");
        setItems(page.items);
        setHistory(page.history);
        return;
      }
    } catch (e) {
      if (!controller.signal.aborted && mounted.current && openRef.current) {
        setItems([]);
        setHistory([]);
        setError(formatError(e, "未能读取整理提案，请点击「检查更新」重试。"));
      }
    } finally {
      if (read.current === controller) {
        read.current = null;
        if (mounted.current) setLoading(false);
      }
    }
  }

  const scanRef = useRef(scan);
  scanRef.current = scan;

  useEffect(() => {
    if (!open) return;
    return desktopBridge.window.onStateSync((ev) => {
      if (ev.domain !== "spaces" || ev.entityId !== ORGANIZATION_SYNC_ENTITY) return;
      if (lock.current) {
        staleWhileBusy.current = true;
        read.current?.abort();
        return;
      }
      void scanRef.current();
    });
  }, [open]);

  function close() {
    if (lock.current) return;
    openRef.current = false;
    staleWhileBusy.current = false;
    read.current?.abort();
    read.current = null;
    setOpen(false);
    setLoading(false);
    setError(null);
    setItems([]);
    setHistory([]);
  }

  function sync(changes: OrganizationItem[]) {
    if (changes.length) invalidateWorkspaceRefresh();
    if (changes.some((i) => i.kind === "title" || i.kind === "space")) {
      for (const name of ["sources", "source", "libraryOverview", "relatedSources", "askScopePreview", "search"]) {
        void client.invalidateQueries({ queryKey: [name] });
      }
      desktopBridge.window.emitStateSync("sources");
    }
    if (changes.some((i) => i.kind === "link")) {
      void refreshWorkspaceFromBackend("notes");
      desktopBridge.window.emitStateSync("notes");
    }
    if (changes.some((i) => i.kind === "space")) {
      void refreshWorkspaceFromBackend("spaces");
    }
    desktopBridge.window.emitStateSync("spaces", ORGANIZATION_SYNC_ENTITY);
  }

  async function commit(changes: OrganizationItem[], action: () => Promise<unknown>, title: string) {
    if (lock.current || read.current) return;
    if (changes.some((i) => i.kind === "link" && i.other_id && hasPendingNoteEdit(i.other_id))) {
      setError("关联的随记有未保存的编辑，请先保存后点击「检查更新」。");
      return;
    }
    lock.current = true;
    staleWhileBusy.current = false;
    setBusy(true);
    setError(null);
    try {
      await action();
      sync(changes);
      toast({ kind: "success", title });
      if (mounted.current && openRef.current) {
        do {
          staleWhileBusy.current = false;
          await scan();
        } while (mounted.current && openRef.current && staleWhileBusy.current);
      }
    } catch (e) {
      if (e instanceof MutationOutcomeUnknownError) sync(changes);
      staleWhileBusy.current = false;
      if (mounted.current) {
        // Discard the old selection and preview even if no new scan can finish.
        setItems([]);
        setHistory([]);
        setError(formatError(e, "操作结果未确认，请点击「检查更新」核对整理记录。"));
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function onInspect(item: OrganizationItem, second = false) {
    if (lock.current) return;
    if (item.kind === "duplicate" && item.source_id && item.version_id && item.other_id && item.other_version_id) {
      close();
      navigate(readerHref(
        { sourceId: item.source_id, versionId: item.version_id },
        { sourceId: item.other_id, versionId: item.other_version_id },
      ));
    } else if (item.kind === "concept") {
      const id = second ? item.other_id : item.concept_id;
      if (!id) return;
      close();
      navigate("/galaxy?concept=" + encodeURIComponent(id));
    }
  }

  return {
    show: () => {
      openRef.current = true;
      setOpen(true);
      if (!lock.current) void scan();
    },
    dialog: {
      open, items, history, loading, busy, error, onClose: close,
      onRefresh: () => (lock.current ? Promise.resolve() : scan()),
      onInspect,
      onDismiss: (id: string) => commit([], () => api.organizationDismiss(id), "已忽略此项"),
      onApply: (ids: string[]) => {
        const chosen = items.filter((i) => i.actionable && ids.includes(i.id));
        if (chosen.length && chosen.length === ids.length) {
          void commit(chosen, () => api.organizationApply(ids), "已整理，可在整理记录中撤销");
        }
      },
      onUndo: (id: string) => {
        const batch = history.find((b) => b.id === id && b.undone_at === null);
        if (batch) void commit(batch.items, () => api.organizationUndo(id), "已撤销本次整理");
      },
    },
  };
}
