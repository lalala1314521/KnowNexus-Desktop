import { cn } from "../../lib/cn";

/**
 * Compact Sun ↔ Moon orbital push-away icon (for collapsed sidebar & mobile header).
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
        "relative inline-flex h-4.5 w-4.5 items-center justify-center overflow-hidden shrink-0",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ color: "#f59e0b" }}
        className={cn(
          "absolute inset-0 h-full w-full transition-all duration-500 v2-ease-spring",
          dark
            ? "-translate-x-5 translate-y-1.5 -rotate-90 scale-50 opacity-0"
            : "translate-x-0 translate-y-0 rotate-0 scale-100 opacity-100",
        )}
      >
        <circle cx="12" cy="12" r="4.3" fill="currentColor" fillOpacity="0.22" />
        <path d="M12 2.4v2.2M12 19.4v2.2M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2.4 12h2.2M19.4 12h2.2M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55" />
      </svg>

      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ color: "#a5b4fc" }}
        className={cn(
          "absolute inset-0 h-full w-full transition-all duration-500 v2-ease-spring",
          dark
            ? "translate-x-0 translate-y-0 rotate-0 scale-100 opacity-100"
            : "translate-x-5 -translate-y-1.5 rotate-90 scale-50 opacity-0",
        )}
      >
        <path
          d="M20.2 14.3A8.2 8.2 0 0 1 9.7 3.8a8.2 8.2 0 1 0 10.5 10.5Z"
          fill="currentColor"
          fillOpacity="0.24"
        />
        <circle cx="18.2" cy="5.5" r="1.15" fill="currentColor" stroke="none" className="v2-star-twinkle" />
        <circle cx="20.6" cy="8.9" r="0.75" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

/**
 * Rich Celestial Pill Theme Switch:
 * Day sky with soft drifting clouds & radiant golden sun; switching to night rolls the
 * glowing orb across while the crescent moon pushes the sun out and twilight stars twinkle in.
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
        "group relative inline-flex h-[24px] w-[46px] shrink-0 items-center rounded-full p-[2.5px] border transition-colors duration-500 v2-ease-silk overflow-hidden active:scale-95",
        dark ? "v2-sky-night" : "v2-sky-day",
        className,
      )}
    >
      {/* Day sky micro-clouds */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute right-[5px] top-[5px] flex flex-col gap-[2px] transition-all duration-500 v2-ease-silk",
          dark ? "translate-x-4 opacity-0 scale-75" : "translate-x-0 opacity-95 scale-100",
        )}
      >
        <span className="block h-[4px] w-[11px] rounded-full bg-white/95" />
        <span className="ml-1.5 block h-[3px] w-[8px] rounded-full bg-white/80" />
      </span>

      {/* Night sky twinkling 4-point stars */}
      <svg
        viewBox="0 0 22 18"
        fill="none"
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-[4px] top-[3px] h-[16px] w-[18px] transition-all duration-500 v2-ease-spring",
          dark ? "translate-x-0 opacity-100 scale-100" : "-translate-x-4 opacity-0 scale-50",
        )}
      >
        <path
          d="M6 3l.8 2.2L9 6l-2.2.8L6 9l-.8-2.2L3 6l2.2-.8L6 3Z"
          fill="#fef08a"
          className="v2-star-twinkle"
        />
        <circle cx="13.5" cy="5.5" r="1.05" fill="#e0e7ff" className="v2-star-twinkle-delay" />
        <circle cx="11" cy="12.5" r="0.85" fill="#c7d2fe" />
      </svg>

      {/* Rolling Celestial Orb: Moon pushes Sun away */}
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-[17px] w-[17px] items-center justify-center rounded-full overflow-hidden transition-transform duration-500 v2-ease-spring",
          dark ? "translate-x-[22px] v2-orb-moon" : "translate-x-0 v2-orb-sun",
        )}
      >
        <span
          className={cn(
            "absolute inset-0 rounded-full v2-orb-sun transition-all duration-500 v2-ease-spring",
            dark ? "-translate-x-4 scale-75 opacity-0" : "translate-x-0 scale-100 opacity-100",
          )}
        />
        <svg
          viewBox="0 0 18 18"
          fill="none"
          style={{ color: "#e0e7ff" }}
          className={cn(
            "relative h-[13px] w-[13px] transition-all duration-500 v2-ease-spring",
            dark
              ? "translate-x-0 rotate-0 scale-100 opacity-100"
              : "translate-x-4 rotate-90 scale-50 opacity-0",
          )}
        >
          <path
            d="M14.5 10.6A5.8 5.8 0 0 1 7.4 3.5a5.8 5.8 0 1 0 7.1 7.1Z"
            fill="currentColor"
          />
        </svg>
      </span>
    </button>
  );
}
