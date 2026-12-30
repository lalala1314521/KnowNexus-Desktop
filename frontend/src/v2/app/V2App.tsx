import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { AppShell } from "./AppShell";
import { desktopBridge } from "../lib/desktopBridge";
import { refreshGalaxyViews } from "../lib/galaxySync";
import { ErrorBoundary } from "../components/desktop/ErrorBoundary";
import { normalizeLegacyLocation } from "../lib/navigation";
import { useUiStore } from "../stores/uiStore";
import { EmptyState } from "../components/ui/EmptyState";
import { Button } from "../components/ui/Button";

const ImportDialog = lazy(() =>
  import("../features/library/ImportDialog").then((mod) => ({ default: mod.ImportDialog })),
);

const HomePage = lazy(() => import("../features/home/HomePage"));
const SearchPage = lazy(() => import("../features/search/SearchPage"));
const LibraryPage = lazy(() => import("../features/library/LibraryPage"));
const NotesStudioPage = lazy(() => import("../features/notes/NotesStudioPage"));
const WorkspacePage = lazy(() => import("../features/workspace/WorkspacePage"));
const KnowledgePage = lazy(() => import("../features/knowledge/KnowledgePage"));
const GalaxyPage = lazy(() => import("../features/galaxy/GalaxyPage"));
const ReportPage = lazy(() => import("../features/report/ReportPage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));
const TrashPage = lazy(() => import("../features/trash/TrashPage"));
const QuickCapturePage = lazy(() => import("../features/capture/QuickCapturePage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex-1 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
      正在展开工作区…
    </div>
  );
}

/** Legacy `/materials` deep link redirects cleanly to Library and opens ImportDialog. */
function MaterialsRedirect() {
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  useEffect(() => {
    setImportOpen(true);
  }, [setImportOpen]);
  return <Navigate to="/sources" replace />;
}

function NotFoundView() {
  const navigate = useNavigate();
  return (
    <div className="flex-1 flex items-center justify-center">
      <EmptyState
        title="未找到对应工作区页面"
        description="你可以回到探索首页，或直接打开资料与笔记库。"
        action={
          <>
            <Button variant="primary" size="sm" onClick={() => navigate("/")}>
              回到探索首页
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/sources")}>
              打开资料与笔记
            </Button>
          </>
        }
      />
    </div>
  );
}

/** Normalizes legacy deep-link routes (e.g. `/sources?space=notes`, `?node=`) into canonical paths. */
function LegacyRouteNormalizer() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const normalized = normalizeLegacyLocation(location.pathname, location.search);
    if (normalized && normalized !== `${location.pathname}${location.search}`) {
      navigate(normalized, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  return null;
}

export function V2App() {
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    void import("../stores/askSessionStore").then(({ watchAgentReceipts, useAskSessionStore }) => {
      if (disposed) return;
      stop = watchAgentReceipts(async ({ threadId, receipts }) => {
        const { reconcileAgentReceipts } = await import("../features/workspace/useActionHistory");
        await reconcileAgentReceipts(threadId, receipts, {
          onHistory: (items) => useAskSessionStore.getState().syncTurnReceiptsFromHistory(threadId, items),
          onMembershipChange: () => {
            for (const key of ["sources", "libraryOverview", "askScopePreview", "graphs", "search"]) {
              void queryClient.invalidateQueries({ queryKey: [key] });
            }
          },
        });
      });
    });
    return () => { disposed = true; stop?.(); };
  }, []);
  useEffect(() => desktopBridge.window.onStateSync(({ domain, entityId }) => {
    if (domain === "galaxy") {
      void refreshGalaxyViews(queryClient).catch(() => {
        // Active queries expose their own read errors. Do not send a new event.
      });
      return;
    }
    if (domain === "spaces" || domain === "notes" || domain === "boards") {
      for (const key of ["sources", "libraryOverview", "askScopePreview", "graphs", "search"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      return;
    }
    if (domain !== "sources" && domain !== "all") return;
    for (const key of ["sources", "libraryOverview", "askScopePreview", "search", "graphs", "graph", "galaxy", "conceptDetail"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    for (const key of ["source", "sourceIndex", "relatedSources"]) {
      void queryClient.invalidateQueries({ queryKey: domain === "sources" && entityId ? [key, entityId] : [key] });
    }
  }), []);
  const location = useLocation();
  return (
    <ErrorBoundary variant="app" title="界面渲染遇到意外异常">
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route
            path="/quick-capture"
            element={
              <Suspense fallback={<RouteFallback />}>
                <QuickCapturePage />
              </Suspense>
            }
          />
          <Route
            path="/*"
            element={
              <AppShell importModal={<ImportDialog />}>
                <LegacyRouteNormalizer />
                <ErrorBoundary variant="panel" resetKey={location.pathname}>
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/sources" element={<LibraryPage />} />
                      <Route path="/notes" element={<NotesStudioPage />} />
                      <Route path="/sources/:sourceId" element={<WorkspacePage mode="source" />} />
                      <Route path="/ask" element={<WorkspacePage mode="ask" />} />
                      <Route path="/knowledge" element={<KnowledgePage />} />
                      <Route path="/galaxy" element={<GalaxyPage />} />
                      <Route path="/report" element={<ReportPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/trash" element={<TrashPage />} />
                      <Route path="/materials" element={<MaterialsRedirect />} />
                      <Route path="*" element={<NotFoundView />} />
                    </Routes>
                  </Suspense>
                </ErrorBoundary>
              </AppShell>
            }
          />
        </Routes>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
