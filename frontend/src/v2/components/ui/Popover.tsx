import * as RadixPopover from "@radix-ui/react-popover";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverAnchor = RadixPopover.Anchor;
export const PopoverClose = RadixPopover.Close;

export const PopoverContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixPopover.Content>
>(function PopoverContent({ className, align = "center", sideOffset = 6, style, ...props }, ref) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        data-glass-container="true"
        style={{
          transformOrigin: "var(--radix-popover-content-transform-origin)",
          ...style,
        }}
        className={cn(
          "v2-popover-content v2-glass-surface z-50 rounded-2xl p-3 text-[var(--ink-primary)] focus:outline-none",
          className,
        )}
        {...props}
      />
    </RadixPopover.Portal>
  );
});
