import { assistantEntry } from "../../lib/assistantEntry";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Crosshair,
  ExternalLink,
  List,
  Loader2,
  Maximize2,
  Minus,
  MoreHorizontal,
  Network,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "../../../api";
import type { Concept, ConceptLink, Domain, GalaxySnapshotConcept } from "../../../types";
import { useConceptDetailQuery, useGalaxyQuery, useSourcesQuery } from "../../api/queries";
import { GalaxyCuration } from "./GalaxyCuration";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { LiquidGlassDock } from "../../components/tactile";
import { Badge, type BadgeVariant } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/DropdownMenu";
import { GalaxyEmptyArt } from "../../components/ui/EmptyIllustrations";
import { EmptyState } from "../../components/ui/EmptyState";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { cleanKnowledgeNodePreview } from "../../lib/boardOverlayUtils";
import { cn } from "../../lib/cn";
import {
  cleanPlainSummary,
  errorMessage,
  extractSourceDisplayMeta,
  formatShortDate,
  relationTypeLabel,
} from "../../lib/format";
import { refreshGalaxyViews } from "../../lib/galaxySync";
import { buildKnowledgeHref } from "../../lib/navigation";
import { extractObjectEmbeds } from "../../lib/noteSyntax";
import { useBoardStore } from "../../stores/boardStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import {
  EDGE_PALETTE,
  GalaxySigmaCanvas,
  type CommunitySummary,
  type ConceptInsightTier,
  type GalaxyCanvasHandle,
  type GalaxyPresentation,
} from "./GalaxySigmaCanvas";

import { GalaxyCoreList } from "./GalaxyCoreList";
import { selectCoreIds } from "./galaxyLayout";
import { sharedGalaxySearchClient } from "./galaxySearchApi";
import {
  buildConceptSelectionParams,
  isAbortError,
  isSnapshotConflictError,
  resolveEffectiveCanvasQuery,
  resolveGalaxySelectionState,
  resolvePendingConceptSelection,
  type GalaxyDataWithOptionalMeta,
  type PendingConceptSelection,
} from "./galaxySearchController";
import {
  buildGalaxySearchIndex,
  canvasMatchIds,
  computeConceptConnectivity,
  createConceptCopyCleaner,
  mergeLocalAndRemoteGalaxyMatches,
  queryGalaxySearchIndex,
  type LocalGalaxySearchResult,
  type SearchableConcept,
} from "./galaxySearchIndex";
import {
  GalaxyCanvasSearchBox,
  GalaxyListSearchBar,
  GalaxyPathConceptPicker,
} from "./GalaxySearchControls";

const EMPTY_IDS: string[] = [];
const EMPTY_CONCEPTS: SearchableConcept[] = [];
const EMPTY_LINKS: ConceptLink[] = [];
const EMPTY_DOMAINS: Domain[] = [];
const PAGE_SIZE = 60;
const LIST_REMOTE_SEARCH_LIMIT = 50;
const LIST_REMOTE_DEBOUNCE_MS = 160;
const MemoGalaxySigmaCanvas = memo(GalaxySigmaCanvas);
const cleanConceptCopy = createConceptCopyCleaner(cleanPlainSummary, cleanKnowledgeNodePreview);
const EMPTY_VIEW = {
  communities: [] as CommunitySummary[],
  conceptCommunityMap: {} as Record<string, CommunitySummary>,
  ranked: EMPTY_IDS,
  simplifiedEdges: false,
};

function RegionChoices({ view, active, choose, list = false }: {
  view: typeof EMPTY_VIEW;
  active: string;
  choose: (id: string) => void;
  list?: boolean;
}) {
  const { communities } = view;
  const limit = list ? 6 : 10;
  const [page, setPage] = useState(0);
  const pages = Math.ceil(communities.length / limit);
  const current = Math.min(page, Math.max(0, pages - 1));
  useEffect(() => {
    const index = communities.findIndex((c) => c.id === active);
    setPage(index < 0 ? 0 : Math.floor(index / limit));
  }, [active, communities, limit]);
  return (
    <>
      {communities.slice(current * limit, (current + 1) * limit).map((comm) => (
        <button
          key={comm.id}
          type="button"
          aria-pressed={active === comm.id}
          title={comm.label}
          onClick={() => choose(active === comm.id ? "all" : comm.id)}
          className={cn(
            "inline-flex items-center gap-1 px-2 rounded-full text-xs border transition-colors max-w-36",
            list ? "py-1" : "py-0.5",
            active === comm.id
              ? "border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
              : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
          )}
        >
          <i className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: comm.color }} />
          <span className="truncate">{comm.label}</span>
          {!list && <span className="text-xs text-[var(--ink-muted)] tabular-nums">{comm.count}</span>}
        </button>
      ))}
      {pages > 1 && (
        <span className="inline-flex items-center gap-2 text-xs tabular-nums">
          <button type="button" disabled={!current} className="text-[var(--accent)] disabled:opacity-40"
            onClick={() => setPage(current - 1)}>上一组星域</button>
          {current + 1} / {pages}
          <button type="button" disabled={current + 1 === pages} className="text-[var(--accent)] disabled:opacity-40"
            onClick={() => setPage(current + 1)}>下一组星域</button>
        </span>
      )}
    </>
  );
}

type ConceptWithOptionalSources = Concept & {
  source_count?: number | null;
  sources?: ReadonlyArray<unknown> | null;
  source_ids?: ReadonlyArray<string> | null;
};

function resolveConceptSourceCount(concept: Concept): number | null {
  const extended = concept as ConceptWithOptionalSources;
  if (typeof extended.source_count === "number" && Number.isFinite(extended.source_count)) {
    return extended.source_count;
  }
  if (Array.isArray(extended.source_ids)) {
    return new Set(extended.source_ids.filter(Boolean)).size;
  }
  if (Array.isArray(extended.sources)) {
    return extended.sources.length;
  }
  return null;
}

function resolveConceptInsightTier(input: {
  sourceCount: number | null;
  noteCiteCount: number;
  inCuratedBoard: boolean;
}): ConceptInsightTier {
  if (input.noteCiteCount > 0 || input.inCuratedBoard) return "settled";
  if (input.sourceCount !== null && input.sourceCount >= 2) return "hub";
  return "collected";
}

