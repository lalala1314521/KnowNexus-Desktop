import { bound, smooth, type SdfOpticalEngine, type OpticalQuality } from "./liquidOpticsEngine";

export type TeardropGeom = {
  btnSize: number;
  btnW?: number;
  btnH?: number;
  btnR: number;
  menuWidth: number;
  menuH: number;
  stageH: number;
  btnX: number;
  btnY: number;
  menuLeft: number;
  menuTop: number;
  align: "right" | "left" | "center";
};

/** The trigger and the emerging surface share one refractive contour. */
export function paintTeardrop(
  engine: SdfOpticalEngine,
  surfaceEl: HTMLElement,
  g: TeardropGeom,
  progress: number,
  quality: OpticalQuality,
  reduced: boolean,
  options: { sideways?: boolean; vertical?: boolean; upward?: boolean; keepFilter?: boolean; open: boolean },
) {
  const p = bound(progress, 0, 1.04);
  const cp = bound(p, 0, 1);
  const sp = smooth(cp);
  const sw = smooth(bound((cp - 0.06) / 0.94, 0, 1));
  const dip = reduced ? 0 : Math.sin(cp * Math.PI);
  const neckK = dip > 0.02 ? (options.upward ? 42 : 34) * Math.pow(dip, 0.78) : 0;
  const swingDir = g.align === "center" ? 0 : g.align === "left" ? 1 : -1;

  const startW = g.btnW ?? g.btnSize;
  const startH = g.btnH ?? g.btnSize;
  const curW = startW + (g.menuWidth - startW) * sw;
  const curH = startH + (g.menuH - startH) * sp;
  const targetR = options.upward ? 24 : 22;
  const curR = g.btnR + (targetR - g.btnR) * sp;

  const finalCx = g.menuLeft + g.menuWidth * 0.5;
  const finalCy = -g.stageH * 0.5 + g.menuTop + g.menuH * 0.5;
  const curCx =
    g.btnX +
    (finalCx - g.btnX) * sp +
    dip * (options.upward ? 0 : options.sideways ? 26 : options.vertical ? 4 : 10) * swingDir;
  const curCy =
    g.btnY +
    (finalCy - g.btnY) * sp +
    dip * (options.upward ? -20 : options.sideways ? 0 : options.vertical ? 18 : 32);

  const orbScale = cp < 0.72 ? 1 : bound(1 - (cp - 0.72) / 0.28, 0, 1);

  engine.paint(
    {
      kind: "capsule",
      x: g.btnX,
      y: g.btnY,
      width: startW * Math.max(0.22, orbScale),
      height: startH * Math.max(0.22, orbScale),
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
      shadowOpacity: options.sideways || options.vertical || options.upward ? 0 : 1,
      quality,
    },
  );

  const contentAlpha = bound((cp - 0.16) / 0.65, 0, 1);
  const defocusPx = reduced ? 0 : Math.max(0, (1 - bound((cp - 0.3) / 0.65, 0, 1)) * 11);
  const sx = curW / Math.max(1, g.menuWidth);
  const sy = curH / Math.max(1, g.menuH);
  const tx = curCx - curW * 0.5 - g.menuLeft;
  const ty = curCy + g.stageH * 0.5 - curH * 0.5 - g.menuTop;

  surfaceEl.style.opacity = contentAlpha.toFixed(3);
  surfaceEl.style.visibility = options.open || cp > 0.01 ? "visible" : "hidden";
  surfaceEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  if (defocusPx > 0.25) {
    surfaceEl.style.filter = `blur(${defocusPx.toFixed(2)}px)`;
  } else if (!options.keepFilter) {
    surfaceEl.style.filter = "";
  }
  surfaceEl.style.pointerEvents = options.open && cp > 0.65 ? "auto" : "none";
  return cp;
}
