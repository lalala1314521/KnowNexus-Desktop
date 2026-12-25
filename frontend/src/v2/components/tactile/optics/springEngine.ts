/**
 * KnowNexus × Apple WWDC25 Liquid Glass — Core Spring Physics & FLIP Engine
 * - 4-substep damped harmonic springs (100% interruptible velocity handoff)
 * - Shared-element spatial zoom morph & origin-anchored capsule morph
 * - Pointer-tracked specular highlight & elastic glass pull helpers
 */

export type SpringPreset = {
  readonly stiffness: number;
  readonly damping: number;
  readonly eps?: number;
};

export type SpringAxis = {
  x: number;
  v: number;
};

export const SPRINGS = {
  // Critically-damped / lightly underdamped physical springs (zeta ~0.86..0.95): crisp settle, zero rubbery wobble.
  capsule: { stiffness: 420, damping: 37, eps: 0.015 },
  capsuleDrag: { stiffness: 760, damping: 51, eps: 0.015 },
  liquidPress: { stiffness: 520, damping: 40, eps: 0.003 },
  liquidBridge: { stiffness: 360, damping: 34, eps: 0.012 },
  dragFollow: { stiffness: 680, damping: 48, eps: 0.012 },
  spatialZoom: { stiffness: 460, damping: 39, eps: 0.008 },
  sidebar: { stiffness: 420, damping: 37, eps: 0.015 },
  tilt: { stiffness: 280, damping: 29, eps: 0.005 },
  glint: { stiffness: 240, damping: 27, eps: 0.004 },
  sealImpact: { stiffness: 520, damping: 30, eps: 0.003 },
  magnet: { stiffness: 360, damping: 34, eps: 0.01 },
  teardropOpen: { stiffness: 310, damping: 32, eps: 0.002 },
  teardropClose: { stiffness: 400, damping: 37, eps: 0.002 },
  subOpen: { stiffness: 340, damping: 33, eps: 0.004 },
  subClose: { stiffness: 460, damping: 41, eps: 0.004 },
} as const satisfies Record<string, SpringPreset>;

export function axis(initial = 0): SpringAxis {
  return { x: initial, v: 0 };
}

export function snap(a: SpringAxis, target: number): void {
  a.x = target;
  a.v = 0;
}

export function stepSpring(
  a: SpringAxis,
  target: number,
  preset: SpringPreset,
  dt: number,
): boolean {
  const safeDt = Math.min(0.045, Math.max(0.001, dt));
  const sub = safeDt / 4;
  const k = preset.stiffness;
  const c = preset.damping;
  const eps = preset.eps ?? 0.006;
  for (let i = 0; i < 4; i += 1) {
    const acc = (target - a.x) * k - a.v * c;
    a.v += acc * sub;
    a.x += a.v * sub;
  }
  if (Math.abs(target - a.x) + Math.abs(a.v) * 0.045 < eps) {
    a.x = target;
    a.v = 0;
    return false;
  }
  return true;
}

