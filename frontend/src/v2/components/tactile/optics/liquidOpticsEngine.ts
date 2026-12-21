/**
 * KnowNexus × Apple WWDC25 Liquid Glass — Optical SDF & Snell Refraction Engine
 *
 * Full-fidelity visual pipeline (unthrottled effect priority):
 * 1. Exact 128-sample Snell's Law 1D LUT (`squircle` | `lip` | `lens`)
 * 2. Real 3D Schlick Fresnel (`F0 + (1 - F0) * (1 - N·V)^5`)
 * 3. Crisp Retina bilinear UV normal map + dirty bounding-box updates
 * 4. 3-channel Cauchy RGB chromatic dispersion SVG displacement filter +
 *    neutral single-channel fast filter for quiet resting glass bars
 * 5. Pure Neutral Obsidian Dark & Daylight White Fresnel calibration
 * 6. Live user-tunable optical parameters (IOR offset, refraction & dispersion strength)
 */

export type OpticalProfile = "squircle" | "lip" | "lens";
export type OpticalMode = "clear" | "regular" | "matte" | "menu";
export type OpticalQuality = "motion" | "settle";

export type OpticalShape = {
  kind?: "capsule" | "roundRect";
  x: number;
  y?: number;
  width: number;
  height: number;
  radius?: number;
};

export type OpticalPaintOptions = {
  mode?: OpticalMode;
  bend?: number;
  frost?: number;
  blend?: number;
  glint?: number;
  force?: number;
  point?: number;
  bevelWidth?: number;
  profile?: OpticalProfile;
  ior?: number;
  chromatic?: number;
  dispersionSplit?: number;
  customBg?: string | null;
  topSilk?: number;
  rimOpacity?: number;
  shadowOpacity?: number;
  quality?: OpticalQuality;
};

export type OpticalEngineConfig = {
  maxPitch?: number;
  motionPitch?: number;
  uvMotionScale?: number;
  uvSettleScale?: number;
};

export type OpticalTuning = {
  /** Multiplier for displacement refraction bend (0.5 – 1.8). */
  refractionStrength: number;
  /** Multiplier for Cauchy rainbow RGB dispersion (0 – 1.6). */
  dispersionStrength: number;
  /** Multiplier for rim & Schlick Fresnel sheen (0.5 – 1.5). */
  rimStrength: number;
};

type SnellLUT = {
  readonly bend: Float32Array;
  readonly nz: Float32Array;
  readonly slopeNorm: Float32Array;
};

type DirtyBox = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};

export type SdfOpticalEngine = {
  paint: (shapeA: OpticalShape, shapeB: OpticalShape | null, opts?: OpticalPaintOptions) => void;
  invalidate: () => void;
};

const TUNING_KEY = "nexus-v2-optical-tuning-v1";
const DEFAULT_TUNING: OpticalTuning = {
  refractionStrength: 1.0,
  dispersionStrength: 1.0,
  rimStrength: 1.0,
};

let cachedTuning: OpticalTuning | null = null;
const tuningListeners = new Set<(next: OpticalTuning) => void>();

export function bound(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function smooth(x: number): number {
  const t = bound(x, 0, 1);
  return t * t * (3 - 2 * t);
}

function smootherstep(t: number): number {
  const x = bound(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function getOpticalTuning(): OpticalTuning {
  if (cachedTuning) return cachedTuning;
  if (typeof window === "undefined") {
    cachedTuning = { ...DEFAULT_TUNING };
    return cachedTuning;
  }
  try {
    const raw = window.localStorage.getItem(TUNING_KEY);
    if (!raw) {
      cachedTuning = { ...DEFAULT_TUNING };
      return cachedTuning;
    }
    const parsed = JSON.parse(raw) as Partial<OpticalTuning>;
    cachedTuning = {
      refractionStrength: bound(
        typeof parsed.refractionStrength === "number" ? parsed.refractionStrength : 1.0,
        0.5,
        1.8,
      ),
      dispersionStrength: bound(
        typeof parsed.dispersionStrength === "number" ? parsed.dispersionStrength : 1.0,
        0,
        1.6,
      ),
      rimStrength: bound(
        typeof parsed.rimStrength === "number" ? parsed.rimStrength : 1.0,
        0.5,
        1.5,
      ),
    };
  } catch {
    cachedTuning = { ...DEFAULT_TUNING };
  }
  return cachedTuning;
}

export function setOpticalTuning(patch: Partial<OpticalTuning>): OpticalTuning {
  const cur = getOpticalTuning();
  const next: OpticalTuning = {
    refractionStrength: bound(patch.refractionStrength ?? cur.refractionStrength, 0.5, 1.8),
    dispersionStrength: bound(patch.dispersionStrength ?? cur.dispersionStrength, 0, 1.6),
    rimStrength: bound(patch.rimStrength ?? cur.rimStrength, 0.5, 1.5),
  };
  cachedTuning = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(TUNING_KEY, JSON.stringify(next));
    } catch {
      // Ignore restricted storage errors.
    }
  }
  for (const listener of tuningListeners) {
    listener(next);
  }
  return next;
}

export function subscribeOpticalTuning(listener: (next: OpticalTuning) => void): () => void {
  tuningListeners.add(listener);
  return () => {
    tuningListeners.delete(listener);
  };
}

export function isDomDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute("data-theme") === "dark";
}

