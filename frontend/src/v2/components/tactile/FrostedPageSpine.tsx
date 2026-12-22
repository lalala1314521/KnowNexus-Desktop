import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { HIGHLIGHT_COLORS, type DocumentAnnotation, type HighlightColor } from "../../stores/annotationStore";
import { useUiStore } from "../../stores/uiStore";
import { prefersReducedMotionNow } from "./optics/springEngine";
import "./tactile-optical.css";

const COLOR_HEX_MAP = new Map<HighlightColor, string>(
  HIGHLIGHT_COLORS.map((c) => [c.id, c.swatch]),
);

/**
 * Ultra-slim page spine docked along the right edge of long documents:
 * - Drives cosine Dock-wave tick magnification via direct DOM writes in rAF (60fps,
 *   zero React setState on pointermove) with zero conflicting CSS transform transitions.
 * - Clean translucent rail paired with Tier-2 `.v2-glass-surface` preview bubble
 *   (zero double frost stacking).
 */
export function FrostedPageSpine({
  annotations,
  textLength,
  onJumpToHighlight,
  className,
}: {
  annotations: readonly DocumentAnnotation[];
  textLength: number;
  onJumpToHighlight: (id: string) => void;
  className?: string;
}) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const railRef = useRef<HTMLElement | null>(null);
  const tickRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hoverRatioRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const [hovered, setHovered] = useState<{
    ann: DocumentAnnotation;
    pct: number;
  } | null>(null);

  const ticks = useMemo(() => {
    if (annotations.length === 0 || textLength <= 0) return [];
    const sliced = annotations.slice(0, 80);
    return sliced.map((ann, idx) => {
      const fallbackRatio = sliced.length > 1 ? 0.08 + (idx / (sliced.length - 1)) * 0.84 : 0.25;
      const rawRatio =
        typeof ann.charStart === "number" && Number.isFinite(ann.charStart) && ann.charStart >= 0
          ? ann.charStart / Math.max(1, textLength)
          : fallbackRatio;
      const ratio = Math.min(0.97, Math.max(0.03, rawRatio));
      return {
        ann,
        ratio,
        pct: Math.round(ratio * 1000) / 10,
        color: COLOR_HEX_MAP.get(ann.color) ?? "#f59e0b",
      };
    });
  }, [annotations, textLength]);

  const ratiosRef = useRef<number[]>([]);
  ratiosRef.current = ticks.map((t) => t.ratio);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, []);

  if (ticks.length === 0) return null;

  const applyWaveTransforms = () => {
    rafRef.current = 0;
    const hr = hoverRatioRef.current;
    const skipWave = hr === null || reducedRef.current || prefersReducedMotionNow();
    const ratios = ratiosRef.current;
    const nodes = tickRefs.current;
    for (let i = 0; i < ratios.length; i += 1) {
      const btn = nodes[i];
      if (!btn) continue;
      if (skipWave) {
        btn.style.transform = "translateY(-50%)";
        continue;
      }
      const dist = Math.abs(ratios[i] - hr);
      if (dist < 0.14) {
        const wave = Math.cos((dist / 0.14) * (Math.PI * 0.5));
        const sx = 1 + wave * 1.15;
        const sy = 1 + wave * 0.65;
        btn.style.transform = `translateY(-50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      } else {
        btn.style.transform = "translateY(-50%)";
      }
    }
  };

  const scheduleWave = () => {
    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(applyWaveTransforms);
    }
  };

  const resetWave = () => {
    hoverRatioRef.current = null;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const nodes = tickRefs.current;
    for (let i = 0; i < nodes.length; i += 1) {
      const btn = nodes[i];
      if (btn) btn.style.transform = "translateY(-50%)";
    }
  };

  return (
    <aside
      ref={railRef}
      aria-label={`阅读书脊标注刻度（共 ${annotations.length} 条划线）`}
      className={cn("kn-page-spine hidden md:block", className)}
      onPointerMove={(e) => {
        const r = railRef.current?.getBoundingClientRect();
        if (!r || r.height <= 0) return;
        hoverRatioRef.current = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        scheduleWave();
      }}
      onPointerLeave={() => {
        resetWave();
        setHovered(null);
      }}
    >
      {ticks.map(({ ann, pct, color }, idx) => (
        <button
          key={ann.id}
          ref={(el) => {
            tickRefs.current[idx] = el;
          }}
          type="button"
          aria-label={`跳转到划线：${ann.quote.slice(0, 28)}`}
          style={{
            top: `${pct}%`,
            backgroundColor: color,
          }}
          onMouseEnter={() => setHovered({ ann, pct })}
          onFocus={() => setHovered({ ann, pct })}
          onBlur={() => setHovered((cur) => (cur?.ann.id === ann.id ? null : cur))}
          onClick={() => onJumpToHighlight(ann.id)}
          className="kn-page-spine-tick"
        />
      ))}

      {hovered ? (
        <div
          className="kn-page-spine-preview v2-glass-surface"
          data-glass-container="true"
          style={{ top: `${Math.min(86, Math.max(14, hovered.pct))}%` }}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--ink-muted)] mb-1">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: COLOR_HEX_MAP.get(hovered.ann.color) ?? "#f59e0b" }}
            />
            <span className="tabular-nums">约 {Math.round(hovered.pct)}% 处划线</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-primary)] line-clamp-3">
            “{hovered.ann.quote}”
          </p>
          {hovered.ann.note ? (
            <p className="mt-1.5 pt-1.5 border-t border-[var(--border-default)] text-[11px] text-[var(--ink-secondary)] line-clamp-2">
              {hovered.ann.note}
            </p>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
