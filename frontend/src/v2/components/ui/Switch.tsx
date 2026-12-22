import * as RadixSwitch from "@radix-ui/react-switch";
import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { cn } from "../../lib/cn";
import {
  axis,
  bound,
  prefersReducedMotionNow,
  SPRINGS,
  stepSpring,
} from "../tactile/optics";
import "../tactile/optics/liquid-optics-v2.css";

const THUMB_TRAVEL_PX = 20;

/**
 * iOS 26 Draggable Liquid Glass Switch:
 * - Tap toggles deterministically via Radix with spring bounce (zero double-jump or click swallow).
 * - Press & horizontal drag swells the thumb inside the 42px inner track bounds without overflowing.
 * - Handles `onLostPointerCapture` & cleans up animation frames on unmount so `data-pressed` never sticks.
 */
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
  const rootRef = useRef<HTMLButtonElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const checkedRef = useRef(checked);
  checkedRef.current = checked;
  const onCheckedChangeRef = useRef(onCheckedChange);
  onCheckedChangeRef.current = onCheckedChange;

  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startChecked: checked,
    moved: false,
  });

  const suppressNextClickRef = useRef(false);
  const suppressRafRef = useRef(0);
  const posXRef = useRef(axis(checked ? THUMB_TRAVEL_PX : 0));
  const targetXRef = useRef(checked ? THUMB_TRAVEL_PX : 0);
  const rafRef = useRef(0);
  const lastTimeRef = useRef(0);

  const applyThumb = (x: number, pressed: boolean) => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    if (pressed && !prefersReducedMotionNow()) {
      const clamped = bound(x, 0, THUMB_TRAVEL_PX);
      const overshoot = (x - clamped) * 0.25;
      const progress = clamped / THUMB_TRAVEL_PX;
      const pressedTx = -1 + progress * 14 + overshoot;
      thumb.style.transform = `translate3d(${pressedTx.toFixed(2)}px, -50%, 0)`;
      return;
    }
    const tx = bound(x, -1.5, THUMB_TRAVEL_PX + 1.5);
    thumb.style.transform = `translate3d(${tx.toFixed(2)}px, -50%, 0)`;
  };

  const kickSpring = () => {
    if (rafRef.current) return;
    lastTimeRef.current = 0;
    const tick = (now: number) => {
      rafRef.current = 0;
      const root = rootRef.current;
      const pressed = root?.dataset.pressed === "true";
      if (prefersReducedMotionNow()) {
        posXRef.current.x = targetXRef.current;
        posXRef.current.v = 0;
        applyThumb(targetXRef.current, false);
        return;
      }
      const dt = lastTimeRef.current
        ? Math.min(0.045, Math.max(0.001, (now - lastTimeRef.current) / 1000))
        : 0.016;
      lastTimeRef.current = now;
      const more = stepSpring(
        posXRef.current,
        targetXRef.current,
        pressed ? SPRINGS.capsuleDrag : SPRINGS.capsule,
        dt,
      );
      applyThumb(posXRef.current.x, pressed);
      if (more) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        lastTimeRef.current = 0;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    targetXRef.current = checked ? THUMB_TRAVEL_PX : 0;
    if (!dragStateRef.current.active) {
      kickSpring();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked]);

  useEffect(() => {
    applyThumb(checkedRef.current ? THUMB_TRAVEL_PX : 0, false);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (suppressRafRef.current) window.cancelAnimationFrame(suppressRafRef.current);
    };
  }, []);

  const armClickSuppress = () => {
    suppressNextClickRef.current = true;
    if (suppressRafRef.current) window.cancelAnimationFrame(suppressRafRef.current);
    suppressRafRef.current = window.requestAnimationFrame(() => {
      suppressRafRef.current = 0;
      suppressNextClickRef.current = false;
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button > 0) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startChecked: checkedRef.current,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.pressed = "true";
    applyThumb(posXRef.current.x, true);
    kickSpring();
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state.active || e.pointerId !== state.pointerId) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 4) state.moved = true;
    const base = state.startChecked ? THUMB_TRAVEL_PX : 0;
    targetXRef.current = bound(base + dx, -2, THUMB_TRAVEL_PX + 2);
    kickSpring();
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state.active || e.pointerId !== state.pointerId) return;
    state.active = false;
    state.pointerId = -1;
    e.currentTarget.dataset.pressed = "false";
    if (state.moved) {
      armClickSuppress();
      const nextChecked = targetXRef.current >= THUMB_TRAVEL_PX * 0.5;
      targetXRef.current = nextChecked ? THUMB_TRAVEL_PX : 0;
      if (nextChecked !== checkedRef.current) {
        onCheckedChangeRef.current(nextChecked);
      }
    } else {
      targetXRef.current = checkedRef.current ? THUMB_TRAVEL_PX : 0;
    }
    kickSpring();
  };

  const handlePointerCancel = () => {
    const state = dragStateRef.current;
    if (rootRef.current) rootRef.current.dataset.pressed = "false";
    if (!state.active) return;
    state.active = false;
    state.pointerId = -1;
    targetXRef.current = checkedRef.current ? THUMB_TRAVEL_PX : 0;
    kickSpring();
  };

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <RadixSwitch.Root
      ref={rootRef}
      id={id}
      checked={checked}
      onClick={handleClick}
      onCheckedChange={(next) => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        onCheckedChangeRef.current(next);
      }}
      disabled={disabled}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      className={cn("kn-apple-switch", className)}
    >
      <RadixSwitch.Thumb ref={thumbRef} className="kn-apple-switch-thumb" />
    </RadixSwitch.Root>
  );
}
