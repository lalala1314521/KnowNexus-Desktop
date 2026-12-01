import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import ELK from "elkjs/lib/elk.bundled.js";
import {
  Bookmark,
  BookOpen,
  Cog,
  Compass,
  FolderKanban,
  Plus,
  RotateCcw,
  Sigma,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
} from "lucide-react";
import type { GraphNode } from "../../../types";
import { nodeTypeLabel, relationTypeLabel } from "../../lib/format";
import {
  CLUE_EDGE_PRESETS,
  EMPTY_BOARD_OVERLAY,
  useBoardStore,
  type BoardCustomEdge,
} from "../../stores/boardStore";
import { useUiStore } from "../../stores/uiStore";
import "../../styles/knowledge.css";

export type NormalizedEdge = {
  id: string;
  from: string;
  to: string;
  relationType: string;
  directed: boolean;
  status: "pending" | "confirmed" | "rejected" | "unmarked";
  reviewable: boolean;
  evidence: Array<{ quote: string; start?: number | null; end?: number | null }>;
  auditReason?: string;
};

type NodeSemanticKind =
  | "question"
  | "conclusion"
  | "method"
  | "case"
  | "formula"
  | "concept"
  | "source";

type NodeVisualSpec = {
  kind: NodeSemanticKind;
  width: number;
  height: number;
  accent: string;
  softBg: string;
  cardBg: string;
  borderColor: string;
  borderRadius: number;
  accentBar: "left" | "top" | "dashed";
  label: string;
};

const elk = new ELK();

function classifyNodeType(nodeType?: string | null): NodeSemanticKind {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "question") return "question";
  if (t === "conclusion") return "conclusion";
  if (t === "method" || t === "mechanism") return "method";
  if (t === "case" || t === "example" || t === "evidence") return "case";
  if (t === "formula") return "formula";
  if (t === "source") return "source";
  return "concept";
}

function semanticDisplayLabel(nodeType?: string | null): string {
  const t = (nodeType || "").trim().toLowerCase();
  if (t === "mechanism") return "机制";
  if (t === "evidence") return "证据";
  if (t === "example") return "示例";
  return nodeTypeLabel(nodeType);
}

function getNodeVisualSpec(nodeType: string | null | undefined, isDark: boolean): NodeVisualSpec {
  const kind = classifyNodeType(nodeType);
  const label = semanticDisplayLabel(nodeType);

  switch (kind) {
    case "question":
      return {
        kind,
        width: 248,
        height: 94,
        accent: "#c2622d",
        softBg: "var(--warm-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(245, 158, 11, 0.34)" : "rgba(194, 98, 45, 0.22)",
        borderRadius: 14,
        accentBar: "left",
        label,
      };
    case "conclusion":
      return {
        kind,
        width: 240,
        height: 90,
        accent: "#d97706",
        softBg: "var(--warn-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(251, 191, 36, 0.3)" : "rgba(217, 119, 6, 0.22)",
        borderRadius: 14,
        accentBar: "top",
        label,
      };
    case "method":
      return {
        kind,
        width: 230,
        height: 86,
        accent: "var(--accent)",
        softBg: "var(--accent-soft)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(96, 165, 250, 0.3)" : "rgba(30, 86, 160, 0.2)",
        borderRadius: 12,
        accentBar: "left",
        label,
      };
    case "case":
      return {
        kind,
        width: 222,
        height: 86,
        accent: isDark ? "#c4b5fd" : "#7c3aed",
        softBg: isDark ? "rgba(167, 139, 250, 0.16)" : "rgba(124, 58, 237, 0.08)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(167, 139, 250, 0.28)" : "rgba(124, 58, 237, 0.2)",
        borderRadius: 12,
        accentBar: "left",
        label,
      };
    case "formula":
      return {
        kind,
        width: 232,
        height: 86,
        accent: isDark ? "#38bdf8" : "#0284c7",
        softBg: isDark ? "rgba(56, 189, 248, 0.16)" : "rgba(2, 132, 199, 0.08)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(56, 189, 248, 0.42)" : "rgba(2, 132, 199, 0.34)",
        borderRadius: 12,
        accentBar: "dashed",
        label,
      };
    case "source":
      return {
        kind,
        width: 220,
        height: 84,
        accent: "var(--ink-secondary)",
        softBg: "var(--bg-subtle)",
        cardBg: "var(--bg-surface)",
        borderColor: "var(--border-strong)",
        borderRadius: 12,
        accentBar: "top",
        label,
      };
    case "concept":
    default:
      return {
        kind: "concept",
        width: 224,
        height: 86,
        accent: isDark ? "#34d399" : "#0f766e",
        softBg: isDark ? "rgba(52, 211, 153, 0.14)" : "rgba(15, 118, 110, 0.09)",
        cardBg: "var(--bg-surface)",
        borderColor: isDark ? "rgba(52, 211, 153, 0.26)" : "rgba(15, 118, 110, 0.2)",
        borderRadius: 14,
        accentBar: "top",
        label,
      };
  }
}