export function supportsOpticalBackdrop(): boolean {
  if (typeof window === "undefined" || typeof CSS === "undefined") return false;
  return (
    CSS.supports("backdrop-filter", 'url("#optical")') &&
    Boolean((window as unknown as { SVGFEDisplacementMapElement?: unknown }).SVGFEDisplacementMapElement) &&
    !/Firefox\//.test(navigator.userAgent)
  );
}

const LUT_SIZE = 128;
const snellCache = new Map<string, SnellLUT>();

function surfaceHeight(x: number, profile: OpticalProfile): number {
  const u = bound(x, 0, 1);
  const inv = 1 - u;
  if (profile === "lens") {
    return Math.sqrt(Math.max(0, 1 - inv * inv));
  }
  const squircle = Math.pow(Math.max(0, 1 - inv * inv * inv * inv), 0.25);
  if (profile === "lip") {
    const concave = Math.pow(inv, 2.2) * -0.18;
    const blend = smootherstep(u);
    return squircle * (1 - blend) + (0.9 + concave) * blend;
  }
  return squircle;
}

export function getSnellLUT(profile: OpticalProfile = "squircle", ior = 1.5): SnellLUT {
  const qIor = Math.round(bound(ior, 1.1, 2.0) * 50) / 50;
  const key = `${profile}:${qIor}`;
  const hit = snellCache.get(key);
  if (hit) return hit;

  const bend = new Float32Array(LUT_SIZE);
  const nz = new Float32Array(LUT_SIZE);
  const slopeNorm = new Float32Array(LUT_SIZE);
  const rawShift = new Float32Array(LUT_SIZE);
  const eps = 1 / (LUT_SIZE * 2);
  let maxShift = 1e-4;

  for (let i = 0; i < LUT_SIZE; i += 1) {
    const x = i / (LUT_SIZE - 1);
    const h0 = surfaceHeight(Math.max(0, x - eps), profile);
    const h1 = surfaceHeight(Math.min(1, x + eps), profile);
    const h = surfaceHeight(x, profile);
    const dhdX = Math.max(-10, Math.min(10, (h1 - h0) / (2 * eps))) * 0.42;
    const theta1 = Math.atan(dhdX);
    const sinT2 = bound(Math.sin(theta1) / qIor, -0.99, 0.99);
    const theta2 = Math.asin(sinT2);
    const shift = Math.tan(theta1 - theta2) * (h * 0.72 + 0.28);
    rawShift[i] = shift;
    if (Math.abs(shift) > maxShift) maxShift = Math.abs(shift);

    const nLen = Math.sqrt(dhdX * dhdX + 1);
    slopeNorm[i] = bound(dhdX / nLen, -0.98, 0.98);
    nz[i] = bound(1 / nLen, 0.14, 1);
  }

  for (let i = 0; i < LUT_SIZE; i += 1) {
    const x = i / (LUT_SIZE - 1);
    const flatFade = 1 - smootherstep((x - 0.72) / 0.28);
    bend[i] = bound((rawShift[i] / maxShift) * flatFade, -1, 1);
  }
  const lut: SnellLUT = { bend, nz, slopeNorm };
  snellCache.set(key, lut);
  return lut;
}

