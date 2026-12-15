import { memo, useState } from "react";
import {
  FileText,
  Group,
  Image as ImageIcon,
  ImageDown,
  Layers,
  LayoutGrid,
  Minus,
  MoreHorizontal,
  PenTool,
  Plus,
  Presentation,
  Redo2,
  RotateCcw,
  Search,
  StickyNote,
  Undo2,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { cn } from "../../lib/cn";

export type BoardToolDockProps = {
  drawingActive: boolean;
  searchOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onCreateNote: () => void;
  onToggleDrawing: () => void;
  onInsertImage: () => void;
  onToggleSearch: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onRequestAddNode?: () => void;
  onAddGroup: () => void;
  onAddStack: () => void;
  onAddDivider: () => void;
  onRequestAutoLayout: () => void;
  onResetLayout: () => void;
  onEnterFocusMode: () => void;
  onExportStructuredNote: () => void;
  onExportPoster: () => void;
};

/**
 * Progressive-disclosure primary whiteboard tool dock.
 * Keeps only 6 core creative tools visible on the left perimeter so 85%+ of the viewport
 * stays open for thinking, while low-frequency layout & export actions live cleanly in "更多工具".
 */
export const BoardToolDock = memo(function BoardToolDock({
  drawingActive,
  searchOpen,
  canUndo,
  canRedo,
  onCreateNote,
  onToggleDrawing,
  onInsertImage,
  onToggleSearch,
  onUndo,
  onRedo,
  onRequestAddNode,
  onAddGroup,
  onAddStack,
  onAddDivider,
  onRequestAutoLayout,
  onResetLayout,
  onEnterFocusMode,
  onExportStructuredNote,
  onExportPoster,
}: BoardToolDockProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const runMoreAction = (fn: () => void) => {
    setMoreOpen(false);
    fn();
  };

  return (
    <aside aria-label="线索白板工具坞" className="v2-glass-island v2-board-dock">
      {/* 1. Create sticky / free note card */}
      <SimpleTooltip label="新建随记卡片（双击空白或按 N）" side="right">
        <button
          type="button"
          title="新建随记卡片 (N)"
          aria-label="新建随记卡片"
          onClick={onCreateNote}
          className="v2-pressable v2-board-dock-btn"
        >
          <StickyNote className="h-4 w-4" />
        </button>
      </SimpleTooltip>

      {/* 2. Freehand drawing */}
      <SimpleTooltip
        label={drawingActive ? "退出自由手绘 (D / Esc)" : "自由手绘 / 荧光笔 / 箭头 (D)"}
        side="right"
      >
        <button
          type="button"
          title="自由手绘 (D)"
          aria-label="自由手绘"
          aria-pressed={drawingActive}
          data-active={drawingActive}
          onClick={onToggleDrawing}
          className="v2-pressable v2-board-dock-btn"
        >
          <PenTool className="h-4 w-4" />
        </button>
      </SimpleTooltip>

      {/* 3. Insert local image */}
      <SimpleTooltip label="插图（支持原文拖拽或 Ctrl+V 粘贴图片/网址）" side="right">
        <button
          type="button"
          title="插图"
          aria-label="插图"
          onClick={onInsertImage}
          className="v2-pressable v2-board-dock-btn"
        >
          <ImageIcon className="h-4 w-4" />
        </button>
      </SimpleTooltip>

      {/* 4. In-board search */}
      <SimpleTooltip label="搜线索聚光 (Ctrl+F)" side="right">
        <button
          type="button"
          title="搜线索 (Ctrl+F)"
          aria-label="搜线索"
          aria-pressed={searchOpen}
          data-active={searchOpen}
          onClick={onToggleSearch}
          className="v2-pressable v2-board-dock-btn"
        >
          <Search className="h-4 w-4" />
        </button>
      </SimpleTooltip>

      <span className="h-px w-5 bg-[var(--border-default)] mx-auto my-0.5" aria-hidden="true" />

      {/* 5. Compact stacked Undo / Redo pair */}
      <div className="v2-board-dock-pair" role="group" aria-label="撤销与重做">
        <SimpleTooltip label="撤销 (Ctrl+Z)" side="right">
          <button
            type="button"
            title="撤销 (Ctrl+Z)"
            aria-label="撤销白板操作"
            disabled={!canUndo}
            onClick={onUndo}
            className="v2-pressable v2-board-dock-pair-btn"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
        </SimpleTooltip>
        <span className="h-px w-4 bg-[var(--border-default)] mx-auto" aria-hidden="true" />
        <SimpleTooltip label="重做 (Ctrl+Y / Ctrl+Shift+Z)" side="right">
          <button
            type="button"
            title="重做 (Ctrl+Y)"
            aria-label="重做白板操作"
            disabled={!canRedo}
            onClick={onRedo}
            className="v2-pressable v2-board-dock-pair-btn"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </SimpleTooltip>
      </div>

      <span className="h-px w-5 bg-[var(--border-default)] mx-auto my-0.5" aria-hidden="true" />

      {/* 6. More Tools progressive disclosure popover */}
      <Popover open={moreOpen} onOpenChange={setMoreOpen}>
        <SimpleTooltip label="更多工具（分组、卡片栈、整理排版与导出）" side="right" disabled={moreOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              title="更多工具"
              aria-label="更多工具"
              aria-expanded={moreOpen}
              data-active={moreOpen}
              className="v2-pressable v2-board-dock-btn"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </PopoverTrigger>
        </SimpleTooltip>

        <PopoverContent
          side="right"
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="w-52 p-1.5 rounded-2xl space-y-1"
        >
          <p className="px-2 pt-1 pb-0.5 text-[10px] font-medium tracking-wide text-[var(--ink-muted)]">
            结构元素
          </p>
          {onRequestAddNode ? (
            <button
              type="button"
              onClick={() => runMoreAction(onRequestAddNode)}
              className="v2-board-more-item"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
              <span className="flex-1 text-left">新增随记卡片</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => runMoreAction(onAddGroup)}
            className="v2-board-more-item"
          >
            <Group className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">添加分组框</span>
            <kbd className="v2-board-more-kbd">B</kbd>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onAddStack)}
            className="v2-board-more-item"
          >
            <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">添加卡片栈</span>
            <kbd className="v2-board-more-kbd">L</kbd>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onAddDivider)}
            className="v2-board-more-item"
          >
            <Minus className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">添加章节分隔线</span>
            <kbd className="v2-board-more-kbd">-</kbd>
          </button>

          <div className="h-px bg-[var(--border-default)] my-1" role="separator" />

          <p className="px-2 pt-0.5 pb-0.5 text-[10px] font-medium tracking-wide text-[var(--ink-muted)]">
            排版与视图
          </p>
          <button
            type="button"
            onClick={() => runMoreAction(onRequestAutoLayout)}
            className="v2-board-more-item"
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">自动整理排版</span>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onResetLayout)}
            className="v2-board-more-item"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">重置布局</span>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onEnterFocusMode)}
            className="v2-board-more-item"
          >
            <Presentation className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">专注演示模式</span>
            <kbd className="v2-board-more-kbd">P</kbd>
          </button>

          <div className="h-px bg-[var(--border-default)] my-1" role="separator" />

          <p className="px-2 pt-0.5 pb-0.5 text-[10px] font-medium tracking-wide text-[var(--ink-muted)]">
            导出
          </p>
          <button
            type="button"
            onClick={() => runMoreAction(onExportStructuredNote)}
            className={cn("v2-board-more-item")}
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">导出为结构化笔记</span>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onExportPoster)}
            className={cn("v2-board-more-item")}
          >
            <ImageDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">导出水彩海报</span>
          </button>
        </PopoverContent>
      </Popover>
    </aside>
  );
});
