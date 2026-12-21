import * as RadixSelect from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export const Select = RadixSelect.Root;
export const SelectGroup = RadixSelect.Group;
export const SelectValue = RadixSelect.Value;

export const SelectTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof RadixSelect.Trigger>
>(function SelectTrigger({ className, children, ...props }, ref) {
  const hasWidthClass = /\b(!?w-|min-w-)/.test(className ?? "");
  return (
    <RadixSelect.Trigger
      ref={ref}
      className={cn(
        "v2-pressable inline-flex h-9 items-center justify-between gap-2 px-3 rounded-xl bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-default)] text-sm shadow-xs hover:border-[var(--border-strong)] disabled:opacity-50 disabled:pointer-events-none select-none",
        !hasWidthClass && "w-full",
        className,
      )}
      {...props}
    >
      <span className="min-w-0 truncate">{children}</span>
      <RadixSelect.Icon asChild>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
      </RadixSelect.Icon>
    </RadixSelect.Trigger>
  );
});

export const SelectContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixSelect.Content>
>(function SelectContent(
  { className, children, position = "popper", sideOffset = 6, style, ...props },
  ref,
) {
  return (
    <RadixSelect.Portal>
      <RadixSelect.Content
        ref={ref}
        position={position}
        sideOffset={sideOffset}
        data-glass-container="true"
        style={{
          transformOrigin: "var(--radix-select-content-transform-origin)",
          ...style,
        }}
        className={cn(
          "v2-popover-content v2-glass-surface z-50 overflow-hidden rounded-2xl text-[var(--ink-primary)] focus:outline-none",
          className,
        )}
        {...props}
      >
        <RadixSelect.Viewport
          className="p-1.5 overflow-y-auto"
          style={
            position === "popper"
              ? {
                  minWidth: "var(--radix-select-trigger-width)",
                  maxHeight: "min(280px, var(--radix-select-content-available-height, 280px))",
                }
              : undefined
          }
        >
          {children}
        </RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  );
});

export const SelectItem = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixSelect.Item>
>(function SelectItem({ className, children, ...props }, ref) {
  return (
    <RadixSelect.Item
      ref={ref}
      className={cn(
        "relative flex items-center gap-2 pl-7 pr-2.5 py-1.5 text-sm rounded-lg outline-none select-none cursor-pointer text-[var(--ink-primary)] transition-colors focus:bg-[var(--bg-hover)] data-[disabled]:opacity-40 data-[disabled]:pointer-events-none",
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center text-[var(--accent)]">
        <RadixSelect.ItemIndicator>
          <Check className="h-3.5 w-3.5" />
        </RadixSelect.ItemIndicator>
      </span>
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    </RadixSelect.Item>
  );
});

export const SelectLabel = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixSelect.Label>
>(function SelectLabel({ className, ...props }, ref) {
  return (
    <RadixSelect.Label
      ref={ref}
      className={cn("px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)]", className)}
      {...props}
    />
  );
});

function resolveEmptySentinel<T extends string>(options: ReadonlyArray<SelectOption<T>>): string {
  const taken = new Set<string>();
  for (const opt of options) taken.add(opt.value);
  let candidate = "__kn_empty__";
  let suffix = 0;
  while (taken.has(candidate)) {
    suffix += 1;
    candidate = `__kn_empty_${suffix}__`;
  }
  return candidate;
}

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

export type CompactSelectProps<T extends string = string> = {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SelectOption<T>>;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
};

export function CompactSelect<T extends string = string>({
  value,
  onValueChange,
  options,
  placeholder,
  ariaLabel,
  className,
  disabled,
}: CompactSelectProps<T>) {
  const hasEmptyOption = options.some((opt) => opt.value === "");
  const emptySentinel = hasEmptyOption ? resolveEmptySentinel(options) : null;
  const radixValue = value === "" ? (emptySentinel ?? "") : value;

  const handleValueChange = (raw: string) => {
    const decoded = emptySentinel !== null && raw === emptySentinel ? "" : raw;
    const match = options.find((opt) => opt.value === decoded);
    if (match) onValueChange(match.value);
  };

  return (
    <Select value={radixValue} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => {
          const itemValue = opt.value === "" && emptySentinel !== null ? emptySentinel : opt.value;
          return (
            <SelectItem key={itemValue} value={itemValue} disabled={opt.disabled}>
              {opt.label}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
