import type { SourceSummary } from "../../types";

const DATE_FMT = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const SHORT_DATE_FMT = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
});

const TIME_FMT = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return DATE_FMT.format(d);
}

export function formatShortDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay ? TIME_FMT.format(d) : SHORT_DATE_FMT.format(d);
}

export function formatBytes(size?: number | null): string {
  if (!size || size <= 0) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function sourceTypeLabel(type?: string | null): string {
  const clean = (type || "TXT").trim().toUpperCase();
  if (clean === "TEXT") return "TXT";
  if (clean === "EXTRACTED_TEXT") return "正文";
  return clean;
}

const SOURCE_TYPE_TINTS: Record<string, string> = {
  PDF: "#e11d48",
  MD: "#2563eb",
  DOCX: "#0284c7",
  URL: "#059669",
  TXT: "#7c3aed",
  PY: "#d97706",
  正文: "#64748b",
};

export function sourceTypeTint(type?: string | null): string {
  const label = sourceTypeLabel(type);
  return SOURCE_TYPE_TINTS[label] ?? "#64748b";
}

/** Strip Sphinx/RST underline runs (*** / ===) and Markdown heading hashes from display titles. */
export function cleanDisplayTitle(raw?: string | null, fallback = "未命名资料"): string {
  const text = (raw || "").trim();
  if (!text) return fallback;
  const rstSplit = text.split(/\s+[*=~^#-]{4,}(?:\s+|$)/)[0]?.trim();
  const base = (rstSplit || text).replace(/^#{1,6}\s+/, "").trim();
  return base || text;
}

export function sourceChunkCount(source: SourceSummary): number {
  return source.index_state?.chunk_count ?? source.chunks ?? 0;
}

const INDEX_STATUS_LABELS: Record<string, string> = {
  ready: "已索引",
  building: "索引中",
  pending: "待索引",
  failed: "索引失败",
  needs_rebuild: "需重建",
};

export function indexStatusLabel(status?: string | null): string {
  if (!status) return "未索引";
  return INDEX_STATUS_LABELS[status] ?? status;
}

const PARSE_STATUS_LABELS: Record<string, string> = {
  ready: "已解析",
  pending: "待解析",
  failed: "解析失败",
  received: "已接收",
  legacy_extracted_only: "已提取正文",
};

export function parseStatusLabel(status?: string | null): string {
  if (!status) return "未知";
  return PARSE_STATUS_LABELS[status] ?? status;
}

const NODE_TYPE_LABELS: Record<string, string> = {
  question: "核心问题",
  concept: "概念",
  method: "方法",
  case: "案例",
  formula: "公式",
  conclusion: "结论",
  source: "来源",
};

export function nodeTypeLabel(type?: string | null): string {
  if (!type) return "节点";
  return NODE_TYPE_LABELS[type.toLowerCase()] ?? type;
}

const RELATION_TYPE_LABELS: Record<string, string> = {
  contains: "包含",
  partOf: "属于",
  depends: "依赖",
  prerequisite: "先修",
  cause: "导致",
  causes: "导致",
  contrast: "对比",
  extends: "扩展",
  example: "例证",
  supports: "支持",
  similar: "相似",
  related: "相关",
};

export function relationTypeLabel(type?: string | null): string {
  if (!type) return "关联";
  return RELATION_TYPE_LABELS[type] ?? type;
}

const MASTERY_LABELS: Record<string, string> = {
  unseen: "未学习",
  new: "初识",
  learning: "学习中",
  weak: "薄弱",
  medium: "一般",
  stable: "稳固",
  strong: "熟练",
  forgotten: "待巩固",
};

export function masteryLabel(value?: string | null): string {
  if (!value) return "未学习";
  return MASTERY_LABELS[value] ?? value;
}

export function errorMessage(reason: unknown, fallback = "操作失败，请稍后重试"): string {
  if (reason instanceof Error && reason.message.trim()) return reason.message;
  if (typeof reason === "string" && reason.trim()) return reason;
  return fallback;
}
