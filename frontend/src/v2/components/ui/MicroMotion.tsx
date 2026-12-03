import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

const CRISP_EASING = "var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1))";

/**
 * Restrained SVG checkmark that draws cleanly along its stroke path.
 */
export function AnimatedCheck({ className }: { className?: string }) {
  const pathStyle: CSSProperties = {
    animationDuration: "180ms",
    animationTimingFunction: CRISP_EASING,
    transitionProperty: "opacity",
    transitionDuration: "160ms",
    transitionTimingFunction: CRISP_EASING,
  };

  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <path
        d="M4.5 10.5L8.2 14.2L15.8 6.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="v2-check-draw motion-reduce:animate-none"
        style={pathStyle}
      />
    </svg>
  );
}

/**
 * Monochrome origami plane indicator with restrained state transition (no continuous bobbing).
 */
export function OrigamiPlane({
  flying = true,
  className,
}: {
  flying?: boolean;
  className?: string;
}) {
  const style: CSSProperties = {
    opacity: flying ? 1 : 0.78,
    transitionProperty: "opacity, color",
    transitionDuration: "160ms",
    transitionTimingFunction: CRISP_EASING,
  };

  return (
    <svg
      viewBox="0 0 28 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-6 shrink-0 motion-reduce:transition-none", className)}
      style={style}
    >
      {/* Upper wing */}
      <path
        d="M25.2 11.1L3.1 2.4c-.7-.27-1.35.42-1.02 1.08L6.2 11.6l19-.5Z"
        fill="currentColor"
      />
      {/* Lower shaded wing fold */}
      <path
        d="M25.2 11.1L6.2 11.6l-4.12 8.12c-.33.66.32 1.35 1.02 1.08l22.1-8.7c.48-.19.48-.81 0-1Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      {/* Central crease */}
      <path
        d="M6.2 11.6L21.5 11.2"
        stroke="var(--bg-surface)"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

/**
 * Subtle completion halo ring (replaces high-saturation confetti burst; reduced-motion safe).
 */
export function SparkleBurst({
  active = true,
  className,
}: {
  active?: boolean;
  className?: string;
}) {
  if (!active) return null;
  const style: CSSProperties = {
    boxShadow: "0 0 0 1px color-mix(in srgb, var(--ok) 24%, transparent)",
    transitionProperty: "opacity",
    transitionDuration: "160ms",
    transitionTimingFunction: CRISP_EASING,
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute -inset-0.5 rounded-full motion-reduce:transition-none",
        className,
      )}
      style={style}
    />
  );
}
