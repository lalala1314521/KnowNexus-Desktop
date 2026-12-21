import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  showClose = true,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  showClose?: boolean;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="v2-dialog-overlay fixed inset-0 z-50 bg-black/30 v2-backdrop-blur" />
      <RadixDialog.Content
        data-glass-container="true"
        style={{ maxHeight: "88dvh" }}
        className={cn(
          "v2-dialog-content v2-glass-surface fixed left-1/2 top-1/2 z-50 w-11/12 max-w-xl -translate-x-1/2 -translate-y-1/2 flex flex-col rounded-3xl text-[var(--ink-primary)] overflow-hidden focus:outline-none",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[var(--border-default)]">
          <div className="min-w-0">
            <RadixDialog.Title className="text-base font-semibold tracking-tight text-[var(--ink-primary)]">
              {title}
            </RadixDialog.Title>
            {description ? (
              <RadixDialog.Description className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {description}
              </RadixDialog.Description>
            ) : (
              <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
            )}
          </div>
          {showClose ? (
            <RadixDialog.Close asChild>
              <button
                type="button"
                aria-label="关闭窗口"
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </RadixDialog.Close>
          ) : null}
        </div>
        <div className="overflow-y-auto px-6 py-4 flex-1">{children}</div>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
