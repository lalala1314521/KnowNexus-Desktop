import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import Graph from "graphology";
import Sigma, { DEPTHLESS_STYLES } from "sigma";
import {
  computeLayout,
  selectCoreIds,
  layoutInput,
  type LayoutResult,
} from "./galaxyLayout";
import { layerBorder } from "@sigma/node-border";
import { bindWebGLLayer, createColorLayerProgram } from "@sigma/layer-webgl";
import {
  extremityArrow,
  layerFill,
  layerPlain,
  pathCurved,
  pathLine,
  sdfDiamond,
} from "sigma/rendering";
import type {
  LabelAttachmentContent,
  LabelAttachmentContext,
} from "sigma/types";
import type { Concept, GalaxyData } from "../../../types";
import {
  applySelectionDelta, displayRelations, edgeVisibility, emptySelection, frameNodes,
  initialCanvasLabelProfile, labelStateDelta, needsCurvedEdges, neighborhood,
  overviewEdges, pathSelection, replaySelection, selectionLabelMode,
  shouldSuppressAutoLabels, SUPPRESSED_LABEL_PROFILE, type EdgeStatus,
} from "./galaxyInteraction";
import { relationTypeLabel } from "../../lib/format";
import { motionDuration } from "../../lib/motion";

export interface GalaxyCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}

export interface CommunitySummary {
  id: string;
  label: string;
  color: string;
  count: number;
  source: "domain" | "louvain" | "isolated";
  isIsolatedGroup?: boolean;
  representative?: string;
}

export type ConceptInsightTier = "hub" | "settled" | "collected";

export interface GalaxyPresentation {
  data: GalaxyData;
  communities: CommunitySummary[];
  conceptCommunityMap: Record<string, CommunitySummary>;
  ranked: string[];
  simplifiedEdges: boolean;
}

interface GalaxySigmaCanvasProps {
  data: GalaxyData;
  dark: boolean;
  domainFilter: string;
  edgeKindFilter?: "all" | "directed" | "undirected";
  egoDepth?: 1 | 2;
  timelapseVisibleIds?: Set<string> | null;
  followReplay?: boolean;
  scrubbing?: boolean;
  playing?: boolean;
  timelapseHighlightId?: string | null;
  query: string;
  queryIds?: ReadonlySet<string>;
  selectedId: string | null;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  insightTierById?: Record<string, ConceptInsightTier>;
  onSelect: (concept: Concept | null) => void;
  onRegionSelect?: (id: string) => void;
  onPresentation?: (view: GalaxyPresentation) => void;
  onFallbackList?: () => void;
}

// Crisp modern desktop palettes tuned for globals.css warm-paper light (#f5f4f0) & dark charcoal (#15171c)
export const LIGHT_NODES_PALETTE: Record<number, string> = {
  0: "#1e56a0",
  1: "#0f766e",
  2: "#d97706",
  3: "#7c3aed",
  4: "#0284c7",
  5: "#be185d",
};

export const DARK_NODES_PALETTE: Record<number, string> = {
  0: "#60a5fa",
  1: "#34d399",
  2: "#fbbf24",
  3: "#c4b5fd",
  4: "#38bdf8",
  5: "#fb7185",
};

export const EDGE_PALETTE = {
  directed: "#3b82f6",
  undirected: "#8b5cf6",
} as const;

const FONT_FAMILY = 'Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateGalaxyLabel(raw: string, maxChars = 18): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1)}…`;
}

function resolveLabelGridCellSize(nodeCount: number): number {
  if (nodeCount > 200) return 196;
  if (nodeCount > 80) return 168;
  return 136;
}

interface ZoomLabelProfileInput {
  nodeCount: number;
  cameraRatio: number;
  rankedScores: readonly number[];
  connectedNodeCount: number;
  minConnectedScore: number;
  minScore: number;
  maxScore: number;
  nodeSizeMin: number;
  nodeSizeMax: number;
  scaleSize: (graphSize: number, cameraRatio: number) => number;
}

function resolveZoomLabelProfile(
  input: ZoomLabelProfileInput,
): { tier: number; labelDensity: number; labelRenderedSizeThreshold: number } {
  const {
    nodeCount,
    cameraRatio,
    rankedScores,
    connectedNodeCount,
    minConnectedScore,
    minScore,
    maxScore,
    nodeSizeMin,
    nodeSizeMax,
    scaleSize,
  } = input;

  if (nodeCount <= 36) {
    return { tier: 0, labelDensity: 1.0, labelRenderedSizeThreshold: 0 };
  }

  const scoreSpan = Math.max(1e-6, maxScore - minScore);
  const scoreToPx = (targetScore: number, refRatio: number): number => {
    const norm = Math.min(1, Math.max(0, (targetScore - minScore) / scoreSpan));
    const graphSize = nodeSizeMin + norm * (nodeSizeMax - nodeSizeMin);
    return Math.max(0, Math.round((scaleSize(graphSize, refRatio) - 0.05) * 10) / 10);
  };
  const rankCutoffScore = (hubBudget: number, floorToConnected: boolean): number => {
    const idx = Math.min(rankedScores.length - 1, Math.max(0, hubBudget - 1));
    const rawCutoff = rankedScores[idx] ?? minScore;
    if (floorToConnected && connectedNodeCount >= 8) {
      return Math.max(rawCutoff, minConnectedScore);
    }
    return rawCutoff;
  };

  if (cameraRatio >= 0.88) {
    const hubBudget = nodeCount > 240 ? 18 : nodeCount > 100 ? 24 : 28;
    return {
      tier: 1,
      labelDensity: 0.08,
      labelRenderedSizeThreshold: scoreToPx(rankCutoffScore(hubBudget, true), 0.88),
    };
  }
  if (cameraRatio >= 0.66) {
    const hubBudget = nodeCount > 240 ? 34 : nodeCount > 100 ? 44 : 52;
    return {
      tier: 2,
      labelDensity: 0.14,
      labelRenderedSizeThreshold: scoreToPx(rankCutoffScore(hubBudget, true), 0.66),
    };
  }
  if (cameraRatio >= 0.42) {
    const hubBudget = nodeCount > 240 ? 96 : 110;
    return {
      tier: 3,
      labelDensity: 0.24,
      labelRenderedSizeThreshold: scoreToPx(rankCutoffScore(hubBudget, true), 0.42),
    };
  }
  if (cameraRatio >= 0.24) {
    const cutoff =
      connectedNodeCount >= 8
        ? minScore + (minConnectedScore - minScore) * 0.35
        : minScore;
    return {
      tier: 4,
      labelDensity: 0.48,
      labelRenderedSizeThreshold: scoreToPx(cutoff, 0.24),
    };
  }
  return { tier: 5, labelDensity: 1.2, labelRenderedSizeThreshold: 0 };
}

