import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, BarChart3, Minimize2, PanelLeft, Plus, Search, Settings } from "lucide-react";
import { originHref, type ReadingOrigin } from "../lib/readerViews";
import { AppMenuBar } from "../components/desktop/AppMenuBar";
import { DesktopContextMenu } from "../components/desktop/DesktopContextMenu";
import { PageHeaderRegistrationContext } from "../components/desktop/DesktopPageHeader";
import { DesktopSidebar } from "../components/desktop/DesktopSidebar";
import { FloatingWindowControls } from "../components/desktop/FloatingWindowControls";
import { AssociativeGlyph, type AssociativeGlyphKind } from "../components/ui/AssociativeGlyphs";
import { BrandMark } from "../components/ui/BrandMark";
import { ThemeToggleIcon } from "../components/ui/ThemeToggleIcon";
import { Toaster } from "../components/ui/Toaster";
import { cn } from "../lib/cn";
import {
  desktopBridge,
  isDetachedWindow,
  isMacPlatform,
  isTauriDesktop,
} from "../lib/desktopBridge";
import { createPrepareCloseHandler, flushAllPendingWrites } from "../lib/flushRegistry";
import { useLibraryOverviewQuery } from "../api/queries";
import { LAST_ROUTE_KEY, shouldPersistLastRoute } from "../lib/lastRoute";
import { useUiStore } from "../stores/uiStore";
import {
  CHORD_PREFIX,
  dispatchKeyboardCommand,
  findChordCommand,
  isTypingTarget,
  runCommand,
  runCommandById,
  subscribeMenuCommandEvents,
  type CommandContext,
} from "./commands";
import { TaskTray } from "./TaskTray";
import { ServiceStatusBanner } from "./ServiceStatusBanner";
import { useLearningTime } from "./useLearningTime";
import { useOpenFiles } from "./useOpenFiles";

const CommandPalette = lazy(() =>
  import("./CommandPalette").then((module) => ({ default: module.CommandPalette })),
);
const ShortcutSheet = lazy(() =>
  import("./ShortcutSheet").then((module) => ({ default: module.ShortcutSheet })),
);
const FirstRunTour = lazy(() =>
  import("./FirstRunTour").then((module) => ({ default: module.FirstRunTour })),
);
const GlassDropTray = lazy(() =>
  import("../components/tactile/GlassDropTray").then((module) => ({ default: module.GlassDropTray })),
);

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

const MAIN_WINDOW_HUB_ROUTES = new Set([
  "/",
  "/sources",
  "/notes",
  "/ask",
  "/knowledge",
  "/galaxy",
  "/search",
  "/report",
  "/trash",
  "/settings",
]);

