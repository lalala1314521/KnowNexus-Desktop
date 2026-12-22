import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "../../../lib/cn";
import { useUiStore } from "../../../stores/uiStore";
import {
  bound,
  createSdfOpticalEngine,
  smooth,
  subscribeOpticalTuning,
  type SdfOpticalEngine,
} from "./liquidOpticsEngine";
import { OpticalFilterSvg } from "./OpticalFilterSvg";
import { axis, prefersReducedMotionNow, snap, SPRINGS, stepSpring } from "./springEngine";
import "./liquid-optics-v2.css";

export type TeardropSubOption = {
  readonly value: string;
  readonly label: string;
  readonly selected?: boolean;
};

export type TeardropMenuItem =
  | { readonly id: string; readonly divider: true }
  | {
      readonly id: string;
      readonly divider?: false;
      readonly label: string;
      readonly icon?: ReactNode;
      readonly kbd?: string;
      readonly danger?: boolean;
      readonly onSelect?: () => void;
      readonly children?: readonly TeardropSubOption[];
      readonly onSubSelect?: (value: string) => void;
    };

export type LiquidTeardropMenuProps = {
  icon: ReactNode;
  ariaLabel: string;
  items: readonly TeardropMenuItem[];
  menuWidth?: number;
  align?: "right" | "left";
  className?: string;
  triggerClassName?: string;
  /** Optional key so sibling teardrop menus close mutually when another opens. */
  groupKey?: string;
};

type TeardropGeom = {
  btnSize: number;
  btnR: number;
  pad: number;
  menuWidth: number;
  menuH: number;
  stageW: number;
  stageH: number;
  btnX: number;
  btnY: number;
  menuLeft: number;
  menuRight: number;
  menuTop: number;
  align: "right" | "left";
};

type TeardropControls = {
  repaint: () => void;
  syncLayout: () => void;
  syncSubGeometry: () => void;
  focusActiveSub: () => void;
  closeSub: (instant: boolean, restoreParentFocus?: boolean) => void;
  selectSubOption: (itemId: string, value: string) => void;
};

const openClosersByGroup = new Map<string, Map<string, () => void>>();

function notifyGroupOpen(groupKey: string, instanceId: string): void {
  const bucket = openClosersByGroup.get(groupKey);
  if (!bucket) return;
  for (const [id, closeFn] of bucket.entries()) {
    if (id !== instanceId) closeFn();
  }
}

const BTN_SIZE = 36;
const BTN_R = BTN_SIZE * 0.5;
const PAD = 24;
const ROW_H = 38;

/**
 * True 2D SDF Liquid Teardrop Menu with Pure-React Reactive Elevated Sub-Panels:
 * - Closed: compact circular refractive Liquid Glass button orb.
 * - Opening / Closing: live smooth-min SDF pear-drop neck uniting the orb and
 *   emerging `roundRect` panel, synchronized with defocus blur (reduced-motion safe).
 * - Nested Sub-Panel: purely React-rendered so external `selected` props update live
 *   without stale DOM clones; supports `align="right" | "left"`, theme repaint without
 *   engine teardown, dynamic item-height updates, and atomic Esc/outside-click closing.
 */
