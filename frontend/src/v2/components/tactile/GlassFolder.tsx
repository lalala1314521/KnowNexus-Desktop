import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Palette } from "lucide-react";
import { cn } from "../../lib/cn";
import { useUiStore } from "../../stores/uiStore";
import {
  animateCapsuleMorph,
  axis,
  FOLDER_SYMBOL_KEYS,
  FOLDER_SYMBOLS,
  FOLDER_TINTS,
  getFolderCustomization,
  prefersReducedMotionNow,
  saveFolderCustomization,
  SPRINGS,
  stepSpring,
  subscribeFolderCustomizations,
  type FolderSymbolId,
} from "./optics";
import { resolvePaperFormatColor, resolvePaperFormatLabel } from "./TactilePrimitives";
import "./tactile-optical.css";

export type GlassFolderPreviewDoc = {
  id: string;
  title: string;
  format?: string | null;
  progress?: number;
};

export type GlassFolderProps = {
  name: string;
  count: number;
  subtitle?: string;
  variant?: "directory" | "space";
  color?: string;
  size?: "sm" | "md" | "lg";
  expanded?: boolean;
  customKey?: string;
  previews?: readonly GlassFolderPreviewDoc[];
  quickActions?: ReactNode;
  onClick?: () => void;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
  onDropSourceId?: (sourceId: string) => void;
  /** Optional resolver supplying the dragged document's real title & format for drop suction. */
  resolveDroppedPreview?: (sourceId: string) => { title?: string; format?: string | null } | null;
  className?: string;
};

/**
 * macOS Tahoe 26 Beyond-Apple Translucent Frosted Glass Folder:
 * - Dual-axis 4-substep spring-smoothed 3D perspective tilt + specular sheen
 * - Real 3-layer fanned document preview stack with peeking color accent tab
 * - Finder 620ms spring-loaded auto-open radial progress ring (ref-safe & timer-clean)
 * - Elastic paper-suction drop flight respecting reducedMotion & real dragged title
 * - Origin-morphing Liquid Glass Customizer Popover with live resize/scroll tracking
 */
