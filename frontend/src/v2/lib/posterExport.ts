/**
 * Zero-dependency 2x HiDPI Canvas 2D Watercolor Stationery Poster Exporter.
 * Lazy-loaded on demand from ReportPage and RelationGraphCanvas so it adds 0 bytes to the entry bundle.
 */

import { api } from "../../api";
import {
  buildSmoothCubicSegments,
  computeArrowHeadGeometry,
} from "./boardOverlayUtils";
import { desktopBridge, type SaveExportResult } from "./desktopBridge";

export type RenderedPoster = {
  title: string;
  defaultFilename: string;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
};

export type ExLibrisPosterInput = {
  title: string;
  reflection?: string;
  stampedAt: string;
  annotationCount?: number;
  folderName?: string;
  dark?: boolean;
};

export type ReportPosterInput = {
  weekEnd: string;
  story: string;
  streak: number;
  kpis: Array<{ label: string; value: string; hint: string }>;
  heatmapCells: Array<{ date: string; level: number }>;
  activeDays: number;
  domains: Array<{ name: string; count: number }>;
  achievements: Array<{ name: string; unlocked: boolean; progressPct: number }>;
  dark?: boolean;
};

export type BoardPosterNode = {
  id: string;
  label: string;
  subtext?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  accent: string;
  kind?: "concept" | "excerpt" | "note" | "group" | "image" | "link";
  imageUrl?: string;
  surfaceBg?: string;
};

export type BoardPosterEdge = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  label?: string;
  color?: string;
};

export type BoardPosterStroke = {
  points: Array<[number, number]>;
  color: string;
  width: number;
  kind: "pen" | "highlighter" | "arrow";
  opacity?: number;
};

export type BoardPosterInput = {
  title: string;
  nodes: BoardPosterNode[];
  edges: BoardPosterEdge[];
  strokes?: BoardPosterStroke[];
  dark?: boolean;
};

const WORKSPACE_ATTACHMENT_RE =
  /\/api\/v1\/workspace\/attachments\/([0-9a-f]{64}\.(?:png|jpg|jpeg|webp|gif))(?:\?.*)?$/i;

function decodeImageElement(
  src: string,
  crossOrigin?: string,
  timeoutMs = 8000,
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, timeoutMs);
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) finish(img);
      else finish(null);
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

async function loadPosterImage(
  rawUrl: string,
  createdObjectUrls: string[],
): Promise<HTMLImageElement | null> {
  const cleaned = rawUrl.trim().replace(/&amp;/g, "&");
  if (!cleaned || /^(?:javascript|vbscript):/i.test(cleaned)) return null;

  if (/^(?:data:image\/|blob:)/i.test(cleaned)) {
    return decodeImageElement(cleaned);
  }

  const attMatch = WORKSPACE_ATTACHMENT_RE.exec(cleaned);
  if (attMatch?.[1]) {
    try {
      const blob = await api.fetchWorkspaceAttachmentBlob(attMatch[1]);
      const objUrl = URL.createObjectURL(blob);
      createdObjectUrls.push(objUrl);
      return await decodeImageElement(objUrl);
    } catch {
      return null;
    }
  }

  const remoteUrl = cleaned.startsWith("//") ? `https:${cleaned}` : cleaned;
  if (/^https?:\/\//i.test(remoteUrl)) {
    try {
      const blob = await api.fetchProxiedImageBlob(remoteUrl);
      const objUrl = URL.createObjectURL(blob);
      createdObjectUrls.push(objUrl);
      const proxied = await decodeImageElement(objUrl);
      if (proxied) return proxied;
    } catch {
      // Fallback to CORS-enabled direct load below so canvas never gets tainted.
    }
    return decodeImageElement(remoteUrl, "anonymous");
  }

  if (cleaned.startsWith("/")) {
    return decodeImageElement(cleaned, "anonymous");
  }

  return null;
}

function drawImagePlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dark: boolean,
  fontSans: string,
) {
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)";
  ctx.fill();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Minimalist mountain + sun frame icon
  const cx = x + w / 2;
  const cy = y + h / 2 - 6;
  ctx.strokeStyle = dark ? "rgba(161,169,186,0.5)" : "rgba(100,116,139,0.55)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 10);
  ctx.lineTo(cx - 7, cy - 2);
  ctx.lineTo(cx + 2, cy + 6);
  ctx.lineTo(cx + 9, cy - 1);
  ctx.lineTo(cx + 18, cy + 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 9, cy - 8, 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = dark ? "#727b8f" : "#64748b";
  ctx.font = `500 10px ${fontSans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("图片画框", cx, y + h / 2 + 16);
  ctx.restore();
}

function drawBoardStrokeOnCanvas(
  ctx: CanvasRenderingContext2D,
  stroke: BoardPosterStroke,
  dark: boolean,
) {
  if (stroke.points.length < 2) return;
  const cubic = buildSmoothCubicSegments(stroke.points);
  if (!cubic) return;

  const isHighlighter = stroke.kind === "highlighter";
  const opacity = stroke.opacity ?? (isHighlighter ? 0.34 : 0.94);

  ctx.save();
  ctx.globalAlpha = Math.max(0.08, Math.min(1, opacity));
  if (isHighlighter) {
    ctx.globalCompositeOperation = dark ? "screen" : "multiply";
  }
  ctx.strokeStyle = stroke.color || "#2563eb";
  ctx.lineWidth = Math.max(1, stroke.width || 4);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(cubic.start[0], cubic.start[1]);
  if (stroke.points.length === 2) {
    ctx.lineTo(stroke.points[1][0], stroke.points[1][1]);
  } else {
    for (const [cx1, cy1, cx2, cy2, x, y] of cubic.segments) {
      ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
    }
  }
  ctx.stroke();

  if (stroke.kind === "arrow") {
    const geo = computeArrowHeadGeometry(stroke.points, stroke.width);
    if (geo) {
      ctx.beginPath();
      ctx.moveTo(geo.leftWing[0], geo.leftWing[1]);
      ctx.quadraticCurveTo(geo.leftCtrl[0], geo.leftCtrl[1], geo.tip[0], geo.tip[1]);
      ctx.quadraticCurveTo(geo.rightCtrl[0], geo.rightCtrl[1], geo.rightWing[0], geo.rightWing[1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function paintWatercolorBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dark: boolean,
) {
  ctx.fillStyle = dark ? "#101319" : "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const washes: Array<[number, number, number, string]> = dark
    ? [
        [width * 0.18, height * 0.1, width * 0.48, "rgba(59, 130, 246, 0.16)"],
        [width * 0.84, height * 0.14, width * 0.44, "rgba(45, 212, 191, 0.12)"],
        [width * 0.78, height * 0.86, width * 0.5, "rgba(139, 92, 246, 0.12)"],
      ]
    : [
        [width * 0.18, height * 0.08, width * 0.5, "rgba(147, 197, 253, 0.34)"],
        [width * 0.82, height * 0.11, width * 0.44, "rgba(153, 246, 228, 0.3)"],
        [width * 0.52, height * 0.22, width * 0.38, "rgba(253, 230, 138, 0.22)"],
        [width * 0.85, height * 0.88, width * 0.46, "rgba(253, 164, 175, 0.2)"],
      ];

  for (const [cx, cy, r, color] of washes) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from((text || "").replace(/\s+/g, " ").trim());
  if (chars.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  for (const ch of chars) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) {
        lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -1)}…`;
        return lines;
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawSealStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  drawRoundRect(ctx, -38, -16, 76, 32, 6);
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(194, 65, 12, 0.08)";
  ctx.fill();
  ctx.fillStyle = "#c2410c";
  ctx.font = '700 12px "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

function canvasToRenderedPoster(
  canvas: HTMLCanvasElement,
  title: string,
  defaultFilename: string,
  logicalWidth: number,
  logicalHeight: number,
): Promise<RenderedPoster> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("无法生成 PNG 图片"));
        return;
      }
      const dataUrl = URL.createObjectURL(blob);
      resolve({
        title,
        defaultFilename,
        blob,
        dataUrl,
        width: logicalWidth,
        height: logicalHeight,
      });
    }, "image/png");
  });
}

