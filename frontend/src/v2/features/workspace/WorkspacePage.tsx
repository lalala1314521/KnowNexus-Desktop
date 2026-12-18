import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Columns2,
  ExternalLink,
  Folder,
  List,
  Loader2,
  MessageSquare,
  Minimize2,
  Network,
  Radar,
  Scale,
  Sparkles,
  StickyNote,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../api";
import type { AskFocus, GraphNode } from "../../../types";
import {
  useGraphDetailQuery,
  useGraphsQuery,
  useRelatedSourcesQuery,
  useSourcesQuery,
} from "../../api/queries";
import { ErrorBoundary } from "../../components/desktop/ErrorBoundary";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { RelatedRadarPanel } from "./RelatedRadarPanel";
import { CARD_COLOR_PALETTE, useBoardStore, type BoardSourceAnchor } from "../../stores/boardStore";
import type { NormalizedEdge, PendingBoardExcerpt } from "../knowledge/RelationGraphCanvas";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";
import { desktopBridge, openExternalUrl } from "../../lib/desktopBridge";
import {
  cleanDisplayTitle,
  extractSourceDisplayMeta,
  formatCompactSourcePath,
  groupSourcesByFolder,
  matchesFuzzySourceQuery,
} from "../../lib/format";
import { buildKnowledgeHref } from "../../lib/navigation";
import {
  cleanCompareExcerpt,
  formatCompareTableCell,
  formatTableObjectEmbed,
} from "../../lib/noteSyntax";
import {
  resolveCompareCaptureForSource,
  type CompareCaptureRecord,
} from "../../lib/studioLogic";
import { deleteAnnotationWithUndo } from "../../lib/trashActions";
import { sourceLocatorHref } from "../search/searchUtils";
import {
  formatAnnotationsMarkdown,
  registerAnnotationIdReconciler,
  useAnnotationStore,
} from "../../stores/annotationStore";
import {
  buildAllScope,
  buildSourceScope,
  selectDefaultAskSession,
  useAskSessionStore,
  type V2AskScope,
  type V2Citation,
} from "../../stores/askSessionStore";
import { useIslandStore, type IslandPluginId } from "../../stores/islandStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/workspace.css";
import { AskPane } from "./AskPane";
import {
  DocumentPane,
  ReaderTocPanel,
  ReaderTypographyPanel,
  type DocumentLocator,
  type DocumentSection,
  type ReaderMetaSnapshot,
} from "./DocumentPane";
import { FloatingIslandContainer } from "./FloatingIslandContainer";
import { NEXUS_SELECTION_MIME, NotesConnectIsland, type DroppedSelectionPayload } from "./NotesConnectIsland";

const LazyRelationGraphCanvas = lazy(() =>
  import("../knowledge/RelationGraphCanvas").then((mod) => ({ default: mod.RelationGraphCanvas })),
);

const EMPTY_GRAPH_NODES: GraphNode[] = [];
const NOOP_SELECT = () => {};

type WorkspaceNavState = {
  createSelectedScope?: {
    sourceIds: string[];
    sourceVersionIds: string[];
    label: string;
  };
};

