import { Keyboard } from "lucide-react";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import { useUiStore } from "../stores/uiStore";

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; desc: string }>;
}> = [
  {
    title: "全局命令与桌面导航",
    items: [
      { keys: ["⌘ / Ctrl", "K"], desc: "打开全局搜索与命令面板" },
      { keys: ["⌘ / Ctrl", "U"], desc: "放入新资料（文件 / 网页 / 随手记）" },
      { keys: ["⌘ / Ctrl", "\\"], desc: "折叠或展开桌面左侧边栏" },
      { keys: ["Alt", "← / →"], desc: "在桌面浏览历史中后退 / 前进" },
      { keys: ["?"], desc: "打开或关闭快捷键速查表" },
      { keys: ["G", "H"], desc: "回到探索首页" },
      { keys: ["G", "L"], desc: "打开资料库" },
      { keys: ["G", "N"], desc: "直达 Bear 三栏笔记工作室" },
      { keys: ["G", "A"], desc: "打开 AI 伴读工作台" },
      { keys: ["G", "K"], desc: "打开线索白板" },
      { keys: ["G", "G"], desc: "打开概念星图" },
      { keys: ["G", "P"], desc: "打开统计与导出" },
      { keys: ["G", "S"], desc: "打开工作台设置" },
    ],
  },
  {
    title: "笔记双链、阅读浮空岛与标注交互",
    items: [
      { keys: ["[["], desc: "在笔记编辑器唤出 Capacities 实时双链补全（资料 / 概念 / 笔记）" },
      { keys: ["#父/子#"], desc: "自动归入 Bear 嵌套标签树" },
      { keys: ["右键"], desc: "在资料卡、笔记卡、标签页与空间上唤出原生上下文菜单" },
      { keys: ["Esc"], desc: "退出专注无框阅读 / 关闭浮层弹窗" },
      { keys: ["划词选中"], desc: "唤出 Bear 轻标注条（荧光高亮 / 三种下划线 / 问 AI / 拖拽摘录）" },
      { keys: ["拖入随记岛"], desc: "LiquidText 式生成可连线的摘录卡并保留原文锚点" },
      { keys: ["点击标注 / [1]"], desc: "平滑定位并脉冲高亮原文对应段落" },
    ],
  },
];

export function ShortcutSheet() {
  const open = useUiStore((s) => s.shortcutSheetOpen);
  const setOpen = useUiStore((s) => s.setShortcutSheetOpen);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        title="工作台快捷键"
        description="键盘优先的桌面体验——随时按 ? 呼出或收起。"
      >
        <div className="space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--ink-muted)] flex items-center gap-1.5">
                <Keyboard className="h-3.5 w-3.5 text-[var(--accent)]" />
                {group.title}
              </h3>
              <div className="rounded-xl bg-[var(--bg-subtle)]/60 divide-y divide-[var(--border-default)] overflow-hidden">
                {group.items.map((item) => (
                  <div
                    key={item.desc}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <span className="text-[var(--ink-secondary)]">{item.desc}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) => (
                        <kbd
                          key={`${k}-${idx}`}
                          className="min-w-6 px-2 py-0.5 text-center rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] font-sans"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
