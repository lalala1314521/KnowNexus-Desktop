/**
 * Original KnowNexus ("脉络") Cold-Start Boot Ceremony: "Meridians of Thought".
 *
 * Visual language tailored exclusively to KnowNexus:
 * - Organic 60fps silk light-meridians (Bezier ink/light veins) weaving smoothly
 *   toward a calm central nexus, with quiet luminous sparks at convergence points.
 * - Concentric ink-in-water optical ripple halo behind a refined editorial lockup
 *   crowned by KnowNexus's signature vermilion Ex-Libris micro-seal ("脉").
 * - Seamless Light (Daylight Rice-Paper & Cobalt/Celadon Ink) and Dark (Obsidian
 *   Night Reading & Moonlit Sapphire Veins) continuity matching saved user theme.
 *
 * Zero external assets, zero dependencies, CSP-compliant, reduced-motion safe.
 */

const SPLASH_ID = "kn-boot-splash";
const STYLE_ID = "kn-boot-splash-style";
const THEME_KEY = "nexus-v2-theme";

declare global {
  interface Window {
    __knDismissBootSplash?: () => void;
  }
}

export function isBootSplashPreviewMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const val = new URLSearchParams(window.location.search).get("splash");
    return val === "preview" || val === "dark" || val === "light";
  } catch {
    return false;
  }
}

function resolveBootTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  try {
    const q = new URLSearchParams(window.location.search).get("splash");
    if (q === "dark" || q === "light") return q;
  } catch {
    // ignore
  }
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // ignore
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function mountBootSplash(options: { statusText?: string; preview?: boolean } = {}): () => void {
  if (typeof document === "undefined" || typeof window === "undefined") return () => {};
  const preview = Boolean(options.preview);
  if (document.getElementById(SPLASH_ID)) {
    return () => window.__knDismissBootSplash?.();
  }

  const theme = resolveBootTheme();
  const isDark = theme === "dark";
  const reducedMotion =
    document.documentElement.getAttribute("data-reduced-motion") === "true" ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes knMeridianBreath {
      0%, 100% { transform: scaleX(0.32); opacity: 0.42; }
      50% { transform: scaleX(1); opacity: 0.95; }
    }
    @keyframes knMeridianReveal {
      from { opacity: 0; transform: translate3d(0, 12px, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes knSealStamp {
      0% { opacity: 0; transform: scale(1.22) rotate(-6deg); }
      65% { opacity: 1; transform: scale(0.97) rotate(0.5deg); }
      100% { opacity: 1; transform: scale(1) rotate(0deg); }
    }
    #${SPLASH_ID} {
      position: fixed;
      inset: 0;
      z-index: 99999;
      overflow: hidden;
      background: ${isDark ? "#0b0d13" : "#f5f4f0"};
      color: ${isDark ? "#eef1f7" : "#171c26"};
      user-select: none;
      font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
      opacity: 1;
      transform: scale(1);
      transition: opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 460ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    #${SPLASH_ID}[data-leaving="true"] {
      opacity: 0;
      transform: scale(1.022);
      pointer-events: none;
    }
    #${SPLASH_ID} .kn-sp-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      pointer-events: none;
    }
    #${SPLASH_ID} .kn-sp-veil {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: ${
        isDark
          ? "radial-gradient(ellipse 68% 64% at 50% 50%, rgba(11,13,19,0.06) 12%, rgba(11,13,19,0.52) 68%, rgba(8,10,15,0.92) 100%)"
          : "radial-gradient(ellipse 68% 64% at 50% 50%, rgba(245,244,240,0.28) 12%, rgba(245,244,240,0.42) 66%, rgba(235,236,240,0.82) 100%)"
      };
    }
    #${SPLASH_ID} .kn-sp-center {
      position: relative;
      z-index: 4;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      pointer-events: none;
      animation: knMeridianReveal 680ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    #${SPLASH_ID} .kn-sp-seal {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      display: grid;
      place-items: center;
      font-family: "Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", Georgia, serif;
      font-size: 16px;
      font-weight: 700;
      line-height: 1;
      color: ${isDark ? "#f6ebe8" : "#fffaf8"};
      background: linear-gradient(145deg, #c9453c 0%, #a92e28 100%);
      box-shadow: ${
        isDark
          ? "inset 0 0 0 1.5px rgba(255,235,230,0.34), 0 10px 28px -6px rgba(201,69,60,0.52)"
          : "inset 0 0 0 1.5px rgba(255,250,248,0.42), 0 10px 24px -8px rgba(185,48,42,0.38)"
      };
      animation: knSealStamp 560ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both;
    }
    #${SPLASH_ID} .kn-sp-lockup {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      line-height: 1;
    }
    #${SPLASH_ID} .kn-sp-cn {
      font-family: "Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", Georgia, serif;
      font-size: clamp(30px, 3.4vw, 42px);
      font-weight: 700;
      letter-spacing: 0.1em;
      color: ${isDark ? "#f3f5fa" : "#151923"};
    }
    #${SPLASH_ID} .kn-sp-sep {
      width: 1px;
      height: 22px;
      background: ${isDark ? "rgba(238,241,247,0.2)" : "rgba(21,25,35,0.16)"};
    }
    #${SPLASH_ID} .kn-sp-en {
      font-size: clamp(22px, 2.5vw, 30px);
      font-weight: 600;
      letter-spacing: -0.025em;
      color: ${isDark ? "rgba(232,238,248,0.88)" : "rgba(26,33,48,0.84)"};
    }
    #${SPLASH_ID} .kn-sp-motto {
      font-family: "Source Han Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong", Georgia, serif;
      font-size: 12px;
      letter-spacing: 0.34em;
      padding-left: 0.34em;
      color: ${isDark ? "rgba(182,194,218,0.68)" : "rgba(74,84,104,0.72)"};
    }
    #${SPLASH_ID} .kn-sp-status {
      margin-top: 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 9px;
      font-size: 11.5px;
      letter-spacing: 0.08em;
      color: ${isDark ? "rgba(164,178,204,0.68)" : "rgba(88,98,118,0.76)"};
    }
    #${SPLASH_ID} .kn-sp-thread {
      width: 112px;
      height: 1.5px;
      border-radius: 999px;
      background: ${
        isDark
          ? "linear-gradient(90deg, transparent, rgba(96,165,250,0.85), rgba(52,211,153,0.72), transparent)"
          : "linear-gradient(90deg, transparent, rgba(37,99,235,0.72), rgba(13,148,136,0.62), transparent)"
      };
      transform-origin: center;
      animation: knMeridianBreath 2.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    #${SPLASH_ID} .kn-sp-close {
      position: fixed;
      top: 12px;
      right: 14px;
      z-index: 10;
      width: 30px;
      height: 30px;
      border: 1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(21,25,35,0.1)"};
      border-radius: 999px;
      background: ${isDark ? "rgba(22,26,36,0.52)" : "rgba(255,255,255,0.62)"};
      color: ${isDark ? "rgba(226,232,244,0.7)" : "rgba(68,76,94,0.74)"};
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
    }
    #${SPLASH_ID} .kn-sp-close:hover {
      background: ${isDark ? "rgba(255,255,255,0.12)" : "rgba(21,25,35,0.08)"};
      color: ${isDark ? "#ffffff" : "#11151f"};
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  const rootEl = document.createElement("div");
  rootEl.id = SPLASH_ID;
  rootEl.setAttribute("data-tauri-drag-region", "");
  rootEl.setAttribute("role", "status");
  rootEl.setAttribute("aria-live", "polite");

  const canvas = document.createElement("canvas");
  canvas.className = "kn-sp-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const veil = document.createElement("div");
  veil.className = "kn-sp-veil";
  veil.setAttribute("aria-hidden", "true");

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "kn-sp-close";
  closeBtn.setAttribute("aria-label", "关闭窗口");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => {
    try {
      const tauriWin = (
        window as unknown as {
          __TAURI__?: { window?: { getCurrentWindow?: () => { close?: () => void } } };
        }
      ).__TAURI__?.window?.getCurrentWindow?.();
      if (tauriWin?.close) {
        tauriWin.close();
        return;
      }
    } catch {
      // Browser preview fallback
    }
    dismiss();
  });

  const center = document.createElement("div");
  center.className = "kn-sp-center";

  const seal = document.createElement("div");
  seal.className = "kn-sp-seal";
  seal.setAttribute("aria-hidden", "true");
  seal.textContent = "脉";

  const lockup = document.createElement("div");
  lockup.className = "kn-sp-lockup";
  const cnSpan = document.createElement("span");
  cnSpan.className = "kn-sp-cn";
  cnSpan.textContent = "脉络";
  const sep = document.createElement("span");
  sep.className = "kn-sp-sep";
  sep.setAttribute("aria-hidden", "true");
  const enSpan = document.createElement("span");
  enSpan.className = "kn-sp-en";
  enSpan.textContent = "KnowNexus";
  lockup.appendChild(cnSpan);
  lockup.appendChild(sep);
  lockup.appendChild(enSpan);

  const motto = document.createElement("div");
  motto.className = "kn-sp-motto";
  motto.textContent = "沉淀思绪 · 织就脉络";

  const statusWrap = document.createElement("div");
  statusWrap.className = "kn-sp-status";
  const statusLabel = document.createElement("span");
  statusLabel.textContent = options.statusText ?? "正在唤醒本地知识引擎";
  const thread = document.createElement("div");
  thread.className = "kn-sp-thread";
  if (reducedMotion) thread.style.animation = "none";
  statusWrap.appendChild(statusLabel);
  statusWrap.appendChild(thread);

  center.appendChild(seal);
  center.appendChild(lockup);
  center.appendChild(motto);
  center.appendChild(statusWrap);

  rootEl.appendChild(canvas);
  rootEl.appendChild(veil);
  rootEl.appendChild(closeBtn);
  rootEl.appendChild(center);
  (document.body || document.documentElement).appendChild(rootEl);

  const ctx = canvas.getContext("2d");
  let width = window.innerWidth || 1360;
  let height = window.innerHeight || 860;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const resize = () => {
    width = Math.max(320, window.innerWidth || 1360);
    height = Math.max(240, window.innerHeight || 860);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  };
  resize();
  window.addEventListener("resize", resize);

  // Curated silk meridian strands: each strand is a gentle harmonic wave converging near the central nexus
  const strands = Array.from({ length: 15 }, (_, i) => {
    const u = i / 14; // 0..1
    const spread = (u - 0.5) * 2; // -1..+1
    const paletteLight = [
      "37, 99, 235",   // cobalt ink
      "13, 148, 136",  // celadon teal
      "196, 132, 48",  // warm ochre
      "79, 98, 206",   // mineral indigo
      "186, 68, 62",   // faint vermilion accent
    ];
    const paletteDark = [
      "96, 165, 250",  // moonlit sapphire
      "52, 211, 153",  // celadon jade
      "234, 179, 96",  // warm parchment gold
      "147, 174, 248", // silver periwinkle
      "226, 102, 96",  // soft cinnabar glow
    ];
    const rgb = (isDark ? paletteDark : paletteLight)[i % 5];
    return {
      spread,
      phase: i * 0.62,
      freq: 0.42 + (i % 4) * 0.11,
      amp: 26 + (i % 5) * 14,
      rgb,
      width: i % 3 === 0 ? 1.55 : 0.95,
      sparkOffset: (i * 0.23) % 1,
      sparkSpeed: 0.14 + (i % 4) * 0.035,
    };
  });

  let rafId = 0;
  let stopped = false;
  const t0 = performance.now();

  const renderFrame = (now: number) => {
    if (stopped || !ctx) return;
    const t = reducedMotion ? 2.4 : (now - t0) * 0.001 + 2.4;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = isDark ? "#0b0d13" : "#f5f4f0";
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const minDim = Math.min(width, height);

    // 1. Soft atmospheric mineral wash behind the nexus (watercolor/ink diffusion)
    ctx.save();
    const drawMist = (x: number, y: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    };
    drawMist(
      cx - width * 0.14 + Math.cos(t * 0.38) * 34,
      cy - height * 0.08 + Math.sin(t * 0.31) * 24,
      minDim * 0.56,
      isDark ? "rgba(56, 118, 224, 0.16)" : "rgba(37, 99, 235, 0.085)",
    );
    drawMist(
      cx + width * 0.16 + Math.sin(t * 0.33) * 32,
      cy + height * 0.1 + Math.cos(t * 0.29) * 24,
      minDim * 0.52,
      isDark ? "rgba(38, 178, 148, 0.13)" : "rgba(13, 148, 136, 0.075)",
    );
    drawMist(
      cx + Math.sin(t * 0.44) * 18,
      cy - height * 0.12 + Math.cos(t * 0.39) * 16,
      minDim * 0.38,
      isDark ? "rgba(218, 152, 76, 0.1)" : "rgba(206, 138, 56, 0.065)",
    );
    ctx.restore();

    // 2. Subtle concentric ink-in-water optical crystal ripples around the central nexus
    ctx.save();
    for (let rIdx = 0; rIdx < 3; rIdx += 1) {
      const cycle = ((t * 0.16 + rIdx / 3) % 1);
      const radius = minDim * (0.14 + cycle * 0.34);
      const alpha = Math.sin(cycle * Math.PI) * (isDark ? 0.16 : 0.11);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isDark
        ? `rgba(186, 206, 242, ${alpha.toFixed(3)})`
        : `rgba(52, 76, 128, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Flowing Silk Meridians (脉络光丝) weaving from edges through the central convergence
    ctx.save();
    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    const steps = 48;

    for (const s of strands) {
      const baseAlpha = isDark ? 0.26 : 0.2;
      const pts: Array<[number, number]> = [];
      for (let k = 0; k <= steps; k += 1) {
        const p = k / steps; // 0..1 left to right
        const x = -width * 0.06 + p * width * 1.12;
        // Pinch strands gracefully toward center like a silk hourglass / meridian nexus
        const distFromMid = Math.abs(p - 0.5) * 2; // 0 at center, 1 at edges
        const pinch = 0.2 + 0.8 * Math.pow(distFromMid, 1.38);
        const wave =
          Math.sin(p * Math.PI * 2.2 + t * s.freq + s.phase) * s.amp * (0.45 + 0.55 * pinch) +
          Math.cos(p * Math.PI * 3.6 - t * (s.freq * 0.7) + s.phase) * (s.amp * 0.28);
        const y = cy + s.spread * height * 0.4 * pinch + wave;
        pts.push([x, y]);
      }

      // Outer gossamer glow stroke
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k += 1) {
        ctx.lineTo(pts[k][0], pts[k][1]);
      }
      ctx.strokeStyle = `rgba(${s.rgb}, ${(baseAlpha * 0.42).toFixed(3)})`;
      ctx.lineWidth = s.width * 4.5;
      ctx.lineCap = "round";
      ctx.stroke();

      // Fine razor silk filament core
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k += 1) {
        ctx.lineTo(pts[k][0], pts[k][1]);
      }
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, `rgba(${s.rgb}, 0)`);
      grad.addColorStop(0.22, `rgba(${s.rgb}, ${(baseAlpha * 0.85).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${s.rgb}, ${(baseAlpha * 1.35).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(${s.rgb}, ${(baseAlpha * 0.85).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${s.rgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width;
      ctx.stroke();

      // Travelling luminous thought-node gliding gently along the meridian
      const u = (s.sparkOffset + t * s.sparkSpeed) % 1;
      const idx = Math.min(pts.length - 2, Math.floor(u * (pts.length - 1)));
      const frac = u * (pts.length - 1) - idx;
      const nx = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * frac;
      const ny = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * frac;
      const edgeFade = Math.sin(u * Math.PI);
      if (edgeFade > 0.05) {
        const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, 9);
        ng.addColorStop(0, `rgba(${s.rgb}, ${(edgeFade * (isDark ? 0.92 : 0.72)).toFixed(3)})`);
        ng.addColorStop(0.45, `rgba(${s.rgb}, ${(edgeFade * 0.28).toFixed(3)})`);
        ng.addColorStop(1, `rgba(${s.rgb}, 0)`);
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(nx, ny, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  renderFrame(t0);

  let dismissed = false;
  const cleanupDom = () => {
    stopped = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener("resize", resize);
    const s = document.getElementById(SPLASH_ID);
    if (s?.parentNode) s.parentNode.removeChild(s);
    const st = document.getElementById(STYLE_ID);
    if (st?.parentNode) st.parentNode.removeChild(st);
    if (window.__knDismissBootSplash === dismiss) {
      delete window.__knDismissBootSplash;
    }
  };

  const dismiss = () => {
    if (dismissed || preview) return;
    dismissed = true;
    rootEl.setAttribute("data-leaving", "true");
    window.setTimeout(cleanupDom, reducedMotion ? 80 : 440);
  };

  window.__knDismissBootSplash = dismiss;

  if (!preview) {
    const appRoot = document.getElementById("root");
    if (appRoot && typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(() => {
        if (appRoot.childElementCount > 0) {
          obs.disconnect();
          window.requestAnimationFrame(() => {
            window.setTimeout(dismiss, 140);
          });
        }
      });
      obs.observe(appRoot, { childList: true });
    }
  }

  return dismiss;
}
