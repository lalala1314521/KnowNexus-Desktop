import { create } from "zustand";
import { api, ApiHttpError } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";

export type BoardPoint = { x: number; y: number };

export type BoardStageZone = {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BoardCustomEdge = {
  id: string;
  from: string;
  to: string;
  label: string;
  color: string;
};

export type BoardPinnedNote = {
  id: string;
  title: string;
  body: string;
  color: string;
  x: number;
  y: number;
};

export type GraphBoardOverlay = {
  positions: Record<string, BoardPoint>;
  stages: BoardStageZone[];
  customEdges: BoardCustomEdge[];
  pinnedNotes: BoardPinnedNote[];
};

const STORAGE_KEY = "nexus-v2-investigation-boards";

export const STAGE_COLORS = [
  "#1e56a0",
  "#0f766e",
  "#d97706",
  "#7c3aed",
  "#be185d",
] as const;

export const CLUE_EDGE_PRESETS = [
  { label: "推演", color: "#1e56a0" },
  { label: "支撑", color: "#16794c" },
  { label: "矛盾", color: "#c23632" },
  { label: "待证", color: "#d97706" },
] as const;

export const EMPTY_BOARD_OVERLAY: GraphBoardOverlay = Object.freeze({
  positions: {},
  stages: [],
  customEdges: [],
  pinnedNotes: [],
});

export function emptyOverlay(): GraphBoardOverlay {
  return { positions: {}, stages: [], customEdges: [], pinnedNotes: [] };
}

export function normalizeBoardOverlay(raw: unknown): GraphBoardOverlay {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyOverlay();
  const obj = raw as Partial<GraphBoardOverlay>;
  return {
    positions:
      obj.positions && typeof obj.positions === "object" && !Array.isArray(obj.positions)
        ? obj.positions
        : {},
    stages: Array.isArray(obj.stages) ? obj.stages : [],
    customEdges: Array.isArray(obj.customEdges) ? obj.customEdges : [],
    pinnedNotes: Array.isArray(obj.pinnedNotes) ? obj.pinnedNotes : [],
  };
}

function loadBoards(): Record<string, GraphBoardOverlay> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, GraphBoardOverlay>;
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
const dirtyGraphs = new Set<string>();

export function hasPendingBoardSync(graphId: string): boolean {
  return syncTimers.has(graphId) || inFlightGraphs.has(graphId) || dirtyGraphs.has(graphId);
}

type BoardStoreState = {
  byGraph: Record<string, GraphBoardOverlay>;
  versionByGraph: Record<string, number>;
  setNodePosition: (graphId: string, nodeId: string, pos: BoardPoint) => void;
  resetNodePositions: (graphId: string) => void;
  addStage: (graphId: string, title?: string) => BoardStageZone;
  moveStage: (graphId: string, stageId: string, pos: BoardPoint) => void;
  removeStage: (graphId: string, stageId: string) => void;
  addCustomEdge: (
    graphId: string,
    input: { from: string; to: string; label: string; color: string },
  ) => BoardCustomEdge | null;
  removeCustomEdge: (graphId: string, edgeId: string) => void;
  addPinnedNote: (
    graphId: string,
    input: { title: string; body: string; color?: string; x?: number; y?: number },
  ) => BoardPinnedNote;
  movePinnedNote: (graphId: string, noteId: string, pos: BoardPoint) => void;
  removePinnedNote: (graphId: string, noteId: string) => void;
  hydrateFromWorkspace: (
    boards: Record<string, { overlay: GraphBoardOverlay; version: number }>,
  ) => void;
};

export const useBoardStore = create<BoardStoreState>((set, get) => {
  const flushSync = async (graphId: string): Promise<void> => {
    if (inFlightGraphs.has(graphId)) {
      dirtyGraphs.add(graphId);
      return;
    }
    const overlay = get().byGraph[graphId];
    if (!overlay) {
      dirtyGraphs.delete(graphId);
      return;
    }

    inFlightGraphs.add(graphId);
    dirtyGraphs.delete(graphId);
    const expectedVersion = get().versionByGraph[graphId] ?? 0;

    try {
      const saved = await api.workspaceUpsertBoardOverlay(
        graphId,
        overlay as unknown as Record<string, unknown>,
        expectedVersion,
      );
      set((state) => ({
        versionByGraph: { ...state.versionByGraph, [graphId]: saved.version },
      }));
      desktopBridge.window.emitStateSync("boards", graphId);
    } catch (err) {
      // Only reconcile from server on genuine 409 version conflict; preserve local state on offline/5xx.
      if (err instanceof ApiHttpError && err.status === 409) {
        try {
          const latest = await api.workspaceGetBoardOverlay(graphId);
          if (latest) {
            if (dirtyGraphs.has(graphId)) {
              // User kept editing while conflict happened: adopt latest server version so next flush succeeds.
              set((state) => ({
                versionByGraph: { ...state.versionByGraph, [graphId]: latest.version },
              }));
            } else {
              const merged = normalizeBoardOverlay(latest.payload);
              set((state) => {
                const nextByGraph = { ...state.byGraph, [graphId]: merged };
                saveBoards(nextByGraph);
                return {
                  byGraph: nextByGraph,
                  versionByGraph: { ...state.versionByGraph, [graphId]: latest.version },
                };
              });
            }
          }
        } catch {
          // Ignore follow-up read failure cleanly.
        }
      }
    } finally {
      inFlightGraphs.delete(graphId);
      if (dirtyGraphs.has(graphId) && !syncTimers.has(graphId)) {
        void flushSync(graphId);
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
  ) => {
    const cur = get().byGraph[graphId] ?? emptyOverlay();
    const next = { ...get().byGraph, [graphId]: updater(cur) };
    saveBoards(next);
    set({ byGraph: next });
    scheduleSync(graphId);
  };

  return {
    byGraph: loadBoards(),
    versionByGraph: {},

    setNodePosition: (graphId, nodeId, pos) => {
      if (!graphId || !nodeId) return;
      patchGraph(graphId, (cur) => ({
        ...cur,
        positions: {
          ...cur.positions,
          [nodeId]: { x: Math.round(pos.x), y: Math.round(pos.y) },
        },
      }));
    },

    resetNodePositions: (graphId) => {
      if (!graphId) return;
      patchGraph(graphId, (cur) => ({ ...cur, positions: {} }));
    },

    addStage: (graphId, title) => {
      const cur = get().byGraph[graphId] ?? emptyOverlay();
      const idx = cur.stages.length;
      const stage: BoardStageZone = {
        id: `stage-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title?.trim() || `Stage ${idx + 1} · 推理分区`,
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
          s.id === stageId ? { ...s, x: Math.round(pos.x), y: Math.round(pos.y) } : s,
        ),
      }));
    },

    removeStage: (graphId, stageId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        stages: cur.stages.filter((s) => s.id !== stageId),
      }));
    },

    addCustomEdge: (graphId, { from, to, label, color }) => {
      if (!graphId || !from || !to || from === to) return null;
      const cur = get().byGraph[graphId] ?? emptyOverlay();
      const exists = cur.customEdges.some(
        (e) => e.from === from && e.to === to && e.label === label,
      );
      if (exists) return null;
      const edge: BoardCustomEdge = {
        id: `cedge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        from,
        to,
        label: label.trim() || "推演",
        color,
      };
      patchGraph(graphId, (c) => ({ ...c, customEdges: [...c.customEdges, edge] }));
      return edge;
    },

    removeCustomEdge: (graphId, edgeId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        customEdges: cur.customEdges.filter((e) => e.id !== edgeId),
      }));
    },

    addPinnedNote: (graphId, { title, body, color = "#d97706", x, y }) => {
      const cur = get().byGraph[graphId] ?? emptyOverlay();
      const idx = cur.pinnedNotes.length;
      const note: BoardPinnedNote = {
        id: `pnote-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: title.trim() || "推理便签",
        body: body.trim(),
        color,
        x: x ?? 80 + (idx % 3) * 260,
        y: y ?? 80 + Math.floor(idx / 3) * 160,
      };
      patchGraph(graphId, (c) => ({ ...c, pinnedNotes: [...c.pinnedNotes, note] }));
      return note;
    },

    movePinnedNote: (graphId, noteId, pos) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        pinnedNotes: cur.pinnedNotes.map((n) =>
          n.id === noteId ? { ...n, x: Math.round(pos.x), y: Math.round(pos.y) } : n,
        ),
      }));
    },

    removePinnedNote: (graphId, noteId) => {
      patchGraph(graphId, (cur) => ({
        ...cur,
        pinnedNotes: cur.pinnedNotes.filter((n) => n.id !== noteId),
        customEdges: cur.customEdges.filter((e) => e.from !== noteId && e.to !== noteId),
      }));
    },

    hydrateFromWorkspace: (boards) => {
      const current = get();
      const nextByGraph: Record<string, GraphBoardOverlay> = {};
      const nextVersions: Record<string, number> = { ...current.versionByGraph };
      for (const [graphId, entry] of Object.entries(boards)) {
        nextVersions[graphId] = entry.version;
        if (hasPendingBoardSync(graphId) && current.byGraph[graphId]) {
          nextByGraph[graphId] = current.byGraph[graphId];
        } else {
          nextByGraph[graphId] = normalizeBoardOverlay(entry.overlay);
        }
      }
      // Preserve any local-only board that still has an uncommitted edit in progress.
      for (const [graphId, overlay] of Object.entries(current.byGraph)) {
        if (!nextByGraph[graphId] && hasPendingBoardSync(graphId)) {
          nextByGraph[graphId] = overlay;
        }
      }
      saveBoards(nextByGraph);
      set({ byGraph: nextByGraph, versionByGraph: nextVersions });
    },
  };
});
