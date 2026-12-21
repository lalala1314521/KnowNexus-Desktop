import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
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

type OrbitRingNode = {
  /** Base orbital phase in radians (unevenly spaced for natural clusters + overlaps) */
  baseAngle: number;
  /** Radial multiplier so cards form organic inner/outer overlaps rather than a stiff circle */
  radiusScale: number;
  /** Vertical drift offset (% of hero height) for organic asymmetry */
  yJitter: number;
  /** Distinct playful card tilt */
  rot: number;
  /** Parallax depth sensitivity */
  depth: number;
  /** Base visual stacking layer */
  zBase: number;
};

export const ORBIT_SLOT_COUNT = 8;

/**
 * Intentionally asymmetric orbital angles & radial depths so adjacent cards
 * naturally drift closer (creating subtle layered overlaps) and apart as the ring turns.
 */
const ORBIT_NODES: readonly OrbitRingNode[] = [
  { baseAngle: 0.14, radiusScale: 1.02, yJitter: -5.5, rot: 4.8, depth: 18, zBase: 6 },
  { baseAngle: 0.56, radiusScale: 0.85, yJitter: 3.5, rot: -5.4, depth: 24, zBase: 9 },
  { baseAngle: 1.18, radiusScale: 0.96, yJitter: -2.0, rot: 3.2, depth: 14, zBase: 5 },
  { baseAngle: 2.34, radiusScale: 1.04, yJitter: -6.0, rot: -5.8, depth: 20, zBase: 7 },
  { baseAngle: 2.74, radiusScale: 0.84, yJitter: 2.8, rot: 5.2, depth: 25, zBase: 10 },
  { baseAngle: 3.32, radiusScale: 0.98, yJitter: 6.5, rot: -3.6, depth: 15, zBase: 6 },
  { baseAngle: 3.92, radiusScale: 0.87, yJitter: -3.5, rot: 4.2, depth: 22, zBase: 8 },
  { baseAngle: 5.72, radiusScale: 0.92, yJitter: 5.0, rot: -4.4, depth: 17, zBase: 7 },
];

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

function resolveCardSize(item: OrbitCardItem, idx: number): OrbitCardSize {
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
  return (((h >>> 0) % 7) - 3) * 0.85;
}