export function GlassFolder({
  name,
  count,
  subtitle,
  variant = "directory",
  color,
  size = "md",
  expanded = false,
  customKey,
  previews = [],
  quickActions,
  onClick,
  onContextMenu,
  onDropSourceId,
  resolveDroppedPreview,
  className,
}: GlassFolderProps) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const storageKey = customKey ?? `${variant}:${name}`;
  const [custom, setCustom] = useState(() => getFolderCustomization(storageKey));
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [springHover, setSpringHover] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;
  const resolveDroppedPreviewRef = useRef(resolveDroppedPreview);
  resolveDroppedPreviewRef.current = resolveDroppedPreview;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const springTimerRef = useRef(0);
  const gulpTimerRef = useRef(0);
  const suctionTimersRef = useRef(new Set<number>());
  const suctionGhostsRef = useRef(new Set<HTMLDivElement>());
  const tiltRafRef = useRef(0);
  const tiltTargetRef = useRef({ ty: 0, tx: 0, gx: 50, gy: 0 });
  const tiltStateRef = useRef({
    ty: axis(0),
    tx: axis(0),
    gx: axis(50),
    gy: axis(0),
    last: 0,
  });

  useEffect(() => {
    setCustom(getFolderCustomization(storageKey));
    return subscribeFolderCustomizations(() => {
      setCustom(getFolderCustomization(storageKey));
    });
  }, [storageKey]);

  useEffect(() => {
    const timers = suctionTimersRef.current;
    const ghosts = suctionGhostsRef.current;
    return () => {
      window.clearTimeout(springTimerRef.current);
      window.clearTimeout(gulpTimerRef.current);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      for (const ghost of ghosts) ghost.remove();
      ghosts.clear();
      if (tiltRafRef.current) window.cancelAnimationFrame(tiltRafRef.current);
    };
  }, []);

  const triggerGulp = () => {
    if (reducedRef.current || prefersReducedMotionNow()) return;
    const root = rootRef.current;
    if (!root) return;
    root.classList.add("is-gulping");
    window.clearTimeout(gulpTimerRef.current);
    gulpTimerRef.current = window.setTimeout(() => {
      gulpTimerRef.current = 0;
      rootRef.current?.classList.remove("is-gulping");
    }, 420);
  };

  const playDropSuction = (docTitle: string, format: string) => {
    if (reducedRef.current || prefersReducedMotionNow() || typeof document === "undefined") return;
    const folderEl = rootRef.current;
    if (!folderEl) return;
    const body = folderEl.querySelector<HTMLElement>(".kn-folder-body");
    if (!body) return;

    const r = body.getBoundingClientRect();
    const ghost = document.createElement("div");
    ghost.className = "kn-af-suction-card";
    const badge = document.createElement("span");
    badge.style.background = resolvePaperFormatColor(format);
    badge.textContent = resolvePaperFormatLabel(format);
    const titleEl = document.createElement("em");
    titleEl.textContent = docTitle || "已移入资料";
    ghost.appendChild(badge);
    ghost.appendChild(titleEl);
    ghost.style.left = `${r.left + r.width / 2 - 48}px`;
    ghost.style.top = `${r.top - 52}px`;
    document.body.appendChild(ghost);
    suctionGhostsRef.current.add(ghost);

    window.requestAnimationFrame(() => {
      if (ghost.isConnected) ghost.classList.add("is-sucking");
    });
    triggerGulp();

    const timerId = window.setTimeout(() => {
      suctionTimersRef.current.delete(timerId);
      ghost.remove();
      suctionGhostsRef.current.delete(ghost);
    }, 520);
    suctionTimersRef.current.add(timerId);
  };

  // Origin-morphing animation & live scroll/resize anchoring for Tahoe Customizer Popover
  useEffect(() => {
    if (!customizerOpen) return;
    const panel = panelRef.current;
    const anchor = rootRef.current;
    if (!panel || !anchor) return;

    const updatePosition = () => {
      const ar = anchor.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      const pw = pr.width || panel.offsetWidth || 272;
      const ph = pr.height || panel.offsetHeight || 220;
      const left = Math.max(16, Math.min(window.innerWidth - pw - 16, ar.left + ar.width / 2 - pw / 2));
      const preferBelow = ar.bottom + 10 + ph < window.innerHeight - 16;
      const top = preferBelow ? ar.bottom + 10 : Math.max(16, ar.top - ph - 10);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };

    updatePosition();
    const stopMorph = animateCapsuleMorph(panel, anchor);

    const onOutside = (e: globalThis.PointerEvent) => {
      if (!panel.contains(e.target as Node) && !anchor.contains(e.target as Node)) {
        setCustomizerOpen(false);
      }
    };
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setCustomizerOpen(false);
    };
    const timer = window.setTimeout(() => {
      window.addEventListener("pointerdown", onOutside);
      window.addEventListener("keydown", onEsc);
    }, 0);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      stopMorph();
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onOutside);
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [customizerOpen]);

  const effectiveColor = custom.color ?? color ?? (variant === "space" ? "#3388f5" : "#6b829b");
  const effectiveSymbol: FolderSymbolId =
    custom.symbol ?? (variant === "space" ? "layers" : "folder");
  const symbolPath = FOLDER_SYMBOLS[effectiveSymbol]?.path ?? FOLDER_SYMBOLS.folder.path;

  const firstDoc = previews[0];
  const secondDoc = previews[1];
  const thirdDoc = previews[2];

  const kickTilt = () => {
    if (reducedRef.current || prefersReducedMotionNow() || tiltRafRef.current) return;
    const run = (now: number) => {
      tiltRafRef.current = 0;
      const root = rootRef.current;
      if (!root) return;
      const st = tiltStateRef.current;
      const dt = st.last ? Math.min(0.045, Math.max(0.001, (now - st.last) / 1000)) : 0.016;
      st.last = now;
      const tgt = tiltTargetRef.current;
      let more = stepSpring(st.ty, tgt.ty, SPRINGS.tilt, dt);
      more = stepSpring(st.tx, tgt.tx, SPRINGS.tilt, dt) || more;
      more = stepSpring(st.gx, tgt.gx, SPRINGS.glint, dt) || more;
      more = stepSpring(st.gy, tgt.gy, SPRINGS.glint, dt) || more;

      root.style.setProperty("--tilt-y", `${st.ty.x.toFixed(2)}deg`);
      root.style.setProperty("--tilt-x", `${st.tx.x.toFixed(2)}deg`);
      root.style.setProperty("--gx", `${st.gx.x.toFixed(1)}%`);
      root.style.setProperty("--gy", `${st.gy.x.toFixed(1)}%`);

      if (more) {
        tiltRafRef.current = window.requestAnimationFrame(run);
      } else {
        st.last = 0;
      }
    };
    tiltRafRef.current = window.requestAnimationFrame(run);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedRef.current || prefersReducedMotionNow() || !rootRef.current) return;
    const rect = rootRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    tiltTargetRef.current = {
      ty: (nx - 0.5) * 16,
      tx: (0.5 - ny) * 9,
      gx: nx * 100,
      gy: ny * 72,
    };
    kickTilt();
  };

  const handlePointerLeave = () => {
    tiltTargetRef.current = { ty: 0, tx: 0, gx: 50, gy: 0 };
    kickTilt();
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!onDropSourceId) return;
    const hasSource = event.dataTransfer.types.includes("application/x-knownexus-source-id");
    if (!hasSource) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "link";
    if (!dropActive) setDropActive(true);
    if (!springHover && onClickRef.current) {
      setSpringHover(true);
      window.clearTimeout(springTimerRef.current);
      springTimerRef.current = window.setTimeout(() => {
        springTimerRef.current = 0;
        setSpringHover(false);
        triggerGulp();
        onClickRef.current?.();
      }, 620);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!dropActive && !springHover) return;
    if (rootRef.current && rootRef.current.contains(event.relatedTarget as Node | null)) return;
    window.clearTimeout(springTimerRef.current);
    springTimerRef.current = 0;
    setSpringHover(false);
    setDropActive(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    window.clearTimeout(springTimerRef.current);
    springTimerRef.current = 0;
    setSpringHover(false);
    if (!onDropSourceId) return;
    const sourceId = event.dataTransfer.getData("application/x-knownexus-source-id").trim();
    if (!sourceId) return;
    event.preventDefault();
    setDropActive(false);

    const dtTitle = event.dataTransfer.getData("application/x-knownexus-source-title").trim();
    const dtFormat = event.dataTransfer.getData("application/x-knownexus-source-format").trim();
    const resolved = !dtTitle ? resolveDroppedPreviewRef.current?.(sourceId) : null;
    const droppedTitle = dtTitle || resolved?.title?.trim() || "已移入资料";
    const droppedFormat = dtFormat || resolved?.format?.trim() || "DOC";
    playDropSuction(droppedTitle, droppedFormat);
    onDropSourceId(sourceId);
  };

  const applyCustomPatch = (patch: { color?: string; symbol?: FolderSymbolId }) => {
    saveFolderCustomization(storageKey, patch);
    triggerGulp();
  };

  return (
    <>
      <div
        ref={rootRef}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={`${variant === "space" ? "专题空间" : "目录"} ${name}，共 ${count} 份资料`}
        data-variant={variant}
        data-size={size}
        data-drop-target={dropActive ? "true" : undefined}
        style={{ "--tone": effectiveColor } as CSSProperties}
        onClick={() => {
          setCustomizerOpen(false);
          onClick?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.();
          }
        }}
        onContextMenu={(e) => {
          if (onContextMenu) {
            onContextMenu(e);
            return;
          }
          e.preventDefault();
          setCustomizerOpen(true);
        }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn("kn-folder-card", springHover && "is-spring-hover", className)}
      >
        <div
          className="kn-folder-quick-actions"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title="自定义玻璃釉色与浮雕符号"
            aria-label={`自定义文件夹 ${name}`}
            onClick={() => setCustomizerOpen((open) => !open)}
            className="kn-folder-action-btn"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>
          {quickActions}
        </div>

        <span className="kn-folder-body" aria-hidden="true">
          <span className="kn-folder-back" />

          {count > 2 || thirdDoc ? (
            <span className="kn-folder-paper three">
              {thirdDoc ? (
                <span
                  className="kn-folder-paper-chip"
                  style={{
                    backgroundColor: `${resolvePaperFormatColor(thirdDoc.format)}20`,
                    color: resolvePaperFormatColor(thirdDoc.format),
                  }}
                >
                  {resolvePaperFormatLabel(thirdDoc.format)}
                </span>
              ) : null}
              <span className="kn-folder-paper-lines">
                <span style={{ width: "80%" }} />
                <span style={{ width: "58%" }} />
              </span>
            </span>
          ) : null}

          {count > 1 ? (
            <span className="kn-folder-paper one">
              {secondDoc ? (
                <>
                  <span
                    className="kn-folder-paper-chip"
                    style={{
                      backgroundColor: `${resolvePaperFormatColor(secondDoc.format)}20`,
                      color: resolvePaperFormatColor(secondDoc.format),
                    }}
                  >
                    {resolvePaperFormatLabel(secondDoc.format)}
                  </span>
                  <span className="kn-folder-paper-lines">
                    <span style={{ width: "86%" }} />
                    <span style={{ width: "68%" }} />
                    <span style={{ width: "74%" }} />
                  </span>
                </>
              ) : (
                <span className="kn-folder-paper-lines">
                  <span style={{ width: "78%" }} />
                  <span style={{ width: "62%" }} />
                  <span style={{ width: "70%" }} />
                </span>
              )}
            </span>
          ) : null}

          {count > 0 ? (
            <span className="kn-folder-paper two">
              {firstDoc ? (
                <>
                  <span
                    className="kn-folder-paper-chip"
                    style={{
                      backgroundColor: resolvePaperFormatColor(firstDoc.format),
                      color: "#ffffff",
                    }}
                  >
                    {resolvePaperFormatLabel(firstDoc.format)}
                  </span>
                  <span className="kn-folder-paper-title">{firstDoc.title}</span>
                  {typeof firstDoc.progress === "number" && firstDoc.progress > 0 ? (
                    <span className="kn-folder-paper-prog">
                      <em style={{ width: `${Math.min(100, Math.max(12, firstDoc.progress))}%` }} />
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="kn-folder-paper-lines">
                  <span style={{ width: "82%" }} />
                  <span style={{ width: "64%" }} />
                </span>
              )}
            </span>
          ) : null}

          <span className="kn-folder-flap">
            <svg className="kn-folder-spring-ring" viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r="20" />
            </svg>
            <svg
              className="kn-folder-glyph"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={symbolPath} />
            </svg>
            <span className="kn-folder-count-pill">{count}</span>
          </span>
        </span>

        <span className="kn-folder-label" title={name}>
          {name}
        </span>
        <span className="kn-folder-meta" title={subtitle || `${count} 份资料`}>
          {subtitle || `${count} 份资料`}
        </span>
      </div>

      {customizerOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              data-glass-container="true"
              aria-label={`自定义文件夹「${name}」`}
              className="kn-folder-customizer v2-glass-island"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="kn-afc-header">
                <strong>自定义文件夹外观</strong>
                <span>macOS Tahoe 压印磨砂玻璃</span>
              </div>
              <div className="kn-afc-section">
                <label>玻璃釉色</label>
                <div className="kn-afc-colors">
                  {FOLDER_TINTS.map((tint) => (
                    <button
                      key={tint.id}
                      type="button"
                      className="kn-afc-swatch"
                      title={tint.name}
                      aria-label={tint.name}
                      aria-pressed={effectiveColor.toLowerCase() === tint.color.toLowerCase()}
                      onClick={() => applyCustomPatch({ color: tint.color })}
                    >
                      <span style={{ background: tint.color }} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="kn-afc-section">
                <label>浮雕符号</label>
                <div className="kn-afc-symbols">
                  {FOLDER_SYMBOL_KEYS.map((symId) => {
                    const sym = FOLDER_SYMBOLS[symId];
                    return (
                      <button
                        key={symId}
                        type="button"
                        className="kn-afc-sym-btn"
                        title={sym.label}
                        aria-label={sym.label}
                        aria-pressed={effectiveSymbol === symId}
                        onClick={() => applyCustomPatch({ symbol: symId })}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="17"
                          height="17"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d={sym.path} />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
