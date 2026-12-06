import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { cn } from "../../lib/cn";

export function InPageFindBar({
  open,
  query,
  matchCount,
  activeIndex,
  placeholder = "页内查找…",
  className,
  onQueryChange,
  onPrev,
  onNext,
  onClose,
}: {
  open: boolean;
  query: string;
  matchCount: number;
  activeIndex: number;
  placeholder?: string;
  className?: string;
  onQueryChange: (next: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [open]);

  if (!open) return null;

  const trimmed = query.trim();
  const counterLabel = !trimmed
    ? ""
    : matchCount > 0
      ? `${(activeIndex % matchCount) + 1} / ${matchCount}`
      : "0 / 0";

  return (
    <div
      role="search"
      aria-label="页内查找"
      className={cn(
        "v2-glass-surface absolute top-3 right-5 z-30 flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-[var(--border-strong)] v2-spotlight-enter",
        className,
      )}
    >
      <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (e.shiftKey) onPrev();
            else onNext();
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-40 sm:w-48 bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
      />
      {counterLabel ? (
        <span
          className={cn(
            "text-[11px] tabular-nums shrink-0 px-1",
            matchCount === 0 ? "text-[var(--danger)]" : "text-[var(--ink-muted)]",
          )}
        >
          {counterLabel}
        </span>
      ) : null}
      <button
        type="button"
        disabled={matchCount === 0}
        aria-label="上一处匹配"
        title="上一处 (Shift+Enter)"
        onClick={onPrev}
        className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35"
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={matchCount === 0}
        aria-label="下一处匹配"
        title="下一处 (Enter)"
        onClick={onNext}
        className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-35"
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        aria-label="关闭页内查找"
        title="关闭 (Esc)"
        onClick={onClose}
        className="h-6 w-6 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