export async function saveRenderedPoster(poster: RenderedPoster): Promise<SaveExportResult> {
  return desktopBridge.fs.saveExportFile({
    defaultFilename: poster.defaultFilename,
    filterName: "PNG 高清海报图片",
    extensions: ["png"],
    blob: poster.blob,
  });
}

export async function renderWeeklyReportPoster(input: ReportPosterInput): Promise<RenderedPoster> {
  const dark = Boolean(input.dark);
  const W = 960;
  const H = 1320;
  const dpr = 2;

  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 上下文不可用");
  ctx.scale(dpr, dpr);

  const inkPrimary = dark ? "#f3f5f9" : "#14171f";
  const inkSecondary = dark ? "#a1a9ba" : "#4e5668";
  const inkMuted = dark ? "#727b8f" : "#768096";
  const cardBg = dark ? "rgba(23, 26, 34, 0.9)" : "rgba(255, 255, 255, 0.88)";
  const borderCol = dark ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.08)";
  const accent = dark ? "#3b82f6" : "#2563eb";
  const fontSans = '"Inter", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif';
  const fontSerif = 'Georgia, "Songti SC", "SimSun", serif';

  paintWatercolorBackdrop(ctx, W, H, dark);

  // Header
  ctx.fillStyle = accent;
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText("KNOW NEXUS · 脉络知识沉淀周报", 64, 72);
  ctx.fillStyle = inkMuted;
  ctx.font = `500 13px ${fontSans}`;
  ctx.textAlign = "right";
  ctx.fillText(`截至 ${input.weekEnd || new Date().toISOString().slice(0, 10)}`, W - 64, 72);
  ctx.textAlign = "left";

  // Story Headline
  ctx.fillStyle = inkPrimary;
  ctx.font = `700 28px ${fontSerif}`;
  const storyLines = wrapTextLines(ctx, input.story, W - 128, 3);
  storyLines.forEach((line, idx) => {
    ctx.fillText(line, 64, 126 + idx * 40);
  });

  // 5 KPI Strip
  const kpiY = 266;
  const kpiCount = Math.max(1, input.kpis.length);
  const kpiGap = 14;
  const kpiW = (W - 128 - kpiGap * (kpiCount - 1)) / kpiCount;
  input.kpis.forEach((kpi, idx) => {
    const x = 64 + idx * (kpiW + kpiGap);
    drawRoundRect(ctx, x, kpiY, kpiW, 104, 16);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = inkSecondary;
    ctx.font = `500 12px ${fontSans}`;
    ctx.fillText(kpi.label, x + 16, kpiY + 28);
    ctx.fillStyle = inkPrimary;
    ctx.font = `700 28px ${fontSerif}`;
    ctx.fillText(kpi.value, x + 16, kpiY + 64);
    ctx.fillStyle = inkMuted;
    ctx.font = `400 11px ${fontSans}`;
    ctx.fillText(kpi.hint.slice(0, 16), x + 16, kpiY + 88);
  });

  // 90-Day Time Capsule Heatmap Card
  const heatY = 398;
  drawRoundRect(ctx, 64, heatY, W - 128, 290, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  ctx.fillStyle = inkPrimary;
  ctx.font = `700 18px ${fontSerif}`;
  ctx.fillText("近 90 天时间胶囊", 92, heatY + 42);
  ctx.fillStyle = inkMuted;
  ctx.font = `500 13px ${fontSans}`;
  ctx.textAlign = "right";
  ctx.fillText(`活跃 ${input.activeDays} / 91 天 · 连续 ${input.streak} 天`, W - 92, heatY + 42);
  ctx.textAlign = "left";

  const cols = Math.max(13, Math.ceil(input.heatmapCells.length / 7));
  const gridW = W - 184;
  const cellGap = 7;
  const cellSize = Math.min(26, Math.floor((gridW - cellGap * (cols - 1)) / cols));
  const startX = 92;
  const startY = heatY + 68;
  const levelColors = dark
    ? ["#1a1f29", "#1e3a5f", "#1d4ed8", "#2563eb", "#60a5fa"]
    : ["#eef2f7", "#bfdbfe", "#93c5fd", "#3b82f6", "#1d4ed8"];

  input.heatmapCells.forEach((cell, idx) => {
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const cx = startX + col * (cellSize + cellGap);
    const cy = startY + row * (cellSize + cellGap);
    drawRoundRect(ctx, cx, cy, cellSize, cellSize, 5);
    ctx.fillStyle = levelColors[Math.max(0, Math.min(4, cell.level))] ?? levelColors[0];
    ctx.fill();
  });

  // Bottom 2-Column Section: Domains + Ex-Libris Stamps
  const botY = 716;
  const colW = (W - 128 - 20) / 2;

  // Domains Card
  drawRoundRect(ctx, 64, botY, colW, 470, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();
  ctx.fillStyle = inkPrimary;
  ctx.font = `700 18px ${fontSerif}`;
  ctx.fillText("活跃领域版图", 92, botY + 42);

  if (input.domains.length === 0) {
    ctx.fillStyle = inkMuted;
    ctx.font = `400 14px ${fontSans}`;
    ctx.fillText("导入资料并构建知识脉络后，此处汇聚学科版图。", 92, botY + 96);
  } else {
    const maxDom = Math.max(1, ...input.domains.map((d) => d.count));
    input.domains.slice(0, 7).forEach((dom, idx) => {
      const y = botY + 84 + idx * 52;
      ctx.fillStyle = inkPrimary;
      ctx.font = `600 14px ${fontSans}`;
      ctx.fillText(dom.name.slice(0, 20), 92, y);
      ctx.fillStyle = inkMuted;
      ctx.textAlign = "right";
      ctx.font = `500 12px ${fontSans}`;
      ctx.fillText(`${dom.count} 概念`, 64 + colW - 28, y);
      ctx.textAlign = "left";

      drawRoundRect(ctx, 92, y + 12, colW - 56, 8, 4);
      ctx.fillStyle = dark ? "#1f2430" : "#edf2f7";
      ctx.fill();
      drawRoundRect(ctx, 92, y + 12, Math.max(12, ((colW - 56) * dom.count) / maxDom), 8, 4);
      ctx.fillStyle = accent;
      ctx.fill();
    });
  }

  // Ex-Libris Stamps Card
  const rightX = 64 + colW + 20;
  drawRoundRect(ctx, rightX, botY, colW, 470, 20);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.stroke();
  ctx.fillStyle = inkPrimary;
  ctx.font = `700 18px ${fontSerif}`;
  ctx.fillText("藏书票里程碑", rightX + 28, botY + 42);

  input.achievements.slice(0, 6).forEach((ach, idx) => {
    const y = botY + 68 + idx * 62;
    drawRoundRect(ctx, rightX + 24, y, colW - 48, 52, 12);
    ctx.fillStyle = ach.unlocked
      ? dark
        ? "rgba(217, 107, 56, 0.16)"
        : "rgba(217, 107, 56, 0.1)"
      : dark
        ? "rgba(255, 255, 255, 0.03)"
        : "rgba(15, 23, 42, 0.03)";
    ctx.fill();

    ctx.fillStyle = inkPrimary;
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(ach.name, rightX + 40, y + 23);
    ctx.fillStyle = ach.unlocked ? "#d96b38" : inkMuted;
    ctx.font = `500 12px ${fontSans}`;
    ctx.fillText(ach.unlocked ? "已落印收藏" : `当前进度 ${ach.progressPct}%`, rightX + 40, y + 41);

    if (ach.unlocked) {
      drawSealStamp(ctx, rightX + colW - 76, y + 26, "已落印");
    }
  });

  // Footer Colophon
  ctx.fillStyle = inkMuted;
  ctx.font = `500 13px ${fontSans}`;
  ctx.fillText("脉络 KnowNexus · 本地优先个人知识工作台", 64, H - 54);
  drawSealStamp(ctx, W - 110, H - 58, "脉络藏书");

  const stamp = input.weekEnd || new Date().toISOString().slice(0, 10);
  return canvasToRenderedPoster(
    canvas,
    `知识生长周报 (${stamp})`,
    `knownexus-report-poster-${stamp}.png`,
    W,
    H,
  );
}

export async function exportWeeklyReportPosterPng(input: ReportPosterInput): Promise<SaveExportResult> {
  const poster = await renderWeeklyReportPoster(input);
  try {
    return await saveRenderedPoster(poster);
  } finally {
    URL.revokeObjectURL(poster.dataUrl);
  }
}

export async function renderBoardPoster(input: BoardPosterInput): Promise<RenderedPoster> {
  const dark = Boolean(input.dark);
  const nodes = input.nodes;
  const strokes = input.strokes ?? [];
  const W = 1440;
  const H = 960;
  const dpr = 2;

  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 上下文不可用");
  ctx.scale(dpr, dpr);

  const inkPrimary = dark ? "#f3f5f9" : "#14171f";
  const inkSecondary = dark ? "#a1a9ba" : "#4e5668";
  const inkMuted = dark ? "#727b8f" : "#768096";
  const cardBg = dark ? "#171a22" : "#ffffff";
  const borderCol = dark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.09)";
  const fontSans = '"Inter", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif';
  const fontSerif = 'Georgia, "Songti SC", "SimSun", serif';

  const createdObjectUrls: string[] = [];
  const loadedImages = new Map<string, HTMLImageElement | null>();

  try {
    const uniqueImageUrls = Array.from(
      new Set(
        nodes
          .map((n) => (n.imageUrl || "").trim())
          .filter((url) => url.length > 0),
      ),
    );
    if (uniqueImageUrls.length > 0) {
      await Promise.all(
        uniqueImageUrls.map(async (url) => {
          const img = await loadPosterImage(url, createdObjectUrls);
          loadedImages.set(url, img);
        }),
      );
    }

    paintWatercolorBackdrop(ctx, W, H, dark);

    // Subtle dot grid
    ctx.fillStyle = dark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.055)";
    for (let gx = 48; gx < W - 40; gx += 32) {
      for (let gy = 104; gy < H - 80; gy += 32) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Header
    ctx.fillStyle = dark ? "#60a5fa" : "#2563eb";
    ctx.font = `600 13px ${fontSans}`;
    ctx.fillText("KNOW NEXUS · 空间线索白板", 56, 52);
    ctx.fillStyle = inkPrimary;
    ctx.font = `700 24px ${fontSerif}`;
    ctx.fillText(input.title || "未命名白板", 56, 84);

    const hasContent = nodes.length > 0 || strokes.some((s) => s.points.length >= 2);
    if (hasContent) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of nodes) {
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + n.width);
        maxY = Math.max(maxY, n.y + n.height);
      }
      for (const st of strokes) {
        const pad = Math.max(8, (st.width || 4) * 1.5);
        for (const [px, py] of st.points) {
          minX = Math.min(minX, px - pad);
          minY = Math.min(minY, py - pad);
          maxX = Math.max(maxX, px + pad);
          maxY = Math.max(maxY, py + pad);
        }
      }
      const padX = 72;
      const padTop = 116;
      const padBottom = 92;
      const contentW = Math.max(240, maxX - minX);
      const contentH = Math.max(180, maxY - minY);
      const availW = W - padX * 2;
      const availH = H - padTop - padBottom;
      const scale = Math.min(1.15, Math.min(availW / contentW, availH / contentH));
      const offsetX = padX + (availW - contentW * scale) / 2 - minX * scale;
      const offsetY = padTop + (availH - contentH * scale) / 2 - minY * scale;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // 1. Draw group containers underneath edges & cards
      for (const node of nodes) {
        if (node.kind !== "group") continue;
        drawRoundRect(ctx, node.x, node.y, node.width, node.height, 14);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.03)" : "rgba(37,99,235,0.04)";
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        drawRoundRect(ctx, node.x + 12, node.y + 8, Math.min(48, node.width - 24), 4, 2);
        ctx.fillStyle = node.accent || "#2563eb";
        ctx.fill();

        ctx.fillStyle = inkPrimary;
        ctx.font = `600 14px ${fontSans}`;
        const titleLines = wrapTextLines(ctx, node.label, node.width - 28, 1);
        titleLines.forEach((line, i) => {
          ctx.fillText(line, node.x + 14, node.y + 32 + i * 20);
        });
        if (node.subtext) {
          ctx.fillStyle = inkSecondary;
          ctx.font = `400 12px ${fontSans}`;
          const subLines = wrapTextLines(ctx, node.subtext, node.width - 28, 2);
          subLines.forEach((line, i) => {
            ctx.fillText(line, node.x + 14, node.y + 52 + i * 17);
          });
        }
      }

      // 2. Draw curved edges
      for (const edge of input.edges) {
        const mx = (edge.fromX + edge.toX) / 2;
        ctx.beginPath();
        ctx.moveTo(edge.fromX, edge.fromY);
        ctx.bezierCurveTo(mx, edge.fromY, mx, edge.toY, edge.toX, edge.toY);
        ctx.strokeStyle = edge.color || (dark ? "rgba(96,165,250,0.55)" : "rgba(37,99,235,0.45)");
        ctx.lineWidth = 2;
        ctx.stroke();

        if (edge.label) {
          const lx = mx;
          const ly = (edge.fromY + edge.toY) / 2;
          ctx.font = `500 11px ${fontSans}`;
          const tw = ctx.measureText(edge.label).width + 14;
          drawRoundRect(ctx, lx - tw / 2, ly - 10, tw, 20, 10);
          ctx.fillStyle = cardBg;
          ctx.fill();
          ctx.strokeStyle = borderCol;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = inkSecondary;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(edge.label, lx, ly + 0.5);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
        }
      }

      // 3. Draw cards (concepts, notes, excerpts, links, images)
      for (const node of nodes) {
        if (node.kind === "group") continue;
        drawRoundRect(ctx, node.x, node.y, node.width, node.height, 14);
        ctx.fillStyle = node.surfaceBg || cardBg;
        ctx.fill();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Top color accent hairline
        drawRoundRect(ctx, node.x + 12, node.y + 8, Math.min(48, node.width - 24), 4, 2);
        ctx.fillStyle = node.accent || "#2563eb";
        ctx.fill();

        const isImageCard = node.kind === "image" || Boolean(node.imageUrl);
        if (isImageCard) {
          const pad = 12;
          const hasCaption = Boolean(node.label.trim());
          const hasSubtext = Boolean(node.subtext?.trim());
          const footerH = (hasCaption ? 22 : 0) + (hasSubtext ? 18 : 0);
          const imgX = node.x + pad;
          const imgY = node.y + 18;
          const imgW = Math.max(40, node.width - pad * 2);
          const imgH = Math.max(48, node.height - 26 - footerH);
          const trimmedUrl = (node.imageUrl || "").trim();
          const img = trimmedUrl ? loadedImages.get(trimmedUrl) ?? null : null;

          let drewImage = false;
          if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            try {
              ctx.save();
              drawRoundRect(ctx, imgX, imgY, imgW, imgH, 8);
              ctx.clip();
              ctx.fillStyle = dark ? "rgba(0,0,0,0.22)" : "rgba(15,23,42,0.035)";
              ctx.fillRect(imgX, imgY, imgW, imgH);
              const fit = Math.min(imgW / img.naturalWidth, imgH / img.naturalHeight);
              const dw = img.naturalWidth * fit;
              const dh = img.naturalHeight * fit;
              const dx = imgX + (imgW - dw) / 2;
              const dy = imgY + (imgH - dh) / 2;
              ctx.drawImage(img, dx, dy, dw, dh);
              ctx.restore();
              drewImage = true;
            } catch {
              ctx.restore();
              drewImage = false;
            }
          }

          if (!drewImage) {
            drawImagePlaceholder(ctx, imgX, imgY, imgW, imgH, dark, fontSans);
          }

          let textY = imgY + imgH + 17;
          if (hasCaption) {
            ctx.fillStyle = inkPrimary;
            ctx.font = `600 13px ${fontSans}`;
            const capLines = wrapTextLines(ctx, node.label, node.width - 24, 1);
            if (capLines[0]) ctx.fillText(capLines[0], node.x + 12, textY);
            textY += 17;
          }
          if (hasSubtext && node.subtext) {
            ctx.fillStyle = inkSecondary;
            ctx.font = `400 11px ${fontSans}`;
            const subLines = wrapTextLines(ctx, node.subtext, node.width - 24, 1);
            if (subLines[0]) ctx.fillText(subLines[0], node.x + 12, textY);
          }
          continue;
        }

        ctx.fillStyle = inkPrimary;
        ctx.font = `600 14px ${fontSans}`;
        const titleLines = wrapTextLines(ctx, node.label, node.width - 28, 2);
        titleLines.forEach((line, i) => {
          ctx.fillText(line, node.x + 14, node.y + 32 + i * 20);
        });

        if (node.subtext) {
          ctx.fillStyle = inkSecondary;
          ctx.font = `400 12px ${fontSans}`;
          const subLines = wrapTextLines(ctx, node.subtext, node.width - 28, 2);
          const base = node.y + 34 + titleLines.length * 20;
          subLines.forEach((line, i) => {
            ctx.fillText(line, node.x + 14, base + i * 17);
          });
        }
      }

      // 4. Draw freehand SVG-equivalent smooth strokes (highlighter, pen, arrow) on top
      for (const stroke of strokes) {
        drawBoardStrokeOnCanvas(ctx, stroke, dark);
      }

      ctx.restore();
    } else {
      ctx.fillStyle = inkMuted;
      ctx.font = `400 16px ${fontSans}`;
      ctx.fillText("当前白板暂无节点，拖入摘录或生成脉络后再导出。", 56, H / 2);
    }

    // Footer colophon
    ctx.fillStyle = inkMuted;
    ctx.font = `500 13px ${fontSans}`;
    const today = new Date().toISOString().slice(0, 10);
    const strokeSummary = strokes.length > 0 ? ` · ${strokes.length} 笔手绘` : "";
    ctx.fillText(`${today} · 共 ${nodes.length} 张脉络卡${strokeSummary} · KnowNexus`, 56, H - 36);
    drawSealStamp(ctx, W - 102, H - 40, "脉络白板");

    const safeName = (input.title || "board").replace(/[\\/:*?"<>|]/g, "_").slice(0, 40);
    return await canvasToRenderedPoster(
      canvas,
      input.title || "空间线索白板",
      `knownexus-board-${safeName}-${today}.png`,
      W,
      H,
    );
  } finally {
    for (const objUrl of createdObjectUrls) {
      URL.revokeObjectURL(objUrl);
    }
  }
}

