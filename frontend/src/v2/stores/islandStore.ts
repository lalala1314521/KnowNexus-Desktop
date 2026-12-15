import { create } from "zustand";
import { api } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { reportWriteFailure } from "./uiStore";

export type IslandPluginId = "ask" | "notes" | "radar" | "typography" | "toc";
export type IslandDisplayMode = "closed" | "floating" | "docked-right";

export type IslandWindowState = {
  id: IslandPluginId;
  mode: IslandDisplayMode;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
};

const STORAGE_KEY = "nexus-v2-islands";
export const ISLAND_LAYOUT_KEY = "reader-islands";
export const ISLAND_Z_MIN = 30;
export const ISLAND_Z_MAX = 34;

const ISLAND_IDS: ReadonlyArray<IslandPluginId> = ["toc", "typography", "radar", "notes", "ask"];

/**
 * Re-pack all island z-indices into the bounded range [30..34] while preserving
 * their relative stacking order (and optionally promoting `topId` to the front).
 * Guarantees floating islands never exceed z-50 modals or CommandPalette.
 */
export function normalizeIslandZIndices(
  islands: Record<IslandPluginId, IslandWindowState>,
  topId?: IslandPluginId,
): Record<IslandPluginId, IslandWindowState> {
  const ordered = [...ISLAND_IDS].sort((a, b) => {
    if (topId) {
      if (a === topId) return 1;
      if (b === topId) return -1;
    }
    const za = Number.isFinite(islands[a]?.zIndex) ? islands[a].zIndex : ISLAND_Z_MIN;
    const zb = Number.isFinite(islands[b]?.zIndex) ? islands[b].zIndex : ISLAND_Z_MIN;
    if (za !== zb) return za - zb;
    return ISLAND_IDS.indexOf(a) - ISLAND_IDS.indexOf(b);
  });

  const next = { ...islands };
  ordered.forEach((key, idx) => {
    const zIndex = Math.min(ISLAND_Z_MAX, ISLAND_Z_MIN + idx);
    if (next[key].zIndex !== zIndex) {
      next[key] = { ...next[key], zIndex };
    }
  });
  return next;
}

function defaultIslands(): Record<IslandPluginId, IslandWindowState> {
  return {
    ask: {
      id: "ask",
      mode: "closed",
      x: 420,
      y: 72,
      width: 440,
      height: 560,
      zIndex: 32,
    },
    notes: {
      id: "notes",
      mode: "closed",
      x: 460,
      y: 88,
      width: 410,
      height: 540,
      zIndex: 31,
    },
    radar: {
      id: "radar",
      mode: "closed",
      x: 480,
      y: 92,
      width: 390,
      height: 500,
      zIndex: 31,
    },
    typography: {
      id: "typography",
      mode: "closed",
      x: 520,
      y: 96,
      width: 340,
      height: 440,
      zIndex: 30,
    },
    toc: {
      id: "toc",
      mode: "closed",
      x: 40,
      y: 88,
      width: 280,
      height: 460,
      zIndex: 30,
    },
  };
}

function parseIslandsRecord(raw: unknown): Record<IslandPluginId, IslandWindowState> {
  const base = defaultIslands();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const parsed = raw as Partial<Record<IslandPluginId, Partial<IslandWindowState>>>;
  for (const key of Object.keys(base) as IslandPluginId[]) {
    const item = parsed[key];
    if (!item || typeof item !== "object") continue;
    base[key] = {
      ...base[key],
      mode:
        item.mode === "floating" || item.mode === "docked-right" || item.mode === "closed"
          ? item.mode
          : base[key].mode,
      x: typeof item.x === "number" && Number.isFinite(item.x) ? item.x : base[key].x,
      y: typeof item.y === "number" && Number.isFinite(item.y) ? item.y : base[key].y,
      width:
        typeof item.width === "number" && Number.isFinite(item.width)
          ? Math.min(720, Math.max(260, item.width))
          : base[key].width,
      height:
        typeof item.height === "number" && Number.isFinite(item.height)
          ? Math.min(820, Math.max(280, item.height))
          : base[key].height,
      zIndex: typeof item.zIndex === "number" && Number.isFinite(item.zIndex) ? item.zIndex : base[key].zIndex,
    };
  }
  return normalizeIslandZIndices(base);
}

function loadIslands(): Record<IslandPluginId, IslandWindowState> {
  if (typeof window === "undefined") return defaultIslands();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultIslands();
    return parseIslandsRecord(JSON.parse(raw));
  } catch {
    return defaultIslands();
  }
}

let islandSyncTimer: ReturnType<typeof setTimeout> | null = null;
let islandSyncInFlight: Promise<void> | null = null;
let islandDirty = false;

async function syncIslandsNow(rethrow = false): Promise<void> {
  if (islandSyncTimer) {
    clearTimeout(islandSyncTimer);
    islandSyncTimer = null;
  }
  const latest = useIslandStore.getState().islands;
  const run = (async () => {
    try {
      await api.workspaceUpsertWindowLayout(
        ISLAND_LAYOUT_KEY,
        latest as unknown as Record<string, unknown>,
      );
      islandDirty = false;
      desktopBridge.window.emitStateSync("layouts", ISLAND_LAYOUT_KEY);
    } catch (err) {
      islandDirty = true;
      reportWriteFailure({
        scope: "island:layout",
        title: "保存浮窗布局失败",
        error: err,
        onRetry: () => syncIslandsNow(false),
      });
      if (rethrow) {
        throw err;
      }
    }
  })();
  islandSyncInFlight = run;
  try {
    await run;
  } finally {
    if (islandSyncInFlight === run) {
      islandSyncInFlight = null;
    }
  }
}

