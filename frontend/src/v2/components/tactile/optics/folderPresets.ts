/**
 * macOS Tahoe 26 Folder Customization Presets & Local Persistence
 * - 8 mineral translucent glass tints
 * - 10 crisp embossed SVG symbols
 * - Keyed by folder/space id in localStorage so user customization persists cleanly.
 */

export type FolderTintPreset = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
};

export type FolderSymbolId =
  | "folder"
  | "cpu"
  | "database"
  | "book"
  | "sparkles"
  | "compass"
  | "code"
  | "pen"
  | "globe"
  | "layers";

export type FolderCustomization = {
  color?: string;
  symbol?: FolderSymbolId;
};

export const FOLDER_TINTS: readonly FolderTintPreset[] = [
  { id: "mist", name: "冷雾青灰", color: "#6b829b" },
  { id: "bay", name: "海湾亮蓝", color: "#3388f5" },
  { id: "sage", name: "松烟竹青", color: "#1da893" },
  { id: "amber", name: "暖杏琥珀", color: "#ea8d2b" },
  { id: "lavender", name: "丁香暮紫", color: "#8966eb" },
  { id: "rose", name: "山樱绯红", color: "#e55476" },
  { id: "forest", name: "深林松绿", color: "#2b9464" },
  { id: "graphite", name: "曜石石墨", color: "#5b6476" },
];

export const FOLDER_SYMBOLS: Record<FolderSymbolId, { readonly label: string; readonly path: string }> = {
  folder: {
    label: "目录",
    path: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
  },
  cpu: {
    label: "算力",
    path: "M9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M5 5h14v14H5Z",
  },
  database: {
    label: "存储",
    path: "M12 3c4.97 0 9 1.34 9 3s-4.03 3-9 3-9-1.34-9-3 4.03-3 9-3ZM3 6v6c0 1.66 4.03 3 9 3s9-1.34 9-3V6M3 12v6c0 1.66 4.03 3 9 3s9-1.34 9-3v-6",
  },
  book: {
    label: "精读",
    path: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z",
  },
  sparkles: {
    label: "灵感",
    path: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7Z",
  },
  compass: {
    label: "探索",
    path: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.8 6.2-2.1 5.5-5.5 2.1 2.1-5.5Z",
  },
  code: {
    label: "源码",
    path: "m16 18 6-6-6-6M8 6l-6 6 6 6m6.5-14-5 16",
  },
  pen: {
    label: "随记",
    path: "m4 20 3-12 7-3 5 5-3 7Zm0 0 6-6m4-9 2-2 5 5-2 2",
  },
  globe: {
    label: "网页",
    path: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2ZM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z",
  },
  layers: {
    label: "专题",
    path: "M12 2 2 7l10 5 10-5ZM2 17l10 5 10-5M2 12l10 5 10-5",
  },
};

export const FOLDER_SYMBOL_KEYS: readonly FolderSymbolId[] = [
  "folder",
  "cpu",
  "database",
  "book",
  "sparkles",
  "compass",
  "code",
  "pen",
  "globe",
  "layers",
];

const STORAGE_KEY = "nexus-v2-folder-custom-v1";
const listeners = new Set<() => void>();

export function readFolderCustomizations(): Record<string, FolderCustomization> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, FolderCustomization>;
  } catch {
    return {};
  }
}

export function getFolderCustomization(key: string): FolderCustomization {
  if (!key) return {};
  const map = readFolderCustomizations();
  return map[key] ?? {};
}

export function saveFolderCustomization(key: string, patch: FolderCustomization): void {
  if (!key || typeof window === "undefined") return;
  const map = readFolderCustomizations();
  map[key] = { ...map[key], ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted sandboxes.
  }
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeFolderCustomizations(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
