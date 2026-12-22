import { useEffect, useId, useRef } from "react";
import { ArrowLeftRight, Network, PenLine } from "lucide-react";
import { cn } from "../../lib/cn";
import { useUiStore } from "../../stores/uiStore";
import { SimpleTooltip } from "../ui/Tooltip";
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

/**
 * Dual-Document Compare Reader Center-Seam Magnetic Hinge Clasp:
 * - Unobstructed Tier-3 2D SDF two-droplet liquid fusion lens (`lens` profile + Cauchy
 *   RGB dispersion when both Left and Right excerpts are captured) sits cleanly above
 *   the Tier-2 vertical glass control pill with zero glass-on-glass backdrop nesting.
 */
export function CompareClasp({
  leftCaptured,
  rightCaptured,
  onCaptureLeft,
  onCaptureRight,
  onSynthesizeToBoard,
  onSynthesizeToNote,
  onSwap,
  className,
}: {
  leftCaptured: boolean;
  rightCaptured: boolean;
  onCaptureLeft: () => void;
  onCaptureRight: () => void;
  onSynthesizeToBoard: () => void;
  onSynthesizeToNote: () => void;
  onSwap: () => void;
  className?: string;
}) {
  const bothReady = leftCaptured && rightCaptured;
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-cmp-${rawId}`;

  const coreRef = useRef<HTMLDivElement | null>(null);
  const dotLRef = useRef<HTMLSpanElement | null>(null);
  const dotRRef = useRef<HTMLSpanElement | null>(null);
  const stateRef = useRef({ leftCaptured, rightCaptured });
  stateRef.current = { leftCaptured, rightCaptured };
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  const kickRef = useRef<(() => void) | null>(null);
  const repaintRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const host = coreRef.current;
    if (!host) return;
    const engine = createSdfOpticalEngine(host, filterId, {
      maxPitch: 1.8,
      motionPitch: 1.25,
      uvMotionScale: 0.72,
      uvSettleScale: 0.96,
    });
    if (!engine) return;

    const sep = axis(stateRef.current.leftCaptured && stateRef.current.rightCaptured ? 0 : 20);
    const pulse = axis(stateRef.current.leftCaptured && stateRef.current.rightCaptured ? 1 : 0);
    let rafId = 0;
    let lastTime = 0;
    let disposed = false;

    const draw = (quality: "motion" | "settle") => {
      const { leftCaptured: lOn, rightCaptured: rOn } = stateRef.current;
      const fused = lOn && rOn;
      const cx = 68;
      const lx = cx - sep.x;
      const rx = cx + sep.x;
      const rSize = fused ? 44 + pulse.x * 4 : 28;
      if (dotLRef.current) {
        dotLRef.current.style.transform = `translate3d(${(lx - 4.5).toFixed(1)}px, 0, 0)`;
      }
      if (dotRRef.current) {
        dotRRef.current.style.transform = `translate3d(${(rx - 4.5).toFixed(1)}px, 0, 0)`;
      }
      engine.paint(
        { x: lx, y: 0, width: rSize, height: rSize },
        { x: rx, y: 0, width: rSize, height: rSize },
        {
          mode: "clear",
          profile: "lens",
          ior: 1.56,
          bend: 13.5,
          frost: 0.35,
          blend: 24,
          force: fused ? 0.78 : 0.14,
          point: cx,
          bevelWidth: 10.5,
          chromatic: fused ? 0.88 : 0,
          dispersionSplit: fused ? 0.4 : 0.14,
          quality,
        },
      );
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      const { leftCaptured: lOn, rightCaptured: rOn } = stateRef.current;
      const fused = lOn && rOn;
      const targetSep = fused ? 0 : lOn || rOn ? 15 : 21;
      let more = stepSpring(sep, targetSep, SPRINGS.liquidBridge, dt);
      more = stepSpring(pulse, fused ? 1 : 0, SPRINGS.liquidPress, dt) || more;
      draw(more ? "motion" : "settle");
      if (more) rafId = window.requestAnimationFrame(tick);
      else lastTime = 0;
    };

    const kick = () => {
      if (reducedRef.current || prefersReducedMotionNow()) {
        const { leftCaptured: lOn, rightCaptured: rOn } = stateRef.current;
        const fused = lOn && rOn;
        sep.x = fused ? 0 : lOn || rOn ? 15 : 21;
        sep.v = 0;
        pulse.x = fused ? 1 : 0;
        pulse.v = 0;
        draw("settle");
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
      engine.invalidate();
      draw("settle");
    };

    const offTuning = subscribeOpticalTuning(() => {
      if (disposed) return;
      engine.invalidate();
      draw("settle");
    });

    const initRaf = window.requestAnimationFrame(() => {
      if (!disposed) draw("settle");
    });

    return () => {
      disposed = true;
      kickRef.current = null;
      repaintRef.current = null;
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      offTuning();
    };
  }, [filterId]);

  useEffect(() => {
    kickRef.current?.();
  }, [leftCaptured, rightCaptured, reducedMotion]);

  useEffect(() => {
    repaintRef.current?.();
  }, [resolvedTheme]);

  return (
    <div
      className={cn("kn-compare-clasp-host", className)}
      data-ready={bothReady ? "true" : "false"}
      role="toolbar"
      aria-label="双资料对照合页磁扣"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* Unobstructed Tier-3 2D SDF two-droplet fusion visual indicator (zero parent blur stacking) */}
      <div ref={coreRef} className="kn-cmp-sdf-core" aria-hidden="true">
        <div className="kn-lg-lens-base" data-part="lensBase" />
        <canvas className="kn-lg-lens-rim" data-part="rim" />
        <OpticalFilterSvg filterId={filterId} width={136} height={64} stdDeviation={0.35} />
        <span ref={dotLRef} data-lit={leftCaptured ? "true" : "false"} className="kn-cmp-sdf-dot" />
        <span ref={dotRRef} data-lit={rightCaptured ? "true" : "false"} className="kn-cmp-sdf-dot" />
      </div>

      {/* Tier-2 Liquid Glass action capsule */}
      <div
        className="kn-compare-clasp v2-glass-surface"
        data-ready={bothReady ? "true" : "false"}
        data-glass-container="true"
      >
        <div className="flex items-center gap-1.5 px-1" aria-label="左右采集状态">
          <SimpleTooltip label={leftCaptured ? "左栏已采 · 点击重新采集左栏选区" : "点击采集左栏选区或当前段"}>
            <button
              type="button"
              onClick={onCaptureLeft}
              aria-label="采集左栏"
              data-lit={leftCaptured ? "true" : undefined}
              className="kn-compare-dot"
            />
          </SimpleTooltip>
          <SimpleTooltip label={rightCaptured ? "右栏已采 · 点击重新采集右栏选区" : "点击采集右栏选区或当前段"}>
            <button
              type="button"
              onClick={onCaptureRight}
              aria-label="采集右栏"
              data-lit={rightCaptured ? "true" : undefined}
              className="kn-compare-dot"
            />
          </SimpleTooltip>
        </div>

        <SimpleTooltip label={bothReady ? "合扣生成白板对比卡" : "合成左右对照卡至线索白板"}>
          <button
            type="button"
            onClick={onSynthesizeToBoard}
            aria-label="合成对比卡到白板"
            className={cn(
              "h-7 w-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer",
              bothReady
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--accent)]",
            )}
          >
            <Network className="h-3.5 w-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip label="合成双资料对照随记">
          <button
            type="button"
            onClick={onSynthesizeToNote}
            aria-label="合成对照随记"
            className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--accent)] transition-colors cursor-pointer"
          >
            <PenLine className="h-3.5 w-3.5" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip label="对调左右资料">
          <button
            type="button"
            onClick={onSwap}
            aria-label="对调左右资料"
            className="h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="h-3 w-3" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
}
