import { useCallback, useLayoutEffect, useRef } from "react";

type Pos = readonly [number, number];

function readPos(el: HTMLElement): Pos {
  const r = el.getBoundingClientRect();
  let x = r.left + (typeof window !== "undefined" ? window.scrollX : 0);
  let y = r.top + (typeof window !== "undefined" ? window.scrollY : 0);
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    x += p.scrollLeft;
    y += p.scrollTop;
  }
  return [x, y];
}

export function prefersReducedMotion(): boolean {
  return (
    (typeof document !== "undefined" && document.documentElement.dataset.reducedMotion === "true") ||
    (typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

export function motionDuration(ms: number): number {
  return prefersReducedMotion() ? 0 : ms;
}

export function scrollIntoViewSafe(
  el: Element | null | undefined,
  options?: Omit<ScrollIntoViewOptions, "behavior">,
): void {
  el?.scrollIntoView?.({ ...options, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

export function useFlipList<T extends HTMLElement>(
  keys: readonly string[],
): (key: string) => (el: T | null) => void {
  const nodesRef = useRef(new Map<string, T>());
  const rectsRef = useRef(new Map<string, Pos>());
  const animationsRef = useRef(new Map<string, Animation>());
  const refsRef = useRef(new Map<string, (el: T | null) => void>());
  const sig = keys.join("\0");

  useLayoutEffect(() => {
    const nodes = nodesRef.current;
    const anims = animationsRef.current;
    const prev = rectsRef.current;
    const vis = new Map<string, Pos>();
    const next = new Map<string, Pos>();

    for (const k of keys) {
      const el = nodes.get(k);
      if (el) (anims.has(k) ? vis : next).set(k, readPos(el));
    }
    for (const a of anims.values()) a.cancel();
    anims.clear();
    for (const k of refsRef.current.keys()) {
      if (!nodes.has(k)) refsRef.current.delete(k);
    }
    for (const k of vis.keys()) {
      const el = nodes.get(k);
      if (el) next.set(k, readPos(el));
    }

    rectsRef.current = next;
    if (prefersReducedMotion()) return;

    for (const [k, cur] of next) {
      const old = prev.get(k);
      const el = nodes.get(k);
      if (!old || !el || typeof el.animate !== "function") continue;
      const mid = vis.get(k);
      const dx = old[0] - cur[0] + (mid ? mid[0] - cur[0] : 0);
      const dy = old[1] - cur[1] + (mid ? mid[1] - cur[1] : 0);
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        const anim = el.animate(
          [{ transform: `translate3d(${dx}px,${dy}px,0)` }, { transform: "translate3d(0,0,0)" }],
          { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        );
        anims.set(k, anim);
        anim.onfinish = anim.oncancel = () => {
          if (anims.get(k) === anim) anims.delete(k);
        };
      }
    }
  }, [sig]);

  useLayoutEffect(
    () => () => {
      for (const a of animationsRef.current.values()) a.cancel();
      animationsRef.current.clear();
    },
    [],
  );

  return useCallback((key: string) => {
    let cb = refsRef.current.get(key);
    if (!cb) {
      cb = (el: T | null) => {
        if (el) nodesRef.current.set(key, el);
        else nodesRef.current.delete(key);
      };
      refsRef.current.set(key, cb);
    }
    return cb;
  }, []);
}
