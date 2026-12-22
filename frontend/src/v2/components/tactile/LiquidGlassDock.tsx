import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { useUiStore } from "../../stores/uiStore";
import {
  axis,
  createSdfOpticalEngine,
  OpticalFilterSvg,
  prefersReducedMotionNow,
  SPRINGS,
  stepSpring,
  subscribeOpticalTuning,
} from "./optics";
import "./tactile-optical.css";
import "./optics/liquid-optics-v2.css";

export type LiquidGlassOrbAction = {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

export type LiquidGlassDockProps = {
  children: ReactNode;
  companion?: LiquidGlassOrbAction;
  /** Optional budding action orb that physically emerges via 2D SDF smooth-min bridge when `budActive` is true. */
  bud?: LiquidGlassOrbAction;
  budActive?: boolean;
  /** Enable real-time Snell LUT + Schlick Fresnel optical refraction (defaults to true for authentic WWDC25 effect). */
  opticalLens?: boolean;
  /** Increment to trigger a gentle magnetic merge/split shimmer between pill and companion orb. */
  pulseNonce?: number;
  ariaLabel?: string;
  className?: string;
};

/**
 * Unified WWDC25 Liquid Glass Floating Dock v5.2:
 * - Powered by 128-sample Snell's Law LUT (`lip`/`lens`), 3D Schlick Fresnel rim,
 *   and Cauchy RGB chromatic dispersion on fusion pulses and budding transitions.
 * - Stable engine lifecycle: reads `companion`/`bud` via refs and uses boolean structural
 *   flags (`hasCompanion`/`hasBud`) + dedicated theme/pulse effects so parent re-renders
 *   never tear down and rebuild the SDF engine.
 */
export function LiquidGlassDock({
  children,
  companion,
  bud,
  budActive = false,
  opticalLens = true,
  pulseNonce = 0,
  ariaLabel = "悬浮操作栏",
  className,
}: LiquidGlassDockProps) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-dock-opt-${rawId}`;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const budElRef = useRef<HTMLButtonElement | null>(null);

  const companionRef = useRef(companion);
  companionRef.current = companion;
  const budPropRef = useRef(bud);
  budPropRef.current = bud;
  const budActiveRef = useRef(budActive);
  budActiveRef.current = budActive;
  const lastPlayedPulseRef = useRef(pulseNonce);

  const kickBudRef = useRef<(() => void) | null>(null);
  const triggerPulseRef = useRef<(() => void) | null>(null);
  const repaintRef = useRef<(() => void) | null>(null);

  const hasCompanion = Boolean(companion);
  const hasBud = Boolean(bud);
  const secondaryAction = bud ?? companion;
  const useRealOptics = opticalLens && !reducedMotion;

  useEffect(() => {
    if (!useRealOptics) return;
    const stage = stageRef.current;
    const pill = pillRef.current;
    if (!stage || !pill) return;

    const engine = createSdfOpticalEngine(stage, filterId, {
      maxPitch: 1.75,
      motionPitch: 1.25,
      uvMotionScale: 0.72,
      uvSettleScale: 0.94,
    });
    if (!engine) return;

    const budP = axis(budActiveRef.current ? 1 : 0);
    const pulseP = axis(0);
    let rafId = 0;
    let initRaf = 0;
    let lastTime = 0;
    let disposed = false;

    const paintNow = (quality: "motion" | "settle") => {
      const sRect = stage.getBoundingClientRect();
      const pRect = pill.getBoundingClientRect();
      if (sRect.width < 32 || sRect.height < 24 || pRect.width < 20) return;

      const ax = pRect.left - sRect.left + pRect.width * 0.5;
      const aW = pRect.width;
      const aH = pRect.height;
      const wave = pulseP.x;

      if (Boolean(budPropRef.current) && budElRef.current) {
        const bp = Math.max(0, Math.min(1.06, budP.x));
        const budEl = budElRef.current;
        const bRect = budEl.getBoundingClientRect();
        const bW = Math.max(36, bRect.width || 44);
        const bH = Math.max(36, bRect.height || 44);
        const sep = -22 + bp * 34;
        const bx = ax + aW * 0.5 + sep + bW * 0.5;
        const bScale = 0.65 + Math.min(1, bp) * 0.35;
        budEl.style.opacity = Math.max(0, Math.min(1, bp * 1.4)).toFixed(3);
        budEl.style.transform = `translate3d(${(sep - 12).toFixed(1)}px, 0, 0) scale(${bScale.toFixed(3)})`;
        budEl.style.pointerEvents = bp > 0.55 ? "auto" : "none";

        const dip = Math.sin(Math.min(1, bp) * Math.PI);
        engine.paint(
          { x: ax, y: 0, width: aW, height: aH },
          bp > 0.04 ? { x: bx, y: 0, width: bW * bScale, height: bH * bScale } : null,
          {
            mode: "regular",
            profile: "lip",
            ior: 1.5,
            bend: 12.5 + dip * 3.5,
            frost: 1.2,
            blend: 24 + dip * 14,
            force: dip * 0.8 + wave * 0.5,
            bevelWidth: 12,
            chromatic: dip * 0.82 + wave * 0.6,
            dispersionSplit: 0.32,
            rimOpacity: 0.96,
            quality,
          },
        );
        return;
      }

      if (Boolean(companionRef.current) && orbRef.current) {
        const orb = orbRef.current;
        const oRect = orb.getBoundingClientRect();
        const gapOffset = -8 * wave;
        orb.style.transform =
          Math.abs(wave) > 0.01
            ? `translateX(${gapOffset.toFixed(1)}px) scale(${(1 + 0.04 * wave).toFixed(3)})`
            : "";
        const bx = oRect.left - sRect.left + oRect.width * 0.5 + gapOffset;
        engine.paint(
          { x: ax, y: 0, width: aW, height: aH },
          { x: bx, y: 0, width: oRect.width, height: oRect.height },
          {
            mode: "regular",
            profile: "lip",
            ior: 1.52,
            bend: 13 + wave * 3,
            frost: 1.2,
            blend: 24 + wave * 12,
            force: wave * 0.85,
            bevelWidth: 12,
            chromatic: wave * 0.72,
            dispersionSplit: 0.3,
            rimOpacity: 0.95,
            quality,
          },
        );
        return;
      }

      // Single pill Snell refractive glass bar (zero rainbow fringe at rest)
      engine.paint(
        { x: ax, y: 0, width: aW, height: aH },
        null,
        {
          mode: "regular",
          profile: "lip",
          ior: 1.48,
          bend: 12.5,
          frost: 1.35,
          glint: -0.14,
          bevelWidth: 11.5,
          dispersionSplit: 0,
          rimOpacity: 0.94,
          quality,
        },
      );
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      let more = false;
      if (hasBud) {
        more = stepSpring(budP, budActiveRef.current ? 1 : 0, SPRINGS.liquidBridge, dt) || more;
      }
      if (pulseP.x > 0.004 || pulseP.v !== 0) {
        more = stepSpring(pulseP, 0, SPRINGS.liquidPress, dt) || more;
      }
      paintNow(more ? "motion" : "settle");
      if (more) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTime = 0;
      }
    };

    const kick = () => {
      if (prefersReducedMotionNow()) {
        budP.x = budActiveRef.current ? 1 : 0;
        pulseP.x = 0;
        paintNow("settle");
        return;
      }
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };
    kickBudRef.current = kick;

    triggerPulseRef.current = () => {
      if (disposed) return;
      pulseP.x = 1;
      pulseP.v = 0;
      kick();
    };

    repaintRef.current = () => {
      if (disposed) return;
      engine.invalidate();
      paintNow("settle");
    };

    initRaf = window.requestAnimationFrame(() => {
      if (!disposed) paintNow("settle");
    });

    const observer = new ResizeObserver(() => {
      if (!disposed && !rafId) paintNow("settle");
    });
    observer.observe(stage);
    observer.observe(pill);

    const offTuning = subscribeOpticalTuning(() => {
      if (!disposed) {
        engine.invalidate();
        paintNow("settle");
      }
    });

    return () => {
      disposed = true;
      kickBudRef.current = null;
      triggerPulseRef.current = null;
      repaintRef.current = null;
      window.cancelAnimationFrame(initRaf);
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      offTuning();
      if (orbRef.current) orbRef.current.style.transform = "";
    };
  }, [useRealOptics, filterId, hasCompanion, hasBud]);

  useEffect(() => {
    kickBudRef.current?.();
  }, [budActive]);

  useEffect(() => {
    if (pulseNonce > 0 && pulseNonce !== lastPlayedPulseRef.current) {
      lastPlayedPulseRef.current = pulseNonce;
      triggerPulseRef.current?.();
    }
  }, [pulseNonce]);

  useEffect(() => {
    repaintRef.current?.();
  }, [resolvedTheme]);

  return (
    <div
      ref={stageRef}
      role="toolbar"
      aria-label={ariaLabel}
      className={cn(
        "kn-liquid-dock-shell",
        useRealOptics && "px-5 py-4",
        className,
      )}
    >
      {useRealOptics ? (
        <>
          <div className="kn-lg-lens-base" data-part="lensBase" aria-hidden="true" />
          <canvas className="kn-lg-lens-rim" data-part="rim" aria-hidden="true" />
          <OpticalFilterSvg filterId={filterId} width={480} height={96} stdDeviation={1.2} />
        </>
      ) : null}

      <div
        ref={pillRef}
        data-glass-container="true"
        className={cn("kn-liquid-pill", useRealOptics && "kn-liquid-pill--optical")}
      >
        {children}
      </div>

      {bud ? (
        <button
          ref={budElRef}
          type="button"
          onClick={bud.onClick}
          disabled={bud.disabled}
          aria-label={bud.label}
          title={bud.label}
          style={{ opacity: budActive ? 1 : 0, pointerEvents: budActive ? "auto" : "none" }}
          className={cn(
            "kn-liquid-orb kn-liquid-orb--bud",
            useRealOptics && "kn-liquid-orb--optical",
          )}
        >
          {bud.icon}
          <span>{bud.label}</span>
        </button>
      ) : secondaryAction ? (
        <button
          ref={orbRef}
          type="button"
          onClick={secondaryAction.onClick}
          disabled={secondaryAction.disabled}
          aria-label={secondaryAction.label}
          title={secondaryAction.label}
          className={cn("kn-liquid-orb", useRealOptics && "kn-liquid-orb--optical")}
        >
          {secondaryAction.icon}
        </button>
      ) : null}
    </div>
  );
}
