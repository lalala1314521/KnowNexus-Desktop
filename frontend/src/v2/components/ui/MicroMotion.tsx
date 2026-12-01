import { cn } from "../../lib/cn";

/**
 * Animated SVG Checkmark that draws itself smoothly along its stroke path.
 */
export function AnimatedCheck({ className }: { className?: string }) {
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
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="v2-check-draw"
      />
    </svg>
  );
}

/**
 * Two-tone origami paper plane with folded wing shading and organic soaring motion.
 */
export function OrigamiPlane({
  flying = true,
  className,
}: {
  flying?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 28 24"
      fill="none"
      aria-hidden="true"
      className={cn(
        "h-5 w-6 shrink-0",
        flying && "v2-plane-soar",
        className,
      )}
    >
      {/* Upper bright wing */}
      <path
        d="M25.2 11.1L3.1 2.4c-.7-.27-1.35.42-1.02 1.08L6.2 11.6l19-.5Z"
        fill="currentColor"
      />
      {/* Lower shaded wing fold */}
      <path
        d="M25.2 11.1L6.2 11.6l-4.12 8.12c-.33.66.32 1.35 1.02 1.08l22.1-8.7c.48-.19.48-.81 0-1Z"
        fill="currentColor"
        fillOpacity="0.72"
      />
      {/* Crisp central origami crease */}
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

const SPARKLES = [
  { angle: 0, dist: 18, color: "#3b82f6", size: 4, delay: 0 },
  { angle: 45, dist: 21, color: "#f59e0b", size: 3.5, delay: 30 },
  { angle: 90, dist: 17, color: "#10b981", size: 4, delay: 15 },
  { angle: 135, dist: 20, color: "#f43f5e", size: 3, delay: 45 },
  { angle: 180, dist: 18, color: "#8b5cf6", size: 3.5, delay: 10 },
  { angle: 225, dist: 21, color: "#f59e0b", size: 4, delay: 35 },
  { angle: 270, dist: 17, color: "#3b82f6", size: 3, delay: 20 },
  { angle: 315, dist: 20, color: "#10b981", size: 3.5, delay: 40 },
];

/**
 * Lightweight 8-particle geometric celebration burst (auto-disabled under reduced motion).
 */
export function SparkleBurst({
  active = true,
  className,
}: {
  active?: boolean;
  className?: string;
}) {
  if (!active) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible",
        className,
      )}
    >
      {SPARKLES.map((p, idx) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.dist;
        const ty = Math.sin(rad) * p.dist;
        return (
          <span
            key={idx}
            className="v2-sparkle-particle absolute rounded-[1.5px]"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                "--tx": `${tx.toFixed(1)}px`,
                "--ty": `${ty.toFixed(1)}px`,
                animationDelay: `${p.delay}ms`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
}
