import type Graph from "graphology";
import type { ConceptLink } from "../../../types";

export type EdgeStatus = "normal" | "direct" | "indirect" | "path";
export type EdgeFilter = "all" | "directed" | "undirected";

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

/** Display parallel directed and symmetric relationships separately. Only
 * the layout projection collapses directions to a single neighbor vote. */
export function displayRelations(graph: Graph, links: readonly ConceptLink[]) {
  const directedGroups = new Map<string, Map<string, { directed: boolean; links: ConceptLink[] }>>();
  const undirectedGroups = new Map<string, Map<string, { directed: boolean; links: ConceptLink[] }>>();
  const result: Array<{ directed: boolean; links: ConceptLink[] }> = [];

  for (let i = 0; i < links.length; i += 1) {
    const link = links[i];
    const { from_concept: from, to_concept: to } = link;
    if (link.status === "rejected" || from === to || !graph.hasNode(from) || !graph.hasNode(to)) continue;
    const directed = isDirectedRelation(
      link.relation_type,
      link.directed == null ? undefined : Boolean(link.directed),
    );
    const a = !directed && from > to ? to : from;
    const b = !directed && from > to ? from : to;
    const outer = directed ? directedGroups : undirectedGroups;
    let inner = outer.get(a);
    if (!inner) {
      inner = new Map();
      outer.set(a, inner);
    }
    const existing = inner.get(b);
    if (existing) {
      existing.links.push(link);
    } else {
      const group = { directed, links: [link] };
      inner.set(b, group);
      result.push(group);
    }
  }
  return result;
}

/** displayRelations removes loops. Opposite or mixed directed/symmetric pairs
 * still need separate lanes, even when one of them is hidden at overview. */
export function needsCurvedEdges(graph: Graph): boolean {
  return graph.someEdge((_id, _attrs, from, to) => {
    if (graph.hasDirectedEdge(to, from)) return true;
    if (graph.outDegree(from) <= 1) return false;
    let count = 0;
    graph.forEachDirectedEdge(from, to, () => {
      count += 1;
    });
    return count > 1;
  });
}

/** A selection hides background edges. Detail edges already start hidden,
 * so only switch that buffer when its effective visibility actually changes. */
export function edgeVisibility(graph: Graph) {
  const background: string[] = [];
  const detail: string[] = [];
  graph.forEachEdge((id, attrs) => {
    (attrs.overview === false ? detail : background).push(id);
  });
  let shown = false;
  return {
    background,
    update(ratio: number, selected: boolean) {
      const visible = !selected && ratio < 0.42;
      if (shown === visible || !detail.length) return null;
      shown = visible;
      return { keys: detail, visible };
    },
  };
}

export interface GalaxySelection {
  nodes: Set<string>;
  highlighted: Set<string>;
  edges: Map<string, EdgeStatus>;
  active: boolean;
}

export function emptySelection(): GalaxySelection {
  return { nodes: new Set(), highlighted: new Set(), edges: new Map(), active: false };
}

export interface CanvasLabelProfile {
  tier: number;
  labelDensity: number;
  labelRenderedSizeThreshold: number;
}

export const SUPPRESSED_LABEL_PROFILE: CanvasLabelProfile = {
  tier: -2,
  labelDensity: 0.08,
  labelRenderedSizeThreshold: 10000,
};

/**
 * Determine whether automatic background labels should be suppressed so only
 * forced labels (focused selection) or region chips (dense overview) occupy
 * screen space. Keeping a single constant `{ labelDensity, labelRenderedSizeThreshold }`
 * avoids Sigma v4's full-graph `setSettings()` refresh on mount, drawer resize,
 * and selection zoom animations.
 */
export function shouldSuppressAutoLabels(input: {
  selectionMode: ReturnType<typeof selectionLabelMode>;
  dense: boolean;
  cameraRatio: number;
  hasRegionLabels: boolean;
}): boolean {
  return (
    input.selectionMode === "focused" ||
    (input.dense && input.cameraRatio >= 0.42 && input.hasRegionLabels)
  );
}

