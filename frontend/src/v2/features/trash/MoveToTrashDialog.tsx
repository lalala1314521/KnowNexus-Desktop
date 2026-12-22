import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { api } from "../../../api";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { errorMessage } from "../../lib/format";
import { useAnnotationStore } from "../../stores/annotationStore";
import { useBoardStore } from "../../stores/boardStore";
import { useUiStore } from "../../stores/uiStore";
import { refreshAfterTrashChange } from "./trashRefresh";

type Props = {
  type: "graph" | "source";
  target: { id: string; title: string } | null;
  onClose: () => void;
  onMoved: (id: string) => void;
};

export function MoveToTrashDialog({ type, target, onClose, onMoved }: Props) {
  const qc = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const [busy, setBusy] = useState(false);
  const { data: settings } = useQuery({
    queryKey: ["trashSettings"],
    queryFn: () => api.trashSettings(),
    enabled: Boolean(target),
  });
  const label = type === "graph" ? "白板" : "资料";
  const retention = settings?.retention_days;
  const policy = retention == null ? "按回收站保留期清理" :
    retention === 0 ? "不会自动清理" : `在回收站保留 ${retention} 天`;
  const scope = type === "graph" ? "原资料保留。" : "关联白板保留，资料和批注将暂时隐藏。";

  const move = async () => {
    if (!target || busy) return;
    const { id, title } = target;
    setBusy(true);
    try {
      if (type === "graph") {
        await useBoardStore.getState().flushPendingSync();
        await api.deleteGraph(id);
      } else {
        await useAnnotationStore.getState().flushPendingSync();
        await api.deleteSource(id);
      }
      onMoved(id);
      onClose();
      await refreshAfterTrashChange(qc, { type, id });
      pushToast({
        kind: "info",
        title: `${label}「${title}」已移入回收站`,
        timeoutMs: 8000,
        action: {
          label: "撤销",
          onClick: async () => {
            try {
              await api.restoreTrashItem(type, id);
              await refreshAfterTrashChange(qc, { type, id });
              pushToast({ kind: "success", title: `已恢复${label}「${title}」` });
            } catch (err) {
              pushToast({ kind: "error", title: "撤销失败", description: errorMessage(err) });
            }
          },
        },
      });
    } catch (err) {
      pushToast({ kind: "error", title: "移入回收站失败", description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        title={`将${label}「${target?.title ?? ""}」移入回收站？`}
        description={`${scope}${label}${policy}，清理前可恢复到未归档列表。若要长期保留，请使用归档。`}
        className="max-w-md"
        showClose={!busy}
      >
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>取消</Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void move()}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            {busy ? "正在移入…" : "移入回收站"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
