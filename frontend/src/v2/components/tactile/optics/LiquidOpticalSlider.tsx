import { useEffect, useId, useRef } from "react";
import { cn } from "../../../lib/cn";
import { useUiStore } from "../../../stores/uiStore";
import { bound, createSdfOpticalEngine, subscribeOpticalTuning } from "./liquidOpticsEngine";
import { OpticalFilterSvg } from "./OpticalFilterSvg";
import { axis, prefersReducedMotionNow, snap, SPRINGS, stepSpring } from "./springEngine";
import "./liquid-optics-v2.css";

export type LiquidOpticalSliderProps = {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  ticks?: number;
  ariaLabel: string;
  onChange: (value: number) => void;
  className?: string;
};

/**
 * Real SVG `<feDisplacementMap>` Optical Magnifying Crystal Slider:
 * While dragging, the thumb morphs into a convex Snell `lens` droplet that rides
 * above the 6px track and refracts/disperses the tick marks underneath.
 */
export function LiquidOpticalSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  ticks = 9,
  ariaLabel,
  onChange,
  className,
}: LiquidOpticalSliderProps) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-osld-${rawId}`;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const valueRef = useRef(value);
  valueRef.current = value;
  const rangeRef = useRef({ min, max, step });
  rangeRef.current = { min, max, step };
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const kickRef = useRef<((target?: number) => void) | null>(null);
  const repaintRef = useRef<(() => void) | null>(null);
  const releaseDragRef = useRef<(() => void) | null>(null);

  const normalizePct = (v: number, lo: number, hi: number) =>
    ((bound(v, lo, hi) - lo) / Math.max(1e-4, hi - lo)) * 100;

  useEffect(() => {
    const wrap = wrapRef.current;
    const fill = fillRef.current;
    const thumb = thumbRef.current;
    const lensStage = lensRef.current;
    if (!wrap || !fill || !thumb || !lensStage) return;

    const engine = createSdfOpticalEngine(lensStage, filterId, {
      maxPitch: 1.75,
      motionPitch: 1.25,
      uvMotionScale: 0.72,
      uvSettleScale: 0.96,
    });

    const initialPct = normalizePct(valueRef.current, rangeRef.current.min, rangeRef.current.max);
    const xA = axis(initialPct);
    const liftA = axis(0);
    let targetPct = initialPct;
    let dragging = false;
    let activePid = -1;
    let rafId = 0;
    let lastTime = 0;
    let disposed = false;

    const isReduced = () => reducedRef.current || prefersReducedMotionNow();

    const syncVisual = () => {
      const pct = bound(xA.x, 0, 100);
      const lift = isReduced() ? 0 : bound(liftA.x, 0, 1.1);
      const speed = Math.abs(xA.v);
      const r = wrap.getBoundingClientRect();
      const px = (pct / 100) * Math.max(1, r.width);

      fill.style.width = `${pct.toFixed(2)}%`;
      thumb.style.left = `${pct.toFixed(2)}%`;
      thumb.style.opacity = bound(1 - lift * 1.6, 0, 1).toFixed(3);
      lensStage.style.opacity = bound(lift * 1.6, 0, 1).toFixed(3);
      lensStage.style.left = `${(px - 48).toFixed(1)}px`;

      if (engine && lift > 0.03) {
        const stretch = Math.min(12, speed * 0.04);
        engine.paint(
          {
            x: 48,
            y: 0,
            width: 58 + lift * 6 + stretch,
            height: 36 + lift * 4 - stretch * 0.25,
          },
          null,
          {
            mode: "clear",
            profile: "lens",
            ior: 1.58,
            bend: 13 + lift * 3.5,
            frost: 0,
            bevelWidth: 11,
            chromatic: bound(lift * 0.9, 0, 1),
            dispersionSplit: 0.38,
            quality: dragging ? "motion" : "settle",
          },
        );
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      if (isReduced()) {
        snap(xA, targetPct);
        snap(liftA, 0);
        syncVisual();
        return;
      }
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      let more = stepSpring(xA, targetPct, dragging ? SPRINGS.dragFollow : SPRINGS.capsule, dt);
      more = stepSpring(liftA, dragging ? 1 : 0, SPRINGS.liquidPress, dt) || more;
      syncVisual();
      if (more) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTime = 0;
      }
    };

    const kick = (nextPct?: number) => {
      if (typeof nextPct === "number") targetPct = bound(nextPct, 0, 100);
      if (isReduced()) {
        snap(xA, targetPct);
        snap(liftA, 0);
        syncVisual();
        return;
      }
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };
    kickRef.current = kick;

    repaintRef.current = () => {
      if (disposed) return;
      engine?.invalidate();
      syncVisual();
    };

    const releaseDrag = () => {
      if (!dragging) return;
      dragging = false;
      activePid = -1;
      kick();
    };
    releaseDragRef.current = releaseDrag;

    const updateFromClientX = (clientX: number) => {
      const { min: lo, max: hi, step: st } = rangeRef.current;
      const r = wrap.getBoundingClientRect();
      const ratio = bound((clientX - r.left) / Math.max(1, r.width), 0, 1);
      const rawVal = lo + ratio * (hi - lo);
      const snapped = Math.round(rawVal / st) * st;
      const clamped = Number(bound(snapped, lo, hi).toFixed(4));
      targetPct = ratio * 100;
      onChangeRef.current(clamped);
      kick();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      dragging = true;
      activePid = e.pointerId;
      wrap.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging && e.pointerId === activePid) updateFromClientX(e.clientX);
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== activePid) return;
      releaseDrag();
    };

    wrap.addEventListener("pointerdown", onDown);
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointercancel", onUp);
    wrap.addEventListener("lostpointercapture", onUp);

    const offTuning = subscribeOpticalTuning(() => {
      if (disposed) return;
      engine?.invalidate();
      syncVisual();
    });

    const initRaf = window.requestAnimationFrame(syncVisual);

    return () => {
      disposed = true;
      kickRef.current = null;
      repaintRef.current = null;
      releaseDragRef.current = null;
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      wrap.removeEventListener("pointerdown", onDown);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
      wrap.removeEventListener("lostpointercapture", onUp);
      offTuning();
    };
  }, [filterId]);

  // Repaint on theme or reduced-motion switch without destroying engine or pointer listeners
  useEffect(() => {
    repaintRef.current?.();
  }, [resolvedTheme, reducedMotion]);

  useEffect(() => {
    kickRef.current?.(normalizePct(value, min, max));
  }, [value, min, max]);

  const pct = normalizePct(value, min, max);

  return (
    <div
      ref={wrapRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onLostPointerCapture={() => releaseDragRef.current?.()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          onChange(Number(bound(value - step, min, max).toFixed(4)));
        } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          onChange(Number(bound(value + step, min, max).toFixed(4)));
        }
      }}
      className={cn("kn-opt-slider-wrap", className)}
    >
      <div className="kn-opt-slider-track">
        <div ref={fillRef} className="kn-opt-slider-fill" style={{ width: `${pct}%` }} />
        {ticks > 1 ? (
          <div className="kn-opt-slider-ticks" aria-hidden="true">
            {Array.from({ length: ticks }).map((_, idx) => (
              <i key={idx} />
            ))}
          </div>
        ) : null}
        <div ref={thumbRef} className="kn-opt-slider-thumb" style={{ left: `${pct}%` }} />
      </div>

      <div ref={lensRef} className="kn-opt-slider-lens" aria-hidden="true">
        <div className="kn-lg-lens-base" data-part="lensBase" />
        <canvas className="kn-lg-lens-rim" data-part="rim" />
        <OpticalFilterSvg
          filterId={filterId}
          width={96}
          height={62}
          scaleR={22}
          scaleG={18}
          scaleB={14}
          stdDeviation={0}
        />
      </div>
    </div>
  );
}
