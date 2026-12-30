import { create } from "zustand";
import { api } from "../../api";
import { desktopBridge, type CloseAction } from "../lib/desktopBridge";
import { registerPendingFlush } from "../lib/flushRegistry";
import { normalizeReaderFont, type ReaderFont } from "../lib/typography";

export type ThemePreference = "light" | "dark" | "system";
export type { ReaderFont };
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
  /** Server membership, kept separate from the source-only selection APIs. */
  noteIds?: string[];
};

export type SourceCoverOverride = {
  presetId?: string;
  customBg?: string;
  customImage?: string;
  subtitle?: string;
};

export type ExLibrisEntry = {
  sourceId: string;
  title: string;
  stampedAt: string;
  reflection: string;
  annotationCount?: number;
  paletteIndex?: number;
};

export type ToastItem = {
  id: string;
  kind: "info" | "success" | "error";
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void | Promise<void> };
  timeoutMs?: number;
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
const READING_SCROLL_KEY = "nexus-v2-reading-scroll";
const EXLIBRIS_KEY = "nexus-v2-exlibris";
const SEEN_MILESTONES_KEY = "nexus-v2-seen-milestones";
const SOURCE_COVERS_KEY = "nexus-v2-source-covers";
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
    if (meta) meta.content = resolved === "dark" ? "#15171c" : "#f5f4f0";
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
  return normalizeReaderFont(readStorage(READER_FONT_KEY), "sans");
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