export function LiquidTeardropMenu({
  icon,
  ariaLabel,
  items,
  menuWidth = 224,
  align = "right",
  className,
  triggerClassName,
  groupKey = "default-teardrop",
}: LiquidTeardropMenuProps) {
  const resolvedTheme = useUiStore((s) => s.resolvedTheme);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `kn-td-${rawId}`;
  const instanceId = `td-${rawId}`;

  const [activeSubId, setActiveSubId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const subFloatRef = useRef<HTMLDivElement | null>(null);
  const subChevRef = useRef<HTMLSpanElement | null>(null);
  const engineRef = useRef<SdfOpticalEngine | null>(null);
  const controlsRef = useRef<TeardropControls | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const MENU_H = items.reduce((acc, it) => acc + (it.divider ? 11 : ROW_H), 16);
  const STAGE_W = menuWidth + PAD * 2 + 12;
  const STAGE_H = MENU_H + PAD * 2 + 44;
  const btnX = align === "left" ? PAD + BTN_R : STAGE_W - PAD - BTN_R;
  const btnY = -STAGE_H * 0.5 + PAD + BTN_R;
  const menuLeft = align === "left" ? PAD : btnX + BTN_R - menuWidth;
  const menuRight = menuLeft + menuWidth;
  const menuTop = PAD;

  const geomRef = useRef<TeardropGeom>({
    btnSize: BTN_SIZE,
    btnR: BTN_R,
    pad: PAD,
    menuWidth,
    menuH: MENU_H,
    stageW: STAGE_W,
    stageH: STAGE_H,
    btnX,
    btnY,
    menuLeft,
    menuRight,
    menuTop,
    align,
  });
  geomRef.current = {
    btnSize: BTN_SIZE,
    btnR: BTN_R,
    pad: PAD,
    menuWidth,
    menuH: MENU_H,
    stageW: STAGE_W,
    stageH: STAGE_H,
    btnX,
    btnY,
    menuLeft,
    menuRight,
    menuTop,
    align,
  };

  const activeSubItem = useMemo(() => {
    if (!activeSubId) return null;
    const found = items.find((it) => !it.divider && it.id === activeSubId);
    return found && !found.divider && found.children?.length ? found : null;
  }, [items, activeSubId]);

  useEffect(() => {
    const stage = stageRef.current;
    const triggerBtn = triggerRef.current;
    const surfaceEl = surfaceRef.current;
    const subFloatEl = subFloatRef.current;
    if (!stage || !triggerBtn || !surfaceEl || !subFloatEl) return;

    const engine = createSdfOpticalEngine(stage, filterId, {
      maxPitch: 1.6,
      motionPitch: 1.15,
      uvMotionScale: 0.65,
      uvSettleScale: 0.88,
    });
    engineRef.current = engine;
    if (!engine) return;

    let isOpen = false;
    const pA = axis(0);
    let rafId = 0;
    let focusRaf = 0;
    let subFocusRaf = 0;
    let lastTime = 0;
    let disposed = false;

    const getMainMenuItems = (): HTMLButtonElement[] =>
      Array.from(
        surfaceEl.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'),
      );

    const getSubMenuItems = (): HTMLButtonElement[] =>
      Array.from(
        subFloatEl.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]:not(:disabled)'),
      );

    const focusMainItemAt = (index: number) => {
      const list = getMainMenuItems();
      if (list.length === 0) {
        surfaceEl.focus({ preventScroll: true });
        return;
      }
      const safeIdx = ((index % list.length) + list.length) % list.length;
      list[safeIdx]?.focus({ preventScroll: true });
    };

    const focusSubItemAt = (index: number) => {
      const list = getSubMenuItems();
      if (list.length === 0) {
        subFloatEl.focus({ preventScroll: true });
        return;
      }
      const safeIdx = ((index % list.length) + list.length) % list.length;
      list[safeIdx]?.focus({ preventScroll: true });
    };

    const focusMainItemById = (itemId: string) => {
      const list = getMainMenuItems();
      const target = list.find((btn) => btn.dataset.tdItem === itemId);
      if (target) target.focus({ preventScroll: true });
      else focusMainItemAt(0);
    };

    let activeSub: {
      itemId: string;
      baseTop: number;
      collapsedH: number;
    } | null = null;
    const subP = axis(0);
    let subGoal = 0;
    let subRaf = 0;
    let subLast = 0;
    let subAutoCloseTimer = 0;

    const resolveSubExpandedH = (itemId: string): number => {
      const target = itemsRef.current.find((it) => !it.divider && it.id === itemId);
      const count = target && !target.divider ? (target.children?.length ?? 0) : 0;
      const estimated = 60 + count * 36;
      const measured = subFloatEl.scrollHeight;
      return Math.max(estimated, measured > 48 ? measured : 0);
    };

    const hardHideSub = () => {
      window.clearTimeout(subAutoCloseTimer);
      subAutoCloseTimer = 0;
      window.cancelAnimationFrame(subRaf);
      subRaf = 0;
      snap(subP, 0);
      subGoal = 0;
      activeSub = null;
      subFloatEl.style.opacity = "0";
      subFloatEl.style.visibility = "hidden";
      subFloatEl.style.pointerEvents = "none";
      subFloatEl.style.transform = "";
      subFloatEl.style.filter = "";
      surfaceEl.style.filter = "";
      if (!disposed) setActiveSubId(null);
    };

    const applySubGeometry = () => {
      if (!activeSub) return;
      const g = geomRef.current;
      const reduced = prefersReducedMotionNow();
      const p = bound(subP.x, 0, 1.06);
      const expandedH = resolveSubExpandedH(activeSub.itemId);
      const curH = activeSub.collapsedH + (expandedH - activeSub.collapsedH) * p;
      const overhang = 12 * bound(p * 1.25, 0, 1);
      const curW = g.menuWidth + overhang;
      const curLeft = g.align === "left" ? g.menuLeft : g.menuLeft - overhang;
      const liftY = reduced ? 0 : -2 * bound(p * 1.2, 0, 1);
      const parentFade = isOpen ? 1 : bound((pA.x - 0.14) / 0.72, 0, 1);
      const op = bound(p * 3.0, 0, 1) * parentFade;
      const subBlur = reduced ? 0 : Math.max(0, (1 - parentFade) * 10);

      subFloatEl.style.visibility = op > 0.01 ? "visible" : "hidden";
      subFloatEl.style.pointerEvents = isOpen && op > 0.5 ? "auto" : "none";
      subFloatEl.style.left = `${curLeft.toFixed(1)}px`;
      subFloatEl.style.top = `${(activeSub.baseTop + liftY).toFixed(1)}px`;
      subFloatEl.style.width = `${curW.toFixed(1)}px`;
      subFloatEl.style.height =
        subGoal === 1 && !subRaf && p >= 0.99
          ? "auto"
          : `${Math.max(activeSub.collapsedH, curH).toFixed(1)}px`;
      subFloatEl.style.opacity = op.toFixed(3);
      subFloatEl.style.transform =
        !reduced && parentFade < 0.995 ? `scale(${(0.84 + parentFade * 0.16).toFixed(4)})` : "";
      subFloatEl.style.filter = subBlur > 0.25 ? `blur(${subBlur.toFixed(2)}px)` : "";

      const chev = subChevRef.current;
      if (chev) chev.style.transform = `rotate(${(bound(p, 0, 1) * 90).toFixed(1)}deg)`;
      if (isOpen) {
        surfaceEl.style.filter =
          p > 0.04 ? `brightness(${(1 - bound(p, 0, 1) * 0.28).toFixed(3)})` : "";
      }
    };

    const stepSub = (now: number) => {
      subRaf = 0;
      if (disposed) return;
      if (prefersReducedMotionNow()) {
        snap(subP, subGoal);
        applySubGeometry();
        if (subGoal === 0) hardHideSub();
        return;
      }
      const dt = subLast ? Math.min(0.045, Math.max(0.001, (now - subLast) / 1000)) : 0.016;
      subLast = now;
      const more = stepSpring(subP, subGoal, subGoal > 0.5 ? SPRINGS.subOpen : SPRINGS.subClose, dt);
      applySubGeometry();
      if (more) {
        subRaf = window.requestAnimationFrame(stepSub);
      } else {
        subLast = 0;
        if (subGoal === 0) {
          hardHideSub();
        } else {
          applySubGeometry();
        }
      }
    };

    const closeNestedSub = (instant = false, restoreParentFocus = false) => {
      window.clearTimeout(subAutoCloseTimer);
      subAutoCloseTimer = 0;
      window.cancelAnimationFrame(subFocusRaf);
      subFocusRaf = 0;
      if (!activeSub) return;
      const parentItemId = activeSub.itemId;
      const shouldRestoreParent =
        restoreParentFocus ||
        (isOpen &&
          document.activeElement !== null &&
          subFloatEl.contains(document.activeElement));
      if (instant || prefersReducedMotionNow()) {
        hardHideSub();
        if (shouldRestoreParent && isOpen) {
          focusMainItemById(parentItemId);
        }
        return;
      }
      subGoal = 0;
      if (!subRaf) {
        subLast = 0;
        subRaf = window.requestAnimationFrame(stepSub);
      }
      if (shouldRestoreParent && isOpen) {
        focusMainItemById(parentItemId);
      }
    };

    const drawTeardrop = (quality: "motion" | "settle") => {
      const g = geomRef.current;
      const reduced = prefersReducedMotionNow();
      const p = bound(pA.x, 0, 1.04);
      const cp = bound(p, 0, 1);
      const sp = smooth(cp);
      const sw = smooth(bound((cp - 0.06) / 0.94, 0, 1));
      const dip = reduced ? 0 : Math.sin(cp * Math.PI);
      const neckK = dip > 0.02 ? 34 * Math.pow(dip, 0.78) : 0;
      const swingDir = g.align === "left" ? 1 : -1;

      const curW = g.btnSize + (g.menuWidth - g.btnSize) * sw;
      const curH = g.btnSize + (g.menuH - g.btnSize) * sp;
      const curR = g.btnR + (22 - g.btnR) * sp;

      const finalCx = g.menuLeft + g.menuWidth * 0.5;
      const finalCy = -g.stageH * 0.5 + g.menuTop + g.menuH * 0.5;
      const curCx = g.btnX + (finalCx - g.btnX) * sp + dip * 10 * swingDir;
      const curCy = g.btnY + (finalCy - g.btnY) * sp + dip * 32;

      const orbScale = cp < 0.72 ? 1 : bound(1 - (cp - 0.72) / 0.28, 0, 1);

      engine.paint(
        {
          kind: "capsule",
          x: g.btnX,
          y: g.btnY,
          width: g.btnSize * Math.max(0.2, orbScale),
          height: g.btnSize * Math.max(0.2, orbScale),
        },
        cp > 0.015
          ? {
              kind: "roundRect",
              x: curCx,
              y: curCy,
              width: curW,
              height: curH,
              radius: curR,
            }
          : null,
        {
          mode: cp > 0.15 ? "menu" : "regular",
          profile: "squircle",
          ior: 1.52,
          bend: 12.5 + dip * 4.5,
          frost: 1.35 + dip * 1.2,
          blend: neckK,
          glint: -0.22 + cp * 0.28,
          bevelWidth: 11.5,
          topSilk: cp > 0.25 ? (cp - 0.25) / 0.75 : 0.28,
          chromatic: dip * 0.45,
          dispersionSplit: 0.26,
          rimOpacity: 1.0,
          quality,
        },
      );

      triggerBtn.style.opacity = bound(1 - cp * 2.6, 0, 1).toFixed(3);
      triggerBtn.style.pointerEvents = cp > 0.25 ? "none" : "auto";

      const contentAlpha = bound((cp - 0.16) / 0.65, 0, 1);
      const defocusPx = reduced ? 0 : Math.max(0, (1 - bound((cp - 0.3) / 0.65, 0, 1)) * 11);
      const sx = curW / Math.max(1, g.menuWidth);
      const sy = curH / Math.max(1, g.menuH);
      const tx = curCx - curW * 0.5 - g.menuLeft;
      const ty = curCy + g.stageH * 0.5 - curH * 0.5 - g.menuTop;

      surfaceEl.style.opacity = contentAlpha.toFixed(3);
      surfaceEl.style.visibility = isOpen || cp > 0.01 ? "visible" : "hidden";
      surfaceEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      if (defocusPx > 0.25) {
        surfaceEl.style.filter = `blur(${defocusPx.toFixed(2)}px)`;
      } else if (!activeSub) {
        surfaceEl.style.filter = "";
      }
      surfaceEl.style.pointerEvents = cp > 0.65 ? "auto" : "none";

      if (activeSub) {
        if (!isOpen && cp < 0.08) hardHideSub();
        else applySubGeometry();
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      if (prefersReducedMotionNow()) {
        snap(pA, isOpen ? 1 : 0);
        drawTeardrop("settle");
        if (!isOpen && activeSub) hardHideSub();
        return;
      }
      const dt = lastTime ? Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      const goal = isOpen ? 1 : 0;
      const more = stepSpring(pA, goal, isOpen ? SPRINGS.teardropOpen : SPRINGS.teardropClose, dt);
      drawTeardrop(more ? "motion" : "settle");
      if (more) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTime = 0;
        if (!isOpen && activeSub) hardHideSub();
      }
    };

    const setOpen = (
      next: boolean,
      options?: { restoreFocus?: boolean; focusIndex?: number },
    ) => {
      if (next === isOpen) return;
      isOpen = next;
      window.cancelAnimationFrame(focusRaf);
      focusRaf = 0;
      if (next) {
        notifyGroupOpen(groupKey, instanceId);
        surfaceEl.style.visibility = "visible";
      } else if (activeSub) {
        closeNestedSub(false, false);
      }
      stage.dataset.open = String(isOpen);
      triggerBtn.setAttribute("aria-expanded", String(isOpen));
      surfaceEl.setAttribute("aria-hidden", String(!isOpen));

      if (next) {
        const targetIndex = options?.focusIndex ?? 0;
        focusRaf = window.requestAnimationFrame(() => {
          focusRaf = 0;
          if (!disposed && isOpen && !activeSub) {
            focusMainItemAt(targetIndex);
          }
        });
      } else {
        const shouldRestore =
          options?.restoreFocus ??
          (document.activeElement !== null && stage.contains(document.activeElement));
        if (shouldRestore) {
          triggerBtn.focus({ preventScroll: true });
        }
      }

      if (prefersReducedMotionNow()) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        snap(pA, isOpen ? 1 : 0);
        if (!isOpen) hardHideSub();
        drawTeardrop("settle");
        return;
      }
      if (!rafId) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const forceClose = () => {
      if (!isOpen && !activeSub) return;
      isOpen = false;
      window.cancelAnimationFrame(focusRaf);
      focusRaf = 0;
      window.cancelAnimationFrame(subFocusRaf);
      subFocusRaf = 0;
      hardHideSub();
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      snap(pA, 0);
      stage.dataset.open = "false";
      triggerBtn.setAttribute("aria-expanded", "false");
      surfaceEl.setAttribute("aria-hidden", "true");
      drawTeardrop("settle");
    };

    const openSubForItem = (itemId: string, rowEl: HTMLElement) => {
      const targetItem = itemsRef.current.find((it) => !it.divider && it.id === itemId);
      if (!targetItem || targetItem.divider || !targetItem.children?.length) return;
      window.clearTimeout(subAutoCloseTimer);
      subAutoCloseTimer = 0;

      const baseTop = geomRef.current.menuTop + rowEl.offsetTop;
      activeSub = { itemId, baseTop, collapsedH: 42 };
      setActiveSubId(itemId);

      subFloatEl.style.visibility = "visible";
      subFloatEl.style.pointerEvents = "auto";

      if (prefersReducedMotionNow()) {
        snap(subP, 1);
        subGoal = 1;
        applySubGeometry();
        return;
      }

      snap(subP, 0);
      subGoal = 1;
      applySubGeometry();
      if (!subRaf) {
        subLast = 0;
        subRaf = window.requestAnimationFrame(stepSub);
      }
    };

    controlsRef.current = {
      repaint: () => {
        if (disposed) return;
        engine.invalidate();
        drawTeardrop("settle");
      },
      syncLayout: () => {
        if (disposed) return;
        engine.invalidate();
        window.requestAnimationFrame(() => {
          if (disposed) return;
          drawTeardrop("settle");
          if (activeSub) applySubGeometry();
        });
      },
      syncSubGeometry: () => {
        if (!disposed && activeSub) applySubGeometry();
      },
      focusActiveSub: () => {
        window.cancelAnimationFrame(subFocusRaf);
        subFocusRaf = window.requestAnimationFrame(() => {
          subFocusRaf = 0;
          if (disposed || !isOpen || !activeSub) return;
          const subItems = getSubMenuItems();
          const selectedIdx = subItems.findIndex(
            (btn) => btn.getAttribute("aria-checked") === "true",
          );
          focusSubItemAt(selectedIdx >= 0 ? selectedIdx : 0);
        });
      },
      closeSub: (instant: boolean, restoreParentFocus = false) => {
        closeNestedSub(instant, restoreParentFocus);
      },
      selectSubOption: (itemId: string, value: string) => {
        const targetItem = itemsRef.current.find((it) => !it.divider && it.id === itemId);
        if (!targetItem || targetItem.divider) return;
        targetItem.onSubSelect?.(value);
        window.clearTimeout(subAutoCloseTimer);
        subAutoCloseTimer = window.setTimeout(() => closeNestedSub(false, true), 160);
      },
    };

    const onTriggerClick = (e: MouseEvent) => {
      e.stopPropagation();
      setOpen(!isOpen);
    };

    const onSurfaceClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const rowEl = target?.closest<HTMLElement>("[data-td-item]");
      if (!rowEl) return;
      e.stopPropagation();
      const itemId = rowEl.dataset.tdItem ?? "";
      const item = itemsRef.current.find((it) => !it.divider && it.id === itemId);
      if (!item || item.divider) return;
      if (item.children?.length) {
        openSubForItem(itemId, rowEl);
      } else {
        item.onSelect?.();
        setOpen(false);
      }
    };

    const onPointerDownOutside = (e: PointerEvent) => {
      if ((isOpen || activeSub) && !stage.contains(e.target as Node)) {
        setOpen(false, { restoreFocus: false });
      }
    };

    const onTriggerKeyDown = (e: KeyboardEvent) => {
      if (isOpen) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true, { focusIndex: e.key === "ArrowUp" ? -1 : 0 });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isOpen && !activeSub) return;

      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false, { restoreFocus: true });
        return;
      }

      if (activeSub) {
        const subItems = getSubMenuItems();
        const curIdx = subItems.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          focusSubItemAt(curIdx >= 0 ? curIdx + 1 : 0);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          focusSubItemAt(curIdx >= 0 ? curIdx - 1 : subItems.length - 1);
        } else if (e.key === "Home") {
          e.preventDefault();
          focusSubItemAt(0);
        } else if (e.key === "End") {
          e.preventDefault();
          focusSubItemAt(subItems.length - 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          closeNestedSub(false, true);
        }
        return;
      }

      const mainItems = getMainMenuItems();
      const curIdx = mainItems.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusMainItemAt(curIdx >= 0 ? curIdx + 1 : 0);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        focusMainItemAt(curIdx >= 0 ? curIdx - 1 : mainItems.length - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        focusMainItemAt(0);
      } else if (e.key === "End") {
        e.preventDefault();
        focusMainItemAt(mainItems.length - 1);
      } else if (e.key === "ArrowRight" && curIdx >= 0) {
        const currentBtn = mainItems[curIdx];
        const itemId = currentBtn?.dataset.tdItem ?? "";
        const item = itemsRef.current.find((it) => !it.divider && it.id === itemId);
        if (item && !item.divider && item.children?.length) {
          e.preventDefault();
          openSubForItem(itemId, currentBtn);
        }
      }
    };

    // Register in mutual-exclusion group
    let bucket = openClosersByGroup.get(groupKey);
    if (!bucket) {
      bucket = new Map();
      openClosersByGroup.set(groupKey, bucket);
    }
    bucket.set(instanceId, forceClose);

    triggerBtn.addEventListener("click", onTriggerClick);
    triggerBtn.addEventListener("keydown", onTriggerKeyDown);
    surfaceEl.addEventListener("click", onSurfaceClick);
    window.addEventListener("pointerdown", onPointerDownOutside);
    window.addEventListener("keydown", onKeyDown);

    const offTuning = subscribeOpticalTuning(() => {
      if (disposed) return;
      engine.invalidate();
      drawTeardrop("settle");
    });

    const initRaf = window.requestAnimationFrame(() => {
      if (!disposed) drawTeardrop("settle");
    });

    return () => {
      disposed = true;
      controlsRef.current = null;
      window.cancelAnimationFrame(initRaf);
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(focusRaf);
      window.cancelAnimationFrame(subFocusRaf);
      window.cancelAnimationFrame(subRaf);
      window.clearTimeout(subAutoCloseTimer);
      triggerBtn.removeEventListener("click", onTriggerClick);
      triggerBtn.removeEventListener("keydown", onTriggerKeyDown);
      surfaceEl.removeEventListener("click", onSurfaceClick);
      window.removeEventListener("pointerdown", onPointerDownOutside);
      window.removeEventListener("keydown", onKeyDown);
      offTuning();
      openClosersByGroup.get(groupKey)?.delete(instanceId);
      engineRef.current = null;
    };
  }, [filterId, groupKey, instanceId]);

  // Repaint smoothly on theme switch without tearing down the engine or closing the menu
  useEffect(() => {
    controlsRef.current?.repaint();
  }, [resolvedTheme]);

  // Dynamically remeasure stage & repaint smoothly when items/menuWidth/align change
  useLayoutEffect(() => {
    controlsRef.current?.syncLayout();
  }, [menuWidth, MENU_H, STAGE_W, STAGE_H, align]);

  // Keep reactive sub-panel chevron & height synchronized when React commits sub-panel
  useLayoutEffect(() => {
    if (activeSubId && !activeSubItem) {
      controlsRef.current?.closeSub(true);
      return;
    }
    if (activeSubItem) {
      controlsRef.current?.syncSubGeometry();
      controlsRef.current?.focusActiveSub();
    }
  }, [activeSubId, activeSubItem]);

  return (
    <div className={cn("kn-drop-anchor", className)}>
      <div
        ref={stageRef}
        className="kn-drop-stage"
        data-open="false"
        data-align={align}
        style={{ width: STAGE_W, height: STAGE_H }}
      >
        <div className="kn-lg-lens-base" data-part="lensBase" aria-hidden="true" />
        <canvas className="kn-lg-lens-rim" data-part="rim" aria-hidden="true" />
        <OpticalFilterSvg
          filterId={filterId}
          width={STAGE_W}
          height={STAGE_H}
          scaleR={20}
          scaleG={16}
          scaleB={12}
          stdDeviation={1.4}
        />

        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          title={ariaLabel}
          aria-haspopup="menu"
          aria-expanded="false"
          style={{ left: btnX - BTN_R, top: PAD }}
          className={cn("kn-drop-trigger", triggerClassName)}
        >
          {icon}
        </button>

        <div
          ref={surfaceRef}
          role="menu"
          aria-label={ariaLabel}
          aria-hidden="true"
          tabIndex={-1}
          data-glass-container="true"
          className="kn-drop-surface"
          style={{
            left: menuLeft,
            top: menuTop,
            width: menuWidth,
            height: MENU_H,
            opacity: 0,
            visibility: "hidden",
            pointerEvents: "none",
          }}
        >
          {items.map((item) => {
            if (item.divider) {
              return <div key={item.id} className="kn-drop-divider" role="separator" />;
            }
            const hasSub = Boolean(item.children?.length);
            const selectedChild = hasSub ? item.children?.find((c) => c.selected) : undefined;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                aria-haspopup={hasSub ? "menu" : undefined}
                aria-expanded={hasSub ? activeSubId === item.id : undefined}
                data-td-item={item.id}
                data-danger={item.danger ? "true" : undefined}
                className="kn-drop-row"
              >
                {item.icon ? <span className="kn-drop-row-ico">{item.icon}</span> : null}
                <span className="kn-drop-row-label">{item.label}</span>
                {selectedChild ? (
                  <span className="kn-drop-row-val">{selectedChild.label}</span>
                ) : item.kbd ? (
                  <kbd className="kn-drop-row-kbd">{item.kbd}</kbd>
                ) : null}
                {hasSub ? <ChevronRight className="kn-drop-row-chev" /> : null}
              </button>
            );
          })}
        </div>

        <div
          ref={subFloatRef}
          role="menu"
          aria-label={activeSubItem?.label}
          tabIndex={-1}
          className="kn-sub-float"
          data-glass-container="true"
          aria-hidden={!activeSubItem}
        >
          {activeSubItem ? (
            <>
              <button
                type="button"
                className="kn-sub-head"
                onClick={(e) => {
                  e.stopPropagation();
                  controlsRef.current?.closeSub(false, true);
                }}
              >
                {activeSubItem.icon ? (
                  <span className="kn-drop-row-ico">{activeSubItem.icon}</span>
                ) : null}
                <span className="kn-drop-row-label">{activeSubItem.label}</span>
                <span ref={subChevRef} className="kn-sub-chev" data-sub-chev="true">
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </button>
              <div className="kn-drop-divider" style={{ margin: "2px 0 4px" }} role="separator" />
              <div className="kn-sub-opts">
                {activeSubItem.children?.map((ch) => (
                  <button
                    key={ch.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={Boolean(ch.selected)}
                    className="kn-sub-opt"
                    onClick={(e) => {
                      e.stopPropagation();
                      controlsRef.current?.selectSubOption(activeSubItem.id, ch.value);
                    }}
                  >
                    <span>{ch.label}</span>
                    {ch.selected ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    ) : null}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Re-exported check icon helper for consumers */
export { Check as TeardropCheckIcon };