function saveIslands(islands: Record<IslandPluginId, IslandWindowState>, syncRemote = true): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(islands));
  } catch {
    // Ignore storage quota errors.
  }
  if (!syncRemote) return;
  islandDirty = true;
  if (islandSyncTimer) clearTimeout(islandSyncTimer);
  islandSyncTimer = setTimeout(() => {
    islandSyncTimer = null;
    void syncIslandsNow(false);
  }, 300);
}

type IslandStoreState = {
  islands: Record<IslandPluginId, IslandWindowState>;
  nextZ: number;
  openIsland: (id: IslandPluginId, preferredMode?: Exclude<IslandDisplayMode, "closed">) => void;
  closeIsland: (id: IslandPluginId) => void;
  toggleIsland: (id: IslandPluginId, preferredMode?: Exclude<IslandDisplayMode, "closed">) => void;
  setIslandMode: (id: IslandPluginId, mode: IslandDisplayMode) => void;
  moveIsland: (id: IslandPluginId, x: number, y: number, options?: { persist?: boolean }) => void;
  resizeIsland: (
    id: IslandPluginId,
    width: number,
    height: number,
    options?: { persist?: boolean },
  ) => void;
  commitIslandLayout: () => void;
  bringToFront: (id: IslandPluginId) => void;
  resetLayout: () => void;
  flushPendingSync: () => Promise<void>;
  hydrateFromWorkspace: (payload: Record<string, unknown>) => void;
};

const initial = loadIslands();

export const useIslandStore = create<IslandStoreState>((set, get) => ({
  islands: initial,
  nextZ: ISLAND_Z_MAX,

  openIsland: (id, preferredMode) => {
    const { islands } = get();
    const cur = islands[id];
    const mode: IslandDisplayMode =
      preferredMode ?? (cur.mode === "closed" ? "floating" : cur.mode);

    const draft: Record<IslandPluginId, IslandWindowState> = { ...islands };
    if (mode === "docked-right") {
      for (const key of Object.keys(draft) as IslandPluginId[]) {
        if (key !== id && draft[key].mode === "docked-right") {
          draft[key] = { ...draft[key], mode: "closed" };
        }
      }
    }
    draft[id] = { ...cur, mode };
    const nextIslands = normalizeIslandZIndices(draft, id);
    saveIslands(nextIslands);
    set({ islands: nextIslands, nextZ: ISLAND_Z_MAX });
  },

  closeIsland: (id) => {
    const { islands } = get();
    if (islands[id].mode === "closed") return;
    const nextIslands = { ...islands, [id]: { ...islands[id], mode: "closed" as const } };
    saveIslands(nextIslands);
    set({ islands: nextIslands });
  },

  toggleIsland: (id, preferredMode) => {
    const cur = get().islands[id];
    if (cur.mode !== "closed") {
      get().closeIsland(id);
    } else {
      get().openIsland(id, preferredMode);
    }
  },

  setIslandMode: (id, mode) => {
    if (mode === "closed") {
      get().closeIsland(id);
    } else {
      get().openIsland(id, mode);
    }
  },

  moveIsland: (id, x, y, options) => {
    const { islands } = get();
    const nextIslands = {
      ...islands,
      [id]: {
        ...islands[id],
        x: Math.round(x),
        y: Math.round(y),
      },
    };
    set({ islands: nextIslands });
    if (options?.persist !== false) {
      saveIslands(nextIslands);
    }
  },

  resizeIsland: (id, width, height, options) => {
    const { islands } = get();
    const nextIslands = {
      ...islands,
      [id]: {
        ...islands[id],
        width: Math.round(Math.min(720, Math.max(260, width))),
        height: Math.round(Math.min(820, Math.max(280, height))),
      },
    };
    set({ islands: nextIslands });
    if (options?.persist !== false) {
      saveIslands(nextIslands);
    }
  },

  commitIslandLayout: () => {
    saveIslands(get().islands);
  },

  bringToFront: (id) => {
    const { islands } = get();
    const alreadyTop =
      islands[id].zIndex === ISLAND_Z_MAX &&
      ISLAND_IDS.every((other) => other === id || islands[other].zIndex < ISLAND_Z_MAX);
    if (alreadyTop) return;
    const nextIslands = normalizeIslandZIndices(islands, id);
    saveIslands(nextIslands);
    set({ islands: nextIslands, nextZ: ISLAND_Z_MAX });
  },

  resetLayout: () => {
    const fresh = normalizeIslandZIndices(defaultIslands());
    saveIslands(fresh);
    set({ islands: fresh, nextZ: ISLAND_Z_MAX });
  },

  flushPendingSync: async () => {
    if (islandSyncTimer || islandDirty) {
      await syncIslandsNow(true);
      return;
    }
    if (islandSyncInFlight) {
      await islandSyncInFlight;
    }
  },

  hydrateFromWorkspace: (payload) => {
    if (islandSyncTimer || islandSyncInFlight || islandDirty) return;
    const parsed = parseIslandsRecord(payload);
    saveIslands(parsed, false);
    set({ islands: parsed, nextZ: ISLAND_Z_MAX });
  },
}));

registerPendingFlush("islands", () => useIslandStore.getState().flushPendingSync());
