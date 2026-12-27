import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ChevronDown, ExternalLink, Loader2, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import type { OrganizationBatch, OrganizationItem } from "../../../api";
import { Badge, type BadgeVariant } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { AnimatedTabs } from "../../components/ui/Tabs";

export type OrganizationDialogProps = {
  open: boolean; items: OrganizationItem[]; history: OrganizationBatch[];
  loading: boolean; busy: boolean; error: string | null;
  onClose: () => void; onRefresh: () => void; onApply: (ids: string[]) => void;
  onDismiss: (id: string) => void;
  onInspect: (item: OrganizationItem, second?: boolean) => void;
  onUndo: (id: string) => void;
};

type OrgTab = "pending" | "history";
const MAX_SELECT = 20;
const PAGE_SIZE = 40;
const KIND_META: Record<OrganizationItem["kind"], { label: string; variant: BadgeVariant }> = {
  title: { label: "标题清理", variant: "brand" },
  space: { label: "专题归类", variant: "warm" },
  link: { label: "笔记关联", variant: "success" },
  duplicate: { label: "疑似重复", variant: "warning" },
  concept: { label: "概念整理", variant: "neutral" },
};

function formatTime(ms: number): string {
  const d = Number.isFinite(ms) ? new Date(ms) : null;
  if (!d || Number.isNaN(d.getTime())) return "时间无效";
  return d.toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

function OrgItemBody({ item, showReadonly = false }: { item: OrganizationItem; showReadonly?: boolean }) {
  const meta = KIND_META[item.kind];
  const labels = item.actionable ? ["改前", "改后"]
    : item.kind === "duplicate" ? ["左侧资料", "右侧资料"] : ["概念一", "概念二"];
  return (
    <div className="min-w-0 flex-1 space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={meta.variant}>{meta.label}</Badge>
        {showReadonly && !item.actionable ? <Badge variant="neutral">仅查看</Badge> : null}
        <span className="font-medium text-[var(--ink-primary)] whitespace-pre-wrap break-words">{item.label}</span>
        <span className="text-[var(--ink-muted)] whitespace-pre-wrap break-words">· {item.subject}</span>
      </div>
      <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-1.5 space-y-0.5">
        <p className="text-[var(--ink-secondary)] whitespace-pre-wrap break-words">{labels[0]}　{item.before || "（空）"}</p>
        <p className="text-[var(--ink-primary)] font-medium whitespace-pre-wrap break-words">{labels[1]}　{item.after || "（空）"}</p>
        <p className="text-[var(--ink-muted)] whitespace-pre-wrap break-words">依据　{item.reason}</p>
      </div>
    </div>
  );
}

export function OrganizationDialog({
  open, items, history, loading, busy, error,
  onClose, onRefresh, onApply, onDismiss, onInspect, onUndo,
}: OrganizationDialogProps) {
  const [tab, setTab] = useState<OrgTab>("pending");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reviewingApply, setReviewingApply] = useState(false);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [undoConfirmId, setUndoConfirmId] = useState<string | null>(null);

  const [pendingPage, setPendingPage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const total = tab === "pending" ? items.length : history.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages - 1, tab === "pending" ? pendingPage : historyPage);
  const start = page * PAGE_SIZE;
  const turnPage = (next: number) => {
    setUndoConfirmId(null);
    setExpandedBatchId(null);
    if (tab === "pending") setPendingPage(next);
    else setHistoryPage(next);
  };

  useEffect(() => {
    if (!open) { setTab("pending"); setSelectedIds([]); setReviewingApply(false); setExpandedBatchId(null); setUndoConfirmId(null); }
  }, [open]);
  // A scan replaces the array. Do not serialize every title and excerpt on each update.
  useEffect(() => {
    setSelectedIds([]);
    setReviewingApply(false);
    setPendingPage(0);
  }, [items, loading, open]);
  useEffect(() => { setHistoryPage(0); }, [loading, open]);
  useEffect(() => {
    if (undoConfirmId && !history.some((b) => b.id === undoConfirmId && b.undone_at === null)) setUndoConfirmId(null);
  }, [history, undoConfirmId]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(() => items.filter((i) => i.actionable && selectedSet.has(i.id)).slice(0, MAX_SELECT), [items, selectedSet]);
  const limitReached = selectedItems.length >= MAX_SELECT;
  const inPreview = tab === "pending" && reviewingApply && selectedItems.length > 0;
  const errorText = error?.trim() ?? "";

  const handleClose = () => { if (!busy) { setSelectedIds([]); setReviewingApply(false); setUndoConfirmId(null); onClose(); } };
  const handleRefresh = () => { if (!busy && !loading) { setSelectedIds([]); setReviewingApply(false); setUndoConfirmId(null); onRefresh(); } };
  const toggleSelect = (id: string) => {
    if (!busy) setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_SELECT ? prev : [...prev, id]));
  };

  const tabItems = useMemo(() => [
    { value: "pending" as const, label: "待处理", disabled: busy && tab !== "pending", badge: <span className="tabular-nums text-[var(--ink-muted)]">{items.length}</span> },
    { value: "history" as const, label: "整理记录", disabled: busy && tab !== "history", badge: <span className="tabular-nums text-[var(--ink-muted)]">{history.length}</span> },
  ], [busy, tab, items.length, history.length]);

  const renderEmpty = (loadText: string, emptyText: string) => loading ? (
    <div role="status" className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" /><span>{loadText}</span>
    </div>
  ) : (
    <p className="py-8 text-center text-xs text-[var(--ink-muted)] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-default)]">{emptyText}</p>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) handleClose(); }}>
      <DialogContent className="max-w-2xl" title="整理提案箱" description="逐项审阅本地整理建议，默认不勾选，确认后才执行。" showClose={!busy}>
        <div className="space-y-3" aria-busy={busy || loading}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <AnimatedTabs<OrgTab>
              nested value={tab} items={tabItems} ariaLabel="整理提案箱视图"
              onValueChange={(next) => { if (!busy) { setTab(next); setReviewingApply(false); setUndoConfirmId(null); } }}
            />
            <Button size="sm" variant="outline" disabled={busy || loading} onClick={handleRefresh}>
              <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />检查更新
            </Button>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-[var(--warm-soft)] px-3 py-2 text-xs text-[var(--warm)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>仅在本机检查，重复资料和疑似同义概念需单独核对。</span>
          </div>

          {errorText ? (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span className="whitespace-pre-wrap break-words">{errorText}</span>
            </div>
          ) : null}

          {tab === "pending" ? (
            inPreview ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--ink-primary)]">请确认执行以下 {selectedItems.length} 项本地整理（执行后可在「整理记录」撤销）</p>
                <ul className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
                  {selectedItems.map((item) => (
                    <li key={item.id} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3"><OrgItemBody item={item} /></li>
                  ))}
                </ul>
              </div>
            ) : loading || items.length === 0 ? (
              renderEmpty("正在本地检查整理建议…", "暂无待处理整理建议，可点击「检查更新」重新扫描。")
            ) : (
              <ul key={`items-${page}`} className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
                {items.slice(start, start + PAGE_SIZE).map((item) => {
                  const checked = item.actionable && selectedSet.has(item.id);
                  return (
                    <li key={item.id} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-2">
                      <div className="flex items-start gap-2">
                        {item.actionable ? (
                          <input
                            type="checkbox" checked={checked} disabled={busy || (!checked && limitReached)}
                            aria-label={`选择整理项：${item.label}`} onChange={() => toggleSelect(item.id)}
                            className="mt-0.5 h-3.5 w-3.5 rounded accent-[var(--accent)] shrink-0"
                          />
                        ) : null}
                        <OrgItemBody item={item} showReadonly />
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        {item.kind === "concept" ? (
                          <>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => onInspect(item)}>
                              <ExternalLink className="h-3 w-3" />星图 · 概念一
                            </Button>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => onInspect(item, true)}>
                              <ExternalLink className="h-3 w-3" />星图 · 概念二
                            </Button>
                          </>
                        ) : item.kind === "duplicate" ? (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => onInspect(item)}>
                            <ExternalLink className="h-3 w-3" />对照资料
                          </Button>
                        ) : null}
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (!busy) { setSelectedIds((p) => p.filter((x) => x !== item.id)); onDismiss(item.id); } }}>忽略</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : loading || history.length === 0 ? (
            renderEmpty("正在加载整理记录…", "暂无整理记录。")
          ) : (
            <ul key={`history-${page}`} className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
              {history.slice(start, start + PAGE_SIZE).map((batch) => {
                const isUndone = batch.undone_at !== null;
                const expanded = expandedBatchId === batch.id;
                const confirming = !isUndone && undoConfirmId === batch.id;
                return (
                  <li key={batch.id} className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-[var(--ink-primary)] tabular-nums">整理批次 · {batch.items.length} 项</span>
                          {isUndone ? <Badge variant="neutral">已撤销</Badge> : null}
                        </div>
                        <p className="text-[var(--ink-muted)] tabular-nums">时间：{formatTime(batch.created_at)}{isUndone && batch.undone_at !== null ? ` · 撤销于 ${formatTime(batch.undone_at)}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button size="sm" variant="ghost" onClick={() => setExpandedBatchId(expanded ? null : batch.id)}>
                          <ChevronDown className={expanded ? "h-3.5 w-3.5 rotate-180 transition-transform" : "h-3.5 w-3.5 transition-transform"} />
                          {expanded ? "收起差异" : "查看差异"}
                        </Button>
                        {!isUndone && !confirming ? (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (!busy) setUndoConfirmId(batch.id); }}>
                            <RotateCcw className="h-3.5 w-3.5" />撤销
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {expanded ? <div className="space-y-2 pt-1">{batch.items.map((item, idx) => <OrgItemBody key={`${batch.id}-${item.id}-${idx}`} item={item} />)}</div> : null}
                    {confirming ? (
                      <div className="rounded-lg border border-[var(--warn)] bg-[var(--warn-soft)] p-2.5 space-y-2">
                        <p className="text-[var(--warn)]">只撤销本批次的变更。若相关字段已被修改，将保留整批内容。</p>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="ghost" autoFocus disabled={busy} onClick={() => { if (!busy) setUndoConfirmId(null); }}>取消</Button>
                          <Button size="sm" variant="danger" disabled={busy} onClick={() => { if (!busy && !isUndone) onUndo(batch.id); }}>
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}{busy ? "撤销中…" : "确认撤销"}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          {!loading && !inPreview && pages > 1 && (
            <nav aria-label="整理分页" className="flex items-center justify-center gap-3 text-xs">
              <Button size="sm" variant="ghost" disabled={busy || page === 0} onClick={() => turnPage(page - 1)}>上一页</Button>
              <span aria-live="polite" className="tabular-nums">{page + 1} / {pages}</span>
              <Button size="sm" variant="ghost" disabled={busy || page + 1 >= pages} onClick={() => turnPage(page + 1)}>下一页</Button>
            </nav>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)]">
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              {tab === "history" ? `共 ${history.length} 批记录` : `已选 ${selectedItems.length} / ${MAX_SELECT} 条${limitReached ? "（已达上限）" : ""}`}
            </span>
            <div className="flex items-center gap-2">
              {inPreview ? (
                <>
                  <Button size="sm" variant="ghost" autoFocus disabled={busy} onClick={() => setReviewingApply(false)}>返回修改</Button>
                  <Button size="sm" variant="primary" disabled={busy || selectedItems.length === 0} onClick={() => { if (!busy && selectedItems.length > 0) onApply(selectedItems.map((i) => i.id)); }}>
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}{busy ? "整理中…" : "确认整理"}
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="secondary" disabled={busy} onClick={handleClose}>关闭</Button>
                  {tab === "pending" ? <Button size="sm" variant="primary" disabled={busy || selectedItems.length === 0} onClick={() => setReviewingApply(true)}>预览所选（{selectedItems.length}）</Button> : null}
                </>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
