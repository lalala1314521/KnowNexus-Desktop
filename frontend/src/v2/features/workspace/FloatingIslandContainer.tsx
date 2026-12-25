import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { GripHorizontal, PanelRight, PictureInPicture2, X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "../../components/ui/Sheet";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import {
  ISLAND_Z_MAX,
  ISLAND_Z_MIN,
  useIslandStore,
  type IslandPluginId,
} from "../../stores/islandStore";

/**
 * Translucent Frosted-Glass Floating Plugin Island Host.
 * Renders a plugin either as a freely draggable/resizable floating glass window
 * (`floating`) OR seamlessly docked to the right split pane (`docked-right`).
 */
export function FloatingIslandContainer({
  id,
  title,
  icon,
  headerExtra,
  children,
}: {
  id: IslandPluginId;
  title: string;
  icon?: ReactNode;
  headerExtra?: ReactNode;
  children: ReactNode;
}) {
  const island = useIslandStore((s) => s.islands[id]);
  const closeIsland = useIslandStore((s) => s.closeIsland);
  const setIslandMode = useIslandStore((s) => s.setIslandMode);
  const moveIsland = useIslandStore((s) => s.moveIsland);
  const resizeIsland = useIslandStore((s) => s.resizeIsland);
  const commitIslandLayout = useIslandStore((s) => s.commitIslandLayout);
  const bringToFront = useIslandStore((s) => s.bringToFront);

  const activeCleanupRef = useRef<(() => void) | null>(null);

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
    };
  }, []);

  if (island.mode === "closed") return null;

  const isDocked = island.mode === "docked-right";

  // Keep floating islands clear of the right-edge ReaderDock (`48px` wide + `12px` edge gap + `16px` breathing room).
  const rightDockClearance = 76;
  const maxFloatingX = Math.max(12, window.innerWidth - island.width - rightDockClearance);

  // Compute viewport-clamped position once so both rendering and drag start share identical origin.
  const clampedLeft = Math.max(12, Math.min(maxFloatingX, island.x));
  const clampedTop = Math.max(
    64,
    Math.min(Math.max(64, window.innerHeight - 120), island.y),
  );

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isDocked || isMobile) return;
    if ((event.target as HTMLElement | null)?.closest("button, input, select")) return;
    event.preventDefault();
    bringToFront(id);
    activeCleanupRef.current?.();

    const startX = event.clientX;
    const startY = event.clientY;
    const origX = clampedLeft;
    const origY = clampedTop;
    let dirty = false;

    const onMove = (e: PointerEvent) => {
      const maxX = Math.max(12, window.innerWidth - island.width - rightDockClearance);
      const maxY = Math.max(64, window.innerHeight - 80);
      const nx = Math.max(12, Math.min(maxX, origX + (e.clientX - startX)));
      const ny = Math.max(64, Math.min(maxY, origY + (e.clientY - startY)));
      dirty = true;
      moveIsland(id, nx, ny, { persist: false });
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      if (activeCleanupRef.current === cleanup) activeCleanupRef.current = null;
      if (dirty) {
        dirty = false;
        commitIslandLayout();
      }
    };
    activeCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isDocked || isMobile) return;
    event.preventDefault();
    event.stopPropagation();
    bringToFront(id);
    activeCleanupRef.current?.();

    const startX = event.clientX;
    const startY = event.clientY;
    const origW = island.width;
    const origH = island.height;
    let dirty = false;

    const onMove = (e: PointerEvent) => {
      dirty = true;
      resizeIsland(id, origW + (e.clientX - startX), origH + (e.clientY - startY), {
        persist: false,
      });
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      if (activeCleanupRef.current === cleanup) activeCleanupRef.current = null;
      if (dirty) {
        dirty = false;
        commitIslandLayout();
      }
    };
    activeCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  // Docked Right Split Panel
  if (isDocked && !isMobile) {
    return (
      <section
        aria-label={title}
        className="flex flex-col h-full min-h-0 flex-1 min-w-0 bg-[var(--bg-surface)] overflow-hidden"
      >
        <div
          data-tauri-drag-region=""
          style={{ paddingRight: "max(0.75rem, var(--win-controls-inset-right, 0px))" }}
          className="h-12 pl-3 flex items-center justify-between gap-2 border-b border-[var(--border-default)] shrink-0"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {icon}
            <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">{title}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {headerExtra}
            <SimpleTooltip label="切换为雾化玻璃浮空岛">
              <button
                type="button"
                aria-label="切换为浮空岛"
                onClick={() => setIslandMode(id, "floating")}
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip label="收起插件">
              <button
                type="button"
                aria-label="收起插件"
                onClick={() => closeIsland(id)}
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
          </div>
        </div>
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden v2-docked-island-body">{children}</div>
      </section>
    );
  }

  // Responsive Mobile Sheet Fallback (< 1024px)
  if (isMobile) {
    return (
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) closeIsland(id);
        }}
      >
        <SheetContent
          side="bottom"
          showClose={false}
          aria-describedby={undefined}
          style={{ height: "78dvh" }}
          className="p-0"
        >
          <div className="h-11 px-4 flex items-center justify-between gap-2 border-b border-[var(--border-default)] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {icon}
              <SheetTitle className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                {title}
              </SheetTitle>
            </div>
            <button
              type="button"
              aria-label="关闭"
              onClick={() => closeIsland(id)}
              className="v2-pressable h-8 w-8 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <section
      aria-label={title}
      data-glass-container="true"
      onPointerDown={() => bringToFront(id)}
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        width: `${island.width}px`,
        height: `${island.height}px`,
        zIndex: Math.min(ISLAND_Z_MAX, Math.max(ISLAND_Z_MIN, island.zIndex)),
      }}
      className="v2-island-window v2-spotlight-enter"
    >
      <div onPointerDown={startDrag} className="v2-island-header">
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
          {icon}
          <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">{title}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {headerExtra}
          <SimpleTooltip label="停靠到右侧分屏">
            <button
              type="button"
              aria-label="停靠到右侧分屏"
              onClick={() => setIslandMode(id, "docked-right")}
              className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>
          <SimpleTooltip label="收起浮空岛">
            <button
              type="button"
              aria-label="收起浮空岛"
              onClick={() => closeIsland(id)}
              className="v2-pressable h-6 w-6 inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </SimpleTooltip>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>

      {/* Bottom-right resize handle */}
      <div
        role="separator"
        aria-label="拖动调整浮空岛大小"
        onPointerDown={startResize}
        className="v2-island-resize-grip"
      >
        <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 text-[var(--ink-muted)]" fill="none">
          <path d="M5 12L12 5M9 12L12 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    </section>
  );
}
