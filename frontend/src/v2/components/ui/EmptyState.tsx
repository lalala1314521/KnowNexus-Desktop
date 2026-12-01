import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  illustration?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center px-6 py-14 max-w-md mx-auto",
        className,
      )}
    >
      {illustration ? (
        <div className="mb-4">{illustration}</div>
      ) : icon ? (
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--accent)] border border-[var(--border-default)]">
          {icon}
        </div>
      ) : null}
      <h3 className="reader-serif text-base font-semibold text-[var(--ink-primary)]">{title}</h3>
      {description ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">{description}</p>
      ) : null}
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}
