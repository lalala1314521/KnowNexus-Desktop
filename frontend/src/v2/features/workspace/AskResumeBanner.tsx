import type { AskResumeCandidate } from "../../../types";
import { cn } from "../../lib/cn";

export type AskResumeBannerProps = {
  candidate: AskResumeCandidate | null;
  notice?: string;
  disabled?: boolean;
  onResume: () => void;
  onDismiss: () => void;
  onDismissNotice: () => void;
  onOpenActionHistory?: () => void;
};

const MAX_VISIBLE_AMENDMENTS = 2;
const MAX_VISIBLE_RECEIPTS = 4;

/**
 * Manual recovery banner for the latest interrupted companion task in the
 * current thread. Shows original goal, optional plan checkpoint, and committed
 * receipt summaries without exposing any internal identifiers.
 */
export function AskResumeBanner({
  candidate,
  notice,
  disabled = false,
  onResume,
  onDismiss,
  onDismissNotice,
  onOpenActionHistory,
}: AskResumeBannerProps) {
  const cleanNotice = (notice ?? "").trim();
  if (!candidate && !cleanNotice) return null;

  if (!candidate) {
    return (
      <div
        data-testid="ask-resume-notice"
        role="status"
        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--ink-primary)]"
      >
        <div className="flex items-start gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warn)] shrink-0"
          />
          <span className="break-words leading-relaxed">{cleanNotice}</span>
        </div>
        <button
          type="button"
          onClick={onDismissNotice}
          className="px-2 py-0.5 rounded-full text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] shrink-0 transition-colors"
        >
          知道了
        </button>
      </div>
    );
  }

  const amendments = Array.isArray(candidate.amendments) ? candidate.amendments : [];
  const shownAmendments = amendments.slice(0, MAX_VISIBLE_AMENDMENTS);
  const hiddenAmendmentCount = Math.max(0, amendments.length - shownAmendments.length);

  const steps = Array.isArray(candidate.steps) ? candidate.steps : [];
  const completedSteps = steps.filter((s) => s.status === "completed").length;
  const skippedSteps = steps.filter((s) => s.status === "skipped").length;
  const activeStep = steps.find((s) => s.status === "in_progress") ?? null;

  const receipts = Array.isArray(candidate.receipts) ? candidate.receipts : [];
  const shownReceipts = receipts.slice(0, MAX_VISIBLE_RECEIPTS);
  const hiddenReceiptCount = Math.max(0, receipts.length - shownReceipts.length);

  return (
    <section
      data-testid="ask-resume-banner"
      aria-label="未完成任务续接"
      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs text-[var(--ink-secondary)] space-y-2"
    >
      {cleanNotice ? (
        <div
          data-testid="ask-resume-notice"
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg bg-[var(--warn-soft)] px-2.5 py-1.5 text-[11px] text-[var(--ink-primary)]"
        >
          <span className="break-words">{cleanNotice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="px-1.5 py-0.5 rounded text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] shrink-0"
          >
            关闭
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--warn)] shrink-0"
          />
          <span className="font-medium text-[var(--ink-primary)] truncate">
            上次有未完成的伴读任务
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={onResume}
            className="v2-pressable inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[11px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="h-3 w-3 shrink-0"
            >
              <path
                d="M5.2 3.8L12 8L5.2 12.2V3.8Z"
                fill="currentColor"
              />
            </svg>
            继续未完成任务
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onDismiss}
            className="v2-pressable inline-flex items-center h-7 px-2.5 rounded-full text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50 transition-colors"
          >
            暂不继续
          </button>
        </div>
      </div>

      <div
        data-testid="ask-resume-goal"
        className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-2 space-y-1.5"
      >
        <div className="flex items-start gap-1.5 leading-relaxed">
          <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-medium text-[var(--ink-muted)] shrink-0">
            原目标
          </span>
          <span className="text-[var(--ink-primary)] break-words whitespace-pre-wrap min-w-0">
            {candidate.question}
          </span>
        </div>

        {shownAmendments.length > 0 ? (
          <div className="flex items-start gap-1.5 text-[11px] text-[var(--ink-secondary)]">
            <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium shrink-0 tabular-nums">
              已补充（{amendments.length}）
            </span>
            <div className="min-w-0 space-y-0.5">
              {shownAmendments.map((item, idx) => (
                <p key={idx} className="break-words">
                  {item}
                </p>
              ))}
              {hiddenAmendmentCount > 0 ? (
                <p className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                  其余 {hiddenAmendmentCount} 条补充将在续接时一并沿用
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {steps.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] font-medium shrink-0">
              上次步骤
            </span>
            <span>
              已完成 {completedSteps}/{steps.length}
              {skippedSteps > 0 ? ` · 跳过 ${skippedSteps}` : ""}
            </span>
            {activeStep ? (
              <span className="text-[var(--ink-secondary)] truncate">
                · 中断于：{activeStep.title}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {shownReceipts.length > 0 ? (
        <div
          data-testid="ask-resume-receipts"
          className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--ink-primary)] tabular-nums">
              已提交摘要（{receipts.length}）
            </span>
            {onOpenActionHistory ? (
              <button
                type="button"
                disabled={disabled}
                onClick={onOpenActionHistory}
                className="text-[11px] font-medium text-[var(--accent)] hover:underline disabled:opacity-50 shrink-0"
              >
                查看操作记录
              </button>
            ) : null}
          </div>

          <ul className="space-y-1">
            {shownReceipts.map((rec, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2 text-[11px] leading-snug">
                <span
                  className={cn(
                    "break-words min-w-0",
                    rec.undone
                      ? "text-[var(--ink-muted)] line-through"
                      : "text-[var(--ink-primary)]",
                  )}
                >
                  {rec.summary || "已记录伴读写入"}
                </span>
                {rec.undone ? (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[10px] text-[var(--ink-muted)] shrink-0">
                    已撤销
                  </span>
                ) : null}
              </li>
            ))}
            {hiddenReceiptCount > 0 ? (
              <li className="text-[10px] text-[var(--ink-muted)] tabular-nums">
                其余 {hiddenReceiptCount} 项可在操作记录核对
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
