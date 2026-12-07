import { Command } from "cmdk";
import * as RadixDialog from "@radix-ui/react-dialog";
import { useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Compass,
  Database,
  FileText,
  FolderOpen,
  GitBranch,
  Highlighter,
  Home,
  Loader2,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  StickyNote,
  Sun,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useGraphsQuery, useSourcesQuery } from "../api/queries";
import {
  SEARCH_TYPE_LABELS,
  flattenSearchGroups,
  readRecentSearches,
  recordRecentSearch,
  searchItemHref,
  useSearchQuery,
  type SearchResultEntry,
  type SearchType,
} from "../features/search/useSearchQuery";
import { desktopBridge, isDetachedWindow, isMacPlatform, isTauriDesktop } from "../lib/desktopBridge";
import { cleanDisplayTitle, errorMessage, formatCompactSourcePath, sourceTypeLabel } from "../lib/format";
import { useNotesExtensionStore } from "../stores/notesExtensionStore";
import { useUiStore } from "../stores/uiStore";
import {
  formatShortcutKeys,
  getCommandById,
  getNavigationCommands,
  runCommand,
  type CommandContext,
  type CommandId,
} from "./commands";

const RECENT_COMMANDS_KEY = "nexus-v2:recent-commands";
const MAX_RECENT_COMMANDS = 20;

const SEARCH_TYPE_ICONS: Record<SearchType, LucideIcon> = {
  source: FileText,
  note: StickyNote,
  annotation: Highlighter,
  graph: GitBranch,
  space: FolderOpen,
};

const NAV_COMMAND_META: Partial<Record<CommandId, { icon: LucideIcon; keywords: string }>> = {
  "nav.home": { icon: Home, keywords: "home explore 首页 搜索 星环" },
  "nav.library": { icon: BookOpen, keywords: "sources library 文档 资料库 书架" },
  "nav.notes": { icon: StickyNote, keywords: "notes clips annotations 随记 笔记 摘录 批注 双链" },
  "nav.ask": { icon: MessageSquare, keywords: "ask chat agent 提问 伴读" },
  "nav.knowledge": { icon: GitBranch, keywords: "knowledge board graph 线索 白板 大纲" },
  "nav.galaxy": { icon: Compass, keywords: "galaxy 领域 路径 星图" },
  "nav.search": { icon: Search, keywords: "search fulltext 全文检索 搜索 查找" },
  "nav.report": { icon: BarChart3, keywords: "report stats 周报 统计 导出" },
  "nav.trash": { icon: Trash2, keywords: "trash 删除 恢复 清空 回收" },
  "nav.settings": { icon: Settings, keywords: "settings 模型 API Key 外观 桌面 备份 关于" },
};

function readRecentCommands(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_COMMANDS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string" && v.length > 0).slice(0, MAX_RECENT_COMMANDS);
  } catch {
    return [];
  }
}

