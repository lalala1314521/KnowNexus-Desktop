import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Hash } from "lucide-react";
import { cn } from "../../lib/cn";
import type { TagTreeNode } from "../../lib/tagTree";

export function filterTagTree(nodes: TagTreeNode[], needle: string): TagTreeNode[] {
  const result: TagTreeNode[] = [];
  for (const node of nodes) {
    const selfMatches =
      node.fullPath.toLowerCase().includes(needle) ||
      node.segment.toLowerCase().includes(needle);
    if (selfMatches) {
      result.push(node);
      continue;
    }
    const filteredChildren = filterTagTree(node.children, needle);
    if (filteredChildren.length > 0) {
      result.push({ ...node, children: filteredChildren });
    }
  }
  return result;
}

function SidebarTagRow({
  node,
  depth,
  activeTag,
  expanded,
  forceExpand = false,
  onToggleExpand,
  onSelect,
}: {
  node: TagTreeNode;
  depth: number;
  activeTag: string | null;
  expanded: Record<string, boolean>;
  forceExpand?: boolean;
  onToggleExpand: (path: string, currentOpen: boolean) => void;
  onSelect: (path: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isOpen = forceExpand || (expanded[node.fullPath] ?? depth === 0);
  const isActive = activeTag === node.fullPath;

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1.5 h-7 rounded-lg px-2 text-xs transition-colors cursor-pointer",
          isActive
            ? "bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium"
            : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]",
        )}
        style={{ paddingLeft: 8 + depth * 12 }}
        onClick={() => onSelect(node.fullPath)}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isOpen ? "折叠标签" : "展开标签"}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.fullPath, isOpen);
            }}
            className="h-4 w-4 inline-flex items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
          >
            {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        ) : (
          <Hash className="h-3 w-3 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
        )}
        <span className="flex-1 truncate">{node.segment}</span>
        <span className="text-xs text-[var(--ink-muted)] tabular-nums shrink-0">{node.count}</span>
      </div>
      {hasChildren && isOpen ? (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <SidebarTagRow
              key={child.fullPath}
              node={child}
              depth={depth + 1}
              activeTag={activeTag}
              expanded={expanded}
              forceExpand={forceExpand}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type SidebarTagTreeProps = {
  tagTree: TagTreeNode[];
  activeTagFilter: string | null;
  onSelectTag: (tagPath: string) => void;
  onClearTag: () => void;
};

export function SidebarTagTree({
  tagTree,
  activeTagFilter,
  onSelectTag,
  onClearTag,
}: SidebarTagTreeProps) {
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});
  const [showAllTags, setShowAllTags] = useState(false);
  const [tagFilterInput, setTagFilterInput] = useState("");

  const visibleTags = useMemo(() => {
    if (!showAllTags) return tagTree.slice(0, 10);
    const needle = tagFilterInput.trim().toLowerCase();
    if (!needle) return tagTree;
    return filterTagTree(tagTree, needle);
  }, [tagTree, showAllTags, tagFilterInput]);

  if (tagTree.length === 0) return null;

  return (
    <section aria-label="标签" className="space-y-1">
      <div className="px-2.5 flex items-center justify-between gap-1">
        <span className="text-xs font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
          标签
        </span>
        <div className="flex items-center gap-1.5">
          {activeTagFilter ? (
            <button
              type="button"
              onClick={onClearTag}
              className="text-xs text-[var(--accent)] hover:underline"
            >
              清除
            </button>
          ) : null}
          {tagTree.length > 10 ? (
            <button
              type="button"
              onClick={() => {
                setShowAllTags((v) => !v);
                setTagFilterInput("");
              }}
              className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {showAllTags ? "收起" : `全部 (${tagTree.length})`}
            </button>
          ) : null}
        </div>
      </div>

      {showAllTags ? (
        <div className="px-1.5">
          <input
            value={tagFilterInput}
            onChange={(e) => setTagFilterInput(e.target.value)}
            placeholder="筛选标签…"
            aria-label="筛选全部标签"
            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      ) : null}

      <div className="space-y-0.5">
        {visibleTags.map((node) => (
          <SidebarTagRow
            key={node.fullPath}
            node={node}
            depth={0}
            activeTag={activeTagFilter}
            expanded={expandedTags}
            forceExpand={Boolean(showAllTags && tagFilterInput.trim())}
            onToggleExpand={(path, currentOpen) =>
              setExpandedTags((prev) => ({ ...prev, [path]: !currentOpen }))
            }
            onSelect={onSelectTag}
          />
        ))}
      </div>
    </section>
  );
}
