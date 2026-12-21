import { Check, Stamp } from "lucide-react";
import { cn } from "../../lib/cn";
import { SimpleTooltip } from "../ui/Tooltip";
import "./tactile-optical.css";

const FORMAT_STRIP_COLORS: Record<string, string> = {
  PDF: "#cf4b3f",
  MD: "#4b5563",
  MARKDOWN: "#4b5563",
  DOC: "#2d6cdf",
  DOCX: "#2d6cdf",
  WEB: "#1c9c6c",
  URL: "#1c9c6c",
  HTML: "#1c9c6c",
  TXT: "#64748b",
  CODE: "#6d5bd0",
  IPYNB: "#d97706",
};

export function resolvePaperFormatLabel(rawFormat?: string | null): string {
  const clean = (rawFormat || "TXT").trim().toUpperCase();
  if (clean === "MARKDOWN") return "MD";
  if (clean === "DOCX") return "DOC";
  if (clean === "URL" || clean === "HTML") return "WEB";
  return clean.slice(0, 4) || "TXT";
}

export function resolvePaperFormatColor(rawFormat?: string | null): string {
  const key = (rawFormat || "TXT").trim().toUpperCase();
  return FORMAT_STRIP_COLORS[key] ?? FORMAT_STRIP_COLORS[resolvePaperFormatLabel(key)] ?? "#64748b";
}

/**
 * Crisp folded-corner paper icon with high-contrast format strip (`PDF`, `MD`, `DOC`, `WEB`, `TXT`).
 */
export function FormatPaperIcon({
  format,
  className,
}: {
  format?: string | null;
  className?: string;
}) {
  const label = resolvePaperFormatLabel(format);
  const color = resolvePaperFormatColor(format);
  return (
    <span className={cn("kn-paper-badge", className)} aria-hidden="true">
      <span className="kn-paper-badge-lines">
        <span style={{ width: 12 }} />
        <span style={{ width: 16 }} />
      </span>
      <span className="kn-paper-badge-strip" style={{ backgroundColor: color }}>
        {label}
      </span>
    </span>
  );
}

export type ReadingStateKind = "unread" | "reading" | "done";

export function classifyReadingState(readPct: number, stamped?: boolean): ReadingStateKind {
  if (stamped || readPct >= 95) return "done";
  if (readPct > 0) return "reading";
  return "unread";
}

/**
 * Clean 3-state reading status indicator (`○ 未读` / `◐ 在读` / `● 已读`).
 */
export function ReadingStatusBadge({
  readPct,
  stamped = false,
  showPercent = false,
  className,
}: {
  readPct: number;
  stamped?: boolean;
  showPercent?: boolean;
  className?: string;
}) {
  const state = classifyReadingState(readPct, stamped);
  const pct = Math.max(0, Math.min(100, Math.round(readPct)));

  return (
    <span
      className={cn("kn-status-badge", className)}
      data-state={state}
      title={
        state === "done"
          ? stamped
            ? "已精读并落印"
            : `已读 ${pct}%`
          : state === "reading"
            ? `已读 ${pct}%`
            : "尚未开始阅读"
      }
    >
      {state === "done" ? (
        <span
          className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--ok)] text-white shrink-0"
          aria-hidden="true"
        >
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      ) : state === "reading" ? (
        <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="6"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.6"
          />
          <path d="M8 2 A6 6 0 0 0 8 14 Z" fill="var(--accent)" />
        </svg>
      ) : (
        <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="6"
            fill="none"
            stroke="var(--ink-muted)"
            strokeWidth="1.4"
            opacity="0.7"
          />
        </svg>
      )}
      <span>
        {state === "done"
          ? "已读"
          : state === "reading"
            ? showPercent
              ? `在读 ${pct}%`
              : "在读"
            : "未读"}
      </span>
    </span>
  );
}

/**
 * Translucent wax-glass Ex-Libris seal (`透光微雕藏书印`).
 */
export function ExLibrisSeal({
  reflection,
  stampedAt,
  tooltip,
  size = "sm",
  onClick,
  className,
}: {
  reflection?: string | null;
  stampedAt?: string | null;
  tooltip?: string;
  size?: "sm" | "icon";
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}) {
  const tip =
    tooltip?.trim() ||
    (reflection?.trim()
      ? `藏书印 · 「${reflection.trim()}」`
      : stampedAt
        ? `已落藏书印 · ${formatHumanRelativeTime(stampedAt)}`
        : "已落藏书印收藏");

  return (
    <SimpleTooltip label={tip}>
      <button
        type="button"
        data-size={size}
        onClick={onClick}
        aria-label={tip}
        className={cn("kn-exlibris-seal", className)}
      >
        <Stamp className={size === "icon" ? "h-3 w-3" : "h-2.5 w-2.5"} />
        {size === "sm" ? <span>藏印</span> : null}
      </button>
    </SimpleTooltip>
  );
}

/**
 * Human-friendly desktop relative timestamp (`今天 10:32`, `昨天 20:45`, `12 月 16 日`).
 */
export function formatHumanRelativeTime(iso?: string | null): string {
  if (!iso) return "—";
  const normalized = iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  const ts = parsed.getTime();
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");

  if (ts >= startToday) return `今天 ${hh}:${mm}`;
  if (ts >= startYesterday) return `昨天 ${hh}:${mm}`;
  if (parsed.getFullYear() === now.getFullYear()) {
    return `${parsed.getMonth() + 1} 月 ${parsed.getDate()} 日`;
  }
  return `${parsed.getFullYear()}/${parsed.getMonth() + 1}/${parsed.getDate()}`;
}
