import { create } from "zustand";
import type { WorkspaceBoardOverlayRecord } from "../../types";
import { api, ApiHttpError } from "../../api";
import {
  BOARD_SCHEMA_VERSION,
  CARD_COLOR_PALETTE,
  CLUE_EDGE_PRESETS,
  DRAWING_INK_PALETTE,
  EMPTY_BOARD_OVERLAY,
  NEXUS_IMAGE_MIME,
  STAGE_COLORS,
  clampCardHeight,
  clampCardWidth,
  computeAlignedPositions,
  computeGroupBoundsFromItems,
  emptyOverlay,
  normalizeAnchorRect,
  normalizeBoardOverlay,
  pushBoardHistory,
  redoBoardHistory,
  resolveStickyCardSurface,
  simplifyStrokePoints,
  snapToGridValue,
  toAbsolutePoint,
  undoBoardHistory,
  type AlignKind,
  type BoardAnchorRect,
  type BoardCanvasBg,
  type BoardCanvasTint,
  type BoardCustomEdge,
  type BoardDivider,
  type BoardGroup,
  type BoardHistory,
  type BoardNodeMeta,
  type BoardPinnedNote,
  type BoardPinnedNoteKind,
  type BoardPoint,
  type BoardSourceAnchor,
  type BoardStack,
  type BoardStageZone,
  type BoardStroke,
  type BoardStrokeKind,
  type BoardViewMode,
  type BoxItem,
  type DroppedImagePayload,
  type GraphBoardOverlay,
} from "../lib/boardOverlayUtils";
import { desktopBridge } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { reportWriteFailure } from "./uiStore";

export {
  BOARD_SCHEMA_VERSION,
  CARD_COLOR_PALETTE,
  CLUE_EDGE_PRESETS,
  DRAWING_INK_PALETTE,
  EMPTY_BOARD_OVERLAY,
  NEXUS_IMAGE_MIME,
  STAGE_COLORS,
  clampCardHeight,
  clampCardWidth,
  emptyOverlay,
  normalizeAnchorRect,
  normalizeBoardOverlay,
  resolveStickyCardSurface,
  type AlignKind,
  type BoardAnchorRect,
  type BoardCanvasBg,
  type BoardCanvasTint,
  type BoardCustomEdge,
  type BoardDivider,
  type BoardGroup,
  type BoardNodeMeta,
  type BoardPinnedNote,
  type BoardPinnedNoteKind,
  type BoardPoint,
  type BoardSourceAnchor,
  type BoardStack,
  type BoardStageZone,
  type BoardStroke,
  type BoardStrokeKind,
  type BoardViewMode,
  type BoxItem,
  type DroppedImagePayload,
  type GraphBoardOverlay,
};

const STORAGE_KEY = "nexus-v2-investigation-boards";

function loadBoards(): Record<string, GraphBoardOverlay> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, GraphBoardOverlay> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      out[k] = normalizeBoardOverlay(v);
    }
    return out;
  } catch {
    return {};
  }
}

