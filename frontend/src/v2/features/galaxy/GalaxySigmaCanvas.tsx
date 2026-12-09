import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import Graph from "graphology";
import louvain from "graphology-communities-louvain";
import forceAtlas2 from "graphology-layout-forceatlas2";
import Sigma, { DEPTHLESS_STYLES } from "sigma";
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
import { masteryLabel, relationTypeLabel } from "../../lib/format";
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
  source: "domain" | "louvain";
}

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

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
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

function resolveZoomLabelLimit(nodeCount: number, cameraRatio: number): number {
  if (nodeCount <= 28) return Number.POSITIVE_INFINITY;
  if (cameraRatio >= 1.0) return Math.min(10, Math.max(4, Math.ceil(nodeCount * 0.04)));
  if (cameraRatio >= 0.65) return 22;
  if (cameraRatio >= 0.40) return 55;
  if (cameraRatio >= 0.24) return 130;
  return Number.POSITIVE_INFINITY;
}

type NodeStatus = "normal" | "active";
type EdgeStatus = "normal" | "direct" | "indirect" | "path";
type MasteryTier = "needs_review" | "mastered" | "learning" | "unseen";

function classifyMastery(mastery?: Concept["mastery"]): MasteryTier {
  const level = mastery?.mastery;
  if (level === "weak" || level === "forgotten") return "needs_review";
  if (level === "stable" || level === "strong") return "mastered";
  if (level === "new" || level === "learning" || level === "medium") return "learning";
  if (typeof mastery?.retrievability === "number" && Number.isFinite(mastery.retrievability)) {
    if (mastery.retrievability < 0.5) return "needs_review";
    if (mastery.retrievability >= 0.8) return "mastered";
    return "learning";
  }
  return "unseen";
}

