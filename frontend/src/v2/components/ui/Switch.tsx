import * as RadixSwitch from "@radix-ui/react-switch";
import { cn } from "../../lib/cn";

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  id,
  "aria-label": ariaLabel,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "v2-pressable relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border disabled:opacity-45 disabled:pointer-events-none",
        checked
          ? "bg-[var(--accent)] border-transparent"
          : "bg-[var(--bg-subtle)] border-[var(--border-strong)] hover:bg-[var(--bg-hover)]",
        className,
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          "block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 v2-ease-silk",
          checked ? "translate-x-4" : "translate-x-0.5",
        )}
      />
    </RadixSwitch.Root>
  );
}
