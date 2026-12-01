import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Highlighter,
  Layers,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../../api";
import type { SourceSummary } from "../../../types";
import { useGraphsQuery, useInvalidateWorkspace, useSourcesQuery } from "../../api/queries";
import { AssociativeGlyph, type AssociativeGlyphKind } from "../../components/ui/AssociativeGlyphs";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { LibraryEmptyArt } from "../../components/ui/EmptyIllustrations";
import { EmptyState } from "../../components/ui/EmptyState";
import { LibrarySkeleton } from "../../components/ui/Skeleton";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge, isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  errorMessage,
  formatShortDate,
  indexStatusLabel,
  sourceChunkCount,
  sourceTypeLabel,
} from "../../lib/format";
import { formatObjectEmbed } from "../../lib/noteSyntax";
import { matchesReadingFlow, type ReadingFlowKey } from "../../lib/studioLogic";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useDesktopTabStore } from "../../stores/desktopTabStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/library.css";
import { BookCoverCard, getBookCoverStyle } from "./BookCoverCard";
import { NotesWallView } from "./NotesWallView";

type LibrarySpaceTab = "all" | "notes" | "collections" | "serendipity";

const SPACE_TABS: Array<{ id: LibrarySpaceTab; label: string; glyph: AssociativeGlyphKind }> = [
  { id: "all", label: "全部资料", glyph: "library" },
  { id: "notes", label: "笔记工作室", glyph: "notes" },
  { id: "collections", label: "专题便签", glyph: "topic" },
  { id: "serendipity", label: "重逢漫游", glyph: "serendipity" },
];

const BASE_TYPES = ["全部", "PDF", "MD", "DOCX", "URL", "TXT"];

const READING_FLOW_TABS: ReadonlyArray<{
  key: ReadingFlowKey;
  label: string;
}> = [
  { key: "all", label: "全部" },
  { key: "inbox", label: "新收入" },
  { key: "reading", label: "精读中" },
  { key: "settled", label: "已沉淀" },
];

function indexBadgeVariant(status?: string | null): "success" | "warning" | "danger" | "neutral" {
  if (status === "ready") return "success";
  if (status === "building" || status === "pending") return "warning";
  if (status === "failed" || status === "needs_rebuild") return "danger";
  return "neutral";
}

function groupSourcesByRecency(list: SourceSummary[]): Array<{ label: string; items: SourceSummary[] }> {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekAgo = startToday - 6 * 86_400_000;
  const today: SourceSummary[] = [];
  const week: SourceSummary[] = [];
  const earlier: SourceSummary[] = [];
  for (const s of list) {
    const ts = s.captured_at ? Date.parse(s.captured_at) : NaN;
    if (Number.isFinite(ts) && ts >= startToday) today.push(s);
    else if (Number.isFinite(ts) && ts >= weekAgo) week.push(s);
    else earlier.push(s);
  }
  const groups: Array<{ label: string; items: SourceSummary[] }> = [];
  if (today.length) groups.push({ label: "今日", items: today });
  if (week.length) groups.push({ label: "近 7 天", items: week });
  if (earlier.length) groups.push({ label: "更早", items: earlier });
  return groups;
}