function masteryBorderSpec(
  tier: MasteryTier,
  dark: boolean,
  surface: string,
): { borderColor: string; borderSize: number; dotColor: string } {
  switch (tier) {
    case "needs_review":
      return {
        borderColor: dark ? "#fbbf24" : "#d97706",
        borderSize: 0.19,
        dotColor: dark ? "#fbbf24" : "#d97706",
      };
    case "mastered":
      return {
        borderColor: dark ? "#34d399" : "#16794c",
        borderSize: 0.14,
        dotColor: dark ? "#34d399" : "#16794c",
      };
    case "learning":
      return {
        borderColor: surface,
        borderSize: 0.08,
        dotColor: dark ? "#60a5fa" : "#1e56a0",
      };
    case "unseen":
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
  metaText: string;
  modularityClass: number;
  communityId: string;
  domainId: string;
  degree: number;
  mentions: number;
  masteryTier: MasteryTier;
  color: string;
  surfaceColor: string;
  masteryDotColor: string;
  borderColor: string;
  borderSize: number;
}

interface EdgeAttrs {
  edgeKind: "directed" | "undirected";
  relationType: string;
  label: string;
  linkId: string;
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
      setGraphState: (state: Partial<{ hasActiveSubgraph: boolean; labelLimit: number; isDark: boolean }>) => void;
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

    // Build Graphology graph + Louvain / domain modularityClass + ForceAtlas2 physics layout.
    // Depends ONLY on [data] so toggling dark/light theme never re-runs ForceAtlas2 or destroys WebGL.
    const { graph, rawCommunities, minScore, maxScore, graphSpan } = useMemo(() => {
      const g = new Graph<NodeAttrs, EdgeAttrs>({ type: "directed", multi: false });
      const concepts = data.concepts;
      const links = data.links;
      const domains = data.domains;

      const assignedDomains = new Set(
        concepts.map((c) => c.domain_id).filter((d): d is string => Boolean(d)),
      );
      const useBackendDomains = domains.length >= 2 && assignedDomains.size >= 2;

      const domainIndexMap = new Map<string, number>();
      const domainNameMap = new Map<string, string>();
      domains.forEach((d, idx) => {
        domainIndexMap.set(d.id, idx % 6);
        domainNameMap.set(d.id, d.name);
      });

      const initialDark = darkRef.current;
      const initialPalette = initialDark ? DARK_NODES_PALETTE : LIGHT_NODES_PALETTE;
      const initialSurface = initialDark ? "#1b1d23" : "#ffffff";

      // Deterministic golden-spiral seed positions
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      concepts.forEach((c, idx) => {
        const radius = 12 + Math.sqrt(idx + 1) * 18;
        const theta = idx * goldenAngle + hashSeed(c.id) * 0.45;
        const domName = c.domain_id ? domainNameMap.get(c.domain_id) : undefined;
        const tier = classifyMastery(c.mastery);
        const border = masteryBorderSpec(tier, initialDark, initialSurface);
        const hasRealMastery =
          Boolean(c.mastery?.mastery && c.mastery.mastery !== "unseen") ||
          (typeof c.mastery?.retrievability === "number" && Number.isFinite(c.mastery.retrievability)) ||
          Boolean(c.mastery?.review_count && c.mastery.review_count > 0);
        const retPct =
          typeof c.mastery?.retrievability === "number" && Number.isFinite(c.mastery.retrievability)
            ? Math.round(Math.max(0, Math.min(1, c.mastery.retrievability)) * 100)
            : null;
        const masteryText = hasRealMastery
          ? retPct != null
            ? `${masteryLabel(c.mastery?.mastery)} ${retPct}%`
            : masteryLabel(c.mastery?.mastery)
          : "已收录";
        const metaParts = [domName, masteryText, `${c.mention_count ?? 1} 次提及`].filter(Boolean);

        g.addNode(c.id, {
          x: Math.cos(theta) * radius,
          y: Math.sin(theta) * radius,
          score: 1,
          rank: idx,
          label: truncateGalaxyLabel(c.canonical_label, 18),
          fullLabel: c.canonical_label,
          metaText: metaParts.join(" · "),
          modularityClass: 0,
          communityId: c.domain_id || "unassigned",
          domainId: c.domain_id || "unassigned",
          degree: 0,
          mentions: c.mention_count ?? 1,
          masteryTier: tier,
          color: initialPalette[0],
          surfaceColor: initialSurface,
          masteryDotColor: border.dotColor,
          borderColor: border.borderColor,
          borderSize: border.borderSize,
        });
      });

      // Add deduplicated edges
      const edgePairs = new Set<string>();
      for (const l of links) {
        if (!g.hasNode(l.from_concept) || !g.hasNode(l.to_concept)) continue;
        if (l.from_concept === l.to_concept) continue;
        const pairKey = `${l.from_concept}__${l.to_concept}`;
        if (edgePairs.has(pairKey)) continue;
        edgePairs.add(pairKey);
        const directed = isDirectedRelation(
          l.relation_type,
          l.directed == null ? undefined : Boolean(l.directed),
        );
        g.addEdgeWithKey(l.id, l.from_concept, l.to_concept, {
          edgeKind: directed ? "directed" : "undirected",
          relationType: l.relation_type || "related",
          label: relationTypeLabel(l.relation_type || "related"),
          linkId: l.id,
        });
      }

      // Assign communities (backend domains or Louvain modularity detection)
      const communitySeeds: Array<{
        id: string;
        label: string;
        paletteIdx: number;
        count: number;
        source: "domain" | "louvain";
      }> = [];
      if (useBackendDomains) {
        const counts = new Map<string, number>();
        g.forEachNode((id, attrs) => {
          const domId = attrs.domainId;
          const modIdx = domainIndexMap.get(domId) ?? 5;
          g.setNodeAttribute(id, "communityId", domId);
          g.setNodeAttribute(id, "modularityClass", modIdx);
          g.setNodeAttribute(id, "color", initialPalette[modIdx % 6]);
          counts.set(domId, (counts.get(domId) ?? 0) + 1);
        });
        domains.forEach((d, idx) => {
          const count = counts.get(d.id) ?? 0;
          if (count > 0) {
            communitySeeds.push({
              id: d.id,
              label: d.name,
              paletteIdx: idx % 6,
              count,
              source: "domain",
            });
          }
        });
        const unassignedCount = counts.get("unassigned") ?? 0;
        if (unassignedCount > 0) {
          communitySeeds.push({
            id: "unassigned",
            label: "未归类概念",
            paletteIdx: 5,
            count: unassignedCount,
            source: "domain",
          });
        }
      } else if (g.order > 0) {
        let communityMap: Record<string, number> = {};
        if (g.size > 0) {
          try {
            communityMap = louvain(g, { resolution: 1.05 });
          } catch {
            communityMap = {};
          }
        }
        const counts = new Map<string, number>();
        const topLabelByCluster = new Map<string, { label: string; score: number }>();

        g.forEachNode((id, attrs) => {
          const clusterIdx = communityMap[id] ?? 0;
          const cid = `louvain-${clusterIdx}`;
          const modIdx = clusterIdx % 6;
          g.setNodeAttribute(id, "communityId", cid);
          g.setNodeAttribute(id, "modularityClass", modIdx);
          g.setNodeAttribute(id, "color", initialPalette[modIdx]);
          counts.set(cid, (counts.get(cid) ?? 0) + 1);

          const score = g.degree(id) * 2 + attrs.mentions;
          const prev = topLabelByCluster.get(cid);
          if (!prev || score > prev.score) {
            topLabelByCluster.set(cid, { label: attrs.label, score });
          }
        });

        const sortedClusters = [...counts.entries()].sort((a, b) => b[1] - a[1]);
        sortedClusters.forEach(([cid, count], idx) => {
          const clusterNum = Number.parseInt(cid.replace("louvain-", ""), 10) || idx;
          const anchor = topLabelByCluster.get(cid)?.label;
          communitySeeds.push({
            id: cid,
            label: anchor ? `${anchor} 社区` : `社区 ${idx + 1}`,
            paletteIdx: clusterNum % 6,
            count,
            source: "louvain",
          });
        });
      }

      // Seed nodes around community centers before ForceAtlas2 for organic Gephi-like islands
      const clusterIndexMap = new Map<string, number>();
      communitySeeds.forEach((c, idx) => clusterIndexMap.set(c.id, idx));
      const clusterTotal = Math.max(1, communitySeeds.length);

      g.forEachNode((id, attrs) => {
        const cIdx = clusterIndexMap.get(attrs.communityId) ?? 0;
        const angle = (cIdx / clusterTotal) * Math.PI * 2;
        const orbit = clusterTotal > 1 ? 42 : 0;
        const cx = Math.cos(angle) * orbit;
        const cy = Math.sin(angle) * orbit;
        const spread = 12 + hashSeed(id + "r") * 26;
        const jitterA = hashSeed(id + "a") * Math.PI * 2;
        g.setNodeAttribute(id, "x", cx + Math.cos(jitterA) * spread);
        g.setNodeAttribute(id, "y", cy + Math.sin(jitterA) * spread);
      });

      // Compute importance score (degree + log mentions) for jewel sizing
      let sMin = Infinity;
      let sMax = -Infinity;
      g.forEachNode((id, attrs) => {
        const deg = g.degree(id);
        const sc = deg * 1.4 + Math.log1p(Math.max(0, attrs.mentions)) * 2.0;
        g.setNodeAttribute(id, "degree", deg);
        g.setNodeAttribute(id, "score", sc);
        if (sc < sMin) sMin = sc;
        if (sc > sMax) sMax = sc;
      });
      if (!Number.isFinite(sMin)) sMin = 0;
      if (!Number.isFinite(sMax) || sMax <= sMin) sMax = sMin + 1;

      // Rank nodes by structural centrality so progressive zoom LOD reveals hubs first.
      const rankedNodeIds = g.nodes().sort((a, b) => {
        const na = g.getNodeAttributes(a);
        const nb = g.getNodeAttributes(b);
        if (nb.score !== na.score) return nb.score - na.score;
        if (nb.degree !== na.degree) return nb.degree - na.degree;
        if (nb.mentions !== na.mentions) return nb.mentions - na.mentions;
        return a.localeCompare(b);
      });
      rankedNodeIds.forEach((id, rank) => {
        g.setNodeAttribute(id, "rank", rank);
      });

      // Run ForceAtlas2 physics layout (calibrated for small connected constellations & large graphs)
      if (g.order >= 2) {
        const isSmall = g.order <= 40;
        const iterations = g.order > 500 ? 80 : isSmall ? 180 : 140;
        forceAtlas2.assign(g, {
          iterations,
          settings: {
            gravity: isSmall ? 1.8 : 1.0,
            scalingRatio: isSmall ? 5.5 : g.order > 100 ? 14 : 9.5,
            barnesHutOptimize: g.order > 160,
            strongGravityMode: isSmall,
            slowDown: 1.4,
            adjustSizes: isSmall,
            outboundAttractionDistribution: true,
          },
        });
      }

      // Compute final graph spatial span for world-relative itemSizesReference: "positions"
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      g.forEachNode((_id, attrs) => {
        if (attrs.x < minX) minX = attrs.x;
        if (attrs.x > maxX) maxX = attrs.x;
        if (attrs.y < minY) minY = attrs.y;
        if (attrs.y > maxY) maxY = attrs.y;
      });
      const span =
        Number.isFinite(minX) && Number.isFinite(maxX)
          ? Math.max(20, maxX - minX, maxY - minY)
          : 100;

      return {
        graph: g,
        rawCommunities: communitySeeds,
        minScore: sMin,
        maxScore: sMax,
        graphSpan: span,
      };
    }, [data]);

    const { communities, conceptCommunityMap } = useMemo(() => {
      const summaries: CommunitySummary[] = rawCommunities.map((c) => ({
        id: c.id,
        label: c.label,
        color: palette[c.paletteIdx % 6],
        count: c.count,
        source: c.source,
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
      if (!container) return;

      setWebglError(null);

      // Measure canvas context for SVG label attachment width calculation
      const measureCanvas = document.createElement("canvas");
      const measureCtx = measureCanvas.getContext("2d");

      function drawConceptMeta({ attributes }: LabelAttachmentContext): LabelAttachmentContent | null {
        const meta = String(attributes.metaText || "").trim();
        if (!meta) return null;
        const activeTextColor = textColorRef.current;
        const dotColor =
          typeof attributes.masteryDotColor === "string" && attributes.masteryDotColor
            ? attributes.masteryDotColor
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
            labelLimit: resolveZoomLabelLimit(graph.order, 1),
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
                when: (attributes, { status, isHovered, isHighlighted }, { hasActiveSubgraph, labelLimit }) =>
                  !isHovered &&
                  !isHighlighted &&
                  !(hasActiveSubgraph && status === "active") &&
                  typeof attributes.rank === "number" &&
                  attributes.rank >= labelLimit,
                then: {
                  labelVisibility: "hidden",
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
            labelDensity: 0.16,
            labelGridCellSize: 160,
            labelRenderedSizeThreshold: graph.order > 100 ? 7 : 5,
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

      // Sync progressive zoom-tier label budget on camera updates (only triggers on tier transitions).
      let lastLabelLimit = resolveZoomLabelLimit(graph.order, instance.getCamera().getState().ratio);
      const syncZoomLabelLimit = () => {
        const ratio = instance.getCamera().getState().ratio;
        const nextLimit = resolveZoomLabelLimit(graph.order, ratio);
        if (nextLimit !== lastLabelLimit) {
          lastLabelLimit = nextLimit;
          instance.setGraphState({ labelLimit: nextLimit });
        }
      };

      // Sync lightweight cluster watermark labels on every frame (0 React re-renders!)
      const syncClusterWatermarks = () => {
        const host = clusterOverlayRef.current;
        if (!host) return;
        const ratio = instance.getCamera().getState().ratio;
        const visibleFilter = timelapseVisibleIdsRef.current;
        const nodesByCluster = new Map<string, Array<{ x: number; y: number }>>();
        graph.forEachNode((id, attrs) => {
          if (visibleFilter && !visibleFilter.has(id)) return;
          const disp = instance.getNodeDisplayData(id);
          if (!disp) return;
          const list = nodesByCluster.get(attrs.communityId) ?? [];
          list.push({ x: disp.x, y: disp.y });
          nodesByCluster.set(attrs.communityId, list);
        });
        const labels = host.querySelectorAll<HTMLElement>("[data-cluster-wm]");
        labels.forEach((el) => {
          const cid = el.dataset.clusterWm || "";
          const pts = nodesByCluster.get(cid);
          if (!pts || pts.length < 2 || ratio < 0.42) {
            el.style.opacity = "0";
            return;
          }
          let sumX = 0;
          let maxY = -Infinity;
          for (const p of pts) {
            sumX += p.x;
            if (p.y > maxY) maxY = p.y;
          }
          const vp = instance.graphToViewport({ x: sumX / pts.length, y: maxY });
          el.style.transform = `translate3d(${Math.round(vp.x)}px, ${Math.round(vp.y - 26)}px, 0) translate(-50%, -100%)`;
          el.style.opacity = ratio < 0.6 ? "0.48" : "0.84";
        });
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

      instance.on("clickNode", handleClickNode);
      instance.on("clickStage", handleClickStage);
      instance.on("enterNode", handleEnterNode);
      instance.on("leaveNode", handleLeaveNode);
      instance.on("afterRender", syncClusterWatermarks);
      instance.getCamera().on("updated", syncZoomLabelLimit);
      syncZoomLabelLimit();
      syncClusterWatermarks();

      const canvases = container.querySelectorAll("canvas");
      canvases.forEach((c) => c.addEventListener("webglcontextlost", handleContextLost));

      return () => {
        canvases.forEach((c) => c.removeEventListener("webglcontextlost", handleContextLost));
        instance.kill();
        sigmaRef.current = null;
        overlayRef.current = null;
      };
    }, [graph, minScore, maxScore, graphSpan, conceptMap]);

    // Hot-swap theme colors on existing nodes & renderer without destroying WebGL or re-running ForceAtlas2
    useEffect(() => {
      graph.forEachNode((id, attrs) => {
        const border = masteryBorderSpec(attrs.masteryTier, dark, surface);
        const nextColor = palette[attrs.modularityClass % 6];
        if (attrs.color !== nextColor) graph.setNodeAttribute(id, "color", nextColor);
        if (attrs.surfaceColor !== surface) graph.setNodeAttribute(id, "surfaceColor", surface);
        if (attrs.borderColor !== border.borderColor) graph.setNodeAttribute(id, "borderColor", border.borderColor);
        if (attrs.borderSize !== border.borderSize) graph.setNodeAttribute(id, "borderSize", border.borderSize);
        if (attrs.masteryDotColor !== border.dotColor) {
          graph.setNodeAttribute(id, "masteryDotColor", border.dotColor);
        }
      });
      const renderer = sigmaRef.current;
      if (renderer) {
        renderer.setGraphState({ isDark: dark });
        renderer.refresh({ skipIndexation: true });
      }
    }, [graph, dark, palette, surface]);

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
            pathEdgeSet.has(attrs.linkId) ||
            (pathNodeSet.has(source) && pathNodeSet.has(target));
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
          ref={clusterOverlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {communities.slice(0, 10).map((comm) => (
            <span
              key={comm.id}
              data-cluster-wm={comm.id}
              className="reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200"
              style={{
                opacity: 0,
                backgroundColor: dark ? "rgba(27, 29, 35, 0.72)" : "rgba(245, 244, 240, 0.78)",
                color: dark ? "#d8cfc0" : "#564c40",
                border: `1px solid ${comm.color}38`,
              }}
            >
              <i
                className="h-1.5 w-1.5 rotate-45 shrink-0"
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
