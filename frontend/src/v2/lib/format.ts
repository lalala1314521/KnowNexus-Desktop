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
  URL: "#0d9488",
  TXT: "#6366f1",
  RST: "#7c3aed",
  HTML: "#ea580c",
  PY: "#d97706",
  JSON: "#0891b2",
  正文: "#64748b",
};

const EXT_TO_FORMAT: Record<string, string> = {
  pdf: "PDF",
  md: "MD",
  markdown: "MD",
  docx: "DOCX",
  txt: "TXT",
  rst: "RST",
  html: "HTML",
  htm: "HTML",
  py: "PY",
  ts: "TS",
  tsx: "TSX",
  js: "JS",
  json: "JSON",
  ipynb: "IPYNB",
  srt: "SRT",
  vtt: "VTT",
};

export function sourceTypeTint(type?: string | null): string {
  const label = sourceTypeLabel(type);
  return SOURCE_TYPE_TINTS[label] ?? "#64748b";
}

/** Resolve real human-readable file format (PDF/MD/DOCX/TXT...) even for vault-imported files. */
export function resolveSourceFormat(
  source: Pick<SourceSummary, "type" | "source_name" | "title">,
): string {
  const rawType = (source.type || "").trim().toLowerCase();
  if (rawType === "url" || rawType === "web") return "URL";
  const pathCandidate = (source.source_name || source.title || "").trim();
  const extMatch = pathCandidate.match(/\.([a-zA-Z0-9]{1,8})$/);
  if (extMatch) {
    const mapped = EXT_TO_FORMAT[extMatch[1].toLowerCase()];
    if (mapped) return mapped;
  }
  if (rawType === "vault" || rawType === "file") return "TXT";
  return sourceTypeLabel(source.type);
}

/** Extract concise filename & immediate parent folder from a full path or URL. */
export function extractSourceLocation(sourceName?: string | null): {
  fileName: string;
  folderName: string;
} {
  const raw = (sourceName || "").trim();
  if (!raw) return { fileName: "", folderName: "" };
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      return { fileName: u.hostname, folderName: "" };
    } catch {
      return { fileName: raw.slice(0, 32), folderName: "" };
    }
  }
  const parts = raw.split(/[\\/]+/).filter(Boolean);
  if (parts.length === 0) return { fileName: "", folderName: "" };
  const fileName = parts[parts.length - 1] ?? "";
  const folderName = parts.length >= 2 ? parts[parts.length - 2] ?? "" : "";
  return { fileName, folderName };
}

/** Strip raw Markdown/RST tokens so card & list excerpts read as clean prose. */
export function cleanExcerptText(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/(^|\s)#{1,6}\s+/g, "$1")
    .replace(/[*=~^#]{4,}/g, " ")
    .replace(/[*_`~>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Derive an editorial display title + clean excerpt for Library/Orbit cards.
 * When `source.title` is a bare ASCII filename stem (e.g. `objimpl`) and `summary`
 * begins with a Markdown heading (`# 对象实现支持 ...`), promotes that heading so
 * large technical folders are immediately readable while preserving the filename pill.
 */
export function extractSourceDisplayMeta(
  source: Pick<SourceSummary, "type" | "title" | "source_name" | "summary">,
): {
  displayTitle: string;
  excerpt: string;
  fileName: string;
  folderName: string;
  format: string;
  formatTint: string;
} {
  const baseTitle = cleanDisplayTitle(source.title || source.source_name);
  const { fileName, folderName } = extractSourceLocation(source.source_name);
  const format = resolveSourceFormat(source);
  const formatTint = sourceTypeTint(format);
  const rawSummary = (source.summary || "").trim();

  let displayTitle = baseTitle;
  let excerptSource = rawSummary;

  const isBareSlugTitle = /^[a-z0-9_.-]{1,36}$/i.test(baseTitle);
  if (isBareSlugTitle && rawSummary.startsWith("#")) {
    const headingMatch = rawSummary.match(/^#{1,4}\s+([^\r\n#]{2,42})(?:\s+([\s\S]*))?$/);
    if (headingMatch) {
      const candidateHeading = headingMatch[1].trim();
      // If heading has clear CJK or human words followed by body separated by space, split cleanly
      const splitIdx = candidateHeading.search(/\s{2,}|[。！？]/);
      const cleanHeading =
        splitIdx > 1 ? candidateHeading.slice(0, splitIdx).trim() : candidateHeading;
      if (cleanHeading.length >= 2 && cleanHeading.length <= 36 && cleanHeading !== baseTitle) {
        displayTitle = cleanHeading;
        excerptSource = rawSummary.slice(rawSummary.indexOf(cleanHeading) + cleanHeading.length).trim();
      }
    }
  }

  const excerpt = cleanExcerptText(excerptSource || rawSummary);
  return { displayTitle, excerpt, fileName, folderName, format, formatTint };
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
