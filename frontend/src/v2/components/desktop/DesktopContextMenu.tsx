import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { useContextMenuStore } from "../../stores/contextMenuStore";

export function DesktopContextMenu() {
  const open = useContextMenuStore((s) => s.open);
  const x = useContextMenuStore((s) => s.x);
  const y = useContextMenuStore((s) => s.y);
  const header = useContextMenuStore((s) => s.header);
  const items = useContextMenuStore((s) => s.items);
  const closeMenu = useContextMenuStore((s) => s.closeMenu);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x, top: y });

  // Measure actual rendered dimensions and clamp inside viewport bounds.
  useLayoutEffect(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect?.width && rect.width > 0 ? rect.width : 260;
    const height = rect?.height && rect.height > 0 ? rect.height : items.length * 32 + 32;
    setPos({
      left: Math.max(8, Math.min(x, vw - width - 8)),
      top: Math.max(8, Math.min(y, vh - height - 8)),
    });
  }, [open, x, y, items.length, header]);

  // Manage WAI-ARIA focus entry, keyboard navigation, and focus restoration.
  useEffect(() => {
    if (!open) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const getFocusable = (): HTMLButtonElement[] => {
      if (!menuRef.current) return [];
      return Array.from(
        menuRef.current.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'),
      );
    };

    const focusFirstTimer = window.setTimeout(() => {
      getFocusable()[0]?.focus();
    }, 0);

    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(event.target as Node)) return;
      closeMenu();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        prevFocusRef.current?.focus();
        return;
      }
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const curIdx = focusable.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        focusable[(curIdx + 1 + focusable.length) % focusable.length]?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        focusable[(curIdx - 1 + focusable.length) % focusable.length]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        event.stopPropagation();
        focusable[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        event.stopPropagation();
        focusable[focusable.length - 1]?.focus();
      }
    };

    const onDismiss = () => closeMenu();

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("blur", onDismiss);
    window.addEventListener("scroll", onDismiss, true);
    return () => {
      window.clearTimeout(focusFirstTimer);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("blur", onDismiss);
      window.removeEventListener("scroll", onDismiss, true);
    };
  }, [open, closeMenu]);

  if (!open || items.length === 0) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={header || "上下文菜单"}
      className="fixed z-50 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-xl p-1 select-none"
      style={{ left: pos.left, top: pos.top, minWidth: 204, maxWidth: 260 }}
    >
      {header ? (
        <div className="px-2.5 py-1 text-xs font-medium text-[var(--ink-muted)] truncate border-b border-[var(--border-default)] mb-1">
          {header}
        </div>
      ) : null}
      {items.map((item) =>
        item.separator ? (
          <div key={item.id} role="separator" className="my-1 h-px bg-[var(--border-default)]" />
        ) : (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              closeMenu();
              item.onSelect?.();
            }}
            className={cn(
              "w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left disabled:opacity-40 focus:outline-none focus:bg-[var(--bg-hover)]",
              item.danger
                ? "text-[var(--danger)] hover:bg-[var(--danger-soft)] focus:bg-[var(--danger-soft)]"
                : "text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",
            )}
          >
            <span className="truncate">{item.label}</span>
            {item.shortcut ? (
              <kbd className="text-xs font-sans text-[var(--ink-muted)] shrink-0">
                {item.shortcut}
              </kbd>
            ) : null}
          </button>
        ),
      )}
    </div>
  );
}
