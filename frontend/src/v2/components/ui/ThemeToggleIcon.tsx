import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

const ICON_TRANSITION =
  "transform var(--motion-normal, 200ms) var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1)), opacity var(--motion-normal, 200ms) var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1))";

function SunGlyph({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M5.28 5.28l1.42 1.42M17.3 17.3l1.42 1.42M2.5 12h2M19.5 12h2M5.28 18.72l1.42-1.42M17.3 6.7l1.42-1.42" />
    </svg>
  );
}

function MoonGlyph({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path d="M20.2 14.3A8.2 8.2 0 0 1 9.7 3.8a8.2 8.2 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

/**
 * Restrained linear Sun / Moon indicator for toolbars and collapsed rails.
 */
export function ThemeToggleIcon({
  dark,
  className,
}: {
  dark: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex h-4 w-4 items-center justify-center shrink-0",
        className,
      )}
    >
      <SunGlyph
        className="absolute inset-0 h-full w-full"
        style={{
          transition: ICON_TRANSITION,
          opacity: dark ? 0 : 1,
          transform: dark ? "scale(0.75) rotate(-45deg)" : "scale(1) rotate(0deg)",
        }}
      />
      <MoonGlyph
        className="absolute inset-0 h-full w-full"
        style={{
          transition: ICON_TRANSITION,
          opacity: dark ? 1 : 0,
          transform: dark ? "scale(1) rotate(0deg)" : "scale(0.75) rotate(45deg)",
        }}
      />
    </span>
  );
}

/**
 * Restrained neutral monochrome pill switch for light / dark theme selection.
 */
export function ThemeSwitch({
  dark,
  onToggle,
  className,
}: {
  dark: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "切换到浅色模式" : "切换到深色模式"}
      title={dark ? "切换到浅色模式" : "切换到深色模式"}
      onClick={onToggle}
      className={cn(
        "v2-pressable relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] overflow-hidden",
        className,
      )}
    >
      <SunGlyph
        className="pointer-events-none absolute h-3 w-3 text-[var(--ink-muted)]"
        style={{ left: 5, opacity: dark ? 0.55 : 0 }}
      />
      <MoonGlyph
        className="pointer-events-none absolute h-3 w-3 text-[var(--ink-muted)]"
        style={{ right: 5, opacity: dark ? 0 : 0.55 }}
      />
      <span
        aria-hidden="true"
        className="relative flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-default)] shadow-xs"
        style={{
          transform: dark ? "translateX(22px)" : "translateX(0px)",
          transition:
            "transform var(--motion-normal, 200ms) var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1))",
        }}
      >
        <ThemeToggleIcon dark={dark} className="h-3 w-3" />
      </span>
    </button>
  );
}
