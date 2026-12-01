import { Command } from "cmdk";
import * as RadixDialog from "@radix-ui/react-dialog";
import {
  BarChart3,
  BookOpen,
  Compass,
  FileText,
  GitBranch,
  Home,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  StickyNote,
  Sun,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useGraphsQuery, useSourcesQuery } from "../api/queries";
import { useNotesExtensionStore } from "../stores/notesExtensionStore";
import { useUiStore } from "../stores/uiStore";
import { cleanDisplayTitle, sourceTypeLabel } from "../lib/format";

export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const setImportOpen = useUiStore((s) => s.setImportOpen);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const navigate = useNavigate();

  const { data: sources = [] } = useSourcesQuery(false);
  const { data: graphs = [] } = useGraphsQuery(false);
  const standaloneNotes = useNotesExtensionStore((s) => s.standaloneNotes);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/30 v2-backdrop-blur" />
        <RadixDialog.Content
          aria-label="全局搜索与命令"
          style={{ maxHeight: "68vh" }}
          className="v2-glass-island fixed left-1/2 top-20 z-50 w-11/12 max-w-xl -translate-x-1/2 rounded-2xl text-[var(--ink-primary)] overflow-hidden focus:outline-none v2-spotlight-enter"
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
                placeholder="搜索资料、随记、线索白板或快捷指令…"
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

              <Command.Group heading="快捷操作">
                <Command.Item
                  value="导入新资料 上传 文件 粘贴 URL PDF"
                  onSelect={() => {
                    setOpen(false);
                    setImportOpen(true);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                >
                  <Plus className="h-4 w-4 text-[var(--accent)]" />
                  <span className="flex-1">放入新资料</span>
                  <kbd className="text-xs text-[var(--ink-muted)]">Ctrl U</kbd>
                </Command.Item>
                <Command.Item
                  value="新建笔记 随记 写作 Bear 笔记工作室"
                  onSelect={() => go("/notes?new=1")}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                >
                  <StickyNote className="h-4 w-4 text-[var(--warm)]" />
                  <span className="flex-1">新建独立笔记</span>
                </Command.Item>
                <Command.Item
                  value="切换深色浅色主题 外观 日夜"
                  onSelect={() => {
                    toggleTheme();
                    setOpen(false);
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                >
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4 text-[var(--warm)]" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--accent)]" />
                  )}
                  <span className="flex-1">
                    切换到{resolvedTheme === "dark" ? "纯净白日" : "极简深炭"}外观
                  </span>
                </Command.Item>
              </Command.Group>

              <Command.Group heading="工作区跳转" className="mt-1">
                {[
                  { label: "探索首页", keywords: "home explore 首页 搜索 星环", path: "/", icon: Home },
                  { label: "资料与笔记", keywords: "sources library 文档 资料库", path: "/sources", icon: BookOpen },
                  { label: "笔记工作室", keywords: "notes bear clips annotations 随记 笔记 摘录 批注 双链", path: "/notes", icon: StickyNote },
                  { label: "伴读研读", keywords: "ask chat agent 提问 伴读", path: "/ask", icon: MessageSquare },
                  { label: "线索白板", keywords: "knowledge board graph 线索 白板 大纲", path: "/knowledge", icon: GitBranch },
                  { label: "概念星图", keywords: "galaxy 领域 路径 星图", path: "/galaxy", icon: Compass },
                  { label: "统计与导出", keywords: "report stats 周报 统计 导出", path: "/report", icon: BarChart3 },
                  { label: "工作台设置", keywords: "settings 模型 API Key 外观 桌面", path: "/settings", icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.path}
                      value={`${item.label} ${item.keywords}`}
                      onSelect={() => go(item.path)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm cursor-pointer data-[selected=true]:bg-[var(--bg-hover)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--ink-secondary)]" />
                      <span>{item.label}</span>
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
