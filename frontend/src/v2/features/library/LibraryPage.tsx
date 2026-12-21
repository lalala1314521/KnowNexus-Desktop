import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Folder,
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
  Palette,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../../api";
import type { SourceSummary } from "../../../types";
import {
  useGraphsQuery,
  useInvalidateWorkspace,
  useLibraryOverviewQuery,
  useLibraryPageQuery,
} from "../../api/queries";
import { useDebouncedValue } from "../search/useSearchQuery";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { AssociativeGlyph } from "../../components/ui/AssociativeGlyphs";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { LibraryEmptyArt } from "../../components/ui/EmptyIllustrations";
import { EmptyState } from "../../components/ui/EmptyState";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../../components/ui/Sheet";
import { LibrarySkeleton } from "../../components/ui/Skeleton";
import { AnimatedTabs, type AnimatedTabItem } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge, isTauriDesktop } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  cleanPlainSummary,
  errorMessage,
  extractSourceDisplayMeta,
  formatShortDate,
  groupSourcesByFolder,
  indexStatusLabel,
  matchesFuzzySourceQuery,
  resolveSourceFormat,
  sourceChunkCount,
  sourceTypeLabel,
} from "../../lib/format";
import { scrollIntoViewSafe, useFlipList } from "../../lib/motion";
import { formatObjectEmbed } from "../../lib/noteSyntax";
import { matchesReadingFlow, type ReadingFlowKey } from "../../lib/studioLogic";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore, type SourceCoverOverride } from "../../stores/uiStore";
import "../../styles/library.css";
import { BookCoverCard, FormatGlyph, getBookCoverStyle } from "./BookCoverCard";
import { SourceCustomizeDialog } from "./SourceCustomizeDialog";
import { MoveToTrashDialog } from "../trash/MoveToTrashDialog";

const LazyNotesWallView = lazy(() =>
  import("./NotesWallView").then((m) => ({ default: m.NotesWallView })),
);

type LibrarySpaceTab = "all" | "collections" | "serendipity";

const BASE_TYPES = ["全部", "PDF", "MD", "DOCX", "URL", "TXT"];

type LibraryReadingFilter = ReadingFlowKey | "stamped";

