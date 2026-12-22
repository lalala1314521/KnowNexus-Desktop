import { useEffect, useId, useRef } from "react";
import { cn } from "../../../lib/cn";
import { useUiStore } from "../../../stores/uiStore";
import { bound, createSdfOpticalEngine, type OpticalProfile } from "./liquidOpticsEngine";
import { axis, SPRINGS, stepSpring } from "./springEngine";
import "./liquid-optics-v2.css";

export type LiquidOpticalLoupeProps = {
  profile?: OpticalProfile;
  ior?: number;
  label?: string;
  className?: string;
};

/**
 * Draggable 3D Crystal Optical Loupe powered by live Snell LUT + Cauchy RGB dispersion.
 */
export function LiquidOpticalLoupe({
  profile = "squircle",
  ior = 1.54,
  label = "按住拖动观察边缘折射色散",
  className,
}: LiquidOpticalLoupeProps) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-loupe-${rawId}`;
  const loupeRef = useRef<HTMLDivElement | null>(null);
  const paramsRef = useRef({ profile, ior });
  paramsRef.current = { profile, ior };
  const repaintRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const loupe = loupeRef.current;
    const stageEl = loupe?.parentElement;
    if (!loupe || !stageEl) return;

    const engine = createSdfOpticalEngine(loupe, filterId, {
      maxPitch: 1.85,
      motionPitch: 1.35,
      uvMotionScale: 0.72,
      uvSettleScale: 0.96,
    });
    if (!engine) return;

    const posX = axis(stageEl.clientWidth * 0.5 || 240);
    const posY = axis(stageEl.clientHeight * 0.46 || 92);
    const press = axis(0);
    const glint = axis(0);
    let tx = posX.x;
    let ty = posY.x;
    let dragging = false;
    let pid = -1;
    let offset = { x: 0, y: 0 };
    let rafId = 0;
    let lastTime = 0;
    let disposed = false;

    const draw = () => {
      const f = Math.max(0, press.x);
      const speedX = bound(posX.v * 0.014, -14, 14);
      const speedY = bound(posY.v * 0.01, -8, 8);
      const lw = 204 + f * 18 + Math.abs(speedX);
      const lh = 66 + f * 12 - Math.abs(speedX) * 0.2 + Math.abs(speedY) * 0.35;

      loupe.style.left = `${(posX.x - 130).toFixed(1)}px`;
      loupe.style.top = `${(posY.x - 60).toFixed(1)}px`;

      engine.paint(
        { x: 130, y: 0, width: lw, height: lh },
        null,
        {
          mode: "clear",
          profile: paramsRef.current.profile,
          ior: paramsRef.current.ior,
          bend: 14.5 + f * 4,
          frost: 0,
          glint: bound(glint.x + posX.v * 0.001, -1, 1),
          force: f * 0.9,
          point: 130 + speedX * 2,
          bevelWidth: 14.5,
          chromatic: 0.78 + f * 0.22,
          dispersionSplit: 0.44,
          quality: dragging ? "motion" : "settle",
        },
      );
    };

    repaintRef.current = () => {
      engine.invalidate();
      draw();
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      const preset = dragging ? SPRINGS.dragFollow : SPRINGS.capsule;
      let more = stepSpring(posX, tx, preset, dt);
      more = stepSpring(posY, ty, preset, dt) || more;
      more = stepSpring(press, dragging ? 1 : 0, SPRINGS.liquidPress, dt) || more;
      more = stepSpring(glint, dragging ? bound((tx - posX.x) * 0.04, -1, 1) : 0, SPRINGS.glint, dt) || more;
      draw();
      if (more) rafId = window.requestAnimationFrame(tick);
      else lastTime = 0;
    };

    const kick = () => {
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.button > 0) return;
      dragging = true;
      pid = e.pointerId;
      loupe.setPointerCapture(e.pointerId);
      const sr = stageEl.getBoundingClientRect();
      offset = { x: posX.x - (e.clientX - sr.left), y: posY.x - (e.clientY - sr.top) };
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      const sr = stageEl.getBoundingClientRect();
      tx = bound(e.clientX - sr.left + offset.x, 110, Math.max(110, sr.width - 110));
      ty = bound(e.clientY - sr.top + offset.y, 44, Math.max(44, sr.height - 44));
      kick();
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false;
      pid = -1;
      kick();
    };

    loupe.addEventListener("pointerdown", onDown);
    loupe.addEventListener("pointermove", onMove);
    loupe.addEventListener("pointerup", onUp);
    loupe.addEventListener("pointercancel", onUp);
    const initRaf = window.requestAnimationFrame(() => {
      if (stageEl.clientWidth > 40) {
        tx = posX.x = stageEl.clientWidth * 0.5;
        ty = posY.x = stageEl.clientHeight * 0.46;
      }
      draw();
    });

    return () => {
      disposed = true;
      repaintRef.current = null;
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      loupe.removeEventListener("pointerdown", onDown);
      loupe.removeEventListener("pointermove", onMove);
      loupe.removeEventListener("pointerup", onUp);
      loupe.removeEventListener("pointercancel", onUp);
    };
  }, [filterId]);

  useEffect(() => {
    repaintRef.current?.();
  }, [profile, ior, resolvedTheme]);

  return (
    <div ref={loupeRef} aria-label="可拖动 3D 液态玻璃折射透镜" className={cn("kn-loupe", className)}>
      <div className="kn-lg-lens-base" data-part="lensBase" />
      <canvas className="kn-lg-lens-rim" data-part="rim" aria-hidden="true" />
      <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
        <filter
          id={filterId}
          data-part="optical"
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="260"
          height="120"
          colorInterpolationFilters="sRGB"
        >
          <feImage data-part="normalMap" result="normal" x="0" y="0" width="260" height="120" preserveAspectRatio="none" />
          <feDisplacementMap data-part="dispR" in="SourceGraphic" in2="normal" scale="26" xChannelSelector="R" yChannelSelector="G" result="rawR" />
          <feDisplacementMap data-part="dispG" in="SourceGraphic" in2="normal" scale="20" xChannelSelector="R" yChannelSelector="G" result="rawG" />
          <feDisplacementMap data-part="dispB" in="SourceGraphic" in2="normal" scale="14" xChannelSelector="R" yChannelSelector="G" result="rawB" />
          <feColorMatrix in="rawR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR" />
          <feColorMatrix in="rawG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG" />
          <feColorMatrix in="rawB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB" />
          <feComposite in="chR" in2="chG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="chRG" />
          <feComposite in="chRG" in2="chB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="sharpDisp" />
          <feGaussianBlur data-part="diffuse" in="sharpDisp" stdDeviation="0" result="softDisp" />
          <feColorMatrix in="normal" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="centerMask" />
          <feComposite in="softDisp" in2="centerMask" operator="in" result="centerGlass" />
          <feMerge>
            <feMergeNode in="sharpDisp" />
            <feMergeNode in="centerGlass" />
          </feMerge>
        </filter>
      </svg>
      <span className="kn-loupe-label">{label}</span>
    </div>
  );
}
