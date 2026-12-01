import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full h-9 px-3.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] border border-transparent text-sm transition-colors focus:bg-[var(--bg-surface)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-50",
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
          "w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] border border-transparent text-sm leading-relaxed transition-colors focus:bg-[var(--bg-surface)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-50 resize-y",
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
  children: React.ReactNode;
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
