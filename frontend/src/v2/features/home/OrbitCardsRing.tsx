import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  pickWatercolorPalette,
  WatercolorWashStrip,
} from "../../components/ui/WatercolorArt";
import { prefersReducedMotion } from "../../lib/motion";

export type OrbitCardSize = "sm" | "md" | "lg";

export type OrbitCardItem = {
  id: string;
  kind: "source" | "note";
  title: string;
  excerpt: string;
  accent: string;
  badge: string;
  fileName?: string;
  readPct?: number;
  size?: OrbitCardSize;
  onClick: () => void;
};

export type OrbitDensity = "hidden" | "compact" | "medium" | "wide";

type OrbitWingSlot = {
  /** -1 = left flank, 1 = right flank */
  side: -1 | 1;
  /** Horizontal position ratio within the wing's safe band [0..1] */
  xFrac: number;
  /** Vertical position ratio within the hero's safe vertical band [0..1] */
  yFrac: number;
  /** Restrained card tilt angle in degrees */
  rot: number;
  /** Modest mouse parallax depth in px */
  depth: number;
  /** Phase offset for serene bilateral orbital drift */
  phaseOffset: number;
  /** Gentle drift amplitude in px */
  swayX: number;
  swayY: number;
  /** Base visual stacking layer */
  zBase: number;
};

type CachedCardMetric = {
  halfW: number;
  halfH: number;
};

type CachedOrbitMetrics = {
  w: number;
  h: number;
  safeLeft: number;
  safeRight: number;
  safeTop: number;
  safeBottom: number;
  cards: CachedCardMetric[];
};

export const ORBIT_SLOT_COUNT = 8;

const COLLISION_GAP = 16;

const COMPACT_SLOTS: readonly OrbitWingSlot[] = [
  { side: -1, xFrac: 0.36, yFrac: 0.08, rot: -3.0, depth: 4, phaseOffset: 0.0, swayX: 5, swayY: 6, zBase: 6 },
  { side: 1, xFrac: 0.64, yFrac: 0.1, rot: 3.2, depth: 4, phaseOffset: 1.5, swayX: 5, swayY: 6, zBase: 7 },
  { side: -1, xFrac: 0.56, yFrac: 0.92, rot: 2.6, depth: 4, phaseOffset: 3.1, swayX: 5, swayY: 6, zBase: 7 },
  { side: 1, xFrac: 0.44, yFrac: 0.9, rot: -2.8, depth: 4, phaseOffset: 4.6, swayX: 5, swayY: 6, zBase: 6 },
];

const MEDIUM_SLOTS: readonly OrbitWingSlot[] = [
  { side: -1, xFrac: 0.78, yFrac: 0.04, rot: -3.0, depth: 5, phaseOffset: 0.2, swayX: 6, swayY: 5, zBase: 6 },
  { side: 1, xFrac: 0.22, yFrac: 0.06, rot: 3.2, depth: 5, phaseOffset: 1.2, swayX: 6, swayY: 5, zBase: 6 },
  { side: -1, xFrac: 0.1, yFrac: 0.5, rot: 2.4, depth: 5, phaseOffset: 2.3, swayX: 6, swayY: 5, zBase: 8 },
  { side: 1, xFrac: 0.9, yFrac: 0.5, rot: -2.6, depth: 5, phaseOffset: 3.4, swayX: 6, swayY: 5, zBase: 8 },
  { side: -1, xFrac: 0.78, yFrac: 0.96, rot: -2.6, depth: 5, phaseOffset: 4.5, swayX: 6, swayY: 5, zBase: 7 },
  { side: 1, xFrac: 0.22, yFrac: 0.94, rot: 2.8, depth: 5, phaseOffset: 5.5, swayX: 6, swayY: 5, zBase: 7 },
];

