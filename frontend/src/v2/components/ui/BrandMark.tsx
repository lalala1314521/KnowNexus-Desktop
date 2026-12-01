import { cn } from "../../lib/cn";

/** Bespoke geometric constellation-arc brand emblem for 脉络. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full overflow-hidden v2-brand-emblem",
        className,
      )}
    >
      <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none">
        <path
          d="M7.5 19.5C9.5 12.2 14.2 8.2 20.8 8.5"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M7.5 19.5C13.6 19.8 18.2 16 20.8 8.5"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          opacity="0.92"
        />
        <path
          d="M14.2 14L8.6 9.6"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity="0.72"
        />
        <circle cx="7.5" cy="19.5" r="2.2" fill="currentColor" opacity="0.88" />
        <circle cx="8.6" cy="9.6" r="1.8" fill="currentColor" opacity="0.74" />
        <circle cx="14.2" cy="14" r="2.1" fill="currentColor" />
        <circle cx="20.8" cy="8.5" r="2.6" fill="#93c5fd" />
        <circle cx="20.8" cy="8.5" r="1.15" fill="#ffffff" />
      </svg>
    </span>
  );
}
