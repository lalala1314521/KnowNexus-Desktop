import { Compass, FileText, StickyNote } from "lucide-react";
import type { Concept, SourceSummary } from "../../../types";
import { cn } from "../../lib/cn";
import { cleanDisplayTitle, sourceTypeLabel } from "../../lib/format";
import type { NoteEmbedKind } from "../../lib/noteSyntax";
import type { StandaloneNote } from "../../stores/notesExtensionStore";

export type WikiLinkCandidate = {
  kind: NoteEmbedKind;
  id: string;
  label: string;
  subtitle: string;
  badge: string;
};

function scoreMatch(haystack: string, needle: string): number {
  if (!needle) return 1;
  const h = haystack.toLowerCase();
  if (h === needle) return 100;
  if (h.startsWith(needle)) return 75;
  if (h.includes(needle)) return 45;
  return 0;
}

export function buildWikiLinkCandidates(
  query: string,
  sources: ReadonlyArray<SourceSummary>,
  concepts: ReadonlyArray<Concept>,
  notes: ReadonlyArray<StandaloneNote>,
  excludeNoteId?: string,
  limit = 12,
): WikiLinkCandidate[] {
  const needle = query.trim().toLowerCase();
  const scored: Array<{ score: number; candidate: WikiLinkCandidate }> = [];

  for (const note of notes) {
    if (excludeNoteId && note.id === excludeNoteId) continue;
    const label = note.title.trim() || note.body.trim().slice(0, 32) || "无标题笔记";
    const s = Math.max(
      scoreMatch(label, needle),
      needle ? Math.floor(scoreMatch(note.body, needle) * 0.6) : 2,
    );
    if (s > 0) {
      scored.push({
        score: s + 4,
        candidate: {
          kind: "note",
          id: note.id,
          label,
          subtitle: note.tags.length > 0 ? note.tags.map((t) => `#${t}`).join(" ") : "独立随记",
          badge: "随记",
        },
      });
    }
  }

  for (const source of sources) {
    const label = cleanDisplayTitle(source.title || source.source_name);
    const s = Math.max(
      scoreMatch(label, needle),
      source.summary && needle ? Math.floor(scoreMatch(source.summary, needle) * 0.5) : 0,
    );
    if (s > 0) {
      scored.push({
        score: s + 2,
        candidate: {
          kind: "source",
          id: source.id,
          label,
          subtitle: sourceTypeLabel(source.type),
          badge: "资料",
        },
      });
    }
  }

  for (const concept of concepts) {
    const label = concept.canonical_label.trim();
    if (!label) continue;
    const s = Math.max(
      scoreMatch(label, needle),
      concept.summary && needle ? Math.floor(scoreMatch(concept.summary, needle) * 0.5) : 0,
    );
    if (s > 0) {
      scored.push({
        score: s,
        candidate: {
          kind: "concept",
          id: concept.id,
          label,
          subtitle: concept.summary?.slice(0, 42) || "概念星图节点",
          badge: "概念",
        },
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.candidate.label.localeCompare(b.candidate.label, "zh-CN"))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

export function WikiLinkPopover({
  query,
  candidates,
  activeIndex,
  onHoverIndex,
  onSelect,
  onClose,
}: {
  query: string;
  candidates: WikiLinkCandidate[];
  activeIndex: number;
  onHoverIndex: (idx: number) => void;
  onSelect: (candidate: WikiLinkCandidate) => void;
  onClose: () => void;
}) {
  return (
    <div
      role="listbox"
      aria-label="双链知识对象补全"
      className="ns-wiki-popover absolute left-0 right-0 z-30 rounded-xl overflow-hidden"
      style={{ top: 4, maxWidth: 440 }}
    >
      <div className="px-3 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <span className="truncate">
          {query ? `双链匹配「${query}」` : "插入知识对象双链 [[…]]"}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] shrink-0"
        >
          Esc 关闭
        </button>
      </div>

      {candidates.length === 0 ? (
        <div className="px-3 py-4 text-xs text-center text-[var(--ink-muted)]">
          未找到匹配的随记、资料或概念，继续输入关键词即可筛选
        </div>
      ) : (
        <ul className="overflow-y-auto p-1" style={{ maxHeight: 240 }}>
          {candidates.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <li key={`${item.kind}:${item.id}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => onHoverIndex(idx)}
                  onMouseDown={(e) => {
                    // Prevent textarea blur before selection completes.
                    e.preventDefault();
                    onSelect(item);
                  }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--ink-primary)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]",
                  )}
                >
                  {item.kind === "note" ? (
                    <StickyNote className="h-3.5 w-3.5 text-[var(--warm)] shrink-0" />
                  ) : item.kind === "source" ? (
                    <FileText className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  ) : (
                    <Compass className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--ink-primary)] truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] truncate">{item.subtitle}</p>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-xs text-[var(--ink-muted)] shrink-0">
                    {item.badge}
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