const WIDE_SLOTS: readonly OrbitWingSlot[] = [
  { side: -1, xFrac: 0.14, yFrac: 0.16, rot: -3.4, depth: 8, phaseOffset: 0.0, swayX: 10, swayY: 8, zBase: 6 },
  { side: 1, xFrac: 0.86, yFrac: 0.14, rot: 3.6, depth: 8, phaseOffset: 0.85, swayX: 10, swayY: 8, zBase: 6 },
  { side: -1, xFrac: 0.8, yFrac: 0.1, rot: 3.0, depth: 7, phaseOffset: 1.75, swayX: 9, swayY: 8, zBase: 8 },
  { side: 1, xFrac: 0.2, yFrac: 0.12, rot: -3.2, depth: 7, phaseOffset: 2.6, swayX: 9, swayY: 8, zBase: 8 },
  { side: -1, xFrac: 0.2, yFrac: 0.84, rot: 2.8, depth: 8, phaseOffset: 3.5, swayX: 10, swayY: 8, zBase: 7 },
  { side: 1, xFrac: 0.8, yFrac: 0.86, rot: -3.0, depth: 8, phaseOffset: 4.35, swayX: 10, swayY: 8, zBase: 7 },
  { side: -1, xFrac: 0.84, yFrac: 0.9, rot: -3.2, depth: 7, phaseOffset: 5.2, swayX: 9, swayY: 8, zBase: 9 },
  { side: 1, xFrac: 0.16, yFrac: 0.88, rot: 3.2, depth: 7, phaseOffset: 5.95, swayX: 9, swayY: 8, zBase: 9 },
];

function resolveOrbitDensity(heroWidth: number): OrbitDensity {
  if (heroWidth < 920) return "hidden";
  if (heroWidth < 1180) return "compact";
  if (heroWidth < 1680) return "medium";
  return "wide";
}

function slotsForDensity(density: OrbitDensity): readonly OrbitWingSlot[] {
  if (density === "compact") return COMPACT_SLOTS;
  if (density === "medium") return MEDIUM_SLOTS;
  if (density === "wide") return WIDE_SLOTS;
  return [];
}

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) * 0.5;
  return Math.min(max, Math.max(min, value));
}

function rotatedHalfExtents(width: number, height: number, deg: number): CachedCardMetric {
  const rad = (Math.abs(deg) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    halfW: (width * cos + height * sin) * 0.5,
    halfH: (width * sin + height * cos) * 0.5,
  };
}

function takeRotatedSlice<T>(items: readonly T[], start: number, count: number): T[] {
  if (items.length === 0 || count <= 0) return [];
  const limit = Math.min(count, items.length);
  const offset = ((start % items.length) + items.length) % items.length;
  const out: T[] = [];
  for (let i = 0; i < limit; i += 1) {
    out.push(items[(offset + i) % items.length]);
  }
  return out;
}

/**
 * Dynamically fill all available Orbit slots (up to `maxSlots`, default 8) from sources and notes.
 * When one bucket is empty (e.g. 50+ imported sources and 0 notes), the other bucket fills all 8 slots.
 * Supports paging via `batchIndex` so users can cycle through large libraries.
 */
export function selectOrbitBatch<T>(
  sourceItems: readonly T[],
  noteItems: readonly T[],
  batchIndex = 0,
  maxSlots = ORBIT_SLOT_COUNT,
): T[] {
  if (maxSlots <= 0) return [];
  const total = sourceItems.length + noteItems.length;
  if (total === 0) return [];

  const preferredNotes = noteItems.length === 0 ? 0 : Math.min(noteItems.length, 3);
  const sourceQuota = Math.min(sourceItems.length, maxSlots - preferredNotes);
  const noteQuota = Math.min(noteItems.length, maxSlots - sourceQuota);

  const pickedSources = takeRotatedSlice(sourceItems, batchIndex * Math.max(sourceQuota, 1), sourceQuota);
  const pickedNotes = takeRotatedSlice(noteItems, batchIndex * Math.max(noteQuota, 1), noteQuota);

  const out: T[] = [];
  const maxLen = Math.max(pickedSources.length, pickedNotes.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < pickedSources.length) out.push(pickedSources[i]);
    if (i < pickedNotes.length) out.push(pickedNotes[i]);
  }
  return out.slice(0, maxSlots);
}

