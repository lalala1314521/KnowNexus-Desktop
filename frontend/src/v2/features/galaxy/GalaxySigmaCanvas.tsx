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
  applyLayout,
  assignComponentAwareGalaxyLayout,
  layoutInput,
  type LayoutResult,
  consolidateGalaxyCommunities,
} from "./galaxyLayout";
import { layerBorder } from "@sigma/node-border";
import { bindWebGLLayer, createColorLayerProgram } from "@sigma/layer-webgl";
import {
  extremityArrow,
  layerFill,
  layerPlain,
  pathCurved,
  pathLine,
  pathLoop,
  sdfDiamond,
} from "sigma/rendering";
import type {
  Coordinates,
  LabelAttachmentContent,
  LabelAttachmentContext,
} from "sigma/types";
import type { Concept, GalaxyData } from "../../../types";
import { relationTypeLabel } from "../../lib/format";
import { motionDuration } from "../../lib/motion";

export interface GalaxyCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  focus: (conceptId: string) => void;
}

export interface CommunitySummary {
  id: string;
  label: string;
  color: string;
  count: number;
  source: "domain" | "louvain" | "isolated";
  isIsolatedGroup?: boolean;
}

export type ConceptInsightTier = "hub" | "settled" | "collected";

interface GalaxySigmaCanvasProps {
  data: GalaxyData;
  dark: boolean;
  domainFilter: string;
  edgeKindFilter?: "all" | "directed" | "undirected";
  egoDepth?: 1 | 2;
  timelapseVisibleIds?: Set<string> | null;
  timelapseHighlightId?: string | null;
  query: string;
  selectedId: string | null;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  insightTierById?: Record<string, ConceptInsightTier>;
  onSelect: (concept: Concept | null) => void;
  onCommunitiesChange?: (communities: CommunitySummary[]) => void;
  onConceptCommunityMapChange?: (
    map: Record<string, { id: string; label: string; color: string }>,
  ) => void;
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

const DIRECTED_RELATIONS = new Set([
  "prerequisite",
  "causality",
  "causal",
  "depends_on",
  "depends",
  "supports",
  "support",
  "derives",
  "extends",
  "part_of",
  "contains",
  "precedes",
  "leads_to",
  "explains",
  "example",
]);

function isDirectedRelation(relationType: string | undefined, directed?: boolean): boolean {
  if (typeof directed === "boolean") return directed;
  if (!relationType) return false;
  return DIRECTED_RELATIONS.has(relationType.toLowerCase());
}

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
type EdgeStatus = "normal" | "direct" | "indirect" | "path";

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
  return [
    sourceTag || undefined,
    INSIGHT_TIER_LABELS[tier],
    `${mentions} 次出现`,
    degree > 0 ? `${degree} 条连线` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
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

interface EdgeAttrs {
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
      timelapseHighlightId = null,
      query,
      selectedId,
      pathNodeIds,
      pathEdgeIds,
      insightTierById,
      onSelect,
      onCommunitiesChange,
      onConceptCommunityMapChange,
      onFallbackList,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const clusterOverlayRef = useRef<HTMLDivElement>(null);
    const sigmaRef = useRef<{
      getCamera: Sigma["getCamera"];
      getNodeDisplayData: Sigma["getNodeDisplayData"];
      setNodeState: (node: string, state: Partial<{ status: NodeStatus; isHighlighted: boolean }>) => void;
      setEdgeState: (edge: string, state: Partial<{ status: EdgeStatus }>) => void;
      setGraphState: (state: Partial<{ hasActiveSubgraph: boolean; isDark: boolean }>) => void;
      refresh: (opts?: { skipIndexation?: boolean }) => void;
      kill: () => void;
    } | null>(null);
    const overlayRef = useRef<{ setColor: (color: string) => void } | null>(null);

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

    // Build Graphology graph + consolidated communities + component-aware layout.
    // Depends ONLY on [data] so toggling dark/light theme never re-runs layout or destroys WebGL.
    const {
      graph,
      rawCommunities,
      minScore,
      maxScore,
      rankedScores,
      connectedNodeCount,
      minConnectedScore,
      initialSpan,
      layoutGroups,
    } = useMemo(() => {
      const g = new Graph<NodeAttrs, EdgeAttrs>({ type: "directed", multi: false });
      const concepts = data.concepts;
      const links = data.links;
      const domains = data.domains;

      const domainNameMap = new Map<string, string>();
      domains.forEach((d) => {
        domainNameMap.set(d.id, d.name);
      });

      const initialDark = darkRef.current;
      const initialPalette = initialDark ? DARK_NODES_PALETTE : LIGHT_NODES_PALETTE;
      const initialSurface = initialDark ? "#1b1d23" : "#ffffff";
      const labelMaxChars = concepts.length > 120 ? 14 : 18;

      concepts.forEach((c, idx) => {
        const mentions = c.mention_count ?? 1;
        const sourceTag =
          c.source_graph_title || (c.domain_id ? domainNameMap.get(c.domain_id) : undefined) || "";
        const initialTier = resolveDefaultInsightTier();
        const border = insightBorderSpec(initialTier, initialDark);

        g.addNode(c.id, {
          x: 0,
          y: 0,
          score: 1,
          rank: idx,
          label: truncateGalaxyLabel(c.canonical_label, labelMaxChars),
          fullLabel: c.canonical_label,
          sourceTag,
          metaText: buildConceptMetaText(sourceTag, initialTier, mentions, 0),
          modularityClass: 0,
          communityId: c.domain_id || "unassigned",
          domainId: c.domain_id || "unassigned",
          degree: 0,
          mentions,
          insightTier: initialTier,
          color: initialPalette[0],
          surfaceColor: initialSurface,
          statusDotColor: border.dotColor,
          borderColor: border.borderColor,
          borderSize: border.borderSize,
        });
      });

      // Preserve every source relation while drawing one line per ordered pair.
      const groups = new Map<string, GalaxyData["links"]>();
      for (const link of links) {
        if (!g.hasNode(link.from_concept) || !g.hasNode(link.to_concept)) continue;
        if (link.from_concept === link.to_concept) continue;
        const key = JSON.stringify([link.from_concept, link.to_concept]);
        const group = groups.get(key);
        if (group) group.push(link);
        else groups.set(key, [link]);
      }
      for (const group of groups.values()) {
        const first = group[0];
        const directed = group.some((l) => isDirectedRelation(
          l.relation_type, l.directed == null ? undefined : Boolean(l.directed),
        ));
        const labels = new Set(group.map((link) => {
          const label = relationTypeLabel(link.relation_type || "related");
          return link.status === "confirmed" ? label : label + "（待确认）";
        }));
        g.addEdgeWithKey(first.id, first.from_concept, first.to_concept, {
          edgeKind: directed ? "directed" : "undirected",
          relationType: first.relation_type || "related",
          label: [...labels].join(" / "),
          linkIds: group.map((link) => link.id),
        });
      }

      // Consolidate communities cleanly (reject singleton-fragmented domains; cluster connected nodes + group isolated by source graph).
      const consolidated = consolidateGalaxyCommunities(
        g,
        concepts.map((c) => ({
          id: c.id,
          label: c.canonical_label,
          domainId: c.domain_id ?? null,
          sourceGraphId: c.source_graph_id ?? null,
          sourceGraphTitle: c.source_graph_title ?? null,
          mentions: c.mention_count ?? 1,
        })),
        domains,
      );

      g.forEachNode((id) => {
        const cid = consolidated.nodeCommunityId[id] ?? "unassigned";
        const modIdx = consolidated.nodePaletteIdx[id] ?? 0;
        g.setNodeAttribute(id, "communityId", cid);
        g.setNodeAttribute(id, "modularityClass", modIdx);
        g.setNodeAttribute(id, "color", initialPalette[modIdx % 6]);
      });

      // Compute importance score (prioritize connected hubs over isolated dust for crisp visual hierarchy)
      let sMin = Infinity;
      let sMax = -Infinity;
      let connCount = 0;
      let sMinConnected = Infinity;
      g.forEachNode((id, attrs) => {
        const deg = g.degree(id);
        const sc =
          (deg > 0 ? 3.5 : 0) +
          deg * 1.65 +
          Math.log1p(Math.max(0, attrs.mentions)) * 1.4;
        const tier = resolveDefaultInsightTier();
        const border = insightBorderSpec(tier, initialDark);
        g.setNodeAttribute(id, "degree", deg);
        g.setNodeAttribute(id, "score", sc);
        g.setNodeAttribute(id, "insightTier", tier);
        g.setNodeAttribute(id, "statusDotColor", border.dotColor);
        g.setNodeAttribute(id, "borderColor", border.borderColor);
        g.setNodeAttribute(id, "borderSize", border.borderSize);
        g.setNodeAttribute(
          id,
          "metaText",
          buildConceptMetaText(attrs.sourceTag, tier, attrs.mentions, deg),
        );
        if (sc < sMin) sMin = sc;
        if (sc > sMax) sMax = sc;
        if (deg > 0) {
          connCount += 1;
          if (sc < sMinConnected) sMinConnected = sc;
        }
      });
      if (!Number.isFinite(sMin)) sMin = 0;
      if (!Number.isFinite(sMax) || sMax <= sMin) sMax = sMin + 1;
      if (!Number.isFinite(sMinConnected)) sMinConnected = sMin;

      // Rank nodes by structural centrality so progressive zoom LOD reveals connected hubs first.
      const rankedNodeIds = g.nodes().sort((a, b) => {
        const na = g.getNodeAttributes(a);
        const nb = g.getNodeAttributes(b);
        if ((nb.degree > 0 ? 1 : 0) !== (na.degree > 0 ? 1 : 0)) {
          return nb.degree > 0 ? 1 : -1;
        }
        if (nb.score !== na.score) return nb.score - na.score;
        if (nb.degree !== na.degree) return nb.degree - na.degree;
        if (nb.mentions !== na.mentions) return nb.mentions - na.mentions;
        return a.localeCompare(b);
      });
      const sortedScores: number[] = new Array(rankedNodeIds.length);
      rankedNodeIds.forEach((id, rank) => {
        g.setNodeAttribute(id, "rank", rank);
        sortedScores[rank] = g.getNodeAttribute(id, "score");
      });

      const span = g.order < 400 ? assignComponentAwareGalaxyLayout(g, consolidated.nodeCommunityId) : 0;

      return {
        graph: g,
        rawCommunities: consolidated.communities,
        minScore: sMin,
        maxScore: sMax,
        rankedScores: sortedScores,
        connectedNodeCount: connCount,
        minConnectedScore: sMinConnected,
        initialSpan: span,
        layoutGroups: consolidated.nodeCommunityId,
      };
    }, [data]);

    const cachedLayout = useRef<{ key: string; result: LayoutResult } | null>(null);
    const [finished, setFinished] = useState<{ graph: typeof graph; span: number } | null>(null);
    const graphSpan = initialSpan || (finished?.graph === graph ? finished.span : 0);

    useEffect(() => {
      if (initialSpan) return;
      const input = layoutInput(graph, layoutGroups);
      const key = JSON.stringify(input);
      const cached = cachedLayout.current;
      if (cached?.key === key && applyLayout(graph, input.ids, cached.result)) {
        setFinished({ graph, span: cached.result.span });
        return;
      }
      let active = true;
      let worker: Worker | undefined;
      const stop = () => {
        active = false;
        worker?.terminate();
      };
      const fallback = () => {
        if (!active) return;
        stop();
        // Older WebViews can block worker URLs. Use the same deterministic layout.
        setFinished({ graph, span: assignComponentAwareGalaxyLayout(graph, layoutGroups) });
      };
      try {
        worker = new Worker(new URL("./galaxyLayout.worker.ts", import.meta.url), { type: "module" });
        worker.onerror = fallback;
        worker.onmessageerror = fallback;
        worker.onmessage = ({ data }: MessageEvent<LayoutResult>) => {
          if (!active) return;
          if (!applyLayout(graph, input.ids, data)) {
            fallback();
            return;
          }
          stop();
          cachedLayout.current = { key, result: data };
          setFinished({ graph, span: data.span });
        };
        worker.postMessage(input);
      } catch {
        fallback();
      }
      return stop;
    }, [graph, initialSpan, layoutGroups]);

    const { communities, conceptCommunityMap } = useMemo(() => {
      const summaries: CommunitySummary[] = rawCommunities.map((c) => ({
        id: c.id,
        label: c.label,
        color: palette[c.paletteIdx % 6],
        count: c.count,
        source: c.source,
        isIsolatedGroup: c.isIsolatedGroup,
      }));
      const communityById = new Map<string, CommunitySummary>();
      for (const comm of summaries) {
        communityById.set(comm.id, comm);
      }
      const nodeCommunityMap: Record<string, { id: string; label: string; color: string }> = {};
      graph.forEachNode((id, attrs) => {
        const comm = communityById.get(attrs.communityId);
        if (comm) {
          nodeCommunityMap[id] = { id: comm.id, label: comm.label, color: comm.color };
        }
      });
      return { communities: summaries, conceptCommunityMap: nodeCommunityMap };
    }, [rawCommunities, graph, palette]);

    useEffect(() => {
      onCommunitiesChange?.(communities);
    }, [communities, onCommunitiesChange]);

    useEffect(() => {
      onConceptCommunityMapChange?.(conceptCommunityMap);
    }, [conceptCommunityMap, onConceptCommunityMapChange]);

    // Mount Sigma v4 renderer with official depthLayers + GPU WebGL overlay veil + labelAttachment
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
      const densityScale = graph.order > 80 ? 0.78 : graph.order > 30 ? 0.94 : 1.15;
      const nodeSizeMin = graphSpan * 0.0085 * densityScale;
      const nodeSizeMax = graphSpan * 0.025 * densityScale;
      const edgeBaseWidth = graphSpan * 0.0022 * densityScale;
      const edgeActiveWidth = graphSpan * 0.0046 * densityScale;

      const createSigma = () =>
        new Sigma(graph, container, {
          customNodeState: {
            status: "normal" as NodeStatus,
          },
          customEdgeState: {
            status: "normal" as EdgeStatus,
          },
          customGraphState: {
            hasActiveSubgraph: false,
            isDark: darkRef.current,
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
              paths: [pathLine(), pathCurved(), pathLoop()],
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
                when: (_attributes, _state, { isDark }) => Boolean(isDark),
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
                  normal: { depth: "nodes" },
                  active: { depth: "activeNodes" },
                },
              },
              {
                when: (_attributes, { status }, { hasActiveSubgraph }) =>
                  Boolean(hasActiveSubgraph) && status === "active",
                then: {
                  labelVisibility: "visible",
                },
              },
              {
                when: (_attributes, { isHovered, isHighlighted }) =>
                  isHovered || isHighlighted,
                then: {
                  depth: "focusedNodes",
                  labelVisibility: "visible",
                  labelAttachment: "conceptMeta",
                  backdropVisibility: "visible",
                },
              },
              {
                when: (_attributes, { status }, { hasActiveSubgraph }) =>
                  hasActiveSubgraph && status === "normal",
                then: {
                  labelVisibility: "hidden",
                },
              },
            ],
            edges: [
              DEPTHLESS_STYLES.edges,
              {
                depth: "edges",
                path: "straight",
                parallelPath: "curved",
                selfLoopPath: "loop",
                opacity: 0.3,
                size: edgeBaseWidth,
                color: {
                  attribute: "edgeKind",
                  dict: EDGE_PALETTE,
                },
              },
              {
                when: (_attributes, _state, { isDark }) => Boolean(isDark),
                then: { opacity: 0.36 },
              },
              {
                matchData: "edgeKind",
                cases: {
                  directed: { head: "arrow" },
                },
              },
              {
                matchState: "status",
                cases: {
                  direct: { depth: "activeEdges", opacity: 1, size: edgeActiveWidth },
                  indirect: { depth: "activeEdges", opacity: 0.5, size: edgeActiveWidth * 0.85 },
                  path: {
                    depth: "activeEdges",
                    opacity: 1,
                    size: edgeActiveWidth * 1.35,
                    color: "#1d4ed8",
                  },
                },
              },
              {
                when: (_attributes, { status }, { isDark }) => status === "path" && Boolean(isDark),
                then: { color: "#60a5fa" },
              },
            ],
          },
          settings: {
            itemSizesReference: "positions",
            renderLabels: true,
            renderEdgeLabels: graph.size <= 60,
            labelDensity: graph.order <= 36 ? 1.0 : 0.08,
            labelGridCellSize: resolveLabelGridCellSize(graph.order),
            labelRenderedSizeThreshold: graph.order <= 36 ? 0 : 12,
            stagePadding: 68,
            minCameraRatio: 0.05,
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
      let lastZoomTier = -1;
      let lastAppliedDensity = -1;
      let lastAppliedThreshold = -1;
      const syncZoomLabelProfile = (force = false) => {
        const ratio = instance.getCamera().getState().ratio;
        const next = resolveZoomLabelProfile({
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
        medianX: number;
        topY: number;
        count: number;
      }
      const computeClusterAnchors = (
        visibleFilter: Set<string> | null,
      ): Map<string, ClusterAnchor> => {
        const xsByCluster = new Map<string, number[]>();
        const ysByCluster = new Map<string, number[]>();
        graph.forEachNode((id, attrs) => {
          if (visibleFilter && !visibleFilter.has(id)) return;
          let xs = xsByCluster.get(attrs.communityId);
          let ys = ysByCluster.get(attrs.communityId);
          if (!xs || !ys) {
            xs = [];
            ys = [];
            xsByCluster.set(attrs.communityId, xs);
            ysByCluster.set(attrs.communityId, ys);
          }
          xs.push(attrs.x);
          ys.push(attrs.y);
        });
        const anchors = new Map<string, ClusterAnchor>();
        xsByCluster.forEach((xs, cid) => {
          const ys = ysByCluster.get(cid);
          if (!ys || xs.length < 4) return;
          xs.sort((a, b) => a - b);
          ys.sort((a, b) => a - b);
          anchors.set(cid, {
            medianX: xs[Math.floor(xs.length / 2)],
            topY: ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.88))],
            count: xs.length,
          });
        });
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
        const targetOpacity = cam.ratio < 0.6 ? "0.82" : "0.96";
        for (let i = 0; i < cachedWatermarks.length; i += 1) {
          const item = cachedWatermarks[i];
          const anchor = activeClusterAnchors.get(item.cid);
          if (!anchor || anchor.count < 4 || cam.ratio < 0.42) {
            if (item.lastOpacity !== "0") {
              item.el.style.opacity = "0";
              item.lastOpacity = "0";
            }
            continue;
          }
          const vp = instance.graphToViewport({ x: anchor.medianX, y: anchor.topY });
          const cx = Math.round(vp.x);
          const cy = Math.round(vp.y - 26);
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
          if (overlaps) {
            if (item.lastOpacity !== "0") {
              item.el.style.opacity = "0";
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

      const handleEnterNode = ({ node }: { node: string }) => {
        setHoveredId(node);
        container.style.cursor = "pointer";
      };

      const handleLeaveNode = () => {
        setHoveredId(null);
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
      syncZoomLabelProfile(true);
      syncClusterWatermarks(true);

      const canvases = container.querySelectorAll("canvas");
      canvases.forEach((c) => c.addEventListener("webglcontextlost", handleContextLost));

      return () => {
        canvases.forEach((c) => c.removeEventListener("webglcontextlost", handleContextLost));
        instance.kill();
        sigmaRef.current = null;
        overlayRef.current = null;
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

    // Hot-swap theme colors & knowledge-graph insight rings without destroying WebGL or re-running ForceAtlas2
    useEffect(() => {
      graph.forEachNode((id, attrs) => {
        const nextTier = insightTierById?.[id] ?? resolveDefaultInsightTier();
        const border = insightBorderSpec(nextTier, dark);
        const nextColor = palette[attrs.modularityClass % 6];
        const nextMeta = buildConceptMetaText(attrs.sourceTag, nextTier, attrs.mentions, attrs.degree);
        if (attrs.insightTier !== nextTier) graph.setNodeAttribute(id, "insightTier", nextTier);
        if (attrs.color !== nextColor) graph.setNodeAttribute(id, "color", nextColor);
        if (attrs.surfaceColor !== surface) graph.setNodeAttribute(id, "surfaceColor", surface);
        if (attrs.borderColor !== border.borderColor) graph.setNodeAttribute(id, "borderColor", border.borderColor);
        if (attrs.borderSize !== border.borderSize) graph.setNodeAttribute(id, "borderSize", border.borderSize);
        if (attrs.statusDotColor !== border.dotColor) {
          graph.setNodeAttribute(id, "statusDotColor", border.dotColor);
        }
        if (attrs.metaText !== nextMeta) graph.setNodeAttribute(id, "metaText", nextMeta);
      });
      const renderer = sigmaRef.current;
      if (renderer) {
        renderer.setGraphState({ isDark: dark });
        renderer.refresh({ skipIndexation: true });
      }
    }, [graph, dark, palette, surface, insightTierById]);

    // Sync declarative GPU node/edge/graph state & overlay veil whenever focus, filter, search, ego, timelapse, or path changes
    useEffect(() => {
      const renderer = sigmaRef.current;
      const overlay = overlayRef.current;
      if (!renderer || !overlay) return;

      const needle = query.trim().toLowerCase();
      const hasPath = pathNodeIds.length > 0;
      const pathNodeSet = new Set(pathNodeIds);
      const pathEdgeSet = new Set(pathEdgeIds);
      const focusId = hoveredId || selectedId;

      const hasDomainFilter = domainFilter !== "all";
      const hasEdgeFilter = edgeKindFilter !== "all";
      const hasSearch = Boolean(needle);
      const hasTimelapse = timelapseVisibleIds !== null;
      const hasActiveSubgraph = Boolean(
        focusId || hasPath || hasDomainFilter || hasEdgeFilter || hasSearch || hasTimelapse,
      );

      if (hasTimelapse && timelapseVisibleIds) {
        graph.forEachNode((n) => {
          const visible = timelapseVisibleIds.has(n);
          renderer.setNodeState(n, {
            status: visible ? "active" : "normal",
            isHighlighted: Boolean(timelapseHighlightId && n === timelapseHighlightId && visible),
          });
        });
        graph.forEachEdge((edge, attrs, source, target) => {
          const edgeAllowed = !hasEdgeFilter || attrs.edgeKind === edgeKindFilter;
          const visible =
            edgeAllowed && timelapseVisibleIds.has(source) && timelapseVisibleIds.has(target);
          renderer.setEdgeState(edge, { status: visible ? "direct" : "normal" });
        });
      } else if (hasPath) {
        graph.forEachNode((n) => {
          const inPath = pathNodeSet.has(n);
          renderer.setNodeState(n, {
            status: inPath ? "active" : "normal",
            isHighlighted: inPath,
          });
        });
        graph.forEachEdge((edge, attrs, source, target) => {
          const inPath =
            attrs.linkIds.some((id) => pathEdgeSet.has(id)) ||
            (pathEdgeSet.size === 0 && pathNodeSet.has(source) && pathNodeSet.has(target));
          renderer.setEdgeState(edge, { status: inPath ? "path" : "normal" });
        });
      } else if (focusId && graph.hasNode(focusId)) {
        const hop1 = new Set<string>(graph.neighbors(focusId));
        const activeSet = new Set<string>([focusId, ...hop1]);
        if (egoDepth === 2) {
          for (const n1 of hop1) {
            for (const n2 of graph.neighbors(n1)) {
              activeSet.add(n2);
            }
          }
        }
        graph.forEachNode((n) => {
          const isActive = activeSet.has(n);
          renderer.setNodeState(n, {
            status: isActive ? "active" : "normal",
            isHighlighted: n === selectedId,
          });
        });
        graph.forEachEdge((edge, attrs, source, target) => {
          if (hasEdgeFilter && attrs.edgeKind !== edgeKindFilter) {
            renderer.setEdgeState(edge, { status: "normal" });
            return;
          }
          let status: EdgeStatus = "normal";
          if (source === focusId || target === focusId) {
            status = "direct";
          } else if (activeSet.has(source) && activeSet.has(target)) {
            status = "indirect";
          }
          renderer.setEdgeState(edge, { status });
        });
      } else if (hasDomainFilter || hasSearch || hasEdgeFilter) {
        const activeNodes = new Set<string>();
        const edgeNodes = new Set<string>();
        if (hasEdgeFilter) {
          graph.forEachEdge((_edge, attrs, source, target) => {
            if (attrs.edgeKind === edgeKindFilter) {
              edgeNodes.add(source);
              edgeNodes.add(target);
            }
          });
        }
        graph.forEachNode((n, attrs) => {
          const matchDom =
            !hasDomainFilter ||
            attrs.communityId === domainFilter ||
            attrs.domainId === domainFilter;
          const matchSearch =
            !hasSearch || (attrs.fullLabel || attrs.label).toLowerCase().includes(needle);
          const matchEdge = !hasEdgeFilter || edgeNodes.has(n);
          const isActive = matchDom && matchSearch && matchEdge;
          if (isActive) activeNodes.add(n);
          renderer.setNodeState(n, {
            status: isActive ? "active" : "normal",
            isHighlighted: hasSearch && isActive,
          });
        });
        graph.forEachEdge((edge, attrs, source, target) => {
          const edgeMatch = !hasEdgeFilter || attrs.edgeKind === edgeKindFilter;
          const bothActive = edgeMatch && activeNodes.has(source) && activeNodes.has(target);
          renderer.setEdgeState(edge, {
            status: bothActive ? (hasEdgeFilter ? "direct" : "indirect") : "normal",
          });
        });
      } else {
        graph.forEachNode((n) => {
          renderer.setNodeState(n, { status: "normal", isHighlighted: false });
        });
        graph.forEachEdge((edge) => {
          renderer.setEdgeState(edge, { status: "normal" });
        });
      }

      overlay.setColor(hasActiveSubgraph ? `${background}cc` : `${background}00`);
      renderer.setGraphState({ hasActiveSubgraph });
    }, [
      graph,
      graphSpan,
      hoveredId,
      selectedId,
      domainFilter,
      edgeKindFilter,
      egoDepth,
      timelapseVisibleIds,
      timelapseHighlightId,
      query,
      pathNodeIds,
      pathEdgeIds,
      background,
    ]);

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
        focus: (conceptId: string) => {
          const sigma = sigmaRef.current;
          if (!sigma) return;
          const pos = sigma.getNodeDisplayData(conceptId) as Coordinates | undefined;
          if (!pos) return;
          void sigma.getCamera().animate(
            { x: pos.x, y: pos.y, ratio: 0.36 },
            { duration: motionDuration(420) },
          );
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
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {communities
            .filter(
              (comm) =>
                !comm.isIsolatedGroup &&
                !comm.id.startsWith("louvain-micro-") &&
                comm.count >= 4,
            )
            .slice(0, 7)
            .map((comm) => (
            <span
              key={comm.id}
              data-cluster-wm={comm.id}
              className="reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium tracking-wide whitespace-nowrap transition-opacity duration-200"
              style={{
                opacity: 0,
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
              <i
                className="h-2 w-2 rotate-45 shrink-0"
                style={{ backgroundColor: comm.color }}
              />
              <span>{comm.label}</span>
            </span>
          ))}
        </div>
      </div>
    );
  },
);
