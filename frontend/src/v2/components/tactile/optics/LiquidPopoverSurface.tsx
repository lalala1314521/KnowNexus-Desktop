import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import {
  axis,
  createSdfOpticalEngine,
  OpticalFilterSvg,
  prefersReducedMotionNow,
  SPRINGS,
  stepSpring,
} from "./index";
import { paintTeardrop } from "./paintTeardrop";

export type LiquidPopoverSurfaceProps = {
  trigger: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  /** Vertical teardrop growth (e.g. collapsible vertical tool docks). */
  vertical?: boolean;
  /** CSS class for the inner content surface wrapper. */
  surfaceClassName?: string;
  /** Optional SVG filter canvas dimensions. */
  filterWidth?: number;
  filterHeight?: number;
};

/**
 * Shared 2D SDF origin-anchored liquid teardrop surface.
 * Mounts inside a PopoverContent or dock host whose `data-state="open" | "closed"`
 * drives a critically-damped liquid morph directly from/back-into `trigger`.
 */
export function LiquidPopoverSurface({
  trigger,
  children,
  vertical = false,
  surfaceClassName,
  filterWidth = 496,
  filterHeight = 560,
}: LiquidPopoverSurfaceProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const filterId = "kn-lpop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const host = stage?.parentElement;
    const surface = surfaceRef.current;
    const button = trigger.current;
    if (!stage || !host || !surface || !button) return;
    const engine = createSdfOpticalEngine(stage, filterId, {
      motionPitch: 0.65,
      maxPitch: 1,
      uvMotionScale: 0.55,
    });
    if (!engine) return;

    const progress = axis(vertical && host.dataset.state === "open" ? 1 : 0);
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      frame = 0;
      const open = host.dataset.state === "open";
      const more =
        !prefersReducedMotionNow() &&
        stepSpring(
          progress,
          open ? 1 : 0,
          open ? SPRINGS.teardropOpen : SPRINGS.teardropClose,
          last ? (now - last) / 1000 : 0.016,
        );
      last = now;
      if (!more || (open ? progress.x >= 1 : progress.x <= 0)) {
        progress.x = open ? 1 : 0;
        progress.v = 0;
        last = 0;
        delete host.dataset.liquid;
        surface.removeAttribute("style");
        return;
      }

      const rect = stage.getBoundingClientRect();
      const anchor = button.getBoundingClientRect();
      paintTeardrop(
        engine,
        surface,
        {
          btnSize: anchor.width,
          btnR: anchor.width / 2,
          btnX: anchor.left + anchor.width / 2 - rect.left,
          btnY: anchor.top + anchor.height / 2 - rect.top - rect.height / 2,
          stageH: rect.height,
          menuWidth: host.offsetWidth,
          menuH: host.offsetHeight,
          menuLeft: -stage.offsetLeft,
          menuTop: -stage.offsetTop,
          align: host.dataset.side === "right" ? "left" : "right",
        },
        progress.x,
        "motion",
        false,
        { open, sideways: !vertical, vertical },
      );
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (prefersReducedMotionNow()) {
        progress.x = host.dataset.state === "open" ? 1 : 0;
        progress.v = 0;
        return;
      }
      host.dataset.liquid = "true";
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const observer = new MutationObserver(start);
    observer.observe(host, { attributes: true, attributeFilter: ["data-state"] });
    if (!vertical) start();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete host.dataset.liquid;
      surface.removeAttribute("style");
    };
  }, [filterId, trigger, vertical]);

  return (
    <>
      <div ref={stageRef} aria-hidden="true" className="v2-picker-lens">
        <div className="kn-lg-lens-base" data-part="lensBase" />
        <canvas className="kn-lg-lens-rim" data-part="rim" />
        <OpticalFilterSvg
          filterId={filterId}
          width={filterWidth}
          height={filterHeight}
          stdDeviation={1.35}
        />
      </div>
      <div
        ref={surfaceRef}
        className={surfaceClassName ?? (vertical ? "v2-dock-surface" : "v2-picker-surface p-3 space-y-2.5")}
      >
        {children}
      </div>
    </>
  );
}
