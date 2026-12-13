export type BoardPoint = { x: number; y: number };

export type BoardStageZone = {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BoardGroup = {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed?: boolean;
};

export const NEXUS_IMAGE_MIME = "application/x-knownexus-image";

export type DroppedImagePayload = {
  imageUrl: string;
  alt?: string;
  sourceId?: string;
  versionId?: string;
  sourceTitle?: string;
};

export type BoardNodeMeta = {
  zIndex?: number;
  locked?: boolean;
  parentId?: string | null;
  color?: string;
};

export type BoardCustomEdge = {
  id: string;
  from: string;
  to: string;
  label: string;
  color: string;
  curve?: "bezier" | "straight";
  directed?: boolean;
  animated?: boolean;
};

export type BoardSourceAnchor = {
  sourceId: string;
  versionId?: string;
  sourceTitle: string;
  quote?: string;
  page?: number | null;
  charStart?: number | null;
  charEnd?: number | null;
  annotationId?: string;
};

export type BoardPinnedNote = {
  id: string;
  title: string;
  body: string;
  color: string;
  x: number;
  y: number;
  width?: number;
  kind?: "note" | "excerpt" | "image";
  heading?: "normal" | "h1" | "h2";
  stackId?: string | null;
  imageUrl?: string;
  imageAlt?: string;
  sourceAnchor?: BoardSourceAnchor;
};

export type BoardStack = {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  collapsed?: boolean;
  itemIds: string[];
};

export type BoardDivider = {
  id: string;
  title: string;
  color: string;
  y: number;
};

export type BoardCanvasBg = "dots" | "grid" | "plain";
export type BoardCanvasTint = "default" | "warm" | "mist" | "sage";

export type GraphBoardOverlay = {
  schema_version?: number;
  positions: Record<string, BoardPoint>;
  stages: BoardStageZone[];
  customEdges: BoardCustomEdge[];
  pinnedNotes: BoardPinnedNote[];
  groups: BoardGroup[];
  stacks: BoardStack[];
  dividers: BoardDivider[];
  node_meta: Record<string, BoardNodeMeta>;
  canvasBg?: BoardCanvasBg;
  canvasTint?: BoardCanvasTint;
};

export type AlignKind =
  | "left"
  | "centerX"
  | "right"
  | "top"
  | "centerY"
  | "bottom"
  | "distributeH"
  | "distributeV";

export type BoxItem = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  locked?: boolean;
};

export type BoardHistory = {
  past: GraphBoardOverlay[];
  future: GraphBoardOverlay[];
};

export const BOARD_SCHEMA_VERSION = 3;
export const BOARD_GRID_SIZE = 8;
export const MAX_BOARD_HISTORY = 50;

export const STAGE_COLORS = [
  "#1e56a0",
  "#0f766e",
  "#d97706",
  "#7c3aed",
  "#be185d",
] as const;

export const CARD_COLOR_PALETTE = [
  { label: "暖砂", value: "#d97706" },
  { label: "深青", value: "#0f766e" },
  { label: "石青", value: "#1e56a0" },
  { label: "紫灰", value: "#6f4e9e" },
  { label: "绛红", value: "#b5384b" },
  { label: "素灰", value: "#64748b" },
] as const;

export const CLUE_EDGE_PRESETS = [
  { label: "推演", color: "#1e56a0" },
  { label: "支撑", color: "#16794c" },
  { label: "矛盾", color: "#c23632" },
  { label: "待证", color: "#d97706" },
] as const;

export const EMPTY_BOARD_OVERLAY: GraphBoardOverlay = Object.freeze({
  schema_version: BOARD_SCHEMA_VERSION,
  positions: Object.freeze({}) as Record<string, BoardPoint>,
  stages: Object.freeze([]) as unknown as BoardStageZone[],
  customEdges: Object.freeze([]) as unknown as BoardCustomEdge[],
  pinnedNotes: Object.freeze([]) as unknown as BoardPinnedNote[],
  groups: Object.freeze([]) as unknown as BoardGroup[],
  stacks: Object.freeze([]) as unknown as BoardStack[],
  dividers: Object.freeze([]) as unknown as BoardDivider[],
  node_meta: Object.freeze({}) as Record<string, BoardNodeMeta>,
});

