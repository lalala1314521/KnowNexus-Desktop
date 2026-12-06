import { FileText, Hash, Link2, Sparkles } from "lucide-react";
import { cn } from "../../lib/cn";
import type { SlashCommandEntry } from "./noteEditorPresets";

export function SlashCommandPopover({
  query,
  items,
  activeIndex,
  onHoverIndex,
  onSelect,
  onClose,
}: {
  query: string;
  items: SlashCommandEntry[];
  activeIndex: number;
  onHoverIndex: (index: number) => void;
  onSelect: (item: SlashCommandEntry) => void;
  onClose: () => void;
}) {
  return (
    <div
      role="listbox"
      aria-label="斜杠命令面板"
      className="ns-wiki-popover absolute left-0 top-2 z-30 w-80 max-w-full rounded-2xl p-2 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px] text-[var(--ink-muted)]">
        <span className="truncate">
          {query ? `匹配「/${query}」` : "输入关键词筛选格式、模板或双链"}
        </span>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClose}
          className="text-[11px] hover:text-[var(--ink-primary)] shrink-0"
        >
          Esc
        </button>
      </div>

      {items.length === 0 ? (
        <p className="px-2.5 py-4 text-center text-xs text-[var(--ink-muted)]">
          未找到匹配的命令，尝试输入 h2 / todo / table / 模板
        </p>
      ) : (
        <ul className="max-h-60 overflow-y-auto ns-pane-scroll space-y-0.5">
          {items.map((item, idx) => {
            const active = idx === activeIndex;
            const Icon =
              item.category === "template"
                ? Sparkles
                : item.category === "link"
                  ? Link2
                  : item.category === "format"
                    ? Hash
                    : FileText;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(item);
                  }}
                  onMouseEnter={() => onHoverIndex(idx)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                      : "hover:bg-[var(--bg-hover)] text-[var(--ink-secondary)]",
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        active ? "text-[var(--accent)]" : "text-[var(--ink-muted)]",
                      )}
                    />
                    <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                      {item.label}
                    </span>
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)] truncate shrink-0 max-w-32">
                    {item.hint}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
