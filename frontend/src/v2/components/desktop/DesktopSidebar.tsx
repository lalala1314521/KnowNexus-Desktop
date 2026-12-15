import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Archive,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  FolderPlus,
  Hash,
  Layers,
  Loader2,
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
  X,
} from "lucide-react";
import { api } from "../../../api";
import { BrandMark } from "../ui/BrandMark";
import { ThemeSwitch, ThemeToggleIcon } from "../ui/ThemeToggleIcon";
import { useLibraryOverviewQuery } from "../../api/queries";
import { cn } from "../../lib/cn";
import { desktopBridge, isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { extractNoteTags } from "../../lib/noteSyntax";
import { buildNestedTagTree, type TagTreeNode } from "../../lib/tagTree";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore } from "../../stores/uiStore";

type NavEntry = {
  to: string;
  label: string;
  icon: typeof Sparkles;
  countKey?: "sources" | "notes";
};

const SPACE_COLOR_PALETTE = [
  "#225952",
  "#b96028",
  "#3a5ba0",
  "#8e4351",
  "#6b4c9a",
  "#0f766e",
];

const NAV_ITEMS: readonly NavEntry[] = [
  { to: "/", label: "探索首页", icon: Sparkles },
  { to: "/sources", label: "资料库", icon: BookOpen, countKey: "sources" },
  { to: "/notes", label: "笔记库", icon: PenLine, countKey: "notes" },
  { to: "/ask", label: "AI 伴读", icon: MessageSquare },
  { to: "/knowledge", label: "线索白板", icon: Network },
  { to: "/galaxy", label: "概念星图", icon: Compass },
];

export function filterTagTree(nodes: TagTreeNode[], needle: string): TagTreeNode[] {
  const result: TagTreeNode[] = [];
  for (const node of nodes) {
    const selfMatches =
      node.fullPath.toLowerCase().includes(needle) ||
      node.segment.toLowerCase().includes(needle);
    if (selfMatches) {
      result.push(node);
      continue;
    }
    const filteredChildren = filterTagTree(node.children, needle);
    if (filteredChildren.length > 0) {
      result.push({ ...node, children: filteredChildren });
    }
  }
  return result;
}