type NodeStatus = "normal" | "active";

const INSIGHT_TIER_LABELS: Record<ConceptInsightTier, string> = {
  hub: "跨资料枢纽",
  settled: "已沉淀",
  collected: "已收录",
};

function resolveDefaultInsightTier(): ConceptInsightTier {
  return "collected";
}

function buildConceptMetaText(
  sourceTag: string,
  tier: ConceptInsightTier,
  mentions: number,
  degree: number,
): string {
  const base = `${INSIGHT_TIER_LABELS[tier]} · ${mentions} 次出现`;
  const withSource = sourceTag ? `${sourceTag} · ${base}` : base;
  return degree > 0 ? `${withSource} · 关联 ${degree} 个概念` : withSource;
}

function insightBorderSpec(
  tier: ConceptInsightTier,
  dark: boolean,
): { borderColor: string; borderSize: number; dotColor: string } {
  switch (tier) {
    case "hub":
      return {
        borderColor: dark ? "#fbbf24" : "#d97706",
        borderSize: 0.19,
        dotColor: dark ? "#fbbf24" : "#d97706",
      };
    case "settled":
      return {
        borderColor: dark ? "#34d399" : "#0d9488",
        borderSize: 0.15,
        dotColor: dark ? "#34d399" : "#0d9488",
      };
    case "collected":
    default:
      return {
        borderColor: dark ? "#333845" : "#d6dbe5",
        borderSize: 0.11,
        dotColor: dark ? "#6b7280" : "#8b92a1",
      };
  }
}

interface NodeAttrs {
  dark: boolean;
  x: number;
  y: number;
  score: number;
  rank: number;
  label: string;
  fullLabel: string;
  sourceTag: string;
  metaText: string;
  modularityClass: number;
  communityId: string;
  domainId: string;
  degree: number;
  mentions: number;
  insightTier: ConceptInsightTier;
  color: string;
  surfaceColor: string;
  statusDotColor: string;
  borderColor: string;
  borderSize: number;
}

const layoutCache = new WeakMap<GalaxyData, LayoutResult>();

interface EdgeAttrs {
  dark: boolean;
  overview?: boolean;
  confirmed: boolean;
  edgeKind: "directed" | "undirected";
  relationType: string;
  label: string;
  linkIds: string[];
}

