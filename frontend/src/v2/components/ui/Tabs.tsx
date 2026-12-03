import * as RadixTabs from "@radix-ui/react-tabs";
import {
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "../../lib/cn";
import { prefersReducedMotion } from "../../lib/motion";

export const Tabs = RadixTabs.Root;

export const TabsList = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixTabs.List>
>(function TabsList({ className, ...props }, ref) {
  return (
    <RadixTabs.List
      ref={ref}
      className={cn(
        "inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]",
        className,
      )}
      {...props}
    />
  );
});

export const TabsTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<typeof RadixTabs.Trigger>
>(function TabsTrigger({ className, ...props }, ref) {
  return (
    <RadixTabs.Trigger
      ref={ref}
      className={cn(
        "v2-pressable inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] data-[state=active]:bg-[var(--bg-surface)] data-[state=active]:text-[var(--ink-primary)] data-[state=active]:shadow-xs disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap",
        className,
      )}
      {...props}
    />
  );
});

export const TabsContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixTabs.Content>
>(function TabsContent({ className, ...props }, ref) {
  return (
    <RadixTabs.Content
      ref={ref}
      className={cn("v2-tab-panel focus:outline-none", className)}
      {...props}
    />
  );
});

export type AnimatedTabItem<T extends string = string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
  title?: string;
};

export type AnimatedTabsProps<T extends string = string> = {
  value: T;
  onValueChange: (value: T) => void;
  items: ReadonlyArray<AnimatedTabItem<T>>;
  variant?: "pill" | "underline";
  size?: "sm" | "md";
  className?: string;
  ariaLabel?: string;
};

type IndicatorRect = {
  x: number;
  width: number;
  ready: boolean;
  animated: boolean;
};

const SLIDER_TRANSITION =
  "transform var(--motion-normal, 200ms) var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1)), width var(--motion-normal, 200ms) var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1))";

export function AnimatedTabs<T extends string = string>({
  value,
  onValueChange,
  items,
  variant = "pill",
  size = "sm",
  className,
  ariaLabel,
}: AnimatedTabsProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const triggerMapRef = useRef(new Map<string, HTMLButtonElement>());
  const prevValueRef = useRef(value);
  const [indicator, setIndicator] = useState<IndicatorRect>({
    x: 0,
    width: 0,
    ready: false,
    animated: false,
  });

  const itemKeys = items.map((item) => item.value).join("\0");

  const measure = useCallback(
    (allowAnimation: boolean) => {
      const activeEl = triggerMapRef.current.get(value);
      if (!activeEl) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false, animated: false } : prev));
        return;
      }
      const x = activeEl.offsetLeft;
      const width = activeEl.offsetWidth;
      setIndicator((prev) => {
        if (prev.ready && prev.x === x && prev.width === width) return prev;
        return {
          x,
          width,
          ready: true,
          animated: allowAnimation && prev.ready && !prefersReducedMotion(),
        };
      });
    },
    [value],
  );

  useLayoutEffect(() => {
    const valueChanged = prevValueRef.current !== value;
    prevValueRef.current = value;
    measure(valueChanged);
  }, [measure, value, itemKeys, size, variant]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(list);
    for (const trigger of triggerMapRef.current.values()) {
      observer.observe(trigger);
    }
    return () => observer.disconnect();
  }, [measure, itemKeys]);

  useLayoutEffect(() => {
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    if (!fonts?.ready) return;
    let cancelled = false;
    void fonts.ready.then(() => {
      if (!cancelled) measure(false);
    });
    return () => {
      cancelled = true;
    };
  }, [measure]);

  const handleValueChange = (nextValue: string) => {
    const match = items.find((item) => item.value === nextValue);
    if (match) onValueChange(match.value);
  };

  const indicatorStyle: CSSProperties = {
    transform: `translate3d(${indicator.x}px, 0, 0)`,
    width: `${indicator.width}px`,
    opacity: indicator.ready ? 1 : 0,
    transition: indicator.animated ? SLIDER_TRANSITION : "none",
    ...(variant === "pill" ? { top: 2, bottom: 2 } : undefined),
  };

  const triggerSizeClass =
    variant === "pill"
      ? size === "md"
        ? "h-8 px-3 text-sm"
        : "h-7 px-2.5 text-xs"
      : size === "md"
        ? "h-9 px-3 text-sm"
        : "h-8 px-2.5 text-xs";

  return (
    <RadixTabs.Root value={value} onValueChange={handleValueChange}>
      <RadixTabs.List
        ref={listRef}
        aria-label={ariaLabel}
        className={cn(
          "relative inline-flex items-center",
          variant === "pill"
            ? "p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-default)]"
            : "gap-1 border-b border-[var(--border-default)]",
          className,
        )}
      >
        <span
          aria-hidden="true"
          style={indicatorStyle}
          className={cn(
            "pointer-events-none absolute left-0",
            variant === "pill"
              ? "rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-xs"
              : "bottom-0 h-0.5 rounded-full bg-[var(--accent)]",
          )}
        />
        {items.map((item) => {
          const active = item.value === value;
          return (
            <RadixTabs.Trigger
              key={item.value}
              value={item.value}
              disabled={item.disabled}
              title={item.title}
              ref={(el) => {
                if (el) triggerMapRef.current.set(item.value, el);
                else triggerMapRef.current.delete(item.value);
              }}
              className={cn(
                "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors select-none whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none",
                triggerSizeClass,
                active
                  ? "text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge}
            </RadixTabs.Trigger>
          );
        })}
      </RadixTabs.List>
    </RadixTabs.Root>
  );
}