function SidebarTagRow({
  node,
  depth,
  activeTag,
  expanded,
  forceExpand = false,
  onToggleExpand,
  onSelect,
}: {
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  expanded: Record<string, boolean>;
  forceExpand?: boolean;
  onToggleExpand: (path: string, currentOpen: boolean) => void;
  onSelect: (path: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = forceExpand || (expanded[node.fullPath] ?? depth === 0);
  const isActive = activeTag === node.fullPath;

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1.5 h-7 rounded-lg px-2 text-xs transition-colors cursor-pointer",
          isActive
            ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
        )}
        style={{ paddingLeft: 8 + depth * 12 }}
        onClick={() => onSelect(node.fullPath)}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isOpen ? "折叠标签" : "展开标签"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.fullPath, isOpen);
            }}
            className="h-4 w-4 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
          >
            {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        ) : (
          <Hash className="h-3 w-3 text-[var(--ink-muted)] shrink-0" />
        )}
        <span className="flex-1 truncate">{node.segment}</span>
        <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">{node.count}</span>
      </div>
      {hasChildren && isOpen ? (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <SidebarTagRow
              key={child.fullPath}
              node={child}
              depth={depth + 1}
              activeTag={activeTag}
              expanded={expanded}
              forceExpand={forceExpand}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DesktopSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const collections = useUiStore((s) => s.collections);
  const createCollection = useUiStore((s) => s.createCollection);
  const updateCollection = useUiStore((s) => s.updateCollection);
  const reorderCollections = useUiStore((s) => s.reorderCollections);
  const deleteCollection = useUiStore((s) => s.deleteCollection);
  const pushToast = useUiStore((s) => s.pushToast);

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
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const tasks = useTaskStore((s) => s.tasks);
  const activeTaskId = useTaskStore((s) => s.activeTaskId);
  const taskDisplayMode = useTaskStore((s) => s.displayMode);
  const setDisplayMode = useTaskStore((s) => s.setDisplayMode);
  const removeTask = useTaskStore((s) => s.removeTask);
  const runningTasksCount = tasks.filter(
    (t) => t.status === "parsing" || t.status === "generating",
  ).length;
  const focusedTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0] ?? null;
  const focusedTaskRunning =
    focusedTask?.status === "parsing" || focusedTask?.status === "generating";
  const focusedTaskDone = focusedTask?.status === "done";
  const focusedTaskFailed =
    focusedTask?.status === "error" || focusedTask?.status === "cancelled";
  const focusedTaskProgress = !focusedTask
    ? 0
    : focusedTaskDone
      ? 100
      : Math.min(
          96,
          Math.max(8, Math.round(focusedTask.progress ?? (focusedTask.status === "parsing" ? 12 : 24))),
        );

  const [spaceMenuOpen, setSpaceMenuOpen] = useState(false);
  const [creatingSpace, setCreatingSpace] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const [renamingSpaceId, setRenamingSpaceId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dragSpaceId, setDragSpaceId] = useState<string | null>(null);
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
  const [showAllTags, setShowAllTags] = useState(false);
  const [tagFilterInput, setTagFilterInput] = useState("");
  const spaceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!spaceMenuOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (spaceMenuRef.current && !spaceMenuRef.current.contains(ev.target as Node)) {
        setSpaceMenuOpen(false);
        setCreatingSpace(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setSpaceMenuOpen(false);
        setCreatingSpace(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [spaceMenuOpen]);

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

  const visibleTags = useMemo(() => {
    if (!showAllTags) return tagTree.slice(0, 10);
    const needle = tagFilterInput.trim().toLowerCase();
    if (!needle) return tagTree;
    return filterTagTree(tagTree, needle);
  }, [tagTree, showAllTags, tagFilterInput]);

  const activeSpace = collections.find((c) => c.id === activeSpaceId) ?? null;

  const isNavActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/sources") {
      if (location.pathname.startsWith("/sources/")) return true;
      return (
        location.pathname === "/sources" &&
        !location.search.includes("archived=only") &&
        !location.search.includes("include_archived=true")
      );
    }
    if (to === "/ask") return location.pathname === "/ask";
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const handleCreateSpace = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = spaceName.trim();
    if (!trimmed) return;
    const created = await createCollection(trimmed);
    if (!created) return;
    setSpaceName("");
    setCreatingSpace(false);
    setSpaceMenuOpen(false);
    navigate(`/sources?space=${encodeURIComponent(created.id)}`);
    pushToast({ kind: "success", title: `已创建空间「${created.name}」` });
  };

  const handleSelectSpace = (spaceId: string) => {
    setSpaceMenuOpen(false);
    if (spaceId === "all") {
      navigate("/sources");
    } else {
      navigate(`/sources?space=${encodeURIComponent(spaceId)}`);
    }
  };

  const handleCommitRename = async (spaceId: string) => {
    const clean = renameValue.trim();
    setRenamingSpaceId(null);
    if (!clean) return;
    const ok = await updateCollection(spaceId, { name: clean });
    if (ok) pushToast({ kind: "success", title: `已重命名为「${clean}」` });
  };

  const handleMoveSpace = async (spaceId: string, direction: "top" | "up" | "down") => {
    const ids = collections.map((c) => c.id);
    const idx = ids.indexOf(spaceId);
    if (idx < 0) return;
    const next = [...ids];
    if (direction === "top") {
      if (idx === 0) return;
      next.splice(idx, 1);
      next.unshift(spaceId);
    } else if (direction === "up") {
      if (idx === 0) return;
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    } else {
      if (idx >= next.length - 1) return;
      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
    }
    await reorderCollections(next);
  };

  const handleDropSpace = async (targetSpaceId: string) => {
    if (!dragSpaceId || dragSpaceId === targetSpaceId) {
      setDragSpaceId(null);
      return;
    }
    const ids = collections.map((c) => c.id);
    const fromIdx = ids.indexOf(dragSpaceId);
    const toIdx = ids.indexOf(targetSpaceId);
    setDragSpaceId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...ids];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await reorderCollections(next);
  };

  const handleDeleteSpaceWithUndo = async (spaceId: string, name: string) => {
    const ok = await deleteCollection(spaceId);
    if (!ok) return;
    if (activeSpaceId === spaceId) {
      navigate("/sources", { replace: true });
    }
    pushToast({
      kind: "info",
      title: `已删除空间「${name}」`,
      description: "空间内资料不会被删除，30 天内可在回收站恢复。",
      timeoutMs: 8000,
      action: {
        label: "撤销",
        onClick: async () => {
          try {
            await api.restoreTrashItem("space", spaceId);
            const { refreshWorkspaceFromBackend } = await import("../../lib/workspaceHydrator");
            await refreshWorkspaceFromBackend("spaces");
            pushToast({ kind: "success", title: `已恢复空间「${name}」` });
          } catch (err) {
            pushToast({
              kind: "error",
              title: "撤销失败",
              description: err instanceof Error ? err.message : "请前往回收站恢复。",
            });
          }
        },
      },
    });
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

  const isMac = isMacPlatform();

  return (
    <aside
      aria-label="桌面工作区边栏"
      style={{ transition: "width 200ms cubic-bezier(0, 0, 0.2, 1)" }}
      className={cn(
        "hidden md:flex flex-col h-full shrink-0 border-r border-[var(--border-default)] bg-[var(--bg-app)] select-none",
        collapsed ? (isMac ? "w-18" : "w-15") : "w-60 xl:w-64",
      )}
    >
      {/* Seamless Full-Height Top Window Drag Area */}
      <div
        data-tauri-drag-region=""
        className={cn(
          "flex items-center pt-3.5 pb-2 shrink-0",
          collapsed ? "justify-center px-2" : "justify-between px-3.5",
        )}
        style={{ paddingTop: isTauriDesktop() && isMac ? 34 : undefined }}
      >
        {!collapsed ? (
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 min-w-0 py-0.5 rounded-lg hover:opacity-80 transition-opacity"
          >
            <BrandMark className="h-5 w-5 shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate">
              脉络 KnowNexus
            </span>
          </button>
        ) : null}
        <button
          type="button"
          title={collapsed ? "展开侧边栏 (Ctrl+\\)" : "收起侧边栏 (Ctrl+\\)"}
          aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
          onClick={toggleSidebar}
          className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-3.5 w-3.5" />
          ) : (
            <PanelLeftClose className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Multi-Space Switcher Card */}
      {!collapsed ? (
        <div ref={spaceMenuRef} className="px-3 pb-3 relative shrink-0">
          <button
            type="button"
            onClick={() => setSpaceMenuOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-all text-left shadow-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-6 w-6 rounded-lg inline-flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: activeSpace ? `${activeSpace.color}20` : "var(--accent-soft)",
                  color: activeSpace ? activeSpace.color : "var(--accent)",
                }}
              >
                <Layers className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ink-primary)] truncate leading-tight">
                  {activeSpace ? activeSpace.name : "全部知识空间"}
                </p>
                <p className="text-xs text-[var(--ink-muted)] tabular-nums truncate leading-tight mt-0.5">
                  {activeSpace
                    ? `${activeSpace.sourceIds.length} 份资料`
                    : `${totalSourcesCount} 份资料 · ${notesCount} 篇笔记`}
                </p>
              </div>
            </div>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0 transition-transform",
                spaceMenuOpen && "rotate-180",
              )}
            />
          </button>

          {spaceMenuOpen ? (
            <div
              data-state="open"
              data-side="bottom"
              style={{ transformOrigin: "top left" }}
              className="v2-glass-surface v2-popover-content absolute left-3 right-3 top-full mt-1 z-30 rounded-xl p-1.5 space-y-0.5"
            >
              <button
                type="button"
                onClick={() => handleSelectSpace("all")}
                className={cn(
                  "w-full h-7 px-2 rounded-lg flex items-center justify-between text-xs transition-colors",
                  activeSpaceId === "all"
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <span>全部知识空间</span>
                <span className="tabular-nums text-xs text-[var(--ink-muted)]">{totalSourcesCount}</span>
              </button>
              {collections.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleSelectSpace(col.id)}
                  className={cn(
                    "w-full h-7 px-2 rounded-lg flex items-center gap-2 text-xs transition-colors",
                    activeSpaceId === col.id
                      ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: col.color }} />
                  <span className="flex-1 truncate text-left">{col.name}</span>
                  <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                    {col.sourceIds.length}
                  </span>
                </button>
              ))}
              <div className="my-1 border-t border-[var(--border-default)]" />
              <button
                type="button"
                onClick={() => {
                  setSpaceMenuOpen(false);
                  setCreatingSpace(true);
                }}
                className="w-full h-7 px-2 rounded-lg flex items-center gap-1.5 text-xs text-[var(--accent)] hover:bg-[var(--bg-hover)]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>新建专题空间…</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Scrollable Navigation + Thematic Spaces + Tag Tree */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 space-y-4 pb-3">
        <nav aria-label="主功能导航" className="space-y-0.5">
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
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 h-9 rounded-xl px-3 text-sm transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] font-semibold shadow-xs border border-[var(--border-default)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)]",
                  )}
                  aria-hidden="true"
                />
                {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
                {!collapsed && badge !== null && badge > 0 ? (
                  <span
                    className={cn(
                      "text-xs tabular-nums shrink-0",
                      active ? "text-[var(--accent)] opacity-80" : "text-[var(--ink-muted)]",
                    )}
                  >
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Thematic Spaces (Rename / Color / Reorder / Pin / Open in Window / Delete with Undo) */}
        {!collapsed ? (
          <section aria-label="专题空间" className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                专题空间
              </span>
              <button
                type="button"
                title="新建专题空间"
                aria-label="新建专题空间"
                onClick={() => setCreatingSpace((v) => !v)}
                className="h-5 w-5 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <FolderPlus className="h-3 w-3" />
              </button>
            </div>

            {creatingSpace ? (
              <form onSubmit={(e) => void handleCreateSpace(e)} className="px-1.5 py-1">
                <input
                  autoFocus
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setCreatingSpace(false);
                      setSpaceName("");
                    }
                  }}
                  placeholder="输入空间名回车…"
                  className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                />
              </form>
            ) : null}

            <div className="space-y-0.5">
              {collections.length === 0 && !creatingSpace ? (
                <button
                  type="button"
                  onClick={() => setCreatingSpace(true)}
                  className="w-full h-7 px-2.5 rounded-lg text-left text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-secondary)] transition-colors"
                >
                  + 创建第一个专题空间
                </button>
              ) : (
                collections.map((col, idx) => {
                  const active = activeSpaceId === col.id && location.pathname === "/sources";
                  const isRenaming = renamingSpaceId === col.id;
                  if (isRenaming) {
                    return (
                      <form
                        key={col.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleCommitRename(col.id);
                        }}
                        className="px-1.5 py-1 space-y-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)]"
                      >
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setRenamingSpaceId(null);
                          }}
                          aria-label="重命名专题空间"
                          className="w-full h-6 px-1.5 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
                        />
                        <div className="flex items-center justify-between gap-1 px-1">
                          <div className="flex items-center gap-1">
                            {SPACE_COLOR_PALETTE.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`设为颜色 ${hex}`}
                                onClick={() => void updateCollection(col.id, { color: hex })}
                                className={cn(
                                  "h-3.5 w-3.5 rounded-full border",
                                  col.color === hex ? "border-[var(--ink-primary)] scale-110" : "border-transparent",
                                )}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <button
                            type="submit"
                            className="text-xs font-medium text-[var(--accent)] hover:underline"
                          >
                            保存
                          </button>
                        </div>
                      </form>
                    );
                  }
                  return (
                    <button
                      key={col.id}
                      type="button"
                      draggable
                      onDragStart={() => setDragSpaceId(col.id)}
                      onDragOver={(e) => {
                        if (dragSpaceId && dragSpaceId !== col.id) e.preventDefault();
                      }}
                      onDrop={() => void handleDropSpace(col.id)}
                      onDragEnd={() => setDragSpaceId(null)}
                      onClick={() => handleSelectSpace(col.id)}
                      onKeyDown={(e) => {
                        if (e.altKey && e.key === "ArrowUp") {
                          e.preventDefault();
                          void handleMoveSpace(col.id, "up");
                        } else if (e.altKey && e.key === "ArrowDown") {
                          e.preventDefault();
                          void handleMoveSpace(col.id, "down");
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        const nextColor =
                          SPACE_COLOR_PALETTE[
                            (SPACE_COLOR_PALETTE.indexOf(col.color) + 1) % SPACE_COLOR_PALETTE.length
                          ];
                        openContextMenu(
                          e.clientX,
                          e.clientY,
                          [
                            {
                              id: "open-space",
                              label: `进入空间「${col.name}」`,
                              onSelect: () => handleSelectSpace(col.id),
                            },
                            {
                              id: "open-space-window",
                              label: "在新窗口打开",
                              onSelect: () => {
                                void desktopBridge.window.openDetached(
                                  `/sources?space=${encodeURIComponent(col.id)}`,
                                  `专题空间 · ${col.name}`,
                                );
                              },
                            },
                            { id: "sep-edit", separator: true },
                            {
                              id: "rename-space",
                              label: "重命名与配色…",
                              onSelect: () => {
                                setRenamingSpaceId(col.id);
                                setRenameValue(col.name);
                              },
                            },
                            {
                              id: "cycle-color",
                              label: "切换标记颜色",
                              onSelect: () => void updateCollection(col.id, { color: nextColor }),
                            },
                            ...(idx > 0
                              ? [
                                  {
                                    id: "pin-top",
                                    label: "置顶到首位",
                                    onSelect: () => void handleMoveSpace(col.id, "top"),
                                  },
                                  {
                                    id: "move-up",
                                    label: "上移 (Alt+↑)",
                                    onSelect: () => void handleMoveSpace(col.id, "up"),
                                  },
                                ]
                              : []),
                            ...(idx < collections.length - 1
                              ? [
                                  {
                                    id: "move-down",
                                    label: "下移 (Alt+↓)",
                                    onSelect: () => void handleMoveSpace(col.id, "down"),
                                  },
                                ]
                              : []),
                            { id: "sep-del", separator: true },
                            {
                              id: "delete-space",
                              label: "删除此空间",
                              danger: true,
                              onSelect: () => void handleDeleteSpaceWithUndo(col.id, col.name),
                            },
                          ],
                          col.name,
                        );
                      }}
                      title="拖拽排序或按 Alt+↑/↓ 调整顺序；右键可重命名与配色"
                      className={cn(
                        "w-full h-7 px-2.5 rounded-lg flex items-center gap-2 text-xs transition-colors",
                        active
                          ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                      )}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: col.color }}
                      />
                      <span className="flex-1 truncate text-left">{col.name}</span>
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                        {col.sourceIds.length}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        ) : null}

        {/* Nested #Tag# Quick Tree with "View All" search */}
        {!collapsed && tagTree.length > 0 ? (
          <section aria-label="标签" className="space-y-1">
            <div className="px-2.5 flex items-center justify-between gap-1">
              <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                标签
              </span>
              <div className="flex items-center gap-1.5">
                {activeTagFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = new URLSearchParams(urlSearchParams);
                      next.delete("tag");
                      const qs = next.toString();
                      navigate(qs ? `/notes?${qs}` : "/notes");
                    }}
                    className="text-xs text-[var(--accent)] hover:underline"
                  >
                    清除
                  </button>
                ) : null}
                {tagTree.length > 10 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllTags((v) => !v);
                      setTagFilterInput("");
                    }}
                    className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    {showAllTags ? "收起" : `全部 (${tagTree.length})`}
                  </button>
                ) : null}
              </div>
            </div>

            {showAllTags ? (
              <div className="px-1.5">
                <input
                  value={tagFilterInput}
                  onChange={(e) => setTagFilterInput(e.target.value)}
                  placeholder="筛选标签…"
                  aria-label="筛选全部标签"
                  className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            ) : null}

            <div className="space-y-0.5">
              {visibleTags.map((node) => (
                <SidebarTagRow
                  key={node.fullPath}
                  node={node}
                  depth={0}
                  activeTag={activeTagFilter}
                  expanded={expandedTags}
                  forceExpand={Boolean(showAllTags && tagFilterInput.trim())}
                  onToggleExpand={(path, currentOpen) =>
                    setExpandedTags((prev) => ({ ...prev, [path]: !currentOpen }))
                  }
                  onSelect={handleSelectTag}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Bottom Action & More Strip */}
      <div className="px-2.5 py-2.5 border-t border-[var(--border-default)] space-y-1.5 shrink-0">
        {focusedTask ? (
          !collapsed ? (
            <div
              data-task-trigger="sidebar"
              className={cn(
                "relative overflow-hidden rounded-xl border transition-colors",
                taskDisplayMode === "expanded"
                  ? "border-[var(--accent)] bg-[var(--bg-surface)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]",
              )}
            >
              <div className="flex items-center gap-1.5 px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => setDisplayMode(taskDisplayMode === "expanded" ? "pill" : "expanded")}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  title={`${focusedTask.title} · ${focusedTask.stage || "点击查看任务详情"}`}
                >
                  {focusedTaskRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)] shrink-0" />
                  ) : focusedTaskDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                        {focusedTask.title}
                      </span>
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums shrink-0",
                          focusedTaskDone
                            ? "text-[var(--ok)]"
                            : focusedTaskFailed
                              ? "text-[var(--danger)]"
                              : "text-[var(--accent)]",
                        )}
                      >
                        {focusedTaskDone
                          ? "就绪"
                          : focusedTaskFailed
                            ? "失败"
                            : `${focusedTaskProgress}%`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {runningTasksCount > 1
                        ? `共 ${runningTasksCount} 项后台处理中`
                        : focusedTask.stage || (focusedTaskDone ? "脉络已就绪" : "正在处理…")}
                    </p>
                  </div>
                </button>
                {!focusedTaskRunning ? (
                  <button
                    type="button"
                    aria-label="关闭任务提示"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTask(focusedTask.id);
                    }}
                    className="h-5 w-5 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
              <div className="h-0.5 w-full bg-[var(--bg-hover)]">
                <div
                  className={cn(
                    "h-full transition-all duration-500",
                    focusedTaskRunning && "bg-[var(--accent)]",
                    focusedTaskDone && "bg-[var(--ok)]",
                    focusedTaskFailed && "bg-[var(--danger)]",
                  )}
                  style={{ width: `${focusedTaskProgress}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex justify-center" data-task-trigger="sidebar">
              <button
                type="button"
                onClick={() => setDisplayMode(taskDisplayMode === "expanded" ? "pill" : "expanded")}
                title={`${focusedTask.title} · ${focusedTaskDone ? "已完成" : focusedTaskFailed ? "失败" : `${focusedTaskProgress}%`}`}
                aria-label="后台任务进度"
                className={cn(
                  "relative h-8 w-8 inline-flex items-center justify-center rounded-lg transition-colors",
                  taskDisplayMode === "expanded"
                    ? "bg-[var(--bg-active)]"
                    : "hover:bg-[var(--bg-hover)]",
                )}
              >
                <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
                  <circle
                    cx="12"
                    cy="12"
                    r="9.5"
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth="2"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="9.5"
                    fill="none"
                    stroke={
                      focusedTaskDone
                        ? "var(--ok)"
                        : focusedTaskFailed
                          ? "var(--danger)"
                          : "var(--accent)"
                    }
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={59.7}
                    strokeDashoffset={59.7 * (1 - focusedTaskProgress / 100)}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center">
                  {focusedTaskRunning ? (
                    <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                  ) : focusedTaskDone ? (
                    <CheckCircle2 className="h-3 w-3 text-[var(--ok)]" />
                  ) : (
                    <AlertCircle className="h-3 w-3 text-[var(--danger)]" />
                  )}
                </span>
              </button>
            </div>
          )
        ) : null}

        {!collapsed ? (
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="放入资料 (Ctrl+U)"
              className="flex-1 h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>放入资料</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/notes?new=1")}
              title="新建笔记"
              aria-label="新建笔记"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <PenLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="全局搜索与命令 (Ctrl+K)"
              aria-label="全局搜索"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="放入资料 (Ctrl+U)"
              aria-label="放入资料"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="全局搜索 (Ctrl+K)"
              aria-label="全局搜索"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)]"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        )}

        <div
          className={cn(
            "flex items-center",
            collapsed ? "flex-col gap-1" : "justify-between px-1",
          )}
        >
          <div className={cn("flex items-center gap-0.5", collapsed && "flex-col")}>
            <NavLink
              to="/sources?archived=only"
              title={`已归档资料${archivedSourcesCount > 0 ? ` (${archivedSourcesCount})` : ""}`}
              aria-label="已归档资料"
              className={cn(
                "h-7 w-7 inline-flex items-center justify-center rounded-lg transition-colors",
                location.pathname === "/sources" &&
                  (location.search.includes("archived=only") ||
                    location.search.includes("include_archived=true"))
                  ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
              )}
            >
              <Archive className="h-3.5 w-3.5" />
            </NavLink>
            <NavLink
              to="/trash"
              title="回收站"
              aria-label="回收站"
              className={({ isActive }) =>
                cn(
                  "h-7 w-7 inline-flex items-center justify-center rounded-lg transition-colors",
                  isActive
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )
              }
            >
              <Trash2 className="h-3.5 w-3.5" />
            </NavLink>
            <NavLink
              to="/report"
              title="学习统计"
              aria-label="学习统计"
              className={({ isActive }) =>
                cn(
                  "h-7 w-7 inline-flex items-center justify-center rounded-lg transition-colors",
                  isActive
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )
              }
            >
              <BarChart3 className="h-3.5 w-3.5" />
            </NavLink>
            <NavLink
              to={hasAppUpdate ? "/settings?tab=about" : "/settings"}
              title={
                hasAppUpdate && updateCheck?.latest_version
                  ? `发现新版本 v${updateCheck.latest_version} · 点击查看更新`
                  : "工作台设置"
              }
              aria-label="工作台设置"
              className={({ isActive }) =>
                cn(
                  "relative h-7 w-7 inline-flex items-center justify-center rounded-lg transition-colors",
                  isActive
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )
              }
            >
              <Settings className="h-3.5 w-3.5" />
              {hasAppUpdate ? (
                <span
                  aria-hidden="true"
                  className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-app)]"
                />
              ) : null}
            </NavLink>
          </div>

          {!collapsed ? (
            <ThemeSwitch dark={resolvedTheme === "dark"} onToggle={toggleTheme} />
          ) : (
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === "dark" ? "切换浅色主题" : "切换深色主题"}
              aria-label={resolvedTheme === "dark" ? "切换浅色主题" : "切换深色主题"}
              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <ThemeToggleIcon dark={resolvedTheme === "dark"} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
