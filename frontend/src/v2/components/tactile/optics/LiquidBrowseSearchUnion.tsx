import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { cn } from "../../../lib/cn";
import { useUiStore } from "../../../stores/uiStore";
import { bound, createSdfOpticalEngine } from "./liquidOpticsEngine";
import { axis, SPRINGS, stepSpring } from "./springEngine";
import "./liquid-optics-v2.css";

export type UnionNavItem = {
  readonly id: string;
  readonly label: string;
};

export type LiquidBrowseSearchUnionProps = {
  items: readonly UnionNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onSearchSubmit: (query: string) => void;
  placeholder?: string;
  defaultSearching?: boolean;
  className?: string;
};

/**
 * Semantic Browse <-> Search/AI Liquid Glass 2D SDF Union:
 * At rest shows a clean navigation capsule paired with a search orb.
 * Clicking search fuses both shapes smoothly via SDF smooth-min bridge into
 * a back orb + expanded search/AI input bar.
 */
export function LiquidBrowseSearchUnion({
  items,
  activeId,
  onSelect,
  onSearchSubmit,
  placeholder = "搜索全库资料，或向 AI 伴读提问…",
  defaultSearching = false,
  className,
}: LiquidBrowseSearchUnionProps) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-union-${rawId}`;
  const [searching, setSearching] = useState(defaultSearching);
  const [draft, setDraft] = useState("");

  const stageRef = useRef<HTMLDivElement | null>(null);
  const leftRef = useRef<HTMLDivElement | null>(null);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setSearchGoalRef = useRef<((next: boolean) => void) | null>(null);
  const invalidateRef = useRef<(() => void) | null>(null);

  const STAGE_W = 440;
  const H = 52;

  useEffect(() => {
    const stage = stageRef.current;
    const leftBox = leftRef.current;
    const rightBox = rightRef.current;
    const navItems = navRef.current;
    const backBtn = backRef.current;
    const searchOrb = orbRef.current;
    const searchForm = formRef.current;
    if (!stage || !leftBox || !rightBox || !navItems || !backBtn || !searchOrb || !searchForm) return;

    const engine = createSdfOpticalEngine(stage, filterId, {
      maxPitch: 1.75,
      motionPitch: 1.25,
      uvMotionScale: 0.72,
      uvSettleScale: 0.94,
    });
    if (!engine) return;

    let searchingGoal = defaultSearching;
    const lW = axis(defaultSearching ? 52 : 260);
    const rW = axis(defaultSearching ? 316 : 52);
    const gapA = axis(defaultSearching ? 14 : 18);
    const phase = axis(defaultSearching ? 1 : 0);
    const glint = axis(defaultSearching ? 0.35 : -0.2);
    let rafId = 0;
    let lastTime = 0;
    let disposed = false;

    const draw = () => {
      const p = bound(phase.x, 0, 1);
      const total = lW.x + gapA.x + rW.x;
      const startX = (STAGE_W - total) * 0.5;
      const lx = startX + lW.x * 0.5;
      const kiss = Math.sin(p * Math.PI);
      const liveGap = gapA.x - kiss * 16;
      const rxLive = startX + lW.x + liveGap + rW.x * 0.5;

      leftBox.style.width = `${lW.x.toFixed(1)}px`;
      leftBox.style.transform = `translate3d(${(lx - lW.x * 0.5).toFixed(1)}px, 0, 0)`;
      rightBox.style.width = `${rW.x.toFixed(1)}px`;
      rightBox.style.transform = `translate3d(${(rxLive - rW.x * 0.5).toFixed(1)}px, 0, 0)`;

      navItems.style.opacity = bound(1 - p * 2.2, 0, 1).toFixed(3);
      navItems.style.pointerEvents = p > 0.35 ? "none" : "auto";
      backBtn.style.opacity = bound((p - 0.35) * 1.8, 0, 1).toFixed(3);
      backBtn.style.pointerEvents = p > 0.5 ? "auto" : "none";

      searchOrb.style.opacity = bound(1 - p * 2.4, 0, 1).toFixed(3);
      searchOrb.style.pointerEvents = p > 0.3 ? "none" : "auto";
      searchForm.style.opacity = bound((p - 0.32) * 1.7, 0, 1).toFixed(3);
      searchForm.style.pointerEvents = p > 0.5 ? "auto" : "none";

      engine.paint(
        { x: lx, y: 0, width: lW.x, height: H },
        { x: rxLive, y: 0, width: rW.x, height: H },
        {
          mode: "clear",
          profile: "squircle",
          ior: 1.52,
          bend: 11.5,
          frost: 1.0,
          blend: 24 + kiss * 18,
          glint: glint.x,
          force: kiss * 0.65,
          point: (lx + rxLive) * 0.5,
          bevelWidth: 12,
          chromatic: kiss * 0.72,
          dispersionSplit: 0.24 + kiss * 0.18,
          quality: rafId ? "motion" : "settle",
        },
      );
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      let more = stepSpring(lW, searchingGoal ? 52 : 260, SPRINGS.liquidBridge, dt);
      more = stepSpring(rW, searchingGoal ? 316 : 52, SPRINGS.liquidBridge, dt) || more;
      more = stepSpring(gapA, searchingGoal ? 14 : 18, SPRINGS.liquidBridge, dt) || more;
      more = stepSpring(phase, searchingGoal ? 1 : 0, { stiffness: 280, damping: 23, eps: 0.004 }, dt) || more;
      more = stepSpring(glint, searchingGoal ? 0.35 : -0.2, SPRINGS.glint, dt) || more;
      draw();
      if (more) rafId = window.requestAnimationFrame(tick);
      else lastTime = 0;
    };

    setSearchGoalRef.current = (next: boolean) => {
      searchingGoal = next;
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
      if (next) window.setTimeout(() => inputRef.current?.focus(), 140);
      else inputRef.current?.blur();
    };
    invalidateRef.current = () => {
      engine.invalidate();
      draw();
    };

    const initRaf = window.requestAnimationFrame(draw);
    return () => {
      disposed = true;
      setSearchGoalRef.current = null;
      invalidateRef.current = null;
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterId]);

  useEffect(() => {
    setSearchGoalRef.current?.(searching);
  }, [searching]);

  useEffect(() => {
    invalidateRef.current?.();
  }, [resolvedTheme]);

  return (
    <div ref={stageRef} className={cn("kn-union-stage", className)} style={{ width: STAGE_W }}>
      <div className="kn-lg-lens-base" data-part="lensBase" />
      <canvas className="kn-lg-lens-rim" data-part="rim" aria-hidden="true" />
      <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
        <filter
          id={filterId}
          data-part="optical"
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={STAGE_W}
          height="92"
          colorInterpolationFilters="sRGB"
        >
          <feImage data-part="normalMap" result="normal" x="0" y="0" width={STAGE_W} height="92" preserveAspectRatio="none" />
          <feDisplacementMap data-part="dispR" in="SourceGraphic" in2="normal" scale="24" xChannelSelector="R" yChannelSelector="G" result="rawR" />
          <feDisplacementMap data-part="dispG" in="SourceGraphic" in2="normal" scale="20" xChannelSelector="R" yChannelSelector="G" result="rawG" />
          <feDisplacementMap data-part="dispB" in="SourceGraphic" in2="normal" scale="16" xChannelSelector="R" yChannelSelector="G" result="rawB" />
          <feColorMatrix in="rawR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR" />
          <feColorMatrix in="rawG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG" />
          <feColorMatrix in="rawB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB" />
          <feComposite in="chR" in2="chG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="chRG" />
          <feComposite in="chRG" in2="chB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="sharpDisp" />
          <feGaussianBlur data-part="diffuse" in="sharpDisp" stdDeviation="1" result="softDisp" />
          <feColorMatrix in="normal" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="centerMask" />
          <feComposite in="softDisp" in2="centerMask" operator="in" result="centerGlass" />
          <feMerge>
            <feMergeNode in="sharpDisp" />
            <feMergeNode in="centerGlass" />
          </feMerge>
        </filter>
      </svg>

      <div ref={leftRef} className="kn-union-left">
        <div ref={navRef} className="kn-u-nav-items">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activeId === item.id}
              onClick={() => onSelect(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          ref={backRef}
          type="button"
          className="kn-u-back-btn"
          aria-label="返回导航"
          title="收起检索，回归导航"
          onClick={() => setSearching(false)}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div ref={rightRef} className="kn-union-right">
        <button
          ref={orbRef}
          type="button"
          className="kn-u-search-orb"
          aria-label="展开检索与 AI 伴读"
          title="点击液态展开全局检索"
          onClick={() => setSearching(true)}
        >
          <Search className="h-4 w-4" />
        </button>
        <form
          ref={formRef}
          className="kn-u-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            const q = draft.trim();
            if (q) onSearchSubmit(q);
          }}
        >
          <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearching(false);
            }}
            placeholder={placeholder}
            aria-label="搜索或提问"
          />
          <button type="submit" className="kn-u-ask-go">
            检索
          </button>
        </form>
      </div>
    </div>
  );
}