/**
 * Compute initial Sigma `settings` label profile before constructing `new Sigma(...)`
 * so the first `syncZoomLabelProfile(true)` on mount matches without scheduling a
 * redundant second 10k-node / 30k-edge refresh.
 */
export function initialCanvasLabelProfile(
  nodeCount: number,
  hasRegionLabels: boolean,
): CanvasLabelProfile {
  if (nodeCount <= 36) {
    return { tier: 0, labelDensity: 1.0, labelRenderedSizeThreshold: 0 };
  }
  if (nodeCount >= 240 && hasRegionLabels) {
    return SUPPRESSED_LABEL_PROFILE;
  }
  return { tier: -1, labelDensity: 0.08, labelRenderedSizeThreshold: 12 };
}

/** With a short selection, only the selected labels are forced on. The
 * renderer threshold hides automatic labels, so no global state pass is needed. */
export function selectionLabelMode(selection: GalaxySelection) {
  return !selection.active ? "idle" : selection.nodes.size <= 12 ? "focused" : "group";
}

export function labelStateDelta(prev: GalaxySelection, next: GalaxySelection, all: () => string[]) {
  const before = selectionLabelMode(prev);
  const after = selectionLabelMode(next);
  if (before === "group" || after === "group") {
    if (before === after) return [];
    // Clear any forced labels before entering group mode, or any global dim on exit.
    const changes = [{ keys: all(), dimmed: after === "group", fewActive: false }];
    if (after === "focused") changes.push({ keys: [...next.nodes], dimmed: false, fewActive: true });
    return changes;
  }
  const changes = [];
  if (before === "focused") {
    const removed = [...prev.nodes].filter((id) => !next.nodes.has(id));
    if (removed.length) changes.push({ keys: removed, dimmed: false, fewActive: false });
  }
  if (after === "focused") {
    const added = [...next.nodes].filter((id) => !prev.nodes.has(id));
    if (added.length) changes.push({ keys: added, dimmed: false, fewActive: true });
  }
  return changes;
}

// A local interaction must not walk the global edge collection. Graphology
// already indexes both directions, so no second copy of the graph is needed.
export function neighborhood(
  graph: Graph, focus: string, depth: 1 | 2, edgeKind: EdgeFilter, selected: string | null,
): GalaxySelection {
  const next = emptySelection();
  if (!graph.hasNode(focus)) return next;
  next.active = true;
  next.nodes.add(focus);
  if (focus === selected) next.highlighted.add(focus);
  const allowed = (kind: string) => edgeKind === "all" || edgeKind === kind;
  const expand = (node: string) => {
    graph.forEachEdge(node, (_edge, attrs, from, to) => {
      if (allowed(attrs.edgeKind)) next.nodes.add(from === node ? to : from);
    });
  };
  expand(focus);
  if (depth === 2) {
    for (const neighbor of [...next.nodes]) if (neighbor !== focus) expand(neighbor);
  }
  for (const node of next.nodes) {
    graph.forEachEdge(node, (edge, attrs, from, to) => {
      if (from !== node || !allowed(attrs.edgeKind) || !next.nodes.has(to)) return;
      next.edges.set(edge, from === focus || to === focus ? "direct" : "indirect");
    });
  }
  return next;
}

export function pathSelection(graph: Graph, nodes: string[], links: string[]): GalaxySelection {
  const next = emptySelection();
  next.nodes = new Set(nodes.filter((id) => graph.hasNode(id)));
  next.highlighted = next.nodes;
  next.active = next.nodes.size > 0;
  const paths = new Set(links);
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1], b = nodes[i];
    if (!next.nodes.has(a) || !next.nodes.has(b)) continue;
    // Traverse the pair in both directions, even for a reverse path step.
    graph.forEachEdge(a, b, (edge, attrs) => {
      if (!paths.size || attrs.linkIds.some((id: string) => paths.has(id))) next.edges.set(edge, "path");
    });
  }
  return next;
}

/** Fit an actual neighborhood or path, including long cross-region edges.
 * Normalized Sigma coordinates use the shorter dimension of the viewport. */
