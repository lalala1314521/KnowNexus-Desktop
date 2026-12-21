import { memo, useEffect, useRef, useState } from "react";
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
import { attachElasticGlass } from "../../components/tactile/optics";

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
  const dockRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const buttons = Array.from(dock.querySelectorAll<HTMLElement>(".v2-board-dock-btn"));
    const cleanups = buttons.map((btn) => attachElasticGlass(btn, { strength: 2.8, maxScale: 1.07 }));
    return () => {
      for (const off of cleanups) off();
    };
  }, []);

  const runMoreAction = (fn: () => void) => {
    setMoreOpen(false);
    fn();
  };

  return (
    <aside
      ref={dockRef}
      aria-label="线索白板工具坞"
      data-glass-container="true"
      className="v2-glass-bar v2-board-dock absolute"
    >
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

      <span className="v2-board-dock-sep" aria-hidden="true" />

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
        <span className="v2-board-dock-pair-sep" aria-hidden="true" />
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

      <span className="v2-board-dock-sep" aria-hidden="true" />

      {/* 6. More Tools progressive disclosure popover */}
      <Popover open={moreOpen} onOpenChange={setMoreOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            title="更多工具（分组、卡片栈、整理排版与导出）"
            aria-label="更多工具（分组、卡片栈、整理排版与导出）"
            aria-expanded={moreOpen}
            data-active={moreOpen}
            className="v2-pressable v2-board-dock-btn"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </PopoverTrigger>

        <PopoverContent
          side="right"
          align="end"
          sideOffset={12}
          collisionPadding={12}
          style={{ padding: 6 }}
          className="v2-board-more-popover w-56 space-y-0.5"
        >
          <p className="v2-board-more-heading">结构元素</p>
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

          <p className="v2-board-more-heading">排版与视图</p>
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

          <p className="v2-board-more-heading">导出</p>
          <button
            type="button"
            onClick={() => runMoreAction(onExportStructuredNote)}
            className="v2-board-more-item"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">导出为结构化笔记</span>
          </button>
          <button
            type="button"
            onClick={() => runMoreAction(onExportPoster)}
            className="v2-board-more-item"
          >
            <ImageDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
            <span className="flex-1 text-left">导出水彩海报</span>
          </button>
        </PopoverContent>
      </Popover>
    </aside>
  );
});