export function emptyOverlay(): GraphBoardOverlay {
  return {
    schema_version: BOARD_SCHEMA_VERSION,
    positions: {},
    stages: [],
    customEdges: [],
    pinnedNotes: [],
    groups: [],
    stacks: [],
    dividers: [],
    node_meta: {},
  };
}

export function snapToGridValue(value: number, grid = BOARD_GRID_SIZE): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value / grid) * grid;
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function normalizeBoardOverlay(raw: unknown): GraphBoardOverlay {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyOverlay();
  const obj = raw as Record<string, unknown>;

  const positions: Record<string, BoardPoint> = {};
  if (obj.positions && typeof obj.positions === "object" && !Array.isArray(obj.positions)) {
    for (const [id, pt] of Object.entries(obj.positions as Record<string, unknown>)) {
      if (pt && typeof pt === "object" && !Array.isArray(pt)) {
        const rec = pt as Record<string, unknown>;
        if (typeof rec.x === "number" && Number.isFinite(rec.x) && typeof rec.y === "number" && Number.isFinite(rec.y)) {
          positions[id] = { x: Math.round(rec.x), y: Math.round(rec.y) };
        }
      }
    }
  }

  const stages: BoardStageZone[] = [];
  if (Array.isArray(obj.stages)) {
    for (const item of obj.stages) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id) continue;
      stages.push({
        id: rec.id,
        title: typeof rec.title === "string" ? rec.title : "推理分区",
        color: typeof rec.color === "string" ? rec.color : STAGE_COLORS[0],
        x: Math.round(finiteNumber(rec.x, 40)),
        y: Math.round(finiteNumber(rec.y, 40)),
        width: Math.max(160, Math.round(finiteNumber(rec.width, 310))),
        height: Math.max(120, Math.round(finiteNumber(rec.height, 230))),
      });
    }
  }

  const customEdges: BoardCustomEdge[] = [];
  if (Array.isArray(obj.customEdges)) {
    for (const item of obj.customEdges) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || typeof rec.from !== "string" || typeof rec.to !== "string") continue;
      const edge: BoardCustomEdge = {
        id: rec.id,
        from: rec.from,
        to: rec.to,
        label: typeof rec.label === "string" ? rec.label : "推演",
        color: typeof rec.color === "string" ? rec.color : STAGE_COLORS[0],
      };
      if (rec.curve === "bezier" || rec.curve === "straight") edge.curve = rec.curve;
      if (typeof rec.directed === "boolean") edge.directed = rec.directed;
      if (typeof rec.animated === "boolean") edge.animated = rec.animated;
      customEdges.push(edge);
    }
  }

  const rawStacks: BoardStack[] = [];
  const validStackIds = new Set<string>();
  if (Array.isArray(obj.stacks)) {
    for (const item of obj.stacks) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id) continue;
      validStackIds.add(rec.id);
      rawStacks.push({
        id: rec.id,
        title: typeof rec.title === "string" && rec.title.trim() ? rec.title : "卡片栈",
        color: typeof rec.color === "string" ? rec.color : STAGE_COLORS[1],
        x: Math.round(finiteNumber(rec.x, 80)),
        y: Math.round(finiteNumber(rec.y, 80)),
        width: Math.max(230, Math.round(finiteNumber(rec.width, 272))),
        collapsed: rec.collapsed === true,
        itemIds: Array.isArray(rec.itemIds)
          ? rec.itemIds.filter((id): id is string => typeof id === "string" && id.length > 0)
          : [],
      });
    }
  }

  const pinnedNotes: BoardPinnedNote[] = [];
  const validPinnedIds = new Set<string>();
  if (Array.isArray(obj.pinnedNotes)) {
    for (const item of obj.pinnedNotes) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id) continue;
      validPinnedIds.add(rec.id);
      const note: BoardPinnedNote = {
        id: rec.id,
        title: typeof rec.title === "string" ? rec.title : "",
        body: typeof rec.body === "string" ? rec.body : "",
        color: typeof rec.color === "string" ? rec.color : "#d97706",
        x: Math.round(finiteNumber(rec.x, 80)),
        y: Math.round(finiteNumber(rec.y, 80)),
      };
      if (typeof rec.width === "number" && Number.isFinite(rec.width)) {
        note.width = Math.max(180, Math.min(480, Math.round(rec.width)));
      }
      if (rec.kind === "note" || rec.kind === "excerpt" || rec.kind === "image") {
        note.kind = rec.kind;
      }
      if (typeof rec.imageUrl === "string" && rec.imageUrl.trim()) {
        note.imageUrl = rec.imageUrl.trim();
      }
      if (typeof rec.imageAlt === "string" && rec.imageAlt.trim()) {
        note.imageAlt = rec.imageAlt.trim();
      }
      if (rec.heading === "normal" || rec.heading === "h1" || rec.heading === "h2") {
        note.heading = rec.heading;
      }
      if (typeof rec.stackId === "string" && validStackIds.has(rec.stackId)) {
        note.stackId = rec.stackId;
      }
      if (rec.sourceAnchor && typeof rec.sourceAnchor === "object" && !Array.isArray(rec.sourceAnchor)) {
        const anc = rec.sourceAnchor as Record<string, unknown>;
        if (typeof anc.sourceId === "string" && anc.sourceId) {
          note.sourceAnchor = {
            sourceId: anc.sourceId,
            versionId: typeof anc.versionId === "string" && anc.versionId ? anc.versionId : undefined,
            sourceTitle: typeof anc.sourceTitle === "string" ? anc.sourceTitle : "关联资料",
            quote: typeof anc.quote === "string" ? anc.quote : undefined,
            page: typeof anc.page === "number" && Number.isFinite(anc.page) ? Math.round(anc.page) : null,
            charStart:
              typeof anc.charStart === "number" && Number.isFinite(anc.charStart)
                ? Math.round(anc.charStart)
                : null,
            charEnd:
              typeof anc.charEnd === "number" && Number.isFinite(anc.charEnd)
                ? Math.round(anc.charEnd)
                : null,
            annotationId:
              typeof anc.annotationId === "string" && anc.annotationId ? anc.annotationId : undefined,
          };
        }
      }
      pinnedNotes.push(note);
    }
  }

  const stacks: BoardStack[] = rawStacks.map((stack) => ({
    ...stack,
    itemIds: Array.from(new Set(stack.itemIds.filter((id) => validPinnedIds.has(id)))),
  }));

  const dividers: BoardDivider[] = [];
  if (Array.isArray(obj.dividers)) {
    for (const item of obj.dividers) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id) continue;
      dividers.push({
        id: rec.id,
        title: typeof rec.title === "string" && rec.title.trim() ? rec.title : "章节分区",
        color: typeof rec.color === "string" ? rec.color : STAGE_COLORS[1],
        y: Math.round(finiteNumber(rec.y, 240)),
      });
    }
  }

  const groups: BoardGroup[] = [];
  const validGroupIds = new Set<string>();
  if (Array.isArray(obj.groups)) {
    for (const item of obj.groups) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== "string" || !rec.id) continue;
      validGroupIds.add(rec.id);
      groups.push({
        id: rec.id,
        title: typeof rec.title === "string" && rec.title.trim() ? rec.title : "未命名分组",
        color: typeof rec.color === "string" ? rec.color : STAGE_COLORS[0],
        x: Math.round(finiteNumber(rec.x, 40)),
        y: Math.round(finiteNumber(rec.y, 40)),
        width: Math.max(220, Math.round(finiteNumber(rec.width, 360))),
        height: Math.max(120, Math.round(finiteNumber(rec.height, 260))),
        collapsed: rec.collapsed === true,
      });
    }
  }

  const node_meta: Record<string, BoardNodeMeta> = {};
  if (obj.node_meta && typeof obj.node_meta === "object" && !Array.isArray(obj.node_meta)) {
    for (const [id, meta] of Object.entries(obj.node_meta as Record<string, unknown>)) {
      if (!meta || typeof meta !== "object" || Array.isArray(meta)) continue;
      const rec = meta as Record<string, unknown>;
      const clean: BoardNodeMeta = {};
      if (typeof rec.zIndex === "number" && Number.isFinite(rec.zIndex)) {
        clean.zIndex = Math.round(rec.zIndex);
      }
      if (typeof rec.locked === "boolean") {
        clean.locked = rec.locked;
      }
      if (typeof rec.parentId === "string" && validGroupIds.has(rec.parentId)) {
        clean.parentId = rec.parentId;
      }
      if (typeof rec.color === "string" && rec.color.trim()) {
        clean.color = rec.color.trim();
      }
      if (
        clean.zIndex !== undefined ||
        clean.locked !== undefined ||
        clean.parentId !== undefined ||
        clean.color !== undefined
      ) {
        node_meta[id] = clean;
      }
    }
  }

  const canvasBg =
    obj.canvasBg === "dots" || obj.canvasBg === "grid" || obj.canvasBg === "plain"
      ? obj.canvasBg
      : undefined;
  const canvasTint =
    obj.canvasTint === "default" ||
    obj.canvasTint === "warm" ||
    obj.canvasTint === "mist" ||
    obj.canvasTint === "sage"
      ? obj.canvasTint
      : undefined;

  return {
    schema_version: BOARD_SCHEMA_VERSION,
    positions,
    stages,
    customEdges,
    pinnedNotes,
    groups,
    stacks,
    dividers,
    node_meta,
    ...(canvasBg ? { canvasBg } : {}),
    ...(canvasTint ? { canvasTint } : {}),
  };
}

