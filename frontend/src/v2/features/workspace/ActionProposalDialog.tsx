import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";

export type ActionProposalChange = {
  label: string;
  content: string;
};

export type ActionProposal = {
  level: "L2";
  title: string;
  destination: string;
  changes: readonly ActionProposalChange[];
  expiresAt: number;
};

export type ActionProposalDialogProps = {
  proposal: ActionProposal | null;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

const MAX_TIMEOUT_MS = 2_147_483_647;

function isProposalExpired(expiresAt: number, now: number): boolean {
  return !Number.isFinite(expiresAt) || now >= expiresAt;
}

function formatExpiryTime(expiresAt: number, now: number): string {
  if (!Number.isFinite(expiresAt)) return "时间无效";
  const target = new Date(expiresAt);
  if (Number.isNaN(target.getTime())) return "时间无效";
  const current = new Date(now);
  const sameDay =
    target.getFullYear() === current.getFullYear() &&
    target.getMonth() === current.getMonth() &&
    target.getDate() === current.getDate();
  return target.toLocaleString(
    "zh-CN",
    sameDay
      ? { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }
      : {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        },
  );
}

function formatRemaining(remainingMs: number): string {
  if (remainingMs <= 0) return "已过期";
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `剩余 ${hours} 小时 ${minutes} 分`;
  if (minutes > 0) return `剩余 ${minutes} 分 ${seconds} 秒`;
  return `剩余 ${seconds} 秒`;
}

export function ActionProposalDialog({
  proposal,
  busy,
  error,
  onCancel,
  onConfirm,
}: ActionProposalDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const [, setTick] = useState(0);

  const isOpen = proposal !== null;
  const expiresAt = proposal?.expiresAt ?? null;
  const proposalKey = proposal
    ? `${proposal.level}\0${proposal.title}\0${proposal.destination}\0${proposal.expiresAt}`
    : null;

  useEffect(() => {
    if (!proposalKey || busy) return;
    cancelButtonRef.current?.focus();
  }, [proposalKey, busy]);

  useEffect(() => {
    if (!isOpen || expiresAt === null || !Number.isFinite(expiresAt)) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      setTick((n) => n + 1);
      return;
    }

    const intervalId = window.setInterval(() => {
      setTick((n) => n + 1);
      if (Date.now() >= expiresAt) {
        window.clearInterval(intervalId);
      }
    }, 1000);

    const timeoutId =
      remaining <= MAX_TIMEOUT_MS
        ? window.setTimeout(() => {
            setTick((n) => n + 1);
            window.clearInterval(intervalId);
          }, remaining + 16)
        : null;

    return () => {
      window.clearInterval(intervalId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [isOpen, expiresAt]);

  const now = Date.now();
  const errorText = error?.trim() ?? "";
  const hasError = errorText.length > 0;
  const expired = proposal !== null && isProposalExpired(proposal.expiresAt, now);
  const remainingMs =
    proposal !== null && Number.isFinite(proposal.expiresAt) ? proposal.expiresAt - now : 0;
  const confirmDisabled = !proposal || busy || expired || hasError;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !busy) {
      onCancel();
    }
  };

  const handleCancel = () => {
    if (busy) return;
    onCancel();
  };

  const handleConfirm = () => {
    if (!proposal || busy || hasError) return;
    if (isProposalExpired(proposal.expiresAt, Date.now())) {
      setTick((n) => n + 1);
      return;
    }
    onConfirm();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {proposal ? (
        <DialogContent
          title={proposal.title}
          description="以下为纯文本变更预览，请核对写入目标与内容后再确认执行。"
          showClose={!busy}
        >
          <div className="space-y-4" aria-busy={busy}>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[var(--ink-muted)] shrink-0">权限级别</span>
                  <Badge variant="warning">{proposal.level}</Badge>
                  <span className="text-[var(--ink-secondary)]">写操作 · 需人工确认</span>
                </div>
                <span
                  className={
                    expired
                      ? "tabular-nums font-medium text-[var(--danger)]"
                      : "tabular-nums text-[var(--ink-muted)]"
                  }
                >
                  到期时间：{formatExpiryTime(proposal.expiresAt, now)}（{formatRemaining(remainingMs)}）
                </span>
              </div>

              <div className="flex items-start gap-2 pt-2 border-t border-[var(--border-default)]">
                <span className="text-[var(--ink-muted)] shrink-0">操作目标</span>
                <span className="min-w-0 flex-1 font-medium text-[var(--ink-primary)] whitespace-pre-wrap break-words">
                  {proposal.destination || "未指定目标"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--ink-secondary)]">变更预览（纯文本）</span>
                <span className="text-[var(--ink-muted)] tabular-nums">
                  共 {proposal.changes.length} 项
                </span>
              </div>

              <div
                tabIndex={0}
                aria-label="变更内容纯文本预览"
                className="max-h-64 overflow-y-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 space-y-3"
              >
                {proposal.changes.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">无变更内容可预览。</p>
                ) : (
                  proposal.changes.map((change, index) => (
                    <div
                      key={`${index}-${change.label}`}
                      className={
                        index > 0 ? "pt-3 border-t border-[var(--border-default)] space-y-1" : "space-y-1"
                      }
                    >
                      <p className="text-xs font-medium text-[var(--ink-secondary)] whitespace-pre-wrap break-words">
                        {change.label}
                      </p>
                      <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--ink-primary)]">
                        {change.content || "（空）"}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </div>

            {expired ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--warn)] bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--warn)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>确认已过期，已禁用执行；请取消后重新发起操作。</span>
              </div>
            ) : null}

            {hasError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="whitespace-pre-wrap break-words">{errorText}</span>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
              <Button
                ref={cancelButtonRef}
                type="button"
                variant="secondary"
                autoFocus
                disabled={busy}
                onClick={handleCancel}
              >
                取消
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={confirmDisabled}
                onClick={handleConfirm}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {busy ? "正在执行…" : "确认执行"}
              </Button>
            </div>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
