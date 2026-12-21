import { Layers } from "lucide-react";
import { cn } from "../../lib/cn";
import "./tactile-optical.css";

/**
 * Zettelkasten-inspired frosted index card stack (`磨砂索引卡叠`) for grouped Notes Wall view.
 * Top frosted tab ear reveals category/source name; stacked edge shadow conveys note count.
 */
export function GlassNoteDeck({
  label,
  count,
  previewLines,
  tone = "#3b82f6",
  subtitle,
  onClick,
  className,
}: {
  label: string;
  count: number;
  previewLines: readonly string[];
  tone?: string;
  subtitle?: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ "--deck-tone": tone } as React.CSSProperties}
      className={cn("kn-note-deck group", className)}
    >
      <span className="kn-note-deck-tab">
        <Layers className="h-3 w-3 shrink-0" />
        <span className="truncate">{label}</span>
      </span>

      <div className="w-full flex items-baseline justify-between gap-2 mb-2">
        <span className="text-sm font-semibold text-[var(--ink-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
          {label}
        </span>
        <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">
          {count} 条
        </span>
      </div>

      <div className="w-full space-y-1.5 min-h-[54px]">
        {previewLines.slice(0, 3).map((line, idx) => (
          <p
            key={idx}
            className="text-xs leading-relaxed text-[var(--ink-secondary)] truncate pl-2 border-l-2"
            style={{
              borderColor:
                idx === 0
                  ? tone
                  : `color-mix(in srgb, ${tone} 35%, var(--border-default))`,
            }}
          >
            {line}
          </p>
        ))}
      </div>

      {subtitle ? (
        <span className="mt-3 text-[11px] text-[var(--ink-muted)] tabular-nums">
          {subtitle}
        </span>
      ) : null}
    </button>
  );
}
