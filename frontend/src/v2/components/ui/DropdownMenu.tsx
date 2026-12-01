import * as RadixDropdown from "@radix-ui/react-dropdown-menu";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export const DropdownMenu = RadixDropdown.Root;
export const DropdownMenuTrigger = RadixDropdown.Trigger;

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Content>) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-44 p-1.5 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-strong)] shadow-lg v2-spotlight-enter",
          className,
        )}
        {...props}
      />
    </RadixDropdown.Portal>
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