const SVG_NS = "http://www.w3.org/2000/svg";

export function buildFastRefractionSvg(filterId: string, w = 360, h = 110): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;inset:0;pointer-events:none";
  svg.innerHTML = `
    <filter id="${filterId}" data-part="optical" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
      <feImage data-part="normalMap" result="normal" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none"/>
      <feDisplacementMap data-part="dispG" in="SourceGraphic" in2="normal" scale="20" xChannelSelector="R" yChannelSelector="G" result="sharpDisp"/>
      <feGaussianBlur data-part="diffuse" in="sharpDisp" stdDeviation="1.4" result="softDisp"/>
      <feColorMatrix in="normal" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="centerMask"/>
      <feComposite in="softDisp" in2="centerMask" operator="in" result="centerGlass"/>
      <feMerge>
        <feMergeNode in="sharpDisp"/>
        <feMergeNode in="centerGlass"/>
      </feMerge>
    </filter>
  `;
  return svg;
}

export function buildChromaticRefractionSvg(filterId: string, w = 360, h = 110): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;inset:0;pointer-events:none";
  svg.innerHTML = `
    <filter id="${filterId}" data-part="optical" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
      <feImage data-part="normalMap" result="normal" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none"/>
      <feDisplacementMap data-part="dispR" in="SourceGraphic" in2="normal" scale="24" xChannelSelector="R" yChannelSelector="G" result="rawR"/>
      <feDisplacementMap data-part="dispG" in="SourceGraphic" in2="normal" scale="20" xChannelSelector="R" yChannelSelector="G" result="rawG"/>
      <feDisplacementMap data-part="dispB" in="SourceGraphic" in2="normal" scale="16" xChannelSelector="R" yChannelSelector="G" result="rawB"/>
      <feColorMatrix in="rawR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR"/>
      <feColorMatrix in="rawG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG"/>
      <feColorMatrix in="rawB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB"/>
      <feComposite in="chR" in2="chG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="chRG"/>
      <feComposite in="chRG" in2="chB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="sharpDisp"/>
      <feGaussianBlur data-part="diffuse" in="sharpDisp" stdDeviation="1.4" result="softDisp"/>
      <feColorMatrix in="normal" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="centerMask"/>
      <feComposite in="softDisp" in2="centerMask" operator="in" result="centerGlass"/>
      <feMerge>
        <feMergeNode in="sharpDisp"/>
        <feMergeNode in="centerGlass"/>
      </feMerge>
    </filter>
  `;
  return svg;
}

function evalShape(X: number, Y: number, s: OpticalShape): { d: number; nx: number; ny: number } {
  if (s.kind === "roundRect") {
    const hw = s.width * 0.5;
    const hh = s.height * 0.5;
    const r = Math.min(s.radius ?? 26, hw, hh);
    const dx = X - s.x;
    const dy = Y - (s.y ?? 0);
    const ax = Math.abs(dx) - (hw - r);
    const ay = Math.abs(dy) - (hh - r);
    const ox = Math.max(ax, 0);
    const oy = Math.max(ay, 0);
    if (ox > 0 || oy > 0) {
      const len = Math.hypot(ox, oy) || 1e-4;
      return {
        d: len - r,
        nx: (dx < 0 ? -1 : 1) * (ox / len),
        ny: (dy < 0 ? -1 : 1) * (oy / len),
      };
    }
    if (ax > ay) {
      return { d: ax - r, nx: dx < 0 ? -1 : 1, ny: 0 };
    }
    return { d: ay - r, nx: 0, ny: dy < 0 ? -1 : 1 };
  }

  const rad = s.height * 0.5;
  const x0 = s.x - Math.max(0, s.width * 0.5 - rad);
  const x1 = s.x + Math.max(0, s.width * 0.5 - rad);
  const cx = X - bound(X, x0, x1);
  const cy = Y - (s.y ?? 0);
  const len = Math.hypot(cx, cy) || 1e-4;
  return {
    d: len - rad,
    nx: cx / len,
    ny: cy / len,
  };
}