function renderNodeIcon(kind: NodeSemanticKind): ReactNode {
  switch (kind) {
    case "question":
      return <Compass className="h-3 w-3 shrink-0" />;
    case "conclusion":
      return <Sparkles className="h-3 w-3 shrink-0" />;
    case "method":
      return <Cog className="h-3 w-3 shrink-0" />;
    case "case":
      return <Bookmark className="h-3 w-3 shrink-0" />;
    case "formula":
      return <Sigma className="h-3 w-3 shrink-0" />;
    case "source":
      return <BookOpen className="h-3 w-3 shrink-0" />;
    case "concept":
    default:
      return <Tag className="h-3 w-3 shrink-0" />;
  }
}

function buildNodeCardStyle(
  spec: NodeVisualSpec,
  isSelected: boolean,
  isEndpointOfSelectedEdge: boolean,
  isDimmed: boolean,
  isDark: boolean,
): CSSProperties {
  const highlighted = isSelected || isEndpointOfSelectedEdge;
  const sideStroke = highlighted ? "2px solid var(--accent)" : `1px solid ${spec.borderColor}`;
  let borderTop = sideStroke;
  let borderRight = sideStroke;
  let borderBottom = sideStroke;
  let borderLeft = sideStroke;

  if (spec.accentBar === "dashed") {
    const dashed = highlighted ? "2px dashed var(--accent)" : `1.5px dashed ${spec.borderColor}`;
    borderTop = dashed;
    borderRight = dashed;
    borderBottom = dashed;
    borderLeft = dashed;
  } else if (spec.accentBar === "left") {
    borderLeft = highlighted ? "4px solid var(--accent)" : `4px solid ${spec.accent}`;
  } else {
    borderTop = highlighted ? "3px solid var(--accent)" : `3px solid ${spec.accent}`;
  }

  return {
    width: spec.width,
    minHeight: spec.height,
    padding: "10px 12px 11px",
    borderRadius: `${spec.borderRadius}px`,
    background: spec.cardBg,
    borderTop,
    borderRight,
    borderBottom,
    borderLeft,
    boxShadow: highlighted
      ? "0 0 0 3px var(--accent-soft), 0 10px 24px rgba(15, 23, 42, 0.12)"
      : isDark
        ? "0 4px 14px rgba(0, 0, 0, 0.38)"
        : "0 2px 10px rgba(15, 23, 42, 0.05)",
    opacity: isDimmed ? 0.28 : 1,
    transition: "opacity 180ms ease, box-shadow 180ms ease",
  };
}