export default function WorkspacePage({ mode }: { mode: "source" | "ask" }) {
  const { sourceId: routeSourceId } = useParams();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: sources = [] } = useSourcesQuery(false, 500);
  const sessions = useAskSessionStore((s) => s.sessions);
  const lastActiveThreadId = useAskSessionStore((s) => s.lastActiveThreadId);
  const setLastActiveThreadId = useAskSessionStore((s) => s.setLastActiveThreadId);
  const createSession = useAskSessionStore((s) => s.createSession);
  const ensureSourceSession = useAskSessionStore((s) => s.ensureSourceSession);

  const splitRatio = useUiStore((s) => s.splitRatio);
  const setSplitRatio = useUiStore((s) => s.setSplitRatio);
  const commitSplitRatio = useUiStore((s) => s.commitSplitRatio);
  const resetSplitRatio = useUiStore((s) => s.resetSplitRatio);
  const zenMode = useUiStore((s) => s.zenMode);
  const setZenMode = useUiStore((s) => s.setZenMode);
  const toggleZenMode = useUiStore((s) => s.toggleZenMode);
  const pushToast = useUiStore((s) => s.pushToast);

  const islands = useIslandStore((s) => s.islands);
  const openIsland = useIslandStore((s) => s.openIsland);
  const closeIsland = useIslandStore((s) => s.closeIsland);
  const toggleIsland = useIslandStore((s) => s.toggleIsland);

  const addAnnotation = useAnnotationStore((s) => s.addAnnotation);
  const updateNote = useAnnotationStore((s) => s.updateNote);
  const updateColor = useAnnotationStore((s) => s.updateColor);
  const setAnnotationStyle = useNotesExtensionStore((s) => s.setAnnotationStyle);

  const threadParam = params.get("thread");
  const questionParam = params.get("question")?.trim() ?? "";
  const versionParam = params.get("version_id") ?? undefined;
  const chunkParam = params.get("chunk") ?? undefined;
  const startParam = params.get("start");
  const endParam = params.get("end");
  const snippetParam = params.get("snippet") ?? undefined;
  const compareParam = params.get("compare") ?? null;

  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    () => threadParam || (mode === "ask" ? useAskSessionStore.getState().lastActiveThreadId : null),
  );
  const [docTarget, setDocTarget] = useState<{
    sourceId: string;
    versionId?: string;
    locator?: DocumentLocator | null;
  } | null>(() => {
    if (mode === "source" && routeSourceId) {
      return {
        sourceId: routeSourceId,
        versionId: versionParam,
        locator:
          chunkParam || startParam != null || endParam != null || snippetParam
            ? {
                chunkId: chunkParam,
                start: startParam != null ? Number(startParam) : undefined,
                end: endParam != null ? Number(endParam) : undefined,
                snippet: snippetParam,
              }
            : null,
      };
    }
    return null;
  });

  const [showDocPane, setShowDocPane] = useState(mode === "source");
  const [mobileTab, setMobileTab] = useState<"doc" | "ask">(mode === "source" ? "doc" : "ask");
  const [selectionAsk, setSelectionAsk] = useState<{ id: number; prompt: string; focus?: AskFocus } | null>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);

  // Reader island bridge state
  const [readerMeta, setReaderMeta] = useState<ReaderMetaSnapshot | null>(null);
  const [compareReaderMeta, setCompareReaderMeta] = useState<ReaderMetaSnapshot | null>(null);
  const [compareCapturesBySource, setCompareCapturesBySource] = useState<
    Record<string, CompareCaptureRecord>
  >({});
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [jumpHlSignal, setJumpHlSignal] = useState<{ id: string; nonce: number } | null>(null);
  const [jumpSecSignal, setJumpSecSignal] = useState<{ section: DocumentSection; nonce: number } | null>(null);
  const [squeezeNonce, setSqueezeNonce] = useState(0);

  // Parallel Spatial Whiteboard + Dual-Document Compare + Gravitational Bézier Tether
  const [parallelBoardOpen, setParallelBoardOpen] = useState(false);
  const [compareSourceId, setCompareSourceId] = useState<string | null>(compareParam);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);
  const [compareFilter, setCompareFilter] = useState("");
  const [collapsedCompareFolders, setCollapsedCompareFolders] = useState<Record<string, boolean>>({});
  const [pendingBoardExcerpt, setPendingBoardExcerpt] = useState<PendingBoardExcerpt | null>(null);
  const [draggingExcerpt, setDraggingExcerpt] = useState(false);
  const [edgeWakeHovering, setEdgeWakeHovering] = useState(false);
  const [tetherLine, setTetherLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    kind: "drag" | "hover";
  } | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastDragPointerRef = useRef<{ x: number; y: number } | null>(null);
  const leftDocPaneRef = useRef<HTMLDivElement>(null);
  const rightComparePaneRef = useRef<HTMLDivElement>(null);
  const edgeWakeTimerRef = useRef<number | null>(null);

  const { data: relatedSources = [], isLoading: relatedLoading } = useRelatedSourcesQuery(
    mode === "source" ? (docTarget?.sourceId ?? null) : null,
  );

  useEffect(() => {
    setCompareSourceId(compareParam);
  }, [compareParam]);

  useEffect(() => {
    setCompareReaderMeta(null);
  }, [compareSourceId]);

  const leftCompareCapture = useMemo(
    () => resolveCompareCaptureForSource(compareCapturesBySource, docTarget?.sourceId),
    [compareCapturesBySource, docTarget?.sourceId],
  );
  const rightCompareCapture = useMemo(
    () => resolveCompareCaptureForSource(compareCapturesBySource, compareSourceId),
    [compareCapturesBySource, compareSourceId],
  );

  const openCompareSource = useCallback(
    (otherId: string) => {
      if (!otherId || otherId === docTarget?.sourceId) return;
      setParallelBoardOpen(false);
      setCompareSourceId(otherId);
      setComparePickerOpen(false);
      setCompareFilter("");
      const next = new URLSearchParams(params);
      next.set("compare", otherId);
      setParams(next, { replace: true });
    },
    [docTarget?.sourceId, params, setParams],
  );

  const closeCompareSource = useCallback(() => {
    setCompareSourceId(null);
    const next = new URLSearchParams(params);
    next.delete("compare");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const swapCompareSources = useCallback(() => {
    if (!compareSourceId || !docTarget?.sourceId) return;
    const prevPrimary = docTarget.sourceId;
    navigate(`/sources/${encodeURIComponent(compareSourceId)}?compare=${encodeURIComponent(prevPrimary)}`, {
      replace: true,
    });
  }, [compareSourceId, docTarget?.sourceId, navigate]);

  const compareTrimmedFilter = compareFilter.trim();
  const { data: remoteCompareSources = [] } = useQuery({
    queryKey: ["compareSourcesSearch", compareTrimmedFilter],
    queryFn: ({ signal }) => api.sources(compareTrimmedFilter, 200, false, signal),
    enabled: comparePickerOpen && compareTrimmedFilter.length > 0 && sources.length >= 500,
    staleTime: 15_000,
  });

  const comparePool = useMemo(() => {
    if (remoteCompareSources.length === 0) return sources;
    const merged = new Map(sources.map((s) => [s.id, s]));
    for (const s of remoteCompareSources) merged.set(s.id, s);
    return Array.from(merged.values());
  }, [sources, remoteCompareSources]);

  const compareSourceObj = useMemo(
    () => (compareSourceId ? comparePool.find((s) => s.id === compareSourceId) ?? null : null),
    [compareSourceId, comparePool],
  );

  const compareCandidates = useMemo(() => {
    return comparePool
      .filter((s) => s.id !== docTarget?.sourceId)
      .filter((s) => matchesFuzzySourceQuery(s, compareFilter));
  }, [comparePool, docTarget?.sourceId, compareFilter]);

  const compareFolderGroups = useMemo(
    () => groupSourcesByFolder(compareCandidates),
    [compareCandidates],
  );

  const clearEdgeWakeTimer = useCallback(() => {
    if (edgeWakeTimerRef.current !== null) {
      window.clearTimeout(edgeWakeTimerRef.current);
      edgeWakeTimerRef.current = null;
    }
  }, []);

  const resolveLiveDragOrigin = useCallback(
    (fallback?: { x: number; y: number } | null): { x: number; y: number } | null => {
      const leftRect = leftDocPaneRef.current?.getBoundingClientRect() ?? null;
      const clampToLeftPane = (x: number, y: number): { x: number; y: number } => {
        if (!leftRect || leftRect.width <= 0 || leftRect.height <= 0) return { x, y };
        return {
          x: Math.max(leftRect.left + 16, Math.min(leftRect.right - 6, x)),
          y: Math.max(leftRect.top + 32, Math.min(leftRect.bottom - 32, y)),
        };
      };

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.toString().trim()) {
        const rangeRect = sel.getRangeAt(0).getBoundingClientRect();
        if (
          (rangeRect.width > 0 || rangeRect.height > 0) &&
          rangeRect.bottom >= 0 &&
          rangeRect.top <= window.innerHeight
        ) {
          return clampToLeftPane(rangeRect.right, rangeRect.top + rangeRect.height / 2);
        }
      }

      if (fallback) {
        return clampToLeftPane(fallback.x, fallback.y);
      }
      if (leftRect && leftRect.width > 0) {
        return {
          x: leftRect.right - 10,
          y: leftRect.top + Math.min(220, leftRect.height * 0.4),
        };
      }
      return null;
    },
    [],
  );

  useEffect(() => {
    const handleGlobalDragEnd = () => {
      clearEdgeWakeTimer();
      dragOriginRef.current = null;
      lastDragPointerRef.current = null;
      setDraggingExcerpt(false);
      setEdgeWakeHovering(false);
      setTetherLine((cur) => (cur?.kind === "drag" ? null : cur));
    };
    const handleGlobalDragOver = (event: globalThis.DragEvent) => {
      if (!dragOriginRef.current) return;
      if (event.clientX === 0 && event.clientY === 0) return;
      lastDragPointerRef.current = { x: event.clientX, y: event.clientY };
      const liveOrigin = resolveLiveDragOrigin(dragOriginRef.current);
      if (!liveOrigin) return;
      dragOriginRef.current = liveOrigin;
      setTetherLine({
        x1: liveOrigin.x,
        y1: liveOrigin.y,
        x2: event.clientX,
        y2: event.clientY,
        kind: "drag",
      });
    };
    window.addEventListener("dragend", handleGlobalDragEnd);
    window.addEventListener("drop", handleGlobalDragEnd);
    window.addEventListener("dragover", handleGlobalDragOver);
    return () => {
      clearEdgeWakeTimer();
      window.removeEventListener("dragend", handleGlobalDragEnd);
      window.removeEventListener("drop", handleGlobalDragEnd);
      window.removeEventListener("dragover", handleGlobalDragOver);
    };
  }, [clearEdgeWakeTimer, resolveLiveDragOrigin]);

  // When the whiteboard wakes up mid-drag, the left reader pane shrinks/shifts left;
  // re-anchor the drag tether tail immediately so it stays inside the reading pane.
  useEffect(() => {
    if (!dragOriginRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      const nextOrigin = resolveLiveDragOrigin(dragOriginRef.current);
      if (!nextOrigin) return;
      dragOriginRef.current = nextOrigin;
      const ptr = lastDragPointerRef.current;
      if (ptr) {
        setTetherLine((cur) =>
          cur?.kind === "drag"
            ? { x1: nextOrigin.x, y1: nextOrigin.y, x2: ptr.x, y2: ptr.y, kind: "drag" }
            : cur,
        );
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [parallelBoardOpen, splitRatio, resolveLiveDragOrigin]);

  // Safety guard: clear hover tether on board close, source switch, or any pointer exit/interaction.
  useEffect(() => {
    if (!parallelBoardOpen) {
      setTetherLine((cur) => (cur?.kind === "hover" ? null : cur));
    }
  }, [parallelBoardOpen, docTarget?.sourceId]);

  useEffect(() => {
    if (tetherLine?.kind !== "hover") return;
    const clearHover = () => setTetherLine((cur) => (cur?.kind === "hover" ? null : cur));
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest(".react-flow__node")) {
        clearHover();
      }
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") clearHover();
    };
    window.addEventListener("pointerdown", clearHover, true);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("wheel", clearHover, { passive: true, capture: true });
    window.addEventListener("scroll", clearHover, { passive: true, capture: true });
    window.addEventListener("blur", clearHover);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", clearHover, true);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("wheel", clearHover, true);
      window.removeEventListener("scroll", clearHover, true);
      window.removeEventListener("blur", clearHover);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [tetherLine?.kind]);
  const { data: graphsList = [] } = useGraphsQuery();
  const matchedSourceGraph = useMemo(
    () =>
      docTarget
        ? graphsList.find((g) => g.source_id === docTarget.sourceId) ?? null
        : null,
    [graphsList, docTarget],
  );
  const { data: matchedGraphDetail } = useGraphDetailQuery(
    parallelBoardOpen && matchedSourceGraph ? matchedSourceGraph.id : null,
  );
  const parallelBoardId =
    matchedSourceGraph?.id ?? (docTarget ? `source-board:${docTarget.sourceId}` : "");
  const parallelBoardEdges = useMemo<NormalizedEdge[]>(() => {
    if (!matchedGraphDetail) return [];
    const seen = new Set<string>();
    const out: NormalizedEdge[] = [];
    for (const rel of matchedGraphDetail.relations ?? []) {
      const key = `${rel.from_node_id}\0${rel.to_node_id}\0${rel.relation_type}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: rel.id,
        from: rel.from_node_id,
        to: rel.to_node_id,
        relationType: rel.relation_type || "related",
        directed: rel.directed === true,
        status: rel.review_status || "pending",
        reviewable: true,
        evidence: rel.evidence ?? [],
      });
    }
    return out;
  }, [matchedGraphDetail]);

  const handleSendExcerptToParallelBoard = useCallback(
    (anchor: BoardSourceAnchor) => {
      clearEdgeWakeTimer();
      dragOriginRef.current = null;
      lastDragPointerRef.current = null;
      setDraggingExcerpt(false);
      setEdgeWakeHovering(false);
      setTetherLine(null);
      setCompareSourceId(null);
      if (params.has("compare")) {
        const next = new URLSearchParams(params);
        next.delete("compare");
        setParams(next, { replace: true });
      }
      if (useIslandStore.getState().islands.radar.mode === "floating") {
        closeIsland("radar");
      }
      setParallelBoardOpen(true);
      setPendingBoardExcerpt({ nonce: Date.now() + Math.random(), anchor });
    },
    [params, setParams, closeIsland, clearEdgeWakeTimer],
  );

  const handleSendImageToParallelBoard = useCallback(
    (payload: {
      imageUrl: string;
      alt: string;
      sourceId: string;
      versionId?: string;
      sourceTitle: string;
    }) => {
      clearEdgeWakeTimer();
      setCompareSourceId(null);
      setParallelBoardOpen(true);
      setPendingBoardExcerpt({
        nonce: Date.now() + Math.random(),
        imageUrl: payload.imageUrl,
        imageAlt: payload.alt,
        anchor: {
          sourceId: payload.sourceId,
          versionId: payload.versionId,
          sourceTitle: payload.sourceTitle,
          quote: payload.alt || undefined,
        },
      });
    },
    [clearEdgeWakeTimer],
  );

  const handleJumpParallelBoardNode = useCallback(
    (nodeId: string | null) => {
      if (!nodeId || !matchedGraphDetail) return;
      const node = matchedGraphDetail.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const relatedEvidence = (matchedGraphDetail.relations ?? [])
        .filter((r) => r.from_node_id === nodeId || r.to_node_id === nodeId)
        .flatMap((r) => r.evidence ?? [])
        .find((ev) => ev.quote?.trim());
      const snippet = (
        node.evidence?.trim() ||
        relatedEvidence?.quote?.trim() ||
        node.label?.trim() ||
        ""
      ).slice(0, 280);
      if (!snippet || !docTarget?.sourceId) return;
      setDocTarget((cur) =>
        cur
          ? {
              ...cur,
              locator: {
                start: typeof relatedEvidence?.start === "number" ? relatedEvidence.start : undefined,
                end: typeof relatedEvidence?.end === "number" ? relatedEvidence.end : undefined,
                snippet,
                nonce: ++citeNonceRef.current,
              },
            }
          : cur,
      );
    },
    [matchedGraphDetail, docTarget?.sourceId],
  );

  const handleHoverBoardSourceAnchor = useCallback(
    (info: { anchor: BoardSourceAnchor; x: number; y: number } | null) => {
      const leftPane = leftDocPaneRef.current;
      if (!info || !leftPane) {
        setTetherLine((cur) => (cur?.kind === "hover" ? null : cur));
        return;
      }
      // Only draw tether when the excerpt belongs to the currently open left document
      if (info.anchor.sourceId && docTarget?.sourceId && info.anchor.sourceId !== docTarget.sourceId) {
        setTetherLine((cur) => (cur?.kind === "hover" ? null : cur));
        return;
      }
      const leftRect = leftPane.getBoundingClientRect();
      if (leftRect.width <= 0 || info.x <= leftRect.right) {
        setTetherLine((cur) => (cur?.kind === "hover" ? null : cur));
        return;
      }
      let x1 = leftRect.right - 10;
      let y1 = Math.max(leftRect.top + 64, Math.min(leftRect.bottom - 64, info.y));
      const quoteNeedle = (info.anchor.quote || "").trim().slice(0, 24);
      if (quoteNeedle) {
        const marks = leftPane.querySelectorAll<HTMLElement>("mark[data-v2-hl], mark[data-v2-cite]");
        for (const m of marks) {
          if ((m.textContent || "").includes(quoteNeedle)) {
            const r = m.getBoundingClientRect();
            if (r.width > 0 && r.bottom >= leftRect.top && r.top <= leftRect.bottom) {
              x1 = Math.min(leftRect.right - 6, r.right);
              y1 = Math.max(leftRect.top + 32, Math.min(leftRect.bottom - 32, r.top + r.height / 2));
              break;
            }
          }
        }
      }
      setTetherLine({ x1, y1, x2: info.x, y2: info.y, kind: "hover" });
    },
    [docTarget?.sourceId],
  );

  const handleJumpFromParallelBoard = useCallback(
    (anchor: BoardSourceAnchor) => {
      const locator: DocumentLocator = {
        start: anchor.charStart ?? undefined,
        end: anchor.charEnd ?? undefined,
        snippet: anchor.quote,
        page: anchor.page ?? null,
        nonce: ++citeNonceRef.current,
      };
      setDocTarget({
        sourceId: anchor.sourceId,
        versionId: anchor.versionId,
        locator,
      });
    },
    [],
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const handledQuestionKeyRef = useRef("");
  const citeNonceRef = useRef(0);

  const currentSourceTitle = useMemo(() => {
    if (!routeSourceId) return "";
    const matched = sources.find((s) => s.id === routeSourceId);
    const raw = readerMeta?.title || matched?.title || matched?.source_name || "";
    return raw ? cleanDisplayTitle(raw) : "";
  }, [routeSourceId, sources, readerMeta?.title]);

  useEffect(() => {
    if (!currentSourceTitle) return;
    void desktopBridge.window.setTitle(`${currentSourceTitle} · 脉络 KnowNexus`);
  }, [currentSourceTitle]);

  useEffect(() => {
    return registerAnnotationIdReconciler((tempId, serverId) => {
      setActiveNoteId((cur) => (cur === tempId ? serverId : cur));
      setJumpHlSignal((cur) => (cur && cur.id === tempId ? { ...cur, id: serverId } : cur));
    });
  }, []);

  useEffect(() => {
    if (mode === "source" && routeSourceId) {
      setDocTarget({
        sourceId: routeSourceId,
        versionId: versionParam,
        locator:
          chunkParam || startParam != null || endParam != null || snippetParam
            ? {
                chunkId: chunkParam,
                start: startParam != null ? Number(startParam) : undefined,
                end: endParam != null ? Number(endParam) : undefined,
                snippet: snippetParam,
                nonce: ++citeNonceRef.current,
              }
            : null,
      });
      setShowDocPane(true);
    }
  }, [mode, routeSourceId, versionParam, chunkParam, startParam, endParam, snippetParam]);

  useEffect(() => {
    if (mode !== "ask" || !questionParam) return;
    const dedupeKey = `${location.key}:${questionParam}`;
    if (handledQuestionKeyRef.current === dedupeKey) return;
    handledQuestionKeyRef.current = dedupeKey;

    const currentSessions = useAskSessionStore.getState().sessions;
    const reusableEmptyAll = Object.values(currentSessions)
      .filter((s) => s.scope.kind === "all" && s.turns.length === 0)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const target =
      (threadParam && currentSessions[threadParam]) ||
      reusableEmptyAll ||
      createSession(buildAllScope());

    setActiveThreadId(target.threadId);
    setMobileTab("ask");
    setSelectionAsk({ id: Date.now(), prompt: questionParam });

    const next = new URLSearchParams(params);
    next.delete("question");
    next.set("thread", target.threadId);
    setParams(next, { replace: true });
  }, [mode, questionParam, location.key, threadParam, createSession, params, setParams]);

  useEffect(() => {
    const state = location.state as WorkspaceNavState | null;
    if (state?.createSelectedScope) {
      const next = createSession({
        kind: "selected",
        label: state.createSelectedScope.label,
        sourceIds: state.createSelectedScope.sourceIds,
        sourceVersionIds: state.createSelectedScope.sourceVersionIds,
        sourceScopeId: null,
      });
      setActiveThreadId(next.threadId);
      navigate(`/ask?thread=${encodeURIComponent(next.threadId)}`, { replace: true });
    }
  }, [location.state, createSession, navigate]);

  const readerVersionId = docTarget?.versionId
    || (readerMeta?.sourceId === routeSourceId ? readerMeta?.versionId : undefined)
    || sources.find((source) => source.id === routeSourceId)?.latest_version_id
    || versionParam;

  const activeSession = useMemo(() => {
    const compatible = (id: string | null) => {
      const session = id ? sessions[id] : undefined;
      if (session && mode === "source" && session.scope.kind === "source" &&
          (session.scope.sourceIds[0] !== routeSourceId ||
           (readerVersionId && session.scope.sourceVersionIds[0] !== readerVersionId))) return undefined;
      return session;
    };
    const preferredSession = compatible(threadParam) || compatible(activeThreadId);
    if (preferredSession) return preferredSession;
    if (mode === "source" && routeSourceId) {
      const matched = Object.values(sessions)
        .filter((s) => s.scope.kind === "source" && compatible(s.threadId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      if (matched) return matched;
    } else {
      const preferred = selectDefaultAskSession(sessions, lastActiveThreadId);
      if (preferred) return preferred;
    }
    return null;
  }, [threadParam, activeThreadId, lastActiveThreadId, sessions, mode, routeSourceId, readerVersionId]);

  const askIslandOpen = islands.ask.mode !== "closed";

  useEffect(() => {
    if (mode === "ask" && questionParam) return;
    if (activeSession) {
      if (activeSession.threadId !== activeThreadId) setActiveThreadId(activeSession.threadId);
      if (mode === "ask") {
        setLastActiveThreadId(activeSession.threadId);
      }
      return;
    }
    if (mode === "source" && routeSourceId) {
      // Do not eagerly spawn empty "xxx · 新会话" drafts while merely browsing documents;
      // only create a source-scoped session lazily when the user opens AI companion or asks AI.
      if ((!askIslandOpen && !selectionAsk) || !readerVersionId) return;
      const src = sources.find((s) => s.id === routeSourceId);
      const scope: V2AskScope = src
        ? buildSourceScope(src, readerVersionId)
        : {
            kind: "source",
            label: "当前资料",
            sourceIds: [routeSourceId],
            sourceVersionIds: [readerVersionId],
            sourceScopeId: null,
          };
      const created = ensureSourceSession(scope);
      setActiveThreadId(created.threadId);
    } else {
      const created = createSession(buildAllScope());
      setActiveThreadId(created.threadId);
      setLastActiveThreadId(created.threadId);
    }
  }, [
    activeSession,
    activeThreadId,
    askIslandOpen,
    selectionAsk,
    mode,
    questionParam,
    routeSourceId,
    readerVersionId,
    sources,
    ensureSourceSession,
    createSession,
    setLastActiveThreadId,
  ]);

  useEffect(() => {
    if (!activeSession || activeSession.scope.kind !== "source") return;
    const srcId = activeSession.scope.sourceIds[0];
    const src = sources.find((s) => s.id === srcId);
    if (src && (activeSession.scope.label === "当前资料" || !activeSession.scope.sourceVersionIds.length)) {
      useAskSessionStore.getState().updateSession(activeSession.threadId, (cur) => ({
        ...cur,
        scope: {
          ...cur.scope,
          label: src.title || src.source_name || cur.scope.label,
          sourceVersionIds: cur.scope.sourceVersionIds.length
            ? cur.scope.sourceVersionIds
            : src.latest_version_id
              ? [src.latest_version_id]
              : [],
        },
      }));
    }
  }, [activeSession, sources]);

  const handleOpenCitation = (citation: V2Citation) => {
    if (citation.external && citation.url) {
      openExternalUrl(citation.url);
      return;
    }
    if (citation.sourceId) {
      if (mode === "source") {
        const href = sourceLocatorHref(citation.sourceId, {
          text: citation.snippet ?? "",
          ranges: [],
          version_id: citation.versionId,
          chunk_id: citation.chunkId,
          start: citation.start,
          end: citation.end,
        });
        const sameSource = citation.sourceId === routeSourceId;
        const currentHref = `${location.pathname}${location.search}`;
        if (href === currentHref) {
          setDocTarget({
            sourceId: citation.sourceId,
            versionId: citation.versionId,
            locator: {
              chunkId: citation.chunkId,
              start: citation.start,
              end: citation.end,
              snippet: citation.snippet || undefined,
              nonce: ++citeNonceRef.current,
            },
          });
        } else {
          navigate(href, { replace: sameSource });
        }
        setShowDocPane(true);
        setMobileTab("doc");
        return;
      }
      setDocTarget({
        sourceId: citation.sourceId,
        versionId: citation.versionId,
        locator: {
          chunkId: citation.chunkId,
          start: citation.start,
          end: citation.end,
          snippet: citation.snippet || undefined,
          nonce: ++citeNonceRef.current,
        },
      });
      setShowDocPane(true);
      setMobileTab("doc");
      return;
    }
    if (citation.graphId) {
      navigate(
        buildKnowledgeHref({
          graph: citation.graphId,
          focus: citation.nodeId || undefined,
        }),
      );
    }
  };

  const handleNewSession = (scope: V2AskScope) => {
    const created = createSession(scope);
    setActiveThreadId(created.threadId);
    if (mode === "ask") {
      setLastActiveThreadId(created.threadId);
    }
    if (scope.kind === "source" && scope.sourceIds[0]) {
      setDocTarget({
        sourceId: scope.sourceIds[0],
        versionId: scope.sourceVersionIds[0],
        locator: null,
      });
      setShowDocPane(true);
    }
    if (mode === "ask") {
      setParams({ thread: created.threadId }, { replace: true });
    }
  };

  const handleSelectSession = (threadId: string) => {
    setActiveThreadId(threadId);
    if (mode === "ask") {
      setLastActiveThreadId(threadId);
    }
    const chosen = sessions[threadId];
    if (chosen?.scope.kind === "source" && chosen.scope.sourceIds[0]) {
      setDocTarget({
        sourceId: chosen.scope.sourceIds[0],
        versionId: chosen.scope.sourceVersionIds[0],
        locator: null,
      });
    }
    if (mode === "ask") {
      setParams({ thread: threadId }, { replace: true });
    }
  };

  const splitDragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      splitDragCleanupRef.current?.();
      splitDragCleanupRef.current = null;
    };
  }, []);

  const handleSplitPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const container = stageRef.current;
    if (!container) return;
    event.preventDefault();
    splitDragCleanupRef.current?.();
    setDraggingSplit(true);
    let dirty = false;
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      dirty = true;
      setSplitRatio(pct, { persist: false });
    };
    const cleanup = () => {
      setDraggingSplit(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      if (splitDragCleanupRef.current === cleanup) splitDragCleanupRef.current = null;
      if (dirty) {
        dirty = false;
        commitSplitRatio();
      }
    };
    splitDragCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const handleAskSelection = useCallback(
    (quoted: string, versionId?: string) => {
      if (zenMode) setZenMode(false);
      const version = versionId || readerMeta?.versionId;
      if (!version || !quoted.trim()) return;
      setSelectionAsk({
        id: Date.now(),
        prompt: "请解释所选原文的核心含义及适用条件。",
        focus: { source_version_id: version, quote: quoted.trim() },
      });
      if (mode === "source") {
        openIsland("ask");
      } else {
        setMobileTab("ask");
      }
    },
    [readerMeta?.versionId, mode, zenMode, setZenMode, openIsland],
  );

  const handleDropSelectionToNotes = useCallback(
    (payload: DroppedSelectionPayload) => {
      if (!readerMeta?.sourceId || !readerMeta.versionId) return;
      const created = addAnnotation({
        sourceId: readerMeta.sourceId,
        versionId: readerMeta.versionId,
        quote: payload.quote,
        color: payload.color ?? "sky",
        charStart: payload.charStart ?? null,
        charEnd: payload.charEnd ?? null,
      });
      if (payload.style && payload.style !== "highlight") {
        setAnnotationStyle(created.id, payload.style);
      }
      setActiveNoteId(created.id);
      pushToast({ kind: "success", title: "已收入随记串联板，可点击连线建立关系" });
    },
    [readerMeta, addAnnotation, setAnnotationStyle, pushToast],
  );

  const handleExportNotes = useCallback(() => {
    if (!readerMeta || readerMeta.annotations.length === 0) return;
    const md = formatAnnotationsMarkdown(readerMeta.title, readerMeta.annotations);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${readerMeta.title.replace(/[\\/:*?"<>|]/g, "_")}-随记摘录.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    pushToast({ kind: "success", title: `已导出 ${readerMeta.annotations.length} 条摘录` });
  }, [readerMeta, pushToast]);

  const askSectionContext = useMemo(() => {
    const title = readerMeta?.activeSectionTitle?.trim() ?? "";
    const content = readerMeta?.activeSectionContent ?? "";
    if (!title || !content.trim() || !readerMeta?.versionId) return null;
    return { title, content, start: readerMeta.activeSectionStart, versionId: readerMeta.versionId };
  }, [readerMeta?.activeSectionTitle, readerMeta?.activeSectionContent, readerMeta?.activeSectionStart, readerMeta?.versionId]);

  const askSelectionText = readerMeta?.activeSelectionText?.trim() || null;

  const extractCompareSideText = useCallback(
    (meta: ReaderMetaSnapshot | null, paneEl: HTMLElement | null): string => {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.rangeCount > 0 && paneEl) {
        const range = sel.getRangeAt(0);
        if (paneEl.contains(range.commonAncestorContainer)) {
          const liveSelected = cleanCompareExcerpt(sel.toString(), undefined, 500);
          if (liveSelected.length >= 3) return liveSelected;
        }
      }
      const savedSel = cleanCompareExcerpt(meta?.activeSelectionText ?? "", undefined, 500);
      if (savedSel.length >= 3) return savedSel;

      return cleanCompareExcerpt(meta?.activeSectionContent ?? "", meta?.activeSectionTitle, 360);
    },
    [],
  );

  const handleCaptureCompareSide = useCallback(
    (side: "left" | "right") => {
      const targetSourceId = side === "left" ? docTarget?.sourceId : compareSourceId;
      if (!targetSourceId) return;
      const captured =
        side === "left"
          ? extractCompareSideText(readerMeta, leftDocPaneRef.current)
          : extractCompareSideText(compareReaderMeta, rightComparePaneRef.current);
      if (!captured) {
        pushToast({
          kind: "info",
          title: side === "left" ? "未获取到左栏内容" : "未获取到右栏内容",
          description: "请先在对应资料中划词，或等待正文章节加载完成。",
        });
        return;
      }
      const targetTitle =
        side === "left"
          ? cleanDisplayTitle(readerMeta?.title || currentSourceTitle, "左侧资料")
          : cleanDisplayTitle(
              compareReaderMeta?.title || compareSourceObj?.title || compareSourceObj?.source_name,
              "右侧资料",
            );
      const targetVersionId =
        side === "left"
          ? readerMeta?.versionId || docTarget?.versionId
          : compareReaderMeta?.versionId;
      setCompareCapturesBySource((prev) => ({
        ...prev,
        [targetSourceId]: {
          sourceId: targetSourceId,
          versionId: targetVersionId,
          title: targetTitle,
          text: captured,
        },
      }));
      pushToast({
        kind: "success",
        title: `已采集「${targetTitle}」（${captured.length} 字）`,
      });
    },
    [
      docTarget?.sourceId,
      docTarget?.versionId,
      compareSourceId,
      readerMeta,
      compareReaderMeta,
      currentSourceTitle,
      compareSourceObj,
      extractCompareSideText,
      pushToast,
    ],
  );

  const clearCompareCapture = useCallback((targetSourceId?: string | null) => {
    if (!targetSourceId) return;
    setCompareCapturesBySource((prev) => {
      if (!(targetSourceId in prev)) return prev;
      const next = { ...prev };
      delete next[targetSourceId];
      return next;
    });
  }, []);

  const resolveComparePair = useCallback(() => {
    const leftText =
      leftCompareCapture?.text.trim() || extractCompareSideText(readerMeta, leftDocPaneRef.current);
    const rightText =
      rightCompareCapture?.text.trim() || extractCompareSideText(compareReaderMeta, rightComparePaneRef.current);
    const leftTitle = cleanDisplayTitle(
      leftCompareCapture?.title || readerMeta?.title || currentSourceTitle,
      "左侧资料",
    );
    const rightTitle = cleanDisplayTitle(
      rightCompareCapture?.title || compareReaderMeta?.title || compareSourceObj?.title || compareSourceObj?.source_name,
      "右侧资料",
    );
    return { leftText, rightText, leftTitle, rightTitle };
  }, [
    leftCompareCapture,
    rightCompareCapture,
    readerMeta,
    compareReaderMeta,
    currentSourceTitle,
    compareSourceObj,
    extractCompareSideText,
  ]);

  const handleSynthesizeCompareToBoard = useCallback(() => {
    const { leftText, rightText, leftTitle, rightTitle } = resolveComparePair();
    if (!leftText && !rightText) {
      pushToast({
        kind: "info",
        title: "暂无可合成的对照摘录",
        description: "请先在左右栏划词，或点击「采左栏 / 采右栏」采集观点。",
      });
      return;
    }
    const boardKey =
      parallelBoardId || (docTarget?.sourceId ? `source-board:${docTarget.sourceId}` : "compare-board:default");
    const boardStore = useBoardStore.getState();
    const existingNotes = boardStore.byGraph[boardKey]?.pinnedNotes ?? [];
    const maxY = existingNotes.reduce((acc, n) => Math.max(acc, n.y + 180), 0);
    const nextY = existingNotes.length > 0 ? maxY + 40 : 80;

    const cardTitle = `对比：${leftTitle.slice(0, 14)} vs ${rightTitle.slice(0, 14)}`;
    const cardBody = [
      `【左栏 · ${leftTitle}】`,
      leftText || "（未采集）",
      "",
      `【右栏 · ${rightTitle}】`,
      rightText || "（未采集）",
    ].join("\n");

    boardStore.addPinnedNote(boardKey, {
      title: cardTitle,
      body: cardBody,
      color: CARD_COLOR_PALETTE[3].value, // 薰衣紫对比卡
      x: 80,
      y: nextY,
      width: 340,
      heading: "h2",
      kind: "note",
      ...(docTarget?.sourceId
        ? {
            sourceAnchor: {
              sourceId: docTarget.sourceId,
              versionId: docTarget.versionId,
              sourceTitle: leftTitle,
              quote: (leftText || rightText).slice(0, 180),
            },
          }
        : {}),
    });

    closeCompareSource();
    setParallelBoardOpen(true);
    pushToast({
      kind: "success",
      title: "已合成对比卡并写入线索白板",
      description: "已在右侧并行线索白板展开展示。",
    });
  }, [resolveComparePair, parallelBoardId, docTarget, closeCompareSource, pushToast]);

  const handleSynthesizeCompareToNote = useCallback(() => {
    const { leftText, rightText, leftTitle, rightTitle } = resolveComparePair();
    if (!leftText && !rightText) {
      pushToast({
        kind: "info",
        title: "暂无可合成的对照摘录",
        description: "请先在左右栏划词，或点击「采左栏 / 采右栏」采集观点。",
      });
      return;
    }
    const leftRef = docTarget?.sourceId
      ? formatTableObjectEmbed("source", docTarget.sourceId, leftTitle)
      : formatCompareTableCell(leftTitle, 80);
    const rightRef = compareSourceId
      ? formatTableObjectEmbed("source", compareSourceId, rightTitle)
      : formatCompareTableCell(rightTitle, 80);

    const body = [
      `| 对比维度 | 左栏 · ${formatCompareTableCell(leftTitle, 60)} | 右栏 · ${formatCompareTableCell(rightTitle, 60)} |`,
      "| --- | --- | --- |",
      `| 来源资料 | ${leftRef} | ${rightRef} |`,
      `| 摘录要点 | ${formatCompareTableCell(leftText, 140)} | ${formatCompareTableCell(rightText, 140)} |`,
      "",
      `### 左栏观点 · ${leftTitle}`,
      `> ${(leftText || "（未采集）").replace(/\r?\n/g, "\n> ")}`,
      "",
      `### 右栏观点 · ${rightTitle}`,
      `> ${(rightText || "（未采集）").replace(/\r?\n/g, "\n> ")}`,
      "",
      "### 对比结论与思考",
      "- 共识与交叉点：",
      "- 差异与互补点：",
    ].join("\n");

    const created = useNotesExtensionStore.getState().addStandaloneNote({
      title: `对照对比：${leftTitle} vs ${rightTitle}`,
      body,
      tags: ["双资料对照", "对比摘录"],
      color: "sky",
      sourceId: docTarget?.sourceId,
    });

    pushToast({
      kind: "success",
      title: "已合成双资料对比随记",
      action: {
        label: "打开随记",
        onClick: () => navigate(`/notes?id=${encodeURIComponent(created.id)}`),
      },
    });
  }, [resolveComparePair, docTarget?.sourceId, compareSourceId, pushToast, navigate]);

  const handleAskBoardCardsCreated = useCallback(() => {
    closeCompareSource();
    setParallelBoardOpen(true);
  }, [closeCompareSource]);

  const hasDoc = Boolean(docTarget?.sourceId);
  const zenActive = zenMode && hasDoc && showDocPane;

  // In source reader mode, detect whether a plugin island is docked on the right
  const dockedPluginId: IslandPluginId | null = useMemo(() => {
    if (mode !== "source" || zenActive) return null;
    const keys: IslandPluginId[] = ["ask", "notes", "radar", "typography", "toc"];
    return keys.find((k) => islands[k].mode === "docked-right") ?? null;
  }, [mode, zenActive, islands]);

  const renderIslandBody = (id: IslandPluginId) => {
    if (id === "ask") {
      return activeSession ? (
        <ErrorBoundary
          variant="panel"
          title="伴读面板渲染异常"
          resetKey={activeSession.threadId}
          onClosePanel={() => closeIsland("ask")}
        >
          <AskPane
            session={activeSession}
            sources={sources}
            compactIsland
            onSelectSession={handleSelectSession}
            onNewSession={handleNewSession}
            onOpenCitation={handleOpenCitation}
            incomingPrompt={selectionAsk}
            onConsumeIncomingPrompt={() => setSelectionAsk(null)}
            activeDoc={
              docTarget
                ? { sourceId: docTarget.sourceId, versionId: docTarget.versionId }
                : null
            }
            activeSectionContext={askSectionContext}
            activeSelectionText={askSelectionText}
            onBoardCardsCreated={handleAskBoardCardsCreated}
          />
        </ErrorBoundary>
      ) : null;
    }
    if (id === "notes") {
      return (
        <NotesConnectIsland
          annotations={readerMeta?.annotations ?? []}
          activeNoteId={activeNoteId}
          onSelectNote={setActiveNoteId}
          onJumpToHighlight={(hlId) => setJumpHlSignal({ id: hlId, nonce: Date.now() })}
          onDropSelection={handleDropSelectionToNotes}
          onUpdateNote={(hlId, note) => {
            if (readerMeta) updateNote(readerMeta.sourceId, readerMeta.versionId, hlId, note);
          }}
          onUpdateColor={(hlId, color) => {
            if (readerMeta) updateColor(readerMeta.sourceId, readerMeta.versionId, hlId, color);
          }}
          onRemove={(hlId) => {
            if (!readerMeta) return;
            void deleteAnnotationWithUndo({
              id: hlId,
              sourceId: readerMeta.sourceId,
              versionId: readerMeta.versionId,
            });
          }}
          onAskSelection={handleAskSelection}
          onExportMarkdown={handleExportNotes}
          onEnterSqueeze={() => setSqueezeNonce((n) => n + 1)}
        />
      );
    }
    if (id === "radar") {
      return (
        <RelatedRadarPanel
          items={relatedSources}
          loading={relatedLoading}
          compareSourceId={compareSourceId}
          onCompare={(item) => openCompareSource(item.id)}
          onSendToBoard={(item) =>
            handleSendExcerptToParallelBoard({
              sourceId: item.id,
              versionId: item.latest_version_id,
              sourceTitle: item.title,
              quote: item.snippet || `相关资料：${item.title}（共同词：${item.shared_terms.join(" / ")}）`,
            })
          }
          onOpen={(item) =>
            navigate(
              item.latest_version_id
                ? `/sources/${encodeURIComponent(item.id)}?version_id=${encodeURIComponent(item.latest_version_id)}`
                : `/sources/${encodeURIComponent(item.id)}`,
            )
          }
        />
      );
    }
    if (id === "typography") {
      return <ReaderTypographyPanel />;
    }
    return (
      <ReaderTocPanel
        sections={readerMeta?.sections ?? []}
        activeOffset={readerMeta?.activeOffset ?? 0}
        onJump={(section) => setJumpSecSignal({ section, nonce: Date.now() })}
      />
    );
  };

  const ISLAND_CONFIG: Record<
    IslandPluginId,
    { title: string; icon: typeof Sparkles; badge?: number }
  > = {
    ask: { title: "伴读", icon: Sparkles },
    notes: {
      title: "划线批注与随记",
      icon: StickyNote,
      badge: readerMeta?.annotations.length ?? 0,
    },
    radar: {
      title: "库内关联雷达",
      icon: Radar,
      badge: relatedSources.length,
    },
    typography: { title: "排版与主题", icon: Type },
    toc: { title: "章节目录", icon: List },
  };

  // Standalone Agent Ask Mode (`/ask`) vs Borderless Reader + Floating Glass Islands Mode (`/sources/:id`)
  if (mode === "ask") {
    const splitActive = hasDoc && showDocPane;
    return (
      <TooltipProvider>
        <div className="relative flex-1 flex flex-col h-full min-h-0 overflow-hidden">
          {hasDoc && !zenActive ? (
            <div
              data-tauri-drag-region=""
              className="lg:hidden flex items-center justify-between gap-2 h-10 border-b border-[var(--border-default)] bg-[var(--bg-app)] shrink-0"
              style={{
                paddingLeft: "max(0.75rem, var(--win-controls-inset-left, 0px))",
                paddingRight: "max(0.75rem, var(--win-controls-inset-right, 0px))",
              }}
            >
              <button
                type="button"
                onClick={() => navigate("/sources")}
                className="v2-pressable inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                书架
              </button>
              <AnimatedTabs<"doc" | "ask">
                value={mobileTab}
                onValueChange={setMobileTab}
                ariaLabel="切换原文或伴读"
                items={[
                  { value: "doc", label: "原文", icon: <BookOpen className="h-3 w-3" /> },
                  { value: "ask", label: "伴读", icon: <MessageSquare className="h-3 w-3" /> },
                ]}
              />
            </div>
          ) : null}

          <div
            ref={stageRef}
            className={cn("flex-1 min-h-0 flex overflow-hidden", draggingSplit && "select-none cursor-col-resize")}
          >
            {splitActive && docTarget ? (
              <div
                style={{ "--split-w": `${splitRatio}%` } as React.CSSProperties}
                className={cn(
                  "h-full min-h-0 overflow-hidden v2-split-left lg:shrink-0 lg:flex lg:flex-col",
                  mobileTab === "doc" ? "w-full flex flex-col" : "hidden",
                )}
              >
                <ErrorBoundary
                  variant="panel"
                  title="资料阅读面板渲染异常"
                  resetKey={`${docTarget.sourceId}:${docTarget.versionId ?? ""}`}
                  onClosePanel={() => setShowDocPane(false)}
                >
                  <DocumentPane
                    sourceId={docTarget.sourceId}
                    versionId={docTarget.versionId}
                    locator={docTarget.locator}
                    zenMode={zenActive}
                    showPageHeader={false}
                    onToggleZen={toggleZenMode}
                    onVersionChange={(nextVer) =>
                      setDocTarget((cur) => (cur ? { ...cur, versionId: nextVer, locator: null } : cur))
                    }
                    onClearLocator={() => setDocTarget((cur) => (cur ? { ...cur, locator: null } : cur))}
                    onAskSelection={handleAskSelection}
                    onReaderMetaChange={setReaderMeta}
                    onClose={() => setShowDocPane(false)}
                  />
                </ErrorBoundary>
              </div>
            ) : null}

            {splitActive ? (
              <div
                role="separator"
                aria-orientation="vertical"
                title="拖动调整宽度，双击均分"
                data-dragging={draggingSplit ? "true" : "false"}
                onPointerDown={handleSplitPointerDown}
                onDoubleClick={resetSplitRatio}
                className="hidden lg:block v2-split-handle"
              />
            ) : null}

            <div
              className={cn(
                "h-full min-h-0 flex-1 min-w-0",
                splitActive ? (mobileTab === "ask" ? "block lg:block" : "hidden lg:block") : "block",
              )}
            >
              {activeSession ? (
                <ErrorBoundary
                  variant="panel"
                  title="伴读面板渲染异常"
                  resetKey={activeSession.threadId}
                >
                  <AskPane
                    session={activeSession}
                    sources={sources}
                    onSelectSession={handleSelectSession}
                    onNewSession={handleNewSession}
                    onOpenCitation={handleOpenCitation}
                    incomingPrompt={selectionAsk}
                    onConsumeIncomingPrompt={() => setSelectionAsk(null)}
                    showSourceToggle={hasDoc}
                    sourcePaneOpen={showDocPane}
                    onToggleSourcePane={() => setShowDocPane((v) => !v)}
                    activeDoc={
                      splitActive && docTarget
                        ? { sourceId: docTarget.sourceId, versionId: docTarget.versionId }
                        : null
                    }
                    activeSectionContext={splitActive ? askSectionContext : null}
                    activeSelectionText={splitActive ? askSelectionText : null}
                  />
                </ErrorBoundary>
              ) : null}
            </div>
          </div>
        </div>
      </TooltipProvider>
    );
  }

  // Borderless Document Reader + Frosted-Glass Floating Plugin Islands (`/sources/:sourceId`)
  return (
    <TooltipProvider>
      <div
        className="relative flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-surface)]"
        onDragStart={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest("input, textarea")) return;
          const sel = window.getSelection();
          const hasSelectionText = Boolean(sel?.toString().trim());
          const hasExcerptHandle = Boolean(target?.closest("[data-excerpt-drag='true']"));
          if (hasSelectionText || hasExcerptHandle) {
            const origin = resolveLiveDragOrigin({ x: e.clientX, y: e.clientY });
            dragOriginRef.current = origin ?? { x: e.clientX, y: e.clientY };
            lastDragPointerRef.current = { x: e.clientX, y: e.clientY };
            if (!parallelBoardOpen) {
              setDraggingExcerpt(true);
            }
          }
        }}
      >
        {zenActive ? (
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="v2-glass-surface v2-pressable v2-pop-in fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            退出沉浸阅读 (Esc)
          </button>
        ) : null}

        <div
          ref={stageRef}
          className={cn(
            "flex-1 min-h-0 flex overflow-hidden",
            draggingSplit && "select-none cursor-col-resize",
          )}
        >
          {/* Main Borderless Reading Canvas */}
          {docTarget ? (
            <div
              ref={leftDocPaneRef}
              style={
                dockedPluginId || parallelBoardOpen || compareSourceId
                  ? ({ "--split-w": `${splitRatio}%` } as React.CSSProperties)
                  : { width: "100%" }
              }
              className={cn(
                "h-full min-h-0 overflow-hidden flex flex-col",
                dockedPluginId || parallelBoardOpen || compareSourceId ? "v2-split-left md:shrink-0 w-full" : "w-full",
              )}
            >
              {compareSourceId && !parallelBoardOpen ? (
                <div className="hidden md:flex h-10 px-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex h-5 px-1.5 items-center rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[10px] font-medium text-[var(--ink-secondary)] shrink-0">
                      左栏
                    </span>
                    <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                      {cleanDisplayTitle(readerMeta?.title || currentSourceTitle, "左侧资料")}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center h-5 px-2 rounded-full text-[11px] font-medium shrink-0 tabular-nums",
                      leftCompareCapture
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-muted)]",
                    )}
                  >
                    {leftCompareCapture ? `已采 · ${leftCompareCapture.text.length}字` : "未采"}
                  </span>
                </div>
              ) : null}
              <ErrorBoundary
                variant="panel"
                title="资料阅读面板渲染异常"
                resetKey={`${docTarget.sourceId}:${docTarget.versionId ?? ""}`}
              >
                <DocumentPane
                  sourceId={docTarget.sourceId}
                  versionId={docTarget.versionId}
                  locator={docTarget.locator}
                  zenMode={zenActive}
                  showPageHeader
                  tocOpen={islands.toc.mode !== "closed"}
                  jumpToHighlightSignal={jumpHlSignal}
                  jumpToSectionSignal={jumpSecSignal}
                  squeezeTriggerNonce={squeezeNonce}
                  onToggleZen={toggleZenMode}
                  onOpenTocIsland={() => openIsland("toc")}
                  onReaderMetaChange={setReaderMeta}
                  onVersionChange={(nextVer) => {
                    setDocTarget((cur) => (cur ? { ...cur, versionId: nextVer, locator: null } : cur));
                    const next = new URLSearchParams(params);
                    next.set("version_id", nextVer);
                    next.delete("chunk");
                    next.delete("start");
                    next.delete("end");
                    next.delete("snippet");
                    setParams(next, { replace: true });
                  }}
                  onClearLocator={() => {
                    setDocTarget((cur) => (cur ? { ...cur, locator: null } : cur));
                    const next = new URLSearchParams(params);
                    next.delete("chunk");
                    next.delete("start");
                    next.delete("end");
                    next.delete("snippet");
                    setParams(next, { replace: true });
                  }}
                  onAskSelection={handleAskSelection}
                  onSendExcerptToBoard={handleSendExcerptToParallelBoard}
                  onSendImageToBoard={handleSendImageToParallelBoard}
                  onOpenNotesIsland={(createdId) => {
                    if (createdId) setActiveNoteId(createdId);
                    openIsland("notes");
                  }}
                />
              </ErrorBoundary>
            </div>
          ) : null}

          {/* Optional Split Handle when a Plugin Island, Compare Reader, or Parallel Whiteboard is Docked Right */}
          {dockedPluginId || parallelBoardOpen || compareSourceId ? (
            <div
              role="separator"
              aria-orientation="vertical"
              title="拖动调整比例，双击均分"
              data-dragging={draggingSplit ? "true" : "false"}
              onPointerDown={handleSplitPointerDown}
              onDoubleClick={resetSplitRatio}
              className="hidden md:block v2-split-handle"
            />
          ) : null}

          {/* Dual-Document Side-by-Side Compare Reader */}
          {compareSourceId && !parallelBoardOpen ? (
            <div className="hidden md:flex flex-1 min-w-0 h-full flex-col bg-[var(--bg-surface)] border-l border-[var(--border-default)] v2-board-panel-enter">
              <div className="h-10 px-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Columns2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="inline-flex h-5 px-1.5 items-center rounded bg-[var(--bg-surface)] border border-[var(--border-default)] text-[10px] font-medium text-[var(--accent)] shrink-0">
                    右栏
                  </span>
                  <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                    {cleanDisplayTitle(compareReaderMeta?.title || compareSourceObj?.title || compareSourceObj?.source_name, "对照资料")}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center h-5 px-2 rounded-full text-[11px] font-medium shrink-0 tabular-nums",
                      rightCompareCapture
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "bg-[var(--bg-surface)] text-[var(--ink-muted)]",
                    )}
                  >
                    {rightCompareCapture ? `已采 · ${rightCompareCapture.text.length}字` : "未采"}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <SimpleTooltip label="交换左右资料">
                    <button
                      type="button"
                      aria-label="交换左右资料"
                      onClick={swapCompareSources}
                      className="h-6 px-2 rounded-md text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1 transition-colors"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      交换
                    </button>
                  </SimpleTooltip>
                  <button
                    type="button"
                    onClick={() => navigate(`/sources/${encodeURIComponent(compareSourceId)}`)}
                    className="h-6 px-2 rounded-md text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    全屏打开
                  </button>
                  <button
                    type="button"
                    aria-label="收起对照阅读"
                    onClick={closeCompareSource}
                    className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {/* Dual-Document Compare Capture & Card Synthesis Strip */}
              <div
                aria-label="双资料对比采集工具条"
                className="px-3 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] shrink-0">
                    <Scale className="h-3 w-3 text-[var(--accent)]" />
                    对比采集
                  </span>

                  <div className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] overflow-hidden max-w-[200px]">
                    <SimpleTooltip
                      label={`采集左栏「${cleanDisplayTitle(readerMeta?.title || currentSourceTitle, "左侧资料")}」当前划词（未划词则采集当前章节摘要）`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCaptureCompareSide("left")}
                        className={cn(
                          "h-6 px-2 text-[11px] font-medium transition-colors inline-flex items-center gap-1 min-w-0",
                          leftCompareCapture
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        <span className="truncate">
                          {leftCompareCapture
                            ? `已采 ${leftCompareCapture.title.slice(0, 8)} · ${leftCompareCapture.text.length}字`
                            : "采左栏观点"}
                        </span>
                      </button>
                    </SimpleTooltip>
                    {leftCompareCapture ? (
                      <button
                        type="button"
                        aria-label="清空左栏采集"
                        onClick={() => clearCompareCapture(docTarget?.sourceId)}
                        className="h-6 px-1.5 bg-[var(--accent-soft)] text-[var(--accent)] hover:text-[var(--danger)] transition-colors shrink-0"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] overflow-hidden max-w-[200px]">
                    <SimpleTooltip
                      label={`采集右栏「${cleanDisplayTitle(compareReaderMeta?.title || compareSourceObj?.title || compareSourceObj?.source_name, "右侧资料")}」当前划词（未划词则采集当前章节摘要）`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCaptureCompareSide("right")}
                        className={cn(
                          "h-6 px-2 text-[11px] font-medium transition-colors inline-flex items-center gap-1 min-w-0",
                          rightCompareCapture
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                        )}
                      >
                        <span className="truncate">
                          {rightCompareCapture
                            ? `已采 ${rightCompareCapture.title.slice(0, 8)} · ${rightCompareCapture.text.length}字`
                            : "采右栏观点"}
                        </span>
                      </button>
                    </SimpleTooltip>
                    {rightCompareCapture ? (
                      <button
                        type="button"
                        aria-label="清空右栏采集"
                        onClick={() => clearCompareCapture(compareSourceId)}
                        className="h-6 px-1.5 bg-[var(--accent-soft)] text-[var(--accent)] hover:text-[var(--danger)] transition-colors shrink-0"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ) : null}
                  </div>

                  {leftCompareCapture || rightCompareCapture ? (
                    <button
                      type="button"
                      title="清空双栏采集内容"
                      aria-label="清空双栏采集内容"
                      onClick={() => {
                        clearCompareCapture(docTarget?.sourceId);
                        clearCompareCapture(compareSourceId);
                      }}
                      className="h-6 px-1.5 rounded-full text-[11px] text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-0.5 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                      清空
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleSynthesizeCompareToBoard}
                    className="v2-pressable inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] text-[11px] font-medium transition-colors"
                  >
                    <Network className="h-3 w-3" />
                    <span>合成对比卡 → 白板</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSynthesizeCompareToNote}
                    className="v2-pressable inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] text-[11px] font-medium transition-colors"
                  >
                    <StickyNote className="h-3 w-3 text-[var(--warm)]" />
                    <span>合成对比随记</span>
                  </button>
                </div>
              </div>
              <div ref={rightComparePaneRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <ErrorBoundary
                  variant="panel"
                  title="对照资料面板渲染异常"
                  resetKey={compareSourceId}
                  onClosePanel={closeCompareSource}
                >
                  <DocumentPane
                    key={`compare:${compareSourceId}`}
                    sourceId={compareSourceId}
                    versionId={compareSourceObj?.latest_version_id ?? undefined}
                    showPageHeader={false}
                    onAskSelection={handleAskSelection}
                    onReaderMetaChange={setCompareReaderMeta}
                    onSendExcerptToBoard={handleSendExcerptToParallelBoard}
                    onSendImageToBoard={handleSendImageToParallelBoard}
                  />
                </ErrorBoundary>
              </div>
            </div>
          ) : null}

          {/* Parallel Spatial Whiteboard Docked Right */}
          {parallelBoardOpen && parallelBoardId ? (
            <div className="hidden md:flex flex-1 min-w-0 h-full flex-col bg-[var(--bg-app)] border-l border-[var(--border-default)] v2-board-panel-enter">
              <div className="h-10 px-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Network className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                    线索白板
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)] truncate hidden xl:inline">
                    划词拖放或点「摘录到白板」生成带定位摘录
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {matchedSourceGraph ? (
                    <button
                      type="button"
                      onClick={() => navigate(buildKnowledgeHref({ graph: matchedSourceGraph.id }))}
                      className="h-6 px-2 rounded-md text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      全屏白板
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label="收起线索白板"
                    onClick={() => setParallelBoardOpen(false)}
                    className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <ErrorBoundary
                  variant="panel"
                  title="线索白板渲染异常"
                  resetKey={parallelBoardId}
                  onClosePanel={() => setParallelBoardOpen(false)}
                >
                  <Suspense
                    fallback={
                      <div className="h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在加载线索白板…
                      </div>
                    }
                  >
                    <LazyRelationGraphCanvas
                      graphId={parallelBoardId}
                      nodes={matchedGraphDetail?.nodes ?? EMPTY_GRAPH_NODES}
                      edges={parallelBoardEdges}
                      selectedNodeId={null}
                      selectedEdgeId={null}
                      pendingExcerpt={pendingBoardExcerpt}
                      hasLinkedSource={Boolean(docTarget?.sourceId)}
                      onSelectNode={handleJumpParallelBoardNode}
                      onSelectEdge={NOOP_SELECT}
                      onJumpToSourceAnchor={handleJumpFromParallelBoard}
                      onJumpNodeToSource={handleJumpParallelBoardNode}
                      onHoverSourceAnchor={handleHoverBoardSourceAnchor}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            </div>
          ) : null}

          {/* Docked Right Plugin Slot */}
          {!parallelBoardOpen && !compareSourceId && dockedPluginId ? (() => {
            const cfg = ISLAND_CONFIG[dockedPluginId];
            const Icon = cfg.icon;
            return (
              <FloatingIslandContainer
                id={dockedPluginId}
                title={cfg.title}
                icon={<Icon className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
              >
                {renderIslandBody(dockedPluginId)}
              </FloatingIslandContainer>
            );
          })() : null}
        </div>

        {/* Floating Frosted-Glass Plugin Islands (Overlaying Borderless Canvas) */}
        {!zenActive
          ? (["ask", "notes", "radar", "typography", "toc"] as IslandPluginId[]).map((id) => {
              if (islands[id].mode !== "floating") return null;
              const cfg = ISLAND_CONFIG[id];
              const Icon = cfg.icon;
              return (
                <FloatingIslandContainer
                  key={id}
                  id={id}
                  title={cfg.title}
                  icon={<Icon className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
                >
                  {renderIslandBody(id)}
                </FloatingIslandContainer>
              );
            })
          : null}

        {/* Reader <-> Spatial Whiteboard Animated Bézier Gravitational Tether Overlay */}
        {tetherLine ? (() => {
          const dx = Math.max(64, Math.abs(tetherLine.x2 - tetherLine.x1) * 0.45);
          const d = `M ${tetherLine.x1} ${tetherLine.y1} C ${tetherLine.x1 + dx} ${tetherLine.y1}, ${tetherLine.x2 - dx} ${tetherLine.y2}, ${tetherLine.x2} ${tetherLine.y2}`;
          return (
            <svg className="v2-tether-svg" aria-hidden="true">
              <path d={d} className="v2-tether-glow" />
              <path d={d} className="v2-tether-path" />
              <circle cx={tetherLine.x1} cy={tetherLine.y1} r="4.5" fill="var(--accent)" />
              <circle cx={tetherLine.x2} cy={tetherLine.y2} r="4.5" fill="var(--accent)" opacity="0.85" />
            </svg>
          );
        })() : null}

        {/* Right-Edge Drag-Hover Auto-Wake Zone when Whiteboard is Closed */}
        {draggingExcerpt && !parallelBoardOpen && !zenActive ? (
          <div
            aria-label="拖至右侧边缘停顿以唤醒空间白板"
            data-hovering={edgeWakeHovering ? "true" : "false"}
            className="hidden lg:flex v2-board-edge-wake"
            onDragEnter={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              setEdgeWakeHovering(true);
              clearEdgeWakeTimer();
              edgeWakeTimerRef.current = window.setTimeout(() => {
                edgeWakeTimerRef.current = null;
                setEdgeWakeHovering(false);
                setParallelBoardOpen(true);
              }, 380);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              if (!edgeWakeHovering) setEdgeWakeHovering(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              clearEdgeWakeTimer();
              setEdgeWakeHovering(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              clearEdgeWakeTimer();
              setEdgeWakeHovering(false);
              setDraggingExcerpt(false);
              const rawPayload = e.dataTransfer.getData(NEXUS_SELECTION_MIME);
              if (rawPayload) {
                try {
                  const parsed = JSON.parse(rawPayload) as DroppedSelectionPayload;
                  if (parsed.quote?.trim()) {
                    handleSendExcerptToParallelBoard({
                      sourceId: parsed.sourceId || docTarget?.sourceId || "",
                      versionId: parsed.versionId || docTarget?.versionId || "",
                      sourceTitle: parsed.sourceTitle || currentSourceTitle || "未命名资料",
                      quote: parsed.quote.trim(),
                      charStart: parsed.charStart,
                      charEnd: parsed.charEnd,
                    });
                    return;
                  }
                } catch {
                  // Fallback to plain text below
                }
              }
              const plain = e.dataTransfer.getData("text/plain").trim();
              if (plain && docTarget?.sourceId) {
                handleSendExcerptToParallelBoard({
                  sourceId: docTarget.sourceId,
                  versionId: docTarget.versionId || "",
                  sourceTitle: currentSourceTitle || "未命名资料",
                  quote: plain,
                });
              } else {
                setParallelBoardOpen(true);
              }
            }}
          >
            <div className="v2-board-edge-pill">
              {edgeWakeHovering ? <span className="v2-board-edge-progress" aria-hidden="true" /> : null}
              <Network className="h-4 w-4 relative z-10 shrink-0" />
              <span className="relative z-10">
                {edgeWakeHovering ? "即将唤醒白板…" : "拖至边缘唤醒白板"}
              </span>
            </div>
          </div>
        ) : null}

        {/* Minimal Right-Edge Frosted-Glass Plugin Dock */}
        {!zenActive ? (
          <aside aria-label="阅读插件浮空岛坞" className="v2-glass-surface v2-plugin-dock">
            <SimpleTooltip
              side="left"
              label={parallelBoardOpen ? "收起并行线索白板" : "展开并行线索白板（边读边摘录连线）"}
            >
              <button
                type="button"
                data-active={parallelBoardOpen ? "true" : "false"}
                aria-label="线索白板"
                onClick={() => {
                  setParallelBoardOpen((v) => {
                    if (!v) setCompareSourceId(null);
                    return !v;
                  });
                }}
                className="v2-plugin-dock-btn v2-pressable"
              >
                <Network className="h-4 w-4" />
              </button>
            </SimpleTooltip>
            <Popover open={comparePickerOpen} onOpenChange={setComparePickerOpen}>
              <SimpleTooltip
                side="left"
                label={compareSourceId ? "切换或收起双资料对照精读" : "双资料左右对照精读"}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-active={compareSourceId ? "true" : "false"}
                    aria-label="双资料对照精读"
                    className="v2-plugin-dock-btn v2-pressable"
                  >
                    <Columns2 className="h-4 w-4" />
                  </button>
                </PopoverTrigger>
              </SimpleTooltip>
              <PopoverContent
                side="left"
                align="center"
                style={{ width: 384, maxWidth: "calc(100vw - 3rem)" }}
                className="p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[var(--ink-primary)]">选择对照资料</span>
                    <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                      共 {compareCandidates.length} 份
                    </span>
                  </div>
                  {compareSourceId ? (
                    <button
                      type="button"
                      onClick={() => {
                        closeCompareSource();
                        setComparePickerOpen(false);
                      }}
                      className="text-xs text-[var(--danger)] hover:underline shrink-0"
                    >
                      关闭对照
                    </button>
                  ) : null}
                </div>
                <input
                  value={compareFilter}
                  onChange={(e) => setCompareFilter(e.target.value)}
                  placeholder="输入文件名、目录名或标题模糊筛选…"
                  className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <div style={{ maxHeight: 420 }} className="overflow-y-auto pr-0.5 space-y-2">
                  {!compareTrimmedFilter && relatedSources.length > 0 ? (
                    <div className="space-y-1">
                      <p className="px-1.5 text-[11px] font-medium text-[var(--accent)] flex items-center gap-1">
                        <Radar className="h-3 w-3" />
                        库内关联推荐 ({relatedSources.length})
                      </p>
                      <div className="space-y-0.5">
                        {relatedSources.map((rel) => {
                          const compact = formatCompactSourcePath(rel.subtitle);
                          return (
                            <button
                              key={`rel:${rel.id}`}
                              type="button"
                              onClick={() => openCompareSource(rel.id)}
                              className={cn(
                                "w-full text-left px-2 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2",
                                compareSourceId === rel.id
                                  ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                  : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                              )}
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">
                                  {cleanDisplayTitle(rel.title)}
                                </span>
                                {compact ? (
                                  <span className="block truncate text-[11px] font-mono text-[var(--ink-muted)]">
                                    {compact}
                                  </span>
                                ) : null}
                              </span>
                              {compareSourceId === rel.id ? (
                                <span className="shrink-0 text-[11px]">当前</span>
                              ) : rel.shared_terms[0] ? (
                                <span className="shrink-0 px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px]">
                                  {rel.shared_terms[0]}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {compareFolderGroups.length > 0 ? (
                    <div className="space-y-1.5">
                      {!compareTrimmedFilter && relatedSources.length > 0 ? (
                        <p className="px-1.5 pt-1 text-[11px] font-medium text-[var(--ink-muted)] border-t border-[var(--border-default)]">
                          全部资料 ({compareCandidates.length})
                        </p>
                      ) : null}
                      {compareFolderGroups.map((group) => {
                        const isCollapsed =
                          !compareTrimmedFilter &&
                          compareFolderGroups.length > 3 &&
                          collapsedCompareFolders[group.key] !== false
                            ? true
                            : collapsedCompareFolders[group.key] === true;
                        return (
                          <div key={group.key} className="space-y-0.5">
                            {compareFolderGroups.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedCompareFolders((prev) => ({
                                    ...prev,
                                    [group.key]: !isCollapsed,
                                  }))
                                }
                                className="w-full px-1.5 py-1 rounded-md text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2"
                              >
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  {isCollapsed ? (
                                    <ChevronRight className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                                  )}
                                  <Folder className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                                  <span className="truncate">{group.label}</span>
                                </span>
                                <span className="text-[10px] text-[var(--ink-muted)] tabular-nums shrink-0">
                                  {group.items.length}
                                </span>
                              </button>
                            ) : null}
                            {!isCollapsed
                              ? group.items.map((src) => {
                                  const meta = extractSourceDisplayMeta(src);
                                  const compact = formatCompactSourcePath(src.source_name);
                                  return (
                                    <button
                                      key={src.id}
                                      type="button"
                                      onClick={() => openCompareSource(src.id)}
                                      className={cn(
                                        "w-full text-left px-2 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2",
                                        compareSourceId === src.id
                                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                                          : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                                      )}
                                    >
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate">{meta.displayTitle}</span>
                                        {compact ? (
                                          <span className="block truncate text-[11px] font-mono text-[var(--ink-muted)]">
                                            {compact}
                                          </span>
                                        ) : null}
                                      </span>
                                      <span className="shrink-0 inline-flex items-center gap-1">
                                        {compareSourceId === src.id ? (
                                          <span className="text-[11px]">当前</span>
                                        ) : (
                                          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-mono text-[var(--ink-muted)]">
                                            {meta.format}
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                  );
                                })
                              : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="px-2 py-4 text-xs text-[var(--ink-muted)] text-center">
                      {compareTrimmedFilter ? `未找到匹配「${compareTrimmedFilter}」的资料` : "暂无可对照的其他资料"}
                    </p>
                  )}
                </div>
              </PopoverContent>
            </Popover>
            {(["ask", "notes", "radar", "typography", "toc"] as IslandPluginId[]).map((id) => {
              const cfg = ISLAND_CONFIG[id];
              const Icon = cfg.icon;
              const active = islands[id].mode !== "closed";
              return (
                <SimpleTooltip
                  key={id}
                  side="left"
                  label={`${cfg.title}${active ? "（点击收起）" : "（点击展开浮空岛）"}`}
                >
                  <button
                    type="button"
                    data-active={active ? "true" : "false"}
                    aria-label={cfg.title}
                    onClick={() => toggleIsland(id, "floating")}
                    className="v2-plugin-dock-btn v2-pressable"
                  >
                    <Icon className="h-4 w-4" />
                    {cfg.badge && cfg.badge > 0 ? (
                      <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-semibold tabular-nums inline-flex items-center justify-center">
                        {cfg.badge > 99 ? "99+" : cfg.badge}
                      </span>
                    ) : null}
                  </button>
                </SimpleTooltip>
              );
            })}
            <span aria-hidden="true" className="h-px w-5 bg-[var(--border-default)] my-0.5" />
            <SimpleTooltip side="left" label="拆出为独立阅读窗口">
              <button
                type="button"
                aria-label="拆出独立阅读窗口"
                onClick={() => {
                  const title = currentSourceTitle || "资料研读";
                  void desktopBridge.window
                    .openDetached(`${location.pathname}${location.search}`, title)
                    .then((ok) => {
                      pushToast(
                        ok
                          ? { kind: "info", title: `已在独立窗口打开「${title}」` }
                          : { kind: "error", title: `无法拆出独立窗口「${title}」` },
                      );
                    });
                }}
                className="v2-plugin-dock-btn v2-pressable"
              >
                <ExternalLink className="h-4 w-4" />
              </button>
            </SimpleTooltip>
          </aside>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