function recordRecentCommand(id: string): string[] {
  const next = [id, ...readRecentCommands().filter((item) => item !== id)].slice(0, MAX_RECENT_COMMANDS);
  try {
    window.localStorage.setItem(RECENT_COMMANDS_KEY, JSON.stringify(next));
  } catch {
    // Restricted storage is non-fatal.
  }
  return next;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const pushToast = useUiStore((s) => s.pushToast);
  const location = useLocation();
  const navigate = useNavigate();
  const detached = isDetachedWindow();
  const isMac = isMacPlatform();
  const navigationCommands = getNavigationCommands();

  const { data: sources = [] } = useSourcesQuery(false);
  const { data: graphs = [] } = useGraphsQuery(false);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);

  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [recentCommands, setRecentCommands] = useState<string[]>(() => readRecentCommands());
  const hasQuery = query.trim().length > 0;
  const {
    data: searchData,
    isFetching: searchFetching,
    isError: searchError,
  } = useSearchQuery(query, [], { limit: 8 });
  const searchEntries = useMemo(
    () => flattenSearchGroups(searchData?.groups).slice(0, 8),
    [searchData],
  );

  const trackCmd = (id: string) => {
    setRecentCommands(recordRecentCommand(id));
  };

  const go = (path: string, cmdId?: string, handoffToMain = false) => {
    if (cmdId) trackCmd(cmdId);
    setOpen(false);
    if (detached && handoffToMain) {
      const safeRoute = path.split("#", 1)[0] || "/";
      void desktopBridge.window.focusMainWindow(safeRoute).then((focused) => {
        if (!focused) navigate(path);
      });
      return;
    }
    navigate(path);
  };

  const rememberQuery = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    recordRecentSearch(trimmed);
    setRecentSearches(readRecentSearches());
  };

  const openSearchEntry = (entry: SearchResultEntry) => {
    rememberQuery();
    go(searchItemHref(entry.type, entry.item));
  };

  const openAllResults = () => {
    rememberQuery();
    go(`/search?q=${encodeURIComponent(query.trim())}`, undefined, true);
  };

  const runRecentSearch = (value: string) => {
    recordRecentSearch(value);
    setRecentSearches(readRecentSearches());
    go(`/search?q=${encodeURIComponent(value)}`, undefined, true);
  };

  const handleQuickBackup = async () => {
    trackCmd("sys.backup");
    setOpen(false);
    try {
      const created = await api.createBackup();
      pushToast({
        kind: "success",
        title: "联合备份已创建",
        description: `备份 ${created.id}，共含原件 ${created.object_count} 个。`,
      });
    } catch (err) {
      pushToast({ kind: "error", title: "创建备份失败", description: errorMessage(err) });
    }
  };

  const handleRevealDataDir = async () => {
    trackCmd("sys.openDataDir");
    setOpen(false);
    if (!isTauriDesktop()) {
      pushToast({ kind: "info", title: "仅桌面端支持打开本地目录" });
      return;
    }
    try {
      const info = await api.systemInfo();
      const target = info.data_dir;
      if (!target) throw new Error("数据目录尚未就绪");
      const ok = await desktopBridge.fs.revealInFileManager(target);
      if (!ok) throw new Error("无法在系统文件管理器中打开目录");
    } catch (err) {
      pushToast({ kind: "error", title: "打开目录失败", description: errorMessage(err) });
    }
  };

  const handleRestartService = async () => {
    trackCmd("sys.restartSidecar");
    setOpen(false);
    if (!isTauriDesktop()) {
      pushToast({ kind: "info", title: "仅桌面端支持重启本地服务" });
      return;
    }
    const ok = await desktopBridge.sidecar.restart();
    pushToast({
      kind: ok ? "info" : "error",
      title: ok ? "正在重启本地服务…" : "无法触发重启",
    });
  };

  const commandContext: CommandContext = {
    navigate: (path) => go(path, undefined, true),
    pathname: location.pathname,
  };

  const formatCommandShortcut = (cmd: ReturnType<typeof getCommandById>): string | undefined => {
    if (!cmd) return undefined;
    const keys = formatShortcutKeys(cmd, isMac);
    return keys.length > 0 ? keys.join(" ") : undefined;
  };

  const runRegisteredCommand = (id: CommandId) => {
    trackCmd(id);
    setOpen(false);
    const cmd = getCommandById(id);
    if (cmd) {
      runCommand(cmd, commandContext);
    }
  };

  const importCmd = getCommandById("file.import");
  const newNoteCmd = getCommandById("file.newNote");
  const themeCmd = getCommandById("view.toggleTheme");
  const logsCmd = getCommandById("help.logs");

  const actionCatalog: Array<{
    id: string;
    label: string;
    keywords: string;
    shortcut?: string;
    icon: LucideIcon;
    iconClass: string;
    run: () => void;
  }> = [
    {
      id: "file.import",
      label: importCmd?.label ?? "放入资料",
      keywords: "放入新资料 导入新资料 上传 文件 粘贴 URL PDF 视频",
      shortcut: formatCommandShortcut(importCmd),
      icon: Plus,
      iconClass: "text-[var(--accent)]",
      run: () => runRegisteredCommand("file.import"),
    },
    {
      id: "file.newNote",
      label: newNoteCmd?.label ?? "新建笔记",
      keywords: "新建独立笔记 新建笔记 随记 写作 笔记本 编辑器",
      shortcut: formatCommandShortcut(newNoteCmd),
      icon: StickyNote,
      iconClass: "text-[var(--warm)]",
      run: () => runRegisteredCommand("file.newNote"),
    },
    {
      id: "view.toggleTheme",
      label: resolvedTheme === "dark" ? "切换浅色主题" : "切换深色主题",
      keywords: `${themeCmd?.label ?? "切换主题"} 深色 浅色 外观 日夜`,
      shortcut: formatCommandShortcut(themeCmd),
      icon: resolvedTheme === "dark" ? Sun : Moon,
      iconClass: resolvedTheme === "dark" ? "text-[var(--warm)]" : "text-[var(--accent)]",
      run: () => runRegisteredCommand("view.toggleTheme"),
    },
    {
      id: "sys.backup",
      label: "导出联合备份",
      keywords: "backup 备份 联合备份 快照",
      icon: Database,
      iconClass: "text-[var(--accent)]",
      run: () => void handleQuickBackup(),
    },
    {
      id: "sys.restartSidecar",
      label: "重启本地服务",
      keywords: "restart sidecar 重启 服务 后端",
      icon: RefreshCw,
      iconClass: "text-[var(--ink-secondary)]",
      run: () => void handleRestartService(),
    },
    {
      id: "sys.openDataDir",
      label: "打开数据目录",
      keywords: "data dir 数据目录 文件夹",
      icon: FolderOpen,
      iconClass: "text-[var(--ink-secondary)]",
      run: () => void handleRevealDataDir(),
    },
    {
      id: "help.logs",
      label: logsCmd?.label ?? "打开日志目录",
      keywords: "logs 日志目录 诊断",
      shortcut: formatCommandShortcut(logsCmd),
      icon: ScrollText,
      iconClass: "text-[var(--ink-secondary)]",
      run: () => runRegisteredCommand("help.logs"),
    },
  ];

  const recentActionItems = useMemo(() => {
    const byId = new Map(actionCatalog.map((a) => [a.id, a]));
    return recentCommands
      .map((id) => byId.get(id))
      .filter((item): item is (typeof actionCatalog)[number] => Boolean(item))
      .slice(0, 4);
  }, [recentCommands, resolvedTheme]);

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="v2-dialog-overlay fixed inset-0 z-50 bg-black/30 v2-backdrop-blur" />
        <RadixDialog.Content
          aria-label="全局搜索与命令"
          style={{ maxHeight: "68vh" }}
          className="v2-glass-surface v2-dialog-content fixed left-1/2 top-20 z-50 w-11/12 max-w-xl -translate-x-1/2 rounded-2xl text-[var(--ink-primary)] overflow-hidden focus:outline-none"
        >
          <RadixDialog.Title className="sr-only">搜索资料、随记、脉络或切换功能</RadixDialog.Title>
          <RadixDialog.Description className="sr-only">
            使用方向键选择，按回车确认，按 Esc 关闭
          </RadixDialog.Description>
          <Command className="flex flex-col max-h-full">
            <div className="flex items-center gap-2.5 px-4 h-12 border-b border-[var(--border-default)]">
              <Search className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <Command.Input
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder="搜索资料、随记、划线、白板、空间或快捷指令…"
                className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
              />
              <kbd className="text-xs text-[var(--ink-muted)] px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)]">
                ESC
              </kbd>
            </div>

            <Command.List style={{ maxHeight: "52vh" }} className="overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-sm text-[var(--ink-muted)]">
                没有找到匹配的内容
              </Command.Empty>

              {hasQuery ? (
                <Command.Group heading="搜索结果">
                  {searchEntries.map((entry) => {
                    const Icon = SEARCH_TYPE_ICONS[entry.type];
                    return (
                      <Command.Item
                        key={`${entry.type}:${entry.item.id}`}
                        value={`${query} ${entry.item.title} ${entry.item.subtitle ?? ""} ${SEARCH_TYPE_LABELS[entry.type]}`}
                        onSelect={() => openSearchEntry(entry)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                      >
                        <Icon className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                        <span className="flex-1 truncate">
                          {cleanDisplayTitle(entry.item.title, "未命名条目")}
                        </span>
                        {entry.item.subtitle ? (
                          <span
                            title={entry.item.subtitle}
                            className="text-xs font-mono text-[var(--ink-muted)] shrink-0 max-w-40 truncate"
                          >
                            {formatCompactSourcePath(entry.item.subtitle)}
                          </span>
                        ) : null}
                        <span className="text-xs text-[var(--accent)] shrink-0">
                          {SEARCH_TYPE_LABELS[entry.type]}
                        </span>
                      </Command.Item>
                    );
                  })}
                  {searchError ? (
                    <div className="px-3 py-2 text-xs text-[var(--ink-muted)]">
                      检索服务暂不可用，可前往结果页重试。
                    </div>
                  ) : searchFetching ? (
                    <div className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--ink-muted)]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      正在检索…
                    </div>
                  ) : searchEntries.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-[var(--ink-muted)]">
                      没有匹配的本地内容。
                    </div>
                  ) : null}
                  <Command.Item
                    value={`查看全部结果 ${query} 搜索 search`}
                    onSelect={openAllResults}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                  >
                    <Search className="h-4 w-4 text-[var(--accent)]" />
                    <span className="flex-1">查看全部结果</span>
                    <kbd className="text-xs text-[var(--ink-muted)]">Enter</kbd>
                  </Command.Item>
                </Command.Group>
              ) : (
                <>
                  {recentActionItems.length > 0 ? (
                    <Command.Group heading="最近使用">
                      {recentActionItems.map((act) => {
                        const Icon = act.icon;
                        return (
                          <Command.Item
                            key={`recent:${act.id}`}
                            value={`最近 ${act.label} ${act.keywords}`}
                            onSelect={act.run}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                          >
                            <Icon className={`h-4 w-4 ${act.iconClass}`} />
                            <span className="flex-1">{act.label}</span>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                  ) : null}
                  {recentSearches.length > 0 ? (
                    <Command.Group heading="最近搜索">
                      {recentSearches.map((value) => (
                        <Command.Item
                          key={value}
                          value={`${value} 最近搜索`}
                          onSelect={() => runRecentSearch(value)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                        >
                          <Search className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                          <span className="flex-1 truncate">{value}</span>
                          <span className="text-xs text-[var(--ink-muted)]">搜索</span>
                        </Command.Item>
                      ))}
                    </Command.Group>
                  ) : null}
                </>
              )}

              <Command.Group heading="快捷操作">
                {actionCatalog.map((act) => {
                  const Icon = act.icon;
                  return (
                    <Command.Item
                      key={act.id}
                      value={`${act.label} ${act.keywords}`}
                      onSelect={act.run}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                    >
                      <Icon className={`h-4 w-4 ${act.iconClass}`} />
                      <span className="flex-1">{act.label}</span>
                      {act.shortcut ? (
                        <kbd className="text-xs text-[var(--ink-muted)]">{act.shortcut}</kbd>
                      ) : null}
                    </Command.Item>
                  );
                })}
              </Command.Group>

              <Command.Group heading="工作区跳转" className="mt-1">
                {navigationCommands.map((cmd) => {
                  const route = cmd.route ?? "/";
                  const meta = NAV_COMMAND_META[cmd.id];
                  const Icon = meta?.icon ?? Compass;
                  const shortcutKeys = formatShortcutKeys(cmd, isMac);
                  return (
                    <Command.Item
                      key={cmd.id}
                      value={`${cmd.label} ${meta?.keywords ?? route}`}
                      onSelect={() => go(route, undefined, true)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--ink-secondary)] shrink-0" />
                      <span className="flex-1 truncate">{cmd.label}</span>
                      {shortcutKeys.length > 0 ? (
                        <kbd className="text-xs text-[var(--ink-muted)] shrink-0">
                          {shortcutKeys.join(" ")}
                        </kbd>
                      ) : null}
                    </Command.Item>
                  );
                })}
              </Command.Group>

              {sources.length > 0 ? (
                <Command.Group heading="个人资料库" className="mt-1">
                  {sources.slice(0, 30).map((source) => (
                    <Command.Item
                      key={source.id}
                      value={`${source.title} ${source.source_name ?? ""} ${source.type}`}
                      onSelect={() =>
                        go(
                          source.latest_version_id
                            ? `/sources/${encodeURIComponent(source.id)}?version_id=${encodeURIComponent(source.latest_version_id)}`
                            : `/sources/${encodeURIComponent(source.id)}`,
                        )
                      }
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                    >
                      <FileText className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
                      <span className="flex-1 truncate">
                        {cleanDisplayTitle(source.title || source.source_name)}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)] shrink-0">
                        {sourceTypeLabel(source.type)}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}

              {standaloneNotes.length > 0 ? (
                <Command.Group heading="独立笔记与随记" className="mt-1">
                  {standaloneNotes.slice(0, 20).map((note) => {
                    const label =
                      note.title.trim() ||
                      note.body.trim().slice(0, 32) ||
                      "未命名笔记";
                    return (
                      <Command.Item
                        key={note.id}
                        value={`${label} ${note.body.slice(0, 80)} ${note.tags.join(" ")}`}
                        onSelect={() => go(`/notes?id=${encodeURIComponent(note.id)}`)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                      >
                        <StickyNote className="h-4 w-4 text-[var(--warm)] shrink-0" />
                        <span className="flex-1 truncate">{label}</span>
                        {note.tags[0] ? (
                          <span className="text-xs text-[var(--ink-muted)] shrink-0">
                            #{note.tags[0]}
                          </span>
                        ) : null}
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              ) : null}

              {graphs.length > 0 ? (
                <Command.Group heading="线索白板与脉络" className="mt-1">
                  {graphs.slice(0, 20).map((graph) => (
                    <Command.Item
                      key={graph.id}
                      value={`${graph.title} ${graph.source_name ?? ""}`}
                      onSelect={() => go(`/knowledge?graph=${encodeURIComponent(graph.id)}`)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                    >
                      <GitBranch className="h-4 w-4 text-[var(--accent)] shrink-0" />
                      <span className="flex-1 truncate">{cleanDisplayTitle(graph.title)}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