export function prefersReducedMotionNow(): boolean {
  if (typeof document !== "undefined" && document.documentElement.getAttribute("data-reduced-motion") === "true") {
    return true;
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return false;
}

/**
 * Shared-element spatial zoom morph (Apple Zoom Navigation Transition).
 * Expands `destEl` seamlessly from `originRect` to its natural rect, or reverses.
 */
export function animateSpatialZoom(
  destEl: HTMLElement | null,
  originRect: DOMRect | null,
  options: { reverse?: boolean; onDone?: () => void } = {},
): () => void {
  const { reverse = false, onDone } = options;
  if (!destEl || !originRect || prefersReducedMotionNow()) {
    onDone?.();
    return () => {};
  }
  const target = destEl.getBoundingClientRect();
  if (target.width <= 0 || target.height <= 0) {
    onDone?.();
    return () => {};
  }

  const dx0 = originRect.left + originRect.width / 2 - (target.left + target.width / 2);
  const dy0 = originRect.top + originRect.height / 2 - (target.top + target.height / 2);
  const sx0 = Math.max(0.16, Math.min(1.15, originRect.width / target.width));
  const sy0 = Math.max(0.16, Math.min(1.15, originRect.height / target.height));

  const p = axis(reverse ? 1 : 0);
  const goal = reverse ? 0 : 1;
  let rafId = 0;
  let last = performance.now();
  let stopped = false;

  destEl.style.willChange = "transform, opacity, border-radius, filter";
  destEl.style.transformOrigin = "center center";

  const apply = (val: number) => {
    const clamped = Math.max(-0.04, Math.min(1.04, val));
    const inv = Math.max(0, 1 - clamped);
    const tx = dx0 * (1 - clamped);
    const ty = dy0 * (1 - clamped);
    const sx = sx0 + (1 - sx0) * clamped;
    const sy = sy0 + (1 - sy0) * clamped;
    const radius = Math.max(18, Math.round(22 + 20 * inv));
    const blurPx = inv > 0.08 ? Math.min(4.5, inv * 5.2) : 0;
    const op = reverse
      ? Math.max(0, Math.min(1, clamped * 1.35))
      : Math.max(0, Math.min(1, 0.16 + clamped * 0.92));
    destEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    destEl.style.borderRadius = `${radius}px`;
    destEl.style.opacity = op.toFixed(3);
    destEl.style.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(2)}px)` : "";
  };

  apply(p.x);

  const tick = (now: number) => {
    if (stopped) return;
    const dt = (now - last) / 1000;
    last = now;
    const active = stepSpring(p, goal, SPRINGS.spatialZoom, dt);
    if (active) {
      apply(p.x);
      rafId = window.requestAnimationFrame(tick);
    } else {
      if (!reverse) {
        destEl.style.transform = "";
        destEl.style.borderRadius = "";
        destEl.style.opacity = "";
        destEl.style.filter = "";
        destEl.style.willChange = "";
        destEl.style.transformOrigin = "";
      }
      onDone?.();
    }
  };

  rafId = window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    destEl.style.transform = "";
    destEl.style.borderRadius = "";
    destEl.style.opacity = "";
    destEl.style.filter = "";
    destEl.style.willChange = "";
    destEl.style.transformOrigin = "";
  };
}

/**
 * Morph a floating Liquid Glass popover directly out of a trigger rect.
 */
export function animateCapsuleMorph(
  panelEl: HTMLElement | null,
  triggerEl: HTMLElement | null,
  options: { reverse?: boolean; onDone?: () => void } = {},
): () => void {
  const { reverse = false, onDone } = options;
  if (!panelEl || !triggerEl || prefersReducedMotionNow()) {
    onDone?.();
    return () => {};
  }
  const tr = triggerEl.getBoundingClientRect();
  const pr = panelEl.getBoundingClientRect();
  if (pr.width <= 0 || pr.height <= 0) {
    onDone?.();
    return () => {};
  }

  const ox = Math.max(0, Math.min(pr.width, tr.left + tr.width / 2 - pr.left));
  const oy = Math.max(0, Math.min(pr.height, tr.top + tr.height / 2 - pr.top));
  const sx0 = Math.max(0.28, Math.min(0.92, tr.width / pr.width));
  const sy0 = Math.max(0.22, Math.min(0.85, tr.height / pr.height));

  const p = axis(reverse ? 1 : 0);
  const goal = reverse ? 0 : 1;
  let rafId = 0;
  let last = performance.now();
  let stopped = false;

  panelEl.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
  panelEl.style.willChange = "transform, opacity, filter";

  const apply = (val: number) => {
    const c = Math.max(-0.04, Math.min(1.06, val));
    const sx = sx0 + (1 - sx0) * c;
    const sy = sy0 + (1 - sy0) * c;
    const blur = Math.max(0, (1 - c) * 6);
    panelEl.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    panelEl.style.opacity = Math.max(0, Math.min(1, c * 1.35)).toFixed(3);
    panelEl.style.filter = blur > 0.2 ? `blur(${blur.toFixed(2)}px)` : "";
  };

  apply(p.x);

  const tick = (now: number) => {
    if (stopped) return;
    const dt = (now - last) / 1000;
    last = now;
    const active = stepSpring(p, goal, reverse ? SPRINGS.capsuleDrag : SPRINGS.capsule, dt);
    if (active) {
      apply(p.x);
      rafId = window.requestAnimationFrame(tick);
    } else {
      if (!reverse) {
        panelEl.style.transform = "";
        panelEl.style.opacity = "";
        panelEl.style.filter = "";
        panelEl.style.willChange = "";
      }
      onDone?.();
    }
  };

  rafId = window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    panelEl.style.transform = "";
    panelEl.style.opacity = "";
    panelEl.style.filter = "";
    panelEl.style.willChange = "";
  };
}

/**
 * Bind smooth pointer-tracked specular sheen (`--gx`, `--gy`) on any glass surface.
 */
export function attachSpecularHighlight(el: HTMLElement | null): () => void {
  if (!el) return () => {};
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    el.style.setProperty("--gx", `${x.toFixed(1)}%`);
    el.style.setProperty("--gy", `${y.toFixed(1)}%`);
  };
  const onLeave = () => {
    el.style.removeProperty("--gx");
    el.style.removeProperty("--gy");
  };
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  return () => {
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    onLeave();
  };
}

/**
 * Elastic liquid pointer-pull + velocity spring settle with specular glint tracking.
 */
export function attachElasticGlass(
  el: HTMLElement | null,
  options: { strength?: number; maxScale?: number; enabled?: boolean } = {},
): () => void {
  const { strength = 4.2, maxScale = 1.045, enabled = true } = options;
  if (!el || !enabled) return () => {};

  const ox = axis(0);
  const oy = axis(0);
  const sc = axis(1);
  let tx = 0;
  let ty = 0;
  let ts = 1;
  let rafId = 0;
  let last = 0;

  const tick = (now: number) => {
    rafId = 0;
    if (prefersReducedMotionNow()) {
      el.style.translate = "";
      el.style.scale = "";
      return;
    }
    const dt = last ? Math.min(0.045, Math.max(0.001, (now - last) / 1000)) : 0.016;
    last = now;
    let more = stepSpring(ox, tx, SPRINGS.capsule, dt);
    more = stepSpring(oy, ty, SPRINGS.capsule, dt) || more;
    more = stepSpring(sc, ts, SPRINGS.liquidPress, dt) || more;
    el.style.translate = `${ox.x.toFixed(2)}px ${oy.x.toFixed(2)}px`;
    el.style.scale = sc.x.toFixed(4);
    if (more) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      last = 0;
      if (Math.abs(tx) + Math.abs(ty) < 0.01 && Math.abs(ts - 1) < 0.001) {
        el.style.translate = "";
        el.style.scale = "";
      }
    }
  };

  const kick = () => {
    if (!rafId && !prefersReducedMotionNow()) {
      last = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = (e.clientX - (r.left + r.width * 0.5)) / (r.width * 0.5);
    const ny = (e.clientY - (r.top + r.height * 0.5)) / (r.height * 0.5);
    tx = Math.max(-1, Math.min(1, nx)) * strength;
    ty = Math.max(-1, Math.min(1, ny)) * strength;
    ts = maxScale;
    el.style.setProperty("--gx", `${((nx * 0.5 + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${((ny * 0.5 + 0.5) * 100).toFixed(1)}%`);
    kick();
  };

  const onDown = () => {
    ts = 0.94;
    kick();
  };

  const onUp = () => {
    ts = maxScale;
    kick();
  };

  const onLeave = () => {
    tx = 0;
    ty = 0;
    ts = 1;
    el.style.removeProperty("--gx");
    el.style.removeProperty("--gy");
    kick();
  };

  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointerleave", onLeave);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointerleave", onLeave);
    el.style.translate = "";
    el.style.scale = "";
    el.style.removeProperty("--gx");
    el.style.removeProperty("--gy");
  };
}
