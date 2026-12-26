import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api, type OrganizationItem, type OrganizationBatch } from "../../../api";
import { desktopBridge } from "../../lib/desktopBridge";
import { readerHref } from "../../lib/readerViews";
import { invalidateWorkspaceRefresh, refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { hasPendingNoteEdit } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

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
  const read = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const toast = useUiStore((s) => s.pushToast);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; read.current?.abort(); };
  }, []);

  async function scan() {
    read.current?.abort();
    const controller = new AbortController();
    read.current = controller;
    setLoading(true);
    setError(null);
    try {
      // 每批独立提交本地特征。关闭窗口即停止请求下一批，重开从余下内容继续。
      while (!controller.signal.aborted) {
        const page = await api.organizationScan(controller.signal);
        if (controller.signal.aborted) return;
        if (page.more && page.processed > 0) continue;
        if (page.more) throw new Error("未完成检查，请稍后重试。");
        setItems(page.items);
        setHistory(page.history);
        return;
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setItems([]);
        setHistory([]);
        setError(e instanceof Error ? e.message : "未能读取整理提案，请检查更新。");
      }
    } finally {
      if (read.current === controller) {
        read.current = null;
        if (mounted.current) setLoading(false);
      }
    }
  }

  function close() {
    if (lock.current) return;
    read.current?.abort();
    setOpen(false);
    setItems([]);
    setHistory([]);
  }

  function sync(changes: OrganizationItem[]) {
    invalidateWorkspaceRefresh();
    if (changes.some((i) => i.kind === "title" || i.kind === "space")) {
      for (const name of ["sources", "source", "libraryOverview", "relatedSources", "askScopePreview", "search"]) {
        void client.invalidateQueries({ queryKey: [name] });
      }
      desktopBridge.window.emitStateSync("sources");
    }
    for (const domain of ["notes", "spaces"] as const) {
      if (!changes.some((i) => i.kind === (domain === "notes" ? "link" : "space"))) continue;
      void refreshWorkspaceFromBackend(domain);
      desktopBridge.window.emitStateSync(domain);
    }
  }

  async function commit(changes: OrganizationItem[], action: () => Promise<unknown>, title: string) {
    if (lock.current || read.current) return;
    if (changes.some((i) => i.kind === "link" && i.other_id && hasPendingNoteEdit(i.other_id))) {
      setError("关联的随记有未保存的编辑，请先保存后检查更新。");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (changes.length) sync(changes);
      toast({ kind: "success", title });
      if (mounted.current) await scan();
    } catch (e) {
      if (mounted.current) {
        setError(e instanceof Error ? e.message : "请检查更新并核对整理记录。");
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
    show: () => { setOpen(true); void scan(); },
    dialog: {
      open, items, history, loading, busy, error, onClose: close, onRefresh: scan, onInspect,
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
