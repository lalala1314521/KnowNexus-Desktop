import { memo, useId, useRef, useState } from "react";
import {
  ChevronUp,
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
  Wrench,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { LiquidPopoverSurface } from "../../components/tactile/optics/LiquidPopoverSurface";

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
 * Unified vertical liquid-glass whiteboard tool dock:
 * - Shares the same origin-anchored 2D SDF teardrop language as the Reader dock:
 *   collapsing/expanding the dock itself AND blooming "更多工具" directly from/back-into
 *   its trigger orb without rubbery overshoot.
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
  const [dockOpen, setDockOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const toolsId = useId();

  const runMoreAction = (fn: () => void) => {
    setMoreOpen(false);
    fn();
  };

  return (
    <aside
      aria-label="线索白板工具坞"
      data-state={dockOpen ? "open" : "closed"}
      className="v2-board-dock absolute"
      onKeyDown={(event) => {
        if (
          event.key === "Escape" &&
          !event.defaultPrevented &&
          !moreOpen &&
          event.currentTarget.contains(event.target as Node)
        ) {
          setDockOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className="v2-board-dock-toggle v2-pressable"
        aria-label={dockOpen ? "收起白板工具坞" : "展开白板工具坞"}
        title={dockOpen ? "收起白板工具坞" : "展开白板工具坞"}
        aria-controls={toolsId}
        aria-expanded={dockOpen}
        onClick={() => {
          if (dockOpen) setMoreOpen(false);
          setDockOpen((v) => !v);
        }}
      >
        {dockOpen ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      <LiquidPopoverSurface
        trigger={toggleRef}
        vertical
        surfaceClassName="v2-board-dock-surface"
        filterWidth={120}
        filterHeight={460}
      >
        <div
          id={toolsId}
          className="v2-board-dock-tools"
          inert={!dockOpen}
          data-glass-container="true"
        >
          <span className="v2-board-dock-sep" aria-hidden="true" />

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

          {/* 6. Origin-anchored liquid teardrop "更多工具" popover */}
          <Popover open={moreOpen} onOpenChange={setMoreOpen}>
            <PopoverTrigger asChild>
              <button
                ref={moreTriggerRef}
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
              className="v2-board-more-popover w-56 p-0"
            >
              <LiquidPopoverSurface
                trigger={moreTriggerRef}
                surfaceClassName="v2-picker-surface p-1.5 space-y-0.5"
                filterWidth={320}
                filterHeight={460}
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
              </LiquidPopoverSurface>
            </PopoverContent>
          </Popover>
        </div>
      </LiquidPopoverSurface>
    </aside>
  );
});
