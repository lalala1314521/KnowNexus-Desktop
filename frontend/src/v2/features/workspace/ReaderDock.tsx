import { useId, useRef, type ReactNode, type RefObject } from "react";
import { ChevronUp, SlidersHorizontal } from "lucide-react";
import { PopoverContent } from "../../components/ui/Popover";
import { LiquidPopoverSurface } from "../../components/tactile/optics/LiquidPopoverSurface";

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
      className="v2-compare-picker p-0"
    >
      <LiquidPopoverSurface {...props} />
    </PopoverContent>
  );
}
