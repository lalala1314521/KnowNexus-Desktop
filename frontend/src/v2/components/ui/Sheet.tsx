import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, type HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export const Sheet = RadixDialog.Root;
export const SheetTrigger = RadixDialog.Trigger;
export const SheetClose = RadixDialog.Close;

export type SheetSide = "right" | "left" | "bottom";

export type SheetContentProps = ComponentPropsWithoutRef<typeof RadixDialog.Content> & {
  side?: SheetSide;
  showOverlay?: boolean;
  showClose?: boolean;
};

const SIDE_CLASSES: Record<SheetSide, string> = {
  right: "fixed inset-y-0 right-0 md:inset-y-3 md:right-3 z-50 h-full md:h-auto w-full max-w-md md:rounded-3xl",
  left: "fixed inset-y-0 left-0 md:inset-y-3 md:left-3 z-50 h-full md:h-auto w-full max-w-sm md:rounded-3xl",
  bottom: "fixed left-0 right-0 bottom-0 z-50 w-full rounded-t-3xl",
};

export const SheetContent = forwardRef<HTMLDivElement, SheetContentProps>(function SheetContent(
  {
    side = "right",
    showOverlay = true,
    showClose = true,
    className,
    style,
    children,
    ...props
  },
  ref,
) {
  return (
    <RadixDialog.Portal>
      {showOverlay ? (
        <RadixDialog.Overlay className="v2-sheet-overlay fixed inset-0 z-50 bg-black/30 v2-backdrop-blur" />
      ) : null}
      <RadixDialog.Content
        ref={ref}
        data-side={side}
        data-glass-container="true"
        style={side === "bottom" ? { maxHeight: "85dvh", ...style } : style}
        className={cn(
          "v2-sheet-content v2-glass-surface flex flex-col text-[var(--ink-primary)] overflow-hidden focus:outline-none",
          SIDE_CLASSES[side],
          className,
        )}
        {...props}
      >
        {children}
        {showClose ? (
          <RadixDialog.Close asChild>
            <button
              type="button"
              aria-label="关闭抽屉"
              className="v2-pressable absolute top-3.5 right-3.5 h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </RadixDialog.Close>
        ) : null}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
});

export function SheetHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 px-5 py-4 border-b border-[var(--border-default)] shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export const SheetTitle = forwardRef<
  HTMLHeadingElement,
  ComponentPropsWithoutRef<typeof RadixDialog.Title>
>(function SheetTitle({ className, ...props }, ref) {
  return (
    <RadixDialog.Title
      ref={ref}
      className={cn("text-base font-semibold tracking-tight text-[var(--ink-primary)]", className)}
      {...props}
    />
  );
});

export const SheetDescription = forwardRef<
  HTMLParagraphElement,
  ComponentPropsWithoutRef<typeof RadixDialog.Description>
>(function SheetDescription({ className, ...props }, ref) {
  return (
    <RadixDialog.Description
      ref={ref}
      className={cn("text-xs text-[var(--ink-secondary)]", className)}
      {...props}
    />
  );
});
