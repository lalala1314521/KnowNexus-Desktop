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
import { queryKeys, useTrashQuery } from "../../api/queries";
import { DesktopPageHeader } from "../../components/desktop/DesktopPageHeader";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { AnimatedTabs } from "../../components/ui/Tabs";
import {
  countTrashByType,
  filterTrashByType,
  formatRetentionLabel,
  normalizeRetentionDays,
} from "../../lib/trashUtils";
import { refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { useAnnotationStore } from "../../stores/annotationStore";
import { useUiStore } from "../../stores/uiStore";

const TYPE_META: Record<TrashItemType, { label: string; icon: typeof StickyNote }> = {
  note: { label: "随记", icon: StickyNote },
  annotation: { label: "划线摘录", icon: Highlighter },
  space: { label: "专题空间", icon: Folder },
  source: { label: "已归档资料", icon: BookOpen },
  graph: { label: "已归档白板", icon: GitBranch },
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
  const { data, isLoading, isError, error, refetch, isFetching } = useTrashQuery();
  const pushToast = useUiStore((s) => s.pushToast);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [filter, setFilter] = useState<TrashItemType | "all">("all");

  const items = data?.items ?? [];
  const retentionDays = normalizeRetentionDays(data?.retention_days, 30);
  const counts = useMemo(() => countTrashByType(items), [items]);
  const visibleItems = useMemo(() => filterTrashByType(items, filter), [items, filter]);

  const refreshAfterChange = async (item?: TrashItem) => {
    await qc.invalidateQueries({ queryKey: queryKeys.trash() });
    if (!item || item.type === "source") {
      await qc.invalidateQueries({ queryKey: ["sources"] });
      await qc.invalidateQueries({ queryKey: ["libraryOverview"] });
    }
    if (!item || item.type === "graph") {
      await qc.invalidateQueries({ queryKey: ["graphs"] });
      await qc.invalidateQueries({ queryKey: ["libraryOverview"] });
    }
    if (item?.type === "annotation" && item.source_id && item.source_version_id) {
      await useAnnotationStore
        .getState()
        .loadFromServer(item.source_id, item.source_version_id);
    }
    await refreshWorkspaceFromBackend("all");
  };

  const handleRestore = async (item: TrashItem) => {
    setBusyKey(`restore:${item.type}:${item.id}`);
    try {
      await api.restoreTrashItem(item.type, item.id);
      await refreshAfterChange(item);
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

  const handlePurge = async (item: TrashItem) => {
    setBusyKey(`purge:${item.type}:${item.id}`);
    try {
      await api.purgeTrashItem(item.type, item.id);
      await refreshAfterChange(item);
      pushToast({ kind: "info", title: "已彻底删除" });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "彻底删除失败",
        description: err instanceof Error ? err.message : "请稍后重试。",
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleEmpty = async () => {
    setBusyKey("empty");
    try {
      const result = await api.emptyTrash();
      await refreshAfterChange();
      setEmptyOpen(false);
      pushToast({ kind: "info", title: `回收站已清空（${result.purged} 项）` });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "清空失败",
        description: err instanceof Error ? err.message : "请稍后重试。",
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <DesktopPageHeader
        title="回收站"
        subtitle={`保留期：${formatRetentionLabel(retentionDays)}`}
        backTo="/"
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
              disabled={items.length === 0 || busyKey === "empty"}
              onClick={() => setEmptyOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空回收站
            </Button>
          </>
        }
      />

      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="max-w-3xl mx-auto">
          <p className="mb-4 text-xs text-[var(--ink-muted)]">
            删除的随记、划线、空间及已归档资料/白板会保留在此（当前保留期：{formatRetentionLabel(retentionDays)}）。
          </p>

          {items.length > 0 ? (
            <div className="mb-4 overflow-x-auto pb-0.5">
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
          ) : isError ? (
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
              title={items.length === 0 ? "回收站是空的" : "该分类下暂无条目"}
              description={
                items.length === 0
                  ? `删除随记、划线、专题空间或归档资料/白板后，会先进入这里（当前保留期：${formatRetentionLabel(retentionDays)}）。`
                  : "切换到其他分类可查看其余已删除或归档条目。"
              }
            />
          ) : (
            <ul className="v2-section-group divide-y divide-[var(--border-default)] overflow-hidden">
              {visibleItems.map((item) => {
                const meta = TYPE_META[item.type];
                const Icon = meta.icon;
                const restoreKey = `restore:${item.type}:${item.id}`;
                const purgeKey = `purge:${item.type}:${item.id}`;
                return (
                  <li
                    key={`${item.type}:${item.id}`}
                    className="px-4 py-3.5 flex items-start gap-3 transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <span className="mt-0.5 h-8 w-8 rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)] inline-flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[var(--ink-primary)] truncate">
                          {item.title}
                        </p>
                        <span className="text-xs px-1.5 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--ink-muted)] shrink-0">
                          {meta.label}
                        </span>
                      </div>
                      {item.preview ? (
                        <p className="mt-0.5 text-xs text-[var(--ink-secondary)] truncate">
                          {item.preview}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                        {item.subtitle ? `${item.subtitle} · ` : ""}
                        {item.type === "source" || item.type === "graph" ? "归档于" : "删除于"}{" "}
                        {formatDeletedAt(item.deleted_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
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
                        className="text-[var(--danger)]"
                        disabled={busyKey !== null}
                        onClick={() => void handlePurge(item)}
                      >
                        {busyKey === purgeKey ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5" />
                        )}
                        彻底删除
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <Dialog open={emptyOpen} onOpenChange={setEmptyOpen}>
        <DialogContent
          title="清空回收站"
          description={`将彻底删除 ${items.length} 项内容（含已归档资料与白板），此操作无法撤销。`}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEmptyOpen(false)} disabled={busyKey === "empty"}>
              取消
            </Button>
            <Button variant="danger" onClick={() => void handleEmpty()} disabled={busyKey === "empty"}>
              {busyKey === "empty" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              确认清空
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