function saveBoards(boards: Record<string, GraphBoardOverlay>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

const syncTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inFlightGraphs = new Set<string>();
const inFlightPromises = new Map<string, Promise<void>>();
const dirtyGraphs = new Set<string>();
const failedGraphs = new Set<string>();

export function hasPendingBoardSync(graphId: string): boolean {
  return (
    syncTimers.has(graphId) ||
    inFlightGraphs.has(graphId) ||
    dirtyGraphs.has(graphId) ||
    failedGraphs.has(graphId)
  );
}

type BoardStoreState = {
  acceptConfirmedBoard: (saved: WorkspaceBoardOverlayRecord, atomic?: boolean) => boolean;
  byGraph: Record<string, GraphBoardOverlay>;
  versionByGraph: Record<string, number>;
  historyByGraph: Record<string, BoardHistory>;
  setNodePosition: (graphId: string, nodeId: string, pos: BoardPoint) => void;
  setBatchPositions: (
    graphId: string,
    updates: {
      nodePositions?: Record<string, BoardPoint>;
      stagePositions?: Record<string, BoardPoint>;
      groupPositions?: Record<string, BoardPoint>;
      pinnedNotePositions?: Record<string, BoardPoint>;
      stackPositions?: Record<string, BoardPoint>;
      dividerPositions?: Record<string, BoardPoint>;
    },
    options?: { exact?: boolean },
  ) => void;
  resetNodePositions: (graphId: string, unlockedOnly?: boolean) => void;
  addStage: (graphId: string, title?: string) => BoardStageZone;
  moveStage: (graphId: string, stageId: string, pos: BoardPoint) => void;
  removeStage: (graphId: string, stageId: string) => void;
  addGroup: (graphId: string, title?: string) => BoardGroup;
  createGroupFromSelection: (graphId: string, items: BoxItem[], title?: string) => BoardGroup | null;
  updateGroup: (
    graphId: string,
    groupId: string,
    patch: Partial<Pick<BoardGroup, "title" | "color" | "x" | "y" | "width" | "height" | "collapsed">>,
  ) => void;
  removeGroup: (graphId: string, groupId: string) => void;
  setNodeParent: (
    graphId: string,
    nodeId: string,
    parentId: string | null,
    nextPosition: BoardPoint,
    isPinnedNote?: boolean,
  ) => void;
  detachNodesFromGroup: (
    graphId: string,
    nodeIds: string[],
    currentPositions: Record<string, BoardPoint>,
  ) => void;
  updateNodeMeta: (graphId: string, nodeIds: string[], patch: Partial<BoardNodeMeta>) => void;
  batchRecolorSelection: (
    graphId: string,
    selection: { pinnedNoteIds?: string[]; nodeIds?: string[] },
    color: string,
  ) => void;
  adjustNodeLayer: (graphId: string, nodeIds: string[], direction: "front" | "back") => void;
  applyAlignment: (
    graphId: string,
    items: BoxItem[],
    kind: AlignKind,
    pinnedNoteIds: Set<string>,
  ) => boolean;
  deleteOverlaySelection: (
    graphId: string,
    selection: {
      stageIds?: string[];
      groupIds?: string[];
      pinnedNoteIds?: string[];
      customEdgeIds?: string[];
      stackIds?: string[];
      dividerIds?: string[];
      hideNodeIds?: string[];
    },
  ) => void;
  addCustomEdge: (
    graphId: string,
    input: {
      from: string;
      to: string;
      label: string;
      color: string;
      curve?: "bezier" | "straight";
      directed?: boolean;
      animated?: boolean;
    },
  ) => BoardCustomEdge | null;
  updateCustomEdge: (
    graphId: string,
    edgeId: string,
    patch: Partial<Pick<BoardCustomEdge, "label" | "color" | "curve" | "directed" | "animated">>,
  ) => void;
  reverseCustomEdge: (graphId: string, edgeId: string) => void;
  removeCustomEdge: (graphId: string, edgeId: string) => void;
  addPinnedNote: (
    graphId: string,
    input: {
      title: string;
      body: string;
      color?: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      collapsed?: boolean;
      kind?: BoardPinnedNoteKind;
      tableVersion?: number;
      heading?: "normal" | "h1" | "h2";
      stackId?: string | null;
      imageUrl?: string;
      imageAlt?: string;
      linkUrl?: string;
      sourceAnchor?: BoardSourceAnchor;
    },
  ) => BoardPinnedNote;
  spawnConnectedNote: (
    graphId: string,
    input: {
      fromId: string;
      edgeLabel: string;
      edgeColor: string;
      edgeCurve?: "bezier" | "straight";
      edgeDirected?: boolean;
      note: {
        title: string;
        body: string;
        color?: string;
        x?: number;
        y?: number;
        width?: number;
        collapsed?: boolean;
        kind?: "note" | "excerpt" | "image" | "link";
        heading?: "normal" | "h1" | "h2";
      };
    },
  ) => BoardPinnedNote;
  updatePinnedNote: (
    graphId: string,
    noteId: string,
    patch: Partial<
      Pick<
        BoardPinnedNote,
        | "title"
        | "body"
        | "color"
        | "width"
        | "height"
        | "collapsed"
        | "kind"
        | "tableVersion"
        | "heading"
        | "imageUrl"
        | "imageAlt"
        | "linkUrl"
        | "sourceAnchor"
      >
    >,
  ) => void;
  setCanvasAppearance: (
    graphId: string,
    patch: {
      canvasBg?: BoardCanvasBg;
      canvasTint?: BoardCanvasTint;
      snapToGrid?: boolean;
      defaultCardColor?: string;
      viewMode?: BoardViewMode;
    },
  ) => void;
  addStroke: (
    graphId: string,
    input: {
      points: Array<[number, number]>;
      color: string;
      width: number;
      kind: BoardStrokeKind;
      opacity?: number;
    },
  ) => BoardStroke | null;
  removeStroke: (graphId: string, strokeId: string) => void;
  clearStrokes: (graphId: string) => void;
  hideNodes: (graphId: string, nodeIds: string[]) => void;
  showNodes: (
    graphId: string,
    nodeIds: string[],
    targetPos?: BoardPoint,
    parentGroupId?: string | null,
  ) => void;
  showAllHiddenNodes: (graphId: string) => void;
  movePinnedNote: (graphId: string, noteId: string, pos: BoardPoint) => void;
  removePinnedNote: (graphId: string, noteId: string) => void;
  addStack: (
    graphId: string,
    input?: { title?: string; color?: string; x?: number; y?: number; width?: number; itemIds?: string[] },
  ) => BoardStack;
  updateStack: (
    graphId: string,
    stackId: string,
    patch: Partial<Pick<BoardStack, "title" | "color" | "x" | "y" | "width" | "collapsed" | "itemIds">>,
  ) => void;
  moveStack: (graphId: string, stackId: string, pos: BoardPoint) => void;
  removeStack: (graphId: string, stackId: string) => void;
  attachNoteToStack: (
    graphId: string,
    noteId: string,
    stackId: string | null,
    targetPos?: BoardPoint,
  ) => void;
  addDivider: (
    graphId: string,
    input?: { title?: string; color?: string; x?: number; y?: number },
  ) => BoardDivider;
  updateDivider: (
    graphId: string,
    dividerId: string,
    patch: Partial<Pick<BoardDivider, "title" | "color" | "x" | "y">>,
  ) => void;
  removeDivider: (graphId: string, dividerId: string) => void;
  undo: (graphId: string) => boolean;
  redo: (graphId: string) => boolean;
  flushPendingSync: () => Promise<void>;
  hydrateFromWorkspace: (
    boards: Record<string, { overlay: GraphBoardOverlay; version: number }>,
  ) => void;
};

export const useBoardStore = create<BoardStoreState>((set, get) => {
  const flushSync = async (graphId: string, options?: { rethrow?: boolean }): Promise<void> => {
    const rethrow = options?.rethrow === true;
    if (inFlightGraphs.has(graphId)) {
      dirtyGraphs.add(graphId);
      const existing = inFlightPromises.get(graphId);
      if (rethrow && existing) {
        await existing;
        if (dirtyGraphs.has(graphId) || failedGraphs.has(graphId)) {
          await flushSync(graphId, { rethrow: true });
        }
      }
      return;
    }
    const overlay = get().byGraph[graphId];
    if (!overlay) {
      dirtyGraphs.delete(graphId);
      failedGraphs.delete(graphId);
      return;
    }

    inFlightGraphs.add(graphId);
    dirtyGraphs.delete(graphId);
    const expectedVersion = get().versionByGraph[graphId] ?? 0;

    const run = (async () => {
      try {
        const saved = await api.workspaceUpsertBoardOverlay(
          graphId,
          overlay as unknown as Record<string, unknown>,
          expectedVersion,
        );
        failedGraphs.delete(graphId);
        set((state) => ({
          versionByGraph: { ...state.versionByGraph, [graphId]: saved.version },
        }));
        desktopBridge.window.emitStateSync("boards", graphId);
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 409) {
          // 保留本地画布及其真实基线。禁止拿到新版本号后用旧内容整体重试。
          failedGraphs.add(graphId);
          dirtyGraphs.delete(graphId);
          const timer = syncTimers.get(graphId);
          if (timer) clearTimeout(timer);
          syncTimers.delete(graphId);
          reportWriteFailure({
            scope: `board:${graphId}`,
            title: "其他窗口已更新白板，本地改动已保留",
            error: "请先导出本地改动，再重新载入白板。",
          });
          if (rethrow) throw err;
        } else {
          failedGraphs.add(graphId);
          reportWriteFailure({
            scope: `board:${graphId}`,
            title: "保存白板布局失败",
            error: err,
            onRetry: () => flushSync(graphId),
          });
          if (rethrow) throw err;
        }
      } finally {
        inFlightGraphs.delete(graphId);
        if (dirtyGraphs.has(graphId) && !syncTimers.has(graphId)) {
          void flushSync(graphId);
        }
      }
    })();

    inFlightPromises.set(graphId, run);
    try {
      await run;
    } finally {
      if (inFlightPromises.get(graphId) === run) {
        inFlightPromises.delete(graphId);
      }
    }
  };

  const scheduleSync = (graphId: string) => {
    dirtyGraphs.add(graphId);
    const existing = syncTimers.get(graphId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      syncTimers.delete(graphId);
      void flushSync(graphId);
    }, 380);
    syncTimers.set(graphId, timer);
  };

  const patchGraph = (
    graphId: string,
    updater: (cur: GraphBoardOverlay) => GraphBoardOverlay,
    recordHistory = true,
  ) => {
    const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
    const updated = { ...updater(cur), schema_version: BOARD_SCHEMA_VERSION };
    const nextByGraph = { ...get().byGraph, [graphId]: updated };
    saveBoards(nextByGraph);
    set((state) => ({
      byGraph: nextByGraph,
      historyByGraph: recordHistory
        ? {
            ...state.historyByGraph,
            [graphId]: pushBoardHistory(state.historyByGraph[graphId], cur),
          }
        : state.historyByGraph,
    }));
    scheduleSync(graphId);
  };

  return {
    byGraph: loadBoards(),
    versionByGraph: {},
    historyByGraph: {},
    acceptConfirmedBoard: ({ graph_id: id, payload, version }, atomic = false) => {
      const { byGraph, versionByGraph, historyByGraph } = get();
      const current = versionByGraph[id] ?? 0;
      if (hasPendingBoardSync(id)) return false;
      if (current === version) return true;
      if (version < current || (!atomic && current !== version - 1)) return false;
      const previous = normalizeBoardOverlay(byGraph[id] ?? emptyOverlay());
      const next = { ...byGraph, [id]: normalizeBoardOverlay(payload) };
      saveBoards(next);
      set({
        byGraph: next,
        versionByGraph: { ...versionByGraph, [id]: version },
        // 跨对象操作只通过操作记录撤销，不能单独回放白板半边。
        historyByGraph: { ...historyByGraph, [id]: atomic ? { past: [], future: [] }
          : pushBoardHistory(historyByGraph[id], previous) },
      });
      desktopBridge.window.emitStateSync("boards", id);
      return true;
    },

    setNodePosition: (graphId, nodeId, pos) => {
      if (!graphId || !nodeId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        positions: {
          ...cur.positions,
          [nodeId]: { x: snapToGridValue(pos.x), y: snapToGridValue(pos.y) },
        },
      }));
    },

    setBatchPositions: (graphId, updates, options) => {
      if (!graphId) return;
      const hasNodes = updates.nodePositions && Object.keys(updates.nodePositions).length > 0;
      const hasStages = updates.stagePositions && Object.keys(updates.stagePositions).length > 0;
      const hasGroups = updates.groupPositions && Object.keys(updates.groupPositions).length > 0;
      const hasPinned =
        updates.pinnedNotePositions && Object.keys(updates.pinnedNotePositions).length > 0;
      const hasStacks =
        updates.stackPositions && Object.keys(updates.stackPositions).length > 0;
      const hasDividers =
        updates.dividerPositions && Object.keys(updates.dividerPositions).length > 0;
      if (!hasNodes && !hasStages && !hasGroups && !hasPinned && !hasStacks && !hasDividers) return;

      patchGraph(graphId, (cur) => {
        const shouldSnap = options?.exact ? false : cur.snapToGrid !== false;
        const coord = (v: number) => (shouldSnap ? snapToGridValue(v) : Math.round(v));

        const nextPositions = { ...cur.positions };
        if (updates.nodePositions) {
          for (const [id, pt] of Object.entries(updates.nodePositions)) {
            nextPositions[id] = { x: coord(pt.x), y: coord(pt.y) };
          }
        }
        const nextStages = updates.stagePositions
          ? cur.stages.map((s) => {
              const pt = updates.stagePositions?.[s.id];
              return pt ? { ...s, x: coord(pt.x), y: coord(pt.y) } : s;
            })
          : cur.stages;
        const nextGroups = updates.groupPositions
          ? cur.groups.map((g) => {
              const pt = updates.groupPositions?.[g.id];
              return pt ? { ...g, x: coord(pt.x), y: coord(pt.y) } : g;
            })
          : cur.groups;
        const nextPinned = updates.pinnedNotePositions
          ? cur.pinnedNotes.map((n) => {
              const pt = updates.pinnedNotePositions?.[n.id];
              return pt ? { ...n, x: coord(pt.x), y: coord(pt.y) } : n;
            })
          : cur.pinnedNotes;
        const nextStacks = updates.stackPositions
          ? cur.stacks.map((st) => {
              const pt = updates.stackPositions?.[st.id];
              return pt ? { ...st, x: coord(pt.x), y: coord(pt.y) } : st;
            })
          : cur.stacks;
        const nextDividers = updates.dividerPositions
          ? cur.dividers.map((d) => {
              const pt = updates.dividerPositions?.[d.id];
              return pt ? { ...d, x: coord(pt.x), y: coord(pt.y) } : d;
            })
          : cur.dividers;
        return {
          ...cur,
          positions: nextPositions,
          stages: nextStages,
          groups: nextGroups,
          pinnedNotes: nextPinned,
          stacks: nextStacks,
          dividers: nextDividers,
        };
      });
    },

    resetNodePositions: (graphId, unlockedOnly = true) => {
      if (!graphId) return;
      patchGraph(graphId, (cur) => {
        if (!unlockedOnly) {
          return { ...cur, positions: {} };
        }
        const preserved: Record<string, BoardPoint> = {};
        for (const [id, pt] of Object.entries(cur.positions)) {
          const meta = cur.node_meta[id];
          if (meta?.locked || meta?.parentId) {
            preserved[id] = pt;
          }
        }
        return { ...cur, positions: preserved };
      });
    },

    addStage: (graphId, title) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.stages.length;
      const stage: BoardStageZone = {
        id: `stage-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title?.trim() || `分区 ${idx + 1}`,
        color: STAGE_COLORS[idx % STAGE_COLORS.length],
        x: 40 + (idx % 3) * 340,
        y: 40 + Math.floor(idx / 3) * 260,
        width: 310,
        height: 230,
      };
      patchGraph(graphId, (c) => ({ ...c, stages: [...c.stages, stage] }));
      return stage;
    },

    moveStage: (graphId, stageId, pos) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        stages: cur.stages.map((s) =>
          s.id === stageId ? { ...s, x: snapToGridValue(pos.x), y: snapToGridValue(pos.y) } : s,
        ),
      }));
    },

    removeStage: (graphId, stageId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        stages: cur.stages.filter((s) => s.id !== stageId),
      }));
    },

    addGroup: (graphId, title) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.groups.length;
      const group: BoardGroup = {
        id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title?.trim() || `主题分组 ${idx + 1}`,
        color: STAGE_COLORS[idx % STAGE_COLORS.length],
        x: snapToGridValue(48 + (idx % 3) * 380),
        y: snapToGridValue(48 + Math.floor(idx / 3) * 280),
        width: 360,
        height: 256,
        collapsed: false,
      };
      patchGraph(graphId, (c) => ({ ...c, groups: [...c.groups, group] }));
      return group;
    },

    createGroupFromSelection: (graphId, items, title) => {
      const movable = items.filter((it) => !it.locked);
      const calc = computeGroupBoundsFromItems(movable);
      if (!calc) return null;
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.groups.length;
      const group: BoardGroup = {
        id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title?.trim() || `主题分组 ${idx + 1}`,
        color: STAGE_COLORS[idx % STAGE_COLORS.length],
        ...calc.bounds,
        collapsed: false,
      };
      patchGraph(graphId, (c) => {
        const nextPositions = { ...c.positions };
        const nextMeta = { ...c.node_meta };
        const pinnedIds = new Set(c.pinnedNotes.map((n) => n.id));
        const nextPinned = c.pinnedNotes.map((n) => {
          const rel = calc.relativePositions[n.id];
          return rel ? { ...n, x: rel.x, y: rel.y } : n;
        });
        for (const [id, rel] of Object.entries(calc.relativePositions)) {
          if (!pinnedIds.has(id)) {
            nextPositions[id] = rel;
          }
          nextMeta[id] = { ...(nextMeta[id] ?? {}), parentId: group.id };
        }
        return {
          ...c,
          groups: [...c.groups, group],
          positions: nextPositions,
          pinnedNotes: nextPinned,
          node_meta: nextMeta,
        };
      });
      return group;
    },

    updateGroup: (graphId, groupId, patch) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        groups: cur.groups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                ...patch,
                x: patch.x !== undefined ? snapToGridValue(patch.x) : g.x,
                y: patch.y !== undefined ? snapToGridValue(patch.y) : g.y,
                width: patch.width !== undefined ? Math.max(220, snapToGridValue(patch.width)) : g.width,
                height: patch.height !== undefined ? Math.max(120, snapToGridValue(patch.height)) : g.height,
              }
            : g,
        ),
      }));
    },

    removeGroup: (graphId, groupId) => {
      patchGraph(graphId, (cur) => {
        const group = cur.groups.find((g) => g.id === groupId);
        if (!group) return cur;
        const nextPositions = { ...cur.positions };
        const nextMeta = { ...cur.node_meta };
        const pinnedIds = new Set(cur.pinnedNotes.map((n) => n.id));
        const nextPinned = cur.pinnedNotes.map((n) => {
          if (cur.node_meta[n.id]?.parentId === groupId) {
            return { ...n, x: group.x + n.x, y: group.y + n.y };
          }
          return n;
        });
        for (const [nodeId, meta] of Object.entries(cur.node_meta)) {
          if (meta.parentId === groupId) {
            if (!pinnedIds.has(nodeId) && nextPositions[nodeId]) {
              nextPositions[nodeId] = {
                x: group.x + nextPositions[nodeId].x,
                y: group.y + nextPositions[nodeId].y,
              };
            }
            const rest = { ...meta };
            delete rest.parentId;
            if (Object.keys(rest).length === 0) {
              delete nextMeta[nodeId];
            } else {
              nextMeta[nodeId] = rest;
            }
          }
        }
        return {
          ...cur,
          groups: cur.groups.filter((g) => g.id !== groupId),
          positions: nextPositions,
          pinnedNotes: nextPinned,
          node_meta: nextMeta,
        };
      });
    },

    setNodeParent: (graphId, nodeId, parentId, nextPosition, isPinnedNote = false) => {
      patchGraph(graphId, (cur) => {
        const snapped = { x: snapToGridValue(nextPosition.x), y: snapToGridValue(nextPosition.y) };
        const nextMeta = { ...cur.node_meta };
        const existing = { ...(nextMeta[nodeId] ?? {}) };
        if (parentId) {
          existing.parentId = parentId;
          nextMeta[nodeId] = existing;
        } else {
          delete existing.parentId;
          if (Object.keys(existing).length === 0) delete nextMeta[nodeId];
          else nextMeta[nodeId] = existing;
        }
        if (isPinnedNote) {
          return {
            ...cur,
            pinnedNotes: cur.pinnedNotes.map((n) =>
              n.id === nodeId ? { ...n, x: snapped.x, y: snapped.y } : n,
            ),
            node_meta: nextMeta,
          };
        }
        return {
          ...cur,
          positions: { ...cur.positions, [nodeId]: snapped },
          node_meta: nextMeta,
        };
      });
    },

    detachNodesFromGroup: (graphId, nodeIds, currentPositions) => {
      if (!graphId || nodeIds.length === 0) return;
      patchGraph(graphId, (cur) => {
        const nextPositions = { ...cur.positions };
        const nextMeta = { ...cur.node_meta };
        const pinnedIds = new Set(cur.pinnedNotes.map((n) => n.id));
        const pinnedUpdates: Record<string, BoardPoint> = {};

        for (const id of nodeIds) {
          const meta = nextMeta[id];
          if (!meta?.parentId) continue;
          const relPos = currentPositions[id] ?? cur.positions[id] ?? { x: 16, y: 48 };
          const abs = toAbsolutePoint(relPos, meta.parentId, cur.groups);
          if (pinnedIds.has(id)) {
            pinnedUpdates[id] = abs;
          } else {
            nextPositions[id] = abs;
          }
          const cleaned = { ...meta };
          delete cleaned.parentId;
          if (Object.keys(cleaned).length === 0) delete nextMeta[id];
          else nextMeta[id] = cleaned;
        }

        const nextPinned =
          Object.keys(pinnedUpdates).length > 0
            ? cur.pinnedNotes.map((n) =>
                pinnedUpdates[n.id] ? { ...n, ...pinnedUpdates[n.id] } : n,
              )
            : cur.pinnedNotes;

        return {
          ...cur,
          positions: nextPositions,
          pinnedNotes: nextPinned,
          node_meta: nextMeta,
        };
      });
    },

    updateNodeMeta: (graphId, nodeIds, patch) => {
      if (!graphId || nodeIds.length === 0) return;
      patchGraph(graphId, (cur) => {
        const nextMeta = { ...cur.node_meta };
        for (const id of nodeIds) {
          nextMeta[id] = { ...(nextMeta[id] ?? {}), ...patch };
        }
        return { ...cur, node_meta: nextMeta };
      });
    },

    batchRecolorSelection: (graphId, selection, color) => {
      if (!graphId) return;
      const pinnedSet = new Set(selection.pinnedNoteIds ?? []);
      const nodeIds = selection.nodeIds ?? [];
      if (pinnedSet.size === 0 && nodeIds.length === 0) return;
      patchGraph(graphId, (cur) => {
        const nextPinned =
          pinnedSet.size > 0
            ? cur.pinnedNotes.map((n) => (pinnedSet.has(n.id) ? { ...n, color } : n))
            : cur.pinnedNotes;
        const nextMeta = { ...cur.node_meta };
        for (const id of nodeIds) {
          nextMeta[id] = { ...(nextMeta[id] ?? {}), color };
        }
        return {
          ...cur,
          pinnedNotes: nextPinned,
          node_meta: nextMeta,
        };
      });
    },

    adjustNodeLayer: (graphId, nodeIds, direction) => {
      if (!graphId || nodeIds.length === 0) return;
      patchGraph(graphId, (cur) => {
        const existingZ = Object.values(cur.node_meta)
          .map((m) => m.zIndex)
          .filter((z): z is number => typeof z === "number");
        const maxZ = existingZ.length > 0 ? Math.max(...existingZ, 1) : 1;
        const minZ = existingZ.length > 0 ? Math.min(...existingZ, 0) : 0;
        const targetZ = direction === "front" ? maxZ + 1 : Math.max(-2, minZ - 1);
        const nextMeta = { ...cur.node_meta };
        for (const id of nodeIds) {
          nextMeta[id] = { ...(nextMeta[id] ?? {}), zIndex: targetZ };
        }
        return { ...cur, node_meta: nextMeta };
      });
    },

    applyAlignment: (graphId, items, kind, pinnedNoteIds) => {
      const aligned = computeAlignedPositions(items, kind);
      const keys = Object.keys(aligned);
      if (keys.length === 0) return false;
      patchGraph(graphId, (cur) => {
        const nextPositions = { ...cur.positions };
        const pinnedUpdates: Record<string, BoardPoint> = {};
        for (const [id, pt] of Object.entries(aligned)) {
          if (pinnedNoteIds.has(id)) {
            pinnedUpdates[id] = pt;
          } else {
            nextPositions[id] = pt;
          }
        }
        const nextPinned =
          Object.keys(pinnedUpdates).length > 0
            ? cur.pinnedNotes.map((n) =>
                pinnedUpdates[n.id] ? { ...n, x: pinnedUpdates[n.id].x, y: pinnedUpdates[n.id].y } : n,
              )
            : cur.pinnedNotes;
        return {
          ...cur,
          positions: nextPositions,
          pinnedNotes: nextPinned,
        };
      });
      return true;
    },

    deleteOverlaySelection: (graphId, selection) => {
      const stageSet = new Set(selection.stageIds ?? []);
      const groupSet = new Set(selection.groupIds ?? []);
      const pinnedSet = new Set(selection.pinnedNoteIds ?? []);
      const edgeSet = new Set(selection.customEdgeIds ?? []);
      const stackSet = new Set(selection.stackIds ?? []);
      const dividerSet = new Set(selection.dividerIds ?? []);
      const hideIds = selection.hideNodeIds ?? [];
      const hideSet = new Set(hideIds);
      if (
        stageSet.size === 0 &&
        groupSet.size === 0 &&
        pinnedSet.size === 0 &&
        edgeSet.size === 0 &&
        stackSet.size === 0 &&
        dividerSet.size === 0 &&
        hideSet.size === 0
      ) {
        return;
      }
      patchGraph(graphId, (cur) => {
        const nextPositions = { ...cur.positions };
        const nextMeta = { ...cur.node_meta };
        const groupMap = new Map(cur.groups.map((g) => [g.id, g]));
        const pinnedIds = new Set(cur.pinnedNotes.map((n) => n.id));

        // Convert children of deleted groups back to absolute coords
        const promotedPinned: Record<string, BoardPoint> = {};
        for (const [nodeId, meta] of Object.entries(cur.node_meta)) {
          if (meta.parentId && groupSet.has(meta.parentId)) {
            const grp = groupMap.get(meta.parentId);
            if (grp) {
              if (pinnedIds.has(nodeId)) {
                const pn = cur.pinnedNotes.find((n) => n.id === nodeId);
                if (pn) promotedPinned[nodeId] = { x: grp.x + pn.x, y: grp.y + pn.y };
              } else if (nextPositions[nodeId]) {
                nextPositions[nodeId] = {
                  x: grp.x + nextPositions[nodeId].x,
                  y: grp.y + nextPositions[nodeId].y,
                };
              }
            }
            const cleaned = { ...meta };
            delete cleaned.parentId;
            if (Object.keys(cleaned).length === 0) delete nextMeta[nodeId];
            else nextMeta[nodeId] = cleaned;
          }
        }
        for (const pnId of pinnedSet) {
          delete nextMeta[pnId];
        }

        return {
          ...cur,
          positions: nextPositions,
          node_meta: nextMeta,
          stages: cur.stages.filter((s) => !stageSet.has(s.id)),
          groups: cur.groups.filter((g) => !groupSet.has(g.id)),
          dividers: cur.dividers.filter((d) => !dividerSet.has(d.id)),
          stacks: cur.stacks
            .filter((st) => !stackSet.has(st.id))
            .map((st) => ({
              ...st,
              itemIds: st.itemIds.filter((id) => !pinnedSet.has(id)),
            })),
          pinnedNotes: cur.pinnedNotes
            .filter((n) => !pinnedSet.has(n.id))
            .map((n) => {
              const moved = promotedPinned[n.id] ? { ...n, ...promotedPinned[n.id] } : n;
              if (moved.stackId && stackSet.has(moved.stackId)) {
                const { stackId: _drop, ...rest } = moved;
                return rest;
              }
              return moved;
            }),
          customEdges: cur.customEdges.filter(
            (e) =>
              !edgeSet.has(e.id) &&
              !pinnedSet.has(e.from) &&
              !pinnedSet.has(e.to) &&
              !stackSet.has(e.from) &&
              !stackSet.has(e.to),
          ),
          hiddenNodeIds:
            hideSet.size > 0
              ? Array.from(new Set([...(cur.hiddenNodeIds ?? []), ...hideIds]))
              : cur.hiddenNodeIds,
          pinnedKnowledgeIds:
            hideSet.size > 0 && cur.pinnedKnowledgeIds
              ? cur.pinnedKnowledgeIds.filter((id) => !hideSet.has(id))
              : cur.pinnedKnowledgeIds,
        };
      });
    },

    addCustomEdge: (graphId, { from, to, label, color, curve, directed, animated }) => {
      if (!graphId || !from || !to || from === to) return null;
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const cleanLabel = label.trim();
      const exists = cur.customEdges.some(
        (e) => e.from === from && e.to === to && e.label === cleanLabel,
      );
      if (exists) return null;
      const edge: BoardCustomEdge = {
        id: `cedge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        from,
        to,
        label: cleanLabel,
        color,
        curve: curve ?? "bezier",
        directed: directed ?? true,
        animated: animated ?? false,
      };
      patchGraph(graphId, (c) => ({ ...c, customEdges: [...c.customEdges, edge] }));
      return edge;
    },

    updateCustomEdge: (graphId, edgeId, patch) => {
      if (!graphId || !edgeId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        customEdges: cur.customEdges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
      }));
    },

    reverseCustomEdge: (graphId, edgeId) => {
      if (!graphId || !edgeId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        customEdges: cur.customEdges.map((e) =>
          e.id === edgeId ? { ...e, from: e.to, to: e.from } : e,
        ),
      }));
    },

    removeCustomEdge: (graphId, edgeId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        customEdges: cur.customEdges.filter((e) => e.id !== edgeId),
      }));
    },

    addPinnedNote: (
      graphId,
      {
        title,
        body,
        color,
        x,
        y,
        width,
        height,
        collapsed,
        kind,
        tableVersion,
        heading,
        stackId,
        imageUrl,
        imageAlt,
        linkUrl,
        sourceAnchor,
      },
    ) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.pinnedNotes.length;
      const resolvedColor = color || cur.defaultCardColor || CARD_COLOR_PALETTE[0].value;
      const snap = cur.snapToGrid !== false;
      const posX = x ?? 80 + (idx % 3) * 260;
      const posY = y ?? 80 + Math.floor(idx / 3) * 160;
      const note: BoardPinnedNote = {
        id: `pnote-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title.trim(),
        body: kind === "table" ? body : body.trim(),
        color: resolvedColor,
        x: snap ? snapToGridValue(posX) : Math.round(posX),
        y: snap ? snapToGridValue(posY) : Math.round(posY),
        ...(width ? { width: clampCardWidth(width, kind) } : {}),
        ...(height !== undefined ? { height: clampCardHeight(height) } : {}),
        ...(collapsed ? { collapsed: true } : {}),
        ...(kind ? { kind } : {}),
        ...(kind === "table"
          ? {
              tableVersion:
                typeof tableVersion === "number" && Number.isInteger(tableVersion) && tableVersion >= 1
                  ? tableVersion
                  : 1,
            }
          : tableVersion !== undefined
            ? { tableVersion }
            : {}),
        ...(heading ? { heading } : {}),
        ...(stackId ? { stackId } : {}),
        ...(imageUrl?.trim() ? { imageUrl: imageUrl.trim() } : {}),
        ...(imageAlt?.trim() ? { imageAlt: imageAlt.trim() } : {}),
        ...(linkUrl?.trim() ? { linkUrl: linkUrl.trim() } : {}),
        ...(sourceAnchor ? { sourceAnchor } : {}),
      };
      patchGraph(graphId, (c) => ({
        ...c,
        pinnedNotes: [...c.pinnedNotes, note],
        stacks: stackId
          ? c.stacks.map((st) =>
              st.id === stackId && !st.itemIds.includes(note.id)
                ? { ...st, itemIds: [...st.itemIds, note.id] }
                : st,
            )
          : c.stacks,
      }));
      return note;
    },

    spawnConnectedNote: (graphId, { fromId, edgeLabel, edgeColor, edgeCurve, edgeDirected, note: input }) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.pinnedNotes.length;
      const resolvedColor = input.color || cur.defaultCardColor || CARD_COLOR_PALETTE[0].value;
      const snap = cur.snapToGrid !== false;
      const posX = input.x ?? 80 + (idx % 3) * 260;
      const posY = input.y ?? 80 + Math.floor(idx / 3) * 160;
      const note: BoardPinnedNote = {
        id: `pnote-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: input.title.trim(),
        body: input.body.trim(),
        color: resolvedColor,
        x: snap ? snapToGridValue(posX) : Math.round(posX),
        y: snap ? snapToGridValue(posY) : Math.round(posY),
        ...(input.width ? { width: Math.max(148, Math.min(520, Math.round(input.width))) } : {}),
        ...(input.collapsed ? { collapsed: true } : {}),
        ...(input.kind ? { kind: input.kind } : {}),
        ...(input.heading ? { heading: input.heading } : {}),
      };
      const edge: BoardCustomEdge | null =
        fromId && fromId !== note.id
          ? {
              id: `cedge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              from: fromId,
              to: note.id,
              label: edgeLabel.trim(),
              color: edgeColor,
              curve: edgeCurve ?? "bezier",
              directed: edgeDirected ?? true,
              animated: false,
            }
          : null;
      patchGraph(graphId, (c) => ({
        ...c,
        pinnedNotes: [...c.pinnedNotes, note],
        customEdges: edge ? [...c.customEdges, edge] : c.customEdges,
      }));
      return note;
    },

    updatePinnedNote: (graphId, noteId, patch) => {
      if (!graphId || !noteId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        pinnedNotes: cur.pinnedNotes.map((n) => {
          if (n.id !== noteId) return n;
          const resolvedKind = patch.kind ?? n.kind;
          const nextPatch = {
            ...patch,
            ...(patch.width !== undefined
              ? { width: clampCardWidth(patch.width, resolvedKind) }
              : {}),
            ...(patch.height !== undefined ? { height: clampCardHeight(patch.height) } : {}),
          };
          return { ...n, ...nextPatch };
        }),
      }));
    },

    setCanvasAppearance: (graphId, patch) => {
      if (!graphId) return;
      patchGraph(
        graphId,
        (cur) => ({
          ...cur,
          ...(patch.canvasBg !== undefined ? { canvasBg: patch.canvasBg } : {}),
          ...(patch.canvasTint !== undefined ? { canvasTint: patch.canvasTint } : {}),
          ...(patch.snapToGrid !== undefined ? { snapToGrid: patch.snapToGrid } : {}),
          ...(patch.defaultCardColor !== undefined
            ? { defaultCardColor: patch.defaultCardColor }
            : {}),
          ...(patch.viewMode !== undefined ? { viewMode: patch.viewMode } : {}),
        }),
        false,
      );
    },

    addStroke: (graphId, { points, color, width, kind, opacity }) => {
      if (!graphId || points.length < 2) return null;
      const simplified = simplifyStrokePoints(points, kind === "highlighter" ? 2.5 : 1.5);
      if (simplified.length < 2) return null;
      const stroke: BoardStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        points: simplified,
        color,
        width: Math.max(1, Math.min(36, width)),
        kind,
        ...(opacity !== undefined ? { opacity } : {}),
      };
      patchGraph(graphId, (cur) => ({
        ...cur,
        strokes: [...(cur.strokes ?? []), stroke],
      }));
      return stroke;
    },

    removeStroke: (graphId, strokeId) => {
      if (!graphId || !strokeId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        strokes: (cur.strokes ?? []).filter((s) => s.id !== strokeId),
      }));
    },

    clearStrokes: (graphId) => {
      if (!graphId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        strokes: [],
      }));
    },

    hideNodes: (graphId, nodeIds) => {
      if (!graphId || nodeIds.length === 0) return;
      const hideSet = new Set(nodeIds);
      patchGraph(graphId, (cur) => ({
        ...cur,
        hiddenNodeIds: Array.from(new Set([...(cur.hiddenNodeIds ?? []), ...nodeIds])),
        pinnedKnowledgeIds: (cur.pinnedKnowledgeIds ?? []).filter((id) => !hideSet.has(id)),
      }));
    },

    showNodes: (graphId, nodeIds, targetPos, parentGroupId) => {
      if (!graphId || nodeIds.length === 0) return;
      const showSet = new Set(nodeIds);
      patchGraph(graphId, (cur) => {
        const shouldSnap = cur.snapToGrid !== false;
        const coord = (v: number) => (shouldSnap ? snapToGridValue(v) : Math.round(v));
        const nextPositions = { ...cur.positions };
        if (targetPos) {
          nodeIds.forEach((id, idx) => {
            nextPositions[id] = {
              x: coord(targetPos.x + (idx % 3) * 240),
              y: coord(targetPos.y + Math.floor(idx / 3) * 116),
            };
          });
        }
        const nextMeta =
          parentGroupId !== undefined ? { ...cur.node_meta } : cur.node_meta;
        if (parentGroupId !== undefined) {
          for (const id of nodeIds) {
            const existing = { ...(nextMeta[id] ?? {}) };
            if (parentGroupId) {
              existing.parentId = parentGroupId;
              nextMeta[id] = existing;
            } else {
              delete existing.parentId;
              if (Object.keys(existing).length === 0) delete nextMeta[id];
              else nextMeta[id] = existing;
            }
          }
        }
        return {
          ...cur,
          positions: nextPositions,
          node_meta: nextMeta,
          hiddenNodeIds: (cur.hiddenNodeIds ?? []).filter((id) => !showSet.has(id)),
          pinnedKnowledgeIds: Array.from(new Set([...(cur.pinnedKnowledgeIds ?? []), ...nodeIds])),
        };
      });
    },

    showAllHiddenNodes: (graphId) => {
      if (!graphId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        hiddenNodeIds: [],
      }));
    },

    movePinnedNote: (graphId, noteId, pos) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        pinnedNotes: cur.pinnedNotes.map((n) =>
          n.id === noteId ? { ...n, x: snapToGridValue(pos.x), y: snapToGridValue(pos.y) } : n,
        ),
      }));
    },

    removePinnedNote: (graphId, noteId) => {
      patchGraph(graphId, (cur) => {
        const nextMeta = { ...cur.node_meta };
        delete nextMeta[noteId];
        return {
          ...cur,
          node_meta: nextMeta,
          pinnedNotes: cur.pinnedNotes.filter((n) => n.id !== noteId),
          stacks: cur.stacks.map((st) => ({
            ...st,
            itemIds: st.itemIds.filter((id) => id !== noteId),
          })),
          customEdges: cur.customEdges.filter((e) => e.from !== noteId && e.to !== noteId),
        };
      });
    },

    addStack: (graphId, input) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.stacks.length;
      const stack: BoardStack = {
        id: `stack-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: input?.title?.trim() || `卡片栈 ${idx + 1}`,
        color: input?.color || STAGE_COLORS[(idx + 1) % STAGE_COLORS.length],
        x: snapToGridValue(input?.x ?? 120 + (idx % 3) * 320),
        y: snapToGridValue(input?.y ?? 100 + Math.floor(idx / 3) * 280),
        width: Math.max(230, Math.round(input?.width ?? 272)),
        collapsed: false,
        itemIds: input?.itemIds ? Array.from(new Set(input.itemIds)) : [],
      };
      const itemSet = new Set(stack.itemIds);
      patchGraph(graphId, (c) => ({
        ...c,
        stacks: [...c.stacks, stack],
        pinnedNotes:
          itemSet.size > 0
            ? c.pinnedNotes.map((n) => (itemSet.has(n.id) ? { ...n, stackId: stack.id } : n))
            : c.pinnedNotes,
      }));
      return stack;
    },

    updateStack: (graphId, stackId, patch) => {
      if (!graphId || !stackId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        stacks: cur.stacks.map((st) =>
          st.id === stackId
            ? {
                ...st,
                ...patch,
                x: patch.x !== undefined ? snapToGridValue(patch.x) : st.x,
                y: patch.y !== undefined ? snapToGridValue(patch.y) : st.y,
                width: patch.width !== undefined ? Math.max(230, snapToGridValue(patch.width)) : st.width,
              }
            : st,
        ),
      }));
    },

    moveStack: (graphId, stackId, pos) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        stacks: cur.stacks.map((st) =>
          st.id === stackId ? { ...st, x: snapToGridValue(pos.x), y: snapToGridValue(pos.y) } : st,
        ),
      }));
    },

    removeStack: (graphId, stackId) => {
      patchGraph(graphId, (cur) => {
        const target = cur.stacks.find((s) => s.id === stackId);
        let offsetIdx = 0;
        return {
          ...cur,
          stacks: cur.stacks.filter((st) => st.id !== stackId),
          pinnedNotes: cur.pinnedNotes.map((n) => {
            if (n.stackId !== stackId) return n;
            const { stackId: _drop, ...rest } = n;
            const yOffset = offsetIdx * 116;
            offsetIdx += 1;
            return {
              ...rest,
              x: snapToGridValue((target?.x ?? n.x) + 12),
              y: snapToGridValue((target?.y ?? n.y) + 44 + yOffset),
            };
          }),
          customEdges: cur.customEdges.filter((e) => e.from !== stackId && e.to !== stackId),
        };
      });
    },

    attachNoteToStack: (graphId, noteId, stackId, targetPos) => {
      if (!graphId || !noteId) return;
      patchGraph(graphId, (cur) => {
        const shouldSnap = cur.snapToGrid !== false;
        const coord = (v: number) => (shouldSnap ? snapToGridValue(v) : Math.round(v));
        return {
          ...cur,
          stacks: cur.stacks.map((st) => {
            const filtered = st.itemIds.filter((id) => id !== noteId);
            if (stackId && st.id === stackId) {
              return { ...st, itemIds: [...filtered, noteId] };
            }
            return { ...st, itemIds: filtered };
          }),
          pinnedNotes: cur.pinnedNotes.map((n) => {
            if (n.id !== noteId) return n;
            const posPatch = targetPos ? { x: coord(targetPos.x), y: coord(targetPos.y) } : {};
            if (!stackId) {
              const { stackId: _drop, ...rest } = n;
              return { ...rest, ...posPatch };
            }
            return { ...n, ...posPatch, stackId };
          }),
        };
      });
    },

    addDivider: (graphId, input) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const idx = cur.dividers.length;
      const divider: BoardDivider = {
        id: `div-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: input?.title?.trim() || `章节 ${idx + 1}`,
        color: input?.color || STAGE_COLORS[(idx + 1) % STAGE_COLORS.length],
        ...(input?.x !== undefined ? { x: snapToGridValue(input.x) } : {}),
        y: snapToGridValue(input?.y ?? 260 + idx * 360),
      };
      patchGraph(graphId, (c) => ({ ...c, dividers: [...c.dividers, divider] }));
      return divider;
    },

    updateDivider: (graphId, dividerId, patch) => {
      if (!graphId || !dividerId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        dividers: cur.dividers.map((d) =>
          d.id === dividerId
            ? {
                ...d,
                ...patch,
                ...(patch.x !== undefined ? { x: snapToGridValue(patch.x) } : {}),
                y: patch.y !== undefined ? snapToGridValue(patch.y) : d.y,
              }
            : d,
        ),
      }));
    },

    removeDivider: (graphId, dividerId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        dividers: cur.dividers.filter((d) => d.id !== dividerId),
      }));
    },

    undo: (graphId) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const result = undoBoardHistory(get().historyByGraph[graphId], cur);
      if (!result) return false;
      const nextByGraph = { ...get().byGraph, [graphId]: result.overlay };
      saveBoards(nextByGraph);
      set((state) => ({
        byGraph: nextByGraph,
        historyByGraph: { ...state.historyByGraph, [graphId]: result.history },
      }));
      scheduleSync(graphId);
      return true;
    },

    redo: (graphId) => {
      const cur = normalizeBoardOverlay(get().byGraph[graphId] ?? emptyOverlay());
      const result = redoBoardHistory(get().historyByGraph[graphId], cur);
      if (!result) return false;
      const nextByGraph = { ...get().byGraph, [graphId]: result.overlay };
      saveBoards(nextByGraph);
      set((state) => ({
        byGraph: nextByGraph,
        historyByGraph: { ...state.historyByGraph, [graphId]: result.history },
      }));
      scheduleSync(graphId);
      return true;
    },

    flushPendingSync: async () => {
      const graphIds = new Set<string>([
        ...syncTimers.keys(),
        ...dirtyGraphs.values(),
        ...failedGraphs.values(),
        ...inFlightGraphs.values(),
      ]);
      if (graphIds.size === 0) return;
      for (const graphId of graphIds) {
        const timer = syncTimers.get(graphId);
        if (timer) {
          clearTimeout(timer);
          syncTimers.delete(graphId);
        }
      }
      const results = await Promise.allSettled(
        Array.from(graphIds).map(async (graphId) => {
          if (inFlightGraphs.has(graphId)) {
            const pending = inFlightPromises.get(graphId);
            if (pending) await pending;
            if (dirtyGraphs.has(graphId) || failedGraphs.has(graphId)) {
              await flushSync(graphId, { rethrow: true });
            }
          } else {
            await flushSync(graphId, { rethrow: true });
          }
        }),
      );
      const rejected = results.find((r) => r.status === "rejected");
      if (rejected && rejected.status === "rejected") {
        throw rejected.reason;
      }
    },

    hydrateFromWorkspace: (boards) => {
      const current = get();
      const nextByGraph: Record<string, GraphBoardOverlay> = {};
      const nextVersions: Record<string, number> = { ...current.versionByGraph };
      const historyByGraph = { ...current.historyByGraph };
      for (const [graphId, entry] of Object.entries(boards)) {
        const previous = current.versionByGraph[graphId] ?? 0;
        if ((hasPendingBoardSync(graphId) || entry.version < previous) && current.byGraph[graphId]) {
          nextByGraph[graphId] = current.byGraph[graphId];
        } else {
          if (previous !== entry.version) delete historyByGraph[graphId];
          nextVersions[graphId] = entry.version;
          nextByGraph[graphId] = normalizeBoardOverlay(entry.overlay);
        }
      }
      for (const [graphId, overlay] of Object.entries(current.byGraph)) {
        if (!nextByGraph[graphId] && hasPendingBoardSync(graphId)) {
          nextByGraph[graphId] = overlay;
        }
      }
      saveBoards(nextByGraph);
      set({ byGraph: nextByGraph, versionByGraph: nextVersions, historyByGraph });
    },
  };
});

registerPendingFlush("boards", () => useBoardStore.getState().flushPendingSync());
