import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  Folder,
  GitBranch,
  Highlighter,
  Loader2,
  RotateCcw,
  StickyNote,
  Trash2,
} from "lucide-react";
import { api } from "../../../api";
import type { TrashItem, TrashItemType } from "../../../types";
import { useTrashQuery } from "../../api/queries";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { AnimatedTabs } from "../../components/ui/Tabs";
import { cleanDisplayTitle, cleanPlainSummary } from "../../lib/format";
import {
  collectTrashItems,
  countTrashByType,
  filterTrashByType,
  formatRetentionLabel,
  normalizeRetentionDays,
} from "../../lib/trashUtils";
import { refreshAfterTrashChange } from "./trashRefresh";
import { useUiStore } from "../../stores/uiStore";

const TYPE_META: Record<TrashItemType, { label: string; icon: typeof StickyNote }> = {
  note: { label: "随记", icon: StickyNote },
  annotation: { label: "划线摘录", icon: Highlighter },
  space: { label: "专题空间", icon: Folder },
  source: { label: "资料", icon: BookOpen },
  graph: { label: "白板", icon: GitBranch },
};

const FILTER_OPTIONS: Array<{ value: TrashItemType | "all"; label: string }> = [
  { value: "all", label: "全部" },
  { value: "note", label: "随记" },
  { value: "annotation", label: "划线" },
  { value: "space", label: "空间" },
  { value: "source", label: "资料" },
  { value: "graph", label: "白板" },
];

