import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full h-9 px-3 rounded-lg bg-[var(--bg-surface)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] border border-[var(--border-default)] text-sm shadow-xs transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] disabled:opacity-50 disabled:pointer-events-none",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "w-full px-3 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] border border-[var(--border-default)] text-sm leading-relaxed shadow-xs transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] disabled:opacity-50 disabled:pointer-events-none resize-y",
          className,
        )}
        {...props}
      />
    );
  },
);

export function FieldLabel({
  children,
  htmlFor,
  hint,
  className,
}: {
  children: ReactNode;
  htmlFor?: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-2 mb-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-[var(--ink-primary)]">
        {children}
      </label>
      {hint ? <span className="text-xs text-[var(--ink-muted)]">{hint}</span> : null}
    </div>
  );
}
