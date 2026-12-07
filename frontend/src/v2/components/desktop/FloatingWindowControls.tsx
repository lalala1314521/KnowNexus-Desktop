import { useEffect } from "react";
import { Minus, Square, X } from "lucide-react";
import {
  desktopBridge,
  isDetachedWindow,
  isMacPlatform,
  isTauriDesktop,
} from "../../lib/desktopBridge";
import { useUiStore } from "../../stores/uiStore";

/**
 * Seamless borderless desktop window controls floating directly over the canvas
 * (minimalist borderless desktop aesthetic — zero heavy browser titlebar).
 * Renders native-feeling macOS traffic lights on top-left and Windows 11 captions on top-right,
 * and maintains global CSS safe-area inset variables (`--win-controls-inset-left` / `-right`).
 */
export function FloatingWindowControls() {
  const inTauri = isTauriDesktop();
  const isMac = isMacPlatform();
  const detached = isDetachedWindow();
  const closeAction = useUiStore((s) => s.closeAction);
  const zenMode = useUiStore((s) => s.zenMode);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const rootStyle = document.documentElement.style;
    if (!inTauri) {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    } else if (isMac) {
      rootStyle.setProperty("--win-controls-inset-left", zenMode || detached ? "80px" : "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    } else {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", "132px");
    }
    return () => {
      rootStyle.setProperty("--win-controls-inset-left", "0px");
      rootStyle.setProperty("--win-controls-inset-right", "0px");
    };
  }, [inTauri, isMac, zenMode, detached]);

  if (!inTauri) return null;

  const closeLabel = detached
    ? "关闭独立窗口"
    : closeAction === "tray"
      ? "隐藏到系统托盘"
      : "关闭并退出 KnowNexus";

  return (
    <>
      {/* Subtle invisible top-edge drag strip so frameless window can be dragged from anywhere at top */}
      <div
        data-tauri-drag-region=""
        onDoubleClick={() => void desktopBridge.window.toggleMaximize()}
        className="block fixed top-0 z-30 pointer-events-auto"
        style={{ height: 6, left: isMac ? 80 : 0, right: isMac ? 0 : 120 }}
      />

      {isMac ? (
        <div
          aria-label="窗口控制"
          className="flex items-center gap-2 fixed top-3 left-3.5 z-40 select-none"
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
          className="flex items-center gap-0.5 fixed top-2 right-2.5 z-40 select-none"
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
