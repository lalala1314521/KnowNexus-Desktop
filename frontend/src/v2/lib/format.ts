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

const DEDUP_SENTENCE_CHUNK_RE = /[^。！？!?;；\n]+[。！？!?;；\n]*/g;
const DEDUP_NORM_STRIP_RE = /[^\p{L}\p{N}_]+/gu;
const SENTENCE_END_PUNCT_SET = new Set(["。", "！", "？", "!", "?", ";", "；", "，", ","]);

function normalizeSentenceCore(raw: string): string {
  return raw.replace(DEDUP_NORM_STRIP_RE, "").toLowerCase();
}

/**
 * Remove immediately adjacent duplicate sentences or space-separated repeated
 * heading phrases that often leak from scraped Markdown documents.
 */
function deduplicateAdjacentSentences(input: string): string {
  if (!input) return "";
  const chunks = input.match(DEDUP_SENTENCE_CHUNK_RE);
  if (!chunks || chunks.length === 0) return input;

  const dedupedChunks: string[] = [];
  let prevCore = "";
  for (const chunk of chunks) {
    const core = normalizeSentenceCore(chunk);
    if (core.length >= 4 && core === prevCore) {
      continue;
    }
    dedupedChunks.push(chunk);
    if (core) prevCore = core;
  }

  const finalChunks = dedupedChunks.map((chunk) => {
    const tokens = chunk.trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 2) return chunk;
    const out: string[] = [];
    let changed = false;
    let i = 0;
    while (i < tokens.length) {
      const maxSpan = Math.min(Math.floor((tokens.length - i) / 2), 8);
      let matched = 0;
      for (let span = maxSpan; span >= 1; span -= 1) {
        const left = tokens.slice(i, i + span);
        const right = tokens.slice(i + span, i + 2 * span);
        const leftNorm = normalizeSentenceCore(left.join(""));
        if (leftNorm.length < 6) continue;
        const rightNorm = normalizeSentenceCore(right.join(""));
        if (leftNorm === rightNorm) {
          const rightLastChar = right[right.length - 1]?.slice(-1) ?? "";
          const leftLastChar = left[left.length - 1]?.slice(-1) ?? "";
          if (SENTENCE_END_PUNCT_SET.has(rightLastChar) && !SENTENCE_END_PUNCT_SET.has(leftLastChar)) {
            out.push(...right);
          } else {
            out.push(...left);
          }
          i += 2 * span;
          matched = span;
          changed = true;
          break;
        }
      }
      if (matched === 0) {
        out.push(tokens[i]);
        i += 1;
      }
    }
    if (!changed) return chunk;
    const lead = /^\s/.test(chunk) ? " " : "";
    const trail = /\s$/.test(chunk) ? " " : "";
    return `${lead}${out.join(" ")}${trail}`;
  });

  return finalChunks.join("");
}

/**
 * Strip Markdown images (including truncated URLs), scraped anchor links,
 * regular Markdown links, truncated percent-encoded URL fragments, GitHub
 * callout markers, `[[kind:id|label]]` embeds, HTML tags, fenced code markers,
 * leading/trailing heading hashes, backslash escapes, inline emphasis syntax,
 * and adjacent duplicate sentences so cards, excerpts, and search snippets
 * always read as clean plain prose.
 */