export function RelationGraphCanvas({
  graphId,
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onSelectEdge,
  onRequestAddNode,
}: {
  graphId: string;
  nodes: GraphNode[];
  edges: NormalizedEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onRequestAddNode?: () => void;
}) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const pushToast = useUiStore((s) => s.pushToast);
  const isDark = resolvedTheme === "dark";

  const overlay = useBoardStore((s) => s.byGraph[graphId] ?? EMPTY_BOARD_OVERLAY);
  const setNodePosition = useBoardStore((s) => s.setNodePosition);
  const resetNodePositions = useBoardStore((s) => s.resetNodePositions);
  const addStage = useBoardStore((s) => s.addStage);
  const moveStage = useBoardStore((s) => s.moveStage);
  const removeStage = useBoardStore((s) => s.removeStage);
  const addCustomEdge = useBoardStore((s) => s.addCustomEdge);
  const removeCustomEdge = useBoardStore((s) => s.removeCustomEdge);
  const addPinnedNote = useBoardStore((s) => s.addPinnedNote);
  const movePinnedNote = useBoardStore((s) => s.movePinnedNote);
  const removePinnedNote = useBoardStore((s) => s.removePinnedNote);

  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [liveDragPositions, setLiveDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [layoutReady, setLayoutReady] = useState(false);
  const [cluePresetIdx, setCluePresetIdx] = useState(0);
  const [selectedCustomEdge, setSelectedCustomEdge] = useState<BoardCustomEdge | null>(null);
  const laidOutGraphIdRef = useRef<string | null>(null);

  useEffect(() => {
    setSelectedCustomEdge(null);
    setLiveDragPositions({});
  }, [graphId]);

  const activeCluePreset = CLUE_EDGE_PRESETS[cluePresetIdx] ?? CLUE_EDGE_PRESETS[0];

  const selectedEdgeObj = useMemo(
    () => (selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) ?? null : null),
    [edges, selectedEdgeId],
  );

  const focusNodeIds = useMemo(() => {
    if (selectedNodeId) {
      const set = new Set<string>([selectedNodeId]);
      for (const e of edges) {
        if (e.from === selectedNodeId) set.add(e.to);
        if (e.to === selectedNodeId) set.add(e.from);
      }
      for (const ce of overlay.customEdges) {
        if (ce.from === selectedNodeId) set.add(ce.to);
        if (ce.to === selectedNodeId) set.add(ce.from);
      }
      return set;
    }
    if (selectedEdgeObj) return new Set<string>([selectedEdgeObj.from, selectedEdgeObj.to]);
    return null;
  }, [edges, overlay.customEdges, selectedNodeId, selectedEdgeObj]);

  useEffect(() => {
    let alive = true;
    const isGraphSwitch = laidOutGraphIdRef.current !== graphId;
    if (nodes.length === 0) {
      setPositions(new Map());
      laidOutGraphIdRef.current = graphId;
      setLayoutReady(true);
      return () => {
        alive = false;
      };
    }

    if (isGraphSwitch) {
      setLayoutReady(false);
    }
    const nodeIds = new Set(nodes.map((n) => n.id));
    const validEdges = edges.filter(
      (e) => nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to,
    );

    const graph = {
      id: "root",
      layoutOptions: {
        "elk.algorithm": validEdges.length > 0 ? "layered" : "rectpacking",
        "elk.direction": "DOWN",
        "elk.spacing.nodeNode": "48",
        "elk.layered.spacing.nodeNodeBetweenLayers": "80",
        "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      },
      children: nodes.map((n) => {
        const spec = getNodeVisualSpec(n.node_type, false);
        return { id: n.id, width: spec.width, height: spec.height };
      }),
      edges: validEdges.map((e) => ({ id: e.id, sources: [e.from], targets: [e.to] })),
    };

    void elk
      .layout(graph)
      .then((layout) => {
        if (!alive) return;
        const next = new Map<string, { x: number; y: number }>();
        for (const child of layout.children ?? []) {
          next.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
        }
        setPositions(next);
        laidOutGraphIdRef.current = graphId;
        setLayoutReady(true);
      })
      .catch(() => {
        if (!alive) return;
        const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length)));
        const next = new Map<string, { x: number; y: number }>();
        nodes.forEach((n, idx) => {
          next.set(n.id, { x: (idx % cols) * 280, y: Math.floor(idx / cols) * 140 });
        });
        setPositions(next);
        laidOutGraphIdRef.current = graphId;
        setLayoutReady(true);
      });

    return () => {
      alive = false;
    };
  }, [graphId, nodes, edges]);

  const rfNodes: Node[] = useMemo(() => {
    // 1. Heptabase Stage Zone Backdrop Cards
    const stageNodes: Node[] = overlay.stages.map((st) => ({
      id: st.id,
      className: "v2-stage-rf-node",
      position: liveDragPositions[st.id] ?? { x: st.x, y: st.y },
      zIndex: -5,
      selectable: false,
      connectable: false,
      data: {
        label: (
          <div className="flex items-center justify-between gap-2">
            <span className="v2-stage-pill" style={{ backgroundColor: st.color }}>
              {st.title}
            </span>
            <button
              type="button"
              aria-label="删除分区"
              onClick={(e) => {
                e.stopPropagation();
                removeStage(graphId, st.id);
              }}
              className="p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ),
      },
      style: {
        width: st.width,
        height: st.height,
        background: `${st.color}10`,
        borderColor: `${st.color}55`,
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderRadius: 16,
        padding: 10,
      },
    }));

    // 2. Knowledge Graph Nodes (prefer live drag > persisted drag > ELK layout)
    const graphNodes: Node[] = nodes.map((n, index) => {
      const savedPos = overlay.positions[n.id];
      const pos = liveDragPositions[n.id] ?? savedPos ?? positions.get(n.id) ?? {
        x: (index % 4) * 276,
        y: Math.floor(index / 4) * 140,
      };
      const spec = getNodeVisualSpec(n.node_type, isDark);
      const isSelected = selectedNodeId === n.id;
      const isEndpoint =
        selectedEdgeObj !== null && (selectedEdgeObj.from === n.id || selectedEdgeObj.to === n.id);
      const isDimmed = focusNodeIds !== null && !focusNodeIds.has(n.id);
      const preview = (n.note || "").replace(/\s+/g, " ").trim();

      return {
        id: n.id,
        position: pos,
        data: {
          label: (
            <div className="text-left leading-snug">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="v2-clue-pin"
                    style={{ backgroundColor: spec.accent }}
                  />
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold leading-none"
                    style={{ backgroundColor: spec.softBg, color: spec.accent }}
                  >
                    {renderNodeIcon(spec.kind)}
                    {spec.label}
                  </span>
                </span>
                {isSelected ? (
                  <span className="text-[10px] font-medium text-[var(--coral)] shrink-0">
                    已聚焦
                  </span>
                ) : null}
              </div>
              <div className="text-sm font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug">
                {n.label || "未命名线索"}
              </div>
              {preview ? (
                <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                  {preview}
                </p>
              ) : null}
            </div>
          ),
        },
        style: buildNodeCardStyle(spec, isSelected, isEndpoint, isDimmed, isDark),
      };
    });

    // 3. Kinopio Pinned Sticky Clue Notes
    const pinnedNodes: Node[] = overlay.pinnedNotes.map((pn) => ({
      id: pn.id,
      position: liveDragPositions[pn.id] ?? { x: pn.x, y: pn.y },
      data: {
        label: (
          <div className="text-left space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: pn.color }}>
                <StickyNote className="h-3 w-3" />
                {pn.title}
              </span>
              <button
                type="button"
                aria-label="移除便签"
                onClick={(e) => {
                  e.stopPropagation();
                  removePinnedNote(graphId, pn.id);
                }}
                className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            <p className="text-xs text-[var(--ink-primary)] leading-relaxed whitespace-pre-wrap">
              {pn.body}
            </p>
          </div>
        ),
      },
      style: {
        width: 210,
        padding: "10px 12px",
        borderRadius: 14,
        background: "var(--bg-surface)",
        border: `1.5px solid ${pn.color}66`,
        borderLeft: `4px solid ${pn.color}`,
        boxShadow: isDark
          ? "0 6px 18px rgba(0, 0, 0, 0.42)"
          : "0 4px 14px rgba(15, 23, 42, 0.08)",
      },
    }));

    return [...stageNodes, ...graphNodes, ...pinnedNodes];
  }, [
    overlay.stages,
    overlay.positions,
    overlay.pinnedNotes,
    liveDragPositions,
    nodes,
    positions,
    isDark,
    selectedNodeId,
    selectedEdgeObj,
    focusNodeIds,
    graphId,
    removeStage,
    removePinnedNote,
  ]);

  const rfEdges: Edge[] = useMemo(() => {
    const serverEdges: Edge[] = edges.map((e) => {
      const isSelected = selectedEdgeId === e.id;
      const isConnected =
        selectedNodeId !== null && (e.from === selectedNodeId || e.to === selectedNodeId);
      const hasFocus = selectedNodeId !== null || selectedEdgeId !== null;
      const isFocused = isSelected || isConnected;
      const isDimmed = hasFocus && !isFocused;

      const stroke = isSelected
        ? "var(--coral)"
        : e.status === "pending"
          ? "var(--warn)"
          : e.status === "rejected"
            ? "var(--danger)"
            : isConnected
              ? "var(--coral)"
              : "var(--border-strong)";

      return {
        id: e.id,
        source: e.from,
        target: e.to,
        label: relationTypeLabel(e.relationType),
        type: "default",
        animated: isFocused && (e.status === "pending" || isSelected),
        markerEnd: e.directed
          ? { type: MarkerType.ArrowClosed, width: 15, height: 15, color: stroke }
          : undefined,
        style: {
          stroke,
          strokeWidth: isSelected ? 2.6 : isConnected ? 2.2 : 1.5,
          strokeDasharray: e.status === "pending" ? "6 4" : e.status === "rejected" ? "2 4" : undefined,
          opacity: isDimmed ? 0.16 : e.status === "rejected" ? 0.6 : 1,
        },
        labelStyle: {
          fontSize: 11,
          fill: isFocused ? "#ffffff" : "var(--ink-secondary)",
          fontWeight: isFocused ? 600 : 500,
        },
        labelBgStyle: {
          fill: isFocused ? "var(--coral)" : "var(--bg-surface)",
          fillOpacity: isFocused ? 0.96 : 0.94,
          stroke: isFocused ? "var(--coral)" : "var(--border-default)",
          strokeWidth: 0.75,
        },
        labelBgPadding: [8, 3] as [number, number],
        labelBgBorderRadius: 999,
      };
    });

    // User-drawn Kinopio clue edges (distinct vibrant dashed lines)
    const userEdges: Edge[] = overlay.customEdges.map((ce) => ({
      id: ce.id,
      source: ce.from,
      target: ce.to,
      label: `线索 · ${ce.label}`,
      type: "default",
      animated: selectedCustomEdge?.id === ce.id,
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: ce.color },
      style: {
        stroke: ce.color,
        strokeWidth: selectedCustomEdge?.id === ce.id ? 2.6 : 2,
        strokeDasharray: "5 4",
      },
      labelStyle: { fontSize: 11, fill: ce.color, fontWeight: 600 },
      labelBgStyle: {
        fill: "var(--bg-surface)",
        fillOpacity: 0.96,
        stroke: ce.color,
        strokeWidth: 1,
      },
      labelBgPadding: [8, 3] as [number, number],
      labelBgBorderRadius: 999,
    }));

    return [...serverEdges, ...userEdges];
  }, [edges, overlay.customEdges, selectedEdgeId, selectedNodeId, selectedCustomEdge]);

  const handleConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target || conn.source === conn.target) return;
      const created = addCustomEdge(graphId, {
        from: conn.source,
        to: conn.target,
        label: activeCluePreset.label,
        color: activeCluePreset.color,
      });
      if (created) {
        pushToast({ kind: "success", title: `已添加线索连线「${created.label}」` });
      }
    },
    [addCustomEdge, graphId, activeCluePreset, pushToast],
  );

  const handleNodesChange = useCallback((changes: NodeChange[]) => {
    setLiveDragPositions((prev) => {
      let next = prev;
      for (const change of changes) {
        if (change.type === "position" && change.position) {
          if (next === prev) next = { ...prev };
          next[change.id] = change.position;
        }
      }
      return next;
    });
  }, []);

  const handleNodeDragStop = useCallback(
    (_event: unknown, node: Node) => {
      if (node.id.startsWith("stage-")) {
        moveStage(graphId, node.id, node.position);
      } else if (node.id.startsWith("pnote-")) {
        movePinnedNote(graphId, node.id, node.position);
      } else {
        setNodePosition(graphId, node.id, node.position);
      }
      setLiveDragPositions((prev) => {
        if (!(node.id in prev)) return prev;
        const next = { ...prev };
        delete next[node.id];
        return next;
      });
    },
    [graphId, moveStage, movePinnedNote, setNodePosition],
  );

  if (!layoutReady) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-[var(--ink-muted)] bg-[var(--bg-app)]">
        正在排布线索白板…
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[var(--bg-app)]">
      {/* Top Floating Clue-Line Mode Bar (Kinopio-style free connection label picker) */}
      <div className="v2-glass-bar v2-board-clue-bar">
        <span className="text-[var(--ink-muted)]">拖拽卡片锚点连线：</span>
        {CLUE_EDGE_PRESETS.map((preset, idx) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setCluePresetIdx(idx)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors"
            style={{
              backgroundColor: cluePresetIdx === idx ? `${preset.color}1f` : "transparent",
              color: cluePresetIdx === idx ? preset.color : "var(--ink-secondary)",
              fontWeight: cluePresetIdx === idx ? 600 : 400,
            }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: preset.color }} />
            {preset.label}
          </button>
        ))}
        {selectedCustomEdge ? (
          <button
            type="button"
            onClick={() => {
              removeCustomEdge(graphId, selectedCustomEdge.id);
              setSelectedCustomEdge(null);
            }}
            className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium"
          >
            <Trash2 className="h-3 w-3" />
            删除所选线索线
          </button>
        ) : null}
      </div>

      {/* Left Vertical Floating Glass Tool Dock (Heptabase Paradigm) */}
      <aside aria-label="白板工具坞" className="v2-glass-island v2-board-dock">
        {onRequestAddNode ? (
          <button
            type="button"
            title="新增知识卡片"
            aria-label="新增知识卡片"
            onClick={onRequestAddNode}
            className="v2-board-dock-btn"
          >
            <Plus className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          title="添加 Stage 推理分区框 (Heptabase)"
          aria-label="添加 Stage 分区框"
          onClick={() => {
            const st = addStage(graphId);
            pushToast({ kind: "info", title: `已添加分区「${st.title}」` });
          }}
          className="v2-board-dock-btn"
        >
          <FolderKanban className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="添加推理便签卡 (Kinopio)"
          aria-label="添加推理便签卡"
          onClick={() => {
            addPinnedNote(graphId, {
              title: "推理便签",
              body: "拖动卡片边缘锚点，将不同论据连成推理链条。",
            });
          }}
          className="v2-board-dock-btn"
        >
          <StickyNote className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="恢复 ELK 自动排布"
          aria-label="恢复自动排布"
          onClick={() => {
            resetNodePositions(graphId);
            pushToast({ kind: "info", title: "已重置卡片自动排布" });
          }}
          className="v2-board-dock-btn"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </aside>

      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.22}
        maxZoom={2}
        nodesConnectable
        onNodesChange={handleNodesChange}
        onConnect={handleConnect}
        onNodeDragStop={handleNodeDragStop}
        onNodeClick={(_event, node) => {
          setSelectedCustomEdge(null);
          if (node.id.startsWith("stage-") || node.id.startsWith("pnote-")) return;
          onSelectEdge(null);
          onSelectNode(node.id);
        }}
        onEdgeClick={(_event, edge) => {
          const custom = overlay.customEdges.find((ce) => ce.id === edge.id) ?? null;
          if (custom) {
            onSelectNode(null);
            onSelectEdge(null);
            setSelectedCustomEdge(custom);
            return;
          }
          setSelectedCustomEdge(null);
          onSelectNode(null);
          onSelectEdge(edge.id);
        }}
        onPaneClick={() => {
          setSelectedCustomEdge(null);
          onSelectNode(null);
          onSelectEdge(null);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={22} size={1.2} color="var(--border-strong)" />
        <Controls
          showInteractive={false}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "10px",
            overflow: "hidden",
          }}
        />
      </ReactFlow>
    </div>
  );
}
