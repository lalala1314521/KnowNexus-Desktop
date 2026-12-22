import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../../../lib/cn";
import { useUiStore } from "../../../stores/uiStore";
import { createSdfOpticalEngine, subscribeOpticalTuning } from "./liquidOpticsEngine";
import { OpticalFilterSvg } from "./OpticalFilterSvg";
import { prefersReducedMotionNow } from "./springEngine";
import "./liquid-optics-v2.css";

export type LiquidOpticalSearchCapsuleProps = {
  focused?: boolean;
  children: ReactNode;
  className?: string;
};

/**
 * Real 2D SDF Snell-Refractive Spotlight Search Capsule (Home Hero):
 * - Clean edge-aligned capsule geometry with zero negative margins and zero clipped
 *   dark-mode rectangular outer halo (`shadowOpacity: 0` on canvas + smooth CSS elevation).
 * - Calibrated for pure Neutral Obsidian Dark & Luminous Daylight White.
 * - Intensifies Fresnel sheen & subtle Cauchy chromatic highlight when focused.
 */
export function LiquidOpticalSearchCapsule({
  focused = false,
  children,
  className,
}: LiquidOpticalSearchCapsuleProps) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-hsearch-${rawId}`;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const opticsRef = useRef<HTMLDivElement | null>(null);
  const focusedRef = useRef(focused);
  focusedRef.current = focused;
  const repaintRef = useRef<(() => void) | null>(null);

  const opticsEnabled = !reducedMotion && !prefersReducedMotionNow();

  useEffect(() => {
    if (!opticsEnabled) return;
    const opticsHost = opticsRef.current;
    if (!opticsHost) return;

    const engine = createSdfOpticalEngine(opticsHost, filterId, {
      maxPitch: 1.7,
      motionPitch: 1.25,
      uvMotionScale: 0.72,
      uvSettleScale: 0.94,
    });
    if (!engine) return;

    const paint = () => {
      const rect = opticsHost.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 28) return;
      engine.paint(
        {
          x: rect.width * 0.5,
          y: 0,
          width: Math.max(24, rect.width - 1),
          height: Math.max(24, rect.height - 1),
        },
        null,
        {
          mode: "regular",
          profile: "lip",
          ior: focusedRef.current ? 1.54 : 1.48,
          bend: focusedRef.current ? 14.0 : 11.5,
          frost: 1.35,
          glint: focusedRef.current ? 0.16 : -0.18,
          force: focusedRef.current ? 0.6 : 0.1,
          bevelWidth: 12.0,
          chromatic: focusedRef.current ? 0.38 : 0,
          dispersionSplit: focusedRef.current ? 0.22 : 0,
          rimOpacity: focusedRef.current ? 1.05 : 0.92,
          shadowOpacity: 0,
          quality: "settle",
        },
      );
    };

    repaintRef.current = () => {
      engine.invalidate();
      paint();
    };

    const raf = window.requestAnimationFrame(paint);
    const ro = new ResizeObserver(paint);
    ro.observe(opticsHost);
    const offTuning = subscribeOpticalTuning(() => {
      engine.invalidate();
      paint();
    });

    return () => {
      repaintRef.current = null;
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      offTuning();
    };
  }, [filterId, opticsEnabled]);

  // Repaint on focus or theme change without destroying engine or ResizeObserver
  useEffect(() => {
    repaintRef.current?.();
  }, [focused, resolvedTheme]);

  return (
    <div
      ref={stageRef}
      data-glass-container="true"
      className={cn(
        "kn-search-capsule",
        focused && "is-focused",
        !opticsEnabled && "v2-glass-bar",
        className,
      )}
    >
      {opticsEnabled ? (
        <div ref={opticsRef} className="kn-search-capsule-optics" aria-hidden="true">
          <div className="kn-lg-lens-base" data-part="lensBase" />
          <canvas className="kn-lg-lens-rim" data-part="rim" />
          <OpticalFilterSvg
            filterId={filterId}
            width={640}
            height={52}
            scaleR={22}
            scaleG={18}
            scaleB={14}
            stdDeviation={1.3}
          />
        </div>
      ) : null}

      <div className="relative z-10 h-12 px-4 rounded-full flex items-center gap-2.5">
        {children}
      </div>
    </div>
  );
}
