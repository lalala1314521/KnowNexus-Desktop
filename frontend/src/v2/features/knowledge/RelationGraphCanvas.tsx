import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
  type OnSelectionChangeParams,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import ELK from "elkjs/lib/elk.bundled.js";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDownToLine,
  ArrowUpToLine,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cog,
  Compass,
  FolderKanban,
  Group,
  Lock,
  Plus,
  Redo2,
  RotateCcw,
  Sigma,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  Undo2,
  Ungroup,
  Unlock,
} from "lucide-react";
import type { GraphNode } from "../../../types";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import {
  findContainingGroup,
  toAbsolutePoint,
  toRelativePoint,
  type AlignKind,
  type BoxItem,
} from "../../lib/boardOverlayUtils";
import { nodeTypeLabel, relationTypeLabel } from "../../lib/format";
import { motionDuration } from "../../lib/motion";
import {
  CLUE_EDGE_PRESETS,
  EMPTY_BOARD_OVERLAY,
  useBoardStore,
  type BoardCustomEdge,
  type BoardGroup,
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

type GroupNodeData = {
  group: BoardGroup;
  childCount: number;
  onRename: (groupId: string, nextTitle: string) => void;
  onToggleCollapse: (groupId: string) => void;
  onRemove: (groupId: string) => void;
};

const elk = new ELK();

const BoardGroupNode = memo(function BoardGroupNode({ data, selected }: NodeProps) {
  const { group, childCount, onRename, onToggleCollapse, onRemove } = data as GroupNodeData;
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(group.title);

  useEffect(() => {
    setDraftTitle(group.title);
  }, [group.title]);

  const commitTitle = () => {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== group.title) {
      onRename(group.id, trimmed);
    } else {
      setDraftTitle(group.title);
    }
  };

  return (
    <div
      className="v2-board-group-node"
      style={{
        backgroundColor: `${group.color}12`,
        borderColor: selected ? "var(--accent)" : `${group.color}66`,
        boxShadow: selected ? "0 0 0 2px var(--accent-soft)" : undefined,
      }}
    >
      <div className="v2-board-group-header">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            aria-label={group.collapsed ? "展开分组" : "折叠分组"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(group.id);
            }}
            className="p-0.5 rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          >
            {group.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {editing ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setDraftTitle(group.title);
                  setEditing(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="min-w-0 flex-1 h-6 px-2 rounded-md bg-[var(--bg-surface)] border border-[var(--accent)] text-xs font-medium text-[var(--ink-primary)] focus:outline-none"
            />
          ) : (
          <SimpleTooltip label="双击重命名分组" side="top">
            <span
              className="v2-stage-pill truncate cursor-text"
              style={{ backgroundColor: group.color }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
            >
              {group.title}
            </span>
          </SimpleTooltip>
          )}

          <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
            {childCount} 项
          </span>
        </div>

        <SimpleTooltip label="解散分组（保留卡片）" side="top">
          <button
            type="button"
            aria-label="解散分组"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(group.id);
            }}
            className="v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)]"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
});

const NODE_TYPES = {
  boardGroup: BoardGroupNode,
};

