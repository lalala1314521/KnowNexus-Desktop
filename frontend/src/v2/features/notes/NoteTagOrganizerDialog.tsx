import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, FolderTree, Hash, Plus, Tag, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Dialog, DialogContent } from "../../components/ui/Dialog";
import { CompactSelect, type SelectOption } from "../../components/ui/Select";
import { cn } from "../../lib/cn";
import {
  buildNestedTagTree,
  normalizeTagPath,
  type TagTreeNode,
} from "../../lib/tagTree";

export type NoteTagOrganizerTarget = {
  id: string;
  title: string;
  tags: string[];
};

type FlattenedTagOption = {
  path: string;
  segment: string;
  depth: number;
  count: number;
};

function flattenTagTree(nodes: ReadonlyArray<TagTreeNode>, depth = 0): FlattenedTagOption[] {
  const out: FlattenedTagOption[] = [];
  for (const node of nodes) {
    out.push({
      path: node.fullPath,
      segment: node.segment,
      depth,
      count: node.count,
    });
    if (node.children.length > 0) {
      out.push(...flattenTagTree(node.children, depth + 1));
    }
  }
  return out;
}

export function NoteTagOrganizerDialog({
  open,
  onOpenChange,
  target,
  allTagLists,
  onAddTag,
  onRemoveTag,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: NoteTagOrganizerTarget | null;
  allTagLists: ReadonlyArray<ReadonlyArray<string>>;
  onAddTag: (tagPath: string) => void;
  onRemoveTag: (tagPath: string) => void;
}) {
  const [parentPath, setParentPath] = useState<string>("");
  const [childInput, setChildInput] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setParentPath("");
      setChildInput("");
    }
  }, [open]);

  const tree = useMemo(() => buildNestedTagTree(allTagLists), [allTagLists]);
  const flatNodes = useMemo(() => flattenTagTree(tree), [tree]);

  const targetTagSet = useMemo(() => {
    const set = new Set<string>();
    for (const raw of target?.tags ?? []) {
      const clean = normalizeTagPath(raw);
      if (clean) set.add(clean);
    }
    return set;
  }, [target?.tags]);

  const parentOptions = useMemo<ReadonlyArray<SelectOption<string>>>(() => {
    const opts: SelectOption<string>[] = [{ value: "", label: "（设为一级根分类）" }];
    for (const node of flatNodes) {
      const prefix = node.depth > 0 ? `${"　".repeat(node.depth)}└ ` : "";
      opts.push({
        value: node.path,
        label: `${prefix}${node.segment}`,
      });
    }
    return opts;
  }, [flatNodes]);

  const composedPath = useMemo(() => {
    const cleanChild = normalizeTagPath(childInput);
    if (!cleanChild) return "";
    if (!parentPath) return cleanChild;
    return normalizeTagPath(`${parentPath}/${cleanChild}`);
  }, [parentPath, childInput]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!composedPath) return;
    onAddTag(composedPath);
    setChildInput("");
    inputRef.current?.focus();
  };

  const handlePickParentForChild = (path: string) => {
    setParentPath(path);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  };

  return (
    <Dialog open={open && Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent
        title="多级标签分类"
        description={target ? `为「${target.title}」归类或创建父/子多级标签` : undefined}
        className="w-full max-w-md p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
              <FolderTree className="h-4 w-4 text-[var(--accent)] shrink-0" />
              多级标签分类
            </h3>
            {target ? (
              <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                {target.title}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="关闭分类弹窗"
            onClick={() => onOpenChange(false)}
            className="p-1 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active tags on this note */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
            当前已归类 ({targetTagSet.size})
          </p>
          {targetTagSet.size === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">尚未归入任何标签分类</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {Array.from(targetTagSet).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    aria-label={`移除分类 ${tag}`}
                    onClick={() => onRemoveTag(tag)}
                    className="hover:text-[var(--danger)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Parent + Child hierarchical creator */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-2.5"
        >
          <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
            新建或归入多级分类
          </p>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ink-muted)] shrink-0" style={{ width: 56 }}>
                所属父级
              </span>
              <CompactSelect<string>
                value={parentPath}
                onValueChange={setParentPath}
                options={parentOptions}
                ariaLabel="选择所属父级分类"
                className="flex-1 h-8 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--ink-muted)] shrink-0" style={{ width: 56 }}>
                分类名称
              </span>
              <input
                ref={inputRef}
                value={childInput}
                onChange={(e) => setChildInput(e.target.value)}
                placeholder={parentPath ? "输入子分类名，如：分布式" : "输入名称（也支持 父/子）"}
                aria-label="输入分类名称"
                className="flex-1 h-8 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-[var(--ink-muted)] truncate">
              {composedPath ? `将归入：#${composedPath}` : "选择父级后输入名称即可形成多级折叠树"}
            </span>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!composedPath}
              className="shrink-0 h-7 px-3 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              添加归类
            </Button>
          </div>
        </form>

        {/* Existing multi-level tag tree checklist */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)] inline-flex items-center gap-1">
              <Tag className="h-3 w-3" />
              已有分类树（点击勾选 · 点「+ 子级」扩展下级）
            </p>
          </div>
          {flatNodes.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)] py-2">
              暂无已有分类，可在上方直接创建一级或多级标签。
            </p>
          ) : (
            <div
              className="space-y-0.5 overflow-y-auto pr-1"
              style={{ maxHeight: 220 }}
            >
              {flatNodes.map((node) => {
                const checked = targetTagSet.has(node.path);
                return (
                  <div
                    key={node.path}
                    className={cn(
                      "flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors",
                      checked
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "hover:bg-[var(--bg-hover)] text-[var(--ink-primary)]",
                    )}
                    style={{ paddingLeft: `${8 + node.depth * 16}px` }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (checked) onRemoveTag(node.path);
                        else onAddTag(node.path);
                      }}
                      className="flex-1 min-w-0 inline-flex items-center gap-1.5 text-left"
                    >
                      <span
                        className={cn(
                          "h-4 w-4 rounded flex items-center justify-center border shrink-0",
                          checked
                            ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                            : "border-[var(--border-strong)] bg-[var(--bg-surface)]",
                        )}
                      >
                        {checked ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <Hash className="h-3 w-3 opacity-60 shrink-0" />
                      <span className="truncate font-medium">{node.segment}</span>
                      <span className="text-[10px] text-[var(--ink-muted)] tabular-nums shrink-0">
                        {node.count}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePickParentForChild(node.path)}
                      title={`在「${node.path}」下创建子分类`}
                      className="shrink-0 px-1.5 py-0.5 rounded text-[11px] text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent)] transition-colors"
                    >
                      + 子级
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