/**
 * Organic elliptical orbital memory ring:
 * - Cards glide smoothly along a wide planetary ring around the hero search center
 * - Natural radial staggering creates playful partial overlaps & separation
 * - Card dimensions adapt dynamically to content richness and reading engagement
 * - Prominent editorial titles remain crisp and legible on wide 27-inch monitors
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
  const phaseRef = useRef(0);
  const pausedRef = useRef(false);
  const visibleItems = items.slice(0, ORBIT_NODES.length);

  useEffect(() => {
    const count = visibleItems.length;
    if (count === 0) return;

    const reduced = prefersReducedMotion();
    const applyPositions = (phase: number) => {
      const container = layerRef.current;
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;

      // Wide elliptical perimeter ring framing the central hero stack
      // (title + search capsule + quick actions + resume reading/ask card)
      const rx = w * 0.445;
      const ry = h * 0.43;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Measure the actual central hero/resume container so orbiting cards never
      // overlap or clip behind the title, search capsule, actions, or 「继续研读」 card.
      const containerRect = container.getBoundingClientRect();
      const safeEl = container.parentElement?.querySelector<HTMLElement>(
        '[data-orbit-safe-zone="true"]',
      );
      let safeLeft = cx - Math.min(w * 0.25, 290);
      let safeRight = cx + Math.min(w * 0.25, 290);
      let safeTop = cy - Math.min(h * 0.28, 165);
      let safeBottom = cy + Math.min(h * 0.3, 185);
      if (safeEl) {
        const sr = safeEl.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) {
          safeLeft = sr.left - containerRect.left;
          safeRight = sr.right - containerRect.left;
          safeTop = sr.top - containerRect.top;
          safeBottom = sr.bottom - containerRect.top;
        }
      }
      const safeCenterX = (safeLeft + safeRight) * 0.5;
      const safeCenterY = (safeTop + safeBottom) * 0.5;

      for (let idx = 0; idx < count; idx += 1) {
        const el = anchorRefs.current[idx];
        const node = ORBIT_NODES[idx];
        if (!el || !node) continue;

        const theta = node.baseAngle + phase;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Gentle orbital breathing creates subtle convergence/overlap and separation
        const radialBreath = node.radiusScale + Math.sin(theta * 2 + idx) * 0.045;
        let x = cx + cosT * rx * radialBreath;
        let y = cy + sinT * ry * (0.95 + Math.cos(theta) * 0.05) + (node.yJitter / 100) * h;

        // Account for actual card dimensions + ~6deg tilt margin + breathing gap
        const cardHalfW = Math.max(82, ((el.offsetWidth || 176) * 0.54));
        const cardHalfH = Math.max(88, ((el.offsetHeight || 186) * 0.54));
        const pad = 18;
        const exLeft = safeLeft - cardHalfW - pad;
        const exRight = safeRight + cardHalfW + pad;
        const exTop = safeTop - cardHalfH - pad;
        const exBottom = safeBottom + cardHalfH + pad;

        const minX = Math.min(w * 0.5, Math.max(64, cardHalfW * 0.65));
        const maxX = Math.max(w * 0.5, w - Math.max(64, cardHalfW * 0.65));
        const minY = Math.min(h * 0.5, 42);
        const maxY = Math.max(h * 0.5, h - 42);

        x = Math.min(maxX, Math.max(minX, x));
        y = Math.min(maxY, Math.max(minY, y));

        let hiddenBehindCenter = false;
        if (x > exLeft && x < exRight && y > exTop && y < exBottom) {
          const candidates: Array<{ nx: number; ny: number; dist: number }> = [];
          if (exLeft >= minX) {
            candidates.push({ nx: exLeft, ny: y, dist: Math.abs(x - exLeft) });
          }
          if (exRight <= maxX) {
            candidates.push({ nx: exRight, ny: y, dist: Math.abs(exRight - x) });
          }
          if (exTop >= minY) {
            candidates.push({ nx: x, ny: exTop, dist: Math.abs(y - exTop) });
          }
          if (exBottom <= maxY) {
            candidates.push({ nx: x, ny: exBottom, dist: Math.abs(exBottom - y) });
          }
          if (candidates.length > 0) {
            candidates.sort((a, b) => a.dist - b.dist);
            x = candidates[0].nx;
            y = candidates[0].ny;
          } else {
            // Viewport too narrow to clear the safe box without clipping; push out horizontally & fade
            x = x < safeCenterX ? minX : maxX;
            y = y < safeCenterY ? minY : maxY;
            hiddenBehindCenter = true;
          }
        }

        // Cards crossing near the central vertical axis gently recede in visual weight
        const flankFactor = Math.abs(cosT);
        const nearCenterAxis = hiddenBehindCenter || Math.abs(x - safeCenterX) < (safeRight - safeLeft) * 0.5 + cardHalfW * 0.6;
        const depthScale = 0.86 + flankFactor * 0.15;
        const depthOpacity = hiddenBehindCenter
          ? 0
          : nearCenterAxis
            ? Math.min(0.42, 0.2 + flankFactor * 0.8)
            : Math.min(1, 0.74 + flankFactor * 0.26);
        const zLayer = nearCenterAxis ? 1 : node.zBase + Math.round(sinT * 3);

        el.style.setProperty("--ox", `${x.toFixed(1)}px`);
        el.style.setProperty("--oy", `${y.toFixed(1)}px`);
        el.style.setProperty("--oscale", depthScale.toFixed(3));
        el.style.setProperty("--oopacity", depthOpacity.toFixed(3));
        el.style.setProperty("--oz", String(zLayer));
        el.dataset.center = nearCenterAxis ? "true" : "false";
      }
    };

    applyPositions(phaseRef.current);
    if (reduced) {
      const onResize = () => applyPositions(phaseRef.current);
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    let rafId = 0;
    let lastTs = performance.now();
    // Serene ~0.048 rad/s orbital drift (~2 minutes per full revolution — calm & readable)
    const SPEED_RAD_PER_SEC = 0.048;

    const tick = (now: number) => {
      const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (!pausedRef.current && !document.hidden) {
        phaseRef.current = (phaseRef.current + dt * SPEED_RAD_PER_SEC) % (Math.PI * 2);
        applyPositions(phaseRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onResize = () => applyPositions(phaseRef.current);
    window.addEventListener("resize", onResize);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [visibleItems.length, batchKey]);

  if (visibleItems.length === 0) {
    return (
      <div aria-hidden="true" className="v2-orbit-layer hidden lg:block">
        <svg
          viewBox="0 0 1200 480"
          fill="none"
          className="w-full h-full opacity-35 text-[var(--border-strong)]"
        >
          <ellipse cx="600" cy="240" rx="460" ry="180" stroke="currentColor" strokeDasharray="4 10" />
          <ellipse cx="600" cy="240" rx="330" ry="130" stroke="currentColor" strokeDasharray="3 10" opacity="0.6" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={layerRef}
      aria-label="书桌环绕资料与随记"
      className="v2-orbit-layer v2-orbit-layer-xl"
    >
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
        const node = ORBIT_NODES[idx];
        const size = resolveCardSize(item, idx);
        const rot = `${(node.rot + hashTiltOffset(item.id)).toFixed(1)}deg`;
        const anchorStyle = {
          "--depth": `${node.depth}px`,
          "--rot": rot,
          "--enter-delay": `${idx * 45}ms`,
        } as CSSProperties;

        if (item.kind === "source") {
          const watercolor = pickWatercolorPalette(item.id);
          return (
            <div
              key={`${batchKey}:${item.id}`}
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
                  <span className="v2-orbit-pill absolute left-3 top-2.5 inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold tracking-wider uppercase v2-backdrop-blur">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accent }}
                    />
                    {item.badge}
                  </span>
                  {item.readPct && item.readPct > 0 ? (
                    <span className="v2-orbit-pill absolute right-3 top-2.5 inline-flex items-center h-5 px-1.5 rounded-full text-[11px] font-medium tabular-nums v2-backdrop-blur">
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
            key={`${batchKey}:${item.id}`}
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
              <div className="v2-orbit-meta mt-2.5 flex items-center gap-1.5 text-[var(--ink-muted)] truncate">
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
    </div>
  );
}