function resolveCardSize(item: OrbitCardItem, idx: number, density: OrbitDensity): OrbitCardSize {
  if (density === "compact") return "sm";
  if (item.size) return item.size;
  if (item.kind === "note") {
    return item.title.length > 30 ? "md" : "sm";
  }
  const score =
    (item.readPct && item.readPct > 0 ? 2 : 0) +
    (item.excerpt.length >= 64 ? 2 : item.excerpt.length >= 26 ? 1 : 0) +
    (item.title.length >= 8 ? 1 : 0);
  if (score >= 4 || (idx % 3 === 0 && score >= 2)) return "lg";
  if (score <= 1) return "sm";
  return "md";
}

function applyCard3DTilt(e: ReactPointerEvent<HTMLButtonElement>) {
  if (prefersReducedMotion()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const px = (e.clientX - rect.left) / rect.width;
  const py = (e.clientY - rect.top) / rect.height;
  const tiltY = ((px - 0.5) * 14).toFixed(2);
  const tiltX = ((0.5 - py) * 14).toFixed(2);
  el.style.setProperty("--tilt-x", `${tiltX}deg`);
  el.style.setProperty("--tilt-y", `${tiltY}deg`);
  el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
  el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
}

function resetCard3DTilt(e: ReactPointerEvent<HTMLButtonElement>) {
  const el = e.currentTarget;
  el.style.setProperty("--tilt-x", "0deg");
  el.style.setProperty("--tilt-y", "0deg");
  el.style.setProperty("--glare-x", "50%");
  el.style.setProperty("--glare-y", "50%");
}

function hashTiltOffset(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (((h >>> 0) % 5) - 2) * 0.55;
}

/**
 * Adaptive bilateral orbital memory ring:
 * - Adapts card count (0 / 4 / 6 / 8) and card proportions strictly to the measured Hero width
 * - Clamps every card inside its left/right wing safe band with deterministic AABB collision repulsion
 * - Caches container, safe-zone, and card dimensions via ResizeObserver for zero layout thrashing
 */
export function OrbitCardsRing({
  items,
  batchKey = 0,
}: {
  items: OrbitCardItem[];
  batchKey?: number;
}) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const anchorRefs = useRef<Array<HTMLDivElement | null>>([]);
  const metricsRef = useRef<CachedOrbitMetrics | null>(null);
  const phaseRef = useRef(0);
  const pausedRef = useRef(false);
  const [density, setDensity] = useState<OrbitDensity>(() => {
    if (typeof window === "undefined") return "hidden";
    return resolveOrbitDensity(Math.max(0, window.innerWidth - 260));
  });

  const activeSlots = useMemo(() => slotsForDensity(density), [density]);
  const visibleItems = useMemo(
    () => (density === "hidden" ? [] : items.slice(0, activeSlots.length)),
    [density, items, activeSlots.length],
  );
  const cardRotations = useMemo(
    () =>
      visibleItems.map((item, idx) => {
        const slot = activeSlots[idx];
        return (slot?.rot ?? 0) + hashTiltOffset(item.id);
      }),
    [visibleItems, activeSlots],
  );

  // Observe Hero container width to switch density cleanly without high-frequency re-renders
  useEffect(() => {
    const container = layerRef.current;
    if (!container) return;

    const syncDensity = () => {
      const next = resolveOrbitDensity(container.clientWidth);
      setDensity((prev) => (prev === next ? prev : next));
    };

    syncDensity();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncDensity);
      ro.observe(container);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", syncDensity);
    return () => window.removeEventListener("resize", syncDensity);
  }, []);

  useEffect(() => {
    const count = visibleItems.length;
    if (count === 0 || density === "hidden") return;

    const container = layerRef.current;
    if (!container) return;
    const safeEl =
      container.parentElement?.querySelector<HTMLElement>('[data-orbit-safe-zone="true"]') ?? null;

    const measureMetrics = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) {
        metricsRef.current = null;
        return;
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      let safeLeft = cx - Math.min(w * 0.27, 300);
      let safeRight = cx + Math.min(w * 0.27, 300);
      let safeTop = cy - Math.min(h * 0.3, 170);
      let safeBottom = cy + Math.min(h * 0.32, 190);

      if (safeEl) {
        const containerRect = container.getBoundingClientRect();
        const sr = safeEl.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) {
          safeLeft = sr.left - containerRect.left;
          safeRight = sr.right - containerRect.left;
          safeTop = sr.top - containerRect.top;
          safeBottom = sr.bottom - containerRect.top;
        }
      }

      const defaultW = density === "compact" ? 142 : density === "medium" ? 146 : 172;
      const defaultH = density === "compact" ? 136 : density === "medium" ? 140 : 176;
      const cards: CachedCardMetric[] = [];
      for (let idx = 0; idx < count; idx += 1) {
        const anchor = anchorRefs.current[idx];
        const cardEl = anchor?.firstElementChild as HTMLElement | null;
        const cw = cardEl?.offsetWidth || anchor?.offsetWidth || defaultW;
        const ch = cardEl?.offsetHeight || anchor?.offsetHeight || defaultH;
        const rotDeg = cardRotations[idx] ?? 0;
        cards.push(rotatedHalfExtents(cw, ch, rotDeg));
      }

      metricsRef.current = {
        w,
        h,
        safeLeft,
        safeRight,
        safeTop,
        safeBottom,
        cards,
      };
    };

    const applyPositions = (phase: number) => {
      const metrics = metricsRef.current;
      if (!metrics || metrics.w <= 0 || metrics.h <= 0) return;

      const { w, h, safeLeft, safeRight, cards } = metrics;
      const parallaxMargin = density === "compact" ? 5 : density === "medium" ? 5 : 9;
      const edgePadX = 16 + parallaxMargin;
      const edgePadTop = 14 + parallaxMargin;
      const edgePadBottom = 22 + parallaxMargin;
      const safePadX = 18 + parallaxMargin;
      const pairGap = COLLISION_GAP + (density === "wide" ? 6 : 2);

      type CardState = {
        idx: number;
        x: number;
        y: number;
        halfW: number;
        halfH: number;
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
        zBase: number;
        visible: boolean;
      };

      const states: CardState[] = [];
      for (let idx = 0; idx < count; idx += 1) {
        const slot = activeSlots[idx];
        const card = cards[idx];
        if (!slot || !card) continue;

        const minX =
          slot.side < 0 ? edgePadX + card.halfW : safeRight + safePadX + card.halfW;
        const maxX =
          slot.side < 0 ? safeLeft - safePadX - card.halfW : w - edgePadX - card.halfW;
        const minY = edgePadTop + card.halfH;
        const maxY = h - edgePadBottom - card.halfH;

        const fitsWing = minX <= maxX && minY <= maxY;
        const baseX = fitsWing ? minX + (maxX - minX) * slot.xFrac : (minX + maxX) * 0.5;
        const baseY = fitsWing ? minY + (maxY - minY) * slot.yFrac : (minY + maxY) * 0.5;

        const t = phase + slot.phaseOffset;
        const driftX = Math.sin(t) * slot.swayX;
        const driftY = Math.cos(t * 0.85 + idx * 0.5) * slot.swayY;

        states.push({
          idx,
          x: clamp(baseX + driftX, minX, maxX),
          y: clamp(baseY + driftY, minY, maxY),
          halfW: card.halfW,
          halfH: card.halfH,
          minX,
          maxX,
          minY,
          maxY,
          zBase: slot.zBase,
          visible: fitsWing,
        });
      }

      // Deterministic 3-pass pairwise AABB collision separation within strict wing bounds
      for (let iter = 0; iter < 3; iter += 1) {
        let moved = false;
        for (let i = 0; i < states.length; i += 1) {
          const a = states[i];
          if (!a.visible) continue;
          for (let j = i + 1; j < states.length; j += 1) {
            const b = states[j];
            if (!b.visible) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const reqX = a.halfW + b.halfW + pairGap;
            const reqY = a.halfH + b.halfH + pairGap;
            const overlapX = reqX - Math.abs(dx);
            const overlapY = reqY - Math.abs(dy);
            if (overlapX > 0 && overlapY > 0) {
              moved = true;
              if (overlapX < overlapY) {
                const dir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
                const push = overlapX * 0.5 + 0.5;
                a.x = clamp(a.x - dir * push, a.minX, a.maxX);
                b.x = clamp(b.x + dir * push, b.minX, b.maxX);
              } else {
                const dir = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
                const push = overlapY * 0.5 + 0.5;
                a.y = clamp(a.y - dir * push, a.minY, a.maxY);
                b.y = clamp(b.y + dir * push, b.minY, b.maxY);
              }
            }
          }
        }
        if (!moved) break;
      }

      // Final safeguard: if an unusually short viewport leaves residual overlap, gracefully hide lower-priority card
      for (let i = 0; i < states.length; i += 1) {
        const a = states[i];
        if (!a.visible) continue;
        for (let j = i + 1; j < states.length; j += 1) {
          const b = states[j];
          if (!b.visible) continue;
          const overlapX = a.halfW + b.halfW + COLLISION_GAP - Math.abs(b.x - a.x);
          const overlapY = a.halfH + b.halfH + COLLISION_GAP - Math.abs(b.y - a.y);
          if (overlapX > 4 && overlapY > 4) {
            b.visible = false;
          }
        }
      }

      for (let i = 0; i < states.length; i += 1) {
        const st = states[i];
        const el = anchorRefs.current[st.idx];
        if (!el) continue;

        const opacity = st.visible ? 1 : 0;
        const scale = st.visible ? 1 : 0.92;
        el.style.setProperty("--ox", `${st.x.toFixed(1)}px`);
        el.style.setProperty("--oy", `${st.y.toFixed(1)}px`);
        el.style.setProperty("--oscale", scale.toFixed(3));
        el.style.setProperty("--oopacity", opacity.toFixed(3));
        el.style.setProperty("--oz", String(st.visible ? st.zBase : 1));
        el.dataset.center = st.visible ? "false" : "true";
      }
    };

    measureMetrics();
    applyPositions(phaseRef.current);

    let ro: ResizeObserver | null = null;
    const handleLayoutChange = () => {
      measureMetrics();
      applyPositions(phaseRef.current);
    };

    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(handleLayoutChange);
      ro.observe(container);
      if (safeEl) ro.observe(safeEl);
      for (let idx = 0; idx < count; idx += 1) {
        const anchor = anchorRefs.current[idx];
        if (anchor) ro.observe(anchor);
      }
    }
    window.addEventListener("resize", handleLayoutChange);

    if (prefersReducedMotion()) {
      return () => {
        ro?.disconnect();
        window.removeEventListener("resize", handleLayoutChange);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();
    // Gentle serene breathing phase (~0.24 rad/s -> ~26s calm bilateral sway cycle)
    const SPEED_RAD_PER_SEC = 0.24;

    const tick = (now: number) => {
      const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (!pausedRef.current && !document.hidden) {
        phaseRef.current = (phaseRef.current + dt * SPEED_RAD_PER_SEC) % (Math.PI * 2);
        applyPositions(phaseRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", handleLayoutChange);
    };
  }, [visibleItems.length, density, batchKey, activeSlots, cardRotations]);

  if (items.length === 0) {
    return (
      <div
        ref={layerRef}
        aria-hidden="true"
        data-density={density}
        className="v2-orbit-layer"
      >
        {density !== "hidden" ? (
          <svg
            viewBox="0 0 1200 480"
            fill="none"
            className="w-full h-full opacity-35 text-[var(--border-strong)]"
          >
            <ellipse cx="600" cy="240" rx="460" ry="180" stroke="currentColor" strokeDasharray="4 10" />
            <ellipse cx="600" cy="240" rx="330" ry="130" stroke="currentColor" strokeDasharray="3 10" opacity="0.6" />
          </svg>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={layerRef}
      aria-label="书桌环绕资料与随记"
      aria-hidden={density === "hidden" ? "true" : undefined}
      data-density={density}
      className="v2-orbit-layer"
    >
      {density !== "hidden" ? (
        <>
          {/* Subtle orbital ring guide curves */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 620"
            fill="none"
            preserveAspectRatio="none"
            className="v2-orbit-track-svg"
          >
            <ellipse
              cx="720"
              cy="310"
              rx="626"
              ry="262"
              stroke="var(--border-strong)"
              strokeDasharray="3 9"
              opacity="0.35"
            />
            <ellipse
              cx="720"
              cy="310"
              rx="542"
              ry="226"
              stroke="var(--border-default)"
              strokeDasharray="2 10"
              opacity="0.45"
            />
          </svg>

          {visibleItems.map((item, idx) => {
            const slot = activeSlots[idx];
            if (!slot) return null;
            const size = resolveCardSize(item, idx, density);
            const rot = `${(cardRotations[idx] ?? slot.rot).toFixed(1)}deg`;
            const anchorStyle = {
              "--depth": `${slot.depth}px`,
              "--rot": rot,
              "--enter-delay": `${idx * 45}ms`,
            } as CSSProperties;

            if (item.kind === "source") {
              const watercolor = pickWatercolorPalette(item.id);
              return (
                <div
                  key={`${batchKey}:${density}:${item.id}`}
                  ref={(el) => {
                    anchorRefs.current[idx] = el;
                  }}
                  style={anchorStyle}
                  className="v2-orbit-anchor"
                  onMouseEnter={() => {
                    pausedRef.current = true;
                  }}
                  onMouseLeave={() => {
                    pausedRef.current = false;
                  }}
                >
                  <button
                    type="button"
                    data-size={size}
                    onClick={item.onClick}
                    onPointerMove={applyCard3DTilt}
                    onPointerLeave={resetCard3DTilt}
                    className="v2-orbit-book v2-tilt-card group"
                  >
                    <div className="v2-orbit-book-wash">
                      <WatercolorWashStrip
                        palette={watercolor}
                        variant={idx % 4}
                        className="v2-wc-strip"
                      />
                      <span className="v2-orbit-pill absolute left-2.5 top-2 inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold tracking-wider uppercase v2-backdrop-blur">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.accent }}
                        />
                        {item.badge}
                      </span>
                      {item.readPct && item.readPct > 0 ? (
                        <span className="v2-orbit-pill absolute right-2.5 top-2 inline-flex items-center h-5 px-1.5 rounded-full text-[11px] font-medium tabular-nums v2-backdrop-blur">
                          {item.readPct >= 95 ? "已读" : `${item.readPct}%`}
                        </span>
                      ) : null}
                    </div>
                    <div className="v2-orbit-book-body">
                      <span className="v2-orbit-title group-hover:text-[var(--accent)] transition-colors">
                        {item.title}
                      </span>
                      <span className="v2-orbit-excerpt">
                        {item.excerpt || item.fileName || "点击展开研读"}
                      </span>
                    </div>
                  </button>
                </div>
              );
            }

            return (
              <div
                key={`${batchKey}:${density}:${item.id}`}
                ref={(el) => {
                  anchorRefs.current[idx] = el;
                }}
                style={anchorStyle}
                className="v2-orbit-anchor"
                onMouseEnter={() => {
                  pausedRef.current = true;
                }}
                onMouseLeave={() => {
                  pausedRef.current = false;
                }}
              >
                <button
                  type="button"
                  data-size={size}
                  onClick={item.onClick}
                  onPointerMove={applyCard3DTilt}
                  onPointerLeave={resetCard3DTilt}
                  className="v2-orbit-note v2-tilt-card group"
                >
                  <p className="v2-orbit-note-title reader-serif group-hover:text-[var(--accent)] transition-colors">
                    “{item.title}”
                  </p>
                  <div className="v2-orbit-meta mt-2 flex items-center gap-1.5 text-[var(--ink-muted)] truncate">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accent }}
                    />
                    <span className="truncate">{item.excerpt || item.badge}</span>
                  </div>
                </button>
              </div>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
