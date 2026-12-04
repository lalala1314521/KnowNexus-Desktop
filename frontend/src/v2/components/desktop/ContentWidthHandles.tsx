import {
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  computeOutwardDragWidth,
  resolveContentColumnWidth,
  type ContentWidthOptions,
} from "../../lib/contentWidthUtils";
import "../../styles/content-width-handles.css";

const WHEEL_DELTA_LINE = 1;
const WHEEL_DELTA_PAGE = 2;
const FALLBACK_WHEEL_LINE_PX = 16;

function readWidthPref(storageKey: string): number | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeWidthPref(storageKey: string, value: number): void {
  try {
    window.localStorage.setItem(storageKey, String(Math.round(value)));
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

function clearWidthPref(storageKey: string): void {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage failures in restricted environments.
  }
}

const WIDTH_SYNC_EVENT = "kn-content-width-sync";

/** Programmatically update or clear a persisted content-width key and notify live handles. */
export function setStoredContentWidth(storageKey: string, width: number | null): void {
  if (width === null) clearWidthPref(storageKey);
  else writeWidthPref(storageKey, width);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(WIDTH_SYNC_EVENT, { detail: { storageKey } }));
  }
}

function resolveWheelDeltaY(event: ReactWheelEvent, scrollport: HTMLElement): number {
  if (event.deltaMode === WHEEL_DELTA_LINE) {
    const lh = Number.parseFloat(window.getComputedStyle(scrollport).lineHeight);
    return event.deltaY * (Number.isFinite(lh) ? lh : FALLBACK_WHEEL_LINE_PX);
  }
  if (event.deltaMode === WHEEL_DELTA_PAGE) {
    return event.deltaY * scrollport.clientHeight;
  }
  return event.deltaY;
}

function WidthDragStrip({
  side,
  stripRef,
  handleGap,
  safeEdge,
  onStart,
  onDrag,
  onCommit,
  onReset,
  onEnd,
  getScrollport,
}: {
  side: "left" | "right";
  stripRef?: RefObject<HTMLDivElement | null>;
  handleGap: number;
  safeEdge: number;
  onStart: () => number;
  onDrag: (width: number) => void;
  onCommit: (width: number) => void;
  onReset: () => void;
  onEnd: () => void;
  getScrollport: () => HTMLElement | null;
}) {
  const draggingRef = useRef(false);
  const baseWidthRef = useRef(0);
  const originXRef = useRef(0);
  const latestXRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const callbacksRef = useRef({ onStart, onDrag, onCommit, onReset, onEnd, getScrollport, side });
  callbacksRef.current = { onStart, onDrag, onCommit, onReset, onEnd, getScrollport, side };

  const cancelFrame = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const currentDragWidth = () =>
    computeOutwardDragWidth(
      callbacksRef.current.side,
      baseWidthRef.current,
      originXRef.current,
      latestXRef.current,
    );

  const syncPointerY = (target: HTMLDivElement, clientY: number) => {
    const rect = target.getBoundingClientRect();
    target.style.setProperty("--kn-width-handle-y", `${Math.round(clientY - rect.top)}px`);
  };

  const handlePointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    syncPointerY(target, event.clientY);
    originXRef.current = event.clientX;
    latestXRef.current = event.clientX;
    baseWidthRef.current = callbacksRef.current.onStart();
    draggingRef.current = true;
    target.setAttribute("data-dragging", "true");
  }, []);

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    syncPointerY(target, event.clientY);
    if (!draggingRef.current) return;
    if (!target.hasPointerCapture(event.pointerId)) return;
    latestXRef.current = event.clientX;
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        callbacksRef.current.onDrag(currentDragWidth());
      });
    }
  }, []);

  const handlePointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const target = event.currentTarget;
    if (!target.hasPointerCapture(event.pointerId)) return;
    draggingRef.current = false;
    target.removeAttribute("data-dragging");
    target.releasePointerCapture(event.pointerId);
    cancelFrame();
    latestXRef.current = event.clientX;
    // A press without horizontal drag must not overwrite a wider saved width with a narrow clamped width.
    if (latestXRef.current !== originXRef.current) {
      callbacksRef.current.onCommit(currentDragWidth());
    }
    callbacksRef.current.onEnd();
  }, []);

  const handlePointerCancel = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    event.currentTarget.removeAttribute("data-dragging");
    cancelFrame();
    callbacksRef.current.onEnd();
  }, []);

  const handleDoubleClick = useCallback(() => {
    callbacksRef.current.onReset();
  }, []);

  const handleWheel = useCallback((event: ReactWheelEvent<HTMLDivElement>) => {
    const scrollport = callbacksRef.current.getScrollport();
    if (!scrollport) return;
    const dy = resolveWheelDeltaY(event, scrollport);
    if (dy !== 0) {
      scrollport.scrollTop += dy;
    }
  }, []);

  const stripStyle = {
    "--kn-handle-gap": `${handleGap}px`,
    "--kn-handle-safe-edge": `${safeEdge}px`,
  } as CSSProperties;

  return (
    <div
      ref={stripRef}
      role="separator"
      aria-orientation="vertical"
      aria-label={side === "left" ? "拖动调整内容区左边界宽度" : "拖动调整内容区右边界宽度"}
      title="拖动调整显示区宽度，双击恢复默认"
      className="kn-width-handle"
      data-side={side}
      style={stripStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onDoubleClick={handleDoubleClick}
      onWheel={handleWheel}
    />
  );
}

