import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";
import { queryKeys } from "../api/queries";
import {
  desktopBridge,
  isDetachedWindow,
  type DeepLinkEvent,
  type StagedFileErrorEvent,
  type StagedFileEvent,
} from "../lib/desktopBridge";
import { errorMessage } from "../lib/format";
import { useUiStore } from "../stores/uiStore";

/**
 * Listens for desktop file-association staged opens (`knownexus://open-staged`)
 * and custom deep links (`knownexus://deep-link`), draining any cold-start queue
 * on mount so double-clicking a PDF/Markdown file or opening a `knownexus://` URL
 * works reliably whether the app was already running or freshly launched.
 * Detached focus windows skip registration and draining so the main window stays sole owner.
 */
export function useOpenFiles(): void {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const processedStagedRef = useRef<Set<string>>(new Set());
  const depsRef = useRef({ navigate, qc, pushToast });
  depsRef.current = { navigate, qc, pushToast };

  useEffect(() => {
    if (isDetachedWindow()) return;

    let cancelled = false;

    const handleStaged = async (ev: StagedFileEvent) => {
      if (cancelled || !ev.stagedId || processedStagedRef.current.has(ev.stagedId)) return;
      processedStagedRef.current.add(ev.stagedId);

      depsRef.current.pushToast({
        kind: "info",
        title: `正在导入「${ev.name}」…`,
      });
      try {
        const res = await api.importStaged(ev.stagedId, ev.name);
        const { qc: queryClient, pushToast: toast, navigate: nav } = depsRef.current;
        await queryClient.invalidateQueries({ queryKey: queryKeys.sources() });
        await queryClient.invalidateQueries({ queryKey: ["library"] });
        await queryClient.invalidateQueries({ queryKey: ["libraryOverview"] });
        desktopBridge.window.emitStateSync("sources", res.source_id);

        if (cancelled) return;

        if (res.parse_status === "failed") {
          toast({
            kind: "error",
            title: `「${ev.name}」原件已保留，但解析失败`,
            description: res.parse_error || "可切回原件视图查看。",
          });
        } else {
          toast({
            kind: "success",
            title: res.deduplicated ? `已打开已有资料「${res.title}」` : `已导入「${res.title}」`,
          });
        }
        const q = res.version_id ? `?version_id=${encodeURIComponent(res.version_id)}` : "";
        nav(`/sources/${encodeURIComponent(res.source_id)}${q}`);
      } catch (err) {
        if (cancelled) return;
        depsRef.current.pushToast({
          kind: "error",
          title: `无法导入「${ev.name}」`,
          description: errorMessage(err),
        });
      }
    };

    const handleStagedError = (ev: StagedFileErrorEvent) => {
      if (cancelled) return;
      depsRef.current.pushToast({
        kind: "error",
        title: `无法打开「${ev.name}」`,
        description: ev.error,
      });
    };

    const handleDeepLink = (ev: DeepLinkEvent) => {
      if (cancelled) return;
      if (ev.route && ev.route.startsWith("/")) {
        depsRef.current.navigate(ev.route);
      }
    };

    const offStaged = desktopBridge.fs.onOpenStaged((ev) => {
      if (cancelled) return;
      void handleStaged(ev);
    });
    const offError = desktopBridge.fs.onOpenStagedError(handleStagedError);
    const offDeepLink = desktopBridge.fs.onDeepLink(handleDeepLink);

    // Defer drain by one tick so React 19 StrictMode's simulated unmount cancels
    // before draining the native cold-start queue prematurely.
    const drainTimer = window.setTimeout(() => {
      if (cancelled) return;
      void desktopBridge.fs.drainPendingOpenEvents().then((pending) => {
        if (cancelled) return;
        for (const errEv of pending.errors) handleStagedError(errEv);
        for (const dl of pending.deepLinks) handleDeepLink(dl);
        for (const st of pending.staged) void handleStaged(st);
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(drainTimer);
      offStaged();
      offError();
      offDeepLink();
    };
  }, []);
}
