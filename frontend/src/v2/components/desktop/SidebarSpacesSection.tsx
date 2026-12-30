import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { FolderPlus } from "lucide-react";
import { api } from "../../../api";
import { cn } from "../../lib/cn";
import { desktopBridge } from "../../lib/desktopBridge";
import { useContextMenuStore } from "../../stores/contextMenuStore";
import { useUiStore } from "../../stores/uiStore";

const SPACE_COLOR_PALETTE = [
  "#225952",
  "#b96028",
  "#3a5ba0",
  "#8e4351",
  "#6b4c9a",
  "#0f766e",
];

export type SidebarSpacesSectionProps = {
  activeSpaceId: string;
  isOnSourcesRoute: boolean;
};

export function SidebarSpacesSection({
  activeSpaceId,
  isOnSourcesRoute,
}: SidebarSpacesSectionProps) {
  const navigate = useNavigate();

  const collections = useUiStore((s) => s.collections);
  const createCollection = useUiStore((s) => s.createCollection);
  const updateCollection = useUiStore((s) => s.updateCollection);
  const reorderCollections = useUiStore((s) => s.reorderCollections);
  const deleteCollection = useUiStore((s) => s.deleteCollection);
  const toggleSourceInCollection = useUiStore((s) => s.toggleSourceInCollection);
  const pushToast = useUiStore((s) => s.pushToast);
  const openContextMenu = useContextMenuStore((s) => s.openMenu);

  const [creatingSpace, setCreatingSpace] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const [renamingSpaceId, setRenamingSpaceId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dragSpaceId, setDragSpaceId] = useState<string | null>(null);
  const [dropTargetSpaceId, setDropTargetSpaceId] = useState<string | null>(null);

  const handleCreateSpace = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = spaceName.trim();
    if (!trimmed) return;
    const created = await createCollection(trimmed);
    if (!created) return;
    setSpaceName("");
    setCreatingSpace(false);
    navigate(`/sources?space=${encodeURIComponent(created.id)}`);
    pushToast({ kind: "success", title: `已创建空间「${created.name}」` });
  };

  const handleSelectSpace = (spaceId: string) => {
    if (spaceId === "all") {
      navigate("/sources");
    } else {
      navigate(`/sources?space=${encodeURIComponent(spaceId)}`);
    }
  };

  const handleCommitRename = async (spaceId: string) => {
    const clean = renameValue.trim();
    setRenamingSpaceId(null);
    if (!clean) return;
    const ok = await updateCollection(spaceId, { name: clean });
    if (ok) pushToast({ kind: "success", title: `已重命名为「${clean}」` });
  };

  const handleMoveSpace = async (spaceId: string, direction: "top" | "up" | "down") => {
    const ids = collections.map((c) => c.id);
    const idx = ids.indexOf(spaceId);
    if (idx < 0) return;
    const next = [...ids];
    if (direction === "top") {
      if (idx === 0) return;
      next.splice(idx, 1);
      next.unshift(spaceId);
    } else if (direction === "up") {
      if (idx === 0) return;
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    } else {
      if (idx >= next.length - 1) return;
      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
    }
    await reorderCollections(next);
  };

  const handleDropSpace = async (targetSpaceId: string) => {
    if (!dragSpaceId || dragSpaceId === targetSpaceId) {
      setDragSpaceId(null);
      return;
    }
    const ids = collections.map((c) => c.id);
    const fromIdx = ids.indexOf(dragSpaceId);
    const toIdx = ids.indexOf(targetSpaceId);
    setDragSpaceId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...ids];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await reorderCollections(next);
  };

  const handleDeleteSpaceWithUndo = async (spaceId: string, name: string) => {
    const ok = await deleteCollection(spaceId);
    if (!ok) return;
    if (activeSpaceId === spaceId) {
      navigate("/sources", { replace: true });
    }
    pushToast({
      kind: "info",
      title: `已删除空间「${name}」`,
      description: "空间内资料不会被删除，可在回收站清理前恢复空间。",
      timeoutMs: 8000,
      action: {
        label: "撤销",
        onClick: async () => {
          try {
            await api.restoreTrashItem("space", spaceId);
            const { refreshWorkspaceFromBackend } = await import("../../lib/workspaceHydrator");
            await refreshWorkspaceFromBackend("spaces");
            pushToast({ kind: "success", title: `已恢复空间「${name}」` });
          } catch (err) {
            pushToast({
              kind: "error",
              title: "撤销失败",
              description: err instanceof Error ? err.message : "请前往回收站恢复。",
            });
          }
        },
      },
    });
  };

  return (
    <section aria-label="专题空间" className="space-y-1">
      <div className="px-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
          专题空间
        </span>
        <button
          type="button"
          title="新建专题空间"
          aria-label="新建专题空间"
          onClick={() => setCreatingSpace((v) => !v)}
          className="h-5 w-5 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors"
        >
          <FolderPlus className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {creatingSpace ? (
        <form onSubmit={(e) => void handleCreateSpace(e)} className="px-1.5 py-1">
          <input
            autoFocus
            value={spaceName}
            onChange={(e) => setSpaceName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setCreatingSpace(false);
                setSpaceName("");
              }
            }}
            placeholder="输入空间名回车…"
            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
        </form>
      ) : null}

      <div className="space-y-0.5">
        {collections.length === 0 && !creatingSpace ? (
          <button
            type="button"
            onClick={() => setCreatingSpace(true)}
            className="w-full h-7 px-2.5 rounded-lg text-left text-xs text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-secondary)] transition-colors"
          >
            + 创建第一个专题空间
          </button>
        ) : (
          collections.map((col, idx) => {
            const active = activeSpaceId === col.id && isOnSourcesRoute;
            const isRenaming = renamingSpaceId === col.id;
            if (isRenaming) {
              return (
                <form
                  key={col.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCommitRename(col.id);
                  }}
                  className="px-1.5 py-1 space-y-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)]"
                >
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setRenamingSpaceId(null);
                    }}
                    aria-label="重命名专题空间"
                    className="w-full h-6 px-1.5 bg-transparent text-xs text-[var(--ink-primary)] focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-1 px-1">
                    <div className="flex items-center gap-1">
                      {SPACE_COLOR_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`设为颜色 ${hex}`}
                          onClick={() => void updateCollection(col.id, { color: hex })}
                          className={cn(
                            "h-3.5 w-3.5 rounded-full border",
                            col.color === hex
                              ? "border-[var(--ink-primary)] scale-110"
                              : "border-transparent",
                          )}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      保存
                    </button>
                  </div>
                </form>
              );
            }
            return (
              <button
                key={col.id}
                type="button"
                draggable
                onDragStart={() => setDragSpaceId(col.id)}
                onDragOver={(e) => {
                  const draggingSource = e.dataTransfer.types.includes(
                    "application/x-knownexus-source-id",
                  );
                  if (draggingSource || (dragSpaceId && dragSpaceId !== col.id)) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = draggingSource ? "link" : "move";
                    if (draggingSource && dropTargetSpaceId !== col.id) {
                      setDropTargetSpaceId(col.id);
                    }
                  }
                }}
                onDragLeave={() => {
                  if (dropTargetSpaceId === col.id) setDropTargetSpaceId(null);
                }}
                onDrop={(e) => {
                  setDropTargetSpaceId(null);
                  const sourceId = e.dataTransfer
                    .getData("application/x-knownexus-source-id")
                    .trim();
                  if (sourceId) {
                    e.preventDefault();
                    if (!col.sourceIds.includes(sourceId)) {
                      toggleSourceInCollection(col.id, sourceId);
                      pushToast({
                        kind: "success",
                        title: `已归入专题空间「${col.name}」`,
                      });
                    }
                    return;
                  }
                  void handleDropSpace(col.id);
                }}
                onDragEnd={() => {
                  setDragSpaceId(null);
                  setDropTargetSpaceId(null);
                }}
                onClick={() => handleSelectSpace(col.id)}
                onKeyDown={(e) => {
                  if (e.altKey && e.key === "ArrowUp") {
                    e.preventDefault();
                    void handleMoveSpace(col.id, "up");
                  } else if (e.altKey && e.key === "ArrowDown") {
                    e.preventDefault();
                    void handleMoveSpace(col.id, "down");
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const nextColor =
                    SPACE_COLOR_PALETTE[
                      (SPACE_COLOR_PALETTE.indexOf(col.color) + 1) % SPACE_COLOR_PALETTE.length
                    ];
                  openContextMenu(
                    e.clientX,
                    e.clientY,
                    [
                      {
                        id: "open-space",
                        label: `进入空间「${col.name}」`,
                        onSelect: () => handleSelectSpace(col.id),
                      },
                      {
                        id: "open-space-window",
                        label: "在新窗口打开",
                        onSelect: () => {
                          void desktopBridge.window.openDetached(
                            `/sources?space=${encodeURIComponent(col.id)}`,
                            `专题空间 · ${col.name}`,
                          );
                        },
                      },
                      { id: "sep-edit", separator: true },
                      {
                        id: "rename-space",
                        label: "重命名与配色…",
                        onSelect: () => {
                          setRenamingSpaceId(col.id);
                          setRenameValue(col.name);
                        },
                      },
                      {
                        id: "cycle-color",
                        label: "切换标记颜色",
                        onSelect: () => void updateCollection(col.id, { color: nextColor }),
                      },
                      ...(idx > 0
                        ? [
                            {
                              id: "pin-top",
                              label: "置顶到首位",
                              onSelect: () => void handleMoveSpace(col.id, "top"),
                            },
                            {
                              id: "move-up",
                              label: "上移 (Alt+↑)",
                              onSelect: () => void handleMoveSpace(col.id, "up"),
                            },
                          ]
                        : []),
                      ...(idx < collections.length - 1
                        ? [
                            {
                              id: "move-down",
                              label: "下移 (Alt+↓)",
                              onSelect: () => void handleMoveSpace(col.id, "down"),
                            },
                          ]
                        : []),
                      { id: "sep-del", separator: true },
                      {
                        id: "delete-space",
                        label: "删除此空间",
                        danger: true,
                        onSelect: () => void handleDeleteSpaceWithUndo(col.id, col.name),
                      },
                    ],
                    col.name,
                  );
                }}
                title="拖拽排序或按 Alt+↑/↓ 调整顺序；右键可重命名与配色"
                className={cn(
                  "w-full h-7 px-2.5 rounded-lg flex items-center gap-2 text-xs transition-colors",
                  dropTargetSpaceId === col.id
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium ring-1 ring-[var(--accent)]"
                    : active
                      ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
                )}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: col.color }}
                />
                <span className="flex-1 truncate text-left">{col.name}</span>
                <span
                  className="text-xs text-[var(--ink-muted)] tabular-nums"
                  title={`${col.sourceIds.length} 份资料，${col.noteIds?.length ?? 0} 篇笔记`}
                >
                  {col.sourceIds.length + (col.noteIds?.length ?? 0)}
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
