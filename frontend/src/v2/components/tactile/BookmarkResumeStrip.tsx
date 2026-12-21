import { ArrowRight, BookOpen, MessageSquare } from "lucide-react";
import { cn } from "../../lib/cn";
import "./tactile-optical.css";

export type BookmarkResumeSource = {
  id: string;
  title: string;
  pct: number;
  subtitle?: string;
  onOpen: () => void;
};

export type BookmarkResumeAsk = {
  threadId: string;
  title: string;
  turnCount: number;
  preview?: string;
  onOpen: () => void;
};

/**
 * Tactile Home resume strip:
 * - Left: Translucent glass bookmark ribbon where vertical ink depth visually maps reading progress.
 * - Right: Tucked paper note slip for jumping back into the latest AI Companion thread.
 */
export function BookmarkResumeStrip({
  source,
  ask,
  className,
}: {
  source?: BookmarkResumeSource | null;
  ask?: BookmarkResumeAsk | null;
  className?: string;
}) {
  if (!source && !ask) return null;

  return (
    <div
      className={cn(
        "kn-bookmark-strip",
        !(source && ask) && "kn-bookmark-strip--single",
        className,
      )}
    >
      {source ? (
        <button
          type="button"
          onClick={source.onOpen}
          className="kn-bookmark-card group"
        >
          <span className="kn-bookmark-ribbon" aria-hidden="true">
            <span
              className="kn-bookmark-ribbon-fill"
              style={{ height: `${Math.max(14, Math.min(100, Math.round(source.pct)))}%` }}
            />
          </span>
          <span className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
            <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                <BookOpen className="h-3 w-3 text-[var(--accent)]" />
                上次书签进度
              </span>
              <span className="tabular-nums font-semibold text-[var(--accent)]">
                已读 {Math.max(1, Math.round(source.pct))}%
              </span>
            </span>
            <span className="text-sm font-semibold text-[var(--ink-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
              {source.title}
            </span>
            <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span className="truncate">{source.subtitle || "回到上次停留段落"}</span>
              <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] shrink-0">
                续读
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </span>
        </button>
      ) : null}

      {ask ? (
        <button
          type="button"
          onClick={ask.onOpen}
          className="kn-bookmark-card group"
        >
          <span className="kn-note-slip-corner mt-0.5" aria-hidden="true">
            <MessageSquare className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
            <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span className="font-medium text-[var(--ink-secondary)]">最近 AI 伴读</span>
              <span className="tabular-nums">{ask.turnCount} 轮对话</span>
            </span>
            <span className="text-sm font-semibold text-[var(--ink-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
              {ask.title}
            </span>
            <span className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
              <span className="truncate">{ask.preview || "继续当前主题问答"}</span>
              <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] shrink-0">
                接续
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </span>
        </button>
      ) : null}
    </div>
  );
}