function computeDirtyBox(
  shapeA: OpticalShape,
  shapeB: OpticalShape | null,
  hasB: boolean,
  pad: number,
  bw: number,
  bh: number,
): DirtyBox {
  let minX = shapeA.x - shapeA.width * 0.5;
  let maxX = shapeA.x + shapeA.width * 0.5;
  let minY = (shapeA.y ?? 0) - shapeA.height * 0.5;
  let maxY = (shapeA.y ?? 0) + shapeA.height * 0.5;
  if (hasB && shapeB) {
    minX = Math.min(minX, shapeB.x - shapeB.width * 0.5);
    maxX = Math.max(maxX, shapeB.x + shapeB.width * 0.5);
    minY = Math.min(minY, (shapeB.y ?? 0) - shapeB.height * 0.5);
    maxY = Math.max(maxY, (shapeB.y ?? 0) + shapeB.height * 0.5);
  }
  const cy = bh * 0.5;
  return {
    x0: Math.max(0, Math.floor(minX - pad)),
    x1: Math.min(bw, Math.ceil(maxX + pad)),
    y0: Math.max(0, Math.floor(minY + cy - pad)),
    y1: Math.min(bh, Math.ceil(maxY + cy + pad)),
  };
}

/**
 * Full-fidelity 2D SDF + Snell LUT + Schlick Fresnel + Cauchy RGB Dispersion Engine.
 */