export function cleanPlainSummary(raw?: string | null, maxLen?: number): string {
  if (!raw) return "";
  const stripped = raw
    // Complete and truncated Markdown images: ![alt](url) or ![alt](https://cdn...
    .replace(/!\[[^\]]*\]\((?:[^()\s]|\([^)]*\))*\)/g, " ")
    .replace(/!\[[^\]]*\]\([^\s)]*/g, " ")
    .replace(/!\[[^\]]*$/g, "")
    // Complete and truncated scraped empty / anchor links: [#](url), [](url)
    .replace(/\[(?:[#¶§🔗\s]*)\]\((?:[^()\s]|\([^)]*\))*\)/g, " ")
    .replace(/\[(?:[#¶§🔗\s]*)\]\([^\s)]*/g, " ")
    // Unwrap regular Markdown links (complete, tail-truncated, or head-truncated)
    .replace(/\[([^\]]+)\]\((?:[^()\s]|\([^)]*\))*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^\s)]*/g, "$1")
    .replace(/\]\((?:https?:\/\/|\/|#|%[0-9A-Fa-f]{2})[^\s)]*\)?/g, " ")
    // Strip leading window-truncated percent-encoded URL fragments & closing parens (e.g. BB%8B%E7%BB%8D...)
    .replace(/^\s*[0-9A-Za-z._~:/?#[\]@!$&'*+,;=-]*(?:%[0-9A-Fa-f]{2}){2,}[0-9A-Za-z._~:/?#[\]@!$&'*+,;=%-]*\)?\s*/g, "")
    // Strip leading window-truncated URLs / CDN asset paths (e.g. cdn.example.com/pic/a.png))
    .replace(/^\s*(?:https?:\/\/|\/\/|www\.|(?:[a-zA-Z0-9-]+\.)+(?:com|cn|org|net|io|dev|edu|gov|cc|me|app)\/)[A-Za-z0-9._~:/?#[\]@!$&'*+,;=%-]*\)?\s*/gi, "")
    .replace(/^\s*[A-Za-z0-9_./-]+\.(?:png|jpe?g|gif|webp|svg|bmp|ico|html?|pdf)(?:[?#][^\s)]*)?\)\s*/gi, "")
    // Strip bare inline URLs and inline multi-byte percent-encoded fragments
    .replace(/https?:\/\/[^\s)\]]+\)?/gi, " ")
    .replace(/(?:[0-9A-Za-z._~:/?#[\]@!$&'*+,;=-]*%[0-9A-Fa-f]{2}){2,}[0-9A-Za-z._~:/?#[\]@!$&'*+,;=%-]*\)?/g, " ")
    // Strip GitHub callout markers: [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]
    .replace(/\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, " ")
    // Strip Markdown task checkboxes (- [x] / - [ ])
    .replace(/(^|\s)[-*+]\s+\[[ xX]\]\s+/g, "$1")
    // Unwrap object embeds & wikilinks: [[source|concept|note:id|label]] -> label
    .replace(/\[\[(?:source|concept|note):[^\]|[\n]+\\?\|([^\]]+)\]\]/gi, "$1")
    .replace(/\[\[(?:source|concept|note):([^\]\n]+)\]\]/gi, "$1")
    .replace(/\[\[[^\]|[\n]+\\?\|([^\]]+)\]\]/g, "$1")
    .replace(/\[\[([^\]\n]+)\]\]/g, "$1")
    // Strip truncated/unclosed object embeds at preview boundary (e.g. "[[concept:..." or nested "[[")
    .replace(/\[\[(?:source|concept|note):[^\]|\n]*\\?\|([^\]\n]*)$/gi, "$1")
    .replace(/\[\[(?:source|concept|note):[^\]\n]*$/gi, "")
    .replace(/\[\[(?:source|concept|note):[^\]\s]*/gi, " ")
    .replace(/\[\[|\]\]/g, " ")
    // Strip fenced code markers (e.g. ```ts / ```)
    .replace(/```[a-zA-Z0-9_+-]*/g, " ")
    // Strip HTML tags (complete and truncated trailing tag)
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/<\/?[a-zA-Z][^>]*$/g, "")
    // Strip Markdown table separator rows
    .replace(/\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?/g, " ")
    // Strip heading prefixes and trailing/orphan heading hashes (preserving C# / F#)
    .replace(/(^|\s)#{1,6}\s+/g, "$1")
    .replace(/(^|\s)#{1,6}(?=\s|$|[，。！？；：、,.!?;:])/g, "$1")
    .replace(/#{2,6}(?=\s|$|[，。！？；：、,.!?;:])/g, "")
    .replace(/[*=~^#-]{4,}/g, " ")
    // Strip blockquote prefixes, table pipes, and inline emphasis / code syntax
    .replace(/(^|\s)>\s*/g, "$1")
    .replace(/[|>]/g, " ")
    .replace(/(?<!\\)(?:\*\*|__|~~|`)/g, "")
    .replace(/(?<!\\)\*/g, "")
    .replace(/(?<![A-Za-z0-9\\])_+|(?<!\\)_+(?![A-Za-z0-9])/g, "")
    // Unescape common Markdown backslash escapes (e.g. get\_tuple -> get_tuple)
    .replace(/\\([_*~`[\]()#+\-.!|])/g, "$1");

  const cleaned = deduplicateAdjacentSentences(stripped)
    .replace(/\s+/g, " ")
    .trim();

  if (typeof maxLen === "number" && maxLen > 0 && cleaned.length > maxLen) {
    return `${cleaned.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
  }
  return cleaned;
}

/** Strip raw Markdown/RST tokens so card & list excerpts read as clean prose. */
export function cleanExcerptText(raw?: string | null): string {
  return cleanPlainSummary(raw);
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
      const candidateHeading = cleanPlainSummary(headingMatch[1]);
      // If heading has clear CJK or human words followed by body separated by space, split cleanly
      const splitIdx = candidateHeading.search(/\s{2,}|[。！？]/);
      const cleanHeading =
        splitIdx > 1 ? candidateHeading.slice(0, splitIdx).trim() : candidateHeading;
      if (cleanHeading.length >= 2 && cleanHeading.length <= 36 && cleanHeading !== baseTitle) {
        displayTitle = cleanHeading;
        const headingPos = rawSummary.indexOf(cleanHeading);
        excerptSource =
          headingPos >= 0 ? rawSummary.slice(headingPos + cleanHeading.length).trim() : rawSummary;
      }
    }
  }

  let excerpt = cleanPlainSummary(excerptSource || rawSummary);
  if (excerpt && displayTitle) {
    const lowerExcerpt = excerpt.toLowerCase();
    const lowerTitle = displayTitle.toLowerCase();
    if (lowerExcerpt === lowerTitle) {
      excerpt = "";
    } else if (lowerExcerpt.startsWith(lowerTitle)) {
      const rest = excerpt.slice(displayTitle.length).replace(/^[\s:：\-—·|]+/, "").trim();
      if (rest !== excerpt) excerpt = rest;
    }
  }
  return { displayTitle, excerpt, fileName, folderName, format, formatTint };
}

/**
 * Shorten noisy absolute disk paths (`F:\workbuddy\...\c-api\intro.txt`) into
 * a compact, scannable relative path badge (`c-api/intro.txt`) while leaving
 * short non-path labels (`资料正文`, `随记`) untouched.
 */
export function formatCompactSourcePath(raw?: string | null): string {
  const cleaned = (raw || "").trim();
  if (!cleaned) return "";
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const u = new URL(cleaned);
      const pathPart = u.pathname && u.pathname !== "/" ? u.pathname.slice(0, 28) : "";
      return `${u.hostname}${pathPart}`;
    } catch {
      return cleaned;
    }
  }
  if (!cleaned.includes("\\") && !cleaned.includes("/")) return cleaned;
  const parts = cleaned.split(/[\\/]+/).filter(Boolean);
  if (parts.length <= 2) return parts.join("/");
  return parts.slice(-2).join("/");
}

/**
 * Group sources by their normalized parent directory path, automatically stripping
 * redundant shared disk prefixes so bulk-imported folders display crisp hierarchy labels.
 */
export function groupSourcesByFolder(
  sources: SourceSummary[],
): Array<{ key: string; label: string; fullPath: string; items: SourceSummary[] }> {
  const folderSegsById = new Map<string, string[]>();
  const allMultiSegs: string[][] = [];

  for (const s of sources) {
    const raw = (s.source_name || "").trim();
    if (!raw || /^https?:\/\//i.test(raw) || (!raw.includes("\\") && !raw.includes("/"))) {
      folderSegsById.set(s.id, []);
      continue;
    }
    const parts = raw.split(/[\\/]+/).filter(Boolean);
    const dirParts = parts.length > 1 ? parts.slice(0, -1) : [];
    folderSegsById.set(s.id, dirParts);
    if (dirParts.length > 0) allMultiSegs.push(dirParts);
  }

  // Compute common leading prefix to trim drive/workspace boilerplate while keeping >= 1 folder name
  let commonLen = 0;
  if (allMultiSegs.length > 1) {
    const minLen = Math.min(...allMultiSegs.map((segs) => segs.length));
    for (let i = 0; i < minLen - 1; i += 1) {
      const ref = allMultiSegs[0][i].toLowerCase();
      if (allMultiSegs.every((segs) => segs[i].toLowerCase() === ref)) {
        commonLen = i + 1;
      } else {
        break;
      }
    }
  } else if (allMultiSegs.length === 1 && allMultiSegs[0].length > 2) {
    commonLen = allMultiSegs[0].length - 2;
  }

  const buckets = new Map<string, { key: string; label: string; fullPath: string; items: SourceSummary[] }>();
  for (const s of sources) {
    const dirParts = folderSegsById.get(s.id) ?? [];
    if (dirParts.length === 0) {
      const key = "__root__";
      const bucket = buckets.get(key) ?? {
        key,
        label: "单篇与网页资料",
        fullPath: "",
        items: [],
      };
      bucket.items.push(s);
      buckets.set(key, bucket);
      continue;
    }
    const rel = dirParts.slice(commonLen);
    const label = (rel.length > 0 ? rel : dirParts.slice(-1)).join(" / ");
    const fullPath = dirParts.join("/");
    const key = fullPath.toLowerCase();
    const bucket = buckets.get(key) ?? { key, label, fullPath, items: [] };
    bucket.items.push(s);
    buckets.set(key, bucket);
  }

  return Array.from(buckets.values()).sort((a, b) => {
    if (a.key === "__root__") return 1;
    if (b.key === "__root__") return -1;
    return a.label.localeCompare(b.label, "zh-CN");
  });
}

/** Client-side fuzzy/multi-token matcher aligned with backend `list_sources` & `/search`. */
export function matchesFuzzySourceQuery(
  source: Pick<SourceSummary, "type" | "title" | "source_name" | "summary">,
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const meta = extractSourceDisplayMeta(source);
  const fields = [
    source.title,
    source.source_name,
    meta.displayTitle,
    meta.fileName,
    meta.folderName,
    meta.format,
    source.summary,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  const combined = fields.join(" ");
  if (combined.includes(q)) return true;

  const parts = q.split(/[\s/\\._-]+/).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => combined.includes(p))) return true;

  const normQ = q.replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
  if (normQ.length >= 3) {
    for (const candidate of fields.slice(0, 4)) {
      const normC = candidate.replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
      if (!normC) continue;
      if (normC.includes(normQ)) return true;
      let cursor = 0;
      let first = -1;
      let last = -1;
      let ok = true;
      for (const ch of normQ) {
        const idx = normC.indexOf(ch, cursor);
        if (idx === -1) {
          ok = false;
          break;
        }
        if (first === -1) first = idx;
        last = idx;
        cursor = idx + 1;
      }
      if (ok && last - first + 1 <= Math.max(normQ.length * 3, normQ.length + 6)) {
        return true;
      }
    }
  }
  return false;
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

export function errorMessage(reason: unknown, fallback = "操作失败，请稍后重试"): string {
  if (reason instanceof Error && reason.message.trim()) return reason.message;
  if (typeof reason === "string" && reason.trim()) return reason;
  return fallback;
}
