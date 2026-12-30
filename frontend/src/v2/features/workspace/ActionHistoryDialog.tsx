import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ActionOperation } from "../../../api";
import { actionBoardHref } from "../../lib/navigation";
import { AlertCircle, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";

export type ActionHistoryItem = ActionOperation;

export type ActionHistoryDialogProps = {
  open: boolean;
  items: readonly ActionHistoryItem[];
  loading: boolean;
  busyId: string | null;
  error: string | null;
  onClose: () => void;
  onUndo: (id: string) => void;
};

function formatTime(ms: number): string {
  if (!Number.isFinite(ms)) return "时间无效";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "时间无效";
  return date.toLocaleString("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}

export function ActionHistoryDialog({
  open, items, loading, busyId, error, onClose, onUndo,
}: ActionHistoryDialogProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const navigate = useNavigate();
  const isBusy = Boolean(busyId);
  const errorText = error?.trim() ?? "";

  useEffect(() => {
    if (!open || (confirmId !== null && !items.some((i) => i.id === confirmId && i.undone_at === null))) {
      setConfirmId(null);
    }
  }, [open, confirmId, items]);

  const handleClose = () => {
    if (isBusy) return;
    setConfirmId(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) handleClose(); }}>
      <DialogContent title="操作记录" description="本会话已执行的写入记录，已撤销条目为只读。" showClose={!isBusy}>
        <div className="space-y-3" aria-busy={isBusy || loading}>
          {errorText ? (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="whitespace-pre-wrap break-words">{errorText}</span>
            </div>
          ) : null}

          {loading && items.length === 0 ? (
            <div role="status" className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              <span>正在加载操作记录…</span>
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--ink-muted)] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)]">
              本会话暂无操作记录。
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto space-y-2.5 pr-0.5">
              {items.map((item) => {
                const isUndone = item.undone_at !== null;
                const boardHref = isUndone ? null : actionBoardHref(item);
                const isItemBusy = busyId === item.id;
                const isConfirming = !isUndone && (confirmId === item.id || isItemBusy);
                return (
                  <li key={item.id} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-[var(--ink-primary)] whitespace-pre-wrap break-words">{item.title}</span>
                          {isUndone ? <Badge variant="neutral">已撤销</Badge> : null}
                        </div>
                        {item.destination ? (
                          <p className="text-[var(--ink-secondary)] whitespace-pre-wrap break-words">目标：{item.destination}</p>
                        ) : null}
                        <p className="text-[var(--ink-muted)] tabular-nums">
                          时间：{formatTime(item.created_at)}
                          {isUndone && item.undone_at !== null ? ` · 撤销于 ${formatTime(item.undone_at)}` : ""}
                        </p>
                      </div>
                      {!isUndone && !isConfirming ? (
                        <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => { if (!isBusy) setConfirmId(item.id); }}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          撤销
                        </Button>
                      ) : null}
                    </div>
                    <p className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-2 text-[var(--ink-primary)] whitespace-pre-wrap break-words leading-relaxed">
                      {item.summary || "（无摘要）"}
                    </p>
                    {(boardHref || (!isUndone && item.note_id)) && !isConfirming ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {boardHref ? (
                          <Button size="sm" variant="ghost" disabled={isBusy}
                            onClick={() => { handleClose(); navigate(boardHref); }}>
                            打开原白板
                          </Button>
                        ) : null}
                        {!isUndone && item.note_id ? (
                          <Button size="sm" variant="ghost" disabled={isBusy}
                            onClick={() => { handleClose(); navigate(`/notes?id=${encodeURIComponent(item.note_id!)}`); }}>
                            打开随记
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {isConfirming ? (
                      <div className="rounded-lg border border-[var(--warn)] bg-[var(--warn-soft)] p-2.5 space-y-2">
                        <p className="text-[var(--warn)] leading-relaxed">
                          {item.action === "agent_changes"
                            ? "将按本次操作记录撤销伴读写入；若其中一项有后续改动，将保留现状不执行撤销。"
                            : "只撤销本次新增的内容。若其中一项有改动，将保留整组内容。"}
                        </p>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="ghost" autoFocus disabled={isBusy} onClick={() => { if (!isBusy) setConfirmId(null); }}>
                            取消
                          </Button>
                          <Button size="sm" variant="danger" disabled={isBusy} onClick={() => { if (!isBusy && !isUndone) onUndo(item.id); }}>
                            {isItemBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                            {isItemBusy ? "撤销中…" : "确认撤销"}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              {loading && items.length > 0 ? "正在刷新…" : `共 ${items.length} 条记录`}
            </span>
            <Button size="sm" variant="secondary" disabled={isBusy} onClick={handleClose}>
              关闭
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