export function createSdfOpticalEngine(
  rootEl: HTMLElement,
  filterId: string,
  config: OpticalEngineConfig = {},
): SdfOpticalEngine | null {
  const {
    maxPitch = 1.85,
    motionPitch = 1.25,
    uvMotionScale = 0.68,
    uvSettleScale = 0.92,
  } = config;

  const base = rootEl.querySelector<HTMLElement>('[data-part="lensBase"]');
  const rim = rootEl.querySelector<HTMLCanvasElement>('[data-part="rim"]');
  const opticalFilter = rootEl.querySelector<SVGFilterElement>('[data-part="optical"]');
  const normalNode = rootEl.querySelector<SVGFEImageElement>('[data-part="normalMap"]');
  const dispR = rootEl.querySelector<SVGFEDisplacementMapElement>('[data-part="dispR"]');
  const dispG = rootEl.querySelector<SVGFEDisplacementMapElement>('[data-part="dispG"]');
  const dispB = rootEl.querySelector<SVGFEDisplacementMapElement>('[data-part="dispB"]');
  const diffuseNode = rootEl.querySelector<SVGFEGaussianBlurElement>('[data-part="diffuse"]');

  if (!base || !rim || !opticalFilter || !normalNode || !diffuseNode) return null;
  const ctx = rim.getContext("2d", { alpha: true });
  const uv = document.createElement("canvas");
  const uvCtx = uv.getContext("2d", { alpha: true });
  if (!ctx || !uvCtx) return null;

  let width = 0;
  let height = 0;
  let pitch = 1;
  let uvPitch = 0.8;
  let w = 0;
  let h = 0;
  let uw = 0;
  let uh = 0;
  let mapData: ImageData | null = null;
  let lightData: ImageData | null = null;
  let oldGeom = "";
  let oldFilter = "";
  let lastQuality = "";
  let prevRimBox: DirtyBox | null = null;
  let prevUvBox: DirtyBox | null = null;

  const prep = (quality: OpticalQuality): boolean => {
    const bw = Math.round(base.offsetWidth);
    const bh = Math.round(base.offsetHeight);
    if (bw < 16 || bh < 16) return false;
    if (width === bw && height === bh && mapData && lightData && lastQuality === quality) return true;
    width = bw;
    height = bh;
    lastQuality = quality;
    opticalFilter.setAttribute("width", String(width));
    opticalFilter.setAttribute("height", String(height));
    normalNode.setAttribute("width", String(width));
    normalNode.setAttribute("height", String(height));

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1.5 : 1.5;
    pitch =
      quality === "motion"
        ? Math.min(motionPitch, Math.max(0.95, dpr * 0.82))
        : Math.min(maxPitch, Math.max(1.25, dpr));
    uvPitch = quality === "motion" ? uvMotionScale : Math.min(uvSettleScale, Math.max(0.75, dpr * 0.72));

    w = rim.width = Math.max(16, Math.round(width * pitch));
    h = rim.height = Math.max(16, Math.round(height * pitch));
    uw = uv.width = Math.max(12, Math.round(width * uvPitch));
    uh = uv.height = Math.max(12, Math.round(height * uvPitch));
    mapData = uvCtx.createImageData(uw, uh);
    lightData = ctx.createImageData(w, h);
    prevRimBox = null;
    prevUvBox = null;
    oldGeom = "";
    oldFilter = "";
    return true;
  };

  const paint = (
    shapeA: OpticalShape,
    shapeB: OpticalShape | null,
    opts: OpticalPaintOptions = {},
  ): void => {
    const quality: OpticalQuality = opts.quality ?? "settle";
    if (!prep(quality) || !mapData || !lightData) return;

    const tuning = getOpticalTuning();
    const dark = isDomDark();
    const {
      mode = "regular",
      bend = 10,
      frost = 1.4,
      blend = 28,
      glint = 0,
      force = 0,
      point = width * 0.5,
      bevelWidth = 11.5,
      profile = "squircle",
      ior = 1.5,
      chromatic = 0,
      dispersionSplit = 0.14,
      customBg = null,
      topSilk = 0,
      rimOpacity = 1.0,
      shadowOpacity = 1.0,
    } = opts;

    const effBend = bend * tuning.refractionStrength;
    const effChromatic = bound(chromatic * tuning.dispersionStrength, 0, 1.35);
    const effDispSplit = dispersionSplit * tuning.dispersionStrength;
    const effRimOpacity = rimOpacity * tuning.rimStrength;

    const lut = getSnellLUT(profile, ior);
    const matte = mode === "matte";
    const clear = mode === "clear";
    const menu = mode === "menu";
    const warp = supportsOpticalBackdrop() && !matte;

    const fKey = [
      mode,
      effBend.toFixed(1),
      frost.toFixed(1),
      ior.toFixed(2),
      effDispSplit.toFixed(2),
      dark ? "1" : "0",
      customBg ?? "",
    ].join(",");

    if (fKey !== oldFilter) {
      oldFilter = fKey;
      const iorScale = bound((ior - 1.0) / 0.5, 0.28, 1.85);
      const sBase = effBend * iorScale * (clear ? 2.45 : menu ? 1.55 : 2.05);
      if (dispR) dispR.setAttribute("scale", (sBase * (1 + effDispSplit)).toFixed(2));
      if (dispG) dispG.setAttribute("scale", sBase.toFixed(2));
      if (dispB) dispB.setAttribute("scale", (sBase * Math.max(0.25, 1 - effDispSplit)).toFixed(2));
      diffuseNode.setAttribute("stdDeviation", String(frost));

      const sat = clear ? 1.52 : menu ? 1.28 : matte ? 1.08 : 1.34;
      const bri = dark ? (clear ? 1.12 : menu ? 1.05 : 1.06) : clear ? 1.02 : 1.03;
      const bf =
        (warp ? `url("#${filterId}")` : `blur(${clear ? 2 : 16}px)`) +
        ` saturate(${sat}) brightness(${bri})`;
      base.style.backdropFilter = bf;
      base.style.setProperty("-webkit-backdrop-filter", bf);

      if (customBg) {
        base.style.background = customBg;
      } else if (dark) {
        base.style.background = menu
          ? "rgba(36, 38, 42, 0.76)"
          : matte
            ? "rgba(34, 36, 40, 0.64)"
            : clear
              ? "rgba(255, 255, 255, 0.04)"
              : "rgba(30, 32, 36, 0.48)";
      } else {
        base.style.background = menu
          ? "rgba(248, 249, 252, 0.84)"
          : matte
            ? "rgba(248, 250, 252, 0.72)"
            : clear
              ? "rgba(255, 255, 255, 0.09)"
              : "rgba(252, 253, 255, 0.44)";
      }
    }

    const hasB = Boolean(shapeB && shapeB.width > 1 && shapeB.height > 1);
    const qMul = quality === "motion" ? 5 : 10;
    const gKey = [
      quality,
      profile,
      Math.round(ior * 50),
      shapeA.kind ?? "c",
      Math.round(shapeA.x * qMul),
      Math.round((shapeA.y ?? 0) * qMul),
      Math.round(shapeA.width * qMul),
      Math.round(shapeA.height * qMul),
      Math.round((shapeA.radius ?? 0) * qMul),
      hasB && shapeB ? shapeB.kind ?? "c" : "n",
      hasB && shapeB ? Math.round(shapeB.x * qMul) : 0,
      hasB && shapeB ? Math.round((shapeB.y ?? 0) * qMul) : 0,
      hasB && shapeB ? Math.round(shapeB.width * qMul) : 0,
      hasB && shapeB ? Math.round(shapeB.height * qMul) : 0,
      hasB && shapeB ? Math.round((shapeB.radius ?? 0) * qMul) : 0,
      Math.round(blend * qMul),
      Math.round(bevelWidth * qMul),
    ].join("/");
    const updateMap = oldGeom !== gKey;
    oldGeom = gKey;

    const invK = 1 / Math.max(0.5, blend);
    const lx1 = bound(-0.56 + glint * 0.55, -0.92, 0.92);
    const ly1 = -Math.sqrt(Math.max(0.08, 1 - lx1 * lx1));
    const lx2 = -lx1 * 0.92;
    const ly2 = -ly1 * 0.92;
    const shadowPad = shadowOpacity > 0.01 ? 24 : 2;
    const box = computeDirtyBox(shapeA, shapeB, hasB, shadowPad, width, height);
    const useBlend = hasB && blend > 0.8;

    // 1. UV Normal Map pass
    if (updateMap) {
      const A = mapData.data;
      const ux0 = Math.max(0, Math.floor(box.x0 * uvPitch));
      const ux1 = Math.min(uw, Math.ceil(box.x1 * uvPitch));
      const uy0 = Math.max(0, Math.floor(box.y0 * uvPitch));
      const uy1 = Math.min(uh, Math.ceil(box.y1 * uvPitch));

      if (prevUvBox) {
        uvCtx.clearRect(prevUvBox.x0, prevUvBox.y0, prevUvBox.x1 - prevUvBox.x0, prevUvBox.y1 - prevUvBox.y0);
      }

      for (let y = uy0; y < uy1; y += 1) {
        const Y = ((y + 0.5) * height) / uh - height * 0.5;
        let i = (y * uw + ux0) * 4;
        for (let x = ux0; x < ux1; x += 1, i += 4) {
          const X = ((x + 0.5) * width) / uw;
          const sA = evalShape(X, Y, shapeA);
          let d = sA.d;
          let nx = sA.nx;
          let ny = sA.ny;
          if (hasB && shapeB) {
            const sB = evalShape(X, Y, shapeB);
            if (useBlend) {
              const t = bound(0.5 + 0.5 * (sB.d - sA.d) * invK, 0, 1);
              d = sB.d + (sA.d - sB.d) * t - blend * t * (1 - t);
              nx = t * sA.nx + (1 - t) * sB.nx;
              ny = t * sA.ny + (1 - t) * sB.ny;
              const nLen = Math.sqrt(nx * nx + ny * ny) || 1;
              nx /= nLen;
              ny /= nLen;
            } else if (sB.d < sA.d) {
              d = sB.d;
              nx = sB.nx;
              ny = sB.ny;
            }
          }
          if (d > 0.7) {
            A[i + 3] = 0;
            continue;
          }
          const depth = d < 0 ? -d : 0;
          const normX = depth < bevelWidth ? depth / bevelWidth : 1;
          const li = Math.min(LUT_SIZE - 1, (normX * (LUT_SIZE - 1)) | 0);
          const edgeBend = lut.bend[li];
          const blurClear = normX < 1 ? 1 - normX * normX * (3 - 2 * normX) : 0;
          const cover = bound(0.5 - d * uvPitch * 1.35, 0, 1);
          A[i] = bound(128 + 126 * nx * edgeBend, 0, 255);
          A[i + 1] = bound(128 + 126 * ny * edgeBend, 0, 255);
          A[i + 2] = bound(255 * (1 - 0.94 * blurClear), 0, 255);
          A[i + 3] = cover * 255;
        }
      }
      prevUvBox = { x0: ux0, y0: uy0, x1: ux1, y1: uy1 };
      if (ux1 > ux0 && uy1 > uy0) {
        uvCtx.putImageData(mapData, 0, 0, ux0, uy0, ux1 - ux0, uy1 - uy0);
      }
      const url = uv.toDataURL("image/png");
      normalNode.setAttribute("href", url);
      base.style.maskImage = `url("${url}")`;
      base.style.setProperty("-webkit-mask-image", `url("${url}")`);
      base.style.maskSize = "100% 100%";
    }

    // 2. Schlick Fresnel Rim + Cauchy Rainbow Prism + Grounded Shadow pass
    const L = lightData.data;
    const rx0 = Math.max(0, Math.floor(box.x0 * pitch));
    const rx1 = Math.min(w, Math.ceil(box.x1 * pitch));
    const ry0 = Math.max(0, Math.floor(box.y0 * pitch));
    const ry1 = Math.min(h, Math.ceil(box.y1 * pitch));
    if (prevRimBox) {
      ctx.clearRect(prevRimBox.x0, prevRimBox.y0, prevRimBox.x1 - prevRimBox.x0, prevRimBox.y1 - prevRimBox.y0);
    }

    const invW = width / w;
    const invH = height / h;
    const halfH = height * 0.5;
    const hasChrom = effChromatic > 0.02;
    const silkDenX = 1 / (width * 0.42);
    const silkDenY = 1 / (height * 0.3);
    const silkCenterX = width * 0.52;
    const silkCenterY = -height * 0.42;

    for (let y = ry0; y < ry1; y += 1) {
      const Y = (y + 0.5) * invH - halfH;
      const yShade = bound(0.88 + Y * 0.008, 0.45, 1.35);
      const ySoftShift = Y > 0 ? Y * 0.14 : 0;
      let i = (y * w + rx0) * 4;
      for (let x = rx0; x < rx1; x += 1, i += 4) {
        const X = (x + 0.5) * invW;
        const sA = evalShape(X, Y, shapeA);
        let d = sA.d;
        let nx = sA.nx;
        let ny = sA.ny;

        if (hasB && shapeB) {
          const sB = evalShape(X, Y, shapeB);
          if (useBlend) {
            const t = bound(0.5 + 0.5 * (sB.d - sA.d) * invK, 0, 1);
            d = sB.d + (sA.d - sB.d) * t - blend * t * (1 - t);
            nx = t * sA.nx + (1 - t) * sB.nx;
            ny = t * sA.ny + (1 - t) * sB.ny;
            const nLen = Math.sqrt(nx * nx + ny * ny) || 1;
            nx /= nLen;
            ny /= nLen;
          } else if (sB.d < sA.d) {
            d = sB.d;
            nx = sB.nx;
            ny = sB.ny;
          }
        }

        if (d > shadowPad) {
          L[i + 3] = 0;
          continue;
        }

        const cover = bound(0.5 - d * pitch, 0, 1);
        if (d > 0.7) {
          if (shadowOpacity <= 0.01) {
            L[i + 3] = 0;
            continue;
          }
          const soft = bound(1 - (d - ySoftShift) * 0.04545, 0, 1);
          const tight = d < 3.8 ? 1 - d * 0.263 : 0;
          L[i] = dark ? 0 : 12;
          L[i + 1] = dark ? 0 : 18;
          L[i + 2] = dark ? 0 : 30;
          const aShadow =
            ((dark ? 0.3 : 0.065) * soft * soft * soft +
              (dark ? 0.22 : 0.07) * tight * tight) *
            shadowOpacity;
          L[i + 3] = 255 * aShadow * yShade;
          continue;
        }

        const depth = d < 0 ? -d : 0;
        if (!hasChrom && topSilk <= 0 && depth > 7.0) {
          L[i + 3] = 0;
          continue;
        }

        const li = Math.min(LUT_SIZE - 1, ((depth < bevelWidth ? depth / bevelWidth : 1) * (LUT_SIZE - 1)) | 0);
        const NdotV = lut.nz[li];
        const oneMinus = 1 - NdotV;
        const om2 = oneMinus * oneMinus;
        const schlick = 0.04 + 0.96 * (om2 * om2 * oneMinus);

        const nd1 = Math.max(0, nx * lx1 + ny * ly1);
        const nd2 = Math.max(0, nx * lx2 + ny * ly2);
        const spec1 = nd1 * nd1 * nd1;
        const spec2 = nd2 * nd2 * nd2 * 0.68;
        const fresnelRing = depth < 1.5 ? 1 - depth * 0.6667 : 0;
        const causticBand = depth < 6.4 && depth > 0.6 ? 1 - Math.abs(depth - 3.3) * 0.34 : 0;
        const innerCaustic = causticBand * (0.2 * spec1 + 0.16 * spec2 + schlick * 0.18);
        const undercutBand = depth < 4.8 && depth > 0.7 ? 1 - Math.abs(depth - 2.7) * 0.48 : 0;
        const dxp = X - point;
        const localTouch = dxp > -96 && dxp < 96 ? 1 - Math.abs(dxp) * 0.0104 : 0;

        let silkGlow = 0;
        if (topSilk > 0 && depth > 1.2) {
          const sdx = (X - silkCenterX) * silkDenX;
          const sdy = (Y - silkCenterY) * silkDenY;
          const topDist2 = sdx * sdx + sdy * sdy;
          if (topDist2 < 1) {
            const sg = 1 - Math.sqrt(topDist2);
            silkGlow = topSilk * sg * sg * (dark ? 0.12 : 0.18);
          }
        }

        let prR = 0;
        let prG = 0;
        let prB = 0;
        let prAlpha = 0;
        if (hasChrom && depth < 7.8) {
          const absNy = ny < 0 ? -ny : ny;
          const lipFactor = absNy * Math.sqrt(absNy + 1e-4);
          const outerCyan = Math.max(0, 1 - Math.abs(depth - 1.35) * 0.68) * lipFactor * effChromatic;
          const midAmber = Math.max(0, 1 - Math.abs(depth - 3.0) * 0.62) * lipFactor * effChromatic;
          const innerViolet = Math.max(0, 1 - Math.abs(depth - 4.4) * 0.58) * lipFactor * effChromatic;
          const bandA = ny < 0 ? outerCyan : midAmber;
          const bandB = ny < 0 ? midAmber : outerCyan;
          prR = bandB * 255 + innerViolet * 195 + bandA * 52;
          prG = bandB * 144 + bandA * 218 + innerViolet * 92;
          prB = bandA * 255 + innerViolet * 255 + bandB * 48;
          prAlpha = bound(outerCyan * 0.94 + midAmber * 0.88 + innerViolet * 0.44, 0, 0.96);
        }

        const baseRim =
          fresnelRing *
            ((dark ? 0.52 : 0.68) * spec1 +
              (dark ? 0.4 : 0.52) * spec2 +
              (dark ? 0.13 : 0.12)) +
          schlick * fresnelRing * (dark ? 0.34 : 0.24);
        const brightEdge =
          (baseRim + innerCaustic + force * localTouch * localTouch * 0.18 * fresnelRing) *
            effRimOpacity +
          silkGlow;
        const darkUndercut = undercutBand * (dark ? 0.3 : 0.12) * (1 - spec1 * 0.75 - spec2 * 0.5);
        const net = matte ? fresnelRing * (dark ? 0.22 : 0.18) : brightEdge - darkUndercut;

        if (prAlpha > 0.08) {
          const wBoost = net > 0 ? net : 0;
          const invP = 1 - prAlpha * 0.74;
          L[i] = bound(prR * 0.94 + 252 * wBoost * invP, 0, 255);
          L[i + 1] = bound(prG * 0.94 + 253 * wBoost * invP, 0, 255);
          L[i + 2] = bound(prB * 0.94 + 255 * wBoost * invP, 0, 255);
          L[i + 3] = bound(255 * cover * Math.min(1, prAlpha > wBoost ? prAlpha : wBoost), 0, 255);
        } else if (net >= 0) {
          L[i] = dark ? 246 : 255;
          L[i + 1] = dark ? 248 : 255;
          L[i + 2] = dark ? 250 : 255;
          L[i + 3] = bound(255 * cover * (net < 0.95 ? net : 0.95), 0, 255);
        } else {
          L[i] = dark ? 4 : 18;
          L[i + 1] = dark ? 5 : 22;
          L[i + 2] = dark ? 8 : 32;
          L[i + 3] = bound(255 * cover * (-net < 0.75 ? -net : 0.75), 0, 255);
        }
      }
    }

    prevRimBox = { x0: rx0, y0: ry0, x1: rx1, y1: ry1 };
    if (rx1 > rx0 && ry1 > ry0) {
      ctx.putImageData(lightData, 0, 0, rx0, ry0, rx1 - rx0, ry1 - ry0);
    }
  };

  return {
    paint,
    invalidate() {
      oldGeom = "";
      oldFilter = "";
      lastQuality = "";
    },
  };
}
