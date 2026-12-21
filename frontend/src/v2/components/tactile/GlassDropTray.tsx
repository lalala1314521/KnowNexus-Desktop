import { FolderInput } from "lucide-react";
import "./tactile-optical.css";

/**
 * Tactile 3D opening translucent glass folder chamber displayed when dragging local
 * files or folders onto the desktop window (`AppShell`). Lazy-loaded only while dragging.
 */
export function GlassDropTray() {
  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-50 bg-[var(--bg-surface)]/72 v2-backdrop-blur flex items-center justify-center p-6 pointer-events-none"
    >
      <div className="v2-spotlight-enter flex flex-col items-center text-center gap-5 max-w-md px-10 py-9 rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/86 shadow-2xl">
        <div
          className="kn-folder-card pointer-events-none"
          data-variant="space"
          data-size="lg"
          data-drop-target="true"
          style={{ "--tone": "#3b82f6" } as React.CSSProperties}
        >
          <span className="kn-folder-body" aria-hidden="true">
            <span className="kn-folder-back" />
            <span className="kn-folder-paper one">
              <span
                className="kn-folder-paper-chip"
                style={{ backgroundColor: "#1c9c6c20", color: "#1c9c6c" }}
              >
                MD
              </span>
              <span className="kn-folder-paper-lines">
                <span style={{ width: "86%" }} />
                <span style={{ width: "68%" }} />
              </span>
            </span>
            <span className="kn-folder-paper two">
              <span
                className="kn-folder-paper-chip"
                style={{ backgroundColor: "#cf4b3f", color: "#ffffff" }}
              >
                PDF
              </span>
              <span className="kn-folder-paper-title">松开即可收入资料库</span>
            </span>
            <span className="kn-folder-flap">
              <FolderInput className="kn-folder-glyph" strokeWidth={1.65} />
            </span>
          </span>
        </div>

        <div className="space-y-1.5">
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            松开以放入本地资料或文件夹
          </p>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            支持 PDF、DOCX、Markdown、TXT、HTML、Notebook 与代码文件；整夹导入自动归集为玻璃目录。
          </p>
        </div>
      </div>
    </div>
  );
}