export function cloneOverlay(overlay: GraphBoardOverlay): GraphBoardOverlay {
  return {
    schema_version: overlay.schema_version ?? BOARD_SCHEMA_VERSION,
    positions: Object.fromEntries(
      Object.entries(overlay.positions).map(([k, v]) => [k, { x: v.x, y: v.y }]),
    ),
    stages: overlay.stages.map((s) => ({ ...s })),
    customEdges: overlay.customEdges.map((e) => ({ ...e })),
    pinnedNotes: overlay.pinnedNotes.map((n) => ({
      ...n,
      sourceAnchor: n.sourceAnchor ? { ...n.sourceAnchor } : undefined,
    })),
    groups: overlay.groups.map((g) => ({ ...g })),
    stacks: overlay.stacks.map((st) => ({ ...st, itemIds: [...st.itemIds] })),
    dividers: overlay.dividers.map((d) => ({ ...d })),
    node_meta: Object.fromEntries(
      Object.entries(overlay.node_meta).map(([k, v]) => [k, { ...v }]),
    ),
    ...(overlay.canvasBg ? { canvasBg: overlay.canvasBg } : {}),
    ...(overlay.canvasTint ? { canvasTint: overlay.canvasTint } : {}),
  };
}

/**
 * Strip noisy auto-extracted boilerplate prefixes like "来源自 Spring面试题，位于 15 个片段，属于概念"
 * so knowledge cards on the spatial board show crisp, meaningful notes instead of repeated filler.
 */
