import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, FileUp, Plus, Search, Settings } from "lucide-react";
import { DesktopContextMenu } from "../components/desktop/DesktopContextMenu";
import { DesktopSidebar } from "../components/desktop/DesktopSidebar";
import { FloatingWindowControls } from "../components/desktop/FloatingWindowControls";
import { AssociativeGlyph, type AssociativeGlyphKind } from "../components/ui/AssociativeGlyphs";
import { BrandMark } from "../components/ui/BrandMark";
import { ThemeToggleIcon } from "../components/ui/ThemeToggleIcon";
import { Toaster } from "../components/ui/Toaster";
import { cn } from "../lib/cn";
import { useUiStore } from "../stores/uiStore";
import { CommandPalette } from "./CommandPalette";
import { ShortcutSheet } from "./ShortcutSheet";
import { TaskTray } from "./TaskTray";
import { useLearningTime } from "./useLearningTime";

const MOBILE_NAV_ITEMS: Array<{
  to: string;
  shortLabel: string;
  glyph: AssociativeGlyphKind;
}> = [
  { to: "/", shortLabel: "探索", glyph: "explore" },
  { to: "/sources", shortLabel: "书架", glyph: "library" },
  { to: "/notes", shortLabel: "笔记", glyph: "notes" },
  { to: "/knowledge", shortLabel: "线索网", glyph: "board" },
  { to: "/ask", shortLabel: "伴读", glyph: "reader" },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

/**
 * Frameless Native Desktop Shell (Things 3 / Bear / Craft / Heptabase aesthetic):
 * - Zero browser tab strip, zero bottom IDE status bar.
 * - Full-height translucent left sidebar + pure open canvas + floating native window controls.
 */
export function AppShell({
  children,
  importModal,
}: {
  children: ReactNode;
  importModal?: ReactNode;
}) {
  const zenMode = useUiStore((s) => s.zenMode);
  const setZenMode = useUiStore((s) => s.setZenMode);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const syncSystemTheme = useUiStore((s) => s.syncSystemTheme);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const setShortcutSheetOpen = useUiStore((s) => s.setShortcutSheetOpen);
  const shortcutSheetOpen = useUiStore((s) => s.shortcutSheetOpen);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const importOpen = useUiStore((s) => s.importOpen);
  const setDroppedFile = useUiStore((s) => s.setDroppedFile);

  const location = useLocation();
  const navigate = useNavigate();

  const [windowDragging, setWindowDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const gChordTimerRef = useRef<number | null>(null);
  const gChordActiveRef = useRef(false);

  useLearningTime();

  const isWorkspaceRoute =
    location.pathname.startsWith("/sources/") || location.pathname === "/ask";
  useEffect(() => {
    if (!isWorkspaceRoute && zenMode) {
      setZenMode(false);
    }
  }, [isWorkspaceRoute, zenMode, setZenMode]);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const handler = () => syncSystemTheme();
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [syncSystemTheme]);

  useEffect(() => {
    const clearChord = () => {
      gChordActiveRef.current = false;
      if (gChordTimerRef.current) {
        window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key;
      const lower = key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && lower === "k") {
        event.preventDefault();
        clearChord();
        setCommandOpen(true);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && lower === "u") {
        event.preventDefault();
        clearChord();
        setImportOpen(true);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && key === "\\") {
        event.preventDefault();
        clearChord();
        toggleSidebar();
        return;
      }
      if (key === "Escape" && zenMode) {
        setZenMode(false);
        return;
      }

      if (isTypingTarget(event.target)) {
        return;
      }

      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (key === "ArrowLeft") {
          event.preventDefault();
          navigate(-1);
          return;
        }
        if (key === "ArrowRight") {
          event.preventDefault();
          navigate(1);
          return;
        }
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (gChordActiveRef.current) {
        clearChord();
        const routeMap: Record<string, string> = {
          h: "/",
          l: "/sources",
          n: "/notes",
          a: "/ask",
          k: "/knowledge",
          g: "/galaxy",
          p: "/report",
          s: "/settings",
        };
        const dest = routeMap[lower];
        if (dest) {
          event.preventDefault();
          navigate(dest);
        }
        return;
      }

      if (lower === "g") {
        gChordActiveRef.current = true;
        gChordTimerRef.current = window.setTimeout(clearChord, 900);
        return;
      }
      if (key === "?") {
        event.preventDefault();
        setShortcutSheetOpen(!shortcutSheetOpen);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearChord();
    };
  }, [
    navigate,
    setCommandOpen,
    setImportOpen,
    setShortcutSheetOpen,
    shortcutSheetOpen,
    zenMode,
    setZenMode,
    toggleSidebar,
  ]);

  const handleShellDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (importOpen || !event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setWindowDragging(true);
  };

  const handleShellDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (importOpen || !event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleShellDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!windowDragging) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setWindowDragging(false);
    }
  };

  const handleShellDrop = (event: DragEvent<HTMLDivElement>) => {
    if (importOpen || !event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setWindowDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      setDroppedFile(file);
      setImportOpen(true);
    }
  };

  const isNavActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/sources") return location.pathname === "/sources";
    if (to === "/notes") return location.pathname === "/notes";
    if (to === "/ask") {
      return location.pathname === "/ask" || location.pathname.startsWith("/sources/");
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const hideChrome = zenMode && isWorkspaceRoute;

  return (
    <div
      className="h-full w-full flex flex-col md:flex-row bg-[var(--bg-surface)] text-[var(--ink-primary)] overflow-hidden"
      onDragEnter={handleShellDragEnter}
      onDragOver={handleShellDragOver}
      onDragLeave={handleShellDragLeave}
      onDrop={handleShellDrop}
    >
      {/* Desktop Seamless Left Sidebar */}
      {!hideChrome ? <DesktopSidebar /> : null}

      {/* Mobile Compact Header (< md only) */}
      {!hideChrome ? (
        <header className="md:hidden h-12 px-3 flex items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-app)] shrink-0">
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <BrandMark className="h-6 w-6 shrink-0" />
            <span className="text-sm font-semibold tracking-tight truncate">脉络</span>
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="全局搜索"
              className="h-8 w-8 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              aria-label="放入资料"
              className="h-8 w-8 inline-flex items-center justify-center rounded-full bg-[var(--ink-primary)] text-[var(--bg-surface)]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <Link
              to="/report"
              aria-label="统计"
              className="h-8 w-8 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)]"
            >
              <BarChart3 className="h-4 w-4" />
            </Link>
            <Link
              to="/settings"
              aria-label="设置"
              className="h-8 w-8 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)]"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换主题"
              className="h-8 w-8 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)]"
            >
              <ThemeToggleIcon dark={resolvedTheme === "dark"} />
            </button>
          </div>
        </header>
      ) : null}

      {/* Main Seamless Open Canvas */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden">
        <FloatingWindowControls />
        <TaskTray />

        <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-surface)]">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation (< md only) */}
      {!hideChrome ? (
        <nav
          aria-label="移动端底部导航"
          className="md:hidden h-14 px-2 border-t border-[var(--border-default)] bg-[var(--bg-app)] grid grid-cols-5 items-center shrink-0"
        >
          {MOBILE_NAV_ITEMS.map((item) => {
            const active = isNavActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-xs transition-colors",
                  active ? "text-[var(--accent)] font-medium" : "text-[var(--ink-muted)]",
                )}
              >
                <AssociativeGlyph kind={item.glyph} active={active} />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </nav>
      ) : null}

      {/* Global Window Drag-and-Drop Overlay */}
      {windowDragging ? (
        <div
          aria-live="polite"
          className="fixed inset-0 z-50 bg-[var(--bg-surface)]/80 v2-backdrop-blur flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="v2-glass-island rounded-3xl px-10 py-8 border-2 border-dashed border-[var(--accent)] flex flex-col items-center text-center gap-3 max-w-md v2-spotlight-enter">
            <span className="h-14 w-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center">
              <FileUp className="h-7 w-7" />
            </span>
            <p className="text-lg font-semibold text-[var(--ink-primary)]">松开以放入本地资料</p>
            <p className="text-sm text-[var(--ink-secondary)]">
              支持 PDF、DOCX、Markdown、TXT、图片与音视频，直接落入本地 SQLite 与资料库。
            </p>
          </div>
        </div>
      ) : null}

      {importModal}
      <CommandPalette />
      <ShortcutSheet />
      <Toaster />
      <DesktopContextMenu />
    </div>
  );
}