function CanvasFocusController({
  focusNodeId,
  layoutReady,
  getNodeAbsoluteCenter,
}: {
  focusNodeId: string | null | undefined;
  layoutReady: boolean;
  getNodeAbsoluteCenter: (id: string) => { x: number; y: number } | null;
}) {
  const { setCenter } = useReactFlow();
  const lastFocusedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!focusNodeId || !layoutReady) return;
    if (lastFocusedRef.current === focusNodeId) return;
    const center = getNodeAbsoluteCenter(focusNodeId);
    if (!center) return;
    lastFocusedRef.current = focusNodeId;
    void setCenter(center.x, center.y, { zoom: 1.05, duration: motionDuration(320) });
  }, [focusNodeId, layoutReady, getNodeAbsoluteCenter, setCenter]);

  return null;
}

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
  focusNodeId,
  onSelectNode,
  onSelectEdge,
  onRequestAddNode,
}: {
  graphId: string;
  nodes: GraphNode[];
  edges: NormalizedEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  focusNodeId?: string | null;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onRequestAddNode?: () => void;
}) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const pushToast = useUiStore((s) => s.pushToast);
  const isDark = resolvedTheme === "dark";

  const overlay = useBoardStore((s) => s.byGraph[graphId] ?? EMPTY_BOARD_OVERLAY);
  const history = useBoardStore((s) => s.historyByGraph[graphId]);
  const setBatchPositions = useBoardStore((s) => s.setBatchPositions);
  const resetNodePositions = useBoardStore((s) => s.resetNodePositions);
  const addStage = useBoardStore((s) => s.addStage);
  const removeStage = useBoardStore((s) => s.removeStage);
  const addGroup = useBoardStore((s) => s.addGroup);
  const createGroupFromSelection = useBoardStore((s) => s.createGroupFromSelection);
  const updateGroup = useBoardStore((s) => s.updateGroup);
  const removeGroup = useBoardStore((s) => s.removeGroup);
  const setNodeParent = useBoardStore((s) => s.setNodeParent);
  const detachNodesFromGroup = useBoardStore((s) => s.detachNodesFromGroup);
  const updateNodeMeta = useBoardStore((s) => s.updateNodeMeta);
  const adjustNodeLayer = useBoardStore((s) => s.adjustNodeLayer);
  const applyAlignment = useBoardStore((s) => s.applyAlignment);
  const deleteOverlaySelection = useBoardStore((s) => s.deleteOverlaySelection);
  const addCustomEdge = useBoardStore((s) => s.addCustomEdge);
  const removeCustomEdge = useBoardStore((s) => s.removeCustomEdge);
  const addPinnedNote = useBoardStore((s) => s.addPinnedNote);
  const removePinnedNote = useBoardStore((s) => s.removePinnedNote);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);

  const [positions, setPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [liveDragPositions, setLiveDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [layoutReady, setLayoutReady] = useState(false);
  const [cluePresetIdx, setCluePresetIdx] = useState(0);
  const [selectedCustomEdge, setSelectedCustomEdge] = useState<BoardCustomEdge | null>(null);
  const [confirmAutoLayout, setConfirmAutoLayout] = useState(false);
  const laidOutGraphIdRef = useRef<string | null>(null);

  const canUndo = (history?.past.length ?? 0) > 0;
  const canRedo = (history?.future.length ?? 0) > 0;

  useEffect(() => {
    setSelectedCustomEdge(null);
    setLiveDragPositions({});
    setSelectedIds(new Set());
  }, [graphId]);

  const activeCluePreset = CLUE_EDGE_PRESETS[cluePresetIdx] ?? CLUE_EDGE_PRESETS[0];

  const selectedEdgeObj = useMemo(
    () => (selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) ?? null : null),
    [edges, selectedEdgeId],
  );

  const focusNodeIds = useMemo(() => {
    if (selectedIds.size > 1) return null;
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
  }, [edges, overlay.customEdges, selectedNodeId, selectedEdgeObj, selectedIds.size]);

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

  const groupMap = useMemo(
    () => new Map(overlay.groups.map((g) => [g.id, g])),
    [overlay.groups],
  );

  const collapsedGroupIds = useMemo(
    () => new Set(overlay.groups.filter((g) => g.collapsed).map((g) => g.id)),
    [overlay.groups],
  );

  const childCountByGroup = useMemo(() => {
    const counts = new Map<string, number>();
    for (const meta of Object.values(overlay.node_meta)) {
      if (meta.parentId) {
        counts.set(meta.parentId, (counts.get(meta.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [overlay.node_meta]);

  const pinnedNoteIds = useMemo(
    () => new Set(overlay.pinnedNotes.map((pn) => pn.id)),
    [overlay.pinnedNotes],
  );

  const handleGroupRename = useCallback(
    (groupId: string, nextTitle: string) => {
      updateGroup(graphId, groupId, { title: nextTitle });
    },
    [graphId, updateGroup],
  );

  const handleGroupToggleCollapse = useCallback(
    (groupId: string) => {
      const grp = overlay.groups.find((g) => g.id === groupId);
      if (!grp) return;
      updateGroup(graphId, groupId, { collapsed: !grp.collapsed });
    },
    [graphId, overlay.groups, updateGroup],
  );

  const handleGroupRemove = useCallback(
    (groupId: string) => {
      removeGroup(graphId, groupId);
      pushToast({ kind: "info", title: "已解散分组，组内卡片已保留" });
    },
    [graphId, removeGroup, pushToast],
  );

  const nodeBoxMap = useMemo(() => {
    const map = new Map<string, BoxItem & { parentId?: string | null; isPinned?: boolean }>();
    nodes.forEach((n, index) => {
      const meta = overlay.node_meta[n.id];
      const savedPos = overlay.positions[n.id];
      const pos = liveDragPositions[n.id] ?? savedPos ?? positions.get(n.id) ?? {
        x: (index % 4) * 276,
        y: Math.floor(index / 4) * 140,
      };
      const spec = getNodeVisualSpec(n.node_type, false);
      map.set(n.id, {
        id: n.id,
        x: pos.x,
        y: pos.y,
        width: spec.width,
        height: spec.height,
        locked: meta?.locked === true,
        parentId: meta?.parentId ?? null,
      });
    });
    for (const pn of overlay.pinnedNotes) {
      const meta = overlay.node_meta[pn.id];
      const pos = liveDragPositions[pn.id] ?? { x: pn.x, y: pn.y };
      map.set(pn.id, {
        id: pn.id,
        x: pos.x,
        y: pos.y,
        width: 210,
        height: 96,
        locked: meta?.locked === true,
        parentId: meta?.parentId ?? null,
        isPinned: true,
      });
    }
    return map;
  }, [nodes, overlay.node_meta, overlay.positions, overlay.pinnedNotes, liveDragPositions, positions]);

  const getNodeAbsoluteCenter = useCallback(
    (id: string) => {
      const box = nodeBoxMap.get(id);
      if (!box) return null;
      const abs = toAbsolutePoint({ x: box.x, y: box.y }, box.parentId, overlay.groups);
      return { x: abs.x + box.width / 2, y: abs.y + box.height / 2 };
    },
    [nodeBoxMap, overlay.groups],
  );

  const rfNodes: Node[] = useMemo(() => {
    // 1. Stage Zone Backdrop Cards (legacy visual zones)
    const stageNodes: Node[] = overlay.stages.map((st) => ({
      id: st.id,
      className: "v2-stage-rf-node",
      position: liveDragPositions[st.id] ?? { x: st.x, y: st.y },
      zIndex: -8,
      selected: selectedIds.has(st.id),
      selectable: true,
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

    // 2. Collapsible Board Group Containers (parent nodes must precede children in rfNodes)
    const groupNodes: Node[] = overlay.groups.map((grp) => ({
      id: grp.id,
      type: "boardGroup",
      position: liveDragPositions[grp.id] ?? { x: grp.x, y: grp.y },
      zIndex: -3,
      selected: selectedIds.has(grp.id),
      connectable: false,
      style: {
        width: grp.width,
        height: grp.collapsed ? 48 : grp.height,
        padding: 0,
        background: "transparent",
        border: "none",
      },
      data: {
        group: grp,
        childCount: childCountByGroup.get(grp.id) ?? 0,
        onRename: handleGroupRename,
        onToggleCollapse: handleGroupToggleCollapse,
        onRemove: handleGroupRemove,
      } satisfies GroupNodeData,
    }));

    // 3. Knowledge Graph Nodes
    const graphNodes: Node[] = nodes.map((n, index) => {
      const meta = overlay.node_meta[n.id];
      const parentId = meta?.parentId && groupMap.has(meta.parentId) ? meta.parentId : undefined;
      const hidden = Boolean(parentId && collapsedGroupIds.has(parentId));
      const locked = meta?.locked === true;
      const savedPos = overlay.positions[n.id];
      const pos = liveDragPositions[n.id] ?? savedPos ?? positions.get(n.id) ?? {
        x: (index % 4) * 276,
        y: Math.floor(index / 4) * 140,
      };
      const spec = getNodeVisualSpec(n.node_type, isDark);
      const isSelected = selectedNodeId === n.id || selectedIds.has(n.id);
      const isEndpoint =
        selectedEdgeObj !== null && (selectedEdgeObj.from === n.id || selectedEdgeObj.to === n.id);
      const isDimmed = focusNodeIds !== null && !focusNodeIds.has(n.id);
      const preview = (n.note || "").replace(/\s+/g, " ").trim();

      return {
        id: n.id,
        position: pos,
        parentId,
        extent: parentId ? "parent" : undefined,
        hidden,
        draggable: !locked,
        selected: selectedIds.has(n.id),
        zIndex: meta?.zIndex ?? 2,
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
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold leading-none"
                    style={{ backgroundColor: spec.softBg, color: spec.accent }}
                  >
                    {renderNodeIcon(spec.kind)}
                    {spec.label}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 shrink-0">
                  {locked ? (
                    <Lock className="h-3 w-3 text-[var(--ink-muted)]" aria-label="已锁定" />
                  ) : null}
                  {isSelected && selectedIds.size <= 1 ? (
                    <span className="text-xs font-medium text-[var(--coral)]">
                      已聚焦
                    </span>
                  ) : null}
                </span>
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

    // 4. Pinned Sticky Clue Notes
    const pinnedNodes: Node[] = overlay.pinnedNotes.map((pn) => {
      const meta = overlay.node_meta[pn.id];
      const parentId = meta?.parentId && groupMap.has(meta.parentId) ? meta.parentId : undefined;
      const hidden = Boolean(parentId && collapsedGroupIds.has(parentId));
      const locked = meta?.locked === true;

      return {
        id: pn.id,
        position: liveDragPositions[pn.id] ?? { x: pn.x, y: pn.y },
        parentId,
        extent: parentId ? "parent" : undefined,
        hidden,
        draggable: !locked,
        selected: selectedIds.has(pn.id),
        zIndex: meta?.zIndex ?? 3,
        data: {
          label: (
            <div className="text-left space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: pn.color }}>
                  <StickyNote className="h-3 w-3" />
                  {pn.title}
                </span>
                <div className="flex items-center gap-1">
                  {locked ? <Lock className="h-3 w-3 text-[var(--ink-muted)]" /> : null}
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
          border: selectedIds.has(pn.id) ? "2px solid var(--accent)" : `1.5px solid ${pn.color}66`,
          borderLeft: `4px solid ${pn.color}`,
          boxShadow: isDark
            ? "0 6px 18px rgba(0, 0, 0, 0.42)"
            : "0 4px 14px rgba(15, 23, 42, 0.08)",
        },
      };
    });

    return [...stageNodes, ...groupNodes, ...graphNodes, ...pinnedNodes];
  }, [
    overlay.stages,
    overlay.groups,
    overlay.positions,
    overlay.pinnedNotes,
    overlay.node_meta,
    groupMap,
    collapsedGroupIds,
    childCountByGroup,
    liveDragPositions,
    nodes,
    positions,
    isDark,
    selectedNodeId,
    selectedIds,
    selectedEdgeObj,
    focusNodeIds,
    graphId,
    removeStage,
    removePinnedNote,
    handleGroupRename,
    handleGroupToggleCollapse,
    handleGroupRemove,
  ]);

  const rfEdges: Edge[] = useMemo(() => {
    const serverEdges: Edge[] = edges.map((e) => {
      const isSelected = selectedEdgeId === e.id;
      const isConnected =
        selectedNodeId !== null && (e.from === selectedNodeId || e.to === selectedNodeId);
      const hasFocus = selectedNodeId !== null || selectedEdgeId !== null;
      const isFocused = isSelected || isConnected;
      const isDimmed = hasFocus && !isFocused && selectedIds.size <= 1;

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
  }, [edges, overlay.customEdges, selectedEdgeId, selectedNodeId, selectedCustomEdge, selectedIds.size]);

  // Selected card items (excluding groups and stages)
  const selectedCardItems = useMemo(() => {
    const list: Array<BoxItem & { parentId?: string | null; isPinned?: boolean }> = [];
    for (const id of selectedIds) {
      const box = nodeBoxMap.get(id);
      if (box) list.push(box);
    }
    return list;
  }, [selectedIds, nodeBoxMap]);

  const unlockedSelectedCards = useMemo(
    () => selectedCardItems.filter((it) => !it.locked),
    [selectedCardItems],
  );
  const allSelectedLocked =
    selectedCardItems.length > 0 && selectedCardItems.every((it) => it.locked);
  const hasGroupedSelection = selectedCardItems.some((it) => Boolean(it.parentId));
  const hasDeletableOverlay = useMemo(() => {
    for (const id of selectedIds) {
      if (id.startsWith("stage-") || id.startsWith("grp-") || id.startsWith("pnote-")) {
        return true;
      }
    }
    return false;
  }, [selectedIds]);

  const handleGroupSelected = useCallback(() => {
    const topLevelUnlocked = unlockedSelectedCards.filter((it) => !it.parentId);
    if (topLevelUnlocked.length === 0) {
      pushToast({ kind: "info", title: "请先选中未分组且未锁定的卡片" });
      return;
    }
    const created = createGroupFromSelection(graphId, topLevelUnlocked);
    if (created) {
      setSelectedIds(new Set([created.id]));
      pushToast({ kind: "success", title: `已创建分组「${created.title}」` });
    }
  }, [unlockedSelectedCards, createGroupFromSelection, graphId, pushToast]);

  const handleDetachSelected = useCallback(() => {
    const groupedIds = selectedCardItems.filter((it) => it.parentId).map((it) => it.id);
    if (groupedIds.length === 0) return;
    const posRecord: Record<string, { x: number; y: number }> = {};
    for (const it of selectedCardItems) {
      posRecord[it.id] = { x: it.x, y: it.y };
    }
    detachNodesFromGroup(graphId, groupedIds, posRecord);
    pushToast({ kind: "info", title: `已将 ${groupedIds.length} 项移出分组` });
  }, [selectedCardItems, detachNodesFromGroup, graphId, pushToast]);

  const handleAlign = useCallback(
    (kind: AlignKind) => {
      // Align cards using their current positions (skip locked cards automatically).
      const ok = applyAlignment(graphId, selectedCardItems, kind, pinnedNoteIds);
      if (!ok) {
        pushToast({ kind: "info", title: "需要至少 2 张未锁定卡片（分布需 3 张）" });
      }
    },
    [applyAlignment, graphId, selectedCardItems, pinnedNoteIds, pushToast],
  );

  const handleToggleLock = useCallback(() => {
    const ids = selectedCardItems.map((it) => it.id);
    if (ids.length === 0) return;
    const nextLocked = !allSelectedLocked;
    updateNodeMeta(graphId, ids, { locked: nextLocked });
    pushToast({
      kind: "info",
      title: nextLocked ? `已锁定 ${ids.length} 项位置` : `已解锁 ${ids.length} 项位置`,
    });
  }, [selectedCardItems, allSelectedLocked, updateNodeMeta, graphId, pushToast]);

  const handleDeleteSelectedOverlay = useCallback(() => {
    const stageIds: string[] = [];
    const groupIds: string[] = [];
    const pinnedIdsToDelete: string[] = [];
    for (const id of selectedIds) {
      if (id.startsWith("stage-")) stageIds.push(id);
      else if (id.startsWith("grp-")) groupIds.push(id);
      else if (id.startsWith("pnote-")) pinnedIdsToDelete.push(id);
    }
    if (stageIds.length === 0 && groupIds.length === 0 && pinnedIdsToDelete.length === 0) {
      return;
    }
    deleteOverlaySelection(graphId, {
      stageIds,
      groupIds,
      pinnedNoteIds: pinnedIdsToDelete,
    });
    setSelectedIds(new Set());
  }, [selectedIds, deleteOverlaySelection, graphId]);

  // Canvas-scoped keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z / Ctrl+G
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const lower = e.key.toLowerCase();
      if (lower === "z" && !e.shiftKey) {
        if (undo(graphId)) {
          e.preventDefault();
          pushToast({ kind: "info", title: "已撤销白板操作" });
        }
      } else if ((lower === "z" && e.shiftKey) || lower === "y") {
        if (redo(graphId)) {
          e.preventDefault();
          pushToast({ kind: "info", title: "已重做白板操作" });
        }
      } else if (lower === "g" && !e.shiftKey && selectedIds.size > 0) {
        e.preventDefault();
        handleGroupSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [graphId, undo, redo, pushToast, selectedIds.size, handleGroupSelected]);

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

  const handleSelectionChange = useCallback(
    (params: OnSelectionChangeParams) => {
      const nextIds = new Set(params.nodes.map((n) => n.id));
      setSelectedIds(nextIds);
      if (params.nodes.length === 1) {
        const only = params.nodes[0];
        if (
          !only.id.startsWith("stage-") &&
          !only.id.startsWith("grp-") &&
          !only.id.startsWith("pnote-")
        ) {
          onSelectEdge(null);
          onSelectNode(only.id);
        }
      }
    },
    [onSelectEdge, onSelectNode],
  );

  const handleNodeDragStop = useCallback(
    (_event: unknown, draggedNode: Node, draggedNodes?: Node[]) => {
      const movedList = draggedNodes && draggedNodes.length > 0 ? draggedNodes : [draggedNode];

      // Single unlocked top-level card dropped inside a group -> attach automatically!
      if (
        movedList.length === 1 &&
        !draggedNode.id.startsWith("stage-") &&
        !draggedNode.id.startsWith("grp-") &&
        !draggedNode.parentId
      ) {
        const box = nodeBoxMap.get(draggedNode.id);
        const w = box?.width ?? 220;
        const h = box?.height ?? 86;
        const center = {
          x: draggedNode.position.x + w / 2,
          y: draggedNode.position.y + h / 2,
        };
        const targetGroup = findContainingGroup(center, overlay.groups);
        if (targetGroup) {
          const rel = toRelativePoint(draggedNode.position, targetGroup);
          setNodeParent(
            graphId,
            draggedNode.id,
            targetGroup.id,
            rel,
            draggedNode.id.startsWith("pnote-"),
          );
          setLiveDragPositions((prev) => {
            if (!(draggedNode.id in prev)) return prev;
            const next = { ...prev };
            delete next[draggedNode.id];
            return next;
          });
          pushToast({ kind: "info", title: `已将卡片归入分组「${targetGroup.title}」` });
          return;
        }
      }

      const nodePositions: Record<string, { x: number; y: number }> = {};
      const stagePositions: Record<string, { x: number; y: number }> = {};
      const groupPositions: Record<string, { x: number; y: number }> = {};
      const pinnedNotePositions: Record<string, { x: number; y: number }> = {};

      for (const n of movedList) {
        if (n.id.startsWith("stage-")) {
          stagePositions[n.id] = n.position;
        } else if (n.id.startsWith("grp-")) {
          groupPositions[n.id] = n.position;
        } else if (n.id.startsWith("pnote-")) {
          pinnedNotePositions[n.id] = n.position;
        } else {
          nodePositions[n.id] = n.position;
        }
      }

      setBatchPositions(graphId, {
        nodePositions,
        stagePositions,
        groupPositions,
        pinnedNotePositions,
      });

      setLiveDragPositions((prev) => {
        let next = prev;
        for (const n of movedList) {
          if (n.id in next) {
            if (next === prev) next = { ...prev };
            delete next[n.id];
          }
        }
        return next;
      });
    },
    [graphId, nodeBoxMap, overlay.groups, setNodeParent, setBatchPositions, pushToast],
  );

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      const stageIds: string[] = [];
      const groupIds: string[] = [];
      const pinnedIdsToDelete: string[] = [];
      let blockedKnowledgeNode = false;
      for (const n of deleted) {
        if (n.id.startsWith("stage-")) stageIds.push(n.id);
        else if (n.id.startsWith("grp-")) groupIds.push(n.id);
        else if (n.id.startsWith("pnote-")) pinnedIdsToDelete.push(n.id);
        else blockedKnowledgeNode = true;
      }
      if (stageIds.length > 0 || groupIds.length > 0 || pinnedIdsToDelete.length > 0) {
        deleteOverlaySelection(graphId, {
          stageIds,
          groupIds,
          pinnedNoteIds: pinnedIdsToDelete,
        });
      }
      if (blockedKnowledgeNode) {
        pushToast({
          kind: "info",
          title: "知识节点不可从白板视图删除",
          description: "白板仅支持删除分组框、分区、推理便签和自定义连线。",
        });
      }
    },
    [graphId, deleteOverlaySelection, pushToast],
  );

  const handleEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      const customIds = deleted
        .filter((e) => e.id.startsWith("cedge-"))
        .map((e) => e.id);
      if (customIds.length > 0) {
        deleteOverlaySelection(graphId, { customEdgeIds: customIds });
        setSelectedCustomEdge(null);
      }
    },
    [graphId, deleteOverlaySelection],
  );

  if (!layoutReady) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-[var(--ink-muted)] bg-[var(--bg-app)]">
        正在排布线索白板…
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="relative h-full w-full bg-[var(--bg-app)]">
      {/* Top Floating Clue-Line Mode Bar */}
      <div className="v2-glass-bar v2-board-clue-bar">
        <span className="text-[var(--ink-muted)]">拖拽锚点连线：</span>
        {CLUE_EDGE_PRESETS.map((preset, idx) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setCluePresetIdx(idx)}
            className="v2-pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors"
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
            className="v2-pressable ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium"
          >
            <Trash2 className="h-3 w-3" />
            删除所选线索线
          </button>
        ) : null}
      </div>

      {/* Left Vertical Floating Glass Tool Dock */}
      <aside aria-label="白板工具坞" className="v2-glass-island v2-board-dock">
        {onRequestAddNode ? (
          <SimpleTooltip label="新增知识卡片" side="right">
            <button
              type="button"
              aria-label="新增知识卡片"
              onClick={onRequestAddNode}
              className="v2-pressable v2-board-dock-btn"
            >
              <Plus className="h-4 w-4" />
            </button>
          </SimpleTooltip>
        ) : null}
        <SimpleTooltip label="新建分组框（可折叠与拖入卡片）" side="right">
          <button
            type="button"
            aria-label="新建分组框"
            onClick={() => {
              const grp = addGroup(graphId);
              pushToast({ kind: "info", title: `已添加分组「${grp.title}」，可将卡片拖入其中` });
            }}
            className="v2-pressable v2-board-dock-btn"
          >
            <Group className="h-4 w-4" />
          </button>
        </SimpleTooltip>
        <SimpleTooltip label="添加分区背景框" side="right">
          <button
            type="button"
            aria-label="添加分区背景框"
            onClick={() => {
              const st = addStage(graphId);
              pushToast({ kind: "info", title: `已添加分区「${st.title}」` });
            }}
            className="v2-pressable v2-board-dock-btn"
          >
            <FolderKanban className="h-4 w-4" />
          </button>
        </SimpleTooltip>
        <SimpleTooltip label="添加推理便签卡" side="right">
          <button
            type="button"
            aria-label="添加推理便签卡"
            onClick={() => {
              addPinnedNote(graphId, {
                title: "推理便签",
                body: "拖动卡片边缘锚点，将不同论据连成推理链条。",
              });
            }}
            className="v2-pressable v2-board-dock-btn"
          >
            <StickyNote className="h-4 w-4" />
          </button>
        </SimpleTooltip>
        <SimpleTooltip label="撤销（Ctrl+Z）" side="right">
          <button
            type="button"
            aria-label="撤销白板操作"
            disabled={!canUndo}
            onClick={() => {
              if (undo(graphId)) pushToast({ kind: "info", title: "已撤销白板操作" });
            }}
            className="v2-pressable v2-board-dock-btn"
          >
            <Undo2 className="h-4 w-4" />
          </button>
        </SimpleTooltip>
        <SimpleTooltip label="重做（Ctrl+Shift+Z）" side="right">
          <button
            type="button"
            aria-label="重做白板操作"
            disabled={!canRedo}
            onClick={() => {
              if (redo(graphId)) pushToast({ kind: "info", title: "已重做白板操作" });
            }}
            className="v2-pressable v2-board-dock-btn"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </SimpleTooltip>
        <SimpleTooltip label="自动整理（重新计算未锁定卡片布局）" side="right">
          <button
            type="button"
            aria-label="自动整理"
            onClick={() => setConfirmAutoLayout(true)}
            className="v2-pressable v2-board-dock-btn"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </SimpleTooltip>
      </aside>

      {/* Bottom Floating Selection & Alignment Toolbar */}
      {selectedIds.size > 0 && (selectedCardItems.length > 0 || hasDeletableOverlay) ? (
        <div
          role="toolbar"
          aria-label="多选编排工具条"
          className="v2-glass-bar v2-board-selection-bar"
        >
          <span className="px-2 text-xs font-medium text-[var(--ink-primary)] tabular-nums">
            已选 {selectedIds.size} 项
          </span>

          {unlockedSelectedCards.some((it) => !it.parentId) ? (
            <SimpleTooltip label="将所选卡片编组（Ctrl+G）" side="top">
              <button
                type="button"
                className="v2-pressable v2-board-sel-btn"
                onClick={handleGroupSelected}
              >
                <Group className="h-3.5 w-3.5" />
                编组
              </button>
            </SimpleTooltip>
          ) : null}

          {hasGroupedSelection ? (
            <SimpleTooltip label="移出当前分组" side="top">
              <button
                type="button"
                className="v2-pressable v2-board-sel-btn"
                onClick={handleDetachSelected}
              >
                <Ungroup className="h-3.5 w-3.5" />
                移出分组
              </button>
            </SimpleTooltip>
          ) : null}

          {unlockedSelectedCards.length >= 2 ? (
            <>
              <span className="v2-board-sel-sep" aria-hidden="true" />
              <SimpleTooltip label="左对齐" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="左对齐"
                  onClick={() => handleAlign("left")}
                >
                  <AlignStartVertical className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="水平居中" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="水平居中"
                  onClick={() => handleAlign("centerX")}
                >
                  <AlignCenterVertical className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="右对齐" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="右对齐"
                  onClick={() => handleAlign("right")}
                >
                  <AlignEndVertical className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="顶对齐" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="顶对齐"
                  onClick={() => handleAlign("top")}
                >
                  <AlignStartHorizontal className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="垂直居中" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="垂直居中"
                  onClick={() => handleAlign("centerY")}
                >
                  <AlignCenterHorizontal className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="底对齐" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="底对齐"
                  onClick={() => handleAlign("bottom")}
                >
                  <AlignEndHorizontal className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="水平均匀分布（需 3 项以上）" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="水平均匀分布"
                  disabled={unlockedSelectedCards.length < 3}
                  onClick={() => handleAlign("distributeH")}
                >
                  <AlignHorizontalSpaceAround className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="垂直均匀分布（需 3 项以上）" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="垂直均匀分布"
                  disabled={unlockedSelectedCards.length < 3}
                  onClick={() => handleAlign("distributeV")}
                >
                  <AlignVerticalSpaceAround className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
            </>
          ) : null}

          {selectedCardItems.length > 0 ? (
            <>
              <span className="v2-board-sel-sep" aria-hidden="true" />
              <SimpleTooltip
                label={allSelectedLocked ? "解锁位置" : "锁定位置（不可拖拽，仍可查看）"}
                side="top"
              >
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  onClick={handleToggleLock}
                >
                  {allSelectedLocked ? (
                    <Unlock className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  {allSelectedLocked ? "解锁" : "锁定"}
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="置于顶层" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="置于顶层"
                  onClick={() =>
                    adjustNodeLayer(
                      graphId,
                      selectedCardItems.map((i) => i.id),
                      "front",
                    )
                  }
                >
                  <ArrowUpToLine className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="置于底层" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn"
                  aria-label="置于底层"
                  onClick={() =>
                    adjustNodeLayer(
                      graphId,
                      selectedCardItems.map((i) => i.id),
                      "back",
                    )
                  }
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
            </>
          ) : null}

          {hasDeletableOverlay ? (
            <>
              <span className="v2-board-sel-sep" aria-hidden="true" />
              <SimpleTooltip label="删除所选分组/分区/便签" side="top">
                <button
                  type="button"
                  className="v2-pressable v2-board-sel-btn text-[var(--danger)]"
                  onClick={handleDeleteSelectedOverlay}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
              </SimpleTooltip>
            </>
          ) : null}
        </div>
      ) : null}

      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.22}
        maxZoom={2}
        nodesDraggable
        nodesConnectable
        selectionOnDrag
        panOnDrag={[1, 2]}
        multiSelectionKeyCode="Shift"
        deleteKeyCode={["Backspace", "Delete"]}
        snapToGrid
        snapGrid={[8, 8]}
        elevateNodesOnSelect
        onNodesChange={handleNodesChange}
        onSelectionChange={handleSelectionChange}
        onConnect={handleConnect}
        onNodeDragStop={handleNodeDragStop}
        onNodesDelete={handleNodesDelete}
        onEdgesDelete={handleEdgesDelete}
        onNodeClick={(_event, node) => {
          setSelectedCustomEdge(null);
          if (
            node.id.startsWith("stage-") ||
            node.id.startsWith("grp-") ||
            node.id.startsWith("pnote-")
          ) {
            return;
          }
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
          setSelectedIds(new Set());
          onSelectNode(null);
          onSelectEdge(null);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <CanvasFocusController
          focusNodeId={focusNodeId}
          layoutReady={layoutReady}
          getNodeAbsoluteCenter={getNodeAbsoluteCenter}
        />
        <Background gap={16} size={1.2} color="var(--border-strong)" />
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

      {/* Auto-layout confirmation dialog */}
      <Dialog open={confirmAutoLayout} onOpenChange={setConfirmAutoLayout}>
        <DialogContent
          title="确认自动整理白板？"
          description="将使用自动排布算法重新排列未锁定且未分组的卡片，可能覆盖当前手动调整的位置。已锁定卡片与分组内卡片保持不动，整理后也可按 Ctrl+Z 撤销。"
          className="max-w-md"
        >
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" onClick={() => setConfirmAutoLayout(false)}>
              取消
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                resetNodePositions(graphId, true);
                setConfirmAutoLayout(false);
                pushToast({ kind: "info", title: "已重新整理未锁定卡片布局（可 Ctrl+Z 撤销）" });
              }}
            >
              确认自动整理
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </TooltipProvider>
  );
}
