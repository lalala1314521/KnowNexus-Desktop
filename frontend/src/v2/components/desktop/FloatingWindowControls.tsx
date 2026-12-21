import { useEffect } from "react";
import { Minus, Square, X } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  desktopBridge,
  isDetachedWindow,
  isMacPlatform,
  isTauriDesktop,
} from "../../lib/desktopBridge";
import { useUiStore } from "../../stores/uiStore";

/**
 * Seamless borderless desktop window controls aligned to macOS Tahoe 26 & Windows 11:
 * - Windows Tauri (!zenMode && !detached): centered inside the outermost 36px AppMenuBar strip
 *   (`top-1 right-2.5`, 28px tall => 0px center offset) with `--win-controls-inset-right: 0px`,
 *   completely eliminating the 132px ghost dead zone across every page header & floating pill.
 * - Windows Tauri (zenMode || detached): floated at `top-2 right-2.5` with `--win-controls-inset-right: 112px`.
 * - macOS Tauri (!zenMode && !detached): embedded in the floating sidebar top-left corner (`top-5 left-5`).
 * - macOS Tauri (zenMode || detached): floated at `top-3.5 left-3.5` with `--win-controls-inset-left: 80px`.
 */
export function FloatingWindowControls() {
  const inTauri = isTauriDesktop();
  const isMac = isMacPlatform();
  const detached = isDetachedWindow();
  const closeAction = useUiStore((s) => s.closeAction);
  const zenMode = useUiStore((s) => s.zenMode);
  const hideChrome = zenMode || detached;
  const hasWindowsMenuStrip = inTauri && !isMac && !hideChrome;

  useEffect(() => {
    if (typeof document === "undefined") return;
    const rootStyle = document.documentElement.style;
    if (!inTauri) {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    } else if (isMac) {
      rootStyle.setProperty("--win-controls-inset-left", hideChrome ? "80px" : "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    } else {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", hideChrome ? "124px" : "0px");
    }
    return () => {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    };
  }, [inTauri, isMac, hideChrome]);

  if (!inTauri) return null;

  const closeLabel = detached
    ? "关闭独立窗口"
    : closeAction === "tray"
      ? "隐藏到系统托盘"
      : "关闭并退出 KnowNexus";

  return (
    <>
      {/* Subtle top-edge drag strip when no outermost Windows AppMenuBar strip is mounted */}
      {!hasWindowsMenuStrip ? (
        <div
          data-tauri-drag-region=""
          onDoubleClick={() => void desktopBridge.window.toggleMaximize()}
          className="block fixed top-0 z-30 pointer-events-auto"
          style={{ height: 6, left: isMac ? 80 : 0, right: isMac ? 0 : 120 }}
        />
      ) : null}

      {isMac ? (
        <div
          aria-label="窗口控制"
          className={cn(
            "flex items-center gap-2 fixed z-40 select-none",
            hideChrome ? "top-3.5 left-3.5" : "top-5 left-5",
          )}
        >
          <button
            type="button"
            title={closeLabel}
            aria-label={closeLabel}
            onClick={() => void desktopBridge.window.close()}
            className="h-3 w-3 rounded-full transition-transform hover:scale-110"
            style={{ backgroundColor: "#ff5f57", boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.16)" }}
          />
          <button
            type="button"
            title="最小化"
            aria-label="最小化窗口"
            onClick={() => void desktopBridge.window.minimize()}
            className="h-3 w-3 rounded-full transition-transform hover:scale-110"
            style={{ backgroundColor: "#febc2e", boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.16)" }}
          />
          <button
            type="button"
            title="最大化 / 还原"
            aria-label="切换最大化"
            onClick={() => void desktopBridge.window.toggleMaximize()}
            className="h-3 w-3 rounded-full transition-transform hover:scale-110"
            style={{ backgroundColor: "#28c840", boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.16)" }}
          />
        </div>
      ) : (
        <div
          aria-label="窗口控制"
          className={cn(
            "flex items-center gap-0.5 fixed right-2.5 z-40 select-none",
            hasWindowsMenuStrip ? "top-1" : "top-2",
          )}
        >
          <button
            type="button"
            title="最小化"
            aria-label="最小化窗口"
            onClick={() => void desktopBridge.window.minimize()}
            className="h-7 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="最大化 / 还原"
            aria-label="切换最大化"
            onClick={() => void desktopBridge.window.toggleMaximize()}
            className="h-7 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            title={closeLabel}
            aria-label={closeLabel}
            onClick={() => void desktopBridge.window.close()}
            className="h-7 w-8 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--danger)] hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