export default function LibraryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const includeArchived = params.get("include_archived") === "true";

  const tabParam = params.get("tab") as LibrarySpaceTab | null;
  const activeSpace: LibrarySpaceTab =
    tabParam === "all" || tabParam === "notes" || tabParam === "collections" || tabParam === "serendipity"
      ? tabParam
      : location.pathname === "/notes"
        ? "notes"
        : "all";

  const setActiveSpace = (tab: LibrarySpaceTab) => {
    const next = new URLSearchParams(params);
    if (tab === "all" || tab === "notes") next.delete("tab");
    else next.set("tab", tab);
    const basePath = tab === "notes" ? "/notes" : "/sources";
    const qs = next.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { replace: true });
  };

  const { data: sources = [], isLoading, isError, error, refetch, isFetching } = useSourcesQuery(includeArchived);
  const { data: allGraphs = [] } = useGraphsQuery(false);
  const invalidateWorkspace = useInvalidateWorkspace();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const libraryView = useUiStore((s) => s.libraryView);
  const setLibraryView = useUiStore((s) => s.setLibraryView);
  const readingProgress = useUiStore((s) => s.readingProgressBySource);
  const collections = useUiStore((s) => s.collections);
  const createCollection = useUiStore((s) => s.createCollection);
  const deleteCollection = useUiStore((s) => s.deleteCollection);
  const toggleSourceInCollection = useUiStore((s) => s.toggleSourceInCollection);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const hydrateMultipleFromServer = useAnnotationStore((s) => s.hydrateMultipleFromServer);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);

  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const tasks = useTaskStore((s) => s.tasks);
  const focusTask = useTaskStore((s) => s.focusTask);

  const hydratedKeysRef = useRef<Set<string>>(new Set());

  // Hydrate server annotations cleanly with bounded concurrency
  useEffect(() => {
    if (sources.length === 0) return;
    const existing = useAnnotationStore.getState().byDoc;
    const limit = activeSpace === "notes" || activeSpace === "serendipity" ? 24 : 12;
    const pending: Array<{ sourceId: string; versionId: string }> = [];
    for (const s of sources.slice(0, limit)) {
      if (!s.latest_version_id) continue;
      const key = `${s.id}:${s.latest_version_id}`;
      if (existing[key] || hydratedKeysRef.current.has(key)) continue;
      hydratedKeysRef.current.add(key);
      pending.push({ sourceId: s.id, versionId: s.latest_version_id });
    }
    if (pending.length > 0) {
      void hydrateMultipleFromServer(pending, 4);
    }
  }, [sources, activeSpace, hydrateMultipleFromServer]);

  const activeTaskBySource = useMemo(() => {
    const map = new Map<string, (typeof tasks)[number]>();
    for (const t of tasks) {
      if (t.sourceId && (t.status === "parsing" || t.status === "generating") && !map.has(t.sourceId)) {
        map.set(t.sourceId, t);
      }
    }
    return map;
  }, [tasks]);

  const graphCountBySource = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of allGraphs) {
      if (g.source_id) map.set(g.source_id, (map.get(g.source_id) ?? 0) + 1);
    }
    return map;
  }, [allGraphs]);

  const allAnnotations = useMemo(() => getAllAnnotations(byDoc), [byDoc]);

  const annotationCountBySource = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allAnnotations) {
      counts.set(item.sourceId, (counts.get(item.sourceId) ?? 0) + 1);
    }
    return counts;
  }, [allAnnotations]);

  const [query, setQuery] = useState("");
  const [readingFlow, setReadingFlow] = useState<ReadingFlowKey>("all");
  const [activeType, setActiveType] = useState("全部");
  const activeCollectionId = useDesktopTabStore((s) => s.activeSpaceId);
  const setActiveCollectionId = useDesktopTabStore((s) => s.setActiveSpaceId);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [studySelectMode, setStudySelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [peekId, setPeekId] = useState<string | null>(null);

  const getGraphCount = (source: SourceSummary): number =>
    typeof source.graph_count === "number" ? source.graph_count : (graphCountBySource.get(source.id) ?? 0);

  const getAnnotationCount = (sourceId: string): number => annotationCountBySource.get(sourceId) ?? 0;

  const typeFilters = useMemo(() => {
    const present = new Set(sources.map((s) => sourceTypeLabel(s.type)));
    return Array.from(new Set([...BASE_TYPES, ...present]));
  }, [sources]);

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId],
  );

  const scopedSources = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sources.filter((source) => {
      if (activeCollection && !activeCollection.sourceIds.includes(source.id)) return false;
      const t = sourceTypeLabel(source.type);
      if (activeType !== "全部" && t !== activeType) return false;
      if (!needle) return true;
      return [source.title, source.source_name, source.summary, t]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [sources, query, activeType, activeCollection]);

  const flowCounts = useMemo<Record<ReadingFlowKey, number>>(() => {
    const counts: Record<ReadingFlowKey, number> = {
      all: scopedSources.length,
      inbox: 0,
      reading: 0,
      settled: 0,
    };
    for (const source of scopedSources) {
      const readPct = readingProgress[source.id] ?? 0;
      const gCount = getGraphCount(source);
      const aCount = annotationCountBySource.get(source.id) ?? 0;
      if (matchesReadingFlow("inbox", readPct, gCount, aCount)) counts.inbox += 1;
      if (matchesReadingFlow("reading", readPct, gCount, aCount)) counts.reading += 1;
      if (matchesReadingFlow("settled", readPct, gCount, aCount)) counts.settled += 1;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedSources, readingProgress, graphCountBySource, annotationCountBySource]);

  const filtered = useMemo(() => {
    if (readingFlow === "all") return scopedSources;
    return scopedSources.filter((source) =>
      matchesReadingFlow(
        readingFlow,
        readingProgress[source.id] ?? 0,
        getGraphCount(source),
        annotationCountBySource.get(source.id) ?? 0,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedSources, readingFlow, readingProgress, graphCountBySource, annotationCountBySource]);

  const groupedFiltered = useMemo(() => groupSourcesByRecency(filtered), [filtered]);
  const peekSource = useMemo(
    () => filtered.find((s) => s.id === peekId) ?? filtered[0] ?? null,
    [filtered, peekId],
  );
  const peekGraphs = useMemo(
    () => (peekSource ? allGraphs.filter((g) => g.source_id === peekSource.id) : []),
    [allGraphs, peekSource],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const sourceWorkspacePath = (source: SourceSummary): string => {
    const target = new URLSearchParams();
    if (source.latest_version_id) target.set("version_id", source.latest_version_id);
    if (source.archived_at) target.set("archived", "1");
    const suffix = target.toString() ? `?${target.toString()}` : "";
    return `/sources/${encodeURIComponent(source.id)}${suffix}`;
  };

  const openWorkspace = (source: SourceSummary) => {
    navigate(sourceWorkspacePath(source));
  };

  const openDetachedSource = (source: SourceSummary, title: string) => {
    void desktopBridge.window.openDetached(sourceWorkspacePath(source), title).then((ok) => {
      pushToast(
        ok
          ? { kind: "info", title: `已在独立窗口打开「${title}」` }
          : { kind: "error", title: `无法拆出独立窗口「${title}」` },
      );
    });
  };

  const handleRevealSourceFile = async (source: SourceSummary) => {
    try {
      const info = await api.systemSourceObjectPath(source.id);
      if (!info.path) {
        pushToast({ kind: "info", title: "该资料未保存本地原件（可能为纯文本或网页）" });
        return;
      }
      const ok = await desktopBridge.fs.revealInFileManager(info.path);
      if (!ok) {
        pushToast({ kind: "error", title: "未能打开系统文件管理器" });
      }
    } catch (err) {
      pushToast({ kind: "error", title: "无法定位本地原件", description: errorMessage(err) });
    }
  };

  const openSourceContextMenu = (
    e: React.MouseEvent,
    source: SourceSummary,
    title: string,
    isArchived: boolean,
  ) => {
    e.preventDefault();
    const spaceItems = collections.slice(0, 6).map((col) => {
      const inCol = col.sourceIds.includes(source.id);
      return {
        id: `space-${col.id}`,
        label: inCol ? `移出空间「${col.name}」` : `加入空间「${col.name}」`,
        onSelect: () => toggleSourceInCollection(col.id, source.id),
      };
    });
    openContextMenu(
      e.clientX,
      e.clientY,
      [
        {
          id: "open",
          label: "打开阅读与伴读",
          onSelect: () => openWorkspace(source),
        },
        {
          id: "detach",
          label: "拆出为独立桌面窗口",
          onSelect: () => openDetachedSource(source, title),
        },
        {
          id: "copy-wikilink",
          label: "复制 [[资料双链]]",
          onSelect: () => {
            void copyPlainText(formatObjectEmbed("source", source.id, title));
            pushToast({ kind: "success", title: "已复制 [[资料双链]]，可直接粘贴到笔记" });
          },
        },
        ...(isTauriDesktop()
          ? [
              {
                id: "reveal-file",
                label: "在资源管理器中定位原件",
                onSelect: () => void handleRevealSourceFile(source),
              },
            ]
          : []),
        {
          id: "gen-graph",
          label: "生成线索脉络",
          onSelect: () => void handleGenerateGraph(source),
        },
        ...(spaceItems.length > 0 ? [{ id: "sep-spaces", separator: true }, ...spaceItems] : []),
        { id: "sep-archive", separator: true },
        {
          id: "archive",
          label: isArchived ? "恢复资料" : "归档资料",
          danger: !isArchived,
          onSelect: () => void handleArchiveToggle(source),
        },
      ],
      title,
    );
  };

  const askSources = (targetSources: SourceSummary[], label: string) => {
    const chosen = targetSources.filter((s) => s.latest_version_id);
    if (chosen.length === 0) {
      pushToast({ kind: "error", title: "所选资料缺少可用版本" });
      return;
    }
    if (chosen.length === 1) {
      openWorkspace(chosen[0]);
      return;
    }
    navigate("/ask", {
      state: {
        createSelectedScope: {
          sourceIds: chosen.map((s) => s.id),
          sourceVersionIds: chosen.map((s) => s.latest_version_id!),
          label,
        },
      },
    });
  };

  const handleCreateCollection = () => {
    const name = newCollectionName.trim();
    if (!name) return;
    const created = createCollection(name, undefined, selectedIds);
    setNewCollectionName("");
    setCreatingCollection(false);
    setActiveCollectionId(created.id);
    if (selectedIds.length > 0) {
      setSelectedIds([]);
      setStudySelectMode(false);
    }
    pushToast({ kind: "success", title: `已创建专题「${created.name}」` });
  };

  const handleArchiveToggle = async (source: SourceSummary) => {
    const isArchived = Boolean(source.archived_at);
    try {
      if (isArchived) {
        await api.restoreSource(source.id);
        pushToast({ kind: "success", title: `已恢复「${source.title}」` });
      } else {
        await api.archiveSource(source.id);
        setSelectedIds((prev) => prev.filter((id) => id !== source.id));
        pushToast({ kind: "info", title: `已归档「${source.title}」` });
      }
      invalidateWorkspace();
    } catch (err) {
      pushToast({ kind: "error", title: "操作失败", description: errorMessage(err) });
    }
  };

  const handleDownload = async (source: SourceSummary) => {
    if (!source.latest_version_id) return;
    try {
      const blob = await api.downloadSource(source.id, source.latest_version_id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = source.source_name || `${source.title || source.id}.bin`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (err) {
      pushToast({ kind: "error", title: "下载原件失败", description: errorMessage(err) });
    }
  };

  const handleGenerateGraph = async (source: SourceSummary) => {
    if (!source.latest_version_id) {
      pushToast({ kind: "error", title: "该资料没有可用于生成的版本" });
      return;
    }
    const taskId = `gen-${source.id}-${Date.now()}`;
    const title = source.title || source.source_name || "未命名资料";
    addTask({
      id: taskId,
      title,
      status: "generating",
      stage: "正在读取正文并提交生成…",
      progress: 10,
      sourceId: source.id,
      versionId: source.latest_version_id,
    });
    try {
      const detail = await api.sourceContent(source.id, source.latest_version_id);
      const text = detail.version.parsed_content?.trim();
      if (!text) {
        updateTask(taskId, { status: "error", error: "当前版本没有可读正文" });
        return;
      }
      const job = await api.generateAsync(text, {
        sourceId: source.id,
        sourceVersionId: source.latest_version_id,
      });
      updateTask(taskId, {
        jobId: job.id,
        status: "generating",
        stage: "正在提取概念与关系…",
        progress: 22,
      });
    } catch (err) {
      updateTask(taskId, {
        status: "error",
        error: errorMessage(err, "启动生成失败"),
      });
    }
  };

  const toggleIncludeArchived = () => {
    const next = new URLSearchParams(params);
    if (includeArchived) next.delete("include_archived");
    else next.set("include_archived", "true");
    setParams(next, { replace: true });
  };

  const renderSourceActionsMenu = (source: SourceSummary, title: string, isArchived: boolean) => {
    const chunks = sourceChunkCount(source);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`更多操作：${title}`}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => openWorkspace(source)}>
            <FileText className="h-3.5 w-3.5" />
            打开阅读与伴读
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openDetachedSource(source, title)}>
            <ExternalLink className="h-3.5 w-3.5" />
            拆出独立桌面窗口
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void handleGenerateGraph(source)}>
            <Sparkles className="h-3.5 w-3.5" />
            生成线索脉络
          </DropdownMenuItem>
          {isTauriDesktop() ? (
            <DropdownMenuItem onSelect={() => void handleRevealSourceFile(source)}>
              <FolderOpen className="h-3.5 w-3.5" />
              定位本地原件
            </DropdownMenuItem>
          ) : null}
          {source.latest_version_id ? (
            <DropdownMenuItem onSelect={() => void handleDownload(source)}>
              <Download className="h-3.5 w-3.5" />
              下载原件
            </DropdownMenuItem>
          ) : null}
          {collections.length > 0 ? (
            <>
              <DropdownMenuSeparator />
              {collections.map((col) => {
                const inCol = col.sourceIds.includes(source.id);
                return (
                  <DropdownMenuItem
                    key={col.id}
                    onSelect={() => toggleSourceInCollection(col.id, source.id)}
                  >
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: col.color }} />
                    <span className="flex-1 truncate">{col.name}</span>
                    {inCol ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : null}
                  </DropdownMenuItem>
                );
              })}
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void handleArchiveToggle(source)} danger={!isArchived}>
            {isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            {isArchived ? "恢复资料" : "归档资料"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="px-2.5 py-1.5 text-xs text-[var(--ink-muted)] tabular-nums flex items-center justify-between gap-3">
            <span>第 {source.version || 1} 版 · {chunks} 片段</span>
            <span>{indexStatusLabel(source.index_state?.status)}</span>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const notesTotal = allAnnotations.length + standaloneNotes.length;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--bg-surface)]">
      {/* Record-Sleeve Space Switcher + Clean Search Bar (safe right padding for frameless desktop captions) */}
      <header
        data-tauri-drag-region=""
        className="px-6 sm:px-8 pt-6 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0"
        style={{ paddingRight: isTauriDesktop() && !isMacPlatform() ? 132 : undefined }}
      >
        <div role="tablist" aria-label="资料与笔记空间" className="v2-sleeve-tabs overflow-x-auto">
          {SPACE_TABS.map((tab) => {
            const active = activeSpace === tab.id;
            const badgeCount =
              tab.id === "all"
                ? sources.length
                : tab.id === "notes"
                  ? notesTotal
                  : tab.id === "collections"
                    ? collections.length
                    : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active ? "true" : "false"}
                onClick={() => setActiveSpace(tab.id)}
                className="v2-sleeve-tab"
              >
                <AssociativeGlyph kind={tab.glyph} active={active} />
                <span>{tab.label}</span>
                {badgeCount !== null ? (
                  <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                    {badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {activeSpace !== "serendipity" ? (
            <label className="relative w-44 sm:w-56">
              <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={activeSpace === "notes" ? "搜随记、摘录或 #标签…" : "搜标题、摘要或格式…"}
                aria-label="筛选资料与随记"
                className="w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:bg-[var(--bg-surface)] focus:ring-1 focus:ring-[var(--accent)] focus:outline-none transition-colors"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </label>
          ) : null}

          {activeSpace === "all" ? (
            <>
              <button
                type="button"
                aria-pressed={studySelectMode}
                onClick={() => {
                  setStudySelectMode((prev) => {
                    if (prev) setSelectedIds([]);
                    return !prev;
                  });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-colors whitespace-nowrap",
                  studySelectMode
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>多篇联读</span>
                {studySelectMode && selectedIds.length > 0 ? (
                  <span className="tabular-nums px-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
                    {selectedIds.length}
                  </span>
                ) : null}
              </button>

              <div className="inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)]">
                <button
                  type="button"
                  aria-label="网格视图"
                  aria-pressed={libraryView === "grid"}
                  onClick={() => setLibraryView("grid")}
                  className={cn(
                    "h-7 w-7 inline-flex items-center justify-center rounded-full transition-colors",
                    libraryView === "grid"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="列表视图"
                  aria-pressed={libraryView === "list"}
                  onClick={() => setLibraryView("list")}
                  className={cn(
                    "h-7 w-7 inline-flex items-center justify-center rounded-full transition-colors",
                    libraryView === "list"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <ListIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : null}

          <Button
            size="icon"
            variant="ghost"
            title="刷新"
            aria-label="刷新"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
          </Button>
          <Button size="sm" variant="primary" onClick={() => setImportOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            放入资料
          </Button>
        </div>
      </header>

      {/* First-Class Notes Wall or Serendipity Mode */}
      {activeSpace === "notes" || activeSpace === "serendipity" ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <NotesWallView
            sources={sources}
            searchQuery={query}
            mode={activeSpace === "serendipity" ? "serendipity" : "wall"}
          />
        </div>
      ) : activeSpace === "collections" ? (
        /* Craft-style Associative Topic Shelves View */
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">专题便签</h2>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                按研究课题、课程或项目聚合资料，支持一键对整个专题发起 AI 联读问答。
              </p>
            </div>
            {creatingCollection ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCreateCollection();
                }}
                className="inline-flex items-center gap-1.5"
              >
                <input
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="输入专题名…"
                  autoFocus
                  className="h-8 w-40 px-3 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
                <Button size="sm" variant="primary" type="submit">
                  创建
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCreatingCollection(false);
                    setNewCollectionName("");
                  }}
                >
                  取消
                </Button>
              </form>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setCreatingCollection(true)}>
                <FolderPlus className="h-3.5 w-3.5" />
                新建专题
              </Button>
            )}
          </div>

          {collections.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-app)] p-10 text-center space-y-3">
              <div className="flex justify-center">
                <AssociativeGlyph kind="topic" className="scale-150" />
              </div>
              <p className="text-sm font-medium text-[var(--ink-primary)]">还没有创建专题</p>
              <p className="text-xs text-[var(--ink-secondary)]">
                建立“论文综述”“课程精读”或“项目调研”等专题，把分散的资料收束在一起。
              </p>
              <Button size="sm" variant="primary" onClick={() => setCreatingCollection(true)}>
                <FolderPlus className="h-3.5 w-3.5" />
                新建第一个专题
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {collections.map((col) => {
                const members = sources.filter((s) => col.sourceIds.includes(s.id));
                return (
                  <article
                    key={col.id}
                    className="v2-content-card p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${col.color}18`, color: col.color }}
                          >
                            <AssociativeGlyph kind="topic" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                              {col.name}
                            </h3>
                            <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                              {members.length} 份资料
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`删除专题 ${col.name}`}
                          onClick={() => {
                            deleteCollection(col.id);
                            if (activeCollectionId === col.id) setActiveCollectionId("all");
                            pushToast({ kind: "info", title: `已删除专题「${col.name}」` });
                          }}
                          className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {members.length > 0 ? (
                        <ul className="space-y-1.5">
                          {members.slice(0, 4).map((m) => (
                            <li key={m.id}>
                              <button
                                type="button"
                                onClick={() => openWorkspace(m)}
                                className="w-full text-left text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] truncate flex items-center gap-1.5"
                              >
                                <FileText className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                                <span className="truncate">
                                  {cleanDisplayTitle(m.title || m.source_name)}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[var(--ink-muted)]">
                          在资料卡片菜单或「多篇联读」中可将资料加入此专题。
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => {
                          setActiveCollectionId(col.id);
                          setActiveSpace("all");
                        }}
                      >
                        筛选查看
                      </Button>
                      {members.length > 0 ? (
                        <Button
                          size="sm"
                          variant="primary"
                          className="flex-1"
                          onClick={() => askSources(members, `专题：${col.name}`)}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          专题联读
                        </Button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Primary All Sources Space */
        <>
          {/* Quiet Filter Ribbon (No stacked heavy horizontal borders) */}
          <div className="px-5 sm:px-6 pb-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {READING_FLOW_TABS.map((tab) => {
                const active = readingFlow === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setReadingFlow(tab.key)}
                    className={cn(
                      "inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-medium transition-colors whitespace-nowrap",
                      active
                        ? "v2-nav-active"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                      {flowCounts[tab.key]}
                    </span>
                  </button>
                );
              })}

              {activeCollection ? (
                <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeCollection.color }}
                  />
                  {activeCollection.name}
                  <button
                    type="button"
                    aria-label="清除专题筛选"
                    onClick={() => setActiveCollectionId("all")}
                    className="hover:opacity-75"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--bg-subtle)]">
                {typeFilters.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveType(t)}
                    className={cn(
                      "h-6 px-2.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap",
                      activeType === t
                        ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={includeArchived}
                onClick={toggleIncludeArchived}
                className={cn(
                  "inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs transition-colors whitespace-nowrap",
                  includeArchived
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                    : "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <Archive className="h-3.5 w-3.5" />
                含归档
              </button>
            </div>
          </div>

          {/* Multi-Select Study Action Bar */}
          {studySelectMode || selectedIds.length > 0 ? (
            <div className="mx-5 sm:mx-6 mb-2 px-4 py-2 rounded-xl bg-[var(--accent-soft)] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-[var(--accent)]">
                <Layers className="h-4 w-4 shrink-0" />
                {selectedIds.length > 0 ? (
                  <span className="font-medium tabular-nums">已选择 {selectedIds.length} 份资料</span>
                ) : (
                  <span>点选多份资料，发起跨文档 AI 联合问答或归入专题</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={selectedIds.length === 0}
                  onClick={() => {
                    const chosen = sources.filter((s) => selectedIds.includes(s.id));
                    askSources(chosen, `已选 ${chosen.length} 份资料`);
                  }}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  针对所选提问
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={selectedIds.length === 0}
                  onClick={() => {
                    setActiveSpace("collections");
                    setCreatingCollection(true);
                  }}
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  归入专题
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStudySelectMode(false);
                    setSelectedIds([]);
                  }}
                >
                  退出
                </Button>
              </div>
            </div>
          ) : null}

          {/* Main Grid / List Stream */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <div className="flex-1 min-w-0 overflow-y-auto">
              {isLoading ? (
                <LibrarySkeleton grid={libraryView === "grid"} />
              ) : isError ? (
                <EmptyState
                  icon={<BookOpen className="h-5 w-5 text-[var(--danger)]" />}
                  title="暂时无法连接到资料库"
                  description={errorMessage(error, "请确认本地后端服务正在运行。")}
                  action={
                    <Button size="sm" onClick={() => void refetch()}>
                      重试
                    </Button>
                  }
                />
              ) : sources.length === 0 ? (
                <EmptyState
                  illustration={<LibraryEmptyArt />}
                  title="资料库还是空的"
                  description="把 PDF、DOCX、Markdown、网页或 Obsidian 文件夹放入此处，随时检索、阅读与标注。"
                  action={
                    <Button variant="primary" onClick={() => setImportOpen(true)}>
                      <Plus className="h-4 w-4" />
                      放入第一份资料
                    </Button>
                  }
                />
              ) : filtered.length === 0 ? (
                <EmptyState
                  icon={<Search className="h-5 w-5" />}
                  title="没有匹配的资料"
                  description="调整搜索词、阅读状态或格式筛选即可查看全部资料。"
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setReadingFlow("all");
                        setActiveType("全部");
                        setActiveCollectionId("all");
                      }}
                    >
                      显示全部资料
                    </Button>
                  }
                />
              ) : libraryView === "grid" ? (
                <div className="px-6 sm:px-8 py-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                  {filtered.map((source) => {
                    const title = cleanDisplayTitle(source.title || source.source_name);
                    const isSelected = selectedIds.includes(source.id);
                    const isArchived = Boolean(source.archived_at);
                    return (
                      <div
                        key={source.id}
                        onContextMenu={(e) => openSourceContextMenu(e, source, title, isArchived)}
                      >
                        <BookCoverCard
                          source={source}
                          title={title}
                          readPct={readingProgress[source.id] ?? 0}
                          graphCount={getGraphCount(source)}
                          annotationCount={getAnnotationCount(source.id)}
                          collections={collections.filter((c) => c.sourceIds.includes(source.id))}
                          runningTask={activeTaskBySource.get(source.id)}
                          selectionMode={studySelectMode}
                          selected={isSelected}
                          onOpen={() => openWorkspace(source)}
                          onToggleSelect={() => toggleSelect(source.id)}
                          onFocusTask={(taskId) => focusTask(taskId)}
                          actionsSlot={renderSourceActionsMenu(source, title, isArchived)}
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-2 px-3 sm:px-5">
                  {groupedFiltered.map((group) => (
                    <section key={group.label} className="mb-4">
                      <div className="px-2.5 py-1.5 flex items-center justify-between text-xs font-medium text-[var(--ink-muted)]">
                        <span>{group.label}</span>
                        <span className="tabular-nums">{group.items.length}</span>
                      </div>
                      <div className="space-y-1">
                        {group.items.map((source) => {
                          const title = cleanDisplayTitle(source.title || source.source_name);
                          const type = sourceTypeLabel(source.type);
                          const { palette } = getBookCoverStyle(source.id, source.type);
                          const isSelected = selectedIds.includes(source.id);
                          const isPeeked = peekSource?.id === source.id;
                          const isArchived = Boolean(source.archived_at);
                          const runningTask = activeTaskBySource.get(source.id);
                          const readPct = readingProgress[source.id] ?? 0;
                          const graphCount = getGraphCount(source);
                          const annotationCount = getAnnotationCount(source.id);

                          return (
                            <div
                              key={source.id}
                              onClick={() => {
                                setPeekId(source.id);
                                if (studySelectMode) toggleSelect(source.id);
                              }}
                              onDoubleClick={() => {
                                if (!studySelectMode) openWorkspace(source);
                              }}
                              onContextMenu={(e) =>
                                openSourceContextMenu(e, source, title, isArchived)
                              }
                              className={cn(
                                "group px-3 py-2.5 rounded-xl flex items-center gap-3 transition-colors cursor-pointer",
                                isSelected
                                  ? "bg-[var(--accent-soft)]"
                                  : isPeeked
                                    ? "bg-[var(--bg-subtle)]"
                                    : "hover:bg-[var(--bg-app)]",
                              )}
                            >
                              {studySelectMode ? (
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={isSelected}
                                  aria-label={`选择 ${title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSelect(source.id);
                                  }}
                                  className={cn(
                                    "h-5 w-5 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors",
                                    isSelected
                                      ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                                      : "bg-[var(--bg-surface)] border-[var(--border-strong)] text-transparent",
                                  )}
                                >
                                  <Check className="h-3 w-3" strokeWidth={2.5} />
                                </button>
                              ) : null}

                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: palette.spine }}
                              />

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (studySelectMode) toggleSelect(source.id);
                                      else openWorkspace(source);
                                    }}
                                    className="text-sm font-medium text-[var(--ink-primary)] truncate hover:text-[var(--accent)] transition-colors text-left"
                                  >
                                    {title}
                                  </button>
                                  {isArchived ? <Badge variant="neutral">已归档</Badge> : null}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-[var(--ink-muted)] tabular-nums">
                                  <span>{type}</span>
                                  {readPct > 0 ? <span>· {readPct}%</span> : null}
                                  {graphCount > 0 ? (
                                    <span className="inline-flex items-center gap-1">
                                      · <GitBranch className="h-3 w-3 text-[var(--accent)]" /> {graphCount}
                                    </span>
                                  ) : null}
                                  {annotationCount > 0 ? (
                                    <span className="inline-flex items-center gap-1">
                                      · <Highlighter className="h-3 w-3 text-[var(--warm)]" /> {annotationCount}
                                    </span>
                                  ) : null}
                                  {source.captured_at ? <span>· {formatShortDate(source.captured_at)}</span> : null}
                                </div>
                              </div>

                              <div className="hidden sm:flex items-center gap-2 shrink-0">
                                {runningTask ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      focusTask(runningTask.id);
                                    }}
                                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium"
                                  >
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    {Math.round(runningTask.progress ?? 0)}%
                                  </button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openWorkspace(source);
                                  }}
                                >
                                  打开
                                </Button>
                              </div>

                              <div onClick={(e) => e.stopPropagation()}>
                                {renderSourceActionsMenu(source, title, isArchived)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>

            {/* Clean Right Peek Inspector in List View */}
            {libraryView === "list" && peekSource && !isLoading && !isError ? (() => {
              const pTitle = cleanDisplayTitle(peekSource.title || peekSource.source_name);
              const pChunks = sourceChunkCount(peekSource);
              return (
                <aside
                  aria-label="资料速览"
                  className="hidden xl:flex flex-col w-80 shrink-0 h-full bg-[var(--bg-app)] overflow-y-auto p-5 space-y-5"
                >
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-[var(--accent)]">
                      {sourceTypeLabel(peekSource.type)}
                    </span>
                    <h2 className="text-base font-semibold text-[var(--ink-primary)] leading-snug">
                      {pTitle}
                    </h2>
                    {peekSource.summary ? (
                      <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                        {peekSource.summary}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <Button variant="primary" className="w-full" onClick={() => openWorkspace(peekSource)}>
                      <BookOpen className="h-4 w-4" />
                      打开阅读与伴读
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => void handleGenerateGraph(peekSource)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        生成脉络
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => askSources([peekSource], pTitle)}
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        发起问答
                      </Button>
                    </div>
                  </div>

                  {peekGraphs.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        关联线索白板（{peekGraphs.length}）
                      </p>
                      <ul className="space-y-1.5">
                        {peekGraphs.slice(0, 5).map((g) => (
                          <li key={g.id}>
                            <button
                              type="button"
                              onClick={() => navigate(`/knowledge?graph=${encodeURIComponent(g.id)}`)}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-left transition-colors"
                            >
                              <GitBranch className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                              <span className="text-xs text-[var(--ink-primary)] truncate">
                                {cleanDisplayTitle(g.title, g.title)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <dl className="pt-3 border-t border-[var(--border-default)] space-y-1.5 text-xs text-[var(--ink-muted)] tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <dt>索引状态</dt>
                      <dd>
                        <Badge variant={indexBadgeVariant(peekSource.index_state?.status)}>
                          {indexStatusLabel(peekSource.index_state?.status)}
                        </Badge>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt>版本与片段</dt>
                      <dd className="text-[var(--ink-secondary)]">
                        第 {peekSource.version || 1} 版 · {pChunks} 片段
                      </dd>
                    </div>
                  </dl>
                </aside>
              );
            })() : null}
          </div>
        </>
      )}
    </div>
  );
}
