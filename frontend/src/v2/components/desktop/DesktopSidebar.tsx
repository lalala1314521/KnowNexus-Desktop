import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  FolderPlus,
  Hash,
  Layers,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import { BrandMark } from "../ui/BrandMark";
import { ThemeSwitch, ThemeToggleIcon } from "../ui/ThemeToggleIcon";
import { useSourcesQuery } from "../../api/queries";
import { cn } from "../../lib/cn";
import { isMacPlatform, isTauriDesktop } from "../../lib/desktopBridge";
import { extractNoteTags } from "../../lib/noteSyntax";
import { buildNestedTagTree, type TagTreeNode } from "../../lib/tagTree";
import { getAllAnnotations, useAnnotationStore } from "../../stores/annotationStore";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useDesktopTabStore } from "../../stores/desktopTabStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useTaskStore } from "../../stores/taskStore";
import { useUiStore } from "../../stores/uiStore";

type NavEntry = {
  to: string;
  label: string;
  color: string;
  icon: typeof Sparkles;
  countKey?: "sources" | "notes";
};

const THINGS_NAV: NavEntry[] = [
  { to: "/", label: "探索首页", color: "#3b82f6", icon: Sparkles },
  { to: "/sources", label: "书架与资料", color: "#e04f5f", icon: BookOpen, countKey: "sources" },
  { to: "/notes", label: "笔记工作室", color: "#8b5cf6", icon: PenLine, countKey: "notes" },
  { to: "/knowledge", label: "侦探线索网", color: "#10b981", icon: Network },
  { to: "/ask", label: "AI 伴读", color: "#0ea5e9", icon: MessageSquare },
  { to: "/galaxy", label: "概念星图", color: "#6366f1", icon: Compass },
  { to: "/sources?tab=serendipity", label: "重逢漫游", color: "#f59e0b", icon: Sun },
];

