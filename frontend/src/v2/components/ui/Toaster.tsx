import { AlertCircle, Info, X } from "lucide-react";
import type { CSSProperties } from "react";
import { useUiStore } from "../../stores/uiStore";
import { AnimatedCheck } from "./MicroMotion";

type ToastCountdownStyle = CSSProperties & { "--toast-duration": string };

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const countdownStyle: ToastCountdownStyle = {
          "--toast-duration": `${toast.timeoutMs ?? 4200}ms`,
          backgroundColor:
            toast.kind === "success"
              ? "var(--ok)"
              : toast.kind === "error"
                ? "var(--danger)"
                : "var(--accent)",
        };

        return (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className="v2-toast-enter v2-glass-surface pointer-events-auto relative overflow-hidden flex items-start gap-2.5 rounded-xl text-[var(--ink-primary)] px-3.5 py-3"
          >
            {toast.kind === "success" ? (
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
                <AnimatedCheck className="h-3.5 w-3.5" />
              </span>
            ) : toast.kind === "error" ? (
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-[var(--danger)]" />
            ) : (
              <Info className="h-4 w-4 mt-0.5 shrink-0 text-[var(--accent)]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)] leading-snug">
                  {toast.description}
                </p>
              ) : null}
            </div>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  void toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="v2-pressable shrink-0 self-center px-2 h-6 rounded-md text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-hover)]"
              >
                {toast.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="关闭通知"
              onClick={() => dismiss(toast.id)}
              className="v2-pressable text-[var(--ink-muted)] hover:text-[var(--ink-primary)] p-0.5 rounded"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            {/* Subtle auto-dismiss countdown progress line synced to toast timeoutMs */}
            <span
              aria-hidden="true"
              className="v2-toast-countdown absolute bottom-0 left-0 right-0 h-0.5 opacity-60"
              style={countdownStyle}
            />
          </div>
        );
      })}
    </div>
  );
}
