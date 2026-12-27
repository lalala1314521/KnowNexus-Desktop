import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { ConceptLinkSourceEvidence } from "../../../types";
import { cn } from "../../lib/cn";
import { evidenceLocator } from "./curationRules";

export interface GalaxyEvidenceListProps {
  items: readonly ConceptLinkSourceEvidence[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (item: ConceptLinkSourceEvidence) => void;
}

const BATCH_SIZE = 3;

function resolveSourceName(item: ConceptLinkSourceEvidence): string {
  const sourceName = item.source_name?.trim();
  if (sourceName) return sourceName;
  const graphTitle = item.graph_title?.trim();
  if (graphTitle) return graphTitle;
  return "未命名资料";
}

function formatVersionLabel(versionNumber: number): string {
  return Number.isFinite(versionNumber) ? `版本 v${versionNumber}` : "版本未知";
}

function getReviewStatusMeta(
  status: ConceptLinkSourceEvidence["review_status"],
): { label: string; className: string } | null {
  if (status === "confirmed") {
    return {
      label: "已确认",
      className: "bg-[var(--ok-soft)] text-[var(--ok)]",
    };
  }
  if (status === "pending") {
    return {
      label: "待确认",
      className: "bg-[var(--warn-soft)] text-[var(--warn)]",
    };
  }
  if (status === "rejected") {
    return {
      label: "已拒绝",
      className: "bg-[var(--danger-soft)] text-[var(--danger)]",
    };
  }
  return null;
}

function buildItemKey(item: ConceptLinkSourceEvidence, index: number): string {
  return `${item.relation_id}:${item.source_version_id}:${item.chunk_id}:${item.start}:${item.end}:${index}`;
}

export function GalaxyEvidenceList({
  items,
  loading,
  error,
  onRetry,
  onOpen,
}: GalaxyEvidenceListProps) {
  const listId = useId();
  const primaryBatchButtonRef = useRef<HTMLButtonElement>(null);

  const itemsSignature = items
    .map(
      (item) =>
        `${item.relation_id}:${item.source_version_id}:${item.chunk_id}:${item.start}:${item.end}`,
    )
    .join("|");

  const [pagination, setPagination] = useState<{
    signature: string;
    visibleCount: number;
  }>({
    signature: itemsSignature,
    visibleCount: BATCH_SIZE,
  });

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="w-full min-w-0 space-y-2"
      >
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs text-[var(--ink-secondary)]">
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]"
            aria-hidden="true"
          />
          <span className="min-w-0 truncate">正在加载原文引文…</span>
        </div>

        <div aria-hidden="true" className="space-y-2">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="v2-skeleton h-3 w-28" />
              <div className="v2-skeleton h-4 w-12" />
            </div>
            <div className="v2-skeleton h-9 w-full" />
          </div>
        </div>
      </div>
    );
  }

  const errorText = error.trim();
  if (errorText) {
    return (
      <div
        role="alert"
        className="w-full min-w-0 rounded-xl border border-[var(--border-strong)] bg-[var(--danger-soft)] p-3 space-y-2.5"
      >
        <div className="flex items-start gap-2 min-w-0">
          <AlertCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--danger)]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium text-[var(--ink-primary)] leading-snug">
              原文引文加载失败
            </p>
            <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)] break-words [overflow-wrap:anywhere]">
              {errorText}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRetry}
            className="v2-pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>重试</span>
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-3 space-y-1"
      >
        <p className="text-xs font-medium text-[var(--ink-secondary)] leading-snug">
          暂无可定位的原文引文
        </p>
        <p className="text-[11px] leading-relaxed text-[var(--ink-muted)] break-words [overflow-wrap:anywhere]">
          当前关联缺少可精确回溯到资料版本的原文引句。
        </p>
      </div>
    );
  }

  const visibleCount =
    pagination.signature === itemsSignature
      ? Math.min(items.length, Math.max(BATCH_SIZE, pagination.visibleCount))
      : Math.min(items.length, BATCH_SIZE);

  const visibleItems = items.slice(0, visibleCount);
  const remainingCount = items.length - visibleItems.length;
  const hasMore = remainingCount > 0;
  const canCollapse = items.length > BATCH_SIZE && visibleItems.length > BATCH_SIZE;
  const nextBatchCount = Math.min(BATCH_SIZE, remainingCount);
  const isBatched = items.length > BATCH_SIZE;

  const handleShowMore = () => {
    setPagination({
      signature: itemsSignature,
      visibleCount: Math.min(items.length, visibleItems.length + BATCH_SIZE),
    });
  };

  const handleCollapse = (restoreFocusToPrimary: boolean) => {
    setPagination({
      signature: itemsSignature,
      visibleCount: BATCH_SIZE,
    });
    if (restoreFocusToPrimary) {
      primaryBatchButtonRef.current?.focus();
    }
  };

  return (
    <div className="w-full min-w-0 space-y-2">
      <ul
        id={listId}
        aria-label="原文引文列表"
        className="w-full min-w-0 space-y-2"
      >
        {visibleItems.map((item, index) => {
          const sourceName = resolveSourceName(item);
          const versionLabel = formatVersionLabel(item.version_number);
          const quoteText = item.quote.trim();
          const statusMeta = getReviewStatusMeta(item.review_status);

          return (
            <li key={buildItemKey(item, index)} className="min-w-0">
              <article
                aria-label={`${sourceName}，${versionLabel}`}
                className="w-full min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 space-y-2 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <span
                    title={sourceName}
                    className="min-w-0 flex-1 text-xs font-medium leading-snug text-[var(--ink-primary)] line-clamp-2 break-words [overflow-wrap:anywhere]"
                  >
                    {sourceName}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums text-[var(--ink-secondary)]">
                    {versionLabel}
                  </span>
                </div>

                <blockquote className="min-w-0 max-w-full rounded-r-lg border-l-2 border-[var(--accent)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs leading-relaxed text-[var(--ink-primary)] whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {quoteText ? (
                    quoteText
                  ) : (
                    <span className="text-[var(--ink-muted)]">
                      暂缺可定位原文引句
                    </span>
                  )}
                </blockquote>

                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex items-center gap-1.5">
                    {statusMeta ? (
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
                          statusMeta.className,
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    aria-label={`打开原文：${sourceName}（${versionLabel}）`}
                    disabled={!evidenceLocator(item)}
                    onClick={() => onOpen(item)}
                    className="v2-pressable inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--accent)] hover:border-[var(--border-strong)] hover:bg-[var(--accent-soft)] transition-colors shrink-0"
                  >
                    <span>打开原文</span>
                    <ExternalLink
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {isBatched ? (
        <div className="w-full min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
            <span aria-live="polite" className="min-w-0 truncate">
              已显示 {visibleItems.length} / {items.length} 条原文引文
            </span>
            {canCollapse && hasMore ? (
              <button
                type="button"
                aria-controls={listId}
                onClick={() => handleCollapse(true)}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors shrink-0"
              >
                收起
              </button>
            ) : null}
          </div>

          <button
            ref={primaryBatchButtonRef}
            type="button"
            aria-expanded={!hasMore}
            aria-controls={listId}
            onClick={hasMore ? handleShowMore : () => handleCollapse(false)}
            className="w-full min-w-0 flex items-center justify-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
          >
            {hasMore ? (
              <>
                <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {remainingCount > nextBatchCount
                    ? `显示更多（+${nextBatchCount}，剩余 ${remainingCount} 条）`
                    : `显示剩余 ${remainingCount} 条`}
                </span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">收起引文列表</span>
              </>
            )}
          </button>
        </div>
      ) : null}
    </div>
  );
}
