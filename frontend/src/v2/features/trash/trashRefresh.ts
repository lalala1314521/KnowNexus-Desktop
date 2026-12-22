import type { QueryClient } from "@tanstack/react-query";
import type { TrashItem } from "../../../types";
import { refreshWorkspaceFromBackend } from "../../lib/workspaceHydrator";
import { useAnnotationStore } from "../../stores/annotationStore";

// 彻底删除资料会解除白板关联。只刷新列表仍可能从详情缓存读到已删除的正文。
export async function refreshAfterTrashChange(
  qc: QueryClient,
  item?: Pick<TrashItem, "type" | "id" | "source_id" | "source_version_id">,
) {
  const keys = ["trash", "libraryOverview"];
  const sourcesChanged = !item || item.type === "source";
  const graphsChanged = !item || item.type === "graph";
  if (sourcesChanged || graphsChanged) {
    keys.push("graphs", "graph", "galaxy", "conceptDetail", "conceptReviews", "conceptReviewDetail",
      "askScopePreview", "weeklyReport", "achievements", "relatedSources");
  }
  if (graphsChanged) qc.removeQueries({ queryKey: item ? ["graph", item.id] : ["graph"] });
  if (sourcesChanged) {
    keys.push("sources");
    for (const key of ["source", "sourceContent", "sourceIndex"]) {
      qc.removeQueries({ queryKey: item ? [key, item.id] : [key] });
    }
  }
  const annotations = useAnnotationStore.getState();
  const updates: Promise<unknown>[] = keys.map((key) => qc.invalidateQueries({ queryKey: [key] }));
  if (sourcesChanged) updates.push(annotations.hydrateAllFromServer());
  if (item?.type === "annotation" && item.source_id && item.source_version_id) {
    updates.push(annotations.loadFromServer(item.source_id, item.source_version_id));
  }
  updates.push(refreshWorkspaceFromBackend("all"));
  await Promise.all(updates);
}