/**
 * Symmetric left/right edge drag handles for centered reading/writing/chat columns.
 * Publishes live `--kn-content-width` and `--kn-column-width` CSS custom properties on
 * the host container so sibling blocks (e.g., AI response list + bottom composer)
 * stay pixel-locked during resize without React re-renders.
 */
export function ContentWidthHandles({
  containerRef,
  scrollportRef,
  storageKey,
  disabled = false,
  minWidth = 560,
  edgeBudget = 96,
  defaultMin = 680,
  defaultMax = 920,
  defaultRatio = 0.64,
  handleGap = 20,
  safeEdge = 16,
}: {
  containerRef: RefObject<HTMLElement | null>;
  scrollportRef?: RefObject<HTMLElement | null>;
  storageKey: string;
  disabled?: boolean;
  handleGap?: number;
  safeEdge?: number;
} & ContentWidthOptions) {
  const leftStripRef = useRef<HTMLDivElement>(null);
  const lastHostRef = useRef<HTMLElement | null>(null);
  const optionsRef = useRef<ContentWidthOptions>({
    minWidth,
    edgeBudget,
    defaultMin,
    defaultMax,
    defaultRatio,
  });
  optionsRef.current = { minWidth, edgeBudget, defaultMin, defaultMax, defaultRatio };

  // Child layout effects run before parent ref attachment on mount, so fall back to
  // the rendered drag strip's parentElement to ensure persisted width applies before first paint.
  const resolveHost = useCallback((): HTMLElement | null => {
    const el = containerRef.current ?? leftStripRef.current?.parentElement ?? null;
    if (el) lastHostRef.current = el;
    return el;
  }, [containerRef]);

  const publishWidth = useCallback(
    (el: HTMLElement, explicitWidth?: number) => {
      const columnWidth = el.offsetWidth;
      el.style.setProperty("--kn-column-width", `${columnWidth}px`);
      const pref = explicitWidth !== undefined ? explicitWidth : readWidthPref(storageKey);
      const resolved = resolveContentColumnWidth(columnWidth, pref, optionsRef.current);
      el.style.setProperty("--kn-content-width", `${resolved}px`);
    },
    [storageKey],
  );

  useLayoutEffect(() => {
    if (disabled) {
      const target = containerRef.current ?? lastHostRef.current;
      if (target) {
        target.style.removeProperty("--kn-content-width");
        target.style.removeProperty("--kn-column-width");
      }
      return;
    }

    const el = resolveHost();
    if (!el) return;

    const sync = () => publishWidth(el);
    sync();

    const onExternalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ storageKey?: string }>).detail;
      if (!detail?.storageKey || detail.storageKey === storageKey) {
        publishWidth(el);
      }
    };
    window.addEventListener(WIDTH_SYNC_EVENT, onExternalSync);

    if (typeof ResizeObserver === "undefined") {
      return () => {
        window.removeEventListener(WIDTH_SYNC_EVENT, onExternalSync);
      };
    }
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      window.removeEventListener(WIDTH_SYNC_EVENT, onExternalSync);
      observer.disconnect();
    };
  }, [containerRef, disabled, publishWidth, resolveHost, storageKey]);

  const onStart = useCallback(() => {
    const el = resolveHost();
    if (!el) return optionsRef.current.defaultMin ?? 680;
    return resolveContentColumnWidth(el.offsetWidth, readWidthPref(storageKey), optionsRef.current);
  }, [resolveHost, storageKey]);

  const onDrag = useCallback(
    (width: number) => {
      const el = resolveHost();
      if (!el) return;
      publishWidth(el, width);
    },
    [resolveHost, publishWidth],
  );

  const onCommit = useCallback(
    (width: number) => {
      const el = resolveHost();
      if (!el) return;
      const clamped = resolveContentColumnWidth(el.offsetWidth, width, optionsRef.current);
      writeWidthPref(storageKey, clamped);
    },
    [resolveHost, storageKey],
  );

  const onReset = useCallback(() => {
    clearWidthPref(storageKey);
    const el = resolveHost();
    if (el) publishWidth(el);
  }, [resolveHost, publishWidth, storageKey]);

  const onEnd = useCallback(() => {
    const el = resolveHost();
    if (el) publishWidth(el);
  }, [resolveHost, publishWidth]);

  const getScrollport = useCallback(() => {
    if (scrollportRef?.current) return scrollportRef.current;
    return resolveHost()?.querySelector<HTMLElement>('[data-width-scrollport="true"]') ?? null;
  }, [resolveHost, scrollportRef]);

  if (disabled) return null;

  return (
    <>
      <WidthDragStrip
        side="left"
        stripRef={leftStripRef}
        handleGap={handleGap}
        safeEdge={safeEdge}
        onStart={onStart}
        onDrag={onDrag}
        onCommit={onCommit}
        onReset={onReset}
        onEnd={onEnd}
        getScrollport={getScrollport}
      />
      <WidthDragStrip
        side="right"
        handleGap={handleGap}
        safeEdge={safeEdge}
        onStart={onStart}
        onDrag={onDrag}
        onCommit={onCommit}
        onReset={onReset}
        onEnd={onEnd}
        getScrollport={getScrollport}
      />
    </>
  );
}
