import { create } from "zustand";
import { api } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";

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
      zIndex: typeof item.zIndex === "number" ? item.zIndex : base[key].zIndex,
    };
  }
  return base;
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

function saveIslands(islands: Record<IslandPluginId, IslandWindowState>, syncRemote = true): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(islands));
  } catch {
    // Ignore storage quota errors.
  }
  if (!syncRemote) return;
  if (islandSyncTimer) clearTimeout(islandSyncTimer);
  islandSyncTimer = setTimeout(() => {
    islandSyncTimer = null;
    void api
      .workspaceUpsertWindowLayout(
        ISLAND_LAYOUT_KEY,
        islands as unknown as Record<string, unknown>,
      )
      .then(() => desktopBridge.window.emitStateSync("layouts", ISLAND_LAYOUT_KEY))
      .catch(() => {});
  }, 300);
}

type IslandStoreState = {
  islands: Record<IslandPluginId, IslandWindowState>;
  nextZ: number;
  openIsland: (id: IslandPluginId, preferredMode?: Exclude<IslandDisplayMode, "closed">) => void;
  closeIsland: (id: IslandPluginId) => void;
  toggleIsland: (id: IslandPluginId, preferredMode?: Exclude<IslandDisplayMode, "closed">) => void;
  setIslandMode: (id: IslandPluginId, mode: IslandDisplayMode) => void;
  moveIsland: (id: IslandPluginId, x: number, y: number) => void;
  resizeIsland: (id: IslandPluginId, width: number, height: number) => void;
  bringToFront: (id: IslandPluginId) => void;
  resetLayout: () => void;
  hydrateFromWorkspace: (payload: Record<string, unknown>) => void;
};

const initial = loadIslands();
const initialMaxZ = Math.max(32, ...Object.values(initial).map((i) => i.zIndex));

export const useIslandStore = create<IslandStoreState>((set, get) => ({
  islands: initial,
  nextZ: initialMaxZ + 1,

  openIsland: (id, preferredMode) => {
    const { islands, nextZ } = get();
    const cur = islands[id];
    const mode: IslandDisplayMode =
      preferredMode ?? (cur.mode === "closed" ? "floating" : cur.mode);

    const nextIslands: Record<IslandPluginId, IslandWindowState> = { ...islands };
    if (mode === "docked-right") {
      for (const key of Object.keys(nextIslands) as IslandPluginId[]) {
        if (key !== id && nextIslands[key].mode === "docked-right") {
          nextIslands[key] = { ...nextIslands[key], mode: "closed" };
        }
      }
    }
    nextIslands[id] = { ...cur, mode, zIndex: nextZ };
    saveIslands(nextIslands);
    set({ islands: nextIslands, nextZ: nextZ + 1 });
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

  moveIsland: (id, x, y) => {
    const { islands } = get();
    const nextIslands = {
      ...islands,
      [id]: {
        ...islands[id],
        x: Math.round(x),
        y: Math.round(y),
      },
    };
    saveIslands(nextIslands);
    set({ islands: nextIslands });
  },

  resizeIsland: (id, width, height) => {
    const { islands } = get();
    const nextIslands = {
      ...islands,
      [id]: {
        ...islands[id],
        width: Math.round(Math.min(720, Math.max(260, width))),
        height: Math.round(Math.min(820, Math.max(280, height))),
      },
    };
    saveIslands(nextIslands);
    set({ islands: nextIslands });
  },

  bringToFront: (id) => {
    const { islands, nextZ } = get();
    if (islands[id].zIndex >= nextZ - 1) return;
    const nextIslands = { ...islands, [id]: { ...islands[id], zIndex: nextZ } };
    saveIslands(nextIslands);
    set({ islands: nextIslands, nextZ: nextZ + 1 });
  },

  resetLayout: () => {
    const fresh = defaultIslands();
    saveIslands(fresh);
    set({ islands: fresh, nextZ: 34 });
  },

  hydrateFromWorkspace: (payload) => {
    if (islandSyncTimer) return;
    const parsed = parseIslandsRecord(payload);
    const maxZ = Math.max(32, ...Object.values(parsed).map((i) => i.zIndex));
    saveIslands(parsed, false);
    set({ islands: parsed, nextZ: maxZ + 1 });
  },
}));