function SidebarTagRow({
  node,
  depth,
  activeTag,
  expanded,
  onToggleExpand,
  onSelect,
}: {
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  expanded: Record<string, boolean>;
  onToggleExpand: (path: string, currentOpen: boolean) => void;
  onSelect: (path: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded[node.fullPath] ?? depth === 0;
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
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Full-height Things 3 x Craft translucent desktop sidebar.
 * Automatically yields on `/notes` where Bear's iconic dark graphite rail takes over.
 */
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
  const deleteCollection = useUiStore((s) => s.deleteCollection);
  const pushToast = useUiStore((s) => s.pushToast);

  const activeSpaceId = useDesktopTabStore((s) => s.activeSpaceId);
  const setActiveSpaceId = useDesktopTabStore((s) => s.setActiveSpaceId);
  const activeTagFilter = useDesktopTabStore((s) => s.activeTagFilter);
  const setActiveTagFilter = useDesktopTabStore((s) => s.setActiveTagFilter);

  const { data: sources = [] } = useSourcesQuery(false);
  const byDoc = useAnnotationStore((s) => s.byDoc);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);
  const extensionsById = useNotesExtensionStore((s) => s.extensionsById);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const tasks = useTaskStore((s) => s.tasks);
  const setDisplayMode = useTaskStore((s) => s.setDisplayMode);
  const runningTasksCount = tasks.filter(
    (t) => t.status === "parsing" || t.status === "generating",
  ).length;

  const [spaceMenuOpen, setSpaceMenuOpen] = useState(false);
  const [creatingSpace, setCreatingSpace] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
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
  const notesCount = standaloneNotes.length + allAnnotations.length;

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

  // Bear Notes Studio uses its own signature contrast dark graphite left rail (zero double sidebars).
  if (location.pathname === "/notes") {
    return null;
  }

  const activeSpace = collections.find((c) => c.id === activeSpaceId) ?? null;

  const isNavActive = (to: string) => {
    if (to === "/sources?tab=serendipity") {
      return location.pathname === "/sources" && location.search.includes("tab=serendipity");
    }
    if (to === "/") return location.pathname === "/";
    if (to === "/sources") {
      return location.pathname === "/sources" && !location.search.includes("tab=serendipity");
    }
    if (to === "/ask") {
      return location.pathname === "/ask" || location.pathname.startsWith("/sources/");
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const handleCreateSpace = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = spaceName.trim();
    if (!trimmed) return;
    const created = createCollection(trimmed);
    setSpaceName("");
    setCreatingSpace(false);
    setSpaceMenuOpen(false);
    setActiveSpaceId(created.id);
    navigate("/sources");
    pushToast({ kind: "success", title: `已创建空间「${created.name}」` });
  };

  const handleSelectSpace = (spaceId: string) => {
    setActiveSpaceId(spaceId);
    setSpaceMenuOpen(false);
    if (location.pathname !== "/sources") {
      navigate("/sources");
    }
  };

  const handleSelectTag = (tagPath: string) => {
    setActiveTagFilter(activeTagFilter === tagPath ? null : tagPath);
    navigate(`/notes?tag=${encodeURIComponent(tagPath)}`);
  };

  return (
    <aside
      aria-label="桌面工作区边栏"
      className="hidden md:flex flex-col h-full shrink-0 border-r border-[var(--border-default)] bg-[var(--bg-app)] select-none transition-all"
      style={{ width: collapsed ? 58 : 224 }}
    >
      {/* Seamless Full-Height Top Window Drag Area (No ugly heavy titlebar border!) */}
      <div
        data-tauri-drag-region=""
        className="flex items-center justify-between px-3.5 pt-3.5 pb-2 shrink-0"
        style={{ paddingTop: isTauriDesktop() && isMacPlatform() ? 34 : undefined }}
      >
        {!collapsed ? (
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 min-w-0 py-0.5 rounded-lg hover:opacity-80 transition-opacity"
          >
            <BrandMark className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold tracking-tight text-[var(--ink-secondary)] truncate">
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

      {/* Craft Multi-Space Floating Switcher Card */}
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
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums truncate leading-tight mt-0.5">
                  {activeSpace
                    ? `${activeSpace.sourceIds.length} 份资料`
                    : `${sources.length} 份资料 · ${notesCount} 篇笔记`}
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
            <div className="v2-glass-island absolute left-3 right-3 top-full mt-1 z-30 rounded-xl p-1.5 space-y-0.5 v2-spotlight-enter">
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
                <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">{sources.length}</span>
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
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: col.color }}
                  />
                  <span className="flex-1 truncate text-left">{col.name}</span>
                  <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                    {col.sourceIds.length}
                  </span>
                </button>
              ))}
              <div className="pt-1 mt-1 border-t border-[var(--border-default)]">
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
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Scrollable Things 3 Colorful Navigation + Craft Spaces + Bear Tags */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 pb-3 space-y-5">
        <nav aria-label="核心工作区" className="space-y-0.5">
          {THINGS_NAV.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to);
            const badge =
              item.countKey === "sources"
                ? sources.length
                : item.countKey === "notes"
                  ? notesCount
                  : null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 h-8 rounded-lg text-[13px] transition-colors",
                  collapsed ? "justify-center px-0" : "px-2.5",
                  active
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-semibold"
                    : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" style={{ color: item.color }} />
                {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
                {!collapsed && badge !== null && badge > 0 ? (
                  <span className="text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0">
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Craft Thematic Spaces */}
        {!collapsed ? (
          <section aria-label="专题空间" className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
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
              <form onSubmit={handleCreateSpace} className="px-1.5 py-1">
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
                collections.map((col) => {
                  const active = activeSpaceId === col.id && location.pathname === "/sources";
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => handleSelectSpace(col.id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openContextMenu(
                          e.clientX,
                          e.clientY,
                          [
                            {
                              id: "open-space",
                              label: `进入空间「${col.name}」`,
                              onSelect: () => handleSelectSpace(col.id),
                            },
                            { id: "sep-del", separator: true },
                            {
                              id: "delete-space",
                              label: "删除此空间",
                              danger: true,
                              onSelect: () => {
                                deleteCollection(col.id);
                                if (activeSpaceId === col.id) setActiveSpaceId("all");
                                pushToast({ kind: "info", title: `已删除空间「${col.name}」` });
                              },
                            },
                          ],
                          col.name,
                        );
                      }}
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
                      <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {col.sourceIds.length}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        ) : null}

        {/* Bear Nested #Tag# Quick Tree */}
        {!collapsed && tagTree.length > 0 ? (
          <section aria-label="标签" className="space-y-1">
            <div className="px-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                标签
              </span>
              {activeTagFilter ? (
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className="text-[11px] text-[var(--accent)] hover:underline"
                >
                  清除
                </button>
              ) : null}
            </div>
            <div className="space-y-0.5">
              {tagTree.slice(0, 10).map((node) => (
                <SidebarTagRow
                  key={node.fullPath}
                  node={node}
                  depth={0}
                  activeTag={activeTagFilter}
                  expanded={expandedTags}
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

      {/* Things 3 Quiet Bottom Action Strip (ZERO IDE Status Bar!) */}
      <div className="px-2.5 py-2.5 border-t border-[var(--border-default)] space-y-1.5 shrink-0">
        {runningTasksCount > 0 && !collapsed ? (
          <button
            type="button"
            onClick={() => setDisplayMode("expanded")}
            className="w-full h-7 px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium flex items-center justify-between"
          >
            <span>后台处理中</span>
            <span className="tabular-nums">{runningTasksCount} 项</span>
          </button>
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
              to="/settings"
              title="工作台设置"
              aria-label="工作台设置"
              className={({ isActive }) =>
                cn(
                  "h-7 w-7 inline-flex items-center justify-center rounded-lg transition-colors",
                  isActive
                    ? "bg-[var(--bg-active)] text-[var(--ink-primary)]"
                    : "text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )
              }
            >
              <Settings className="h-3.5 w-3.5" />
            </NavLink>
          </div>

          {!collapsed ? (
            <ThemeSwitch dark={resolvedTheme === "dark"} onToggle={toggleTheme} />
          ) : (
            <button
              type="button"
              onClick={toggleTheme}
              title={resolvedTheme === "dark" ? "切换到暖白日间" : "切换到深炭黑夜"}
              aria-label="切换主题"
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