function formatDeletedAt(value: string | null): string {
  if (!value) return "刚刚";
  const iso = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TrashPage() {
  const qc = useQueryClient();
  const {
    data, isLoading, isError, error, refetch, isFetching, fetchNextPage, hasNextPage, isFetchNextPageError,
  } = useTrashQuery();
  const pushToast = useUiStore((s) => s.pushToast);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<TrashItem | "all" | null>(null);
  const [filter, setFilter] = useState<TrashItemType | "all">("all");
  const [scrolled, setScrolled] = useState(false);

  const items = useMemo(() => collectTrashItems(data?.pages ?? []), [data]);
  const total = data?.pages[0]?.total ?? 0;
  const retentionDays = normalizeRetentionDays(data?.pages[0]?.retention_days, 30);
  const counts = useMemo(() => countTrashByType(items), [items]);
  const visibleItems = useMemo(() => filterTrashByType(items, filter), [items, filter]);

  const handleRestore = async (item: TrashItem) => {
    setBusyKey(`restore:${item.type}:${item.id}`);
    try {
      await api.restoreTrashItem(item.type, item.id);
      await refreshAfterTrashChange(qc, item);
      pushToast({ kind: "success", title: `已恢复${TYPE_META[item.type].label}「${item.title}」` });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "恢复失败",
        description: err instanceof Error ? err.message : "请稍后重试。",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handlePurge = async () => {
    if (!purgeTarget || busyKey) return;
    const empty = purgeTarget === "all";
    setBusyKey(empty ? "empty" : `purge:${purgeTarget.type}:${purgeTarget.id}`);
    try {
      if (empty) {
        const result = await api.emptyTrash();
        await refreshAfterTrashChange(qc);
        pushToast({ kind: "info", title: `回收站已清空（${result.purged} 项）` });
      } else {
        await api.purgeTrashItem(purgeTarget.type, purgeTarget.id);
        await refreshAfterTrashChange(qc, purgeTarget);
        pushToast({ kind: "info", title: "已彻底删除" });
      }
      setPurgeTarget(null);
    } catch (err) {
      pushToast({
        kind: "error",
        title: empty ? "清空失败" : "彻底删除失败",
        description: err instanceof Error ? err.message : "请稍后重试。",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const sourceWarning = "资料的非共享原件、正文副本、索引、批注及相关链接将一并清理。保留关联白板和随记，解除资料关联。";
  const purgeWarning = purgeTarget === "all"
    ? `将彻底删除回收站全部 ${total} 项，包括其他分类和未载入的内容。已归档的资料与白板不受影响。${sourceWarning}`
    : purgeTarget?.type === "source" ? sourceWarning
    : purgeTarget?.type === "graph" ? "白板及其节点和画布编排将一并清理，保留原资料。" : "";

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-surface)]">
      <DesktopPageHeader
        title="回收站"
        subtitle={`保留期：${formatRetentionLabel(retentionDays)}`}
        backTo="/"
        scrolled={scrolled}
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => void refetch()} disabled={isFetching}>
              {isFetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              刷新
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={total === 0 || busyKey !== null || isFetching || isError}
              onClick={() => setPurgeTarget("all")}
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空回收站
            </Button>
          </>
        }
      />

      <div
        className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-6"
        onScroll={(e) => {
          const next = e.currentTarget.scrollTop > 8;
          setScrolled((prev) => (prev === next ? prev : next));
        }}
      >
        <div className="max-w-5xl mx-auto">
          <p className="mb-4 text-xs text-[var(--ink-muted)]">
            已归档的资料和白板长期保留，不进入回收站。回收站中的资料和白板恢复后回到未归档列表。
            {hasNextPage ? `已载入 ${items.length} / ${total} 项，分类统计与筛选仅覆盖已载入的内容。` : null}
          </p>

          {items.length > 0 ? (
            <div className="mb-4 flex flex-wrap items-center overflow-visible">
              <AnimatedTabs
                value={filter}
                onValueChange={setFilter}
                ariaLabel="按类型筛选回收站"
                items={FILTER_OPTIONS.map((opt) => {
                  const count = opt.value === "all" ? items.length : counts[opt.value];
                  return {
                    value: opt.value,
                    label: opt.label,
                    badge: (
                      <span className="text-xs text-[var(--ink-muted)] tabular-nums">{count}</span>
                    ),
                  };
                })}
              />
            </div>
          ) : null}

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-[var(--ink-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              正在读取回收站…
            </div>
          ) : isError && !data ? (
            <EmptyState
              title="无法读取回收站"
              description={error instanceof Error ? error.message : "本地服务暂时不可用。"}
              action={
                <Button size="sm" variant="primary" onClick={() => void refetch()}>
                  重试
                </Button>
              }
            />
          ) : visibleItems.length === 0 ? (
            <EmptyState
              title={items.length === 0 ? "回收站是空的" : hasNextPage ? "已载入内容中暂无此类条目" : "该分类下暂无条目"}
              description={
                items.length === 0
                  ? "移入回收站的随记、划线、专题空间、资料和白板会出现在这里。"
                  : hasNextPage ? "可继续加载更多条目。" : "切换到其他分类可查看其余已删除条目。"
              }
            />
          ) : (
            <ul className="v2-section-group px-1.5 py-1 divide-y divide-[var(--border-default)]">
              {visibleItems.map((item) => {
                const meta = TYPE_META[item.type];
                const Icon = meta.icon;
                const restoreKey = `restore:${item.type}:${item.id}`;
                const purgeKey = `purge:${item.type}:${item.id}`;
                const cleanTitle = cleanDisplayTitle(item.title, "未命名条目");
                const cleanPreview = item.preview ? cleanPlainSummary(item.preview, 180) : "";
                return (
                  <li key={`${item.type}:${item.id}`} className="py-1">
                    <div className="px-3 py-2.5 rounded-xl flex items-start gap-3 transition-colors hover:bg-[var(--bg-hover)]">
                      <span className="mt-0.5 h-8 w-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--ink-secondary)] inline-flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                            {cleanTitle}
                          </p>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--ink-muted)] shrink-0">
                            {meta.label}
                          </span>
                        </div>
                        {cleanPreview ? (
                          <p className="mt-0.5 text-xs text-[var(--ink-secondary)] truncate">
                            {cleanPreview}
                          </p>
                        ) : null}
                        <p className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                          {item.subtitle ? `${item.subtitle} · ` : ""}
                          删除于{" "}
                          {formatDeletedAt(item.deleted_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-center shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          disabled={busyKey !== null}
                          onClick={() => void handleRestore(item)}
                        >
                          {busyKey === restoreKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          恢复
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[var(--danger)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          disabled={busyKey !== null}
                          onClick={() => setPurgeTarget(item)}
                        >
                          {busyKey === purgeKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5" />
                          )}
                          彻底删除
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {hasNextPage ? (
            <div className="flex justify-center pt-4">
              <Button
                size="sm"
                variant="secondary"
                disabled={isFetching || busyKey !== null}
                onClick={() => void fetchNextPage()}
              >
                {isFetchNextPageError ? "重试加载" : isFetching ? "正在加载…" : "加载更多"}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <Dialog
        open={purgeTarget !== null}
        onOpenChange={(open) => { if (!open && !busyKey) setPurgeTarget(null); }}
      >
        <DialogContent
          title={purgeTarget === "all" ? "清空回收站？" : `彻底删除「${purgeTarget?.title ?? ""}」？`}
          description={`${purgeWarning}此操作无法撤销。`}
          showClose={!busyKey}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setPurgeTarget(null)} disabled={busyKey !== null}>
              取消
            </Button>
            <Button variant="danger" onClick={() => void handlePurge()} disabled={busyKey !== null}>
              {busyKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {purgeTarget === "all" ? "确认清空" : "确认彻底删除"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
