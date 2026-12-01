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

/**
 * Craft-inspired intuitive colored micro-icons for primary spaces and topic tags.
 * Pure local inline SVG, zero external assets.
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
  const base = cn("inline-flex shrink-0 items-center justify-center", className);
  const dim = active ? 1 : 0.86;

  switch (kind) {
    case "explore":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <circle cx="9" cy="9" r="6.8" fill="#dbeafe" stroke="#2563eb" strokeWidth="1.35" />
            <path d="M11.9 6.1L10.3 10.3L6.1 11.9L7.7 7.7L11.9 6.1Z" fill="#2563eb" />
          </svg>
        </span>
      );
    case "library":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <rect x="2.6" y="3.4" width="4.4" height="11.2" rx="1.2" fill="#fed7aa" stroke="#ea580c" strokeWidth="1.25" />
            <rect x="7.8" y="2.4" width="4.4" height="12.2" rx="1.2" fill="#fde68a" stroke="#d97706" strokeWidth="1.25" />
            <path d="M13.2 4.6l2.4 9.7" stroke="#b45309" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
      );
    case "notes":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <rect x="3" y="2.5" width="12" height="13" rx="2.6" fill="#fef3c7" stroke="#d97706" strokeWidth="1.25" />
            <path d="M6 6.8h6M6 9.6h5M6 12.4h3.5" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>
      );
    case "reader":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <path
              d="M3 4.5C3 3.7 3.7 3 4.5 3h4c1.3 0 2.5.8 3 1.9.5-1.1 1.7-1.9 3-1.9h.5c.8 0 1.5.7 1.5 1.5v8.8c0 .8-.7 1.5-1.5 1.5h-.5c-1.4 0-2.6.6-3 1.5-.4-.9-1.6-1.5-3-1.5h-4c-.8 0-1.5-.7-1.5-1.5V4.5Z"
              fill="#d1fae5"
              stroke="#059669"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <path d="M11.5 5v9.8" stroke="#059669" strokeWidth="1.15" />
          </svg>
        </span>
      );
    case "board":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <rect x="2.2" y="3" width="5.4" height="4.4" rx="1.2" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="1.2" />
            <rect x="10.4" y="2.6" width="5.4" height="4.4" rx="1.2" fill="#fae8ff" stroke="#9333ea" strokeWidth="1.2" />
            <rect x="6.6" y="11" width="6.2" height="4.4" rx="1.2" fill="#dbeafe" stroke="#2563eb" strokeWidth="1.2" />
            <path d="M7.6 5.2h2.8M5 7.4l2.8 3.6M13 7l-1.5 4" stroke="#6366f1" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </span>
      );
    case "galaxy":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <path d="M4.2 12.6L8.8 5.2L14 8.8L10.4 13.8Z" stroke="#0ea5e9" strokeWidth="1.15" opacity="0.7" />
            <circle cx="8.8" cy="5.2" r="2.1" fill="#0284c7" />
            <circle cx="4.2" cy="12.6" r="1.7" fill="#6366f1" />
            <circle cx="14" cy="8.8" r="1.8" fill="#14b8a6" />
            <circle cx="10.4" cy="13.8" r="1.5" fill="#f59e0b" />
          </svg>
        </span>
      );
    case "serendipity":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <path
              d="M9 2.2l1.6 4.4 4.4 1.6-4.4 1.6L9 14.2l-1.6-4.4L3 8.2l4.4-1.6L9 2.2Z"
              fill="#fce7f3"
              stroke="#db2777"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );
    case "idea":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <circle cx="9" cy="7.5" r="4.2" fill="#fef3c7" stroke="#d97706" strokeWidth="1.25" />
            <path d="M7.2 13.5h3.6M7.8 15.3h2.4" stroke="#d97706" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>
      );
    case "paper":
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <path d="M4.5 2.5h6.2l3.3 3.3v9.7H4.5V2.5Z" fill="#eff6ff" stroke="#1e56a0" strokeWidth="1.25" strokeLinejoin="round" />
            <path d="M6.8 9h4.6M6.8 11.6h3.2" stroke="#1e56a0" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        </span>
      );
    case "topic":
    default:
      return (
        <span className={base} aria-hidden="true" style={{ opacity: dim }}>
          <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
            <path
              d="M3 5.2c0-1 .8-1.7 1.7-1.7h3l1.4 1.6h4.2c1 0 1.7.8 1.7 1.7v6.5c0 1-.8 1.7-1.7 1.7H4.7c-1 0-1.7-.8-1.7-1.7V5.2Z"
              fill="#e0f2fe"
              stroke="#0284c7"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      );
  }
}
