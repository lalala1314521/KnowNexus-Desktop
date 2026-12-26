import { useId, useRef, type ReactNode, type RefObject } from "react";
import { ChevronUp, PanelRight, PictureInPicture2, SlidersHorizontal, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/Popover";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import { LiquidPopoverSurface } from "../../components/tactile/optics/LiquidPopoverSurface";
import { cn } from "../../lib/cn";

type PickerProps = {
  trigger: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
};

/**
 * Unified vertical liquid-glass reader dock.
 * The toggle orb is integrated into the dock spine with a quiet hairline divider when expanded,
 * and smoothly collapses/expands through the shared 2D SDF teardrop surface.
 */
export function ReaderDock({
  children,
  open,
  onOpenChange,
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const controls = useId();
  return (
    <aside
      className="v2-plugin-dock"
      aria-label="阅读插件浮空岛坞"
      data-state={open ? "open" : "closed"}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" &&
          !event.defaultPrevented &&
          event.currentTarget.contains(event.target as Node)
        ) {
          onOpenChange(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="v2-dock-toggle v2-pressable"
        aria-label={open ? "收起阅读工具栏" : "展开阅读工具栏"}
        title={open ? "收起阅读工具栏" : "展开阅读工具栏"}
        aria-controls={controls}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        {open ? (
          <ChevronUp className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
        ) : (
          <SlidersHorizontal className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
        )}
      </button>
      <LiquidPopoverSurface trigger={trigger} vertical>
        <div id={controls} className="v2-dock-tools" inert={!open} data-glass-container="true">
          <span aria-hidden="true" className="v2-dock-spine-sep" />
          {children}
        </div>
      </LiquidPopoverSurface>
    </aside>
  );
}

export function ComparePickerContent(props: PickerProps) {
  return (
    <PopoverContent
      side="left"
      align="center"
      sideOffset={12}
      collisionPadding={12}
      aria-label="选择对照资料"
      className="v2-dock-popover v2-compare-picker p-0"
    >
      <LiquidPopoverSurface {...props} />
    </PopoverContent>
  );
}

export type ReaderDockPluginSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<ReaderDockPluginSize, string> = {
  sm: "v2-dock-panel-sm",
  md: "v2-dock-panel-md",
  lg: "v2-dock-panel-lg",
};

const FILTER_DIMS: Record<ReaderDockPluginSize, { width: number; height: number }> = {
  sm: { width: 440, height: 640 },
  md: { width: 480, height: 680 },
  lg: { width: 540, height: 720 },
};

/**
 * Unified 2D SDF liquid-teardrop plugin panel attached directly to its ReaderDock icon.
 * Clicking the icon grows the glass surface organically out of that exact button,
 * while still allowing one-click docking to the right split pane or tearing off into a floating window.
 */
export function ReaderDockPluginPopover({
  title,
  icon,
  badge,
  size = "md",
  popoverOpen,
  isExternalActive,
  onToggleExternal,
  onPopoverOpenChange,
  onDockRight,
  onTearOffFloating,
  onRegisterAnchor,
  children,
}: {
  title: string;
  icon: ReactNode;
  badge?: number;
  size?: ReaderDockPluginSize;
  popoverOpen: boolean;
  /** True when the plugin is currently docked-right or torn off as a floating window. */
  isExternalActive: boolean;
  onToggleExternal: () => void;
  onPopoverOpenChange: (open: boolean) => void;
  onDockRight: () => void;
  onTearOffFloating: () => void;
  onRegisterAnchor?: (el: HTMLButtonElement | null) => void;
  children: ReactNode;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = popoverOpen || isExternalActive;
  const dims = FILTER_DIMS[size];

  const setRefs = (el: HTMLButtonElement | null) => {
    triggerRef.current = el;
    onRegisterAnchor?.(el);
  };

  if (isExternalActive) {
    return (
      <SimpleTooltip side="left" label={`${title}（点击收起）`}>
        <button
          ref={setRefs}
          type="button"
          data-active="true"
          aria-pressed="true"
          aria-label={title}
          onClick={onToggleExternal}
          className="v2-plugin-dock-btn v2-pressable"
        >
          {icon}
          {badge && badge > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-semibold tabular-nums inline-flex items-center justify-center">
              {badge > 99 ? "99+" : badge}
            </span>
          ) : null}
        </button>
      </SimpleTooltip>
    );
  }

  return (
    <Popover open={popoverOpen} onOpenChange={onPopoverOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={setRefs}
          type="button"
          data-active={active ? "true" : "false"}
          aria-pressed={active}
          title={popoverOpen ? `收起${title}` : `展开${title}`}
          aria-label={title}
          className="v2-plugin-dock-btn v2-pressable"
        >
          {icon}
          {badge && badge > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-semibold tabular-nums inline-flex items-center justify-center">
              {badge > 99 ? "99+" : badge}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="center"
        sideOffset={12}
        collisionPadding={14}
        onOpenAutoFocus={(e) => e.preventDefault()}
        aria-label={title}
        className={cn("v2-dock-popover p-0", SIZE_CLASS[size])}
      >
        <LiquidPopoverSurface
          trigger={triggerRef}
          filterWidth={dims.width}
          filterHeight={dims.height}
          surfaceClassName="v2-dock-panel-surface"
        >
          <div className="v2-dock-panel-header">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[var(--accent)] shrink-0 inline-flex">{icon}</span>
              <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                {title}
              </span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <SimpleTooltip label="停靠到右侧分屏">
                <button
                  type="button"
                  aria-label="停靠右侧分屏"
                  onClick={onDockRight}
                  className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <PanelRight className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label="拖出为独立浮窗">
                <button
                  type="button"
                  aria-label="拖出独立浮窗"
                  onClick={onTearOffFloating}
                  className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <PictureInPicture2 className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
              <SimpleTooltip label={`收起${title}`}>
                <button
                  type="button"
                  aria-label={`收起${title}`}
                  onClick={() => onPopoverOpenChange(false)}
                  className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </SimpleTooltip>
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
        </LiquidPopoverSurface>
      </PopoverContent>
    </Popover>
  );
}