export function cleanKnowledgeNodePreview(raw: string | undefined | null): string {
  if (!raw) return "";
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "";
  // Drop pure boilerplate provenance lines generated by legacy extraction.
  text = text
    .replace(
      /^(?:来源自|出自|来自)\s*[^，。；;\n]{1,60}[，,]\s*(?:位于|出现在)?\s*\d+\s*个?(?:片段|处|节点)(?:[，,]\s*(?:属于|类型为)?[^。；;\n]{1,24})?[。；;，,\s]*/u,
      "",
    )
    .replace(/^(?:在|于)\s*[^，。]{1,40}\s*中(?:提及|出现)\s*\d+\s*次[。；;，,\s]*/u, "")
    .trim();
  return text;
}

/** Extract unique #tags from free-card text (ignoring Markdown heading hashes). */
export function extractCardTags(text: string | undefined | null): string[] {
  if (!text) return [];
  const tags: string[] = [];
  const seen = new Set<string>();
  const re = /(?:^|[\s(（【])#([\p{L}\p{N}_/-]{1,24})(?=$|[\s.,;:!?。，；：！？)）】#])/gu;
  let match = re.exec(text);
  while (match) {
    const tag = match[1].trim();
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      tags.push(tag);
    }
    match = re.exec(text);
  }
  return tags;
}

