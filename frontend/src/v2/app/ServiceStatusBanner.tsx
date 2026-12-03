import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Loader2, RefreshCw, ScrollText } from "lucide-react";
import { api, configureApiConnection } from "../../api";
import { Button } from "../components/ui/Button";
import { desktopBridge } from "../lib/desktopBridge";
import { useUiStore } from "../stores/uiStore";
import { useSidecarStatus } from "./useSidecarStatus";

/**
 * Persistent service banner. It only appears when the Sidecar failed or is
 * restarting; normal operation stays completely out of the way.
 */
export function ServiceStatusBanner() {
  const status = useSidecarStatus();
  const qc = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const [busy, setBusy] = useState(false);
  const needsReconnect = useRef(false);

  useEffect(() => {
    if (!status) return;
    if (status.state === "restarting" || status.state === "failed" || status.state === "restoring") {
      needsReconnect.current = true;
      return;
    }
    if (status.state === "ready" && needsReconnect.current) {
      needsReconnect.current = false;
      setBusy(false);
      void desktopBridge.init().then((connection) => {
        if (connection.apiBaseUrl || connection.authToken) {
          configureApiConnection({
            apiBaseUrl: connection.apiBaseUrl,
            authToken: connection.authToken,
          });
        }
        void qc.invalidateQueries();
      });
    }
  }, [status, qc]);

  if (
    !status ||
    (status.state !== "failed" && status.state !== "restarting" && status.state !== "restoring")
  ) {
    return null;
  }

  const failed = status.state === "failed";
  const restoring = status.state === "restoring";
  const handleRestart = async () => {
    if (busy) return;
    setBusy(true);
    const accepted = await desktopBridge.sidecar.restart();
    if (!accepted) {
      setBusy(false);
      pushToast({ kind: "error", title: "无法重启本地服务", description: "请稍后重试。" });
    }
  };

  const handleLogs = async () => {
    try {
      const info = await api.systemInfo();
      if (info.log_dir) {
        const opened = await desktopBridge.fs.revealInFileManager(info.log_dir);
        if (!opened) throw new Error("无法打开日志目录");
      } else {
        throw new Error("日志目录尚未就绪");
      }
    } catch (err) {
      pushToast({
        kind: "error",
        title: "无法打开日志目录",
        description: err instanceof Error ? err.message : "请稍后重试。",
      });
    }
  };

  return (
    <div
      role={failed ? "alert" : "status"}
      aria-live={failed ? "assertive" : "polite"}
      className="fixed left-4 bottom-4 z-40 w-[min(26rem,calc(100vw-2rem))] v2-glass-island rounded-2xl px-4 py-3 text-[var(--ink-primary)]"
    >
      <div className="flex items-start gap-3">
        <span
          className={cnIcon(failed)}
          aria-hidden="true"
        >
          {failed ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">
            {failed ? "本地服务已停止" : restoring ? "正在恢复联合备份…" : "正在重启本地服务…"}
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)] leading-snug">
            {status.message ||
              (failed
                ? "资料与笔记暂时无法读取。重启服务后可恢复，不会丢失已保存数据。"
                : "正在重新连接本地数据库，请稍候。")}
          </p>
          {failed ? (
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="primary" disabled={busy} onClick={() => void handleRestart()}>
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                重启服务
              </Button>
              <Button size="sm" variant="outline" onClick={() => void handleLogs()}>
                <ScrollText className="h-3.5 w-3.5" />
                查看日志
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function cnIcon(failed: boolean): string {
  return failed
    ? "mt-0.5 h-7 w-7 shrink-0 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] inline-flex items-center justify-center"
    : "mt-0.5 h-7 w-7 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center";
}
