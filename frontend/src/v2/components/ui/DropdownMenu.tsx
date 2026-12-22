import * as RadixDropdown from "@radix-ui/react-dropdown-menu";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export function DropdownMenu({
  modal = false,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Root>) {
  return <RadixDropdown.Root modal={modal} {...props} />;
}
export const DropdownMenuTrigger = RadixDropdown.Trigger;
export const DropdownMenuSub = RadixDropdown.Sub;

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  style,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Content>) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        sideOffset={sideOffset}
        data-glass-container="true"
        style={{
          transformOrigin: "var(--radix-dropdown-menu-content-transform-origin)",
          ...style,
        }}
        className={cn(
          "v2-popover-content v2-glass-surface z-50 min-w-44 p-1.5 rounded-2xl text-[var(--ink-primary)] focus:outline-none",
          className,
        )}
        {...props}
      />
    </RadixDropdown.Portal>
  );
}

export function DropdownMenuSubTrigger({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.SubTrigger>) {
  return (
    <RadixDropdown.SubTrigger
      className={cn(
        "flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm rounded-lg outline-none select-none cursor-pointer text-[var(--ink-primary)] transition-colors focus:bg-[var(--bg-hover)] data-[disabled]:opacity-40 data-[disabled]:pointer-events-none",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuSubContent({
  className,
  sideOffset = 6,
  style,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.SubContent>) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.SubContent
        sideOffset={sideOffset}
        data-glass-container="true"
        style={{
          transformOrigin: "var(--radix-dropdown-menu-content-transform-origin)",
          ...style,
        }}
        className={cn(
          "v2-popover-content v2-glass-surface z-50 min-w-44 p-1.5 rounded-2xl text-[var(--ink-primary)] focus:outline-none",
          className,
        )}
        {...props}
      />
    </RadixDropdown.Portal>
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Label>) {
  return (
    <RadixDropdown.Label
      className={cn("px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]", className)}
      {...props}
    />
  );
}

export function DropdownMenuItem({
  className,
  danger,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Item> & { danger?: boolean }) {
  return (
    <RadixDropdown.Item
      className={cn(
        "flex items-center gap-2 px-2.5 py-1.5 text-sm rounded-lg outline-none select-none cursor-pointer transition-colors data-[disabled]:opacity-40 data-[disabled]:pointer-events-none",
        danger
          ? "text-[var(--danger)] focus:bg-[var(--danger-soft)]"
          : "text-[var(--ink-primary)] focus:bg-[var(--bg-hover)]",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <RadixDropdown.Separator className={cn("my-1 h-px bg-[var(--border-default)]", className)} />;
}