export function frameNodes(
  ids: Iterable<string>, position: (id: string) => { x: number; y: number } | undefined,
  minRatio: number,
) {
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
  for (const id of ids) {
    const pos = position(id);
    if (!pos) continue;
    left = Math.min(pos.x, left);
    right = Math.max(pos.x, right);
    top = Math.max(pos.y, top);
    bottom = Math.min(pos.y, bottom);
  }
  if (!Number.isFinite(left)) return null;
  return {
    x: (left + right) / 2, y: (top + bottom) / 2,
    ratio: Math.max(minRatio, Math.max(right - left, top - bottom) * 1.24),
  };
}

interface SelectionTarget {
  setNodeState: (id: string, state: { status: "active" | "normal"; isHighlighted: boolean }) => void;
  setEdgeState: (id: string, state: { status: EdgeStatus }) => void;
}

export function applySelectionDelta(target: SelectionTarget, prev: GalaxySelection, next: GalaxySelection) {
  for (const id of prev.nodes) {
    if (!next.nodes.has(id)) target.setNodeState(id, { status: "normal", isHighlighted: false });
  }
  for (const id of next.nodes) {
    const highlighted = next.highlighted.has(id);
    if (!prev.nodes.has(id) || prev.highlighted.has(id) !== highlighted) {
      target.setNodeState(id, { status: "active", isHighlighted: highlighted });
    }
  }
  for (const id of prev.edges.keys()) {
    if (!next.edges.has(id)) target.setEdgeState(id, { status: "normal" });
  }
  for (const [id, status] of next.edges) {
    if (prev.edges.get(id) !== status) target.setEdgeState(id, { status });
  }
}

/** Accumulate only the current frame's additions/removals, including reverse scrubs. */
export function replaySelection(
  graph: Graph, previous: GalaxySelection | null, visible: Set<string>,
  highlight: string | null, edgeKind: EdgeFilter,
): GalaxySelection {
  const next = emptySelection();
  next.active = true;
  next.nodes = visible;
  if (highlight && visible.has(highlight)) next.highlighted.add(highlight);
  if (previous) {
    next.edges = new Map(previous.edges);
    for (const node of previous.nodes) {
      if (!visible.has(node)) graph.forEachEdge(node, (id) => next.edges.delete(id));
    }
  }
  for (const node of visible) {
    if (previous?.nodes.has(node) || !graph.hasNode(node)) continue;
    graph.forEachEdge(node, (id, attrs, from, to) => {
      if ((edgeKind === "all" || attrs.edgeKind === edgeKind) && visible.has(from) && visible.has(to)) {
        next.edges.set(id, "direct");
      }
    });
  }
  return next;
}

/** Limit the overview to real incident edges. Give each core up to four
 * neighbors and reserve one slot for a bridge if there is one. A star with
 * ten thousand spokes must not dominate the entire viewport. */
export function overviewEdges(graph: Graph, cores: Set<string>): Set<string> {
  const result = new Set<string>();
  for (const id of cores) {
    const region = graph.getNodeAttribute(id, "communityId");
    const candidates = new Map<string, { edge: string; rank: number; bridge: boolean }>();
    graph.forEachEdge(id, (edge, attrs, from, to) => {
      const other = from === id ? to : from;
      const node = graph.getNodeAttributes(other);
      const rank = node.rank + (attrs.confirmed ? 0 : graph.order);
      const previous = candidates.get(other);
      if (!previous || rank < previous.rank || (rank === previous.rank && edge < previous.edge)) {
        candidates.set(other, { edge, rank, bridge: region !== node.communityId });
      }
    });
    const best = [...candidates.values()].sort((a, b) => a.rank - b.rank);
    const bridge = best.find((item) => item.bridge);
    if (bridge) result.add(bridge.edge);
    let remaining = bridge ? 3 : 4;
    for (const item of best) {
      if (item === bridge) continue;
      result.add(item.edge);
      if (!--remaining) break;
    }
  }
  return result;
}
