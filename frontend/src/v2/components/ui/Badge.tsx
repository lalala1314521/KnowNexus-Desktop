import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type BadgeVariant = "neutral" | "brand" | "warm" | "success" | "warning" | "danger";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-default)]",
  brand: "bg-[var(--accent-soft)] text-[var(--accent)] border-transparent",
  warm: "bg-[var(--warm-soft)] text-[var(--warm)] border-transparent",
  success: "bg-[var(--ok-soft)] text-[var(--ok)] border-transparent",
  warning: "bg-[var(--warn-soft)] text-[var(--warn)] border-transparent",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)] border-transparent",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium leading-4 rounded-full border whitespace-nowrap select-none",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
