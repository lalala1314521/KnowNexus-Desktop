import { Columns2, Loader2, Network, Radar } from "lucide-react";
import type { RelatedSourceItem } from "../../../types";
import { cleanDisplayTitle, formatCompactSourcePath } from "../../lib/format";

/**
 * In-Library Related Radar Panel:
 * Surfaces other documents in the user's library sharing key concepts/identifiers
 * with the active document, offering 1-click Dual-Document Compare or Send-to-Board.
 */
export function RelatedRadarPanel({
  items,
  loading,
  compareSourceId,
  onCompare,
  onSendToBoard,
  onOpen,
}: {
  items: RelatedSourceItem[];
  loading: boolean;
  compareSourceId: string | null;
  onCompare: (item: RelatedSourceItem) => void;
  onSendToBoard: (item: RelatedSourceItem) => void;
  onOpen: (item: RelatedSourceItem) => void;
}) {
  if (loading) {
    return (
      <div className="h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)] p-6">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
        正在扫描库内相关资料…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2.5">
        <span className="h-10 w-10 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)] inline-flex items-center justify-center">
          <Radar className="h-5 w-5" />
        </span>
        <p className="text-xs font-medium text-[var(--ink-primary)]">暂未发现明显关联资料</p>
        <p className="text-xs text-[var(--ink-muted)] leading-relaxed max-w-xs">
          当你导入更多同主题资料时，雷达会自动发现共享概念与标识符，支持一键并排对照或拉入白板。
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-3 space-y-2.5">
      <p className="px-1 text-xs text-[var(--ink-muted)]">
        库内发现 <span className="font-semibold text-[var(--ink-primary)] tabular-nums">{items.length}</span> 篇相关资料提及相近概念
      </p>
      {items.map((item) => {
        const isComparing = compareSourceId === item.id;
        const compactPath = formatCompactSourcePath(item.subtitle);
        return (
          <div
            key={item.id}
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 space-y-2 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="text-left min-w-0 flex-1 group"
              >
                <p className="text-xs font-semibold text-[var(--ink-primary)] group-hover:text-[var(--accent)] truncate">
                  {cleanDisplayTitle(item.title)}
                </p>
                {compactPath ? (
                  <p title={item.subtitle} className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                    {compactPath}
                  </p>
                ) : null}
              </button>
            </div>

            {item.shared_terms.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {item.shared_terms.map((term) => (
                  <span
                    key={term}
                    className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium"
                  >
                    {term}
                  </span>
                ))}
              </div>
            ) : null}

            {item.snippet ? (
              <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                {item.snippet}
              </p>
            ) : null}

            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onCompare(item)}
                className="flex-1 h-7 px-2 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-1 transition-colors"
              >
                <Columns2 className="h-3 w-3 text-[var(--accent)]" />
                {isComparing ? "正在对照" : "并排对照"}
              </button>
              <button
                type="button"
                onClick={() => onSendToBoard(item)}
                className="flex-1 h-7 px-2 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center justify-center gap-1 transition-colors"
              >
                <Network className="h-3 w-3 text-[var(--warm)]" />
                拉入白板
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
