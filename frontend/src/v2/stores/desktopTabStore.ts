import { create } from "zustand";

export type DesktopTabKind =
  | "home"
  | "library"
  | "notes"
  | "source"
  | "ask"
  | "board"
  | "galaxy"
  | "report"
  | "settings";

export type DesktopTab = {
  id: string;
  path: string;
  title: string;
  kind: DesktopTabKind;
  updatedAt: number;
};

const SESSION_TABS_KEY = "knownexus-desktop-tabs-v1";
const MAX_TABS = 12;

export function inferTabMeta(path: string): { kind: DesktopTabKind; title: string } {
  const clean = path.split("?")[0] || "/";
  if (clean === "/") return { kind: "home", title: "探索首页" };
  if (clean === "/sources") return { kind: "library", title: "资料库" };
  if (clean === "/notes") return { kind: "notes", title: "笔记工作室" };
  if (clean.startsWith("/sources/")) return { kind: "source", title: "文档研读" };
  if (clean === "/ask") return { kind: "ask", title: "AI 伴读" };
  if (clean === "/knowledge") return { kind: "board", title: "线索白板" };
  if (clean === "/galaxy") return { kind: "galaxy", title: "概念星图" };
  if (clean === "/report") return { kind: "report", title: "学习统计" };
  if (clean === "/settings") return { kind: "settings", title: "工作台设置" };
  return { kind: "home", title: "工作区" };
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function tabKeyFromPath(path: string): string {
  const [rawBase, rawQuery = ""] = (path || "/").split("?");
  const base = rawBase || "/";
  // Normalize encoding so `/sources/a%3Ab` and `/sources/a:b` resolve to the same tab key.
  if (base.startsWith("/sources/")) {
    const id = safeDecode(base.slice("/sources/".length));
    return `/sources/${encodeURIComponent(id)}`;
  }
  if (base === "/knowledge") {
    const params = new URLSearchParams(rawQuery);
    const graphId = params.get("graph");
    return graphId ? `/knowledge?graph=${encodeURIComponent(graphId)}` : "/knowledge";
  }
  return base;
}

function loadSessionTabs(): DesktopTab[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(SESSION_TABS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is DesktopTab => Boolean(t && typeof t === "object" && typeof (t as DesktopTab).path === "string"))
      .slice(0, MAX_TABS);
  } catch {
    return [];
  }
}

function saveSessionTabs(tabs: DesktopTab[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_TABS_KEY, JSON.stringify(tabs));
  } catch {
    // Ignore restricted sessionStorage contexts.
  }
}

type DesktopTabState = {
  tabs: DesktopTab[];
  activeTabId: string;
  activeSpaceId: string;
  activeTagFilter: string | null;
  syncFromRoute: (fullPath: string, titleOverride?: string) => void;
  openTab: (fullPath: string, titleOverride?: string) => DesktopTab;
  closeTab: (tabId: string) => string | null;
  updateTabTitle: (pathPrefix: string, title: string) => void;
  setActiveSpaceId: (spaceId: string) => void;
  setActiveTagFilter: (tag: string | null) => void;
};

const initialTabs = loadSessionTabs();

export const useDesktopTabStore = create<DesktopTabState>((set, get) => ({
  tabs: initialTabs,
  activeTabId: initialTabs[0]?.id ?? "",
  activeSpaceId: "all",
  activeTagFilter: null,

  syncFromRoute: (fullPath, titleOverride) => {
    const key = tabKeyFromPath(fullPath);
    const meta = inferTabMeta(fullPath);
    const { tabs } = get();
    const existing = tabs.find((t) => t.id === key);
    if (existing) {
      const nextTitle = titleOverride?.trim() || existing.title;
      if (existing.path === fullPath && existing.title === nextTitle && get().activeTabId === key) {
        return;
      }
      const nextTabs = tabs.map((t) =>
        t.id === key ? { ...t, path: fullPath, title: nextTitle, updatedAt: Date.now() } : t,
      );
      saveSessionTabs(nextTabs);
      set({ tabs: nextTabs, activeTabId: key });
      return;
    }

    const created: DesktopTab = {
      id: key,
      path: fullPath,
      title: titleOverride?.trim() || meta.title,
      kind: meta.kind,
      updatedAt: Date.now(),
    };
    let nextTabs = [...tabs, created];
    if (nextTabs.length > MAX_TABS) {
      // Evict oldest inactive tab cleanly.
      const oldest = nextTabs
        .filter((t) => t.id !== key)
        .sort((a, b) => a.updatedAt - b.updatedAt)[0];
      if (oldest) {
        nextTabs = nextTabs.filter((t) => t.id !== oldest.id);
      }
    }
    saveSessionTabs(nextTabs);
    set({ tabs: nextTabs, activeTabId: key });
  },

  openTab: (fullPath, titleOverride) => {
    get().syncFromRoute(fullPath, titleOverride);
    const key = tabKeyFromPath(fullPath);
    return (
      get().tabs.find((t) => t.id === key) ?? {
        id: key,
        path: fullPath,
        title: titleOverride?.trim() || inferTabMeta(fullPath).title,
        kind: inferTabMeta(fullPath).kind,
        updatedAt: Date.now(),
      }
    );
  },

  closeTab: (tabId) => {
    const { tabs, activeTabId } = get();
    const idx = tabs.findIndex((t) => t.id === tabId);
    if (idx < 0) return null;
    if (tabs.length <= 1) {
      const homeTab: DesktopTab = {
        id: "/",
        path: "/",
        title: "探索首页",
        kind: "home",
        updatedAt: Date.now(),
      };
      saveSessionTabs([homeTab]);
      set({ tabs: [homeTab], activeTabId: "/" });
      return "/";
    }
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    saveSessionTabs(nextTabs);
    if (activeTabId === tabId) {
      const neighbor = nextTabs[Math.min(idx, nextTabs.length - 1)];
      set({ tabs: nextTabs, activeTabId: neighbor.id });
      return neighbor.path;
    }
    set({ tabs: nextTabs });
    return null;
  },

  updateTabTitle: (pathPrefix, title) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const key = tabKeyFromPath(pathPrefix);
    const { tabs } = get();
    if (!tabs.some((t) => t.id === key)) return;
    const nextTabs = tabs.map((t) =>
      t.id === key && t.title !== cleanTitle ? { ...t, title: cleanTitle } : t,
    );
    saveSessionTabs(nextTabs);
    set({ tabs: nextTabs });
  },

  setActiveSpaceId: (spaceId) => set({ activeSpaceId: spaceId || "all" }),
  setActiveTagFilter: (tag) => set({ activeTagFilter: tag }),
}));