const READING_FLOW_TABS: ReadonlyArray<{
  key: LibraryReadingFilter;
  label: string;
}> = [
  { key: "all", label: "全部" },
  { key: "inbox", label: "未读" },
  { key: "reading", label: "在读" },
  { key: "settled", label: "已沉淀" },
  { key: "stamped", label: "已落印" },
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
  const [params, setParams] = useSearchParams();

  // Decision 2A: redirect legacy `?tab=notes` deep links to canonical `/notes?view=wall`
  const rawTabParam = params.get("tab")?.trim().toLowerCase() ?? "";
  const isLegacyNotesTab = rawTabParam === "notes";

  useEffect(() => {
    if (!isLegacyNotesTab) return;
    const next = new URLSearchParams(params);
    next.delete("tab");
    next.set("view", "wall");
    const qs = next.toString();
    navigate(qs ? `/notes?${qs}` : "/notes?view=wall", { replace: true });
  }, [isLegacyNotesTab, navigate, params]);

  // URL is the single source of truth for tab, space, type, q, tag, archived, highlight
  const archivedOnly =
    params.get("archived") === "only" || params.get("include_archived") === "true";
  const activeSpace: LibrarySpaceTab =
    rawTabParam === "collections" || rawTabParam === "serendipity" ? rawTabParam : "all";
  const spaceParam = params.get("space")?.trim() || "";
  const tagParam = params.get("tag")?.trim() || "";
  const activeType = params.get("type")?.trim() || "全部";
  const queryParam = params.get("q") ?? "";
  const highlightParam = params.get("highlight")?.trim() || "";

  const [query, setQuery] = useState(queryParam);
  const lastUrlQueryRef = useRef(queryParam);
  const [readingFlow, setReadingFlow] = useState<LibraryReadingFilter>("all");
  const debouncedQuery = useDebouncedValue(query.trim(), 220);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const updateParams = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          mutate(next);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Sync controlled search box when URL changes via history navigation or external links
  useEffect(() => {
    if (lastUrlQueryRef.current === queryParam) return;
    lastUrlQueryRef.current = queryParam;
    setQuery(queryParam);
  }, [queryParam]);

  // Debounce syncing typed query back into URL params to avoid router thrash on every keystroke
  useEffect(() => {
    if (debouncedQuery === lastUrlQueryRef.current.trim()) return;
    lastUrlQueryRef.current = debouncedQuery;
    updateParams((next) => {
      if (debouncedQuery) next.set("q", debouncedQuery);
      else next.delete("q");
    });
  }, [debouncedQuery, updateParams]);

  const handleQueryChange = useCallback((nextValue: string) => {
    setQuery(nextValue);
  }, []);

  const setActiveSpace = useCallback(
    (tab: LibrarySpaceTab) => {
      updateParams((next) => {
        if (tab === "all") next.delete("tab");
        else next.set("tab", tab);
        if (tab === "serendipity") {
          next.delete("space");
          next.delete("type");
          next.delete("highlight");
        }
      });
    },
    [updateParams],
  );

  const setActiveType = useCallback(
    (nextType: string) => {
      updateParams((next) => {
        if (!nextType || nextType === "全部") next.delete("type");
        else next.set("type", nextType);
      });
    },
    [updateParams],
  );

  const selectSpaceFilter = useCallback(
    (nextSpaceId: string) => {
      updateParams((next) => {
        if (!nextSpaceId || nextSpaceId === "all") next.delete("space");
        else next.set("space", nextSpaceId);
      });
    },
    [updateParams],
  );

  const openCollectionInLibrary = useCallback(
    (collectionId: string) => {
      updateParams((next) => {
        next.delete("tab");
        next.set("space", collectionId);
      });
    },
    [updateParams],
  );

  const clearTagFilter = useCallback(() => {
    updateParams((next) => {
      next.delete("tag");
    });
  }, [updateParams]);

  const toggleArchivedOnly = useCallback(() => {
    updateParams((next) => {
      const currentlyArchived =
        next.get("archived") === "only" || next.get("include_archived") === "true";
      next.delete("include_archived");
      if (currentlyArchived) next.delete("archived");
      else next.set("archived", "only");
    });
  }, [updateParams]);

  const libraryPage = useLibraryPageQuery({
    q: activeSpace === "all" ? debouncedQuery || undefined : undefined,
    type: activeSpace === "all" && activeType !== "全部" ? activeType : undefined,
    spaceId: activeSpace === "all" ? spaceParam || undefined : undefined,
    tag: activeSpace === "all" ? tagParam || undefined : undefined,
    archivedOnly,
  });
  const { data: overview } = useLibraryOverviewQuery();
  const sources = useMemo(() => {
    const seen = new Set<string>();
    const out: SourceSummary[] = [];
    for (const page of libraryPage.data?.pages ?? []) {
      for (const item of page) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
    }
    return out;
  }, [libraryPage.data]);
  const { isLoading, isError, error, refetch, isFetching, hasNextPage, isFetchingNextPage, fetchNextPage } =
    libraryPage;
  const { data: allGraphs = [] } = useGraphsQuery(false);
  const invalidateWorkspace = useInvalidateWorkspace();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const libraryView = useUiStore((s) => s.libraryView);
  const setLibraryView = useUiStore((s) => s.setLibraryView);
  const readingProgress = useUiStore((s) => s.readingProgressBySource);
  const exLibrisBySource = useUiStore((s) => s.exLibrisBySource);
  const sourceCoversById = useUiStore((s) => s.sourceCoversById);
  const setSourceCover = useUiStore((s) => s.setSourceCover);
  const collections = useUiStore((s) => s.collections);
  const createCollection = useUiStore((s) => s.createCollection);
  const deleteCollection = useUiStore((s) => s.deleteCollection);
  const toggleSourceInCollection = useUiStore((s) => s.toggleSourceInCollection);
  const batchUpdateCollectionSources = useUiStore((s) => s.batchUpdateCollectionSources);
  const [customizeSource, setCustomizeSource] = useState<SourceSummary | null>(null);
  const [trashTarget, setTrashTarget] = useState<{ id: string; title: string } | null>(null);
  const [batchSpaceOpen, setBatchSpaceOpen] = useState(false);
  const [batchSpaceName, setBatchSpaceName] = useState("");
  const [batchArchiving, setBatchArchiving] = useState(false);

  const handleBatchArchiveSelected = async () => {
    const targets = sources.filter((s) => selectedIds.includes(s.id) && !s.archived_at);
    if (targets.length === 0 || batchArchiving) return;
    setBatchArchiving(true);
    let archivedCount = 0;
    try {
      for (const item of targets) {
        try {
          await api.archiveSource(item.id);
          archivedCount += 1;
        } catch {
          // Continue archiving remaining selected items.
        }
      }
      if (archivedCount > 0) {
        invalidateWorkspace();
        setSelectedIds([]);
        setStudySelectMode(false);
        pushToast({
          kind: "success",
          title: `已批量归档 ${archivedCount} 份资料`,
          description: "已归档资料长期保留，可在归档列表中恢复。",
        });
      } else {
        pushToast({ kind: "error", title: "批量归档失败，请重试" });
      }
    } finally {
      setBatchArchiving(false);
    }
  };

  const handleSaveSourceCustomization = async (
    target: SourceSummary,
    nextTitle: string,
    nextCover: SourceCoverOverride | null,
  ) => {
    const currentTitle = cleanDisplayTitle(target.title || target.source_name);
    if (nextTitle !== currentTitle) {
      await api.updateSource(target.id, { title: nextTitle });
      invalidateWorkspace();
    }
    setSourceCover(target.id, nextCover);
    pushToast({ kind: "success", title: "已更新资料标题与封面展示" });
  };

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const hydrateMultipleFromServer = useAnnotationStore((s) => s.hydrateMultipleFromServer);

  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const tasks = useTaskStore((s) => s.tasks);
  const focusTask = useTaskStore((s) => s.focusTask);

  const hydratedKeysRef = useRef<Set<string>>(new Set());

  // Hydrate server annotations cleanly with bounded concurrency
  const hydrateAllFromServer = useAnnotationStore((s) => s.hydrateAllFromServer);

  useEffect(() => {
    if (sources.length === 0) return;
    if (activeSpace === "serendipity") {
      void hydrateAllFromServer();
      return;
    }
    const existing = useAnnotationStore.getState().byDoc;
    const pending: Array<{ sourceId: string; versionId: string }> = [];
    for (const s of sources.slice(0, 12)) {
      if (!s.latest_version_id) continue;
      const key = `${s.id}:${s.latest_version_id}`;
      if (existing[key] || hydratedKeysRef.current.has(key)) continue;
      hydratedKeysRef.current.add(key);
      pending.push({ sourceId: s.id, versionId: s.latest_version_id });
    }
    if (pending.length > 0) {
      void hydrateMultipleFromServer(pending, 4);
    }
  }, [sources, activeSpace, hydrateAllFromServer, hydrateMultipleFromServer]);

  const activeTaskBySource = useMemo(() => {
    const map = new Map<string, (typeof tasks)[number]>();
    for (const t of tasks) {
      if (t.sourceId && (t.status === "parsing" || t.status === "generating") && !map.has(t.sourceId)) {
        map.set(t.sourceId, t);
      }
    }
    return map;
  }, [tasks]);

  const graphIdBySource = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of allGraphs) {
      if (g.source_id && !map.has(g.source_id)) map.set(g.source_id, g.id);
    }
    return map;
  }, [allGraphs]);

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

  const openContextMenu = useContextMenuStore((s) => s.openMenu);
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [studySelectMode, setStudySelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<"date" | "folder">("date");
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [peekId, setPeekId] = useState<string | null>(null);
  const [flashHighlightId, setFlashHighlightId] = useState<string | null>(null);
  const handledHighlightRef = useRef<string>("");

  // Restore scroll position on return to the library (skip when deep-linking via ?highlight=)
  useEffect(() => {
    const el = listScrollRef.current;
    if (!el || isLoading || highlightParam) return;
    try {
      const saved = Number(window.sessionStorage.getItem("nexus-v2:library-scroll") || "0");
      if (Number.isFinite(saved) && saved > 0) {
        el.scrollTop = saved;
      }
    } catch {
      // Non-fatal in restricted storage.
    }
  }, [isLoading, activeSpace, highlightParam]);

  const handleLibraryScroll = () => {
    const el = listScrollRef.current;
    if (!el) return;
    try {
      window.sessionStorage.setItem("nexus-v2:library-scroll", String(Math.round(el.scrollTop)));
    } catch {
      // Ignore storage errors.
    }
    if (hasNextPage && !isFetchingNextPage) {
      const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (remaining < 320) {
        void fetchNextPage();
      }
    }
  };

  const getGraphCount = (source: SourceSummary): number =>
    typeof source.graph_count === "number" ? source.graph_count : (graphCountBySource.get(source.id) ?? 0);

  const getAnnotationCount = (sourceId: string): number => annotationCountBySource.get(sourceId) ?? 0;

  const typeFilters = useMemo(() => {
    const present = new Set(sources.map((s) => resolveSourceFormat(s)));
    return Array.from(new Set([...BASE_TYPES, ...present]));
  }, [sources]);

  const activeCollection = useMemo(
    () => (spaceParam ? collections.find((c) => c.id === spaceParam) ?? null : null),
    [collections, spaceParam],
  );

  // Server already filters by q / type / space_id / tag; keep light client refinement aligned with real format & fuzzy search.
  const scopedSources = useMemo(() => {
    return sources.filter((source) => {
      const fmt = resolveSourceFormat(source);
      if (activeType !== "全部" && fmt !== activeType && sourceTypeLabel(source.type) !== activeType) {
        return false;
      }
      if (!query.trim()) return true;
      return matchesFuzzySourceQuery(source, query);
    });
  }, [sources, query, activeType]);

  const flowCounts = useMemo<Record<LibraryReadingFilter, number>>(() => {
    const counts: Record<LibraryReadingFilter, number> = {
      all: scopedSources.length,
      inbox: 0,
      reading: 0,
      settled: 0,
      stamped: 0,
    };
    for (const source of scopedSources) {
      const readPct = readingProgress[source.id] ?? 0;
      const gCount = getGraphCount(source);
      const aCount = annotationCountBySource.get(source.id) ?? 0;
      if (matchesReadingFlow("inbox", readPct, gCount, aCount)) counts.inbox += 1;
      if (matchesReadingFlow("reading", readPct, gCount, aCount)) counts.reading += 1;
      if (matchesReadingFlow("settled", readPct, gCount, aCount)) counts.settled += 1;
      if (exLibrisBySource[source.id]) counts.stamped += 1;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedSources, readingProgress, exLibrisBySource, graphCountBySource, annotationCountBySource]);

  const filtered = useMemo(() => {
    if (readingFlow === "all") return scopedSources;
    if (readingFlow === "stamped") {
      return scopedSources.filter((source) => Boolean(exLibrisBySource[source.id]));
    }
    return scopedSources.filter((source) =>
      matchesReadingFlow(
        readingFlow,
        readingProgress[source.id] ?? 0,
        getGraphCount(source),
        annotationCountBySource.get(source.id) ?? 0,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedSources, readingFlow, readingProgress, exLibrisBySource, graphCountBySource, annotationCountBySource]);

  const groupedFiltered = useMemo(() => groupSourcesByRecency(filtered), [filtered]);
  const folderGroups = useMemo(() => groupSourcesByFolder(filtered), [filtered]);

  const toggleFolderCollapsed = (key: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Smooth FLIP reflow on filter / archive / restore in both grid and list views
  const sourceFlipKeys = useMemo(
    () => filtered.map((s) => `${libraryView}:${s.id}`),
    [filtered, libraryView],
  );
  const getSourceFlipRef = useFlipList<HTMLDivElement>(sourceFlipKeys);

  const collectionFlipKeys = useMemo(() => collections.map((c) => c.id), [collections]);
  const getCollectionFlipRef = useFlipList<HTMLElement>(collectionFlipKeys);

  // Scroll to and briefly highlight matching source card when arriving via ?highlight=<id>
  useEffect(() => {
    if (!highlightParam) {
      handledHighlightRef.current = "";
      setFlashHighlightId(null);
      return;
    }
    if (activeSpace !== "all") return;
    if (!filtered.some((s) => s.id === highlightParam)) return;
    const token = `${highlightParam}:${libraryView}`;
    if (handledHighlightRef.current === token) return;
    const container = listScrollRef.current;
    if (!container) return;
    const targetNode = Array.from(container.querySelectorAll<HTMLElement>("[data-source-id]")).find(
      (node) => node.dataset.sourceId === highlightParam,
    );
    if (!targetNode) return;
    handledHighlightRef.current = token;
    scrollIntoViewSafe(targetNode, { block: "center" });
    setFlashHighlightId(highlightParam);
    const timer = window.setTimeout(() => {
      setFlashHighlightId((cur) => (cur === highlightParam ? null : cur));
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [highlightParam, activeSpace, filtered, libraryView]);

  const peekSource = useMemo(
    () => (peekId ? filtered.find((s) => s.id === peekId) ?? sources.find((s) => s.id === peekId) ?? null : null),
    [filtered, sources, peekId],
  );
  const peekGraphs = useMemo(
    () => (peekSource ? allGraphs.filter((g) => g.source_id === peekSource.id) : []),
    [allGraphs, peekSource],
  );
  const peekCollections = useMemo(
    () => (peekSource ? collections.filter((c) => c.sourceIds.includes(peekSource.id)) : []),
    [collections, peekSource],
  );

  const spaceTabItems = useMemo<ReadonlyArray<AnimatedTabItem<LibrarySpaceTab>>>(
    () => [
      {
        value: "all",
        label: "全部资料",
        icon: <AssociativeGlyph kind="library" active={activeSpace === "all"} />,
        badge: <span className="text-xs text-[var(--ink-muted)] tabular-nums">{sources.length}</span>,
      },
      {
        value: "collections",
        label: "专题空间",
        icon: <AssociativeGlyph kind="topic" active={activeSpace === "collections"} />,
        badge: <span className="text-xs text-[var(--ink-muted)] tabular-nums">{collections.length}</span>,
      },
      {
        value: "serendipity",
        label: "随机重温",
        icon: <AssociativeGlyph kind="serendipity" active={activeSpace === "serendipity"} />,
      },
    ],
    [activeSpace, sources.length, collections.length],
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
          id: "peek",
          label: "右侧资料速览",
          onSelect: () => setPeekId(source.id),
        },
        {
          id: "customize-cover",
          label: "自定义标题与封面",
          onSelect: () => setCustomizeSource(source),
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
          id: "open-board",
          label: graphIdBySource.has(source.id) ? "在白板中打开" : "前往线索白板",
          onSelect: () => {
            const gid = graphIdBySource.get(source.id);
            navigate(gid ? `/knowledge?graph=${encodeURIComponent(gid)}` : "/knowledge");
          },
        },
        {
          id: "open-galaxy",
          label: "在星图中查看",
          onSelect: () => navigate("/galaxy"),
        },
        {
          id: "gen-graph",
          label: "生成线索脉络",
          onSelect: () => void handleGenerateGraph(source),
        },
        ...(spaceItems.length > 0 ? [{ id: "sep-spaces", separator: true }, ...spaceItems] : []),
        { id: "sep-archive", separator: true },
        {
          id: "archive",
          label: isArchived ? "取消归档" : "归档资料",
          onSelect: () => void handleArchiveToggle(source),
        },
        {
          id: "trash",
          label: "移入回收站",
          danger: true,
          onSelect: () => setTrashTarget({ id: source.id, title }),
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

  const handleCreateCollection = async () => {
    const name = newCollectionName.trim();
    if (!name) return;
    const hadSelection = selectedIds.length > 0;
    const created = await createCollection(name, undefined, selectedIds);
    if (!created) return;
    setNewCollectionName("");
    setCreatingCollection(false);
    if (hadSelection) {
      setSelectedIds([]);
      setStudySelectMode(false);
      openCollectionInLibrary(created.id);
    }
    pushToast({ kind: "success", title: `已创建专题空间「${created.name}」` });
  };

  const clearSourceSelection = (sourceId: string) => {
    setSelectedIds((prev) => prev.filter((id) => id !== sourceId));
    setPeekId((id) => id === sourceId ? null : id);
  };

  const handleArchiveToggle = async (source: SourceSummary) => {
    const isArchived = Boolean(source.archived_at);
    try {
      if (isArchived) {
        await api.restoreSource(source.id);
        pushToast({ kind: "success", title: `已取消归档「${source.title}」` });
      } else {
        await api.archiveSource(source.id);
        pushToast({ kind: "info", title: `已归档「${source.title}」`, description: "已归档资料长期保留，可在归档列表中恢复。" });
      }
      clearSourceSelection(source.id);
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
          <DropdownMenuItem onSelect={() => setPeekId(source.id)}>
            <Eye className="h-3.5 w-3.5" />
            资料速览
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setCustomizeSource(source)}>
            <Palette className="h-3.5 w-3.5" />
            自定义标题与封面
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openDetachedSource(source, title)}>
            <ExternalLink className="h-3.5 w-3.5" />
            拆出独立桌面窗口
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              const gid = graphIdBySource.get(source.id);
              navigate(gid ? `/knowledge?graph=${encodeURIComponent(gid)}` : "/knowledge");
            }}
          >
            <GitBranch className="h-3.5 w-3.5" />
            {graphIdBySource.has(source.id) ? "在白板中打开" : "前往线索白板"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/galaxy")}>
            <Layers className="h-3.5 w-3.5" />
            在星图中查看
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
          <DropdownMenuItem onSelect={() => void handleArchiveToggle(source)}>
            {isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            {isArchived ? "取消归档" : "归档资料"}
          </DropdownMenuItem>
          <DropdownMenuItem danger onSelect={() => setTrashTarget({ id: source.id, title })}>
            <Trash2 className="h-3.5 w-3.5" />
            移入回收站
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

  if (isLegacyNotesTab) {
    return null;
  }

  return (
    <TooltipProvider>
      <div className="flex flex-col flex-1 min-h-0 bg-[var(--bg-surface)]">
        {/* Unified Desktop Page Header with Safe Window-Control Insets */}
        <DesktopPageHeader
          title={activeSpace === "all" && activeCollection ? activeCollection.name : "资料库"}
          breadcrumbs={
            activeSpace === "all" && activeCollection
              ? [{ label: "资料库", to: "/sources" }, { label: activeCollection.name }]
              : undefined
          }
          center={
            <div className="hidden md:flex items-center">
              <AnimatedTabs<LibrarySpaceTab>
                value={activeSpace}
                onValueChange={setActiveSpace}
                items={spaceTabItems}
                ariaLabel="资料库视角"
              />
            </div>
          }
          actions={
            <>
              <SimpleTooltip label="前往笔记库">
                <Button size="sm" variant="ghost" onClick={() => navigate("/notes")}>
                  <AssociativeGlyph kind="notes" />
                  <span className="hidden lg:inline">前往笔记库</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)] hidden lg:inline" />
                </Button>
              </SimpleTooltip>
              <SimpleTooltip label="刷新资料库">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="刷新"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                >
                  <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
                </Button>
              </SimpleTooltip>
              <Button size="sm" variant="primary" onClick={() => setImportOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>放入资料</span>
              </Button>
            </>
          }
        />

        {/* Compact Mobile / Narrow-Window View Switcher */}
        <div className="md:hidden px-4 py-2 border-b border-[var(--border-default)] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
          <AnimatedTabs<LibrarySpaceTab>
            value={activeSpace}
            onValueChange={setActiveSpace}
            items={spaceTabItems}
            ariaLabel="资料库视角"
          />
        </div>

        {/* Serendipity Mode (Lazy-Loaded NotesWallView) */}
        {activeSpace === "serendipity" ? (
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                  正在准备随机重温…
                </div>
              }
            >
              <LazyNotesWallView sources={sources} searchQuery="" mode="serendipity" />
            </Suspense>
          </div>
        ) : activeSpace === "collections" ? (
          /* Thematic Collections View */
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">专题空间</h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  按研究课题、课程或项目聚合资料，支持一键对整个专题空间发起伴读问答。
                </p>
              </div>
              {creatingCollection ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCreateCollection();
                  }}
                  className="inline-flex items-center gap-1.5"
                >
                  <input
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(e.target.value)}
                    placeholder="输入专题空间名称…"
                    autoFocus
                    className="h-8 w-40 px-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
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
                  新建专题空间
                </Button>
              )}
            </div>

            {collections.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-app)] p-10 text-center space-y-3">
                <div className="flex justify-center text-[var(--ink-muted)]">
                  <span style={{ transform: "scale(1.5)", display: "inline-flex" }}>
                    <AssociativeGlyph kind="topic" />
                  </span>
                </div>
                <p className="text-sm font-medium text-[var(--ink-primary)]">还没有创建专题空间</p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  建立“论文综述”“课程精读”或“项目调研”等专题空间，把分散的资料收束在一起。
                </p>
                <Button size="sm" variant="primary" onClick={() => setCreatingCollection(true)}>
                  <FolderPlus className="h-3.5 w-3.5" />
                  新建第一个专题空间
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {collections.map((col) => {
                  const members = sources.filter((s) => col.sourceIds.includes(s.id));
                  return (
                    <article
                      key={col.id}
                      ref={getCollectionFlipRef(col.id)}
                      className="v2-content-card p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0"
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
                          <SimpleTooltip label={`删除专题空间「${col.name}」`}>
                            <button
                              type="button"
                              aria-label={`删除专题空间 ${col.name}`}
                              onClick={async () => {
                                const ok = await deleteCollection(col.id);
                                if (!ok) return;
                                if (spaceParam === col.id) selectSpaceFilter("");
                                pushToast({ kind: "info", title: `已删除专题空间「${col.name}」` });
                              }}
                              className="p-1 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--danger)] transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </SimpleTooltip>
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
                            在资料菜单或「多篇联读」中可将资料加入此专题空间。
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={() => openCollectionInLibrary(col.id)}
                        >
                          筛选查看
                        </Button>
                        {members.length > 0 ? (
                          <Button
                            size="sm"
                            variant="primary"
                            className="flex-1"
                            onClick={() => askSources(members, `空间：${col.name}`)}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            空间伴读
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
            {/* Compact Search & Filter Ribbon */}
            <div className="px-5 sm:px-6 py-2.5 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {READING_FLOW_TABS.map((tab) => {
                  const active = readingFlow === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setReadingFlow(tab.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                        active
                          ? "v2-nav-active"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <span>{tab.label}</span>
                      <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                        {flowCounts[tab.key]}
                      </span>
                    </button>
                  );
                })}

                {activeCollection ? (
                  <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: activeCollection.color }}
                    />
                    <span>{activeCollection.name}</span>
                    <button
                      type="button"
                      aria-label="清除专题筛选"
                      onClick={() => selectSpaceFilter("")}
                      className="hover:opacity-75"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}

                {tagParam ? (
                  <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-medium">
                    <span>#{tagParam}</span>
                    <button
                      type="button"
                      aria-label="清除标签筛选"
                      onClick={clearTagFilter}
                      className="hover:opacity-75"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ) : null}

                {(activeCollection || tagParam) && overview ? (
                  <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                    全库共 {overview.sources} 份
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="relative w-44 sm:w-56">
                  <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing && query.trim()) {
                        e.preventDefault();
                        navigate(`/search?q=${encodeURIComponent(query.trim())}`);
                      }
                    }}
                    placeholder="筛选标题或回车全局检索…"
                    aria-label="筛选资料"
                    className="w-full h-7 pl-8 pr-7 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:bg-[var(--bg-surface)] focus:border-[var(--accent)] focus:outline-none transition-colors"
                  />
                  {query ? (
                    <button
                      type="button"
                      aria-label="清空搜索"
                      onClick={() => handleQueryChange("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </label>

                <div className="hidden lg:flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]">
                  {typeFilters.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setActiveType(t)}
                      className={cn(
                        "h-6 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap",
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
                  aria-pressed={archivedOnly}
                  title={archivedOnly ? "当前仅显示已归档资料，点击返回全部资料" : "只显示已归档资料"}
                  onClick={toggleArchivedOnly}
                  className={cn(
                    "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-xs transition-colors whitespace-nowrap",
                    archivedOnly
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]",
                  )}
                >
                  <Archive className="h-3.5 w-3.5" />
                  已归档
                  {(overview?.archived_sources ?? 0) > 0 ? (
                    <span className="tabular-nums opacity-80">{overview?.archived_sources}</span>
                  ) : null}
                </button>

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
                    "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap",
                    studySelectMode
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]",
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

                <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]">
                  <SimpleTooltip label="按时间平铺">
                    <button
                      type="button"
                      aria-label="按时间分组"
                      aria-pressed={groupBy === "date"}
                      onClick={() => setGroupBy("date")}
                      className={cn(
                        "h-6 px-2 inline-flex items-center gap-1 rounded-md text-xs font-medium transition-colors",
                        groupBy === "date"
                          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <Clock className="h-3 w-3" />
                      <span className="hidden xl:inline">时间</span>
                    </button>
                  </SimpleTooltip>
                  <SimpleTooltip label="按文件夹目录折叠分组">
                    <button
                      type="button"
                      aria-label="按目录分组"
                      aria-pressed={groupBy === "folder"}
                      onClick={() => setGroupBy("folder")}
                      className={cn(
                        "h-6 px-2 inline-flex items-center gap-1 rounded-md text-xs font-medium transition-colors",
                        groupBy === "folder"
                          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <Folder className="h-3 w-3" />
                      <span className="hidden xl:inline">目录</span>
                    </button>
                  </SimpleTooltip>
                </div>

                <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]">
                  <SimpleTooltip label="网格视图">
                    <button
                      type="button"
                      aria-label="网格视图"
                      aria-pressed={libraryView === "grid"}
                      onClick={() => setLibraryView("grid")}
                      className={cn(
                        "h-6 w-6 inline-flex items-center justify-center rounded-md transition-colors",
                        libraryView === "grid"
                          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                  </SimpleTooltip>
                  <SimpleTooltip label="列表视图">
                    <button
                      type="button"
                      aria-label="列表视图"
                      aria-pressed={libraryView === "list"}
                      onClick={() => setLibraryView("list")}
                      className={cn(
                        "h-6 w-6 inline-flex items-center justify-center rounded-md transition-colors",
                        libraryView === "list"
                          ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <ListIcon className="h-3.5 w-3.5" />
                    </button>
                  </SimpleTooltip>
                </div>
              </div>
            </div>

            {/* Multi-Select Study & Batch Management Bar */}
            {studySelectMode || selectedIds.length > 0 ? (
              <div className="mx-4 sm:mx-6 mt-2.5 px-4 py-2 rounded-xl bg-[var(--accent-soft)] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
                  <Layers className="h-4 w-4 shrink-0" />
                  {selectedIds.length > 0 ? (
                    <span className="font-medium tabular-nums">已选择 {selectedIds.length} 份资料</span>
                  ) : (
                    <span>点选多份资料，发起跨资料伴读、批量归入专题空间或批量归档</span>
                  )}
                  {filtered.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const filteredIds = filtered.map((s) => s.id);
                        const allPicked = filteredIds.every((id) => selectedIds.includes(id));
                        setSelectedIds(allPicked ? [] : filteredIds);
                      }}
                      className="text-xs underline underline-offset-2 opacity-85 hover:opacity-100 ml-1"
                    >
                      {filtered.every((s) => selectedIds.includes(s.id)) ? "取消全选" : "全选当前"}
                    </button>
                  ) : null}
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

                  <Popover open={batchSpaceOpen} onOpenChange={setBatchSpaceOpen}>
                    <PopoverTrigger asChild>
                      <Button size="sm" variant="secondary" disabled={selectedIds.length === 0}>
                        <FolderPlus className="h-3.5 w-3.5" />
                        归入 / 移出专题空间
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" sideOffset={6} className="w-72 p-2.5 rounded-2xl space-y-2">
                      <p className="px-1 text-xs font-semibold text-[var(--ink-primary)]">
                        管理所选 {selectedIds.length} 份资料的专题空间归属
                      </p>
                      {collections.length > 0 ? (
                        <ul className="max-h-52 overflow-y-auto space-y-1">
                          {collections.map((col) => {
                            const matchedCount = selectedIds.filter((id) =>
                              col.sourceIds.includes(id),
                            ).length;
                            const allIn = matchedCount === selectedIds.length;
                            return (
                              <li
                                key={col.id}
                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-xs"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: col.color }}
                                  />
                                  <span className="truncate text-[var(--ink-primary)]">{col.name}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const mode = allIn ? "remove" : "add";
                                    const ok = await batchUpdateCollectionSources(
                                      col.id,
                                      selectedIds,
                                      mode,
                                    );
                                    if (ok) {
                                      pushToast({
                                        kind: "success",
                                        title:
                                          mode === "add"
                                            ? `已将 ${selectedIds.length} 份资料加入「${col.name}」`
                                            : `已从「${col.name}」移出 ${selectedIds.length} 份资料`,
                                      });
                                    }
                                  }}
                                  className={cn(
                                    "px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 transition-colors",
                                    allIn
                                      ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                      : "bg-[var(--accent-soft)] text-[var(--accent)]",
                                  )}
                                >
                                  {allIn ? "全部移出" : matchedCount > 0 ? "补齐加入" : "批量加入"}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="px-1 text-xs text-[var(--ink-muted)]">暂无专题空间，可在下方新建并直接归入。</p>
                      )}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const clean = batchSpaceName.trim();
                          if (!clean) return;
                          const created = await createCollection(clean, undefined, selectedIds);
                          if (created) {
                            setBatchSpaceName("");
                            setBatchSpaceOpen(false);
                            pushToast({
                              kind: "success",
                              title: `已新建专题空间「${created.name}」并归入 ${selectedIds.length} 份资料`,
                            });
                          }
                        }}
                        className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-default)]"
                      >
                        <input
                          value={batchSpaceName}
                          onChange={(e) => setBatchSpaceName(e.target.value)}
                          placeholder="新建专题空间名称…"
                          className="flex-1 min-w-0 h-7 px-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                        />
                        <Button size="sm" variant="primary" type="submit" disabled={!batchSpaceName.trim()} className="h-7 px-2.5 text-xs">
                          新建
                        </Button>
                      </form>
                    </PopoverContent>
                  </Popover>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={archivedOnly || selectedIds.length === 0 || batchArchiving}
                    onClick={() => void handleBatchArchiveSelected()}
                  >
                    {batchArchiving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                    批量归档
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setStudySelectMode(false);
                      setSelectedIds([]);
                      setBatchSpaceOpen(false);
                    }}
                  >
                    退出
                  </Button>
                </div>
              </div>
            ) : null}

            {/* Main Grid / List Stream */}
            <div
              ref={listScrollRef}
              onScroll={handleLibraryScroll}
              className="flex-1 min-h-0 overflow-y-auto"
            >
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
              ) : sources.length === 0 && !debouncedQuery && activeType === "全部" && !spaceParam && !tagParam ? (
                archivedOnly ? (
                  <EmptyState
                    icon={<Archive className="h-5 w-5" />}
                    title="暂无已归档资料"
                    description="把暂时不常读的资料归档后，会集中收纳在这里，随时可一键恢复。"
                    action={
                      <Button size="sm" variant="secondary" onClick={toggleArchivedOnly}>
                        返回全部资料
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    illustration={<LibraryEmptyArt />}
                    title="资料库还是空的"
                    description="把 PDF、DOCX、Markdown、网页或本地文件夹放入此处，随时检索、阅读与划线批注。"
                    action={
                      <Button variant="primary" onClick={() => setImportOpen(true)}>
                        <Plus className="h-4 w-4" />
                        放入第一份资料
                      </Button>
                    }
                  />
                )
              ) : filtered.length === 0 ? (
                <EmptyState
                  icon={<Search className="h-5 w-5" />}
                  title="没有匹配的资料"
                  description="调整搜索词、阅读状态、专题空间或格式筛选即可查看全部资料。"
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        handleQueryChange("");
                        setReadingFlow("all");
                        setActiveType("全部");
                        selectSpaceFilter("");
                        if (tagParam) clearTagFilter();
                      }}
                    >
                      显示全部资料
                    </Button>
                  }
                />
              ) : libraryView === "grid" ? (
                groupBy === "folder" ? (
                  <div style={{ maxWidth: 1680 }} className="mx-auto px-5 sm:px-8 py-5 space-y-6">
                    {folderGroups.map((folder) => {
                      const collapsed = Boolean(collapsedFolders[folder.key]);
                      return (
                        <section key={folder.key} className="space-y-3">
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-default)]">
                            <button
                              type="button"
                              onClick={() => toggleFolderCollapsed(folder.key)}
                              title={folder.fullPath || folder.label}
                              className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors min-w-0"
                            >
                              {collapsed ? (
                                <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                              )}
                              <FolderOpen className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                              <span className="truncate">{folder.label}</span>
                              <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--ink-muted)] tabular-nums shrink-0">
                                {folder.items.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => askSources(folder.items, `目录：${folder.label}`)}
                              className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors shrink-0"
                            >
                              <MessageSquare className="h-3 w-3" />
                              本目录联读
                            </button>
                          </div>
                          {!collapsed ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                              {folder.items.map((source) => {
                                const title = cleanDisplayTitle(source.title || source.source_name);
                                const isSelected = selectedIds.includes(source.id);
                                const isArchived = Boolean(source.archived_at);
                                const isHighlighted = flashHighlightId === source.id;
                                const flipKey = `grid:${source.id}`;
                                return (
                                  <div
                                    key={source.id}
                                    ref={getSourceFlipRef(flipKey)}
                                    data-source-id={source.id}
                                    className={cn(isHighlighted && "v2-source-highlighted")}
                                    onContextMenu={(e) => openSourceContextMenu(e, source, title, isArchived)}
                                  >
                                    <BookCoverCard
                                      source={source}
                                      title={title}
                                      coverOverride={sourceCoversById[source.id]}
                                      exLibris={exLibrisBySource[source.id]}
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
                          ) : null}
                        </section>
                      );
                    })}
                  </div>
                ) : (
                <div
                  style={{ maxWidth: 1680 }}
                  className="mx-auto px-5 sm:px-8 py-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
                >
                  {filtered.map((source) => {
                    const title = cleanDisplayTitle(source.title || source.source_name);
                    const isSelected = selectedIds.includes(source.id);
                    const isArchived = Boolean(source.archived_at);
                    const isHighlighted = flashHighlightId === source.id;
                    const flipKey = `grid:${source.id}`;
                    return (
                      <div
                        key={source.id}
                        ref={getSourceFlipRef(flipKey)}
                        data-source-id={source.id}
                        className={cn(isHighlighted && "v2-source-highlighted")}
                        onContextMenu={(e) => openSourceContextMenu(e, source, title, isArchived)}
                      >
                        <BookCoverCard
                          source={source}
                          title={title}
                          coverOverride={sourceCoversById[source.id]}
                          exLibris={exLibrisBySource[source.id]}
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
                )
              ) : (
                <div style={{ maxWidth: 1480 }} className="py-4 px-5 sm:px-8 mx-auto">
                  {(groupBy === "folder"
                    ? folderGroups.map((f) => ({
                        key: f.key,
                        label: f.label,
                        fullPath: f.fullPath,
                        items: f.items,
                        isFolder: true,
                      }))
                    : groupedFiltered.map((g) => ({
                        key: g.label,
                        label: g.label,
                        fullPath: "",
                        items: g.items,
                        isFolder: false,
                      }))
                  ).map((group) => {
                    const collapsed = group.isFolder && Boolean(collapsedFolders[group.key]);
                    return (
                    <section key={group.key} className="mb-6">
                      <div className="px-3 py-2 flex items-center justify-between text-xs font-semibold text-[var(--ink-muted)] border-b border-[var(--border-default)] mb-1.5">
                        {group.isFolder ? (
                          <button
                            type="button"
                            onClick={() => toggleFolderCollapsed(group.key)}
                            title={group.fullPath || group.label}
                            className="inline-flex items-center gap-1.5 text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors min-w-0"
                          >
                            {collapsed ? (
                              <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
                            )}
                            <FolderOpen className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                            <span className="truncate">{group.label}</span>
                          </button>
                        ) : (
                          <span>{group.label}</span>
                        )}
                        <div className="flex items-center gap-3 shrink-0">
                          {group.isFolder ? (
                            <button
                              type="button"
                              onClick={() => askSources(group.items, `目录：${group.label}`)}
                              className="inline-flex items-center gap-1 text-xs font-normal text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors"
                            >
                              <MessageSquare className="h-3 w-3" />
                              本目录联读
                            </button>
                          ) : null}
                          <span className="tabular-nums">{group.items.length} 份资料</span>
                        </div>
                      </div>
                      {!collapsed ? (
                      <div className="space-y-1">
                        {group.items.map((source) => {
                          const rawTitle = cleanDisplayTitle(source.title || source.source_name);
                          const meta = extractSourceDisplayMeta(source);
                          const hasCustomTitle =
                            rawTitle &&
                            rawTitle !== source.source_name &&
                            !/^[a-z0-9_.-]{1,36}$/i.test(rawTitle);
                          const title = hasCustomTitle ? rawTitle : meta.displayTitle;
                          const itemSpaces = collections.filter((c) => c.sourceIds.includes(source.id));
                          const isSelected = selectedIds.includes(source.id);
                          const isPeeked = peekId === source.id;
                          const isHighlighted = flashHighlightId === source.id;
                          const isArchived = Boolean(source.archived_at);
                          const runningTask = activeTaskBySource.get(source.id);
                          const readPct = readingProgress[source.id] ?? 0;
                          const graphCount = getGraphCount(source);
                          const annotationCount = getAnnotationCount(source.id);
                          const flipKey = `list:${source.id}`;

                          return (
                            <div
                              key={source.id}
                              ref={getSourceFlipRef(flipKey)}
                              data-source-id={source.id}
                              onClick={() => {
                                if (studySelectMode) toggleSelect(source.id);
                                else setPeekId(source.id);
                              }}
                              onDoubleClick={() => {
                                if (!studySelectMode) openWorkspace(source);
                              }}
                              onContextMenu={(e) =>
                                openSourceContextMenu(e, source, title, isArchived)
                              }
                              className={cn(
                                "group px-3.5 py-3 rounded-xl flex items-center gap-3.5 transition-colors cursor-pointer",
                                isHighlighted && "v2-source-highlighted",
                                isSelected
                                  ? "bg-[var(--accent-soft)]"
                                  : isPeeked
                                    ? "bg-[var(--bg-subtle)]"
                                    : "hover:bg-[var(--bg-subtle)]",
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

                              {/* Color-coded File Format Icon Tile */}
                              <span
                                className="h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: `${meta.formatTint}14`,
                                  color: meta.formatTint,
                                }}
                              >
                                <FormatGlyph format={meta.format} className="h-4 w-4" />
                              </span>

                              {/* Rich Title + Filename Pill + 1-Line Clean Excerpt */}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (studySelectMode) toggleSelect(source.id);
                                      else openWorkspace(source);
                                    }}
                                    className="text-sm font-semibold text-[var(--ink-primary)] truncate hover:text-[var(--accent)] transition-colors text-left"
                                  >
                                    {title}
                                  </button>
                                  {meta.fileName ? (
                                    <span
                                      style={{ maxWidth: 180 }}
                                      className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--ink-muted)] shrink-0 truncate"
                                    >
                                      {meta.folderName ? `${meta.folderName}/${meta.fileName}` : meta.fileName}
                                    </span>
                                  ) : null}
                                  {exLibrisBySource[source.id] ? (
                                    <span
                                      title={
                                        exLibrisBySource[source.id].reflection ||
                                        "已落印收藏"
                                      }
                                      className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-[var(--warm-soft)] text-[var(--warm)] text-[11px] font-medium shrink-0"
                                    >
                                      <Stamp className="h-2.5 w-2.5" />
                                      已落印
                                    </span>
                                  ) : null}
                                  {isArchived ? <Badge variant="neutral">已归档</Badge> : null}
                                </div>
                                {meta.excerpt ? (
                                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)] truncate">
                                    {meta.excerpt}
                                  </p>
                                ) : null}
                              </div>

                              {/* Structured Right Metadata Columns */}
                              <div className="hidden md:flex items-center gap-4 shrink-0 text-xs text-[var(--ink-muted)] tabular-nums">
                                {itemSpaces.length > 0 ? (
                                  <span
                                    style={{ maxWidth: 140 }}
                                    className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--ink-secondary)] truncate"
                                  >
                                    <span
                                      className="h-1.5 w-1.5 rounded-full shrink-0"
                                      style={{ backgroundColor: itemSpaces[0].color }}
                                    />
                                    <span className="truncate">{itemSpaces[0].name}</span>
                                  </span>
                                ) : null}

                                <span
                                  className="v2-lib-fmt-badge inline-flex items-center justify-center h-5 px-2 rounded-md text-[11px] font-semibold"
                                  style={{
                                    backgroundColor: `${meta.formatTint}14`,
                                    color: meta.formatTint,
                                  }}
                                >
                                  {meta.format}
                                </span>

                                <div className="w-20 flex items-center gap-1.5">
                                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-app)] overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${Math.min(100, readPct)}%`,
                                        backgroundColor: readPct >= 95 ? "var(--ok)" : "var(--accent)",
                                      }}
                                    />
                                  </div>
                                  <span className="w-8 text-right text-[11px]">
                                    {readPct > 0 ? `${readPct}%` : "未读"}
                                  </span>
                                </div>

                                <div className="hidden lg:flex items-center gap-2.5 w-20 justify-end">
                                  {annotationCount > 0 ? (
                                    <span className="inline-flex items-center gap-0.5" title="划线批注数">
                                      <Highlighter className="h-3 w-3" />
                                      {annotationCount}
                                    </span>
                                  ) : null}
                                  {graphCount > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 text-[var(--accent)]" title="关联脉络数">
                                      <GitBranch className="h-3 w-3" />
                                      {graphCount}
                                    </span>
                                  ) : null}
                                </div>

                                <span className="w-12 text-right">
                                  {source.captured_at ? formatShortDate(source.captured_at) : "—"}
                                </span>
                              </div>

                              <div className="hidden sm:flex items-center gap-2 shrink-0">
                                {runningTask ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      focusTask(runningTask.id);
                                    }}
                                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium tabular-nums"
                                  >
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    {Math.round(runningTask.progress ?? 0)}%
                                  </button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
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
                      ) : null}
                    </section>
                    );
                  })}
                </div>
              )}

              {hasNextPage ? (
                <div className="py-5 flex justify-center">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isFetchingNextPage}
                    onClick={() => void fetchNextPage()}
                  >
                    {isFetchingNextPage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {isFetchingNextPage ? "正在加载更多…" : "加载更多资料"}
                  </Button>
                </div>
              ) : null}
            </div>
          </>
        )}

        {/* Right-Sliding Source Peek Sheet */}
        <Sheet
          open={Boolean(peekSource)}
          onOpenChange={(open) => {
            if (!open) setPeekId(null);
          }}
        >
          {peekSource ? (() => {
            const pTitle = cleanDisplayTitle(peekSource.title || peekSource.source_name);
            const pSummary = cleanPlainSummary(peekSource.summary, 320);
            const pChunks = sourceChunkCount(peekSource);
            const pAnnotations = getAnnotationCount(peekSource.id);
            const pReadPct = readingProgress[peekSource.id] ?? 0;
            return (
              <SheetContent side="right" aria-label="资料速览">
                <SheetHeader className="pr-8">
                  <span className="text-xs font-medium text-[var(--accent)]">
                    {sourceTypeLabel(peekSource.type)}
                    {peekSource.archived_at ? " · 已归档" : ""}
                  </span>
                  <SheetTitle className="leading-snug">{pTitle}</SheetTitle>
                  <SheetDescription className="tabular-nums">
                    第 {peekSource.version || 1} 版 · {pChunks} 片段
                    {pReadPct > 0 ? ` · 已读 ${pReadPct}%` : ""}
                  </SheetDescription>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                  {pSummary ? (
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      {pSummary}
                    </p>
                  ) : null}

                  <div className="space-y-2">
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => {
                        setPeekId(null);
                        openWorkspace(peekSource);
                      }}
                    >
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
                        onClick={() => {
                          setPeekId(null);
                          askSources([peekSource], pTitle);
                        }}
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        发起伴读
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => openDetachedSource(peekSource, pTitle)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      拆出为独立桌面窗口
                    </Button>
                  </div>

                  {peekGraphs.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                        关联线索白板（{peekGraphs.length}）
                      </p>
                      <ul className="space-y-1.5">
                        {peekGraphs.slice(0, 5).map((g) => (
                          <li key={g.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setPeekId(null);
                                navigate(`/knowledge?graph=${encodeURIComponent(g.id)}`);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] text-left transition-colors"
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

                  {peekCollections.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">所属专题空间</p>
                      <div className="flex flex-wrap gap-1.5">
                        {peekCollections.map((col) => (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => {
                              setPeekId(null);
                              openCollectionInLibrary(col.id);
                            }}
                            className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: col.color }}
                            />
                            {col.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <dl className="pt-3 border-t border-[var(--border-default)] space-y-2 text-xs text-[var(--ink-muted)] tabular-nums">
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
                    <div className="flex items-center justify-between gap-2">
                      <dt>划线摘录</dt>
                      <dd className="text-[var(--ink-secondary)]">{pAnnotations} 条</dd>
                    </div>
                    {peekSource.captured_at ? (
                      <div className="flex items-center justify-between gap-2">
                        <dt>收入时间</dt>
                        <dd className="text-[var(--ink-secondary)]">
                          {formatShortDate(peekSource.captured_at)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              </SheetContent>
            );
          })() : null}
        </Sheet>

        <MoveToTrashDialog
          type="source"
          target={trashTarget}
          onClose={() => setTrashTarget(null)}
          onMoved={clearSourceSelection}
        />

        <SourceCustomizeDialog
          source={customizeSource}
          initialCover={customizeSource ? sourceCoversById[customizeSource.id] : undefined}
          onClose={() => setCustomizeSource(null)}
          onSave={handleSaveSourceCustomization}
        />
      </div>
    </TooltipProvider>
  );
}
