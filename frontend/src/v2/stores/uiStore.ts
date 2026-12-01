import { create } from "zustand";
import { api } from "../../api";
import { desktopBridge } from "../lib/desktopBridge";

export type ThemePreference = "light" | "dark" | "system";
export type ReaderFont = "sans" | "serif";
export type ReaderPaper = "default" | "sepia" | "bamboo";
export type ReaderHeadingStyle = "modern" | "editorial" | "minimal";
export type ReaderSize = "sm" | "md" | "lg";
export type ReaderWidth = "compact" | "standard" | "wide" | "auto";
export type LibraryViewMode = "list" | "grid";

export type SourceCollection = {
  id: string;
  name: string;
  color: string;
  sourceIds: string[];
};

export type ToastItem = {
  id: string;
  kind: "info" | "success" | "error";
  title: string;
  description?: string;
};

export const DESKTOP_PREFS_LAYOUT_KEY = "desktop-prefs";

const THEME_KEY = "nexus-v2-theme";
const MOTION_KEY = "nexus-v2-reduced-motion";
const SIDEBAR_KEY = "nexus-v2-sidebar-collapsed";
const READER_FONT_KEY = "nexus-v2-reader-font";
const READER_PAPER_KEY = "nexus-v2-reader-paper";
const READER_HEADING_STYLE_KEY = "nexus-v2-reader-heading-style";
const READER_SIZE_KEY = "nexus-v2-reader-size";
const READER_FONT_SIZE_KEY = "nexus-v2-reader-font-size";
const READER_LINE_HEIGHT_KEY = "nexus-v2-reader-line-height";
const READER_WIDTH_KEY = "nexus-v2-reader-width";
const SPLIT_RATIO_KEY = "nexus-v2-split-ratio";
const LIBRARY_VIEW_KEY = "nexus-v2-library-view";
const READING_PROGRESS_KEY = "nexus-v2-reading-progress";
const COLLECTIONS_KEY = "nexus-v2-collections";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

export function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function applyThemeToDom(pref: ThemePreference): "light" | "dark" {
  const resolved = resolveTheme(pref);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", resolved);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = resolved === "dark" ? "#121316" : "#f7f8fa";
  }
  return resolved;
}

export function applyReducedMotionToDom(reduced: boolean): void {
  if (typeof document !== "undefined") {
    if (reduced) document.documentElement.setAttribute("data-reduced-motion", "true");
    else document.documentElement.removeAttribute("data-reduced-motion");
  }
}

function initialTheme(): ThemePreference {
  const raw = readStorage(THEME_KEY);
  if (raw === "light" || raw === "dark" || raw === "system") return raw;
  return "light";
}

function initialReducedMotion(): boolean {
  return readStorage(MOTION_KEY) === "true";
}

function initialSidebarCollapsed(): boolean {
  return readStorage(SIDEBAR_KEY) === "true";
}

function initialReaderFont(): ReaderFont {
  return readStorage(READER_FONT_KEY) === "serif" ? "serif" : "sans";
}

function initialReaderPaper(): ReaderPaper {
  const raw = readStorage(READER_PAPER_KEY);
  if (raw === "sepia" || raw === "bamboo") return raw;
  return "default";
}

function initialReaderHeadingStyle(): ReaderHeadingStyle {
  const raw = readStorage(READER_HEADING_STYLE_KEY);
  if (raw === "editorial" || raw === "minimal") return raw;
  return "modern";
}

function initialReaderSize(): ReaderSize {
  const raw = readStorage(READER_SIZE_KEY);
  return raw === "sm" || raw === "lg" ? raw : "md";
}

function initialReaderFontSize(): number {
  const n = Number(readStorage(READER_FONT_SIZE_KEY));
  if (Number.isFinite(n) && n >= 12 && n <= 24) return Math.round(n);
  const legacy = readStorage(READER_SIZE_KEY);
  if (legacy === "sm") return 14;
  if (legacy === "lg") return 18;
  return 15;
}

function initialReaderLineHeight(): number {
  const n = Number(readStorage(READER_LINE_HEIGHT_KEY));
  return Number.isFinite(n) && n >= 1.45 && n <= 2.2 ? n : 1.8;
}