function shouldHandOffToMainWindow(path: string): boolean {
  const pathname = path.split(/[?#]/, 1)[0] || "/";
  return MAIN_WINDOW_HUB_ROUTES.has(pathname);
}

/**
 * Frameless Native Desktop Shell (minimalist content-first desktop aesthetic):
 * - Zero browser tab strip, zero bottom IDE status bar.
 * - Full-height translucent left sidebar + pure open canvas + floating native window controls.
 * - Detached focus windows omit global sidebar/menu chrome and hand off global routes to main window.
 */
export function AppShell({
  children,
  importModal,
}: {
  children: ReactNode;
  importModal?: ReactNode;
}) {
  const detached = isDetachedWindow();
  const zenMode = useUiStore((s) => s.zenMode);
  const setZenMode = useUiStore((s) => s.setZenMode);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const syncSystemTheme = useUiStore((s) => s.syncSystemTheme);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const commandOpen = useUiStore((s) => s.commandOpen);
  const shortcutSheetOpen = useUiStore((s) => s.shortcutSheetOpen);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const importOpen = useUiStore((s) => s.importOpen);
  const onboardingOpen = useUiStore((s) => s.onboardingOpen);
  const setOnboardingOpen = useUiStore((s) => s.setOnboardingOpen);
  const droppedFiles = useUiStore((s) => s.droppedFiles);
  const setDroppedFiles = useUiStore((s) => s.setDroppedFiles);
  const hydrateCloseAction = useUiStore((s) => s.hydrateCloseAction);
  const { data: libraryOverview } = useLibraryOverviewQuery();
  const onboardingCheckedRef = useRef(false);

  useEffect(() => {
    if (detached || onboardingCheckedRef.current || !libraryOverview) return;
    onboardingCheckedRef.current = true;
    let alreadyOnboarded = false;
    try {
      alreadyOnboarded = window.localStorage.getItem("nexus-v2:onboarded") === "1";
    } catch {
      alreadyOnboarded = false;
    }
    if (libraryOverview.sources === 0 && libraryOverview.notes === 0 && !alreadyOnboarded) {
      setOnboardingOpen(true);
    }
  }, [detached, libraryOverview, setOnboardingOpen]);

  const location = useLocation();
  const navigate = useNavigate();
  const origin = (location.state as { readerOrigin?: ReadingOrigin } | null)?.readerOrigin;

  const [windowDragging, setWindowDragging] = useState(false);
  const [pageHeaderCount, setPageHeaderCount] = useState(0);
  const dragDepthRef = useRef(0);
  const gChordTimerRef = useRef<number | null>(null);
  const gChordActiveRef = useRef(false);

  const registerPageHeader = useCallback(() => {
    setPageHeaderCount((count) => count + 1);
    return () => {
      setPageHeaderCount((count) => Math.max(0, count - 1));
    };
  }, []);

  const commandNavigate = useCallback(
    (path: string) => {
      if (detached && shouldHandOffToMainWindow(path)) {
        const safeRoute = path.split("#", 1)[0] || "/";
        void desktopBridge.window.focusMainWindow(safeRoute).then((focused) => {
          if (!focused) navigate(path);
        });
        return;
      }
      navigate(path);
    },
    [detached, navigate],
  );

  const commandContext = useMemo<CommandContext>(
    () => ({ navigate: commandNavigate, pathname: location.pathname }),
    [commandNavigate, location.pathname],
  );

  // Hold latest router/command handles in refs so native Tauri listeners and global
  // key handlers remain stably bound across HashRouter route transitions.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const commandContextRef = useRef(commandContext);
  commandContextRef.current = commandContext;

  useLearningTime();
  useOpenFiles();

  useEffect(() => {
    void desktopBridge.app
      .getPreferences()
      .then((prefs) => hydrateCloseAction(prefs.closeAction))
      .catch((err) => {
        console.debug("[KnowNexus][shell] getPreferences unavailable", err);
      });
  }, [hydrateCloseAction]);

  useEffect(() => {
    const unlistenClose = desktopBridge.window.onPrepareClose(
      createPrepareCloseHandler(
        async () => {
          const { hasActiveAskRun } = await import("../stores/askSessionStore");
          if (!hasActiveAskRun()) {
            const { ok } = await flushAllPendingWrites(1800);
            if (!hasActiveAskRun()) return ok;
          }
          useUiStore.getState().pushToast({
            kind: "info", title: "伴读任务仍在执行或同步，请等待完成或停止任务后再关闭窗口",
          });
          return false;
        },
        desktopBridge.window.confirmCloseReady,
      ),
    );

    const onWebExit = () => {
      void flushAllPendingWrites(1200);
    };
    window.addEventListener("pagehide", onWebExit);
    window.addEventListener("beforeunload", onWebExit);
    return () => {
      unlistenClose();
      window.removeEventListener("pagehide", onWebExit);
      window.removeEventListener("beforeunload", onWebExit);
    };
  }, []);

  useEffect(() => {
    if (detached) return;
    return desktopBridge.window.onNavigate((path) => navigateRef.current(path));
  }, [detached]);

  useEffect(() => {
    const route = `${location.pathname}${location.search}`;
    if (!shouldPersistLastRoute(route, detached)) return;
    try {
      window.localStorage.setItem(LAST_ROUTE_KEY, route);
    } catch {
      // Restricted storage: last-route restoration is optional.
    }
  }, [location.pathname, location.search, detached]);

  const isWorkspaceRoute =
    location.pathname.startsWith("/sources/") || location.pathname === "/ask";

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const handler = () => syncSystemTheme();
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [syncSystemTheme]);

  useEffect(() => {
    return subscribeMenuCommandEvents((commandId) => {
      runCommandById(commandId, commandContextRef.current);
    });
  }, []);

  useEffect(() => {
    const clearChord = () => {
      gChordActiveRef.current = false;
      if (gChordTimerRef.current) {
        window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const ctx = commandContextRef.current;

      // `g` 和弦：只有无修饰键、非输入焦点时才匹配第二段按键。
      if (gChordActiveRef.current) {
        const plainKey = !event.ctrlKey && !event.metaKey && !event.altKey;
        const chordCommand = findChordCommand(event.key);
        if (chordCommand && plainKey && !isTypingTarget(event.target)) {
          event.preventDefault();
          clearChord();
          runCommand(chordCommand, ctx);
          return;
        }
        clearChord();
      }

      // 专注模式下按 Escape 快速退出（无弹窗/命令面板遮挡时生效）
      if (event.key === "Escape" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const uiState = useUiStore.getState();
        if (
          uiState.zenMode &&
          !uiState.commandOpen &&
          !uiState.shortcutSheetOpen &&
          !uiState.importOpen &&
          !document.querySelector('[role="dialog"]')
        ) {
          uiState.setZenMode(false);
          return;
        }
      }

      // 命令中枢：菜单、快捷键与后续命令面板共享同一份 COMMANDS 定义。
      if (dispatchKeyboardCommand(event, ctx)) return;

      if (isTypingTarget(event.target)) return;

      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          navigateRef.current(-1);
          return;
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          navigateRef.current(1);
          return;
        }
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key.toLowerCase() === CHORD_PREFIX) {
        gChordActiveRef.current = true;
        gChordTimerRef.current = window.setTimeout(clearChord, 900);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearChord();
    };
  }, []);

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
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) {
      setDroppedFiles(files);
      setImportOpen(true);
    }
  };

  const isNavActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/sources") {
      return location.pathname === "/sources" || location.pathname.startsWith("/sources/");
    }
    if (to === "/notes") return location.pathname === "/notes";
    if (to === "/ask") return location.pathname === "/ask";
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const hideChrome = detached || zenMode;
  const hasWindowsMenuStrip = isTauriDesktop() && !isMacPlatform() && !hideChrome;

  return (
    <div
      className="h-full w-full flex flex-col bg-[var(--bg-app)] text-[var(--ink-primary)] overflow-hidden"
      onDragEnter={handleShellDragEnter}
      onDragOver={handleShellDragOver}
      onDragLeave={handleShellDragLeave}
      onDrop={handleShellDrop}
    >
      {/* Windows / Linux Tauri Outermost 36px Frameless Menu & Drag Strip */}
      {!hideChrome ? <AppMenuBar /> : null}

      <div
        className={cn(
          "flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden",
          !hideChrome &&
            (hasWindowsMenuStrip ? "md:px-2.5 md:pb-2.5 md:gap-2.5" : "md:p-2.5 md:gap-2.5"),
        )}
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

        {/* Main Concentric Paper Workspace Stage */}
        <div
          className={cn(
            "flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden",
            !hideChrome && "v2-tahoe-canvas md:rounded-3xl",
          )}
        >
          <FloatingWindowControls />
          <TaskTray />

          <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-surface)]">
            {origin ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 self-start shrink-0 mx-4 mt-1 px-2 h-7 rounded-lg text-xs text-[var(--accent)] hover:bg-[var(--bg-hover)]"
                onClick={() => {
                  if (document.querySelector("[data-reader-editing]")) {
                    useUiStore.getState().pushToast({ kind: "info", title: "请先保存或取消正文编辑，再返回" });
                    return;
                  }
                  navigate(originHref(origin), { replace: true, state: { restoreReader: origin } });
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {origin.left ? "返回原阅读位置" : "返回原问答"}
              </button>
            ) : null}
            <PageHeaderRegistrationContext.Provider value={registerPageHeader}>
              {children}
            </PageHeaderRegistrationContext.Provider>
          </main>

          {/* Global Floating Exit Focus Mode Pill (workspace routes render their own reader zen pill) */}
          {zenMode && !detached && !isWorkspaceRoute ? (
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className="v2-glass-surface v2-pressable v2-pop-in fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              退出专注模式 (Esc)
            </button>
          ) : null}

          {/* Restrained fallback indicator for detached windows whose page has no DesktopPageHeader yet */}
          {detached && pageHeaderCount === 0 ? (
            <button
              type="button"
              onClick={() => {
                void desktopBridge.window.focusMainWindow(`${location.pathname}${location.search}`);
              }}
              title="在主窗口中打开当前页面"
              style={{
                right: "calc(var(--win-controls-inset-right, 0px) + 10px)",
                top: 8,
              }}
              className="v2-glass-bar fixed z-40 h-7 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors v2-pressable"
            >
              <PanelLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>回到主窗口</span>
            </button>
          ) : null}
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
      </div>

      {/* Global Window Drag-and-Drop Overlay (Lazy Frosted 3D Glass Drop Tray) */}
      {windowDragging ? (
        <Suspense fallback={null}>
          <GlassDropTray />
        </Suspense>
      ) : null}

      {importOpen || droppedFiles.length > 0 ? (
        <Suspense fallback={null}>{importModal}</Suspense>
      ) : null}
      {commandOpen ? (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      ) : null}
      {shortcutSheetOpen ? (
        <Suspense fallback={null}>
          <ShortcutSheet />
        </Suspense>
      ) : null}
      {onboardingOpen ? (
        <Suspense fallback={null}>
          <FirstRunTour />
        </Suspense>
      ) : null}
      <Toaster />
      <ServiceStatusBanner />
      <DesktopContextMenu />
    </div>
  );
}
