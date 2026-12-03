import { Keyboard } from "lucide-react";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import { isMacPlatform } from "../lib/desktopBridge";
import { useUiStore } from "../stores/uiStore";
import { COMMAND_GROUPS, commandsInGroup, formatShortcutKeys } from "./commands";

/**
 * 非命令手势提示：这些操作不是全局命令（没有 CommandId），
 * 但属于键盘/鼠标可完成的任务路径，因此与 COMMANDS 生成的命令清单分开展示。
 */
const GESTURE_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; desc: string }>;
}> = [
  {
    title: "浏览与编辑手势",
    items: [
      { keys: ["Alt", "← / →"], desc: "在桌面浏览历史中后退 / 前进" },
      { keys: ["[["], desc: "在笔记编辑器唤出实时双链补全（资料 / 概念 / 笔记）" },
      { keys: ["#父/子#"], desc: "自动归入嵌套标签树" },
      { keys: ["右键"], desc: "在资料卡、笔记卡、标签页与空间上唤出原生上下文菜单" },
      { keys: ["划词选中"], desc: "唤出轻标注条（荧光高亮 / 三种下划线 / 问 AI / 拖拽摘录）" },
      { keys: ["拖入随记岛"], desc: "生成可连线的摘录卡并保留原文锚点" },
      { keys: ["点击标注 / [1]"], desc: "平滑定位并脉冲高亮原文对应段落" },
    ],
  },
];

function ShortcutRow({
  label,
  keys,
}: {
  label: string;
  keys: string[];
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
      <span className="text-[var(--ink-secondary)]">{label}</span>
      <span className="flex items-center gap-1 shrink-0">
        {keys.map((key, index) => (
          <kbd
            key={`${key}-${index}`}
            className="min-w-6 px-2 py-0.5 text-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] font-sans"
          >
            {key}
          </kbd>
        ))}
      </span>
    </div>
  );
}

function ShortcutGroup({
  title,
  items,
}: {
  title: string;
  items: Array<{ id: string; label: string; keys: string[] }>;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-[var(--ink-muted)] flex items-center gap-1.5">
        <Keyboard className="h-3.5 w-3.5 text-[var(--accent)]" />
        {title}
      </h3>
      <div className="rounded-xl bg-[var(--bg-subtle)]/60 divide-y divide-[var(--border-default)] overflow-hidden">
        {items.map((item) => (
          <ShortcutRow key={item.id} label={item.label} keys={item.keys} />
        ))}
      </div>
    </section>
  );
}

export function ShortcutSheet() {
  const open = useUiStore((s) => s.shortcutSheetOpen);
  const setOpen = useUiStore((s) => s.setShortcutSheetOpen);
  const isMac = isMacPlatform();

  // 命令快捷键清单完全由 COMMANDS 生成，避免与菜单 / 全局 keydown 各自维护一份。
  const commandGroups = COMMAND_GROUPS.map((group) => ({
    title: group,
    items: commandsInGroup(group)
      .map((command) => ({
        id: command.id,
        label: command.description ?? command.label,
        keys: formatShortcutKeys(command, isMac),
      }))
      .filter((item) => item.keys.length > 0),
  })).filter((group) => group.items.length > 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title="工作台快捷键"
        description="键盘优先的桌面体验——随时按 ? 呼出或收起；命令清单与应用菜单一致。"
        className="v2-glass-surface"
      >
        <div className="space-y-5">
          {commandGroups.map((group) => (
            <ShortcutGroup key={group.title} title={group.title} items={group.items} />
          ))}
          {GESTURE_GROUPS.map((group) => (
            <ShortcutGroup
              key={group.title}
              title={group.title}
              items={group.items.map((item, index) => ({
                id: `${group.title}-${index}`,
                label: item.desc,
                keys: item.keys,
              }))}
            />
          ))}
          <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
            菜单、全局快捷键与这张速查表读取同一份命令定义；输入框聚焦时只响应全局搜索、放入资料、侧栏、退出等明确命令。
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
