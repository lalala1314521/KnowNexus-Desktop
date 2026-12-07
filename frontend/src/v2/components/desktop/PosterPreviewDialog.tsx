import { useEffect, useState } from "react";
import { Check, Copy, Download, FolderOpen, Loader2 } from "lucide-react";
import { desktopBridge, isTauriDesktop } from "../../lib/desktopBridge";
import { errorMessage } from "../../lib/format";
import { saveRenderedPoster, type RenderedPoster } from "../../lib/posterExport";
import { useUiStore } from "../../stores/uiStore";
import { Button } from "../ui/Button";
import { Dialog, DialogContent } from "../ui/Dialog";

/**
 * Unified High-DPI Watercolor Poster Preview & Native Save Dialog.
 * Shows the rendered PNG preview before writing, triggers the OS Save As dialog in Tauri,
 * displays the exact saved file path, and offers 1-click "Open Containing Folder".
 */
export function PosterPreviewDialog({
  poster,
  onClose,
}: {
  poster: RenderedPoster | null;
  onClose: () => void;
}) {
  const pushToast = useUiStore((s) => s.pushToast);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [savedFilename, setSavedFilename] = useState<string | null>(null);

  useEffect(() => {
    setSavedPath(null);
    setSavedFilename(null);
    setCopied(false);
    return () => {
      if (poster?.dataUrl) {
        URL.revokeObjectURL(poster.dataUrl);
      }
    };
  }, [poster]);

  const handleSave = async () => {
    if (!poster || saving) return;
    setSaving(true);
    try {
      const res = await saveRenderedPoster(poster);
      if (res.cancelled) return;
      setSavedPath(res.path);
      setSavedFilename(res.filename);
      if (res.path) {
        pushToast({
          kind: "success",
          title: "高清 PNG 海报已保存",
          description: res.path,
          timeoutMs: 8500,
          action: {
            label: "打开文件夹",
            onClick: () => void desktopBridge.fs.revealInFileManager(res.path!),
          },
        });
      } else {
        pushToast({
          kind: "success",
          title: "高清 PNG 海报已导出",
          description: `已保存至浏览器默认下载目录：${res.filename}`,
          timeoutMs: 6500,
        });
      }
    } catch (err) {
      pushToast({ kind: "error", title: "保存海报失败", description: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyImage = async () => {
    if (!poster || copying) return;
    setCopying(true);
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": poster.blob })]);
        setCopied(true);
        pushToast({ kind: "success", title: "已复制高清海报到剪贴板，可直接 Ctrl+V 粘贴分享" });
        window.setTimeout(() => setCopied(false), 2400);
      } else {
        pushToast({ kind: "info", title: "当前运行环境不支持直接复制图片，请点击「另存为 PNG」" });
      }
    } catch (err) {
      pushToast({ kind: "error", title: "复制图片失败", description: errorMessage(err) });
    } finally {
      setCopying(false);
    }
  };

  return (
    <Dialog
      open={Boolean(poster)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={poster ? `水彩海报预览 · ${poster.title}` : "海报预览"}
        description={
          poster
            ? `2× 高清 PNG（${poster.width * 2} × ${poster.height * 2} px）· 支持另存到指定目录或复制到剪贴板`
            : undefined
        }
        className="max-w-3xl"
      >
        {poster ? (
          <div className="space-y-4">
            <div
              style={{ maxHeight: "58vh" }}
              className="overflow-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 flex items-start justify-center"
            >
              <img
                src={poster.dataUrl}
                alt={poster.title}
                className="max-w-full h-auto rounded-xl shadow-md border border-[var(--border-default)]"
              />
            </div>

            {savedPath || savedFilename ? (
              <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-semibold text-[var(--ok)]">
                    {savedPath ? "已保存到本地文件" : "已发送至浏览器默认下载目录"}
                  </p>
                  <p className="text-xs font-mono text-[var(--ink-primary)] break-all select-text">
                    {savedPath || savedFilename}
                  </p>
                </div>
                {savedPath && isTauriDesktop() ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void desktopBridge.fs.revealInFileManager(savedPath)}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    打开所在文件夹
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--ink-muted)] font-mono truncate max-w-xs">
                {poster.defaultFilename}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" onClick={onClose}>
                  关闭
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={copying}
                  onClick={() => void handleCopyImage()}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "已复制" : "复制图片"}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {isTauriDesktop() ? "另存为 PNG…" : "下载 PNG"}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
