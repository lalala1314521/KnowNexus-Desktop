import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

export type AssociativeGlyphKind =
  | "explore"
  | "library"
  | "notes"
  | "reader"
  | "board"
  | "galaxy"
  | "topic"
  | "serendipity"
  | "idea"
  | "paper";

const ACTIVE_FILL = "color-mix(in srgb, var(--accent) 12%, transparent)";
const CRISP_EASING = "var(--ease-out-crisp, cubic-bezier(0.16, 1, 0.3, 1))";

function renderGlyphShapes(kind: AssociativeGlyphKind, activeFill: string) {
  switch (kind) {
    case "explore":
      return (
        <>
          <circle cx="9" cy="9" r="6.5" fill={activeFill} />
          <path d="M11.6 6.4L10.1 10.1L6.4 11.6L7.9 7.9L11.6 6.4Z" />
        </>
      );
    case "library":
      return (
        <>
          <rect x="2.5" y="3.5" width="4" height="11" rx="0.9" fill={activeFill} />
          <rect x="6.5" y="2.5" width="4" height="12" rx="0.9" fill={activeFill} />
          <path d="M12.6 4.2l2.6 10.3" />
        </>
      );
    case "notes":
      return (
        <>
          <rect x="3.25" y="2.5" width="11.5" height="13" rx="2" fill={activeFill} />
          <path d="M6.25 6.5h5.5M6.25 9.25h5.5M6.25 12h3.5" />
        </>
      );
    case "reader":
      return (
        <>
          <path
            d="M9 4.5C7.8 3.6 6.2 3.25 4.25 3.25H3.75A1 1 0 0 0 2.75 4.25V12.5A1 1 0 0 0 3.75 13.5H4.25C6.2 13.5 7.8 13.85 9 14.75C10.2 13.85 11.8 13.5 13.75 13.5H14.25A1 1 0 0 0 15.25 12.5V4.25A1 1 0 0 0 14.25 3.25H13.75C11.8 3.25 10.2 3.6 9 4.5Z"
            fill={activeFill}
          />
          <path d="M9 4.5V14.75" />
        </>
      );
    case "board":
      return (
        <>
          <rect x="2.5" y="3" width="5" height="4.25" rx="1" fill={activeFill} />
          <rect x="10.5" y="3" width="5" height="4.25" rx="1" fill={activeFill} />
          <rect x="6" y="10.75" width="6" height="4.25" rx="1" fill={activeFill} />
          <path d="M7.5 5.1h3M5.25 7.25l2.25 3.5M12.75 7.25l-2.25 3.5" />
        </>
      );
    case "galaxy":
      return (
        <>
          <path d="M7.7 7L5.2 11M10.4 6.4l1.9 1.4M12.7 10.2l-1.6 2.3M6 12.9l2.8.5" />
          <circle cx="8.75" cy="5.25" r="2" fill={activeFill} />
          <circle cx="4.25" cy="12.5" r="1.75" fill={activeFill} />
          <circle cx="13.75" cy="8.75" r="1.75" fill={activeFill} />
          <circle cx="10.25" cy="13.75" r="1.5" fill={activeFill} />
        </>
      );
    case "serendipity":
      return (
        <path
          d="M9 2.5l1.6 4.9 4.9 1.6-4.9 1.6L9 15.5l-1.6-4.9L2.5 9l4.9-1.6L9 2.5Z"
          fill={activeFill}
        />
      );
    case "idea":
      return (
        <>
          <path
            d="M6.75 11.75v-.75c0-.55-.3-1.1-.75-1.55a4.25 4.25 0 1 1 6 0c-.45.45-.75 1-.75 1.55v.75H6.75Z"
            fill={activeFill}
          />
          <path d="M7.25 13.75h3.5M8 15.5h2" />
        </>
      );
    case "paper":
      return (
        <>
          <path d="M4.25 2.5h6l3.5 3.5v9.5h-9.5V2.5Z" fill={activeFill} />
          <path d="M10.25 2.5V6h3.5M6.75 9.25h4.5M6.75 12h3" />
        </>
      );
    case "topic":
    default:
      return (
        <path
          d="M2.75 5.25c0-.83.67-1.5 1.5-1.5h3.1l1.3 1.5h5.1c.83 0 1.5.67 1.5 1.5v6.5c0 .83-.67 1.5-1.5 1.5h-9.5c-.83 0-1.5-.67-1.5-1.5v-8Z"
          fill={activeFill}
        />
      );
  }
}

/**
 * Restrained neutral linear micro-icons for primary spaces and topic tags.
 * Pure local inline SVG, zero external assets; inherits currentColor and accents
 * active states with var(--accent) and a subtle tinted fill.
 */
export function AssociativeGlyph({
  kind,
  active = false,
  className,
}: {
  kind: AssociativeGlyphKind;
  active?: boolean;
  className?: string;
}) {
  const activeFill = active ? ACTIVE_FILL : "none";
  const style: CSSProperties = {
    opacity: active ? 1 : 0.85,
    transitionProperty: "color, opacity",
    transitionDuration: "160ms",
    transitionTimingFunction: CRISP_EASING,
    ...(active ? { color: "var(--accent)" } : {}),
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center motion-reduce:transition-none",
        className,
      )}
      aria-hidden="true"
      style={style}
    >
      <svg
        viewBox="0 0 18 18"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderGlyphShapes(kind, activeFill)}
      </svg>
    </span>
  );
}
