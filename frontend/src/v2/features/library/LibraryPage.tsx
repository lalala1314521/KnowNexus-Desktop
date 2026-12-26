import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Sparkles,
  Stamp,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../../api";
import { OrganizationDialog } from "./OrganizationDialog";
import { useOrganization } from "./useOrganization";
import type { SourceSummary } from "../../../types";
import {
  useGraphsQuery,
  useInvalidateWorkspace,
  useLibraryOverviewQuery,
  useLibraryPageQuery,
} from "../../api/queries";
import { useDebouncedValue } from "../search/useSearchQuery";
import {
  ExLibrisSeal,
  FormatPaperIcon,
  GlassFolder,
  LiquidGlassDock,
  ReadingStatusBadge,
  formatHumanRelativeTime,
  type LiquidGlassOrbAction,
} from "../../components/tactile";
import { animateSpatialZoom } from "../../components/tactile/optics";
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
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { copyPlainText, desktopBridge, isTauriDesktop } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  cleanPlainSummary,
  errorMessage,
  extractSourceDisplayMeta,
  groupSourcesByFolder,
  indexStatusLabel,
  matchesFuzzySourceQuery,
  resolveSourceFormat,
  sourceChunkCount,
  sourceTypeLabel,
} from "../../lib/format";
import { scrollIntoViewSafe, useFlipList } from "../../lib/motion";
import { formatObjectEmbed } from "../../lib/noteSyntax";
import { matchesReadingFlow } from "../../lib/studioLogic";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore, type SourceCoverOverride } from "../../stores/uiStore";
import "../../styles/library.css";
import { BookCoverCard } from "./BookCoverCard";
import {
  LibraryContextStrip,
  LibraryToolbar,
  type LibraryGroupMode,
  type LibraryReadingFilter,
  type LibrarySortKey,
  type LibrarySpaceTab,
} from "./LibraryToolbar";
import { SourceCustomizeDialog } from "./SourceCustomizeDialog";
import { MoveToTrashDialog } from "../trash/MoveToTrashDialog";

const LazyNotesWallView = lazy(() =>
  import("./NotesWallView").then((m) => ({ default: m.NotesWallView })),
);

const BASE_TYPES = ["全部", "PDF", "MD", "DOCX", "URL", "TXT"];

function triggerFolderCustomizer(folderEl: HTMLElement | null): void {
  const trigger = folderEl?.querySelector<HTMLButtonElement>(
    '.kn-folder-quick-actions > button[title="自定义玻璃釉色与浮雕符号"]',
  );
  trigger?.click();
}

function indexBadgeVariant(status?: string | null): "success" | "warning" | "danger" | "neutral" {
  if (status === "ready") return "success";
  if (status === "building" || status === "pending") return "warning";
  if (status === "failed" || status === "needs_rebuild") return "danger";
  return "neutral";
}