function initialReadingScroll(): Record<string, number> {
  try {
    const parsed = JSON.parse(readStorage(READING_SCROLL_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

function initialExLibris(): Record<string, ExLibrisEntry> {
  try {
    const parsed = JSON.parse(readStorage(EXLIBRIS_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, ExLibrisEntry>)
      : {};
  } catch {
    return {};
  }
}

function initialSeenMilestones(): string[] {
  try {
    const parsed = JSON.parse(readStorage(SEEN_MILESTONES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function initialSourceCovers(): Record<string, SourceCoverOverride> {
  try {
    const parsed = JSON.parse(readStorage(SOURCE_COVERS_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, SourceCoverOverride>)
      : {};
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
let prefsSyncInFlight: Promise<void> | null = null;
let prefsDirty = false;

const writeErrorCooldowns = new Map<string, number>();

/**
 * Structured write-failure reporter shared across all frontend stores.
 * Always emits a structured `console.warn`, and surfaces a debounced/deduped
 * user-visible error toast with an optional one-click retry action.
 */
export function reportWriteFailure(options: {
  scope: string;
  title: string;
  error: unknown;
  onRetry?: () => void | Promise<void>;
  cooldownMs?: number;
}): void {
  const { scope, title, error, onRetry, cooldownMs = 5000 } = options;
  const detail =
    error instanceof Error && error.message.trim()
      ? error.message.trim()
      : typeof error === "string" && error.trim()
        ? error.trim()
        : "";
  console.warn(`[KnowNexus][sync:${scope}] ${title}`, {
    scope,
    detail: detail || "unknown",
    ...(error instanceof Error && error.name ? { name: error.name } : {}),
  });

  const now = Date.now();
  const prevAt = writeErrorCooldowns.get(scope) ?? 0;
  if (now - prevAt < cooldownMs) {
    return;
  }
  writeErrorCooldowns.set(scope, now);

  useUiStore.getState().pushToast({
    kind: "error",
    title,
    description: detail && detail !== title ? `${detail}（已保留本地缓存）` : "已保留本地缓存，请检查本地服务连接。",
    ...(onRetry ? { action: { label: "重试", onClick: onRetry } } : {}),
    timeoutMs: 6000,
  });
}

type UiState = {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  reducedMotion: boolean;
  sidebarCollapsed: boolean;
  closeAction: CloseAction;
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
  readingScrollBySource: Record<string, number>;
  exLibrisBySource: Record<string, ExLibrisEntry>;
  seenMilestoneIds: string[];
  sourceCoversById: Record<string, SourceCoverOverride>;
  collections: SourceCollection[];
  commandOpen: boolean;
  shortcutSheetOpen: boolean;
  importOpen: boolean;
  onboardingOpen: boolean;
  droppedFiles: File[];
  toasts: ToastItem[];
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
  syncSystemTheme: () => void;
  setReducedMotion: (reduced: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setCloseAction: (action: CloseAction) => Promise<void>;
  hydrateCloseAction: (action: CloseAction) => void;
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
  setSplitRatio: (ratio: number, options?: { persist?: boolean }) => void;
  commitSplitRatio: () => void;
  resetSplitRatio: () => void;
  setZenMode: (zen: boolean) => void;
  toggleZenMode: () => void;
  setLibraryView: (view: LibraryViewMode) => void;
  setSourceReadingProgress: (sourceId: string, pct: number) => void;
  setSourceReadingScroll: (sourceId: string, ratio: number) => void;
  stampExLibris: (entry: Omit<ExLibrisEntry, "stampedAt"> & { stampedAt?: string }) => ExLibrisEntry;
  updateExLibrisReflection: (sourceId: string, reflection: string) => void;
  removeExLibris: (sourceId: string) => void;
  markMilestonesSeen: (ids: string[]) => void;
  setSourceCover: (sourceId: string, cover: SourceCoverOverride | null) => void;
  createCollection: (name: string, color?: string, initialSourceIds?: string[]) => Promise<SourceCollection | null>;
  updateCollection: (id: string, patch: { name?: string; color?: string }) => Promise<boolean>;
  reorderCollections: (orderedIds: string[]) => Promise<boolean>;
  deleteCollection: (id: string) => Promise<boolean>;
  toggleSourceInCollection: (collectionId: string, sourceId: string) => Promise<boolean>;
  batchUpdateCollectionSources: (
    collectionId: string,
    sourceIds: string[],
    mode: "add" | "remove",
  ) => Promise<boolean>;
  setCommandOpen: (open: boolean) => void;
  setShortcutSheetOpen: (open: boolean) => void;
  setImportOpen: (open: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;
  setDroppedFiles: (files: File[]) => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  exportPrefsPayload: () => Record<string, unknown>;
  flushPendingSync: () => Promise<void>;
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
      readingScrollBySource: s.readingScrollBySource,
      exLibrisBySource: s.exLibrisBySource,
      seenMilestoneIds: s.seenMilestoneIds,
      sourceCoversById: s.sourceCoversById,
    };
  };

  const syncPrefsNow = async (rethrow = false): Promise<void> => {
    if (prefsSyncTimer) {
      clearTimeout(prefsSyncTimer);
      prefsSyncTimer = null;
    }
    const run = (async () => {
      try {
        await api.workspaceUpsertWindowLayout(DESKTOP_PREFS_LAYOUT_KEY, serializePrefs());
        prefsDirty = false;
        desktopBridge.window.emitStateSync("layouts", DESKTOP_PREFS_LAYOUT_KEY);
      } catch (err) {
        prefsDirty = true;
        reportWriteFailure({
          scope: "ui:prefs",
          title: "保存界面与阅读偏好失败",
          error: err,
          onRetry: () => syncPrefsNow(false),
        });
        if (rethrow) {
          throw err;
        }
      }
    })();
    prefsSyncInFlight = run;
    try {
      await run;
    } finally {
      if (prefsSyncInFlight === run) {
        prefsSyncInFlight = null;
      }
    }
  };

  const schedulePrefsSync = () => {
    prefsDirty = true;
    if (prefsSyncTimer) clearTimeout(prefsSyncTimer);
    prefsSyncTimer = setTimeout(() => {
      prefsSyncTimer = null;
      void syncPrefsNow(false);
    }, 350);
  };

  return {
    theme: startTheme,
    resolvedTheme: startResolved,
    reducedMotion: startReduced,
    sidebarCollapsed: initialSidebarCollapsed(),
    closeAction: "quit",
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
    readingScrollBySource: initialReadingScroll(),
    exLibrisBySource: initialExLibris(),
    seenMilestoneIds: initialSeenMilestones(),
    sourceCoversById: initialSourceCovers(),
    collections: initialCollections(),
    commandOpen: false,
    shortcutSheetOpen: false,
    importOpen: false,
    onboardingOpen: false,
    droppedFiles: [],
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

    setCloseAction: async (action) => {
      if (get().closeAction === action) return;
      const ok = await desktopBridge.app.setCloseAction(action);
      if (!ok) {
        get().pushToast({
          kind: "error",
          title: "无法保存关闭行为",
          description: "桌面服务未连接，请稍后重试。",
        });
        return;
      }
      set({ closeAction: action });
    },

    hydrateCloseAction: (action) => set({ closeAction: action }),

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

    setSplitRatio: (ratio, options) => {
      const clamped = Math.round(Math.min(72, Math.max(32, ratio)));
      set({ splitRatio: clamped });
      if (options?.persist !== false) {
        writeStorage(SPLIT_RATIO_KEY, String(clamped));
        schedulePrefsSync();
      }
    },

    commitSplitRatio: () => {
      const clamped = Math.round(Math.min(72, Math.max(32, get().splitRatio)));
      writeStorage(SPLIT_RATIO_KEY, String(clamped));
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

    setSourceReadingScroll: (sourceId, ratio) => {
      if (!sourceId || !Number.isFinite(ratio)) return;
      const clamped = Math.round(Math.min(1, Math.max(0, ratio)) * 10000) / 10000;
      const prev = get().readingScrollBySource[sourceId];
      if (typeof prev === "number" && Math.abs(clamped - prev) < 0.005) return;
      const next = { ...get().readingScrollBySource, [sourceId]: clamped };
      writeStorage(READING_SCROLL_KEY, JSON.stringify(next));
      set({ readingScrollBySource: next });
      schedulePrefsSync();
    },

    stampExLibris: (input) => {
      const existing = get().exLibrisBySource[input.sourceId];
      const hash = Array.from(input.sourceId).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const entry: ExLibrisEntry = {
        sourceId: input.sourceId,
        title: input.title.trim() || existing?.title || "未命名资料",
        stampedAt: input.stampedAt ?? existing?.stampedAt ?? new Date().toISOString(),
        reflection:
          input.reflection !== undefined
            ? input.reflection.trim().slice(0, 140)
            : (existing?.reflection ?? ""),
        annotationCount: input.annotationCount ?? existing?.annotationCount ?? 0,
        paletteIndex: input.paletteIndex ?? existing?.paletteIndex ?? (hash % 6),
      };
      const nextEx = { ...get().exLibrisBySource, [input.sourceId]: entry };
      const nextProg = { ...get().readingProgressBySource, [input.sourceId]: 100 };
      writeStorage(EXLIBRIS_KEY, JSON.stringify(nextEx));
      writeStorage(READING_PROGRESS_KEY, JSON.stringify(nextProg));
      set({ exLibrisBySource: nextEx, readingProgressBySource: nextProg });
      schedulePrefsSync();
      return entry;
    },

    updateExLibrisReflection: (sourceId, reflection) => {
      const existing = get().exLibrisBySource[sourceId];
      if (!existing) return;
      const nextEx = {
        ...get().exLibrisBySource,
        [sourceId]: { ...existing, reflection: reflection.trim().slice(0, 140) },
      };
      writeStorage(EXLIBRIS_KEY, JSON.stringify(nextEx));
      set({ exLibrisBySource: nextEx });
      schedulePrefsSync();
    },

    removeExLibris: (sourceId) => {
      if (!get().exLibrisBySource[sourceId]) return;
      const nextEx = { ...get().exLibrisBySource };
      delete nextEx[sourceId];
      writeStorage(EXLIBRIS_KEY, JSON.stringify(nextEx));
      set({ exLibrisBySource: nextEx });
      schedulePrefsSync();
    },

    markMilestonesSeen: (ids) => {
      if (ids.length === 0) return;
      const merged = Array.from(new Set([...get().seenMilestoneIds, ...ids]));
      if (merged.length === get().seenMilestoneIds.length) return;
      writeStorage(SEEN_MILESTONES_KEY, JSON.stringify(merged));
      set({ seenMilestoneIds: merged });
      schedulePrefsSync();
    },

    setSourceCover: (sourceId, cover) => {
      if (!sourceId) return;
      const prev = get().sourceCoversById;
      const next = { ...prev };
      const cleaned: SourceCoverOverride = {};
      if (cover?.presetId?.trim()) cleaned.presetId = cover.presetId.trim();
      if (cover?.customBg?.trim()) cleaned.customBg = cover.customBg.trim();
      if (cover?.customImage?.trim()) cleaned.customImage = cover.customImage.trim();
      if (cover?.subtitle?.trim()) cleaned.subtitle = cover.subtitle.trim().slice(0, 80);
      if (Object.keys(cleaned).length === 0) {
        delete next[sourceId];
      } else {
        next[sourceId] = cleaned;
      }
      writeStorage(SOURCE_COVERS_KEY, JSON.stringify(next));
      set({ sourceCoversById: next });
      schedulePrefsSync();
    },

    createCollection: async (name, color, initialSourceIds = []) => {
      const trimmed = name.trim();
      const list = get().collections;
      const chosenColor = color || COLLECTION_COLORS[list.length % COLLECTION_COLORS.length];
      const item: SourceCollection = {
        id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed || "未命名专题",
        color: chosenColor,
        sourceIds: Array.from(new Set(initialSourceIds)),
      };
      try {
        await api.workspaceCreateSpace({
          id: item.id,
          name: item.name,
          color: item.color,
          sort_order: list.length,
        });
        if (item.sourceIds.length > 0) {
          await api.workspaceReplaceSpaceItems(
            item.id,
            item.sourceIds.map((sid) => ({ item_type: "source" as const, item_id: sid })),
          );
        }
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: "创建专题空间失败",
          description: err instanceof Error ? err.message : "请检查本地服务连接。",
        });
        return null;
      }
      const next = [...get().collections, item];
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      desktopBridge.window.emitStateSync("spaces", item.id);
      return item;
    },

    updateCollection: async (id, patch) => {
      const current = get().collections.find((c) => c.id === id);
      if (!current) return false;
      const nextName = patch.name !== undefined ? patch.name.trim() : current.name;
      if (!nextName) return false;
      const nextColor = patch.color ?? current.color;
      try {
        await api.workspaceUpdateSpace(id, {
          ...(patch.name !== undefined ? { name: nextName } : {}),
          ...(patch.color !== undefined ? { color: nextColor } : {}),
        });
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: "更新专题空间失败",
          description: err instanceof Error ? err.message : "名称或颜色未保存，请重试。",
        });
        return false;
      }
      const next = get().collections.map((c) =>
        c.id === id ? { ...c, name: nextName, color: nextColor } : c,
      );
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      desktopBridge.window.emitStateSync("spaces", id);
      return true;
    },

    reorderCollections: async (orderedIds) => {
      const current = get().collections;
      const byId = new Map(current.map((c) => [c.id, c]));
      const reordered: SourceCollection[] = [];
      for (const id of orderedIds) {
        const hit = byId.get(id);
        if (hit) {
          reordered.push(hit);
          byId.delete(id);
        }
      }
      for (const rest of byId.values()) reordered.push(rest);
      try {
        await api.workspaceReorderSpaces(reordered.map((c) => c.id));
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: "保存空间排序失败",
          description: err instanceof Error ? err.message : "已恢复原顺序。",
        });
        return false;
      }
      writeStorage(COLLECTIONS_KEY, JSON.stringify(reordered));
      set({ collections: reordered });
      desktopBridge.window.emitStateSync("spaces");
      return true;
    },

    deleteCollection: async (id) => {
      try {
        await api.workspaceDeleteSpace(id);
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: "删除专题空间失败",
          description: err instanceof Error ? err.message : "请稍后重试。",
        });
        return false;
      }
      const next = get().collections.filter((c) => c.id !== id);
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      desktopBridge.window.emitStateSync("spaces", id);
      return true;
    },

    toggleSourceInCollection: async (collectionId, sourceId) => {
      const target = get().collections.find((c) => c.id === collectionId);
      if (!target) return false;
      const exists = target.sourceIds.includes(sourceId);
      let updatedIds: string[];
      try {
        const saved = await api.workspaceReplaceSpaceItems(
          collectionId,
          [{ item_type: "source", item_id: sourceId }],
          exists ? "remove" : "add",
        );
        updatedIds = saved.items.filter((i) => i.item_type === "source").map((i) => i.item_id);
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: "更新空间资料归属失败",
          description: err instanceof Error ? err.message : "已保持原状态。",
        });
        return false;
      }
      const next = get().collections.map((c) =>
        c.id === collectionId ? { ...c, sourceIds: updatedIds } : c,
      );
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      desktopBridge.window.emitStateSync("spaces", collectionId);
      return true;
    },

    batchUpdateCollectionSources: async (collectionId, sourceIds, mode) => {
      const target = get().collections.find((c) => c.id === collectionId);
      if (!target || sourceIds.length === 0) return false;
      let updatedIds: string[];
      try {
        const saved = await api.workspaceReplaceSpaceItems(
          collectionId,
          sourceIds.map((sid) => ({ item_type: "source" as const, item_id: sid })),
          mode,
        );
        updatedIds = saved.items.filter((i) => i.item_type === "source").map((i) => i.item_id);
      } catch (err) {
        get().pushToast({
          kind: "error",
          title: mode === "add" ? "批量加入专题失败" : "批量移出专题失败",
          description: err instanceof Error ? err.message : "请稍后重试。",
        });
        return false;
      }
      const next = get().collections.map((c) =>
        c.id === collectionId ? { ...c, sourceIds: updatedIds } : c,
      );
      writeStorage(COLLECTIONS_KEY, JSON.stringify(next));
      set({ collections: next });
      desktopBridge.window.emitStateSync("spaces", collectionId);
      return true;
    },

    setCommandOpen: (open) => set({ commandOpen: open }),
    setShortcutSheetOpen: (open) => set({ shortcutSheetOpen: open }),
    setImportOpen: (open) => set({ importOpen: open }),
    setOnboardingOpen: (open) => set({ onboardingOpen: open }),
    setDroppedFiles: (files) => set({ droppedFiles: files }),

    pushToast: (toast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      set((s) => {
        const filtered =
          toast.kind === "error"
            ? s.toasts.filter((t) => !(t.kind === "error" && t.title === toast.title))
            : s.toasts;
        return { toasts: [...filtered.slice(-3), { ...toast, id }] };
      });
      const schedule = typeof window !== "undefined" ? window.setTimeout : globalThis.setTimeout;
      schedule(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, toast.timeoutMs ?? 4200);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    exportPrefsPayload: () => serializePrefs(),

    flushPendingSync: async () => {
      if (prefsSyncTimer || prefsDirty) {
        await syncPrefsNow(true);
        return;
      }
      if (prefsSyncInFlight) {
        await prefsSyncInFlight;
      }
    },

    hydratePrefsFromWorkspace: (payload) => {
      if (prefsSyncTimer || prefsSyncInFlight || prefsDirty || !payload || typeof payload !== "object") return;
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
      if (typeof payload.readerFont === "string") {
        const validFont = normalizeReaderFont(payload.readerFont, "sans");
        if (validFont === payload.readerFont) {
          writeStorage(READER_FONT_KEY, validFont);
          patch.readerFont = validFont;
        }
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
      if (
        payload.readingScrollBySource &&
        typeof payload.readingScrollBySource === "object" &&
        !Array.isArray(payload.readingScrollBySource)
      ) {
        const scrolls = payload.readingScrollBySource as Record<string, number>;
        writeStorage(READING_SCROLL_KEY, JSON.stringify(scrolls));
        patch.readingScrollBySource = scrolls;
      }
      if (
        payload.exLibrisBySource &&
        typeof payload.exLibrisBySource === "object" &&
        !Array.isArray(payload.exLibrisBySource)
      ) {
        const incoming = payload.exLibrisBySource as Record<string, ExLibrisEntry>;
        const nextEx: Record<string, ExLibrisEntry> = {};
        for (const [sid, entry] of Object.entries(incoming)) {
          if (!entry || typeof entry !== "object") continue;
          nextEx[sid] = entry;
        }
        writeStorage(EXLIBRIS_KEY, JSON.stringify(nextEx));
        patch.exLibrisBySource = nextEx;
      }
      if (Array.isArray(payload.seenMilestoneIds)) {
        const incoming = payload.seenMilestoneIds.filter((x): x is string => typeof x === "string");
        const seen = Array.from(new Set([...get().seenMilestoneIds, ...incoming]));
        writeStorage(SEEN_MILESTONES_KEY, JSON.stringify(seen));
        patch.seenMilestoneIds = seen;
      }
      if (
        payload.sourceCoversById &&
        typeof payload.sourceCoversById === "object" &&
        !Array.isArray(payload.sourceCoversById)
      ) {
        const covers = payload.sourceCoversById as Record<string, SourceCoverOverride>;
        writeStorage(SOURCE_COVERS_KEY, JSON.stringify(covers));
        patch.sourceCoversById = covers;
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

registerPendingFlush("ui-prefs", () => useUiStore.getState().flushPendingSync());