/** Toggle a Markdown task-list line (`- [ ]` <-> `- [x]`) at a given line index. */
export function toggleChecklistLine(body: string, lineIndex: number): string {
  const lines = body.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return body;
  const line = lines[lineIndex];
  if (/^\s*[-*]\s+\[\s\]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[\s\](\s+)/, "$1[x]$2");
  } else if (/^\s*[-*]\s+\[[xX]\]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[[xX]\](\s+)/, "$1[ ]$2");
  }
  return lines.join("\n");
}

/** Extract the first valid `<img src="..." alt="...">` from HTML drag payloads. */
export function extractImageFromHtml(html: string | undefined | null): { src: string; alt: string } | null {
  if (!html) return null;
  const imgMatch = html.match(/<img\b[^>]*>/i);
  if (!imgMatch) return null;
  const tag = imgMatch[0];
  const srcMatch = tag.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
  const rawSrc = (srcMatch?.[1] || srcMatch?.[2] || srcMatch?.[3] || "")
    .replace(/&amp;/g, "&")
    .trim();
  if (!rawSrc || /^(?:javascript|vbscript):/i.test(rawSrc)) return null;
  const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const alt = (altMatch?.[1] ?? altMatch?.[2] ?? "").trim();
  return { src: rawSrc, alt };
}

export function pushBoardHistory(
  history: BoardHistory | undefined,
  snapshot: GraphBoardOverlay,
  maxSteps = MAX_BOARD_HISTORY,
): BoardHistory {
  const prevPast = history?.past ?? [];
  const nextPast = [...prevPast, cloneOverlay(snapshot)];
  if (nextPast.length > maxSteps) {
    nextPast.splice(0, nextPast.length - maxSteps);
  }
  return { past: nextPast, future: [] };
}

export function undoBoardHistory(
  history: BoardHistory | undefined,
  current: GraphBoardOverlay,
): { overlay: GraphBoardOverlay; history: BoardHistory } | null {
  if (!history || history.past.length === 0) return null;
  const past = history.past.slice(0, -1);
  const previous = cloneOverlay(history.past[history.past.length - 1]);
  const future = [cloneOverlay(current), ...history.future].slice(0, MAX_BOARD_HISTORY);
  return { overlay: previous, history: { past, future } };
}

export function redoBoardHistory(
  history: BoardHistory | undefined,
  current: GraphBoardOverlay,
): { overlay: GraphBoardOverlay; history: BoardHistory } | null {
  if (!history || history.future.length === 0) return null;
  const [nextOverlay, ...restFuture] = history.future;
  const past = [...history.past, cloneOverlay(current)].slice(-MAX_BOARD_HISTORY);
  return { overlay: cloneOverlay(nextOverlay), history: { past, future: restFuture } };
}