function GalaxyEmptyStatePanel({ onOpenImport }: { onOpenImport: () => void }) {
  const { data: librarySources = [] } = useSourcesQuery(false);
  return (
    <div className="h-full flex items-center justify-center p-6">
      <EmptyState
        illustration={<GalaxyEmptyArt />}
        title={librarySources.length > 0 ? "概念星图尚未点亮" : "还没有全局概念"}
        description={
          librarySources.length > 0
            ? `资料库已有 ${librarySources.length} 份资料，尚未提取跨资料概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨资料关联汇聚到星图中。`
            : "导入资料并生成知识脉络后，跨资料的概念网络会自动在这里汇聚成概念星图。"
        }
        action={
          <div className="flex flex-col items-center gap-3.5 max-w-xl">
            {librarySources.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {librarySources.slice(0, 5).map((src) => {
                  const meta = extractSourceDisplayMeta(src);
                  return (
                    <Link
                      key={src.id}
                      to={`/sources/${encodeURIComponent(src.id)}`}
                      className="inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors"
                    >
                      <Sparkles className="h-3 w-3 text-[var(--accent)] shrink-0" />
                      <span className="truncate">{meta.displayTitle}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {librarySources.length > 0 ? (
                <Link
                  to={`/sources/${encodeURIComponent(librarySources[0].id)}`}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  打开资料并提取线索
                </Link>
              ) : (
                <Button variant="primary" size="sm" onClick={onOpenImport}>
                  <Plus className="h-3.5 w-3.5" />
                  导入资料
                </Button>
              )}
              <Link
                to="/sources"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                前往资料库{librarySources.length > 0 ? ` (${librarySources.length})` : ""}
              </Link>
              <Link
                to="/knowledge"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                前往线索白板
              </Link>
            </div>
          </div>
        }
      />
    </div>
  );
}

function buildConceptFallbackSubtitle(input: {
  communityLabel?: string | null;
  canonicalLabel: string;
  degree: number;
  sourceCount: number | null;
}): string {
  const parts: string[] = [];
  const label = (input.communityLabel || "").trim();
  if (label && label.toLowerCase() !== input.canonicalLabel.trim().toLowerCase()) {
    parts.push(label);
  }
  if (input.sourceCount != null && input.sourceCount >= 2) {
    parts.push(`跨 ${input.sourceCount} 篇资料`);
  }
  parts.push(input.degree > 0 ? `关联 ${input.degree} 个概念` : "待建立概念关联");
  return parts.join(" · ");
}

interface ConceptInsightPresentation {
  tier: ConceptInsightTier;
  badgeLabel: string;
  shortLabel: string;
  badgeVariant: BadgeVariant;
  mentionCount: number;
  sourceCount: number | null;
  degree: number;
  noteCiteCount: number;
  inCuratedBoard: boolean;
  hintText: string;
}

function describeConceptInsight(input: {
  mentionCount: number;
  sourceCount: number | null;
  degree: number;
  noteCiteCount: number;
  inCuratedBoard: boolean;
}): ConceptInsightPresentation {
  const { mentionCount, sourceCount, degree, noteCiteCount, inCuratedBoard } = input;
  const isSettled = noteCiteCount > 0 || inCuratedBoard;
  const isConfirmedCrossSource = sourceCount !== null && sourceCount >= 2;
  const isHighDegree = degree >= 3;

  if (isSettled) {
    const hintText =
      noteCiteCount > 0 && inCuratedBoard
        ? `已被 ${noteCiteCount} 条随记双链引用，并纳入线索白板沉淀。`
        : noteCiteCount > 0
          ? `已被 ${noteCiteCount} 条随记通过 [[双链]] 引用沉淀。`
          : "已纳入线索白板并形成整理结构，可结合原文继续深挖。";
    return {
      tier: "settled",
      badgeLabel: "已沉淀",
      shortLabel: "已沉淀",
      badgeVariant: "success",
      mentionCount,
      sourceCount,
      degree,
      noteCiteCount,
      inCuratedBoard,
      hintText,
    };
  }

  if (isConfirmedCrossSource) {
    return {
      tier: "hub",
      badgeLabel: "跨资料枢纽",
      shortLabel: "跨资料",
      badgeVariant: "warm",
      mentionCount,
      sourceCount,
      degree,
      noteCiteCount,
      inCuratedBoard,
      hintText: `已在 ${sourceCount} 篇资料中交汇出现，建议通过随记双链或线索白板系统沉淀。`,
    };
  }

  if (isHighDegree) {
    return {
      tier: "collected",
      badgeLabel: "高频关联概念",
      shortLabel: "高频关联",
      badgeVariant: "neutral",
      mentionCount,
      sourceCount,
      degree,
      noteCiteCount,
      inCuratedBoard,
      hintText:
        sourceCount === 1
          ? "在当前资料中与多个概念高频关联，可结合随记双链或白板进一步梳理。"
          : "在星图中与多个概念高频关联，可点击查看具体出处或结合伴读梳理脉络。",
    };
  }

  return {
    tier: "collected",
    badgeLabel: "已收录",
    shortLabel: "已收录",
    badgeVariant: "neutral",
    mentionCount,
    sourceCount,
    degree,
    noteCiteCount,
    inCuratedBoard,
    hintText: "已收录入概念星图，可结合伴读追问来龙去脉或核对来源白板。",
  };
}

export default function GalaxyPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const { state: routeState, key: locationKey } = useLocation();
  const { data, isLoading, isError, error, refetch, isFetching } = useGalaxyQuery();
  const galaxyData = data as GalaxyDataWithOptionalMeta | undefined;
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const boardsByGraph = useBoardStore((s) => s.byGraph);

  const urlConceptId = params.get("concept");
  const [pendingSelection, setPendingSelection] = useState<PendingConceptSelection | null>(null);
  const selfDispatchedUrlIdsRef = useRef<Set<string | null>>(new Set());
  const pendingResolution = resolvePendingConceptSelection(
    urlConceptId,
    pendingSelection,
    selfDispatchedUrlIdsRef.current,
    locationKey,
  );
  const requestedId = pendingResolution.effectiveRequestedId;
  const merged = useMemo(() => new Map(Object.entries(galaxyData?.merged_into ?? {})), [galaxyData?.merged_into]);

  const canvasRef = useRef<GalaxyCanvasHandle>(null);
  const [domainFilter, setDomainFilter] = useState("all");
  const [hideIsolated, setHideIsolated] = useState(false);
  const [edgeKindFilter, setEdgeKindFilter] = useState<"all" | "directed" | "undirected">("all");
  const [egoDepth, setEgoDepth] = useState<1 | 2>(1);
  const [timelapseActive, setTimelapseActive] = useState(false);
  const [timelapsePlaying, setTimelapsePlaying] = useState(false);
  const [timelapseStep, setTimelapseStep] = useState(0);
  const [timelapseSpeed, setTimelapseSpeed] = useState<0.5 | 1 | 2>(1);
  const [followPreference, setFollowPreference] = useState<boolean | null>(null);
  const [timelapseScrubbing, setTimelapseScrubbing] = useState(false);
  const searchQueryMirrorRef = useRef("");
  const [canvasSettledQuery, setCanvasSettledQuery] = useState("");
  const [canvasMatches, setCanvasMatches] = useState<ReadonlySet<string>>();
  const applyCanvasQuery = useCallback((query: string, ids?: ReadonlySet<string>) => {
    setCanvasSettledQuery(query);
    setCanvasMatches(ids);
  }, []);
  const [listSettledQuery, setListSettledQuery] = useState("");
  const [searchResetVersion, setSearchResetVersion] = useState(0);
  const [remoteConceptById, setRemoteConceptById] = useState<Map<string, SearchableConcept>>(
    () => new Map(),
  );
  const [presentation, setPresentation] = useState<GalaxyPresentation | null>(null);
  const [page, setPage] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<"canvas" | "list">("canvas");
  const [listScrolled, setListScrolled] = useState(false);
  const [legendExpanded, setLegendExpanded] = useState(false);
  const [pathOpen, setPathOpen] = useState(false);
  const [pathStart, setPathStart] = useState("");
  const [pathEnd, setPathEnd] = useState("");
  const [pathLoading, setPathLoading] = useState(false);
  const [pathError, setPathError] = useState("");
  const [pathResult, setPathResult] = useState<{
    labels: string[];
    nodeIds: string[];
    edgeIds: string[];
    explanation: string;
  } | null>(null);
  const [refreshingDomains, setRefreshingDomains] = useState(false);
  const [listRemoteState, setListRemoteState] = useState<{
    query: string;
    snapshotToken: string | null;
    domainId: string | null;
    items: GalaxySnapshotConcept[];
    stale: boolean;
  }>({
    query: "",
    snapshotToken: null,
    domainId: null,
    items: [],
    stale: false,
  });

  const revision = galaxyData?.snapshot?.data_revision;
  const snapshotToken = galaxyData?.snapshot?.token ?? null;
  const dataTruncated = Boolean(galaxyData?.truncated || galaxyData?.coverage?.complete === false);
  const pathRequest = useRef(0);
  const staleRefreshTokenRef = useRef<string | null>(null);
  const clearPath = useCallback(() => {
    pathRequest.current += 1;
    setPathResult(null);
    setPathError("");
    setPathLoading(false);
  }, []);
  useEffect(clearPath, [revision, clearPath]);
  useEffect(() => {
    setDomainFilter("all");
    setRemoteConceptById((prev) => (prev.size > 0 ? new Map() : prev));
  }, [revision]);
  useEffect(() => {
    sharedGalaxySearchClient.syncSnapshot(snapshotToken);
    if (staleRefreshTokenRef.current && staleRefreshTokenRef.current !== snapshotToken) {
      staleRefreshTokenRef.current = null;
    }
  }, [snapshotToken]);

  const handleSnapshotStale = useCallback(
    (staleToken: string) => {
      if (!staleToken || staleRefreshTokenRef.current === staleToken) return;
      staleRefreshTokenRef.current = staleToken;
      void refreshGalaxyViews(queryClient).catch(() => {
        void refetch();
      });
    },
    [queryClient, refetch],
  );

  const handleManualRefresh = useCallback(() => {
    sharedGalaxySearchClient.invalidate(snapshotToken);
    staleRefreshTokenRef.current = null;
    void refreshGalaxyViews(queryClient).catch(() => {
      void refetch();
    });
  }, [queryClient, refetch, snapshotToken]);

  const concepts = (galaxyData?.concepts as SearchableConcept[] | undefined) ?? EMPTY_CONCEPTS;
  const links = galaxyData?.links ?? EMPTY_LINKS;
  const domains = galaxyData?.domains ?? EMPTY_DOMAINS;

  const byId = useMemo(() => {
    const map = new Map<string, SearchableConcept>();
    for (let i = 0; i < concepts.length; i += 1) {
      const c = concepts[i];
      map.set(c.id, c);
    }
    return map;
  }, [concepts]);
  const { connectedConceptIds, degreeByConceptId } = useMemo(
    () => computeConceptConnectivity(byId, links),
    [byId, links],
  );

  // Resolve selection & detail query ID before invoking `useConceptDetailQuery`
  // so merged deep links wait for `merged_into` and missing IDs skip 404 requests.
  const selectionDraft = useMemo(
    () =>
      resolveGalaxySelectionState({
        requestedId,
        data: galaxyData,
        mergedInto: merged,
        byId,
        remoteConceptById,
        isFetchingGalaxy: isFetching,
      }),
    [requestedId, galaxyData, merged, byId, remoteConceptById, isFetching],
  );
  const { data: conceptDetail, isLoading: detailLoading } = useConceptDetailQuery(
    selectionDraft.detailQueryId,
  );
  const selectionState = useMemo(
    () =>
      selectionDraft.selectedConcept
        ? selectionDraft
        : resolveGalaxySelectionState({
            requestedId,
            data: galaxyData,
            mergedInto: merged,
            byId,
            remoteConceptById,
            detailConceptFallback: conceptDetail?.concept ?? null,
            isFetchingGalaxy: isFetching,
            isLoadingDetail: detailLoading,
          }),
    [
      selectionDraft,
      requestedId,
      galaxyData,
      merged,
      byId,
      remoteConceptById,
      conceptDetail?.concept,
      isFetching,
      detailLoading,
    ],
  );
  const selectedId = selectionState.resolvedId;
  const selectedConcept = selectionState.selectedConcept;

  const { noteCiteCountByConceptId, boardCitedConceptIds, curatedGraphIds } = useMemo(() => {
    const noteCounts = new Map<string, number>();
    for (const note of standaloneNotes) {
      const citedInNote = new Set<string>();
      for (const embed of extractObjectEmbeds(note.body)) {
        if (embed.kind === "concept") citedInNote.add(merged.get(embed.id) ?? embed.id);
      }
      for (const cid of citedInNote) {
        noteCounts.set(cid, (noteCounts.get(cid) ?? 0) + 1);
      }
    }
    const boardCited = new Set<string>();
    const curatedGraphs = new Set<string>();
    for (const [graphId, overlay] of Object.entries(boardsByGraph)) {
      const hasBoardWork =
        overlay.groups.length > 0 ||
        overlay.pinnedNotes.length > 0 ||
        overlay.customEdges.length > 0 ||
        overlay.stages.length > 0 ||
        Object.keys(overlay.positions).length > 0;
      if (hasBoardWork) curatedGraphs.add(graphId);
      for (const pinned of overlay.pinnedNotes) {
        for (const embed of extractObjectEmbeds(pinned.body)) {
          if (embed.kind === "concept") boardCited.add(merged.get(embed.id) ?? embed.id);
        }
      }
    }
    return {
      noteCiteCountByConceptId: noteCounts,
      boardCitedConceptIds: boardCited,
      curatedGraphIds: curatedGraphs,
    };
  }, [standaloneNotes, boardsByGraph, merged]);

  const insightTierById = useMemo<Record<string, ConceptInsightTier>>(() => {
    const tiers: Record<string, ConceptInsightTier> = {};
    for (const c of concepts) {
      tiers[c.id] = resolveConceptInsightTier({
        sourceCount: resolveConceptSourceCount(c),
        noteCiteCount: noteCiteCountByConceptId.get(c.id) ?? 0,
        inCuratedBoard:
          boardCitedConceptIds.has(c.id) ||
          Boolean(c.source_graph_id && curatedGraphIds.has(c.source_graph_id)),
      });
    }
    return tiers;
  }, [concepts, noteCiteCountByConceptId, boardCitedConceptIds, curatedGraphIds]);

  const connectedCount = connectedConceptIds.size;
  const isolatedCount = Math.max(0, concepts.length - connectedCount);
  const effectiveHideIsolated = hideIsolated && connectedCount > 0 && isolatedCount > 0;
  const visibleConceptCount = effectiveHideIsolated ? connectedCount : concepts.length;
  // Fast playback on a large map should start with a stable overview.
  const timelapseAutoFollow = followPreference ?? visibleConceptCount < 400;
  const canvasData = useMemo(() => {
    if (!data) return null;
    if (!effectiveHideIsolated) return data;
    return {
      ...data,
      concepts: data.concepts.filter((c) => connectedConceptIds.has(c.id)),
    };
  }, [data, effectiveHideIsolated, connectedConceptIds]);

  // Keep labels, counts and rankings tied to one exact snapshot, also in list mode.
  const view = presentation && presentation.data === canvasData ? presentation : EMPTY_VIEW;
  const { communities, conceptCommunityMap, ranked } = view;
  useEffect(() => {
    // A list has no mounted layout worker to replace an obsolete synthetic region.
    if (domainFilter !== "all" && (viewMode === "list" || view !== EMPTY_VIEW) &&
        !communities.some((c) => c.id === domainFilter)) {
      setDomainFilter("all");
    }
  }, [view, communities, domainFilter, viewMode]);
  const visibleConcepts = (canvasData?.concepts as SearchableConcept[] | undefined) ?? EMPTY_CONCEPTS;
  const visibleConceptsById = useMemo(
    () => (effectiveHideIsolated ? new Map(visibleConcepts.map((c) => [c.id, c])) : byId),
    [effectiveHideIsolated, visibleConcepts, byId],
  );
  const searchIndex = useMemo(
    () => buildGalaxySearchIndex(visibleConcepts, conceptCommunityMap, cleanConceptCopy),
    [visibleConcepts, conceptCommunityMap],
  );
  const allSearchIndex = useMemo(
    () =>
      effectiveHideIsolated
        ? buildGalaxySearchIndex(concepts, conceptCommunityMap, cleanConceptCopy)
        : searchIndex,
    [effectiveHideIsolated, concepts, conceptCommunityMap, searchIndex],
  );
  const isBackendDomainFilter = useMemo(
    () =>
      domainFilter !== "all" &&
      communities.some((c) => c.id === domainFilter && c.source === "domain"),
    [communities, domainFilter],
  );

  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.name);
    return m;
  }, [domains]);

  const chronologicalConcepts = useMemo(() => {
    if (!timelapseActive) return [];
    return [...(canvasData?.concepts ?? [])].sort((a, b) => {
      const ta = (a as Concept & { created_at?: string }).created_at || "";
      const tb = (b as Concept & { created_at?: string }).created_at || "";
      if (ta && tb && ta !== tb) return ta.localeCompare(tb);
      return (b.mention_count ?? 0) - (a.mention_count ?? 0);
    });
  }, [timelapseActive, canvasData]);

  const chronologicalIds = useMemo(
    () => chronologicalConcepts.map((c) => c.id),
    [chronologicalConcepts],
  );

  useEffect(() => {
    if (!timelapsePlaying || !timelapseActive || chronologicalIds.length === 0) return;
    const stepInc = Math.max(1, Math.ceil(chronologicalIds.length / 40));
    const intervalMs = Math.round(190 / timelapseSpeed);
    const timer = window.setInterval(() => {
      setTimelapseStep((prev) => {
        if (prev >= chronologicalIds.length) {
          setTimelapsePlaying(false);
          return chronologicalIds.length;
        }
        return Math.min(chronologicalIds.length, prev + stepInc);
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [timelapsePlaying, timelapseActive, chronologicalIds.length, timelapseSpeed]);

  const safeTimelapseStep =
    chronologicalConcepts.length > 0
      ? Math.min(chronologicalConcepts.length, Math.max(1, timelapseStep))
      : 0;

  const timelapseVisibleIds = useMemo(() => {
    if (!timelapseActive || safeTimelapseStep === 0) return null;
    return new Set(chronologicalIds.slice(0, safeTimelapseStep));
  }, [timelapseActive, chronologicalIds, safeTimelapseStep]);

  const latestLitConcept = useMemo(() => {
    if (!timelapseActive || safeTimelapseStep === 0) return null;
    return chronologicalConcepts[safeTimelapseStep - 1] ?? null;
  }, [timelapseActive, chronologicalConcepts, safeTimelapseStep]);

  const latestLitCommunity = useMemo(() => {
    if (!latestLitConcept) return null;
    const fromGraph = conceptCommunityMap[latestLitConcept.id];
    if (fromGraph) return fromGraph;
    if (latestLitConcept.domain_id) {
      const name = domainNameById.get(latestLitConcept.domain_id);
      if (name) return { label: name, color: "var(--accent)" };
    }
    return null;
  }, [latestLitConcept, conceptCommunityMap, domainNameById]);

  const selectedCommunity = useMemo(() => {
    if (!selectedConcept) return null;
    const fromGraph = conceptCommunityMap[selectedConcept.id];
    if (fromGraph) return fromGraph;
    if (selectedConcept.domain_id) {
      const name = domainNameById.get(selectedConcept.domain_id);
      if (name) return { label: name, color: "var(--accent)" };
    }
    return null;
  }, [selectedConcept, conceptCommunityMap, domainNameById]);

  const selectedConceptInsight = useMemo(() => {
    if (!selectedConcept) return null;
    const mentions = conceptDetail?.mentions ?? [];
    const distinctSources =
      mentions.length > 0
        ? new Set(mentions.map((m) => m.source_id || m.graph_id)).size
        : resolveConceptSourceCount(selectedConcept);
    const inCuratedBoard =
      boardCitedConceptIds.has(selectedConcept.id) ||
      Boolean(selectedConcept.source_graph_id && curatedGraphIds.has(selectedConcept.source_graph_id)) ||
      mentions.some((m) => curatedGraphIds.has(m.graph_id));
    return describeConceptInsight({
      mentionCount: conceptDetail?.concept?.mention_count ?? selectedConcept.mention_count ?? mentions.length,
      sourceCount: distinctSources,
      degree: degreeByConceptId.get(selectedConcept.id) ?? conceptDetail?.links.length ?? 0,
      noteCiteCount: noteCiteCountByConceptId.get(selectedConcept.id) ?? 0,
      inCuratedBoard,
    });
  }, [
    selectedConcept,
    conceptDetail,
    degreeByConceptId,
    noteCiteCountByConceptId,
    boardCitedConceptIds,
    curatedGraphIds,
  ]);

  const lastListResultRef = useRef<LocalGalaxySearchResult | null>(null);
  const lastListIndexRef = useRef(searchIndex);
  if (lastListIndexRef.current !== searchIndex) {
    lastListIndexRef.current = searchIndex;
    lastListResultRef.current = null;
  }

  const listRemoteDomainId =
    domainFilter !== "all" && isBackendDomainFilter ? domainFilter : null;

  useEffect(() => {
    if (viewMode !== "list") return;
    const trimmed = listSettledQuery.trim();
    if (!trimmed || !snapshotToken || trimmed.length > 256) {
      setListRemoteState((prev) =>
        prev.items.length > 0 || prev.stale
          ? { query: "", snapshotToken, domainId: listRemoteDomainId, items: [], stale: false }
          : prev,
      );
      return;
    }
    if (sharedGalaxySearchClient.isSnapshotStale(snapshotToken)) {
      setListRemoteState({
        query: trimmed,
        snapshotToken,
        domainId: listRemoteDomainId,
        items: [],
        stale: true,
      });
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      sharedGalaxySearchClient
        .search(
          {
            snapshotToken,
            query: trimmed,
            limit: LIST_REMOTE_SEARCH_LIMIT,
            domainId: listRemoteDomainId,
          },
          controller.signal,
        )
        .then((pageRes) => {
          if (cancelled) return;
          setListRemoteState({
            query: trimmed,
            snapshotToken,
            domainId: listRemoteDomainId,
            items: pageRes.items,
            stale: false,
          });
        })
        .catch((err: unknown) => {
          if (cancelled || isAbortError(err)) return;
          if (isSnapshotConflictError(err)) {
            setListRemoteState({
              query: trimmed,
              snapshotToken,
              domainId: listRemoteDomainId,
              items: [],
              stale: true,
            });
            handleSnapshotStale(snapshotToken);
          }
        });
    }, LIST_REMOTE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [viewMode, listSettledQuery, snapshotToken, listRemoteDomainId, handleSnapshotStale]);

  const localListResult = useMemo(() => {
    if (viewMode !== "list") return null;
    const res = queryGalaxySearchIndex(searchIndex, {
      query: listSettledQuery,
      domainFilter,
      mode: "list",
      previous: lastListResultRef.current,
    });
    lastListResultRef.current = res;
    return res;
  }, [viewMode, searchIndex, listSettledQuery, domainFilter]);

  const effectiveListRemoteItems =
    listRemoteState.query === listSettledQuery.trim() &&
    listRemoteState.snapshotToken === snapshotToken &&
    listRemoteState.domainId === listRemoteDomainId
      ? listRemoteState.items
      : [];

  const filteredMatches = useMemo(() => {
    if (viewMode !== "list" || !localListResult) return [];
    if (effectiveListRemoteItems.length === 0) return localListResult.matches;
    return mergeLocalAndRemoteGalaxyMatches({
      local: localListResult,
      remoteItems: effectiveListRemoteItems,
      query: listSettledQuery,
      mode: "list",
      domainFilter,
      isBackendDomainFilter,
      effectiveHideIsolated,
      dataTruncated,
      allConceptsById: byId,
      visibleConceptsById,
      conceptCommunityMap,
    }).matches;
  }, [
    viewMode,
    localListResult,
    effectiveListRemoteItems,
    listSettledQuery,
    domainFilter,
    isBackendDomainFilter,
    effectiveHideIsolated,
    dataTruncated,
    byId,
    visibleConceptsById,
    conceptCommunityMap,
  ]);

  const pageCount = Math.ceil(filteredMatches.length / PAGE_SIZE);
  const currentPage = Math.max(0, Math.min(page, pageCount - 1));
  useEffect(() => {
    setPage(0);
  }, [listSettledQuery, domainFilter, effectiveHideIsolated, revision]);
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [currentPage, listSettledQuery, domainFilter]);

  const coreItems = useMemo(() => {
    if (!legendExpanded || viewMode !== "canvas") return [];
    const groups: Record<string, string> = Object.create(null);
    const candidates = ranked.filter((id) => {
      const region = conceptCommunityMap[id];
      if (!region || !byId.has(id) || (domainFilter !== "all" && region.id !== domainFilter)) return false;
      groups[id] = region.id;
      return true;
    });
    return selectCoreIds(candidates, groups).map((id) => {
      const c = byId.get(id)!;
      const region = conceptCommunityMap[id];
      return { id, label: c.canonical_label, communityLabel: region.label, color: region.color,
        neighbors: degreeByConceptId.get(id) ?? 0, mentions: c.mention_count ?? 0 };
    });
  }, [ranked, byId, conceptCommunityMap, domainFilter, degreeByConceptId, legendExpanded, viewMode]);

  const selectionEnvRef = useRef({
    params,
    setParams,
    routeState,
    urlConceptId,
    locationKey,
    effectiveHideIsolated,
    connectedConceptIds,
    selectedId,
    byId,
  });
  selectionEnvRef.current = {
    params,
    setParams,
    routeState,
    urlConceptId,
    locationKey,
    effectiveHideIsolated,
    connectedConceptIds,
    selectedId,
    byId,
  };

  useEffect(() => {
    if (!pendingSelection) return;
    if (pendingResolution.shouldClearPending) {
      selfDispatchedUrlIdsRef.current.clear();
      setPendingSelection(null);
      return;
    }
    if (!pendingResolution.needsUrlSync) return;
    const env = selectionEnvRef.current;
    const { nextParams } = buildConceptSelectionParams(
      env.params,
      pendingSelection.requestedId,
    );
    selfDispatchedUrlIdsRef.current.add(pendingSelection.requestedId);
    env.setParams(nextParams, { replace: true, state: env.routeState });
  }, [
    pendingSelection,
    pendingResolution.shouldClearPending,
    pendingResolution.needsUrlSync,
  ]);

  const selectConcept = useCallback(
    (concept: SearchableConcept | null) => {
      const env = selectionEnvRef.current;
      const nextId = concept ? concept.id : null;
      if (concept && !env.byId.has(concept.id)) {
        setRemoteConceptById((prev) => {
          if (prev.get(concept.id) === concept) return prev;
          const nextMap = new Map(prev);
          nextMap.set(concept.id, concept);
          return nextMap;
        });
      }
      if (nextId !== env.urlConceptId || selfDispatchedUrlIdsRef.current.size > 0) {
        setPendingSelection({
          requestedId: nextId,
          baseUrlConceptId: env.urlConceptId,
          baseLocationKey: env.locationKey,
        });
      } else {
        setPendingSelection(null);
      }
      clearPath();
      if (concept) {
        setTimelapseActive(false);
        setTimelapsePlaying(false);
        if (env.effectiveHideIsolated && !env.connectedConceptIds.has(concept.id)) {
          setHideIsolated(false);
        }
      }
    },
    [clearPath],
  );

  // Dismiss right concept detail drawer with Escape when no input or path popover is active.
  useEffect(() => {
    if (!selectedConcept || pathOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || ev.defaultPrevented) return;
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      selectConcept(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedConcept, pathOpen, selectConcept]);

  const chooseRegion = useCallback((id: string) => {
    setTimelapseActive(false);
    setTimelapsePlaying(false);
    if (selectionEnvRef.current.selectedId) selectConcept(null);
    else clearPath();
    setDomainFilter(id);
  }, [selectConcept, clearPath]);

  const handleFallbackList = useCallback(() => {
    setListSettledQuery(searchQueryMirrorRef.current.trim());
    setViewMode("list");
    setTimelapseActive(false);
    setTimelapsePlaying(false);
  }, []);

  const handleQueryMirrorChange = useCallback((raw: string) => {
    searchQueryMirrorRef.current = raw;
  }, []);

  const handleToggleLegend = useCallback(() => {
    setLegendExpanded((v) => !v);
  }, []);

  const effectiveCanvasQuery = resolveEffectiveCanvasQuery({
    settledQuery: canvasSettledQuery,
    selectedId,
    hasPathResult: Boolean(pathResult?.nodeIds.length),
    timelapseActive,
  });

  const handleFindPath = async () => {
    if (!pathStart || !pathEnd || pathStart === pathEnd) {
      setPathError("请选择两个不同的起点和终点概念。");
      return;
    }
    setTimelapseActive(false);
    setTimelapsePlaying(false);
    const request = ++pathRequest.current;
    setPathLoading(true);
    setPathError("");
    try {
      const res = await api.conceptPath(pathStart, pathEnd);
      if (request !== pathRequest.current) return;
      setPathResult({
        labels: res.path.map((n) => n.canonical_label),
        nodeIds: res.path.map((n) => n.id),
        edgeIds: res.relations.map((r) => r.id),
        explanation: res.explanation || "",
      });
    } catch (err) {
      if (request !== pathRequest.current) return;
      setPathResult(null);
      setPathError(errorMessage(err, "这两个概念之间暂未找到连通路径。"));
    } finally {
      if (request === pathRequest.current) setPathLoading(false);
    }
  };

  const handleRefreshDomains = async () => {
    setRefreshingDomains(true);
    try {
      await api.galaxyDomainRefresh();
      await refetch();
      pushToast({ kind: "success", title: "已提交领域聚类刷新" });
    } catch (err) {
      pushToast({ kind: "error", title: "领域刷新失败", description: errorMessage(err) });
    } finally {
      setRefreshingDomains(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]">
        <DesktopPageHeader
          title="概念星图"
          scrolled={viewMode === "list" && listScrolled}
          subtitle={
            selectionState.isMissingInCurrentGalaxy
              ? "该引用概念不在当前星图中"
              : concepts.length > 0
                ? effectiveHideIsolated
                  ? `已聚焦 ${connectedCount} 关联概念 · ${links.length} 连线（已折叠 ${isolatedCount} 待连线）`
                  : `${concepts.length} 概念 · ${links.length} 连线`
                : undefined
          }
          center={
            concepts.length > 0 ? (
              <AnimatedTabs
                value={viewMode}
                onValueChange={(mode) => {
                  const mirrored = searchQueryMirrorRef.current.trim();
                  if (mode === "list") {
                    setListSettledQuery(mirrored);
                    setTimelapseActive(false);
                    setTimelapsePlaying(false);
                  } else if (mirrored) {
                    const localRes = queryGalaxySearchIndex(searchIndex, {
                      query: mirrored,
                      domainFilter,
                      mode: "canvas",
                      limit: 6,
                    });
                    const reusableRemote =
                      listRemoteState.query === mirrored &&
                      listRemoteState.snapshotToken === snapshotToken &&
                      listRemoteState.domainId === listRemoteDomainId
                        ? listRemoteState.items
                        : [];
                    applyCanvasQuery(
                      mirrored,
                      canvasMatchIds(searchIndex, localRes, reusableRemote),
                    );
                  } else {
                    applyCanvasQuery("");
                  }
                  setViewMode(mode);
                }}
                ariaLabel="切换星图画布或列表视图"
                items={[
                  { value: "canvas", label: "星图", icon: <Network className="h-3.5 w-3.5" /> },
                  { value: "list", label: "列表", icon: <List className="h-3.5 w-3.5" /> },
                ]}
              />
            ) : undefined
          }
          actions={
            concepts.length > 0 ? (
              <>
                <Popover open={pathOpen} onOpenChange={setPathOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      size="sm"
                      variant={pathOpen || pathResult ? "secondary" : "ghost"}
                      disabled={concepts.length < 2}
                    >
                      <RouteIcon className="h-3.5 w-3.5" />
                      路径探索
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    side="bottom"
                    sideOffset={8}
                    className="w-80 space-y-2.5"
                    style={{ maxWidth: "calc(100vw - 2rem)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="reader-serif text-sm font-semibold text-[var(--ink-primary)]">
                        概念最短路径探索
                      </span>
                      <button
                        type="button"
                        aria-label="关闭路径探索"
                        onClick={() => setPathOpen(false)}
                        className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      <GalaxyPathConceptPicker
                        ariaLabel="起点概念"
                        value={byId.has(pathStart) ? pathStart : ""}
                        byId={byId}
                        searchIndex={allSearchIndex}
                        onValueChange={(value) => { clearPath(); setPathStart(value); }}
                        placeholder="选择起点概念…"
                      />
                      <GalaxyPathConceptPicker
                        ariaLabel="终点概念"
                        value={byId.has(pathEnd) ? pathEnd : ""}
                        byId={byId}
                        searchIndex={allSearchIndex}
                        onValueChange={(value) => { clearPath(); setPathEnd(value); }}
                        placeholder="选择终点概念…"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={pathLoading}
                        onClick={() => void handleFindPath()}
                      >
                        {pathLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                        查找路径
                      </Button>
                      {pathResult ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={clearPath}
                        >
                          清除高亮
                        </Button>
                      ) : null}
                    </div>
                    {pathError ? <p className="text-xs text-[var(--danger)]">{pathError}</p> : null}
                    {pathResult ? (
                      <div className="rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]">
                        <p className="font-medium text-[var(--accent)]">
                          {pathResult.labels.join(" → ")}
                        </p>
                        {pathResult.explanation ? (
                          <p className="mt-1 text-xs leading-relaxed">{pathResult.explanation}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </PopoverContent>
                </Popover>

                {viewMode === "canvas" ? (
                  <Button
                    size="sm"
                    variant={timelapseActive ? "secondary" : "ghost"}
                    disabled={visibleConceptCount < 2 && !timelapseActive}
                    onClick={() => {
                      if (timelapseActive) {
                        setTimelapseActive(false);
                        setTimelapsePlaying(false);
                      } else {
                        selectConcept(null);
                        setTimelapseStep(1);
                        setTimelapseActive(true);
                        setTimelapsePlaying(true);
                      }
                    }}
                  >
                    {timelapsePlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    生长回放
                  </Button>
                ) : null}

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="更多星图选项"
                      title="更多星图选项"
                      className="relative"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                      {effectiveHideIsolated ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                        />
                      ) : null}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuLabel>视图与筛选</DropdownMenuLabel>
                    {connectedCount > 0 && isolatedCount > 0 ? (
                      <DropdownMenuItem
                        onSelect={() => {
                          setHideIsolated((prev) => {
                            const next = !prev;
                            if (next && domainFilter.startsWith("isolated-")) {
                              setDomainFilter("all");
                            }
                            return next;
                          });
                        }}
                      >
                        <Network className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                        <span>
                          {effectiveHideIsolated
                            ? `显示待连线 (+${isolatedCount})`
                            : "仅看关联网络"}
                        </span>
                      </DropdownMenuItem>
                    ) : null}
                    {viewMode === "canvas" ? (
                      <DropdownMenuItem onSelect={() => setLegendExpanded((v) => !v)}>
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0" />
                        <span>{legendExpanded ? "收起星域图例" : "展开星域图例与筛选"}</span>
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>数据维护</DropdownMenuLabel>
                    <DropdownMenuItem
                      disabled={refreshingDomains}
                      onSelect={() => void handleRefreshDomains()}
                    >
                      <Sparkles
                        className={cn(
                          "h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0",
                          refreshingDomains && "animate-spin",
                        )}
                      />
                      <span>刷新领域聚类</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={isFetching}
                      onSelect={() => void refetch()}
                    >
                      <RefreshCw
                        className={cn(
                          "h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0",
                          isFetching && "animate-spin",
                        )}
                      />
                      <span>重新加载星图</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : undefined
          }
        />

        {data?.totals?.outdated_graph_count ? (
          <p role="status" className="px-4 py-1 text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)]">
            已隐藏 {data.totals.outdated_graph_count} 张旧版脉络。可在知识脉络查看历史，或从最新版资料重新提取。
          </p>
        ) : null}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Full-bleed Stage */}
          <div className="flex-1 min-w-0 h-full relative overflow-hidden">
            {isLoading ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在构建 WebGL 概念星图…
              </div>
            ) : isError ? (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-[var(--danger)]" />}
                title="星图读取失败"
                description={errorMessage(error)}
                action={
                  <Button size="sm" onClick={() => void refetch()}>
                    重试
                  </Button>
                }
              />
            ) : concepts.length === 0 ? (
              <GalaxyEmptyStatePanel onOpenImport={() => setImportOpen(true)} />
            ) : viewMode === "list" ? (
              <div
                ref={listRef}
                className="h-full overflow-y-auto"
                onScroll={(ev) => {
                  const next = ev.currentTarget.scrollTop > 8;
                  setListScrolled((prev) => (prev === next ? prev : next));
                }}
              >
                <div className="max-w-6xl mx-auto py-6 px-4 sm:px-8 space-y-4">
                  <div className="v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
                    <GalaxyListSearchBar
                      key={searchResetVersion}
                      initialQuery={searchQueryMirrorRef.current}
                      conceptCount={visibleConceptCount}
                      onQueryMirrorChange={handleQueryMirrorChange}
                      onSettledQueryChange={setListSettledQuery}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => chooseRegion("all")}
                        className={cn(
                          "px-2.5 py-1 rounded-full text-xs border transition-colors",
                          domainFilter === "all"
                            ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium"
                            : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        全部 {visibleConceptCount}
                      </button>
                      <RegionChoices view={view} active={domainFilter} choose={chooseRegion} list />
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums pl-1">
                        共 {filteredMatches.length} 项
                        {pageCount > 1 && (
                          <span className="ml-3 inline-flex items-center gap-2">
                            <button type="button" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}
                              className="text-[var(--accent)] disabled:opacity-40">上一页</button>
                            {currentPage + 1} / {pageCount}
                            <button type="button" disabled={currentPage + 1 >= pageCount}
                              onClick={() => setPage(currentPage + 1)}
                              className="text-[var(--accent)] disabled:opacity-40">下一页</button>
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  {listRemoteState.stale && listSettledQuery.trim() ? (
                    <div
                      role="status"
                      className="v2-paper-card rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]"
                    >
                      <span>星图快照已变化，别名与全库扩展检索需刷新后生效。</span>
                      <button
                        type="button"
                        onClick={handleManualRefresh}
                        className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline shrink-0"
                      >
                        <RefreshCw className="h-3 w-3" />
                        刷新星图
                      </button>
                    </div>
                  ) : null}

                  {filteredMatches.length === 0 ? (
                    <div className="v2-paper-card rounded-2xl px-5 py-10 text-center text-xs text-[var(--ink-muted)]">
                      没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "grid grid-cols-1 gap-2.5",
                        selectedConcept ? "2xl:grid-cols-2" : "lg:grid-cols-2",
                      )}
                    >
                      {filteredMatches.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((match) => {
                        const c = match.concept;
                        const active = c.id === selectedId;
                        const degree = degreeByConceptId.get(c.id) ?? 0;
                        const sourceCount = resolveConceptSourceCount(c);
                        const community = conceptCommunityMap[c.id];
                        const communityLabel =
                          community?.label ||
                          c.source_graph_title ||
                          (c.domain_id ? domainNameById.get(c.domain_id) : undefined) ||
                          null;
                        const insight = describeConceptInsight({
                          mentionCount: c.mention_count ?? 1,
                          sourceCount,
                          degree,
                          noteCiteCount: noteCiteCountByConceptId.get(c.id) ?? 0,
                          inCuratedBoard:
                            boardCitedConceptIds.has(c.id) ||
                            Boolean(c.source_graph_id && curatedGraphIds.has(c.source_graph_id)),
                        });
                        const cleanedSummary = searchIndex.byId.has(c.id)
                          ? searchIndex.getCleanedSummary(c.id)
                          : cleanConceptCopy(c.summary || c.description);
                        const subtitle =
                          cleanedSummary ||
                          buildConceptFallbackSubtitle({
                            communityLabel,
                            canonicalLabel: c.canonical_label,
                            degree,
                            sourceCount,
                          });
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => selectConcept(c)}
                            className={cn(
                              "v2-paper-card w-full text-left rounded-xl px-4 py-3.5 flex flex-col justify-between gap-2 transition-colors border",
                              active
                                ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                                : "border-[var(--border-default)] hover:bg-[var(--bg-subtle)]",
                            )}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0 flex items-center gap-2">
                                {community ? (
                                  <i
                                    aria-hidden="true"
                                    className="h-2 w-2 rotate-45 shrink-0"
                                    style={{ backgroundColor: community.color }}
                                  />
                                ) : null}
                                <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                                  {c.canonical_label}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {match.matchedAlias ? (
                                  <Badge variant="brand" className="max-w-28 truncate">
                                    别名：{match.matchedAlias}
                                  </Badge>
                                ) : null}
                                <Badge variant={insight.badgeVariant}>
                                  {insight.badgeLabel}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                              {subtitle}
                            </p>
                            <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-[var(--ink-muted)]">
                              <span className="truncate">
                                {cleanedSummary && communityLabel ? communityLabel : "\u00A0"}
                              </span>
                              <span className="tabular-nums shrink-0">
                                {insight.degree} 个关联概念 · {insight.mentionCount} 次出现
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
        ) : (
          <MemoGalaxySigmaCanvas
            ref={canvasRef}
            data={canvasData!}
            dark={resolvedTheme === "dark"}
            domainFilter={domainFilter}
            edgeKindFilter={edgeKindFilter}
            egoDepth={egoDepth}
            timelapseVisibleIds={timelapseVisibleIds}
            followReplay={timelapseAutoFollow}
            scrubbing={timelapseScrubbing}
            playing={timelapsePlaying}
            timelapseHighlightId={timelapseActive ? (latestLitConcept?.id ?? null) : null}
            query={effectiveCanvasQuery}
            queryIds={effectiveCanvasQuery ? canvasMatches : undefined}
            selectedId={selectedId}
            pathNodeIds={pathResult?.nodeIds ?? EMPTY_IDS}
            pathEdgeIds={pathResult?.edgeIds ?? EMPTY_IDS}
            insightTierById={insightTierById}
            onSelect={selectConcept}
            onRegionSelect={chooseRegion}
            onPresentation={setPresentation}
            onFallbackList={handleFallbackList}
          />
        )}

        {/* Top-Right Compact Optical Observatory Search & On-Demand Legend (Canvas Mode Only) */}
        {concepts.length > 0 && viewMode === "canvas" ? (
          <aside
            aria-label="星图图例与搜索"
            className={cn(
              "absolute top-3.5 right-3.5 z-10 text-[var(--ink-primary)] transition-[width] duration-200",
              legendExpanded ? "w-64 sm:w-72" : "w-56 sm:w-64",
            )}
            style={{
              maxWidth: "calc(100% - 1.75rem)",
            }}
          >
            <GalaxyCanvasSearchBox
              key={searchResetVersion}
              initialQuery={searchQueryMirrorRef.current}
              searchIndex={searchIndex}
              allConceptsById={byId}
              visibleConceptsById={visibleConceptsById}
              conceptCommunityMap={conceptCommunityMap}
              domainFilter={domainFilter}
              isBackendDomainFilter={isBackendDomainFilter}
              effectiveHideIsolated={effectiveHideIsolated}
              dataTruncated={dataTruncated}
              snapshotToken={snapshotToken}
              searchClient={sharedGalaxySearchClient}
              legendExpanded={legendExpanded}
              hasActiveFilterDot={
                domainFilter !== "all" || edgeKindFilter !== "all" || effectiveHideIsolated
              }
              onToggleLegend={handleToggleLegend}
              onQueryMirrorChange={handleQueryMirrorChange}
              onCanvasQueryChange={applyCanvasQuery}
              onSelectConcept={selectConcept}
              onSwitchToList={handleFallbackList}
              onSnapshotStale={handleSnapshotStale}
              onManualRefresh={handleManualRefresh}
            />

            {/* Collapsible Frosted Observatory Legend & Filters */}
            {legendExpanded ? (
              <div
                data-glass-container="true"
                className="mt-2 v2-glass-surface rounded-2xl p-3.5 space-y-3 text-xs v2-spotlight-enter overflow-y-auto overscroll-contain"
                style={{ maxHeight: canvasSettledQuery ? "max(9rem, calc(100dvh - 26rem))" : "max(9rem, calc(100dvh - 15rem))" }}
              >
                {/* Graph Summary */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="reader-serif text-xs font-semibold text-[var(--ink-primary)]">
                      星图概览
                    </span>
                    <div className="flex items-center gap-0.5">
                      <SimpleTooltip label="刷新领域聚类" side="bottom">
                        <button
                          type="button"
                          aria-label="刷新领域聚类"
                          disabled={refreshingDomains}
                          onClick={() => void handleRefreshDomains()}
                          className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <Sparkles className={cn("h-3.5 w-3.5", refreshingDomains && "animate-spin")} />
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip label="重新加载" side="bottom">
                        <button
                          type="button"
                          aria-label="重新加载星图"
                          disabled={isFetching}
                          onClick={() => void refetch()}
                          className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
                        </button>
                      </SimpleTooltip>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums">
                    共 <strong className="text-[var(--ink-primary)] font-semibold">{visibleConceptCount}</strong> 颗概念星辰、{" "}
                    <strong className="text-[var(--ink-primary)] font-semibold">{links.length}</strong> 条脉络连线与{" "}
                    <strong className="text-[var(--ink-primary)] font-semibold">{communities.length}</strong> 片星域。
                  </p>
                  {view.simplifiedEdges && (
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                      远景只显示部分连线，放大或选中概念可查看关联。
                    </p>
                  )}
                  {isolatedCount > 0 && connectedCount > 0 ? (
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
                      <span>
                        关联网络 {connectedCount} · 待连线 {isolatedCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHideIsolated((prev) => {
                            const next = !prev;
                            if (next && domainFilter.startsWith("isolated-")) {
                              setDomainFilter("all");
                            }
                            return next;
                          });
                        }}
                        className="text-[var(--accent)] hover:underline shrink-0"
                      >
                        {effectiveHideIsolated ? "展开全部" : "仅看关联"}
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Cluster Filter Pills */}
                <div className="pt-2.5 border-t border-[var(--border-default)] space-y-2">
                  <p className="text-xs font-medium text-[var(--ink-muted)]">
                    星域与状态图例
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <i className="h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block" />
                      跨资料枢纽
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <i className="h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block" />
                      已沉淀
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <i className="h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block" />
                      已收录
                    </span>
                  </div>

                  {communities.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => chooseRegion("all")}
                        className={cn(
                          "px-2 py-0.5 rounded-full text-xs border transition-colors",
                          domainFilter === "all"
                            ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium"
                            : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        全部 {visibleConceptCount}
                      </button>
                      <RegionChoices view={view} active={domainFilter} choose={chooseRegion} />
                    </div>
                  ) : null}
                </div>

                <GalaxyCoreList
                  items={coreItems}
                  selectedId={selectedId}
                  onSelect={(id) => {
                    const concept = byId.get(id);
                    if (!concept) return;
                    if (searchQueryMirrorRef.current) {
                      searchQueryMirrorRef.current = "";
                      setCanvasSettledQuery("");
                      setListSettledQuery("");
                      setSearchResetVersion((v) => v + 1);
                    }
                    setLegendExpanded(false);
                    selectConcept(concept);
                  }}
                />

                {/* EDGES Legend (Interactive Filter Toggles) */}
                <div className="pt-2.5 border-t border-[var(--border-default)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      关系边筛选
                    </p>
                    {edgeKindFilter !== "all" ? (
                      <button
                        type="button"
                        onClick={() => setEdgeKindFilter("all")}
                        className="text-xs text-[var(--accent)] hover:underline"
                      >
                        显示全部
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-pressed={edgeKindFilter === "directed"}
                    onClick={() => setEdgeKindFilter((v) => (v === "directed" ? "all" : "directed"))}
                    className={cn(
                      "w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",
                      edgeKindFilter === "directed"
                        ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    <svg width="26" height="10" viewBox="0 0 26 10" className="shrink-0" aria-hidden="true">
                      <line x1="1" y1="5" x2="19" y2="5" stroke={EDGE_PALETTE.directed} strokeWidth="1.8" />
                      <polygon points="18,2 25,5 18,8" fill={EDGE_PALETTE.directed} />
                    </svg>
                    <span>A 指向 B（前置 / 因果 / 支撑）</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={edgeKindFilter === "undirected"}
                    onClick={() => setEdgeKindFilter((v) => (v === "undirected" ? "all" : "undirected"))}
                    className={cn(
                      "w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",
                      edgeKindFilter === "undirected"
                        ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                    )}
                  >
                    <svg width="26" height="10" viewBox="0 0 26 10" className="shrink-0" aria-hidden="true">
                      <line x1="1" y1="5" x2="24" y2="5" stroke={EDGE_PALETTE.undirected} strokeWidth="1.8" />
                    </svg>
                    <span>A 与 B 关联 / 跨篇共现</span>
                  </button>
                </div>
              </div>
            ) : null}
          </aside>
        ) : null}

        {/* Top-Center Optical Lens Scope Capsule (Full Galaxy / Ego Neighborhood / Path / Timelapse) */}
        {concepts.length > 0 && viewMode === "canvas" ? (
          <div className="pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 z-10 hidden sm:flex justify-center px-3">
            {(() => {
              const activeDomainObj =
                domainFilter !== "all" ? communities.find((c) => c.id === domainFilter) : null;
              const isPathScope = Boolean(pathResult && pathResult.nodeIds.length > 0);
              const isNeighborhoodScope = Boolean(selectedConcept && !timelapseActive && !isPathScope);
              const isNarrowed = Boolean(
                timelapseActive || isPathScope || isNeighborhoodScope || activeDomainObj,
              );
              const scopeLabel = timelapseActive
                ? `生长回放 · ${safeTimelapseStep}/${chronologicalConcepts.length}`
                : isPathScope && pathResult
                  ? `路径视图 · ${pathResult.nodeIds.length} 个概念`
                  : isNeighborhoodScope && selectedConcept
                    ? `局部邻域 · 「${selectedConcept.canonical_label}」(${egoDepth}跳)`
                    : activeDomainObj
                      ? `领域视图 · ${activeDomainObj.label}`
                      : `全库星图 · ${visibleConceptCount} 概念`;
              return (
                <div
                  aria-label="星图当前视角"
                  data-glass-container="true"
                  className={cn(
                    "pointer-events-auto v2-glass-bar rounded-full inline-flex items-center h-8 px-3.5 gap-2 text-xs",
                    isNarrowed ? "text-[var(--ink-primary)]" : "text-[var(--ink-secondary)]",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2 w-2 rounded-full shrink-0",
                      timelapseActive
                        ? "bg-[var(--warm)]"
                        : isNarrowed
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--ok)]",
                    )}
                  />
                  <span className="max-w-64 truncate font-medium tabular-nums">{scopeLabel}</span>
                  {isNarrowed ? (
                    <>
                      <span className="kn-liquid-divider h-3.5" aria-hidden="true" />
                      <button
                        type="button"
                        onClick={() => {
                          setTimelapseActive(false);
                          setTimelapsePlaying(false);
                          setTimelapseScrubbing(false);
                          selectConcept(null);
                          setDomainFilter("all");
                          canvasRef.current?.fit();
                        }}
                        className="text-xs font-semibold text-[var(--accent)] hover:underline shrink-0"
                      >
                        返回全库
                      </button>
                    </>
                  ) : null}
                </div>
              );
            })()}
          </div>
        ) : null}

        {/* Bottom-Center Astronomical Lens Growth Replay Dock (LiquidGlassDock + Vernier Track) */}
        {timelapseActive && viewMode === "canvas" && chronologicalConcepts.length > 0 ? (
          <div
            style={{ maxWidth: "calc(100% - 2rem)" }}
            className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 v2-spotlight-enter"
          >
            {/* Slim Floating Real-Time Starlight Caption */}
            {latestLitConcept ? (
              <div
                aria-live="polite"
                data-glass-container="true"
                className="pointer-events-auto v2-glass-bar rounded-full inline-flex items-center h-7 px-3 gap-2 text-xs max-w-full"
              >
                <Sparkles
                  className={cn(
                    "h-3 w-3 shrink-0",
                    timelapsePlaying && "v2-star-twinkle",
                  )}
                  style={{ color: latestLitCommunity?.color ?? "var(--warm)" }}
                />
                <span className="font-medium text-[var(--warm)] shrink-0">
                  {safeTimelapseStep >= chronologicalConcepts.length && !timelapsePlaying
                    ? "星图已点亮"
                    : "刚刚点亮"}
                </span>
                <SimpleTooltip
                  label={`定位并查看「${latestLitConcept.canonical_label}」`}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTimelapseActive(false);
                      setTimelapsePlaying(false);
                      selectConcept(latestLitConcept);
                    }}
                    className="reader-serif text-xs font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate max-w-44 sm:max-w-60 transition-colors"
                  >
                    「{latestLitConcept.canonical_label}」
                  </button>
                </SimpleTooltip>
                {latestLitCommunity ? (
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] shrink-0 max-w-28">
                    <i
                      className="h-1.5 w-1.5 rotate-45 shrink-0"
                      style={{ backgroundColor: latestLitCommunity.color }}
                    />
                    <span className="truncate">{latestLitCommunity.label}</span>
                  </span>
                ) : null}
                {(latestLitConcept as Concept & { created_at?: string }).created_at ? (
                  <span className="hidden md:inline text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                    {formatShortDate((latestLitConcept as Concept & { created_at?: string }).created_at)}
                  </span>
                ) : null}
                <span className="kn-liquid-divider h-3.5" aria-hidden="true" />
                <span className="text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0">
                  {safeTimelapseStep} / {chronologicalConcepts.length}
                </span>
              </div>
            ) : null}

            {/* Single-Instance Optical Liquid Glass Dock with Precision Vernier Timeline */}
            <LiquidGlassDock
              ariaLabel="星图生长回放"
              companion={{
                icon: <X className="h-4 w-4" />,
                label: "退出回放",
                onClick: () => {
                  setTimelapseActive(false);
                  setTimelapsePlaying(false);
                },
              }}
            >
              <div
                style={{ width: "min(520px, calc(100vw - 6.5rem))" }}
                className="flex items-center gap-1.5 sm:gap-2 px-1"
              >
                <button
                  type="button"
                  aria-label={timelapsePlaying ? "暂停回放" : "继续回放"}
                  data-primary="true"
                  onClick={() => {
                    if (!timelapsePlaying && safeTimelapseStep >= chronologicalConcepts.length) {
                      setTimelapseStep(1);
                    }
                    setTimelapsePlaying((v) => !v);
                  }}
                  className="kn-liquid-btn h-8 w-8 p-0 shrink-0"
                >
                  {timelapsePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>

                <div className="kn-vernier-track flex-1 min-w-24">
                  <input
                    type="range"
                    aria-label="星图生长时间轴"
                    min={1}
                    max={chronologicalConcepts.length}
                    value={safeTimelapseStep}
                    onPointerDown={() => setTimelapseScrubbing(true)}
                    onPointerUp={() => setTimelapseScrubbing(false)}
                    onPointerCancel={() => setTimelapseScrubbing(false)}
                    onBlur={() => setTimelapseScrubbing(false)}
                    onChange={(e) => {
                      setTimelapsePlaying(false);
                      setTimelapseStep(Number(e.target.value));
                    }}
                    className="w-full h-3 accent-[var(--accent)] cursor-pointer relative z-10"
                  />
                </div>

                <span className="kn-liquid-divider" aria-hidden="true" />

                <div
                  role="group"
                  aria-label="回放倍速"
                  className="inline-flex items-center p-0.5 rounded-full bg-[var(--glass-nested-bg)] border border-[var(--border-default)] text-xs tabular-nums shrink-0"
                >
                  {([0.5, 1, 2] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setTimelapseSpeed(spd)}
                      className={cn(
                        "px-1.5 h-6 rounded-full transition-colors",
                        timelapseSpeed === spd
                          ? "bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <span className="kn-liquid-divider hidden sm:block" aria-hidden="true" />

                <SimpleTooltip label={timelapseAutoFollow ? "已开启镜头跟随点亮星辰" : "开启镜头自动跟随"} side="top">
                  <button
                    type="button"
                    aria-label="镜头跟随"
                    aria-pressed={timelapseAutoFollow}
                    data-active={timelapseAutoFollow ? "true" : "false"}
                    onClick={() => setFollowPreference(!timelapseAutoFollow)}
                    className="kn-liquid-btn h-8 w-8 p-0 shrink-0"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>

                <SimpleTooltip label="重新播放" side="top">
                  <button
                    type="button"
                    aria-label="重新播放"
                    onClick={() => {
                      setTimelapseStep(1);
                      setTimelapsePlaying(true);
                    }}
                    className="kn-liquid-btn h-8 w-8 p-0 shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </SimpleTooltip>
              </div>
            </LiquidGlassDock>
          </div>
        ) : null}

        {/* Bottom-Right Optical Lens Camera Controls */}
        {concepts.length > 0 && viewMode === "canvas" ? (
          <div
            aria-label="星图镜头缩放控制"
            data-glass-container="true"
            className="v2-glass-bar absolute bottom-4 right-4 z-10 rounded-full inline-flex items-center h-9 px-1.5 gap-0.5"
          >
            <SimpleTooltip label="缩小星图" side="top">
              <button
                type="button"
                aria-label="缩小星图"
                onClick={() => canvasRef.current?.zoomOut()}
                className="kn-liquid-btn h-7 w-7 p-0"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="放大星图" side="top">
              <button
                type="button"
                aria-label="放大星图"
                onClick={() => canvasRef.current?.zoomIn()}
                className="kn-liquid-btn h-7 w-7 p-0"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="适配视野" side="top">
              <button
                type="button"
                aria-label="适配视野"
                onClick={() => canvasRef.current?.fit()}
                className="kn-liquid-btn h-7 w-7 p-0"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
          </div>
        ) : null}
          </div>

          {/* Right Concept Inspector Drawer (Smooth Right-Edge Slide-In) */}
          {selectedConcept && selectedConceptInsight ? (
            <aside
              aria-label="概念详情"
              data-side="right"
              data-state="open"
              className="v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden"
            >
              <div className="h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0">
                <span className="reader-serif text-sm font-semibold text-[var(--ink-primary)]">
                  {selectionState.isMergedRedirect ? "概念详情 · 原引用已合并" : "概念详情"}
                </span>
                <SimpleTooltip label="关闭概念详情" side="left">
                  <button
                    type="button"
                    aria-label="关闭概念详情"
                    onClick={() => selectConcept(null)}
                    className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </SimpleTooltip>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="space-y-2">
                  <h3 className="reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug">
                    {selectedConcept.canonical_label}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedCommunity ? (
                      <Badge variant="neutral">
                        <i
                          className="h-1.5 w-1.5 rotate-45 inline-block shrink-0"
                          style={{ backgroundColor: selectedCommunity.color }}
                        />
                        <span className="truncate max-w-36">{selectedCommunity.label}</span>
                      </Badge>
                    ) : null}
                    <Badge variant={selectedConceptInsight.badgeVariant}>
                      {selectedConceptInsight.badgeLabel}
                    </Badge>
                    <Badge variant="neutral" className="tabular-nums">
                      连接度 {selectedConceptInsight.degree}
                    </Badge>
                  </div>
                </div>

                {/* Deep-Reader Knowledge-Graph Insights & Inquiry Entry */}
                <section
                  aria-label="概念洞察与伴读入口"
                  className="v2-section-group p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5">
                      <p className="text-[11px] text-[var(--ink-muted)]">{selectedConceptInsight.sourceCount != null ? "来源资料" : "提及次数"}</p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                        {selectedConceptInsight.sourceCount != null
                          ? `${selectedConceptInsight.sourceCount} 篇`
                          : `${selectedConceptInsight.mentionCount} 次`}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5">
                      <p className="text-[11px] text-[var(--ink-muted)]">沉淀状态</p>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--ink-primary)] truncate">
                        {selectedConceptInsight.shortLabel}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5">
                      <p className="text-[11px] text-[var(--ink-muted)]">关联数量</p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                        {selectedConceptInsight.degree} 条
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {selectedConceptInsight.hintText}
                  </p>

                  <div className="space-y-2">
                    <Link
                      to="/ask"
                      state={assistantEntry({
                        target: { kind: "concept", id: selectedConcept.id },
                        label: "星图 · " + selectedConcept.canonical_label,
                      })}
                      className="v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>带到伴读</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {conceptDetail && conceptDetail.mentions.length > 0 ? (
                      <Link
                        to={buildKnowledgeHref({
                          graph: conceptDetail.mentions[0].graph_id,
                          focus: conceptDetail.mentions[0].node_id,
                        })}
                        className="v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <Network className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>在白板中定位此概念</span>
                      </Link>
                    ) : null}
                  </div>
                </section>

                {data?.snapshot?.token && (
                  <GalaxyCuration key={selectedConcept.id} concept={selectedConcept} snapshot={data.snapshot.token} />
                )}

                {/* 1-Hop / 2-Hop Ego-Cluster Focus Toggle */}
                {viewMode === "canvas" ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5">
                    <span className="pl-2 text-xs text-[var(--ink-secondary)]">星团聚焦范围</span>
                    <AnimatedTabs
                      nested
                      value={String(egoDepth)}
                      onValueChange={(next) => setEgoDepth(Number(next) as 1 | 2)}
                      ariaLabel="星团聚焦范围"
                      items={[
                        { value: "1", label: "1 跳邻域" },
                        { value: "2", label: "2 跳邻域" },
                      ]}
                    />
                  </div>
                ) : null}

                {(() => {
                  const cleanedDetailSummary = searchIndex.byId.has(selectedConcept.id)
                    ? searchIndex.getCleanedSummary(selectedConcept.id)
                    : cleanConceptCopy(selectedConcept.summary || selectedConcept.description);
                  return cleanedDetailSummary ? (
                    <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {cleanedDetailSummary}
                    </p>
                  ) : null;
                })()}

                {detailLoading ? (
                  <div className="py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    加载出处与关联…
                  </div>
                ) : conceptDetail ? (
                  <>
                    {conceptDetail.mentions.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                          来源出处（{conceptDetail.mentions.length}）
                        </p>
                        <ul className="space-y-1.5">
                          {conceptDetail.mentions.map((m) => (
                            <li key={`${m.graph_id}-${m.node_id}`}>
                              <Link
                                to={buildKnowledgeHref({ graph: m.graph_id, focus: m.node_id })}
                                className="v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]">
                                  <span className="truncate">{m.graph_title}</span>
                                  <ExternalLink className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
                                </div>
                                {(() => {
                                  const cleanedMentionNote = cleanConceptCopy(m.note);
                                  return cleanedMentionNote ? (
                                    <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2">
                                      {cleanedMentionNote}
                                    </p>
                                  ) : null;
                                })()}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {conceptDetail.links.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                          相连概念（{conceptDetail.links.length}）
                        </p>
                        <div className="space-y-1.5">
                          {conceptDetail.links.slice(0, 12).map((l) => {
                            const otherId =
                              l.from_concept === selectedConcept.id ? l.to_concept : l.from_concept;
                            const other = byId.get(otherId);
                            if (!other) return null;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => selectConcept(other)}
                                className="v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2"
                              >
                                <span className="truncate font-medium text-[var(--ink-primary)]">
                                  {other.canonical_label}
                                </span>
                                <Badge variant="brand">
                                  {relationTypeLabel(l.relation_type)}
                                  {l.status === "confirmed" ? " · 已确认" : " · 待确认"}
                                </Badge>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </TooltipProvider>
  );
}