function resolveSourceHeadline(
  source: SourceSummary,
  meta?: ReturnType<typeof extractSourceDisplayMeta>,
): string {
  const resolvedMeta = meta ?? extractSourceDisplayMeta(source);
  const rawTitle = cleanDisplayTitle(source.title || source.source_name);
  const hasCustomTitle =
    rawTitle && rawTitle !== source.source_name && !/^[a-z0-9_.-]{1,36}$/i.test(rawTitle);
  return hasCustomTitle ? rawTitle : resolvedMeta.displayTitle;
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
  const folderOriginRectRef = useRef<DOMRect | null>(null);
  const drilledStageRef = useRef<HTMLDivElement | null>(null);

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

  const clearArchivedOnly = useCallback(() => {
    updateParams((next) => {
      next.delete("archived");
      next.delete("include_archived");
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
  const {
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = libraryPage;
  const { data: allGraphs = [] } = useGraphsQuery(false);
  const invalidateWorkspace = useInvalidateWorkspace();
  const organization = useOrganization();
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const libraryView = useUiStore((s) => s.libraryView);
  const setLibraryView = useUiStore((s) => s.setLibraryView);
  const readingProgress = useUiStore((s) => s.readingProgressBySource);
  const exLibrisBySource = useUiStore((s) => s.exLibrisBySource);
  const stampExLibris = useUiStore((s) => s.stampExLibris);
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
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);

  const [creatingCollection, setCreatingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchSelectMode, setBatchSelectMode] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [groupBy, setGroupBy] = useState<LibraryGroupMode>("folder");
  const [sortBy, setSortBy] = useState<LibrarySortKey>("recent");
  const [activeFolderKey, setActiveFolderKey] = useState<string | null>(null);
  const [activeFolderLabel, setActiveFolderLabel] = useState("");
  const [peekId, setPeekId] = useState<string | null>(null);
  const [flashHighlightId, setFlashHighlightId] = useState<string | null>(null);
  const handledHighlightRef = useRef<string>("");

  const isBatchSelecting = batchSelectMode || selectedIds.length > 0;

  // Reset drilled folder, scroll-edge fusion, and empty batch mode on tab/space switch
  useEffect(() => {
    setActiveFolderKey(null);
    setActiveFolderLabel("");
    setHeaderScrolled(false);
    if (activeSpace !== "all") {
      setBatchSelectMode(false);
    }
  }, [spaceParam, activeSpace]);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const hydrateMultipleFromServer = useAnnotationStore((s) => s.hydrateMultipleFromServer);
  const hydrateAllFromServer = useAnnotationStore((s) => s.hydrateAllFromServer);

  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
  const tasks = useTaskStore((s) => s.tasks);
  const focusTask = useTaskStore((s) => s.focusTask);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const hydratedKeysRef = useRef<Set<string>>(new Set());

  // Hydrate server annotations cleanly with bounded concurrency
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
      if (
        t.sourceId &&
        (t.status === "parsing" || t.status === "generating") &&
        !map.has(t.sourceId)
      ) {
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

  // Restore scroll position on return to the library (skip when deep-linking via ?highlight=)
  useEffect(() => {
    const el = listScrollRef.current;
    if (!el || isLoading || highlightParam) return;
    try {
      const saved = Number(window.sessionStorage.getItem("nexus-v2:library-scroll") || "0");
      if (Number.isFinite(saved) && saved > 0) {
        el.scrollTop = saved;
        setHeaderScrolled(saved > 6);
      } else {
        setHeaderScrolled(false);
      }
    } catch {
      // Non-fatal in restricted storage.
    }
  }, [isLoading, activeSpace, highlightParam]);

  const handlePaneScroll = useCallback((scrollTop: number) => {
    const nextScrolled = scrollTop > 6;
    setHeaderScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
  }, []);

  const handleLibraryScroll = () => {
    const el = listScrollRef.current;
    if (!el) return;
    handlePaneScroll(el.scrollTop);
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
    typeof source.graph_count === "number"
      ? source.graph_count
      : (graphCountBySource.get(source.id) ?? 0);

  const getAnnotationCount = (sourceId: string): number =>
    annotationCountBySource.get(sourceId) ?? 0;

  const typeFilters = useMemo(() => {
    const present = new Set(sources.map((s) => resolveSourceFormat(s)));
    return Array.from(new Set([...BASE_TYPES, ...present]));
  }, [sources]);

  const activeCollection = useMemo(
    () => (spaceParam ? (collections.find((c) => c.id === spaceParam) ?? null) : null),
    [collections, spaceParam],
  );

  // Server already filters by q / type / space_id / tag; keep light client refinement aligned with real format & fuzzy search.
  const scopedSources = useMemo(() => {
    return sources.filter((source) => {
      const fmt = resolveSourceFormat(source);
      if (
        activeType !== "全部" &&
        fmt !== activeType &&
        sourceTypeLabel(source.type) !== activeType
      ) {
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

  const sortedFiltered = useMemo(() => {
    if (sortBy === "recent") return filtered;
    const copy = [...filtered];
    if (sortBy === "title") {
      copy.sort((a, b) =>
        resolveSourceHeadline(a).localeCompare(resolveSourceHeadline(b), "zh-CN"),
      );
      return copy;
    }
    copy.sort((a, b) => {
      const scoreA = exLibrisBySource[a.id] ? 101 : (readingProgress[a.id] ?? 0);
      const scoreB = exLibrisBySource[b.id] ? 101 : (readingProgress[b.id] ?? 0);
      return scoreB - scoreA;
    });
    return copy;
  }, [filtered, sortBy, exLibrisBySource, readingProgress]);

  const folderGroups = useMemo(() => groupSourcesByFolder(sortedFiltered), [sortedFiltered]);
  const realFolders = useMemo(
    () => folderGroups.filter((f) => f.key !== "__root__"),
    [folderGroups],
  );
  const rootBucket = useMemo(
    () => folderGroups.find((f) => f.key === "__root__") ?? null,
    [folderGroups],
  );
  const activeFolder = useMemo(
    () => (activeFolderKey ? (realFolders.find((f) => f.key === activeFolderKey) ?? null) : null),
    [activeFolderKey, realFolders],
  );

  const inDrilledFolder = groupBy === "folder" && activeFolderKey !== null;
  const showFolderShelf = groupBy === "folder" && activeFolderKey === null && realFolders.length > 0;
  const currentFolderName = activeFolder?.label || activeFolderLabel || "目录";

  const visibleFlatItems = useMemo(() => {
    if (inDrilledFolder) return activeFolder?.items ?? [];
    if (showFolderShelf) return rootBucket?.items ?? [];
    return sortedFiltered;
  }, [inDrilledFolder, activeFolder, showFolderShelf, rootBucket, sortedFiltered]);

  const visibleIds = useMemo(() => visibleFlatItems.map((s) => s.id), [visibleFlatItems]);
  const selectedVisibleCount = useMemo(
    () => visibleIds.filter((id) => selectedIds.includes(id)).length,
    [visibleIds, selectedIds],
  );
  const allVisibleSelected = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const someVisibleSelected = selectedVisibleCount > 0 && !allVisibleSelected;

  const dockSelectPoolIds = useMemo(
    () => (visibleIds.length > 0 ? visibleIds : sortedFiltered.map((s) => s.id)),
    [visibleIds, sortedFiltered],
  );
  const allDockPoolSelected =
    dockSelectPoolIds.length > 0 && dockSelectPoolIds.every((id) => selectedIds.includes(id));

  const activeFilterCount =
    (readingFlow !== "all" ? 1 : 0) + (activeType !== "全部" ? 1 : 0) + (archivedOnly ? 1 : 0);

  const archivableSelectedCount = useMemo(
    () => sources.filter((s) => selectedIds.includes(s.id) && !s.archived_at).length,
    [sources, selectedIds],
  );

  // Smooth FLIP reflow on filter / archive / restore in both grid and list views
  const sourceFlipKeys = useMemo(
    () => visibleFlatItems.map((s) => `${libraryView}:${s.id}`),
    [visibleFlatItems, libraryView],
  );
  const getSourceFlipRef = useFlipList<HTMLDivElement>(sourceFlipKeys);

  const collectionFlipKeys = useMemo(() => collections.map((c) => c.id), [collections]);
  const getCollectionFlipRef = useFlipList<HTMLElement>(collectionFlipKeys);

  // Scroll to and briefly highlight matching source card/row when arriving via ?highlight=<id>
  useEffect(() => {
    if (!highlightParam) {
      handledHighlightRef.current = "";
      setFlashHighlightId(null);
      return;
    }
    if (activeSpace !== "all") return;
    if (!sortedFiltered.some((s) => s.id === highlightParam)) return;

    // If the highlighted source sits inside a directory folder on the shelf, auto-drill into it
    if (showFolderShelf) {
      const ownerFolder = realFolders.find((f) => f.items.some((s) => s.id === highlightParam));
      if (ownerFolder) {
        setActiveFolderKey(ownerFolder.key);
        setActiveFolderLabel(ownerFolder.label);
        return;
      }
    }

    const token = `${highlightParam}:${libraryView}:${activeFolderKey ?? "root"}`;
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
  }, [highlightParam, activeSpace, sortedFiltered, libraryView, showFolderShelf, realFolders, activeFolderKey]);

  const peekSource = useMemo(
    () =>
      peekId
        ? (sortedFiltered.find((s) => s.id === peekId) ??
            sources.find((s) => s.id === peekId) ??
            null)
        : null,
    [sortedFiltered, sources, peekId],
  );
  const peekGraphs = useMemo(
    () => (peekSource ? allGraphs.filter((g) => g.source_id === peekSource.id) : []),
    [allGraphs, peekSource],
  );
  const peekCollections = useMemo(
    () => (peekSource ? collections.filter((c) => c.sourceIds.includes(peekSource.id)) : []),
    [collections, peekSource],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAllVisible = () => {
    if (visibleIds.length === 0) return;
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSelectDockPool = () => {
    if (dockSelectPoolIds.length === 0) return;
    if (allDockPoolSelected) {
      setSelectedIds([]);
      setBatchSelectMode(false);
    } else {
      setSelectedIds(dockSelectPoolIds);
    }
  };

  const handleToggleBatchSelect = useCallback(() => {
    if (batchSelectMode || selectedIds.length > 0) {
      setBatchSelectMode(false);
      setSelectedIds([]);
      setBatchSpaceOpen(false);
    } else {
      setBatchSelectMode(true);
    }
  }, [batchSelectMode, selectedIds.length]);

  const handleGroupByChange = useCallback((mode: LibraryGroupMode) => {
    setGroupBy(mode);
    if (mode === "date") {
      setActiveFolderKey(null);
      setActiveFolderLabel("");
    }
  }, []);

  const handleStartCreateSpace = useCallback(() => {
    if (activeSpace !== "collections") {
      setActiveSpace("collections");
    }
    setCreatingCollection(true);
  }, [activeSpace, setActiveSpace]);

  const enterFolder = (folder: { key: string; label: string }, originRect?: DOMRect | null) => {
    folderOriginRectRef.current = originRect ?? null;
    setActiveFolderKey(folder.key);
    setActiveFolderLabel(folder.label);
    setHeaderScrolled(false);
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    if (!inDrilledFolder || !folderOriginRectRef.current || !drilledStageRef.current) return;
    const rect = folderOriginRectRef.current;
    folderOriginRectRef.current = null;
    return animateSpatialZoom(drilledStageRef.current, rect);
  }, [inDrilledFolder, activeFolderKey]);

  const exitFolder = () => {
    setActiveFolderKey(null);
    setActiveFolderLabel("");
  };

  const resetFilterPopover = () => {
    setReadingFlow("all");
    setActiveType("全部");
    if (archivedOnly) clearArchivedOnly();
    if (tagParam) clearTagFilter();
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
        setBatchSelectMode(false);
        setBatchSpaceOpen(false);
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

  // Stable refs + memoized bud action so LiquidGlassDock 2D SDF budding never jitters across renders
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const askSourcesRef = useRef(askSources);
  askSourcesRef.current = askSources;

  const resolveDroppedPreview = useCallback((sourceId: string) => {
    const found = sourcesRef.current.find((s) => s.id === sourceId);
    if (!found) return null;
    const itemMeta = extractSourceDisplayMeta(found);
    return {
      title: resolveSourceHeadline(found, itemMeta),
      format: itemMeta.format,
    };
  }, []);

  const batchDockBud = useMemo<LiquidGlassOrbAction>(
    () => ({
      icon: <Sparkles className="h-3.5 w-3.5" />,
      label: "联读",
      onClick: () => {
        const selectedSet = new Set(selectedIdsRef.current);
        const chosen = sourcesRef.current.filter((s) => selectedSet.has(s.id));
        askSourcesRef.current(chosen, `联读 ${chosen.length} 份资料`);
      },
    }),
    [],
  );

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

  const handleDropSourceIntoSpace = (col: (typeof collections)[number], sourceId: string) => {
    if (!sources.some((s) => s.id === sourceId)) return;
    if (col.sourceIds.includes(sourceId)) {
      pushToast({ kind: "info", title: `该资料已在专题空间「${col.name}」中` });
      return;
    }
    void toggleSourceInCollection(col.id, sourceId).then((ok) => {
      if (ok) {
        pushToast({ kind: "success", title: `已归入专题空间「${col.name}」` });
      }
    });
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
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: col.color }}
                    />
                    <span className="flex-1 truncate">{col.name}</span>
                    {inCol ? <Check className="h-3.5 w-3.5 text-[var(--accent)]" /> : null}
                  </DropdownMenuItem>
                );
              })}
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void handleArchiveToggle(source)}>
            {isArchived ? (
              <ArchiveRestore className="h-3.5 w-3.5" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
            {isArchived ? "取消归档" : "归档资料"}
          </DropdownMenuItem>
          <DropdownMenuItem danger onSelect={() => setTrashTarget({ id: source.id, title })}>
            <Trash2 className="h-3.5 w-3.5" />
            移入回收站
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="px-2.5 py-1.5 text-xs text-[var(--ink-muted)] tabular-nums flex items-center justify-between gap-3">
            <span>
              第 {source.version || 1} 版 · {chunks} 片段
            </span>
            <span>{indexStatusLabel(source.index_state?.status)}</span>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const renderMinimalTable = (items: SourceSummary[]) => (
    <div
      className="kn-minimal-table-wrap kn-lib-table"
      data-selecting={isBatchSelecting ? "true" : undefined}
    >
      <div className="kn-minimal-table-head" role="row">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            role="checkbox"
            aria-checked={
              allVisibleSelected ? true : someVisibleSelected ? "mixed" : false
            }
            aria-label={allVisibleSelected ? "取消全选当前列表" : "全选当前列表"}
            onClick={toggleSelectAllVisible}
            className="kn-lib-checkbox"
          >
            {allVisibleSelected ? (
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            ) : someVisibleSelected ? (
              <Minus className="h-2.5 w-2.5" strokeWidth={3} />
            ) : null}
          </button>
          <span>名称</span>
        </div>
        <span className="kn-minimal-col-hide-sm">阅读状态</span>
        <span className="kn-minimal-col-hide-sm">更新时间</span>
        <span aria-hidden="true" />
      </div>

      <div role="rowgroup">
        {items.map((source) => {
          const meta = extractSourceDisplayMeta(source);
          const title = resolveSourceHeadline(source, meta);
          const itemSpaces = collections.filter((c) => c.sourceIds.includes(source.id));
          const isSelected = selectedIds.includes(source.id);
          const isPeeked = peekId === source.id;
          const isHighlighted = flashHighlightId === source.id;
          const isArchived = Boolean(source.archived_at);
          const runningTask = activeTaskBySource.get(source.id);
          const readPct = readingProgress[source.id] ?? 0;
          const exLibris = exLibrisBySource[source.id];
          const annotationCount = getAnnotationCount(source.id);
          const primarySpace = itemSpaces[0] ?? null;
          const fallbackSubtitle = meta.folderName || meta.fileName;
          const flipKey = `list:${source.id}`;

          return (
            <div
              key={source.id}
              ref={getSourceFlipRef(flipKey)}
              role="row"
              data-source-id={source.id}
              data-selected={isSelected ? "true" : undefined}
              data-peeked={isPeeked ? "true" : undefined}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("application/x-knownexus-source-id", source.id);
                e.dataTransfer.setData("application/x-knownexus-source-title", title);
                e.dataTransfer.setData("application/x-knownexus-source-format", meta.format);
                e.dataTransfer.setData("text/plain", source.id);
                e.dataTransfer.effectAllowed = "link";
              }}
              onClick={() => (isBatchSelecting ? toggleSelect(source.id) : setPeekId(source.id))}
              onDoubleClick={() => openWorkspace(source)}
              onContextMenu={(e) => openSourceContextMenu(e, source, title, isArchived)}
              className={cn(
                "kn-minimal-row group",
                isHighlighted && "v2-source-highlighted",
              )}
            >
              {/* Column 1: Checkbox + Folded-Corner Paper Icon + Bold Title + Quiet 1-Line Subtitle */}
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  aria-label={`选择 ${title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(source.id);
                  }}
                  className="kn-lib-checkbox"
                >
                  {isSelected ? <Check className="h-2.5 w-2.5" strokeWidth={3} /> : null}
                </button>

                <FormatPaperIcon format={meta.format} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openWorkspace(source);
                      }}
                      className="kn-lib-row-title truncate"
                    >
                      {title}
                    </button>
                    {isArchived ? (
                      <span className="text-xs text-[var(--ink-muted)] shrink-0">
                        已归档
                      </span>
                    ) : null}
                    {runningTask ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          focusTask(runningTask.id);
                        }}
                        className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium tabular-nums shrink-0"
                      >
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        {Math.round(runningTask.progress ?? 0)}%
                      </button>
                    ) : null}
                  </div>
                  {primarySpace ? (
                    <div className="kn-lib-row-sub flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: primarySpace.color }}
                      />
                      <span className="truncate">{primarySpace.name}</span>
                    </div>
                  ) : fallbackSubtitle ? (
                    <p className="kn-lib-row-sub truncate">{fallbackSubtitle}</p>
                  ) : null}
                </div>
              </div>

              {/* Column 2: Clean 3-State Reading Status */}
              <div className="kn-minimal-col-hide-sm">
                <ReadingStatusBadge readPct={readPct} stamped={Boolean(exLibris)} />
              </div>

              {/* Column 3: Human Relative Timestamp */}
              <span className="kn-minimal-col-hide-sm text-xs text-[var(--ink-muted)] tabular-nums truncate">
                {formatHumanRelativeTime(source.captured_at)}
              </span>

              {/* Column 4: Wax-Glass Ex-Libris Seal / Hover Quick-Stamp + Overflow Menu */}
              <div
                className="flex items-center justify-end gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {exLibris ? (
                  <ExLibrisSeal
                    size="icon"
                    reflection={exLibris.reflection}
                    stampedAt={exLibris.stampedAt}
                    onClick={() => setPeekId(source.id)}
                  />
                ) : (
                  <SimpleTooltip label="一键落藏书印">
                    <button
                      type="button"
                      aria-label={`为《${title}》落藏书印`}
                      onClick={() => {
                        stampExLibris({
                          sourceId: source.id,
                          title,
                          reflection: "",
                          annotationCount,
                        });
                        pushToast({
                          kind: "success",
                          title: `已为《${title}》落藏书印`,
                        });
                      }}
                      className="kn-lib-stamp-ghost opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Stamp className="h-3.5 w-3.5" />
                    </button>
                  </SimpleTooltip>
                )}
                {renderSourceActionsMenu(source, title, isArchived)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderCoverGrid = (items: SourceSummary[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
      {items.map((source) => {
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
              selectionMode={isBatchSelecting}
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
  );

  if (isLegacyNotesTab) {
    return null;
  }

  const contextStrip = (
    <LibraryContextStrip
      inDrilledFolder={inDrilledFolder}
      currentFolderName={currentFolderName}
      folderFullPath={activeFolder?.fullPath}
      folderItemCount={visibleFlatItems.length}
      onAskCurrentFolder={() => askSources(visibleFlatItems, `目录：${currentFolderName}`)}
      activeCollection={activeCollection}
      onClearCollection={() => selectSpaceFilter("")}
      readingFlow={readingFlow}
      onClearReadingFlow={() => setReadingFlow("all")}
      activeType={activeType}
      onClearType={() => setActiveType("全部")}
      tagParam={tagParam}
      onClearTag={clearTagFilter}
      archivedOnly={archivedOnly}
      onClearArchived={clearArchivedOnly}
      totalOverviewSources={overview?.sources}
      batchSelectEmpty={batchSelectMode && selectedIds.length === 0}
      onSelectAllVisible={toggleSelectAllVisible}
      onExitBatchSelect={() => setBatchSelectMode(false)}
      onResetAll={resetFilterPopover}
    />
  );

  return (
    <TooltipProvider>
      <div className="relative flex flex-col flex-1 min-h-0 bg-[var(--bg-surface)]">
        {/* Apple Finder macOS Tahoe 26 Single-Row Unified Toolbar */}
        <OrganizationDialog {...organization.dialog} />
        <LibraryToolbar
          onOrganize={organization.show}
          scrolled={headerScrolled}
          activeSpace={activeSpace}
          onSpaceChange={setActiveSpace}
          totalSourceCount={sources.length}
          filteredCount={sortedFiltered.length}
          visibleCount={visibleFlatItems.length}
          collectionCount={collections.length}
          archivedCount={overview?.archived_sources ?? 0}
          activeCollection={activeCollection}
          inDrilledFolder={inDrilledFolder}
          currentFolderName={currentFolderName}
          onExitFolder={exitFolder}
          query={query}
          onQueryChange={handleQueryChange}
          onGlobalSearch={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)}
          filterPopoverOpen={filterPopoverOpen}
          onFilterPopoverOpenChange={setFilterPopoverOpen}
          activeFilterCount={activeFilterCount}
          readingFlow={readingFlow}
          onReadingFlowChange={setReadingFlow}
          flowCounts={flowCounts}
          typeFilters={typeFilters}
          activeType={activeType}
          onTypeChange={setActiveType}
          archivedOnly={archivedOnly}
          onToggleArchivedOnly={toggleArchivedOnly}
          onResetFilters={resetFilterPopover}
          libraryView={libraryView}
          onLibraryViewChange={setLibraryView}
          groupBy={groupBy}
          onGroupByChange={handleGroupByChange}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          isBatchSelecting={isBatchSelecting}
          onToggleBatchSelect={handleToggleBatchSelect}
          onNewSpace={handleStartCreateSpace}
          onImportOpen={() => setImportOpen(true)}
          onRefresh={() => void refetch()}
          isFetching={isFetching}
        />

        {/* Serendipity Mode (Lazy-Loaded NotesWallView) */}
        {activeSpace === "serendipity" ? (
          <div
            onScroll={(e) => handlePaneScroll(e.currentTarget.scrollTop)}
            className="flex-1 min-h-0 overflow-y-auto flex flex-col"
          >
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
          /* Thematic Collections View — Translucent 3D Frosted Glass Folder Shelf */
          <div
            onScroll={(e) => handlePaneScroll(e.currentTarget.scrollTop)}
            className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-7 max-w-6xl w-full mx-auto space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink-primary)]">专题空间</h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  按研究课题、课程或项目聚合资料，支持拖拽资料直接归类或一键发起空间伴读。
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
                    className="h-8 w-44 px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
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
              <div className="v2-section-group p-10 text-center space-y-3">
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
              <div className="kn-folder-shelf kn-folder-shelf-lg">
                {collections.map((col) => {
                  const members = sources.filter((s) => col.sourceIds.includes(s.id));
                  const spaceCount = members.length || col.sourceIds.length;
                  const previews = members.slice(0, 3).map((m) => ({
                    id: m.id,
                    title: resolveSourceHeadline(m),
                    format: resolveSourceFormat(m),
                    progress: readingProgress[m.id] ?? 0,
                  }));

                  const handleDeleteSpace = async () => {
                    const ok = await deleteCollection(col.id);
                    if (!ok) return;
                    if (spaceParam === col.id) selectSpaceFilter("");
                    pushToast({ kind: "info", title: `已删除专题空间「${col.name}」` });
                  };

                  return (
                    <div key={col.id} ref={getCollectionFlipRef(col.id)}>
                      <GlassFolder
                        customKey={`space:${col.id}`}
                        name={col.name}
                        count={spaceCount}
                        subtitle={`${spaceCount} 份资料`}
                        variant="space"
                        color={col.color}
                        size="lg"
                        previews={previews}
                        onClick={() => openCollectionInLibrary(col.id)}
                        onDropSourceId={(sourceId) => handleDropSourceIntoSpace(col, sourceId)}
                        resolveDroppedPreview={resolveDroppedPreview}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          const folderEl = e.currentTarget;
                          openContextMenu(
                            e.clientX,
                            e.clientY,
                            [
                              {
                                id: "open-space",
                                label: "进入专题空间",
                                onSelect: () => openCollectionInLibrary(col.id),
                              },
                              ...(members.length > 0
                                ? [
                                    {
                                      id: "ask-space",
                                      label: "空间伴读",
                                      onSelect: () => askSources(members, `空间：${col.name}`),
                                    },
                                  ]
                                : []),
                              {
                                id: "customize-space-folder",
                                label: "自定义颜色与符号",
                                onSelect: () => triggerFolderCustomizer(folderEl),
                              },
                              { id: "sep-space-del", separator: true },
                              {
                                id: "delete-space",
                                label: "删除专题空间",
                                danger: true,
                                onSelect: () => void handleDeleteSpace(),
                              },
                            ],
                            col.name,
                          );
                        }}
                        quickActions={
                          <>
                            {members.length > 0 ? (
                              <SimpleTooltip label={`空间伴读：${col.name}`}>
                                <button
                                  type="button"
                                  aria-label={`空间伴读：${col.name}`}
                                  onClick={() => askSources(members, `空间：${col.name}`)}
                                  className="kn-folder-action-btn"
                                >
                                  <MessageSquare className="h-3.5 w-3.5" />
                                </button>
                              </SimpleTooltip>
                            ) : null}
                            <SimpleTooltip label={`删除专题空间「${col.name}」`}>
                              <button
                                type="button"
                                data-danger="true"
                                aria-label={`删除专题空间 ${col.name}`}
                                onClick={() => void handleDeleteSpace()}
                                className="kn-folder-action-btn"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </SimpleTooltip>
                          </>
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Primary All Sources Space — Pure Calm Paper Canvas Directly Under Single-Row Header */
          <>
            <div
              ref={listScrollRef}
              onScroll={handleLibraryScroll}
              className={cn(
                "flex-1 min-h-0 overflow-y-auto",
                selectedIds.length > 0 && "pb-24",
              )}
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
              ) : sources.length === 0 &&
                !debouncedQuery &&
                activeType === "全部" &&
                !spaceParam &&
                !tagParam ? (
                <div
                  style={{ maxWidth: libraryView === "grid" ? 1680 : 1480 }}
                  className="mx-auto px-5 sm:px-7 pt-3"
                >
                  {contextStrip}
                  {archivedOnly ? (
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
                  )}
                </div>
              ) : sortedFiltered.length === 0 ? (
                <div
                  style={{ maxWidth: libraryView === "grid" ? 1680 : 1480 }}
                  className="mx-auto px-5 sm:px-7 pt-3"
                >
                  {contextStrip}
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
                          if (archivedOnly) clearArchivedOnly();
                          exitFolder();
                        }}
                      >
                        显示全部资料
                      </Button>
                    }
                  />
                </div>
              ) : inDrilledFolder ? (
                /* Drilled into a Specific Directory Folder (Apple Spatial Zoom Continuity) */
                <div
                  ref={drilledStageRef}
                  style={{ maxWidth: libraryView === "grid" ? 1680 : 1480 }}
                  className="mx-auto px-5 sm:px-7 pt-3 pb-6"
                >
                  {contextStrip}
                  {visibleFlatItems.length === 0 ? (
                    <EmptyState
                      icon={<FolderOpen className="h-5 w-5" />}
                      title={`目录「${currentFolderName}」下暂无匹配资料`}
                      description="当前筛选条件下该目录为空，可返回全部资料或清除筛选。"
                      action={
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="primary" onClick={exitFolder}>
                            返回全部资料
                          </Button>
                          {activeFilterCount > 0 || query || tagParam ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                handleQueryChange("");
                                resetFilterPopover();
                              }}
                            >
                              清除筛选
                            </Button>
                          ) : null}
                        </div>
                      }
                    />
                  ) : libraryView === "grid" ? (
                    renderCoverGrid(visibleFlatItems)
                  ) : (
                    renderMinimalTable(visibleFlatItems)
                  )}
                </div>
              ) : showFolderShelf ? (
                /* Desktop Natural Spatial Layout: 3D Frosted Glass Folders Above, Loose Files Below */
                <div
                  style={{ maxWidth: libraryView === "grid" ? 1680 : 1480 }}
                  className="mx-auto px-5 sm:px-7 pt-3 pb-6 space-y-7"
                >
                  {contextStrip}
                  <section aria-label="目录文件夹">
                    <div className="kn-lib-section-head">
                      <span className="kn-lib-section-title">
                        <FolderOpen className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                        <span>目录文件夹</span>
                        <span className="kn-lib-count-pill">{realFolders.length}</span>
                      </span>
                    </div>
                    <div className="kn-folder-shelf">
                      {realFolders.map((folder) => {
                        const previews = folder.items.slice(0, 3).map((item) => {
                          const itemMeta = extractSourceDisplayMeta(item);
                          return {
                            id: item.id,
                            title: resolveSourceHeadline(item, itemMeta),
                            format: itemMeta.format,
                            progress: readingProgress[item.id] ?? 0,
                          };
                        });
                        return (
                          <div key={folder.key} data-folder-origin={folder.key}>
                            <GlassFolder
                              customKey={`dir:${folder.key}`}
                              name={folder.label}
                              count={folder.items.length}
                              subtitle={`${folder.items.length} 份资料`}
                              variant="directory"
                              size="md"
                              previews={previews}
                              resolveDroppedPreview={resolveDroppedPreview}
                              onClick={() => {
                                const el = document.querySelector<HTMLElement>(
                                  `[data-folder-origin="${CSS.escape(folder.key)}"]`,
                                );
                                enterFolder(folder, el?.getBoundingClientRect() ?? null);
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                const folderEl = e.currentTarget;
                                openContextMenu(
                                  e.clientX,
                                  e.clientY,
                                  [
                                    {
                                      id: "open-dir",
                                      label: "打开目录",
                                      onSelect: () =>
                                        enterFolder(folder, folderEl.getBoundingClientRect()),
                                    },
                                    {
                                      id: "ask-dir",
                                      label: "本目录联读",
                                      onSelect: () =>
                                        askSources(folder.items, `目录：${folder.label}`),
                                    },
                                    { id: "sep-dir-custom", separator: true },
                                    {
                                      id: "customize-dir-folder",
                                      label: "自定义颜色与符号",
                                      onSelect: () => triggerFolderCustomizer(folderEl),
                                    },
                                  ],
                                  folder.label,
                                );
                              }}
                              quickActions={
                                <SimpleTooltip label={`本目录联读：${folder.label}`}>
                                  <button
                                    type="button"
                                    aria-label={`本目录联读：${folder.label}`}
                                    onClick={() => askSources(folder.items, `目录：${folder.label}`)}
                                    className="kn-folder-action-btn"
                                  >
                                    <MessageSquare className="h-3.5 w-3.5" />
                                  </button>
                                </SimpleTooltip>
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {rootBucket && rootBucket.items.length > 0 ? (
                    <section aria-label="单篇与网页资料">
                      <div className="kn-lib-section-head">
                        <span className="kn-lib-section-title">
                          <FileText className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                          <span>单篇与网页资料</span>
                          <span className="kn-lib-count-pill">{rootBucket.items.length}</span>
                        </span>
                      </div>
                      {libraryView === "grid"
                        ? renderCoverGrid(rootBucket.items)
                        : renderMinimalTable(rootBucket.items)}
                    </section>
                  ) : null}
                </div>
              ) : (
                /* Quiet Flat Minimalist 4-Column List or Cover Grid */
                <div
                  style={{ maxWidth: libraryView === "grid" ? 1680 : 1480 }}
                  className="mx-auto px-5 sm:px-7 pt-3 pb-6"
                >
                  {contextStrip}
                  {libraryView === "grid"
                    ? renderCoverGrid(sortedFiltered)
                    : renderMinimalTable(sortedFiltered)}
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

            {/* Single-Instance Bottom Floating Liquid Glass Batch Dock */}
            {selectedIds.length > 0 ? (
              <div className="kn-lib-dock-wrap">
                <LiquidGlassDock
                  ariaLabel="批量操作"
                  budActive={selectedIds.length >= 2}
                  bud={batchDockBud}
                >
                  <button
                    type="button"
                    onClick={toggleSelectDockPool}
                    title={allDockPoolSelected ? "取消全选" : "全选当前"}
                    className="kn-liquid-btn"
                  >
                    <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                      已选 {selectedIds.length} 份
                    </span>
                    <span className="text-xs text-[var(--accent)]">
                      {allDockPoolSelected ? "取消全选" : "全选"}
                    </span>
                  </button>

                  <span className="kn-liquid-divider" aria-hidden="true" />

                  <button
                    type="button"
                    data-primary="true"
                    className="kn-liquid-btn"
                    onClick={() => {
                      const chosen = sources.filter((s) => selectedIds.includes(s.id));
                      askSources(chosen, `已选 ${chosen.length} 份资料`);
                    }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>针对所选提问</span>
                  </button>

                  <Popover open={batchSpaceOpen} onOpenChange={setBatchSpaceOpen}>
                    <PopoverTrigger asChild>
                      <button type="button" className="kn-liquid-btn">
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span>归入空间</span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      side="top"
                      align="center"
                      sideOffset={12}
                      className="w-72 p-2.5 rounded-2xl space-y-2"
                    >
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
                                  <span className="truncate text-[var(--ink-primary)]">
                                    {col.name}
                                  </span>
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
                                    "px-2 py-0.5 rounded-md text-xs font-medium shrink-0 transition-colors",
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
                        <p className="px-1 text-xs text-[var(--ink-muted)]">
                          暂无专题空间，可在下方新建并直接归入。
                        </p>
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
                        <Button
                          size="sm"
                          variant="primary"
                          type="submit"
                          disabled={!batchSpaceName.trim()}
                          className="h-7 px-2.5 text-xs"
                        >
                          新建
                        </Button>
                      </form>
                    </PopoverContent>
                  </Popover>

                  <button
                    type="button"
                    className="kn-liquid-btn"
                    disabled={batchArchiving || archivableSelectedCount === 0}
                    onClick={() => void handleBatchArchiveSelected()}
                  >
                    {batchArchiving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" />
                    )}
                    <span>批量归档</span>
                  </button>

                  <span className="kn-liquid-divider" aria-hidden="true" />

                  <button
                    type="button"
                    className="kn-liquid-btn"
                    onClick={() => {
                      setSelectedIds([]);
                      setBatchSelectMode(false);
                      setBatchSpaceOpen(false);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>取消</span>
                  </button>
                </LiquidGlassDock>
              </div>
            ) : null}
          </>
        )}

        {/* Right-Sliding Source Peek Sheet */}
        <Sheet
          open={Boolean(peekSource)}
          onOpenChange={(open) => {
            if (!open) setPeekId(null);
          }}
        >
          {peekSource
            ? (() => {
                const pTitle = cleanDisplayTitle(peekSource.title || peekSource.source_name);
                const pSummary = cleanPlainSummary(peekSource.summary, 320);
                const pChunks = sourceChunkCount(peekSource);
                const pAnnotations = getAnnotationCount(peekSource.id);
                const pReadPct = readingProgress[peekSource.id] ?? 0;
                const pExLibris = exLibrisBySource[peekSource.id];
                return (
                  <SheetContent side="right" aria-label="资料速览">
                    <SheetHeader className="pr-8">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--accent)]">
                          {sourceTypeLabel(peekSource.type)}
                          {peekSource.archived_at ? " · 已归档" : ""}
                        </span>
                        {pExLibris ? (
                          <ExLibrisSeal
                            size="sm"
                            reflection={pExLibris.reflection}
                            stampedAt={pExLibris.stampedAt}
                          />
                        ) : null}
                      </div>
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
                          <p className="text-xs font-medium text-[var(--ink-secondary)]">
                            所属专题空间
                          </p>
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
                              {formatHumanRelativeTime(peekSource.captured_at)}
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                    </div>
                  </SheetContent>
                );
              })()
            : null}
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
