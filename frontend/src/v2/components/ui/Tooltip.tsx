import * as RadixTooltip from "@radix-ui/react-tooltip";
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "../../lib/cn";

const TooltipProviderActiveContext = createContext(false);

export function TooltipProvider({
  delayDuration = 450,
  skipDelayDuration = 250,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof RadixTooltip.Provider>) {
  return (
    <TooltipProviderActiveContext.Provider value={true}>
      <RadixTooltip.Provider
        delayDuration={delayDuration}
        skipDelayDuration={skipDelayDuration}
        {...props}
      >
        {children}
      </RadixTooltip.Provider>
    </TooltipProviderActiveContext.Provider>
  );
}

export const Tooltip = RadixTooltip.Root;
export const TooltipTrigger = RadixTooltip.Trigger;

export const TooltipContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixTooltip.Content>
>(function TooltipContent({ className, sideOffset = 6, style, ...props }, ref) {
  return (
    <RadixTooltip.Portal>
      <RadixTooltip.Content
        ref={ref}
        sideOffset={sideOffset}
        style={{
          transformOrigin: "var(--radix-tooltip-content-transform-origin)",
          ...style,
        }}
        className={cn(
          "v2-tooltip-content z-50 max-w-xs px-2.5 py-1 rounded-lg bg-[var(--ink-primary)] text-[var(--bg-surface)] text-xs font-medium shadow-sm select-none pointer-events-none",
          className,
        )}
        {...props}
      />
    </RadixTooltip.Portal>
  );
});

export type SimpleTooltipProps = {
  label: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  disabled?: boolean;
  children: ReactNode;
};

export function SimpleTooltip({
  label,
  side = "top",
  sideOffset = 6,
  disabled = false,
  children,
}: SimpleTooltipProps) {
  const hasProvider = useContext(TooltipProviderActiveContext);
  const [open, setOpen] = useState(false);
  const suppressed =
    disabled || label === null || label === undefined || label === false || label === "";

  useEffect(() => {
    if (suppressed) setOpen(false);
  }, [suppressed]);

  // Keep the Tooltip tree stably mounted and always controlled so toggling
  // `disabled` never remounts triggers, breaks anchor refs, or drops focus.
  const tooltip = (
    <Tooltip
      open={suppressed ? false : open}
      onOpenChange={(next) => setOpen(suppressed ? false : next)}
    >
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      {!suppressed ? (
        <TooltipContent side={side} sideOffset={sideOffset}>
          {label}
        </TooltipContent>
      ) : null}
    </Tooltip>
  );

  return hasProvider ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>;
}