export function computeAlignedPositions(
  items: BoxItem[],
  kind: AlignKind,
): Record<string, BoardPoint> {
  const movable = items.filter((it) => !it.locked);
  if (movable.length < 2) return {};
  if ((kind === "distributeH" || kind === "distributeV") && movable.length < 3) {
    return {};
  }

  const out: Record<string, BoardPoint> = {};

  if (kind === "left") {
    const minX = Math.min(...movable.map((i) => i.x));
    for (const it of movable) out[it.id] = { x: snapToGridValue(minX), y: Math.round(it.y) };
    return out;
  }
  if (kind === "right") {
    const maxRight = Math.max(...movable.map((i) => i.x + i.width));
    for (const it of movable) {
      out[it.id] = { x: snapToGridValue(maxRight - it.width), y: Math.round(it.y) };
    }
    return out;
  }
  if (kind === "centerX") {
    const minX = Math.min(...movable.map((i) => i.x));
    const maxRight = Math.max(...movable.map((i) => i.x + i.width));
    const center = (minX + maxRight) / 2;
    for (const it of movable) {
      out[it.id] = { x: snapToGridValue(center - it.width / 2), y: Math.round(it.y) };
    }
    return out;
  }
  if (kind === "top") {
    const minY = Math.min(...movable.map((i) => i.y));
    for (const it of movable) out[it.id] = { x: Math.round(it.x), y: snapToGridValue(minY) };
    return out;
  }
  if (kind === "bottom") {
    const maxBottom = Math.max(...movable.map((i) => i.y + i.height));
    for (const it of movable) {
      out[it.id] = { x: Math.round(it.x), y: snapToGridValue(maxBottom - it.height) };
    }
    return out;
  }
  if (kind === "centerY") {
    const minY = Math.min(...movable.map((i) => i.y));
    const maxBottom = Math.max(...movable.map((i) => i.y + i.height));
    const center = (minY + maxBottom) / 2;
    for (const it of movable) {
      out[it.id] = { x: Math.round(it.x), y: snapToGridValue(center - it.height / 2) };
    }
    return out;
  }
  if (kind === "distributeH") {
    const sorted = [...movable].sort((a, b) => a.x - b.x);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const totalSpan = last.x + last.width - first.x;
    const sumWidths = sorted.reduce((acc, it) => acc + it.width, 0);
    const gap = Math.max(16, (totalSpan - sumWidths) / (sorted.length - 1));
    let cursor = first.x;
    for (const it of sorted) {
      out[it.id] = { x: snapToGridValue(cursor), y: Math.round(it.y) };
      cursor += it.width + gap;
    }
    return out;
  }
  // distributeV
  const sorted = [...movable].sort((a, b) => a.y - b.y);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSpan = last.y + last.height - first.y;
  const sumHeights = sorted.reduce((acc, it) => acc + it.height, 0);
  const gap = Math.max(16, (totalSpan - sumHeights) / (sorted.length - 1));
  let cursor = first.y;
  for (const it of sorted) {
    out[it.id] = { x: Math.round(it.x), y: snapToGridValue(cursor) };
    cursor += it.height + gap;
  }
  return out;
}

export function computeGroupBoundsFromItems(
  items: BoxItem[],
  padding = { top: 56, right: 24, bottom: 24, left: 24 },
): {
  bounds: { x: number; y: number; width: number; height: number };
  relativePositions: Record<string, BoardPoint>;
} | null {
  if (items.length === 0) return null;
  const minX = Math.min(...items.map((i) => i.x));
  const minY = Math.min(...items.map((i) => i.y));
  const maxX = Math.max(...items.map((i) => i.x + i.width));
  const maxY = Math.max(...items.map((i) => i.y + i.height));

  const gx = snapToGridValue(minX - padding.left);
  const gy = snapToGridValue(minY - padding.top);
  const gw = Math.max(260, snapToGridValue(maxX - minX + padding.left + padding.right));
  const gh = Math.max(160, snapToGridValue(maxY - minY + padding.top + padding.bottom));

  const relativePositions: Record<string, BoardPoint> = {};
  for (const it of items) {
    relativePositions[it.id] = {
      x: Math.max(8, snapToGridValue(it.x - gx)),
      y: Math.max(44, snapToGridValue(it.y - gy)),
    };
  }
  return {
    bounds: { x: gx, y: gy, width: gw, height: gh },
    relativePositions,
  };
}

export function findContainingGroup(
  absCenter: BoardPoint,
  groups: BoardGroup[],
): BoardGroup | null {
  // Check top-most (last) non-collapsed group containing the point.
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const g = groups[i];
    if (g.collapsed) continue;
    if (
      absCenter.x >= g.x &&
      absCenter.x <= g.x + g.width &&
      absCenter.y >= g.y &&
      absCenter.y <= g.y + g.height
    ) {
      return g;
    }
  }
  return null;
}

export function toAbsolutePoint(
  pos: BoardPoint,
  parentId: string | null | undefined,
  groups: BoardGroup[],
): BoardPoint {
  if (!parentId) return { x: Math.round(pos.x), y: Math.round(pos.y) };
  const parent = groups.find((g) => g.id === parentId);
  if (!parent) return { x: Math.round(pos.x), y: Math.round(pos.y) };
  return { x: Math.round(parent.x + pos.x), y: Math.round(parent.y + pos.y) };
}

export function toRelativePoint(absPos: BoardPoint, group: BoardGroup): BoardPoint {
  return {
    x: Math.max(8, snapToGridValue(absPos.x - group.x)),
    y: Math.max(44, snapToGridValue(absPos.y - group.y)),
  };
}
