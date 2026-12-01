import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { AppShell } from "./AppShell";
import { ImportDialog } from "../features/library/ImportDialog";
import { useUiStore } from "../stores/uiStore";
import { EmptyState } from "../components/ui/EmptyState";
import { Button } from "../components/ui/Button";

const HomePage = lazy(() => import("../features/home/HomePage"));
const LibraryPage = lazy(() => import("../features/library/LibraryPage"));
const NotesStudioPage = lazy(() => import("../features/notes/NotesStudioPage"));
const WorkspacePage = lazy(() => import("../features/workspace/WorkspacePage"));
const KnowledgePage = lazy(() => import("../features/knowledge/KnowledgePage"));
const GalaxyPage = lazy(() => import("../features/galaxy/GalaxyPage"));
// Kept as an unadvertised lazy fallback route for legacy bookmarks (0 first-load KB).
const ReviewPage = lazy(() => import("../features/review/ReviewPage"));
const ReportPage = lazy(() => import("../features/report/ReportPage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));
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

export function V2App() {
  return (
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
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/sources" element={<LibraryPage />} />
                  <Route path="/notes" element={<NotesStudioPage />} />
                  <Route path="/sources/:sourceId" element={<WorkspacePage mode="source" />} />
                  <Route path="/ask" element={<WorkspacePage mode="ask" />} />
                  <Route path="/knowledge" element={<KnowledgePage />} />
                  <Route path="/galaxy" element={<GalaxyPage />} />
                  <Route path="/review" element={<ReviewPage />} />
                  <Route path="/report" element={<ReportPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/materials" element={<MaterialsRedirect />} />
                  <Route path="*" element={<NotFoundView />} />
                </Routes>
              </Suspense>
            </AppShell>
          }
        />
      </Routes>
    </QueryClientProvider>
  );
}