export async function exportBoardPosterPng(input: BoardPosterInput): Promise<SaveExportResult> {
  const poster = await renderBoardPoster(input);
  try {
    return await saveRenderedPoster(poster);
  } finally {
    URL.revokeObjectURL(poster.dataUrl);
  }
}

export async function renderExLibrisCardPoster(input: ExLibrisPosterInput): Promise<RenderedPoster> {
  const dark = Boolean(input.dark);
  const W = 720;
  const H = 1040;
  const dpr = 2;

  const canvas = document.createElement("canvas");
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 上下文不可用");
  ctx.scale(dpr, dpr);

  const inkPrimary = dark ? "#f4f2ec" : "#181a20";
  const inkSecondary = dark ? "#a9b0bf" : "#4b5563";
  const inkMuted = dark ? "#7a8296" : "#7c8496";
  const frameCol = dark ? "rgba(251, 146, 60, 0.34)" : "rgba(194, 65, 12, 0.28)";
  const cardBg = dark ? "rgba(22, 25, 34, 0.88)" : "rgba(255, 253, 249, 0.9)";
  const fontSans = '"Inter", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif';
  const fontSerif = 'Georgia, "Songti SC", "SimSun", serif';

  paintWatercolorBackdrop(ctx, W, H, dark);

  // Double fine stationery frame
  drawRoundRect(ctx, 36, 36, W - 72, H - 72, 24);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = frameCol;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawRoundRect(ctx, 48, 48, W - 96, H - 96, 18);
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top Ex-Libris Header
  ctx.fillStyle = dark ? "#fb923c" : "#c2410c";
  ctx.font = `700 13px ${fontSans}`;
  ctx.textAlign = "center";
  ctx.fillText("EX LIBRIS · 脉 络 藏 书 票", W / 2, 114);

  // Decorative divider
  ctx.strokeStyle = frameCol;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 72, 134);
  ctx.lineTo(W / 2 + 72, 134);
  ctx.stroke();

  // Book / Source Title
  ctx.fillStyle = inkPrimary;
  ctx.font = `700 32px ${fontSerif}`;
  const titleLines = wrapTextLines(ctx, `《${input.title || "未命名资料"}》`, W - 168, 3);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 224 + idx * 46);
  });

  if (input.folderName) {
    ctx.fillStyle = inkMuted;
    ctx.font = `500 14px ${fontSans}`;
    ctx.fillText(`收录于 · ${input.folderName}`, W / 2, 236 + titleLines.length * 46);
  }

  // Reflection Quote Panel
  const quoteTop = 410;
  drawRoundRect(ctx, 92, quoteTop, W - 184, 280, 18);
  ctx.fillStyle = dark ? "rgba(255,255,255,0.035)" : "rgba(194, 65, 12, 0.04)";
  ctx.fill();
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.08)" : "rgba(194, 65, 12, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = dark ? "#fb923c" : "#c2410c";
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText("读后感言", 122, quoteTop + 40);

  ctx.fillStyle = inkSecondary;
  ctx.font = `400 20px ${fontSerif}`;
  const quoteText =
    input.reflection?.trim() || "静心精读完卷，核心脉络已收纳入个人知识库。";
  const quoteLines = wrapTextLines(ctx, `“${quoteText}”`, W - 244, 5);
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, 122, quoteTop + 92 + idx * 36);
  });

  // Stamp Seal & Metadata Colophon
  const stampDate = (input.stampedAt || new Date().toISOString()).slice(0, 10);
  drawSealStamp(ctx, W / 2, 796, "已读落印");

  ctx.textAlign = "center";
  ctx.fillStyle = inkMuted;
  ctx.font = `500 14px ${fontSans}`;
  const metaLine = [
    `落印日期 ${stampDate}`,
    typeof input.annotationCount === "number" && input.annotationCount > 0
      ? `沉淀 ${input.annotationCount} 条划线批注`
      : null,
  ]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(metaLine, W / 2, 872);

  ctx.font = `500 12px ${fontSans}`;
  ctx.fillText("KnowNexus Desktop · 本地优先个人知识工作台", W / 2, H - 84);
  ctx.textAlign = "left";

  const safeTitle = (input.title || "exlibris").replace(/[\\/:*?"<>|]/g, "_").slice(0, 36);
  return canvasToRenderedPoster(
    canvas,
    `藏书票 · ${input.title}`,
    `knownexus-exlibris-${safeTitle}-${stampDate}.png`,
    W,
    H,
  );
}
