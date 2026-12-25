import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { GripHorizontal, PanelRight, PictureInPicture2, X } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "../../components/ui/Sheet";
import { SimpleTooltip } from "../../components/ui/Tooltip";
import {
  animateSpatialZoom,
  prefersReducedMotionNow,
} from "../../components/tactile/optics/springEngine";
import {
  ISLAND_Z_MAX,
  ISLAND_Z_MIN,
  useIslandStore,
  type IslandPluginId,
} from "../../stores/islandStore";

/**
 * Translucent Frosted-Glass Floating Plugin Island Host.
 * Renders a plugin either as a freely draggable/resizable floating glass window
 * (`floating`) with origin-anchored "from-where-it-came / back-to-where-it-came"
 * liquid morphing OR seamlessly docked to the right split pane (`docked-right`).
 */
export function FloatingIslandContainer({
  id,
  title,
  icon,
  headerExtra,
  getOriginEl,
  renderBody,
  children,
}: {
  id: IslandPluginId;
  title: string;
  icon?: ReactNode;
  headerExtra?: ReactNode;
  getOriginEl?: () => HTMLElement | null;
  renderBody?: () => ReactNode;
  children?: ReactNode;
}) {
  const island = useIslandStore((s) => s.islands[id]);
  const closeIsland = useIslandStore((s) => s.closeIsland);
  const setIslandMode = useIslandStore((s) => s.setIslandMode);
  const moveIsland = useIslandStore((s) => s.moveIsland);
  const resizeIsland = useIslandStore((s) => s.resizeIsland);
  const commitIslandLayout = useIslandStore((s) => s.commitIslandLayout);
  const bringToFront = useIslandStore((s) => s.bringToFront);

  const activeCleanupRef = useRef<(() => void) | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const morphCancelRef = useRef<(() => void) | null>(null);
  const getOriginElRef = useRef(getOriginEl);
  getOriginElRef.current = getOriginEl;
  const prevModeRef = useRef(island.mode);

  const [closing, setClosing] = useState(false);

  const [viewport, setViewport] = useState(() =>
    typeof window !== "undefined"
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1360, h: 860 },
  );
  const isMobile = viewport.w < 768;

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
      morphCancelRef.current?.();
      morphCancelRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const prevMode = prevModeRef.current;
    prevModeRef.current = island.mode;

    if (isMobile) {
      morphCancelRef.current?.();
      morphCancelRef.current = null;
      if (closing) setClosing(false);
      return;
    }

    // Opening into floating mode: bloom smoothly from the exact dock trigger icon.
    if (island.mode === "floating" && prevMode !== "floating") {
      setClosing(false);
      morphCancelRef.current?.();
      morphCancelRef.current = null;
      const el = panelRef.current;
      const originRect = getOriginElRef.current?.()?.getBoundingClientRect() ?? null;
      if (el && originRect && originRect.width > 0 && !prefersReducedMotionNow()) {
        morphCancelRef.current = animateSpatialZoom(el, originRect, {
          onDone: () => {
            morphCancelRef.current = null;
          },
        });
      }
      return;
    }

    // Closing from floating mode: retract cleanly back into the originating dock trigger icon.
    if (island.mode === "closed" && prevMode === "floating") {
      const originRect = getOriginElRef.current?.()?.getBoundingClientRect() ?? null;
      if (originRect && originRect.width > 0 && !prefersReducedMotionNow()) {
        setClosing(true);
      } else {
        setClosing(false);
      }
      return;
    }

    // Switching to docked-right immediately cancels any floating close animation.
    if (island.mode === "docked-right") {
      morphCancelRef.current?.();
      morphCancelRef.current = null;
      if (closing) setClosing(false);
    }
  }, [island.mode, isMobile, closing]);

  useLayoutEffect(() => {
    if (!closing || isMobile || island.mode !== "closed") return;
    const el = panelRef.current;
    const originRect = getOriginElRef.current?.()?.getBoundingClientRect() ?? null;
    if (!el || !originRect || originRect.width <= 0 || prefersReducedMotionNow()) {
      setClosing(false);
      return;
    }
    morphCancelRef.current?.();
    morphCancelRef.current = animateSpatialZoom(el, originRect, {
      reverse: true,
      onDone: () => {
        morphCancelRef.current = null;
        setClosing(false);
      },
    });
    return () => {
      morphCancelRef.current?.();
      morphCancelRef.current = null;
    };
  }, [closing, isMobile, island.mode]);

  if (island.mode === "closed" && !closing) return null;

  const isDocked = island.mode === "docked-right";
  const bodyContent = renderBody ? renderBody() : children;

  // Keep floating islands clear of the right-edge ReaderDock AND fully within viewport height.
  const rightDockClearance = 76;
  const clampedHeight = Math.min(island.height, Math.max(280, viewport.h - 80));
  const clampedWidth = Math.min(island.width, Math.max(260, viewport.w - rightDockClearance - 24));
  const maxFloatingX = Math.max(12, viewport.w - clampedWidth - rightDockClearance);
  const maxFloatingY = Math.max(64, viewport.h - clampedHeight - 16);

  // Compute viewport-clamped position once so both rendering and drag start share identical origin.
  const clampedLeft = Math.max(12, Math.min(maxFloatingX, island.x));
  const clampedTop = Math.max(64, Math.min(maxFloatingY, island.y));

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
      const maxX = Math.max(12, window.innerWidth - clampedWidth - rightDockClearance);
      const maxY = Math.max(64, window.innerHeight - clampedHeight - 16);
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
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden v2-docked-island-body">{bodyContent}</div>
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
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{bodyContent}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <section
      ref={panelRef}
      aria-label={title}
      data-glass-container="true"
      data-closing={closing ? "true" : undefined}
      onPointerDown={() => {
        if (!closing) bringToFront(id);
      }}
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        width: `${clampedWidth}px`,
        height: `${clampedHeight}px`,
        zIndex: Math.min(ISLAND_Z_MAX, Math.max(ISLAND_Z_MIN, island.zIndex)),
        pointerEvents: closing ? "none" : undefined,
      }}
      className={getOriginEl ? "v2-island-window" : "v2-island-window v2-spotlight-enter"}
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

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{bodyContent}</div>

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
