import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  BarChart3,
  BookOpen,
  Compass,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "../../../api";
import { BrandMark } from "../ui/BrandMark";
import { ThemeSwitch, ThemeToggleIcon } from "../ui/ThemeToggleIcon";
import {
  axis,
  prefersReducedMotionNow,
  snap,
  SPRINGS,
  stepSpring,
  type SpringAxis,
} from "../tactile/optics/springEngine";
import { useLibraryOverviewQuery } from "../../api/queries";
import { cn } from "../../lib/cn";
import { desktopBridge, isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { extractNoteTags } from "../../lib/noteSyntax";
import { buildNestedTagTree } from "../../lib/tagTree";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";
import { SidebarSpacesSection } from "./SidebarSpacesSection";
import { filterTagTree, SidebarTagTree } from "./SidebarTagTree";
import { SidebarTaskWidget } from "./SidebarTaskWidget";

export { filterTagTree };

type NavEntry = {
  to: string;
  label: string;
  icon: typeof Sparkles;
  countKey?: "sources" | "notes";
};

const NAV_ITEMS: readonly NavEntry[] = [
  { to: "/", label: "探索首页", icon: Sparkles },
  { to: "/sources", label: "资料库", icon: BookOpen, countKey: "sources" },
  { to: "/notes", label: "笔记库", icon: PenLine, countKey: "notes" },
  { to: "/ask", label: "AI 伴读", icon: MessageSquare },
  { to: "/knowledge", label: "线索白板", icon: Network },
  { to: "/galaxy", label: "概念星图", icon: Compass },
];

export function DesktopSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);

  const urlSearchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const activeSpaceId =
    location.pathname === "/sources"
      ? urlSearchParams.get("space")?.trim() || "all"
      : "all";
  const activeTagFilter =
    location.pathname === "/notes"
      ? urlSearchParams.get("tag")?.trim() || null
      : null;

  const { data: overview } = useLibraryOverviewQuery();
  const { data: updateCheck } = useQuery({
    queryKey: ["appUpdateCheck"] as const,
    queryFn: async () => {
      const info = await desktopBridge.app.getAppInfo().catch(() => null);
      return api.checkAppUpdate(info?.appVersion || undefined);
    },
    staleTime: 6 * 3600_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const hasAppUpdate = Boolean(updateCheck?.has_update && updateCheck?.latest_version);

  const byDoc = useAnnotationStore((s) => s.byDoc);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);

  const navListRef = useRef<HTMLElement | null>(null);
  const navPillRef = useRef<HTMLSpanElement | null>(null);
  const navItemRefs = useRef(new Map<string, HTMLAnchorElement>());
  const navPillAnimRef = useRef<{
    y: SpringAxis;
    h: SpringAxis;
    init: boolean;
    raf: number;
    last: number;
  }>({
    y: axis(0),
    h: axis(36),
    init: false,
    raf: 0,
    last: 0,
  });

  const allAnnotations = useMemo(() => getAllAnnotations(byDoc), [byDoc]);
  const hydratedAllAnnotationsRef = useRef(false);
  const lastSyncedOverviewAnnRef = useRef<number>(-1);
  useEffect(() => {
    const hydrateAll = useAnnotationStore.getState().hydrateAllFromServer;
    if (typeof hydrateAll !== "function") return;
    if (!hydratedAllAnnotationsRef.current) {
      hydratedAllAnnotationsRef.current = true;
      void hydrateAll();
      return;
    }
    const remoteAnnCount = overview?.annotations ?? 0;
    if (
      remoteAnnCount > allAnnotations.length &&
      lastSyncedOverviewAnnRef.current !== remoteAnnCount
    ) {
      lastSyncedOverviewAnnRef.current = remoteAnnCount;
      void hydrateAll();
    }
  }, [overview?.annotations, allAnnotations.length]);

  const totalSourcesCount = overview?.sources ?? 0;
  const archivedSourcesCount = overview?.archived_sources ?? 0;
  const notesCount = overview
    ? overview.notes + overview.annotations
    : standaloneNotes.length + allAnnotations.length;

  const tagTree = useMemo(() => {
    const lists: string[][] = [];
    for (const note of standaloneNotes) {
      const merged = [...note.tags, ...extractNoteTags(note.body)];
      if (merged.length > 0) lists.push(merged);
    }
    const seenAnnIds = new Set<string>();
    for (const ann of allAnnotations) {
      seenAnnIds.add(ann.id);
      const extTags = extensionsById[ann.id]?.tags ?? [];
      const merged = [...extTags, ...extractNoteTags(ann.note)];
      if (merged.length > 0) lists.push(merged);
    }
    for (const [annId, ext] of Object.entries(extensionsById)) {
      if (!seenAnnIds.has(annId) && ext.tags.length > 0) {
        lists.push(ext.tags);
      }
    }
    return buildNestedTagTree(lists);
  }, [standaloneNotes, allAnnotations, extensionsById]);

  const isArchivedActive =
    location.pathname === "/sources" &&
    (location.search.includes("archived=only") ||
      location.search.includes("include_archived=true"));

  const isNavActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/sources") {
      if (location.pathname.startsWith("/sources/")) return true;
      return location.pathname === "/sources" && !isArchivedActive;
    }
    if (to === "/ask") return location.pathname === "/ask";
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const handleSelectTag = (tagPath: string) => {
    const baseParams =
      location.pathname === "/notes" ? new URLSearchParams(urlSearchParams) : new URLSearchParams();
    if (location.pathname === "/notes" && activeTagFilter === tagPath) {
      baseParams.delete("tag");
      const qs = baseParams.toString();
      navigate(qs ? `/notes?${qs}` : "/notes");
      return;
    }
    baseParams.set("tag", tagPath);
    navigate(`/notes?${baseParams.toString()}`);
  };

  const handleClearTag = () => {
    const next = new URLSearchParams(urlSearchParams);
    next.delete("tag");
    const qs = next.toString();
    navigate(qs ? `/notes?${qs}` : "/notes");
  };

  const activeNavKey = NAV_ITEMS.find((it) => isNavActive(it.to))?.to ?? null;

  // Interruptible damped-harmonic spring gliding pill powered by springEngine.ts
  useLayoutEffect(() => {
    const pill = navPillRef.current;
    if (!pill) return;
    const st = navPillAnimRef.current;
    const cancelAnim = () => {
      if (st.raf) {
        window.cancelAnimationFrame(st.raf);
        st.raf = 0;
      }
      st.last = 0;
    };

    const activeEl = activeNavKey ? navItemRefs.current.get(activeNavKey) : null;
    if (!activeEl) {
      cancelAnim();
      st.init = false;
      pill.style.opacity = "0";
      return;
    }

    const targetY = activeEl.offsetTop;
    const targetH = activeEl.offsetHeight || 36;
    const reduced = prefersReducedMotionNow();

    if (!st.init || reduced) {
      cancelAnim();
      snap(st.y, targetY);
      snap(st.h, targetH);
      st.init = true;
      pill.style.transform = `translate3d(0, ${targetY.toFixed(1)}px, 0)`;
      pill.style.height = `${targetH.toFixed(1)}px`;
      pill.style.opacity = "1";
      return;
    }

    pill.style.opacity = "1";
    cancelAnim();
    const tick = (now: number) => {
      st.raf = 0;
      const dt = st.last ? (now - st.last) / 1000 : 0.016;
      st.last = now;
      const movingY = stepSpring(st.y, targetY, SPRINGS.sidebar, dt);
      const movingH = stepSpring(st.h, targetH, SPRINGS.sidebar, dt);
      pill.style.transform = `translate3d(0, ${st.y.x.toFixed(2)}px, 0)`;
      pill.style.height = `${Math.max(28, st.h.x).toFixed(2)}px`;
      if (movingY || movingH) {
        st.raf = window.requestAnimationFrame(tick);
      } else {
        snap(st.y, targetY);
        snap(st.h, targetH);
        pill.style.transform = `translate3d(0, ${targetY.toFixed(1)}px, 0)`;
        pill.style.height = `${targetH.toFixed(1)}px`;
      }
    };
    st.raf = window.requestAnimationFrame(tick);
    return cancelAnim;
  }, [activeNavKey, collapsed]);

  const isMac = isMacPlatform();
  const settingsTitle =
    hasAppUpdate && updateCheck?.latest_version
      ? `发现新版本 v${updateCheck.latest_version} · 点击查看更新`
      : "工作台设置";

  const organizeEntries = [
    {
      to: "/sources?archived=only",
      label: "已归档",
      ariaLabel: "已归档资料",
      title: `已归档资料${archivedSourcesCount > 0 ? ` (${archivedSourcesCount})` : ""}`,
      icon: Archive,
      badge: archivedSourcesCount > 0 ? archivedSourcesCount : null,
      activeOverride: isArchivedActive,
    },
    {
      to: "/trash",
      label: "回收站",
      ariaLabel: "回收站",
      title: "回收站",
      icon: Trash2,
      badge: null,
      activeOverride: null,
    },
    {
      to: "/report",
      label: "学习统计",
      ariaLabel: "学习统计",
      title: "学习统计",
      icon: BarChart3,
      badge: null,
      activeOverride: null,
    },
  ] as const;

  const settingsLink = (
    <NavLink
      to={hasAppUpdate ? "/settings?tab=about" : "/settings"}
      title={settingsTitle}
      aria-label="工作台设置"
      className={({ isActive }) =>
        cn(
          "relative h-7 w-7 inline-flex items-center justify-center rounded-full transition-colors",
          isActive
            ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
        )
      }
    >
      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
      {hasAppUpdate ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-app)]"
        />
      ) : null}
    </NavLink>
  );

  return (
    <aside
      aria-label="桌面工作区边栏"
      data-glass-container="true"
      style={{ transition: "width 240ms cubic-bezier(0.22, 1.12, 0.36, 1)" }}
      className={cn(
        "v2-tahoe-sidebar hidden md:flex flex-col h-full shrink-0 md:rounded-3xl select-none overflow-hidden",
        collapsed ? (isMac ? "w-18" : "w-15") : "w-60 xl:w-64",
      )}
    >
      {/* Finder / Apple Notes Top Brand & Quick Actions Area */}
      <div
        data-tauri-drag-region=""
        className={cn(
          "flex shrink-0 pt-3.5 pb-2.5",
          collapsed ? "flex-col items-center gap-1 px-2" : "items-center justify-between px-3.5",
        )}
        style={{ paddingTop: isTauriDesktop() && isMac ? 38 : undefined }}
      >
        {!collapsed ? (
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 min-w-0 py-0.5 rounded-lg hover:opacity-80 transition-opacity"
          >
            <BrandMark className="h-5 w-5 shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate">
              脉络
            </span>
          </button>
        ) : null}

        <div className={cn("flex items-center shrink-0", collapsed ? "flex-col gap-1" : "gap-0.5")}>
          {collapsed ? (
            <button
              type="button"
              title={isMac ? "展开侧边栏 (⌘\\)" : "展开侧边栏 (Ctrl+\\)"}
              aria-label="展开侧边栏"
              onClick={toggleSidebar}
              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            title={isMac ? "全局搜索与命令 (⌘K)" : "全局搜索与命令 (Ctrl+K)"}
            aria-label="全局搜索"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {!collapsed ? (
            <button
              type="button"
              title={isMac ? "收起侧边栏 (⌘\\)" : "收起侧边栏 (Ctrl+\\)"}
              aria-label="收起侧边栏"
              onClick={toggleSidebar}
              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
            >
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Scrollable Navigation + Thematic Spaces + Tag Tree + Quiet Organize Group */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 space-y-4 pb-3">
        <nav ref={navListRef} aria-label="主功能导航" className="relative space-y-0.5">
          <span
            ref={navPillRef}
            aria-hidden="true"
            className="v2-tahoe-nav-pill"
            style={{
              opacity: 0,
              height: 36,
              transition: "opacity 160ms var(--ease-out-crisp, ease-out)",
            }}
          />
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to);
            const badge =
              item.countKey === "sources"
                ? totalSourcesCount
                : item.countKey === "notes"
                  ? notesCount
                  : null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                ref={(el) => {
                  if (el) navItemRefs.current.set(item.to, el);
                  else navItemRefs.current.delete(item.to);
                }}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={cn(
                  "group relative z-10 flex items-center gap-2.5 h-9 rounded-xl px-3 text-sm transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "text-[var(--ink-primary)] font-semibold"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active
                      ? "text-[var(--ink-primary)]"
                      : "text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)]",
                  )}
                  aria-hidden="true"
                />
                {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
                {!collapsed && badge !== null && badge > 0 ? (
                  <span
                    className={cn(
                      "text-xs tabular-nums shrink-0",
                      active ? "text-[var(--ink-secondary)]" : "text-[var(--ink-muted)]",
                    )}
                  >
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Thematic Spaces */}
        {!collapsed ? (
          <SidebarSpacesSection
            activeSpaceId={activeSpaceId}
            isOnSourcesRoute={location.pathname === "/sources"}
          />
        ) : null}

        {/* Nested #Tag# Quick Tree */}
        {!collapsed ? (
          <SidebarTagTree
            tagTree={tagTree}
            activeTagFilter={activeTagFilter}
            onSelectTag={handleSelectTag}
            onClearTag={handleClearTag}
          />
        ) : null}

        {/* Quiet Organize Section (Archived / Trash / Learning Stats) */}
        {!collapsed ? (
          <section aria-label="整理" className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                整理
              </span>
            </div>
            <div className="space-y-0.5">
              {organizeEntries.map((entry) => {
                const Icon = entry.icon;
                return (
                  <NavLink
                    key={entry.to}
                    to={entry.to}
                    title={entry.title}
                    aria-label={entry.ariaLabel}
                    className={({ isActive }) => {
                      const active = entry.activeOverride ?? isActive;
                      return cn(
                        "w-full h-7 px-2.5 rounded-lg flex items-center gap-2 text-xs transition-colors",
                        active
                          ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      );
                    }}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{entry.label}</span>
                    {entry.badge !== null ? (
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
                        {entry.badge}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </div>
          </section>
        ) : (
          <nav aria-label="整理" className="flex flex-col items-center gap-1 pt-2">
            <div className="h-px w-6 bg-[var(--border-default)] mb-1" aria-hidden="true" />
            {organizeEntries.map((entry) => {
              const Icon = entry.icon;
              return (
                <NavLink
                  key={entry.to}
                  to={entry.to}
                  title={entry.title}
                  aria-label={entry.ariaLabel}
                  className={({ isActive }) => {
                    const active = entry.activeOverride ?? isActive;
                    return cn(
                      "h-8 w-8 inline-flex items-center justify-center rounded-xl transition-colors",
                      active
                        ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                    );
                  }}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </NavLink>
              );
            })}
          </nav>
        )}
      </div>

      {/* Single Airy Tahoe Bottom Bar (Zero hard border-t) */}
      <div className="px-2.5 pt-1.5 pb-2.5 space-y-2 shrink-0">
        <SidebarTaskWidget collapsed={collapsed} />

        {!collapsed ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="放入资料 (Ctrl+U)"
              aria-label="放入资料"
              className="v2-pressable h-8 px-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-hover)] hover:bg-[var(--bg-active)] text-xs font-medium text-[var(--ink-primary)] transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>放入资料</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {settingsLink}
              <ThemeSwitch dark={resolvedTheme === "dark"} onToggle={toggleTheme} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="放入资料 (Ctrl+U)"
              aria-label="放入资料"
              className="v2-pressable h-8 w-8 inline-flex items-center justify-center rounded-full bg-[var(--bg-hover)] hover:bg-[var(--bg-active)] text-[var(--ink-primary)] transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            {settingsLink}
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === "dark" ? "切换浅色主题" : "切换深色主题"}
              aria-label={resolvedTheme === "dark" ? "切换浅色主题" : "切换深色主题"}
              className="h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <ThemeToggleIcon dark={resolvedTheme === "dark"} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