function initialReaderWidth(): ReaderWidth {
  const raw = readStorage(READER_WIDTH_KEY);
  if (raw === "compact" || raw === "standard" || raw === "wide" || raw === "auto") return raw;
  return "auto";
}

function initialSplitRatio(): number {
  const n = Number(readStorage(SPLIT_RATIO_KEY));
  return Number.isFinite(n) && n >= 32 && n <= 72 ? n : 54;
}

function initialLibraryView(): LibraryViewMode {
  return readStorage(LIBRARY_VIEW_KEY) === "list" ? "list" : "grid";
}

function initialReadingProgress(): Record<string, number> {
  try {
    const parsed = JSON.parse(readStorage(READING_PROGRESS_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function initialCollections(): SourceCollection[] {
  try {
    const parsed = JSON.parse(readStorage(COLLECTIONS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const COLLECTION_COLORS = [
  "#1e56a0",
  "#d97706",
  "#0f766e",
  "#7c3aed",
  "#be185d",
  "#2563eb",
] as const;

let prefsSyncTimer: ReturnType<typeof setTimeout> | null = null;

type UiState = {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  reducedMotion: boolean;
  sidebarCollapsed: boolean;
  readerFont: ReaderFont;
  readerPaper: ReaderPaper;
  readerHeadingStyle: ReaderHeadingStyle;
  readerSize: ReaderSize;
  readerFontSize: number;
  readerLineHeight: number;
  readerWidth: ReaderWidth;
  splitRatio: number;
  zenMode: boolean;
  libraryView: LibraryViewMode;
  readingProgressBySource: Record<string, number>;
  collections: SourceCollection[];
  commandOpen: boolean;
  shortcutSheetOpen: boolean;
  importOpen: boolean;
  droppedFile: File | null;
  toasts: ToastItem[];
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
  syncSystemTheme: () => void;
  setReducedMotion: (reduced: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setReaderFont: (font: ReaderFont) => void;
  setReaderPaper: (paper: ReaderPaper) => void;
  setReaderHeadingStyle: (style: ReaderHeadingStyle) => void;
  setReaderSize: (size: ReaderSize) => void;
  setReaderFontSize: (px: number) => void;
  setReaderLineHeight: (lh: number) => void;
  setReaderWidth: (width: ReaderWidth) => void;
  applyReaderPreset: (preset: {
    font: ReaderFont;
    fontSize: number;
    lineHeight: number;
    width: ReaderWidth;
  }) => void;
  setSplitRatio: (ratio: number) => void;
  resetSplitRatio: () => void;
  setZenMode: (zen: boolean) => void;
  toggleZenMode: () => void;
  setLibraryView: (view: LibraryViewMode) => void;
  setSourceReadingProgress: (sourceId: string, pct: number) => void;
  createCollection: (name: string, color?: string, initialSourceIds?: string[]) => SourceCollection;
  deleteCollection: (id: string) => void;
  toggleSourceInCollection: (collectionId: string, sourceId: string) => void;
  setCommandOpen: (open: boolean) => void;
  setShortcutSheetOpen: (open: boolean) => void;
  setImportOpen: (open: boolean) => void;
  setDroppedFile: (file: File | null) => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  exportPrefsPayload: () => Record<string, unknown>;
  hydratePrefsFromWorkspace: (payload: Record<string, unknown>) => void;
  hydrateCollectionsFromWorkspace: (collections: SourceCollection[]) => void;
};

const startTheme = initialTheme();
const startReduced = initialReducedMotion();
const startResolved = applyThemeToDom(startTheme);
applyReducedMotionToDom(startReduced);

export const useUiStore = create<UiState>((set, get) => {
  const serializePrefs = (): Record<string, unknown> => {
    const s = get();
    return {
      theme: s.theme,
      reducedMotion: s.reducedMotion,
      sidebarCollapsed: s.sidebarCollapsed,
      readerFont: s.readerFont,
      readerPaper: s.readerPaper,
      readerHeadingStyle: s.readerHeadingStyle,
      readerSize: s.readerSize,
      readerFontSize: s.readerFontSize,
      readerLineHeight: s.readerLineHeight,
      readerWidth: s.readerWidth,
      splitRatio: s.splitRatio,
      libraryView: s.libraryView,
      readingProgressBySource: s.readingProgressBySource,
    };
  };

  const schedulePrefsSync = () => {
    if (prefsSyncTimer) clearTimeout(prefsSyncTimer);
    prefsSyncTimer = setTimeout(() => {
      prefsSyncTimer = null;
      void api
        .workspaceUpsertWindowLayout(DESKTOP_PREFS_LAYOUT_KEY, serializePrefs())
        .then(() => desktopBridge.window.emitStateSync("layouts", DESKTOP_PREFS_LAYOUT_KEY))
        .catch(() => {});
    }, 350);
  };

  return {
    theme: startTheme,
    resolvedTheme: startResolved,
    reducedMotion: startReduced,
    sidebarCollapsed: initialSidebarCollapsed(),
    readerFont: initialReaderFont(),
    readerPaper: initialReaderPaper(),
    readerHeadingStyle: initialReaderHeadingStyle(),
    readerSize: initialReaderSize(),
    readerFontSize: initialReaderFontSize(),
    readerLineHeight: initialReaderLineHeight(),
    readerWidth: initialReaderWidth(),
    splitRatio: initialSplitRatio(),
    zenMode: false,
    libraryView: initialLibraryView(),
    readingProgressBySource: initialReadingProgress(),
    collections: initialCollections(),
    commandOpen: false,
    shortcutSheetOpen: false,
    importOpen: false,
    droppedFile: null,
    toasts: [],

    setTheme: (theme) => {
      writeStorage(THEME_KEY, theme);
      const resolvedTheme = applyThemeToDom(theme);
      set({ theme, resolvedTheme });
      schedulePrefsSync();
    },

    toggleTheme: () => {
      const next: ThemePreference = get().resolvedTheme === "dark" ? "light" : "dark";
      get().setTheme(next);
    },

    syncSystemTheme: () => {
      const pref = get().theme;
      if (pref === "system") {
        set({ resolvedTheme: applyThemeToDom("system") });
      }
    },

    setReducedMotion: (reduced) => {
      writeStorage(MOTION_KEY, String(reduced));
      applyReducedMotionToDom(reduced);
      set({ reducedMotion: reduced });
      schedulePrefsSync();
    },

    setSidebarCollapsed: (collapsed) => {
      writeStorage(SIDEBAR_KEY, String(collapsed));
      set({ sidebarCollapsed: collapsed });
      schedulePrefsSync();
    },

    toggleSidebar: () => {
      get().setSidebarCollapsed(!get().sidebarCollapsed);
    },

    setReaderFont: (font) => {
      writeStorage(READER_FONT_KEY, font);
      set({ readerFont: font });
      schedulePrefsSync();
    },

    setReaderPaper: (paper) => {
      writeStorage(READER_PAPER_KEY, paper);
      set({ readerPaper: paper });
      schedulePrefsSync();
    },

    setReaderHeadingStyle: (style) => {
      writeStorage(READER_HEADING_STYLE_KEY, style);
      set({ readerHeadingStyle: style });
      schedulePrefsSync();
    },

    setReaderSize: (size) => {
      writeStorage(READER_SIZE_KEY, size);
      const px = size === "sm" ? 14 : size === "lg" ? 18 : 15;
      writeStorage(READER_FONT_SIZE_KEY, String(px));
      set({ readerSize: size, readerFontSize: px });
      schedulePrefsSync();
    },

    setReaderFontSize: (px) => {
      const clamped = Math.round(Math.min(24, Math.max(12, px)));
      writeStorage(READER_FONT_SIZE_KEY, String(clamped));
      set({ readerFontSize: clamped });
      schedulePrefsSync();
    },

    setReaderLineHeight: (lh) => {
      const clamped = Math.round(Math.min(2.2, Math.max(1.45, lh)) * 100) / 100;
      writeStorage(READER_LINE_HEIGHT_KEY, String(clamped));
      set({ readerLineHeight: clamped });
      schedulePrefsSync();
    },

    setReaderWidth: (width) => {
      writeStorage(READER_WIDTH_KEY, width);
      set({ readerWidth: width });
      schedulePrefsSync();
    },

    applyReaderPreset: ({ font, fontSize, lineHeight, width }) => {
      const clampedSize = Math.round(Math.min(24, Math.max(12, fontSize)));
      const clampedLh = Math.round(Math.min(2.2, Math.max(1.45, lineHeight)) * 100) / 100;
      writeStorage(READER_FONT_KEY, font);
      writeStorage(READER_FONT_SIZE_KEY, String(clampedSize));
      writeStorage(READER_LINE_HEIGHT_KEY, String(clampedLh));
      writeStorage(READER_WIDTH_KEY, width);
      set({
        readerFont: font,
        readerFontSize: clampedSize,
        readerLineHeight: clampedLh,
        readerWidth: width,
      });
      schedulePrefsSync();
    },

    setSplitRatio: (ratio) => {
      const clamped = Math.round(Math.min(72, Math.max(32, ratio)));
      writeStorage(SPLIT_RATIO_KEY, String(clamped));
      set({ splitRatio: clamped });
      schedulePrefsSync();
    },

    resetSplitRatio: () => {
      writeStorage(SPLIT_RATIO_KEY, "50");
      set({ splitRatio: 50 });
      schedulePrefsSync();
    },

    setZenMode: (zen) => set({ zenMode: zen }),
    toggleZenMode: () => set((s) => ({ zenMode: !s.zenMode })),

    setLibraryView: (view) => {
      writeStorage(LIBRARY_VIEW_KEY, view);
      set({ libraryView: view });
      schedulePrefsSync();
    },

    setSourceReadingProgress: (sourceId, pct) => {
      if (!sourceId) return;
      const rounded = Math.round(Math.min(100, Math.max(0, pct)));
      const prev = get().readingProgressBySource[sourceId] ?? 0;
      if (Math.abs(rounded - prev) < 3 && rounded !== 100) return;
      const next = { ...get().readingProgressBySource, [sourceId]: Math.max(prev, rounded) };
      writeStorage(READING_PROGRESS_KEY, JSON.stringify(next));
      set({ readingProgressBySource: next });
      schedulePrefsSync();
    },

    createCollection: (name, color, initialSourceIds = []) => {
      const trimmed = name.trim();
      const list = get().collections;
      const chosenColor = color || COLLECTION_COLORS[list.length % COLLECTION_COLORS.length];
      const item: SourceCollection = {
        id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed || "未命名专题",
        color: chosenColor,
        sourceIds: Array.from(new Set(initialSourceIds)),
      };
      const next = [...list, item];
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      void api
        .workspaceCreateSpace({
          id: item.id,
          name: item.name,
          color: item.color,
          sort_order: next.length - 1,
        })
        .then(() =>
          item.sourceIds.length > 0
            ? api.workspaceReplaceSpaceItems(
                item.id,
                item.sourceIds.map((sid) => ({ item_type: "source" as const, item_id: sid })),
              )
            : undefined,
        )
        .then(() => desktopBridge.window.emitStateSync("spaces", item.id))
        .catch(() => {});
      return item;
    },

    deleteCollection: (id) => {
      const next = get().collections.filter((c) => c.id !== id);
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      void api
        .workspaceDeleteSpace(id)
        .then(() => desktopBridge.window.emitStateSync("spaces", id))
        .catch(() => {});
    },

    toggleSourceInCollection: (collectionId, sourceId) => {
      let updatedSourceIds: string[] | null = null;
      const next = get().collections.map((c) => {
        if (c.id !== collectionId) return c;
        const exists = c.sourceIds.includes(sourceId);
        const ids = exists ? c.sourceIds.filter((id) => id !== sourceId) : [...c.sourceIds, sourceId];
        updatedSourceIds = ids;
        return { ...c, sourceIds: ids };
      });
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      if (updatedSourceIds) {
        const items = (updatedSourceIds as string[]).map((sid) => ({
          item_type: "source" as const,
          item_id: sid,
        }));
        void api
          .workspaceReplaceSpaceItems(collectionId, items)
          .then(() => desktopBridge.window.emitStateSync("spaces", collectionId))
          .catch(() => {});
      }
    },

    setCommandOpen: (open) => set({ commandOpen: open }),
    setShortcutSheetOpen: (open) => set({ shortcutSheetOpen: open }),
    setImportOpen: (open) => set({ importOpen: open }),
    setDroppedFile: (file) => set({ droppedFile: file }),

    pushToast: (toast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
      window.setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    exportPrefsPayload: () => serializePrefs(),

    hydratePrefsFromWorkspace: (payload) => {
      if (prefsSyncTimer || !payload || typeof payload !== "object") return;
      const patch: Partial<UiState> = {};
      if (payload.theme === "light" || payload.theme === "dark" || payload.theme === "system") {
        writeStorage(THEME_KEY, payload.theme);
        patch.theme = payload.theme;
        patch.resolvedTheme = applyThemeToDom(payload.theme);
      }
      if (typeof payload.reducedMotion === "boolean") {
        writeStorage(MOTION_KEY, String(payload.reducedMotion));
        applyReducedMotionToDom(payload.reducedMotion);
        patch.reducedMotion = payload.reducedMotion;
      }
      if (typeof payload.sidebarCollapsed === "boolean") {
        writeStorage(SIDEBAR_KEY, String(payload.sidebarCollapsed));
        patch.sidebarCollapsed = payload.sidebarCollapsed;
      }
      if (payload.readerFont === "sans" || payload.readerFont === "serif") {
        writeStorage(READER_FONT_KEY, payload.readerFont);
        patch.readerFont = payload.readerFont;
      }
      if (
        payload.readerPaper === "default" ||
        payload.readerPaper === "sepia" ||
        payload.readerPaper === "bamboo"
      ) {
        writeStorage(READER_PAPER_KEY, payload.readerPaper);
        patch.readerPaper = payload.readerPaper;
      }
      if (
        payload.readerHeadingStyle === "modern" ||
        payload.readerHeadingStyle === "editorial" ||
        payload.readerHeadingStyle === "minimal"
      ) {
        writeStorage(READER_HEADING_STYLE_KEY, payload.readerHeadingStyle);
        patch.readerHeadingStyle = payload.readerHeadingStyle;
      }
      if (payload.readerSize === "sm" || payload.readerSize === "md" || payload.readerSize === "lg") {
        writeStorage(READER_SIZE_KEY, payload.readerSize);
        patch.readerSize = payload.readerSize;
      }
      if (typeof payload.readerFontSize === "number" && Number.isFinite(payload.readerFontSize)) {
        const clamped = Math.round(Math.min(24, Math.max(12, payload.readerFontSize)));
        writeStorage(READER_FONT_SIZE_KEY, String(clamped));
        patch.readerFontSize = clamped;
      }
      if (typeof payload.readerLineHeight === "number" && Number.isFinite(payload.readerLineHeight)) {
        const clamped = Math.round(Math.min(2.2, Math.max(1.45, payload.readerLineHeight)) * 100) / 100;
        writeStorage(READER_LINE_HEIGHT_KEY, String(clamped));
        patch.readerLineHeight = clamped;
      }
      if (
        payload.readerWidth === "compact" ||
        payload.readerWidth === "standard" ||
        payload.readerWidth === "wide" ||
        payload.readerWidth === "auto"
      ) {
        writeStorage(READER_WIDTH_KEY, payload.readerWidth);
        patch.readerWidth = payload.readerWidth;
      }
      if (typeof payload.splitRatio === "number" && Number.isFinite(payload.splitRatio)) {
        const clamped = Math.round(Math.min(72, Math.max(32, payload.splitRatio)));
        writeStorage(SPLIT_RATIO_KEY, String(clamped));
        patch.splitRatio = clamped;
      }
      if (payload.libraryView === "list" || payload.libraryView === "grid") {
        writeStorage(LIBRARY_VIEW_KEY, payload.libraryView);
        patch.libraryView = payload.libraryView;
      }
      if (
        payload.readingProgressBySource &&
        typeof payload.readingProgressBySource === "object" &&
        !Array.isArray(payload.readingProgressBySource)
      ) {
        const progress = payload.readingProgressBySource as Record<string, number>;
        writeStorage(READING_PROGRESS_KEY, JSON.stringify(progress));
        patch.readingProgressBySource = progress;
      }
      if (Object.keys(patch).length > 0) {
        set(patch);
      }
    },

    hydrateCollectionsFromWorkspace: (collections) => {
      writeStorage(COLLECTIONS_KEY, JSON.stringify(collections));
      set({ collections });
    },
  };
});
