import * as RadixTabs from "@radix-ui/react-tabs";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "../../lib/cn";
import { useUiStore } from "../../stores/uiStore";
import {
  axis,
  bound,
  createSdfOpticalEngine,
  OpticalFilterSvg,
  prefersReducedMotionNow,
  snap,
  SPRINGS,
  stepSpring,
  subscribeOpticalTuning,
  type SdfOpticalEngine,
} from "../tactile/optics";
import "../tactile/optics/liquid-optics-v2.css";

export const Tabs = RadixTabs.Root;

export const TabsList = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof RadixTabs.List>
>(function TabsList({ className, ...props }, ref) {
  return (
    <RadixTabs.List
      ref={ref}
      className={cn(
        "inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)]",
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
        "v2-pressable kn-tabs-trigger inline-flex items-center justify-center gap-1.5 h-7 px-3 rounded-full text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap",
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
  /** Force clean recessed nested-glass styling (also auto-detected inside glass containers). */
  nested?: boolean;
  className?: string;
  ariaLabel?: string;
};

const PAD_X = 18;
const SCRUB_THRESHOLD_PX = 6;

/**
 * AnimatedTabs — Apple WWDC25 Two-Layer Refractive Liquid Glass Segmented Control:
 * - Single-source selection dispatch (zero double-trigger between pointer press and Radix click),
 *   supporting normal click, horizontal liquid scrub, and full Radix keyboard navigation.
 * - `onLostPointerCapture` guarantees scrubbing state never locks on focus loss or interruption.
 * - Upper optical bloom layer stays `display: none` at rest so it never triggers scrollbars.
 * - Automatically degrades to a crisp recessed trough when nested inside glass containers.
 */
export function AnimatedTabs<T extends string = string>({
  value,
  onValueChange,
  items,
  variant = "pill",
  size = "sm",
  nested = false,
  className,
  ariaLabel,
}: AnimatedTabsProps<T>) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-tab-${rawId}`;

  const listRef = useRef<HTMLDivElement | null>(null);
  const seatedRef = useRef<HTMLSpanElement | null>(null);
  const upperStageRef = useRef<HTMLDivElement | null>(null);
  const triggerMapRef = useRef(new Map<string, HTMLButtonElement>());
  const engineRef = useRef<SdfOpticalEngine | null>(null);
  const onChangeRef = useRef(onValueChange);
  onChangeRef.current = onValueChange;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const valueRef = useRef(value);
  valueRef.current = value;

  const posXRef = useRef(axis(0));
  const widthARef = useRef(axis(72));
  const bloomRef = useRef(axis(0));
  const glintRef = useRef(axis(0));
  const targetXRef = useRef(0);
  const targetWRef = useRef(72);
  const targetGlintRef = useRef(0);

  const pointerDownRef = useRef({ active: false, pointerId: -1, startX: 0 });
  const pressedRef = useRef(false);
  const scrubbingRef = useRef(false);
  const scrubPidRef = useRef(-1);
  const pendingValueRef = useRef<T | null>(null);
  const suppressClickRef = useRef(false);
  const suppressRafRef = useRef(0);
  const tapBoostUntilRef = useRef(0);
  const initializedRef = useRef(false);
  const rafRef = useRef(0);
  const lastTimeRef = useRef(0);

  const [underlineRect, setUnderlineRect] = useState<{ x: number; width: number; ready: boolean }>({
    x: 0,
    width: 0,
    ready: false,
  });

  const itemKeys = items.map((item) => item.value).join("\0");

  const emitValueChange = useCallback((next: T) => {
    if (next === valueRef.current || next === pendingValueRef.current) return;
    pendingValueRef.current = next;
    onChangeRef.current(next);
    queueMicrotask(() => {
      if (pendingValueRef.current === next) {
        pendingValueRef.current = null;
      }
    });
  }, []);

  const renderPillFrame = useCallback((quality: "motion" | "settle") => {
    const list = listRef.current;
    const seated = seatedRef.current;
    const upperStage = upperStageRef.current;
    if (!list || !seated || !upperStage) return;

    const tw = list.offsetWidth;
    const posX = posXRef.current;
    const widthA = widthARef.current;
    const bloom = bloomRef.current;
    const b = bound(bloom.x, 0, 1.15);
    const speed = Math.abs(posX.v);
    const velStretch = Math.min(18, speed * 0.016);
    const velSquash = Math.min(4.0, speed * 0.0035);

    const seatedW = Math.max(28, widthA.x);
    seated.style.width = `${seatedW.toFixed(1)}px`;
    seated.style.transform = `translate3d(${(posX.x - PAD_X - seatedW * 0.5).toFixed(1)}px, 0, 0) scale(${(1 + b * 0.05).toFixed(3)})`;
    seated.style.opacity = bound(1 - b * 1.45, 0, 1).toFixed(3);

    const activeBloom = prefersReducedMotionNow()
      ? 0
      : Math.max(b, Math.min(0.84, speed * 0.0011));

    if (activeBloom <= 0.02 || tw <= 10) {
      upperStage.style.opacity = "0";
      upperStage.style.display = "none";
      return;
    }

    const stageW = tw + PAD_X * 2;
    upperStage.style.display = "block";
    upperStage.style.width = `${stageW}px`;
    upperStage.style.opacity = bound(activeBloom * 1.75, 0, 1).toFixed(3);

    const engine = engineRef.current;
    if (engine) {
      const trackH = list.offsetHeight || 34;
      const lensH = Math.max(trackH + 4, trackH + 2 + activeBloom * 18 - velSquash);
      const lensW = widthA.x + 8 + activeBloom * 14 + velStretch;
      engine.paint(
        { x: posX.x, y: 0, width: lensW, height: lensH },
        null,
        {
          mode: "clear",
          profile: "lens",
          ior: 1.56,
          bend: 14.0 + activeBloom * 4.0,
          frost: 0,
          glint: bound(glintRef.current.x + posX.v * 0.0014, -1, 1),
          force: activeBloom * 0.92,
          point: posX.x,
          bevelWidth: 12.5,
          chromatic: bound(activeBloom * 1.04, 0, 1),
          dispersionSplit: 0.42,
          quality,
        },
      );
    }
  }, []);

  const kickPill = useCallback(() => {
    if (rafRef.current) return;
    lastTimeRef.current = 0;
    const tick = (now: number) => {
      rafRef.current = 0;
      const dt = lastTimeRef.current
        ? Math.min(0.045, Math.max(0.001, (now - lastTimeRef.current) / 1000))
        : 0.016;
      lastTimeRef.current = now;
      if (prefersReducedMotionNow()) {
        snap(posXRef.current, targetXRef.current);
        snap(widthARef.current, targetWRef.current);
        snap(bloomRef.current, 0);
        renderPillFrame("settle");
        return;
      }
      const preset = scrubbingRef.current ? SPRINGS.capsuleDrag : SPRINGS.capsule;
      const targetBloom =
        scrubbingRef.current || pressedRef.current || now < tapBoostUntilRef.current ? 1 : 0;
      let more = stepSpring(posXRef.current, targetXRef.current, preset, dt);
      more = stepSpring(widthARef.current, targetWRef.current, preset, dt) || more;
      more =
        stepSpring(bloomRef.current, targetBloom, { stiffness: 360, damping: 22, eps: 0.004 }, dt) ||
        more;
      more = stepSpring(glintRef.current, targetGlintRef.current, SPRINGS.glint, dt) || more;
      if (now < tapBoostUntilRef.current) more = true;
      renderPillFrame(more ? "motion" : "settle");
      if (more) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        lastTimeRef.current = 0;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [renderPillFrame]);

  const measure = useCallback(
    (instant: boolean) => {
      const activeEl = triggerMapRef.current.get(valueRef.current);
      if (!activeEl) return;
      if (variant === "underline") {
        setUnderlineRect({ x: activeEl.offsetLeft, width: activeEl.offsetWidth, ready: true });
        return;
      }
      const nextX = PAD_X + activeEl.offsetLeft + activeEl.offsetWidth * 0.5;
      const nextW = activeEl.offsetWidth;
      targetXRef.current = nextX;
      targetWRef.current = nextW;
      if (!initializedRef.current || instant) {
        snap(posXRef.current, nextX);
        snap(widthARef.current, nextW);
        snap(bloomRef.current, scrubbingRef.current ? 1 : 0);
        initializedRef.current = true;
        renderPillFrame("settle");
      } else {
        kickPill();
      }
    },
    [variant, renderPillFrame, kickPill],
  );

  // Mount SDF optical engine & optical tuning listener for pill variant
  useEffect(() => {
    if (variant !== "pill") return;
    const upperStage = upperStageRef.current;
    if (!upperStage) return;
    const engine = createSdfOpticalEngine(upperStage, filterId, {
      maxPitch: 1.85,
      motionPitch: 1.35,
      uvMotionScale: 0.72,
      uvSettleScale: 0.96,
    });
    engineRef.current = engine;

    const offTuning = subscribeOpticalTuning(() => {
      engine?.invalidate();
      if (initializedRef.current) renderPillFrame("settle");
    });

    return () => {
      offTuning();
      engineRef.current = null;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (suppressRafRef.current) {
        window.cancelAnimationFrame(suppressRafRef.current);
        suppressRafRef.current = 0;
      }
    };
  }, [variant, filterId, renderPillFrame]);

  useEffect(() => {
    engineRef.current?.invalidate();
    if (variant === "pill" && initializedRef.current) {
      renderPillFrame("settle");
    }
  }, [resolvedTheme, variant, renderPillFrame]);

  useLayoutEffect(() => {
    const changed = initializedRef.current;
    if (variant === "pill" && changed) {
      tapBoostUntilRef.current = performance.now() + 240;
    }
    measure(!changed);
  }, [value, itemKeys, size, variant, measure]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(list);
    for (const trigger of triggerMapRef.current.values()) {
      observer.observe(trigger);
    }
    return () => observer.disconnect();
  }, [measure, itemKeys]);

  const hitTestTab = (clientX: number): T | null => {
    let best: T | null = null;
    let minD = Infinity;
    for (const item of itemsRef.current) {
      if (item.disabled) continue;
      const btn = triggerMapRef.current.get(item.value);
      if (!btn) continue;
      const r = btn.getBoundingClientRect();
      const d = Math.abs(clientX - (r.left + r.width * 0.5));
      if (d < minD) {
        minD = d;
        best = item.value;
      }
    }
    return best;
  };

  const resetPointerInteraction = (wasScrubbing: boolean) => {
    pointerDownRef.current = { active: false, pointerId: -1, startX: 0 };
    pressedRef.current = false;
    scrubbingRef.current = false;
    scrubPidRef.current = -1;
    targetGlintRef.current = 0;
    if (wasScrubbing) {
      suppressClickRef.current = true;
      if (suppressRafRef.current) window.cancelAnimationFrame(suppressRafRef.current);
      suppressRafRef.current = window.requestAnimationFrame(() => {
        suppressRafRef.current = 0;
        suppressClickRef.current = false;
      });
    }
    measure(false);
    kickPill();
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (variant !== "pill" || e.button > 0) return;
    const hit = hitTestTab(e.clientX);
    if (!hit) return;
    pointerDownRef.current = { active: true, pointerId: e.pointerId, startX: e.clientX };
    pressedRef.current = true;
    tapBoostUntilRef.current = performance.now() + 180;
    kickPill();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (variant !== "pill") return;
    const list = listRef.current;
    if (!list) return;
    const tr = list.getBoundingClientRect();
    if (tr.width > 0) {
      targetGlintRef.current = bound(((e.clientX - tr.left) / tr.width) * 2 - 1, -1, 1);
    }

    const down = pointerDownRef.current;
    if (!down.active || e.pointerId !== down.pointerId) return;

    if (!scrubbingRef.current) {
      if (Math.abs(e.clientX - down.startX) < SCRUB_THRESHOLD_PX) return;
      scrubbingRef.current = true;
      scrubPidRef.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    const hit = hitTestTab(e.clientX);
    if (hit && hit !== valueRef.current) {
      emitValueChange(hit);
    } else {
      const btn = triggerMapRef.current.get(valueRef.current);
      if (btn) {
        const cx = btn.offsetLeft + btn.offsetWidth * 0.5;
        const localX = e.clientX - tr.left;
        targetXRef.current = PAD_X + cx + bound((localX - cx) * 0.45, -20, 20);
        kickPill();
      }
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const down = pointerDownRef.current;
    if (!down.active && !scrubbingRef.current) return;
    if (down.pointerId !== -1 && e.pointerId !== down.pointerId && e.pointerId !== scrubPidRef.current) {
      return;
    }
    resetPointerInteraction(scrubbingRef.current);
  };

  const handleLostPointerCapture = () => {
    if (!pointerDownRef.current.active && !scrubbingRef.current) return;
    resetPointerInteraction(scrubbingRef.current);
  };

  const handleValueChange = (nextValue: string) => {
    if (suppressClickRef.current) return;
    const match = itemsRef.current.find((item) => item.value === nextValue);
    if (match) emitValueChange(match.value);
  };

  const triggerSizeClass =
    variant === "pill"
      ? size === "md"
        ? "h-8 px-3.5 text-sm"
        : "h-7 px-3 text-xs"
      : size === "md"
        ? "h-9 px-3 text-sm"
        : "h-8 px-2.5 text-xs";

  if (variant === "underline") {
    const indicatorStyle: CSSProperties = {
      transform: `translate3d(${underlineRect.x}px, 0, 0)`,
      width: `${underlineRect.width}px`,
      opacity: underlineRect.ready ? 1 : 0,
      transition: underlineRect.ready
        ? "transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1), width 280ms cubic-bezier(0.22, 1.25, 0.36, 1)"
        : "none",
    };
    return (
      <RadixTabs.Root value={value} onValueChange={handleValueChange}>
        <RadixTabs.List
          ref={listRef}
          aria-label={ariaLabel}
          className={cn("relative inline-flex items-center gap-1 border-b border-[var(--border-default)]", className)}
        >
          <span
            aria-hidden="true"
            style={indicatorStyle}
            className="pointer-events-none absolute left-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]"
          />
          {items.map((item) => (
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
                item.value === value
                  ? "text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]",
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge}
            </RadixTabs.Trigger>
          ))}
        </RadixTabs.List>
      </RadixTabs.Root>
    );
  }

  return (
    <RadixTabs.Root value={value} onValueChange={handleValueChange} className={cn("kn-seg-wrap", className)}>
      <RadixTabs.List
        ref={listRef}
        aria-label={ariaLabel}
        data-glass-nested={nested ? "true" : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handleLostPointerCapture}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className="kn-seg-track"
      >
        <span ref={seatedRef} aria-hidden="true" className="kn-seg-seated-pill" />
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            title={item.title}
            ref={(el) => {
              if (el) triggerMapRef.current.set(item.value, el);
              else triggerMapRef.current.delete(item.value);
            }}
            className={cn("kn-seg-btn", triggerSizeClass)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>

      {/* Upper oversized rainbow-prism crystal bloom layer (display: none at rest — zero scroll overflow) */}
      <div ref={upperStageRef} className="kn-seg-upper" aria-hidden="true">
        <div className="kn-lg-lens-base" data-part="lensBase" />
        <canvas className="kn-lg-lens-rim" data-part="rim" />
        <OpticalFilterSvg filterId={filterId} width={460} height={68} stdDeviation={0} />
      </div>
    </RadixTabs.Root>
  );
}