export const GalaxySigmaCanvas = forwardRef<GalaxyCanvasHandle, GalaxySigmaCanvasProps>(
  function GalaxySigmaCanvas(
    {
      data,
      dark,
      domainFilter,
      edgeKindFilter = "all",
      egoDepth = 1,
      timelapseVisibleIds = null,
      followReplay = false,
      scrubbing = false,
      playing = false,
      timelapseHighlightId = null,
      query,
      queryIds,
      selectedId,
      pathNodeIds,
      pathEdgeIds,
      insightTierById,
      onSelect,
      onRegionSelect,
      onPresentation,
      onFallbackList,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const clusterOverlayRef = useRef<HTMLDivElement>(null);
    const sigmaRef = useRef<{
      getCamera: Sigma["getCamera"];
      getNormalizationFunction: Sigma["getNormalizationFunction"];
      setNodeState: (node: string, state: Partial<{ status: NodeStatus; isHighlighted: boolean }>) => void;
      setEdgeState: (edge: string, state: Partial<{ status: EdgeStatus }>) => void;
      setNodesState: (keys: string[], state: { dimmed: boolean; fewActive: boolean }) => void;
      setEdgesState: (keys: string[], state: { muted: boolean } | { detail: boolean }) => void;
      refresh: (opts?: { skipIndexation?: boolean }) => void;
      kill: () => void;
    } | null>(null);
    const visibilityRef = useRef<ReturnType<typeof edgeVisibility> | null>(null);
    const syncLabelsRef = useRef<((force: boolean) => void) | null>(null);
    const syncWatermarksRef = useRef<((force: boolean) => void) | null>(null);
    const overlayRef = useRef<{ setColor: (color: string) => void } | null>(null);
    const watermarksHidden = Boolean(
      selectedId || pathNodeIds.length || timelapseVisibleIds || query.trim(),
    );
    const watermarksHiddenRef = useRef(watermarksHidden);
    watermarksHiddenRef.current = watermarksHidden;

    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [webglError, setWebglError] = useState<string | null>(null);

    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;
    const timelapseVisibleIdsRef = useRef<Set<string> | null>(timelapseVisibleIds);
    timelapseVisibleIdsRef.current = timelapseVisibleIds;

    const palette = dark ? DARK_NODES_PALETTE : LIGHT_NODES_PALETTE;
    const background = dark ? "#15171c" : "#f5f4f0";
    const surface = dark ? "#1b1d23" : "#ffffff";
    const textColor = dark ? "#f2f0ea" : "#17181c";
    const darkRef = useRef(dark);
    darkRef.current = dark;
    const textColorRef = useRef(textColor);
    textColorRef.current = textColor;

    const conceptMap = useMemo(() => {
      const m = new Map<string, Concept>();
      for (const c of data.concepts) m.set(c.id, c);
      return m;
    }, [data.concepts]);

    const { graph, input, domainNameMap, initialEdgeDark } = useMemo(() => {
      const g = new Graph<NodeAttrs, EdgeAttrs>({ type: "directed", multi: true });
      const concepts = data.concepts;
      const links = data.links;
      const domains = data.domains;

      const domainNameMap = new Map<string, string>();
      for (let i = 0; i < domains.length; i += 1) {
        domainNameMap.set(domains[i].id, domains[i].name);
      }

      const initialDark = darkRef.current;
      const initialPalette = initialDark ? DARK_NODES_PALETTE : LIGHT_NODES_PALETTE;
      const initialSurface = initialDark ? "#1b1d23" : "#ffffff";
      const labelMaxChars = concepts.length > 120 ? 14 : 18;
      const initialTier = resolveDefaultInsightTier();
      const border = insightBorderSpec(initialTier, initialDark);
      const defaultColor = initialPalette[0];
      const domainByConcept: Record<string, string> = Object.create(null);
      const sourceGraphByConcept = new Map<string, string>();

      for (let idx = 0; idx < concepts.length; idx += 1) {
        const c = concepts[idx];
        const mentions = c.mention_count ?? 1;
        const sourceTag =
          c.source_graph_title || (c.domain_id ? domainNameMap.get(c.domain_id) : undefined) || "";
        domainByConcept[c.id] = c.domain_id ?? "";
        sourceGraphByConcept.set(c.id, c.source_graph_id ?? "");

        g.addNode(c.id, {
          dark: initialDark,
          x: 0,
          y: 0,
          score: 1,
          rank: idx,
          label: truncateGalaxyLabel(c.canonical_label, labelMaxChars),
          fullLabel: c.canonical_label,
          sourceTag,
          metaText: "",
          modularityClass: 0,
          communityId: c.domain_id || "unassigned",
          domainId: c.domain_id || "unassigned",
          degree: 0,
          mentions,
          insightTier: initialTier,
          color: defaultColor,
          surfaceColor: initialSurface,
          statusDotColor: border.dotColor,
          borderColor: border.borderColor,
          borderSize: border.borderSize,
        });
      }

      const relationGroups = displayRelations(g, links);
      const simplified = relationGroups.length >= 1600;
      const initialOverview = simplified ? false : undefined;
      for (let i = 0; i < relationGroups.length; i += 1) {
        const { links: group, directed } = relationGroups[i];
        const first = group[0];
        let confirmed: boolean;
        let label: string;
        let linkIds: string[];
        if (group.length === 1) {
          const base = relationTypeLabel(first.relation_type || "related");
          confirmed = first.status === "confirmed";
          label = confirmed ? base : base + "（待确认）";
          linkIds = [first.id];
        } else {
          const labels = new Set<string>();
          confirmed = false;
          linkIds = new Array<string>(group.length);
          for (let j = 0; j < group.length; j += 1) {
            const link = group[j];
            const base = relationTypeLabel(link.relation_type || "related");
            const isConfirmed = link.status === "confirmed";
            if (isConfirmed) confirmed = true;
            labels.add(isConfirmed ? base : base + "（待确认）");
            linkIds[j] = link.id;
          }
          label = [...labels].join(" / ");
        }
        g.addEdgeWithKey(first.id, first.from_concept, first.to_concept, {
          dark: initialDark,
          overview: initialOverview,
          confirmed,
          edgeKind: directed ? "directed" : "undirected",
          relationType: first.relation_type || "related",
          label,
          linkIds,
        });
      }

      const input = layoutInput(
        g,
        domainByConcept,
        sourceGraphByConcept,
        [...domainNameMap.keys()].sort(),
      );
      return { graph: g, input, domainNameMap, initialEdgeDark: initialDark };
    }, [data]);

    const tierRef = useRef(insightTierById);
    tierRef.current = insightTierById;
    const appearance = useRef<{ dark: boolean; tiers: typeof insightTierById } | null>(null);
    const [finished, setFinished] = useState<{ graph: typeof graph; result: LayoutResult } | null>(null);
    const result = finished?.graph === graph ? finished.result : null;
    const graphSpan = result?.span ?? 0;

    useEffect(() => {
      let active = true;
      let worker: Worker | undefined;
      let timeout: number | undefined;
      const stop = () => {
        active = false;
        window.clearTimeout(timeout);
        worker?.terminate();
        worker = undefined;
      };
      const accept = (next: LayoutResult) => {
        if (!active || !next?.partition ||
            !Number.isFinite(next.span) || next.span <= 0 ||
            !(next.positions instanceof Float64Array) || next.positions.length !== input.ids.length * 2 ||
            !next.positions.every(Number.isFinite) || input.ids.length !== graph.order ||
            next.ranking?.length !== graph.order ||
            next.scores?.length !== graph.order || next.degrees?.length !== graph.order ||
            !next.scores.every(Number.isFinite) ||
            !input.ids.every((id) => graph.hasNode(id))) return false;
        stop();
        const partition = next.partition;
        const core = new Set(selectCoreIds(next.ranking.slice(0, partition.connectedCount), partition.nodeCommunityId));
        const ranks = new Map<string, number>();
        for (let i = 0; i < next.ranking.length; i += 1) ranks.set(next.ranking[i], i);
        const indices = new Map<string, number>();
        for (let i = 0; i < input.ids.length; i += 1) indices.set(input.ids[i], i);
        const peak = next.scores[indices.get(next.ranking[0])!] || 1;
        const isDark = darkRef.current;
        const activePalette = isDark ? DARK_NODES_PALETTE : LIGHT_NODES_PALETTE;
        const activeSurface = isDark ? "#1b1d23" : "#ffffff";
        const activeTiers = tierRef.current;
        const borderByTier = {
          hub: insightBorderSpec("hub", isDark),
          settled: insightBorderSpec("settled", isDark),
          collected: insightBorderSpec("collected", isDark),
        };
        const denseOrder = graph.order >= 240;
        appearance.current = { dark: isDark, tiers: activeTiers };
        graph.updateEachNodeAttributes((id, attrs) => {
          const tier = activeTiers?.[id] ?? resolveDefaultInsightTier();
          const border = borderByTier[tier];
          const index = indices.get(id)!;
          const mod = partition.nodePaletteIdx[id];
          const deg = next.degrees[index];
          return {
            ...attrs,
            x: next.positions[2 * index],
            y: next.positions[2 * index + 1],
            dark: isDark,
            rank: ranks.get(id)!,
            degree: deg,
            score: denseOrder
              ? (core.has(id) ? 8 : 0) + next.scores[index] / peak
              : next.scores[index] + (core.has(id) ? 1.6 : 0),
            insightTier: tier,
            borderColor: border.borderColor,
            borderSize: border.borderSize,
            statusDotColor: border.dotColor,
            surfaceColor: activeSurface,
            metaText: buildConceptMetaText(attrs.sourceTag, tier, attrs.mentions, deg),
            communityId: partition.nodeCommunityId[id],
            modularityClass: mod,
            color: activePalette[mod % 6],
          };
        });
        const overview = graph.size >= 1600 ? overviewEdges(graph, core) : null;
        if (isDark === initialEdgeDark) {
          if (overview) {
            for (const key of overview) {
              graph.setEdgeAttribute(key, "overview", true);
            }
          }
        } else {
          graph.updateEachEdgeAttributes((key, attrs) => ({
            ...attrs, dark: isDark, overview: overview?.has(key),
          }));
        }
        layoutCache.set(data, next);
        setFinished({ graph, result: next });
        return true;
      };
      const fallback = () => {
        if (!active) return;
        if (!accept(computeLayout(input, true))) {
          stop();
          setWebglError("星图布局未能完成，请切换至列表视图");
        }
      };
      const cached = layoutCache.get(data);
      if (cached && accept(cached)) return;
      try {
        if (graph.order < 400 && graph.size < 1600) {
          if (!accept(computeLayout(input))) fallback();
          return;
        }
        worker = new Worker(new URL("./galaxyLayout.worker.ts", import.meta.url), { type: "module" });
        worker.onerror = fallback;
        worker.onmessageerror = fallback;
        worker.onmessage = ({ data: next }: MessageEvent<LayoutResult>) => {
          if (active && !accept(next)) fallback();
        };
        timeout = window.setTimeout(fallback, 15000);
        // Keep the input buffers available for a local fallback after a worker failure.
        worker.postMessage(input);
      } catch {
        fallback();
      }
      return stop;
    }, [data, graph, input, initialEdgeDark]);

    const { minScore, maxScore, rankedScores, minConnectedScore, connectedNodeCount } = useMemo(() => {
      const scores = result?.ranking.map((id) => graph.getNodeAttribute(id, "score")) ?? [];
      const connected = result?.partition?.connectedCount ?? 0;
      scores.sort((a, b) => b - a);
      const low = scores.at(-1) ?? 0;
      return {
        minScore: graph.order >= 240 ? 0 : low,
        maxScore: Math.max(low + 0.01, scores[0] ?? 0),
        rankedScores: scores,
        minConnectedScore: scores[connected - 1] ?? low,
        connectedNodeCount: connected,
      };
    }, [graph, result]);

    const { communities, conceptCommunityMap } = useMemo(() => {
      const partition = result?.partition;
      const representative = new Map<string, Concept>();
      for (const id of result?.ranking ?? []) {
        const c = conceptMap.get(id);
        const key = partition?.nodeCommunityId[id];
        if (key && c && !representative.has(key)) representative.set(key, c);
      }
      const summaries: CommunitySummary[] = (partition?.communities ?? []).map((c) => {
        const anchor = representative.get(c.id);
        const source = anchor?.source_graph_title;
        let label = c.label;
        if (c.source === "domain") label = domainNameMap.get(c.id) ?? label;
        else if (c.isIsolatedGroup) label = source ? truncateGalaxyLabel(source, 12) + " · 待连线" : "待连线概念";
        else if (c.id.startsWith("louvain-micro-")) {
          label = source ? truncateGalaxyLabel(source, 11) + " · 关联片段" : "关联微簇";
        } else if (anchor) label = truncateGalaxyLabel(anchor.canonical_label, 12) + " 簇";
        return { id: c.id, label, color: palette[c.paletteIdx % 6], count: c.count,
          representative: c.source === "domain" && anchor && label !== anchor.canonical_label
            ? anchor.canonical_label : undefined,
          source: c.source, isIsolatedGroup: c.isIsolatedGroup };
      });
      const byId = new Map(summaries.map((comm) => [comm.id, comm]));
      const nodeCommunityMap: Record<string, CommunitySummary> = Object.create(null);
      if (partition) graph.forEachNode((id, attrs) => {
        const comm = byId.get(attrs.communityId);
        if (comm) nodeCommunityMap[id] = comm;
      });
      return { communities: summaries, conceptCommunityMap: nodeCommunityMap };
    }, [result, graph, palette, conceptMap, domainNameMap]);

    useEffect(() => {
      if (!result?.partition) return;
      onPresentation?.({
        data, communities, conceptCommunityMap, simplifiedEdges: graph.size >= 1600,
        ranked: result.ranking.slice(0, result.partition.connectedCount),
      });
    }, [data, result, communities, conceptCommunityMap, onPresentation, graph]);

    useEffect(() => {
      const container = containerRef.current;
      if (!container || !graphSpan) return;

      setWebglError(null);

      // Measure canvas context for SVG label attachment width calculation
      const measureCanvas = document.createElement("canvas");
      const measureCtx = measureCanvas.getContext("2d");

      function drawConceptMeta({ attributes }: LabelAttachmentContext): LabelAttachmentContent | null {
        const meta = String(attributes.metaText || "").trim();
        if (!meta) return null;
        const activeTextColor = textColorRef.current;
        const dotColor =
          typeof attributes.statusDotColor === "string" && attributes.statusDotColor
            ? attributes.statusDotColor
            : activeTextColor;
        const fontSize = 11;
        let width = meta.length * 10 + 22;
        if (measureCtx) {
          measureCtx.font = `${fontSize}px ${FONT_FAMILY}`;
          width = Math.ceil(measureCtx.measureText(meta).width) + 22;
        }
        return {
          type: "svg",
          svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${escapeXml(dotColor)}" />
            <text x="14" y="13" font-family='${FONT_FAMILY}' font-size="${fontSize}" fill="${activeTextColor}" opacity="0.82">${escapeXml(meta)}</text>
          </svg>`,
        };
      }

      // Calibrate delicate jewel-like diamond sizes & gossamer edge thickness to graph span
      const densityScale = graph.order > 500
        ? Math.max(0.23, 0.72 * Math.sqrt(500 / graph.order))
        : graph.order > 80 ? 0.78 : graph.order > 30 ? 0.94 : 1.15;
      const dense = graph.order >= 240;
      const nodeSizeMin = graphSpan * (dense ? 0.075 / Math.sqrt(graph.order) : 0.0085 * densityScale);
      const nodeSizeMax = graphSpan * (dense ? 0.009 : 0.025 * densityScale);
      const edgeBaseWidth = graphSpan * 0.0022 * densityScale;
      const edgeActiveWidth = graphSpan * 0.0046 * Math.max(0.5, densityScale);

      const hasRegionLabels = Boolean(result?.partition?.communities.some((c) =>
        !c.isIsolatedGroup && !c.id.startsWith("louvain-micro-") && c.count >= 4));
      const initialLabelProfile = initialCanvasLabelProfile(graph.order, hasRegionLabels);

      // Sigma treats any function predicate as depending on the entire graph.
      // Its internal isZooming flag would then restyle every node and edge at
      // every animation boundary. Bind only to item state and display attributes.
      const focusedStyle = {
        depth: "focusedNodes", labelVisibility: "visible",
        labelAttachment: "conceptMeta", backdropVisibility: "visible",
      } as const;
      // Sigma compiles every registered path into the WebGL edge shaders.
      const curved = needsCurvedEdges(graph);
      const createSigma = () =>
        new Sigma(graph, container, {
          customNodeState: {
            status: "normal" as NodeStatus, dimmed: false, fewActive: false,
          },
          customEdgeState: {
            status: "normal" as EdgeStatus, muted: false, detail: false,
          },
          primitives: {
            depthLayers: [
              "edges",
              "nodes",
              "overlay",
              "activeEdges",
              "activeNodes",
              "focusedNodes",
            ] as const,
            nodes: {
              shapes: [sdfDiamond()],
              variables: {
                borderColor: { type: "color", default: "#ffffff" },
                borderSize: { type: "number", default: 0.11 },
                surfaceColor: { type: "color", default: "#ffffff" },
              },
              layers: [
                layerFill(),
                layerBorder({
                  borders: [
                    {
                      size: { attribute: "borderSize", default: 0.11 },
                      color: { attribute: "borderColor", default: "#ffffff" },
                      mode: "relative",
                    },
                    { size: 0.07, color: { attribute: "surfaceColor", default: "#ffffff" }, mode: "relative" },
                    { size: 0, fill: true, color: { attribute: "color" } },
                  ],
                }),
              ],
              labelAttachments: {
                conceptMeta: drawConceptMeta,
              },
            },
            edges: {
              paths: curved ? [pathLine(), pathCurved()] : [pathLine()],
              extremities: [extremityArrow({ lengthRatio: 6, widthRatio: 4 })],
              layers: [layerPlain()],
            },
          },
          styles: {
            stage: {
              background: "transparent",
            },
            nodes: [
              DEPTHLESS_STYLES.nodes,
              {
                color: { attribute: "color" },
                labelFont: FONT_FAMILY,
                labelSize: 12,
                labelColor: "#17181c",
                backdropColor: "#ffffff",
                backdropBorderColor: "#ded5c4",
                backdropBorderWidth: 1,
                backdropCornerRadius: 10,
                backdropShadowColor: "rgba(42, 32, 18, 0.12)",
                backdropLabelPadding: 10,
                labelBackgroundColor: "#ffffffcc",
                labelBackgroundPadding: 3,
                size: {
                  attribute: "score",
                  min: nodeSizeMin,
                  max: nodeSizeMax,
                  minValue: minScore,
                  maxValue: maxScore,
                },
              },
              {
                whenData: "dark",
                then: {
                  labelColor: "#f2f0ea",
                  backdropColor: "#1b1d23",
                  backdropBorderColor: "#3b352c",
                  backdropShadowColor: "rgba(0, 0, 0, 0.42)",
                  labelBackgroundColor: "#1b1d23cc",
                },
              },
              {
                matchState: "status",
                cases: {
                  normal: {
                    depth: "nodes",
                    labelVisibility: "auto",
                  },
                  active: {
                    depth: "activeNodes",
                    labelVisibility: graph.order > 80 ? "auto" : "visible",
                  },
                },
              },
              { whenState: { status: "active", fewActive: true }, then: { labelVisibility: "visible" } },
              { whenState: "isHovered", then: focusedStyle },
              { whenState: "isHighlighted", then: focusedStyle },
              { whenState: { status: "normal", dimmed: true }, then: { labelVisibility: "hidden" } },
              // Each depth rule also resets labelDepth. Override it last so all
              // glyphs share one text buffer even on an idle redraw.
              { labelDepth: "focusedNodes" },
            ],
            edges: [
              DEPTHLESS_STYLES.edges,
              {
                depth: "edges",
                path: "straight",
                parallelPath: curved ? "curved" : "straight",
                opacity: graph.size > 2000 ? 0.16 : 0.3,
                size: edgeBaseWidth,
                color: {
                  attribute: "edgeKind",
                  dict: EDGE_PALETTE,
                },
              },
              {
                whenData: "dark",
                then: { opacity: graph.size > 2000 ? 0.2 : 0.36 },
              },
              {
                matchData: "edgeKind",
                cases: {
                  directed: { head: "arrow" },
                },
              },
              { whenData: { overview: false }, then: { visibility: "hidden" } },
              { whenState: "detail", then: { visibility: "visible" } },
              {
                whenState: "muted",
                then: { visibility: "hidden" },
              },
              {
                matchState: "status",
                cases: {
                  direct: { visibility: "visible", depth: "activeEdges", opacity: 1, size: edgeActiveWidth },
                  indirect: { visibility: "visible", depth: "activeEdges", opacity: 0.5, size: edgeActiveWidth * 0.85 },
                  path: {
                    visibility: "visible", depth: "activeEdges",
                    opacity: 1,
                    size: edgeActiveWidth * 1.35,
                    color: { attribute: "dark", dict: { true: "#60a5fa", false: "#1d4ed8" } },
                  },
                },
              },
            ],
          },
          settings: {
            itemSizesReference: "positions",
            renderLabels: true,
            hideEdgesOnMove: graph.size >= 4000,
            hideLabelsOnMove: graph.order >= 1500,
            renderEdgeLabels: graph.size <= 60,
            labelDensity: initialLabelProfile.labelDensity,
            labelGridCellSize: resolveLabelGridCellSize(graph.order),
            labelRenderedSizeThreshold: initialLabelProfile.labelRenderedSizeThreshold,
            stagePadding: 68,
            minCameraRatio: graph.order > 2000 ? 0.015 : 0.05,
            maxCameraRatio: 4.5,
            allowInvalidContainer: true,
          },
        });

      let instance: ReturnType<typeof createSigma>;
      try {
        instance = createSigma();
      } catch (err) {
        setWebglError(err instanceof Error ? err.message : "WebGL 星图渲染初始化失败");
        return;
      }

      // Bind official GPU color overlay layer between normal graph and active subgraph
      const initialBg = darkRef.current ? "#15171c" : "#f5f4f0";
      const overlay = createColorLayerProgram({ color: `${initialBg}00` });
      bindWebGLLayer("overlay", instance, overlay);

      sigmaRef.current = instance;
      overlayRef.current = overlay;

      // Sync progressive zoom-tier label density & viewport-calibrated rendered size threshold.
      // At default overview (75%-100%), only core high-degree hubs display labels with wide
      // grid cell spacing; zooming in smoothly relaxes thresholds so nearby labels emerge naturally.
      const visibility = edgeVisibility(graph);
      visibilityRef.current = visibility;
      let lastZoomTier = initialLabelProfile.tier;
      let lastAppliedDensity = initialLabelProfile.labelDensity;
      let lastAppliedThreshold = initialLabelProfile.labelRenderedSizeThreshold;
      const syncZoomLabelProfile = (force = false) => {
        const ratio = instance.getCamera().getState().ratio;
        const change = visibility.update(ratio, selection.current.active);
        if (change) instance.setEdgesState(change.keys, { detail: change.visible });
        // Domain chips include the leading concept and own their screen space at distance;
        // focused selections force only the active neighborhood labels so auto labels stay off
        // with a stable density/threshold pair (avoiding full-graph setSettings refreshes).
        const next = shouldSuppressAutoLabels({
          selectionMode: selectionLabelMode(selection.current),
          dense,
          cameraRatio: ratio,
          hasRegionLabels,
        })
          ? SUPPRESSED_LABEL_PROFILE
          : resolveZoomLabelProfile({
              nodeCount: graph.order,
              cameraRatio: ratio,
              rankedScores,
              connectedNodeCount,
              minConnectedScore,
              minScore,
              maxScore,
              nodeSizeMin,
              nodeSizeMax,
              scaleSize: (size, r) => instance.scaleSize(size, r),
            });
        if (!force && next.tier === lastZoomTier) return;
        lastZoomTier = next.tier;
        if (
          Math.abs(next.labelDensity - lastAppliedDensity) < 1e-4 &&
          Math.abs(next.labelRenderedSizeThreshold - lastAppliedThreshold) < 0.05
        ) {
          return;
        }
        lastAppliedDensity = next.labelDensity;
        lastAppliedThreshold = next.labelRenderedSizeThreshold;
        instance.setSettings({
          labelDensity: next.labelDensity,
          labelRenderedSizeThreshold: next.labelRenderedSizeThreshold,
        });
      };

      // Precompute static cluster anchors once in graph space to keep afterRender allocation-free.
      interface ClusterAnchor {
        centerX: number;
        centerY: number;
        count: number;
      }
      const computeClusterAnchors = (visible: Set<string> | null) => {
        const anchors = new Map<string, ClusterAnchor>();
        const add = ({ communityId, x, y }: NodeAttrs) => {
          const entry = anchors.get(communityId);
          if (entry) {
            entry.count++;
            entry.centerX += (x - entry.centerX) / entry.count;
            entry.centerY += (y - entry.centerY) / entry.count;
          } else anchors.set(communityId, { centerX: x, centerY: y, count: 1 });
        };
        if (visible) {
          for (const id of visible) if (graph.hasNode(id)) add(graph.getNodeAttributes(id));
        } else graph.forEachNode((_id, attrs) => add(attrs));
        return anchors;
      };
      const staticClusterAnchors = computeClusterAnchors(null);
      let cachedFilterRef: Set<string> | null = null;
      let activeClusterAnchors = staticClusterAnchors;

      interface CachedWatermark {
        el: HTMLElement;
        cid: string;
        halfW: number;
        h: number;
        lastOpacity: string;
        lastTransform: string;
      }
      let cachedWatermarks: CachedWatermark[] = [];
      let watermarkMetricsDirty = true;
      let lastCamX = Number.NaN;
      let lastCamY = Number.NaN;
      let lastCamRatio = Number.NaN;
      let lastCamAngle = Number.NaN;
      let lastSyncedFilter: Set<string> | null | undefined = undefined;
      const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

      const refreshWatermarkCache = (host: HTMLDivElement) => {
        const nodes = host.querySelectorAll<HTMLElement>("[data-cluster-wm]");
        const nextList: CachedWatermark[] = [];
        // Read all DOM dimensions in a single read pass before any style writes.
        nodes.forEach((el) => {
          nextList.push({
            el,
            cid: el.dataset.clusterWm || "",
            halfW: Math.max(48, Math.ceil((el.offsetWidth || 100) / 2) + 8),
            h: Math.max(24, (el.offsetHeight || 22) + 8),
            lastOpacity: el.style.opacity,
            lastTransform: el.style.transform,
          });
        });
        cachedWatermarks = nextList;
        watermarkMetricsDirty = false;
      };

      // Sync lightweight cluster watermark labels on camera changes (0 React re-renders, 0 per-frame layout reads)
      const syncClusterWatermarks = (force = false) => {
        if (watermarksHiddenRef.current) return;
        const host = clusterOverlayRef.current;
        if (!host) return;
        const cam = instance.getCamera().getState();
        const visibleFilter = timelapseVisibleIdsRef.current;

        if (watermarkMetricsDirty || host.childElementCount !== cachedWatermarks.length) {
          refreshWatermarkCache(host);
          force = true;
        }
        if (
          !force &&
          cam.x === lastCamX &&
          cam.y === lastCamY &&
          cam.ratio === lastCamRatio &&
          cam.angle === lastCamAngle &&
          visibleFilter === lastSyncedFilter
        ) {
          return;
        }
        lastCamX = cam.x;
        lastCamY = cam.y;
        lastCamRatio = cam.ratio;
        lastCamAngle = cam.angle;
        lastSyncedFilter = visibleFilter;

        if (visibleFilter !== cachedFilterRef) {
          cachedFilterRef = visibleFilter;
          activeClusterAnchors = visibleFilter
            ? computeClusterAnchors(visibleFilter)
            : staticClusterAnchors;
        }

        placedBoxes.length = 0;
        const width = host.clientWidth, height = host.clientHeight;
        const targetOpacity = cam.ratio < 0.6 ? "0.82" : "0.96";
        for (let i = 0; i < cachedWatermarks.length; i += 1) {
          const item = cachedWatermarks[i];
          const anchor = activeClusterAnchors.get(item.cid);
          if (!anchor || anchor.count < 4 || cam.ratio < 0.42) {
            if (item.lastOpacity !== "0") {
              item.el.style.opacity = "0";
              item.el.style.visibility = "hidden";
              item.lastOpacity = "0";
            }
            continue;
          }
          const vp = instance.graphToViewport({ x: anchor.centerX, y: anchor.centerY });
          const cx = Math.round(vp.x);
          const cy = Math.round(vp.y - (dense ? 16 : 38));
          const x1 = cx - item.halfW;
          const y1 = cy - item.h;
          const x2 = cx + item.halfW;
          const y2 = cy;
          let overlaps = false;
          for (let j = 0; j < placedBoxes.length; j += 1) {
            const b = placedBoxes[j];
            if (!(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2)) {
              overlaps = true;
              break;
            }
          }
          if (overlaps || x1 < 0 || x2 > width || y1 < 50 || y2 > height) {
            if (item.lastOpacity !== "0") {
              item.el.style.opacity = "0";
              item.el.style.visibility = "hidden";
              item.lastOpacity = "0";
            }
            continue;
          }
          placedBoxes.push({ x1, y1, x2, y2 });
          const nextTransform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -100%)`;
          if (item.lastTransform !== nextTransform) {
            item.el.style.transform = nextTransform;
            item.lastTransform = nextTransform;
          }
          if (item.lastOpacity !== targetOpacity) {
            item.el.style.opacity = targetOpacity;
            item.el.style.visibility = "visible";
            item.lastOpacity = targetOpacity;
          }
        }
      };

      const handleResize = () => {
        watermarkMetricsDirty = true;
        syncZoomLabelProfile(true);
        syncClusterWatermarks(true);
      };

      const handleClickNode = ({ node }: { node: string }) => {
        const concept = conceptMap.get(node) ?? null;
        onSelectRef.current(concept);
      };

      const handleClickStage = () => {
        onSelectRef.current(null);
      };

      let hoverFrame = 0;
      let pendingHover: string | null = null;
      const scheduleHover = (node: string | null) => {
        pendingHover = node;
        if (hoverFrame) return;
        hoverFrame = requestAnimationFrame(() => {
          hoverFrame = 0;
          setHoveredId(pendingHover);
        });
      };
      const handleEnterNode = ({ node }: { node: string }) => {
        scheduleHover(node);
        container.style.cursor = "pointer";
      };
      const handleLeaveNode = () => {
        scheduleHover(null);
        container.style.cursor = "grab";
      };

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        setWebglError("浏览器 WebGL 上下文已暂停");
      };

      const handleCameraUpdated = () => {
        syncZoomLabelProfile(false);
      };
      const handleAfterRender = () => {
        syncClusterWatermarks(false);
      };

      instance.on("clickNode", handleClickNode);
      instance.on("clickStage", handleClickStage);
      instance.on("enterNode", handleEnterNode);
      instance.on("leaveNode", handleLeaveNode);
      instance.on("afterRender", handleAfterRender);
      instance.on("resize", handleResize);
      instance.getCamera().on("updated", handleCameraUpdated);
      syncLabelsRef.current = syncZoomLabelProfile;
      syncWatermarksRef.current = syncClusterWatermarks;
      syncZoomLabelProfile(true);
      syncClusterWatermarks(true);

      const canvases = container.querySelectorAll("canvas");
      canvases.forEach((c) => c.addEventListener("webglcontextlost", handleContextLost));

      return () => {
        canvases.forEach((c) => c.removeEventListener("webglcontextlost", handleContextLost));
        cancelAnimationFrame(hoverFrame);
        setHoveredId(null);
        instance.kill();
        sigmaRef.current = null;
        overlayRef.current = null;
        visibilityRef.current = null;
        syncLabelsRef.current = null;
        syncWatermarksRef.current = null;
      };
    }, [
      graph,
      minScore,
      maxScore,
      rankedScores,
      connectedNodeCount,
      minConnectedScore,
      graphSpan,
      conceptMap,
    ]);

    // Keep the renderer and layout alive when a note or theme changes.
    useEffect(() => {
      if (!graphSpan || (appearance.current?.dark === dark && appearance.current.tiers === insightTierById)) return;
      if (appearance.current?.dark !== dark) {
        graph.updateEachEdgeAttributes((_key, attrs) => ({ ...attrs, dark }), { attributes: ["dark"] });
      }
      appearance.current = { dark, tiers: insightTierById };
      graph.updateEachNodeAttributes((id, attrs) => {
        const tier = insightTierById?.[id] ?? resolveDefaultInsightTier();
        const border = insightBorderSpec(tier, dark);
        return {
          ...attrs, dark, insightTier: tier, color: palette[attrs.modularityClass % 6],
          surfaceColor: surface, borderColor: border.borderColor, borderSize: border.borderSize,
          statusDotColor: border.dotColor,
          metaText: buildConceptMetaText(attrs.sourceTag, tier, attrs.mentions, attrs.degree),
        };
      });
    }, [graph, graphSpan, dark, palette, surface, insightTierById]);

    const selection = useRef(emptySelection());
    const selectionFocusRef = useRef<{
      focusId: string | null;
      depth: 1 | 2;
      edgeKind: "all" | "directed" | "undirected";
    }>({ focusId: null, depth: 1, edgeKind: "all" });
    const replayFilter = useRef<string | null>(null);
    useEffect(() => {
      selection.current = emptySelection();
      selectionFocusRef.current = { focusId: null, depth: 1, edgeKind: "all" };
      replayFilter.current = null;
    }, [graph, graphSpan]);

    const prevWatermarksHiddenRef = useRef(watermarksHidden);
    useEffect(() => {
      const wasHidden = prevWatermarksHiddenRef.current;
      prevWatermarksHiddenRef.current = watermarksHidden;
      if (wasHidden && !watermarksHidden) {
        syncWatermarksRef.current?.(true);
      }
    }, [watermarksHidden]);

    const focusId = timelapseVisibleIds || pathNodeIds.length ? null : hoveredId || selectedId;
    useEffect(() => {
      const renderer = sigmaRef.current;
      const overlay = overlayRef.current;
      if (!renderer || !overlay) return;
      const needle = query.trim().toLowerCase();
      const filterEdges = edgeKindFilter !== "all";
      let next = emptySelection();
      let focusedForFraming: string | null = null;
      if (timelapseVisibleIds) {
        next = replaySelection(graph, replayFilter.current === edgeKindFilter ? selection.current : null,
          timelapseVisibleIds, timelapseHighlightId, edgeKindFilter);
      } else if (pathNodeIds.length) {
        next = pathSelection(graph, pathNodeIds, pathEdgeIds);
      } else if (focusId && graph.hasNode(focusId)) {
        next = neighborhood(graph, focusId, egoDepth, edgeKindFilter, selectedId);
        focusedForFraming = focusId;
      } else if (domainFilter !== "all" || needle || filterEdges) {
        next.active = true;
        const include = (id: string, attrs: NodeAttrs) => {
          if (domainFilter !== "all" && attrs.communityId !== domainFilter) return;
          if (filterEdges && !graph.someEdge(id, (_e, edge) => edge.edgeKind === edgeKindFilter)) return;
          next.nodes.add(id);
          if (needle && next.highlighted.size < 6) next.highlighted.add(id);
        };
        if (needle && queryIds) {
          for (const id of queryIds) if (graph.hasNode(id)) include(id, graph.getNodeAttributes(id));
        } else if (!needle) {
          graph.forEachNode(include);
        }
        const connect = (edge: string, attrs: EdgeAttrs, from: string, to: string) => {
          if (filterEdges && attrs.edgeKind !== edgeKindFilter) return;
          if (next.nodes.has(from) && next.nodes.has(to)) next.edges.set(edge, filterEdges ? "direct" : "indirect");
        };
        if (next.nodes.size < graph.order / 4) {
          for (const id of next.nodes) graph.forEachOutEdge(id, connect);
        } else graph.forEachEdge(connect);
      }
      replayFilter.current = timelapseVisibleIds ? edgeKindFilter : null;
      selectionFocusRef.current = {
        focusId: focusedForFraming,
        depth: egoDepth,
        edgeKind: edgeKindFilter,
      };
      const previous = selection.current;
      const maskChanged = previous.active !== next.active;
      applySelectionDelta(renderer, previous, next);
      selection.current = next;
      overlay.setColor(next.active ? `${background}cc` : `${background}00`);
      for (const { keys, dimmed, fewActive } of labelStateDelta(previous, next, () => graph.nodes())) {
        renderer.setNodesState(keys, { dimmed, fewActive });
      }
      if (selectionLabelMode(previous) !== selectionLabelMode(next)) syncLabelsRef.current?.(true);
      const visibility = visibilityRef.current;
      if (maskChanged && visibility) {
        renderer.setEdgesState(visibility.background, { muted: next.active });
        const change = visibility.update(renderer.getCamera().getState().ratio, next.active);
        if (change) renderer.setEdgesState(change.keys, { detail: change.visible });
      }
    }, [
      graph, graphSpan, focusId, selectedId, domainFilter, edgeKindFilter, egoDepth,
      timelapseVisibleIds, timelapseHighlightId, query, queryIds, pathNodeIds, pathEdgeIds, background,
    ]);

    const replayActive = Boolean(timelapseVisibleIds);
    // Defer framing until the corresponding graph has coordinates. This also
    // respects deep links and selections made while the worker was still busy.
    useEffect(() => {
      const sigma = sigmaRef.current;
      if (!sigma || !graphSpan) return;
      const camera = sigma.getCamera();
      let ids: Iterable<string>;
      if (replayActive) {
        if (!followReplay) void camera.reset({ duration: motionDuration(200) });
        return;
      }
      if (pathNodeIds.length) {
        ids = pathNodeIds;
      } else if (selectedId && graph.hasNode(selectedId)) {
        const currentFocus = selectionFocusRef.current;
        ids =
          currentFocus.focusId === selectedId &&
          currentFocus.depth === egoDepth &&
          currentFocus.edgeKind === edgeKindFilter
            ? selection.current.nodes
            : neighborhood(graph, selectedId, egoDepth, edgeKindFilter, selectedId).nodes;
      } else if (domainFilter !== "all") {
        ids = graph.filterNodes((_id, attrs) => attrs.communityId === domainFilter);
      } else {
        const { x, y, ratio, angle } = camera.getState();
        if (x !== 0.5 || y !== 0.5 || ratio !== 1 || angle !== 0) {
          void camera.reset({ duration: motionDuration(280) });
        }
        return;
      }
      const normalize = sigma.getNormalizationFunction();
      const frame = frameNodes(ids, (id) => graph.hasNode(id) ? normalize(graph.getNodeAttributes(id)) : undefined,
        graph.order > 1500 ? 0.16 : 0.32);
      if (frame) void camera.animate(frame, { duration: motionDuration(360) });
    }, [graph, graphSpan, selectedId, domainFilter, pathNodeIds, egoDepth, edgeKindFilter,
      replayActive, followReplay]);

    const lastFollow = useRef(0);
    useEffect(() => {
      const sigma = sigmaRef.current;
      if (!sigma || !graphSpan || scrubbing || !followReplay || !timelapseHighlightId || !graph.hasNode(timelapseHighlightId)) {
        lastFollow.current = 0;
        return;
      }
      // Give a camera move time to finish even when playback advances every 95 ms.
      const now = performance.now();
      if (playing && lastFollow.current && now - lastFollow.current < 500) return;
      lastFollow.current = now;
      const point = sigma.getNormalizationFunction()(graph.getNodeAttributes(timelapseHighlightId));
      void sigma.getCamera().animate(
        { x: point.x, y: point.y, ratio: 0.36 },
        { duration: motionDuration(200) },
      );
    }, [graph, graphSpan, followReplay, scrubbing, playing, timelapseHighlightId]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          void sigmaRef.current?.getCamera().zoomIn({ duration: motionDuration(240), factor: 1.5 });
        },
        zoomOut: () => {
          void sigmaRef.current?.getCamera().zoomOut({ duration: motionDuration(240), factor: 1.5 });
        },
        fit: () => {
          void sigmaRef.current?.getCamera().reset({ duration: motionDuration(320) });
        },
      }),
      [],
    );

    if (webglError) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]">
          <p className="reader-serif text-sm font-semibold text-[var(--ink-primary)]">
            当前环境暂不支持 WebGL 星图渲染
          </p>
          <p className="text-xs text-[var(--ink-muted)] max-w-sm">{webglError}</p>
          {onFallbackList ? (
            <button
              type="button"
              onClick={onFallbackList}
              className="px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity"
            >
              切换至列表视图
            </button>
          ) : null}
        </div>
      );
    }

    return (
      <div className="w-full h-full relative overflow-hidden">
        <div
          ref={containerRef}
          aria-label="概念星图 WebGL 画布"
          data-sigma-canvas="true"
          className="w-full h-full relative select-none cursor-grab active:cursor-grabbing"
          style={{ backgroundColor: background }}
        />
        <div
          hidden={Boolean(graphSpan)}
          role="status"
          className="absolute inset-0 place-content-center text-center text-xs text-[var(--ink-muted)]"
        >
          正在排列 {graph.order.toLocaleString()} 个概念…
        </div>
        <div
          ref={clusterOverlayRef}
          inert={watermarksHidden}
          style={{ opacity: watermarksHidden ? 0 : 1 }}
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {communities
            .filter(
              (comm) =>
                !comm.isIsolatedGroup &&
                !comm.id.startsWith("louvain-micro-") &&
                comm.count >= 4,
            )
            .slice(0, 12)
            .map((comm) => (
            <button
              key={comm.id}
              type="button"
              aria-label={`聚焦星域 ${comm.label}，${comm.count} 个概念`}
              aria-pressed={domainFilter === comm.id}
              onClick={() => onRegionSelect?.(domainFilter === comm.id ? "all" : comm.id)}
              data-cluster-wm={comm.id}
              className="reader-serif pointer-events-auto select-none absolute left-0 top-0 inline-flex flex-col items-center px-2.5 py-1 rounded-xl text-xs font-medium tracking-wide whitespace-nowrap transition-opacity duration-200"
              style={{
                opacity: 0,
                visibility: "hidden",
                backgroundColor: dark ? "rgba(22, 24, 30, 0.90)" : "rgba(255, 255, 255, 0.92)",
                color: dark ? "#f2f3f6" : "#14171f",
                border: `1px solid ${comm.color}70`,
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow: dark
                  ? "0 4px 12px rgba(0, 0, 0, 0.42)"
                  : "0 3px 10px rgba(17, 20, 26, 0.10)",
              }}
            >
              <span className="flex items-center gap-1.5">
                <i className="h-2 w-2 rotate-45 shrink-0" style={{ backgroundColor: comm.color }} />
                <span className="max-w-32 truncate">{comm.label}</span>
                <span className="text-[10px] tabular-nums opacity-70">{comm.count}</span>
              </span>
              {graph.order >= 240 && comm.representative && (
                <span className="max-w-36 truncate text-[11px] opacity-80">{comm.representative}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  },
);
