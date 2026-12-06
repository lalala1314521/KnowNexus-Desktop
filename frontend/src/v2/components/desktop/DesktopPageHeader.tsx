import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "../../lib/cn";
import { desktopBridge, isDetachedWindow, isTauriDesktop } from "../../lib/desktopBridge";
import { resolveSafeBackTarget, type BreadcrumbSegment } from "../../lib/navigation";

/**
 * Optional registration callback provided by AppShell so detached focus windows
 * know when the active page already renders a unified DesktopPageHeader and
 * can suppress the fallback floating "回到主窗口" pill.
 */
export const PageHeaderRegistrationContext = createContext<(() => () => void) | null>(null);

export type DesktopPageHeaderProps = {
  title: string;
  subtitle?: string;
  backTo?: string;
  breadcrumbs?: readonly BreadcrumbSegment[];
  leading?: ReactNode;
  center?: ReactNode;
  actions?: ReactNode;
  borderless?: boolean;
  className?: string;
  onTitleCommit?: (nextTitle: string) => Promise<void> | void;
};

function readHistoryIndex(): number {
  if (typeof window === "undefined") return 0;
  const state: unknown = window.history.state;
  if (state && typeof state === "object" && "idx" in state) {
    const idx = (state as { idx?: unknown }).idx;
    if (typeof idx === "number" && Number.isFinite(idx)) {
      return idx;
    }
  }
  return 0;
}

/**
 * Unified 44px frameless desktop page header with automatic window-control
 * safe-area insets (`--win-controls-inset-left` / `--win-controls-inset-right`),
 * safe history-stack back navigation, breadcrumbs, and detached-window return action.
 */
export function DesktopPageHeader({
  title,
  subtitle,
  backTo,
  breadcrumbs,
  leading,
  center,
  actions,
  borderless = false,
  className,
  onTitleCommit,
}: DesktopPageHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const registerHeader = useContext(PageHeaderRegistrationContext);
  const detached = isDetachedWindow();
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);
  const [savingTitle, setSavingTitle] = useState(false);

  useEffect(() => {
    if (!editingTitle) setTitleDraft(title);
  }, [title, editingTitle]);

  const beginTitleEdit = () => {
    if (!onTitleCommit || savingTitle) return;
    setTitleDraft(title);
    setEditingTitle(true);
  };

  const commitTitleEdit = async () => {
    if (!onTitleCommit || savingTitle) {
      setEditingTitle(false);
      return;
    }
    const clean = titleDraft.trim();
    if (!clean || clean === title.trim()) {
      setEditingTitle(false);
      setTitleDraft(title);
      return;
    }
    setSavingTitle(true);
    try {
      await onTitleCommit(clean);
      setEditingTitle(false);
    } finally {
      setSavingTitle(false);
    }
  };

  useEffect(() => {
    if (!registerHeader) return;
    return registerHeader();
  }, [registerHeader]);

  const handleBack = () => {
    if (!backTo) return;
    const target = resolveSafeBackTarget(readHistoryIndex(), backTo);
    if (target === "back") {
      navigate(-1);
    } else {
      navigate(target);
    }
  };

  const handleFocusMainWindow = () => {
    const currentRoute = `${location.pathname}${location.search}`;
    void desktopBridge.window.focusMainWindow(currentRoute);
  };

  const hasBreadcrumbs = Boolean(breadcrumbs && breadcrumbs.length > 0);
  const lastBreadcrumb = hasBreadcrumbs ? breadcrumbs![breadcrumbs!.length - 1] : undefined;
  const showTrailingTitle =
    hasBreadcrumbs &&
    (Boolean(lastBreadcrumb?.to) || (Boolean(title) && lastBreadcrumb?.label !== title));

  return (
    <header
      data-tauri-drag-region=""
      data-page-header="true"
      onDoubleClick={(event) => {
        if (event.target === event.currentTarget && isTauriDesktop()) {
          void desktopBridge.window.toggleMaximize();
        }
      }}
      style={{
        paddingLeft: "max(1.25rem, var(--win-controls-inset-left, 0px))",
        paddingRight: "max(1.25rem, var(--win-controls-inset-right, 0px))",
      }}
      className={cn(
        "v2-header-safe h-11 shrink-0 flex items-center justify-between gap-3 bg-[var(--bg-surface)] select-none",
        !borderless && "border-b border-[var(--border-default)]",
        className,
      )}
    >
      {/* Left: Back button, optional leading slot, breadcrumbs / page title */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {backTo ? (
          <button
            type="button"
            onClick={handleBack}
            title="返回"
            aria-label="返回"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors v2-pressable shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}

        {leading ? <div className="flex items-center gap-1.5 shrink-0">{leading}</div> : null}

        <div className="flex items-baseline gap-2 min-w-0">
          {hasBreadcrumbs ? (
            <nav aria-label="面包屑导航" className="flex items-center gap-1 min-w-0">
              {breadcrumbs!.map((segment, index) => {
                const isLast = index === breadcrumbs!.length - 1;
                const isCurrentLeaf = isLast && !showTrailingTitle;
                return (
                  <Fragment key={`${segment.label}-${index}`}>
                    {index > 0 ? (
                      <ChevronRight
                        className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0"
                        aria-hidden="true"
                      />
                    ) : null}
                    {segment.to && !isCurrentLeaf ? (
                      <Link
                        to={segment.to}
                        className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors truncate max-w-36"
                      >
                        {segment.label}
                      </Link>
                    ) : isCurrentLeaf ? (
                      editingTitle ? (
                        <input
                          value={titleDraft}
                          disabled={savingTitle}
                          autoFocus
                          aria-label="修改标题"
                          maxLength={240}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          onBlur={() => void commitTitleEdit()}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void commitTitleEdit();
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setTitleDraft(title);
                              setEditingTitle(false);
                            }
                          }}
                          onDoubleClick={(e) => e.stopPropagation()}
                          className="h-7 px-2 rounded-md border border-[var(--accent)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--ink-primary)] focus:outline-none min-w-36 max-w-80"
                        />
                      ) : (
                        <h1
                          aria-current="page"
                          title={onTitleCommit ? "双击修改标题" : undefined}
                          onDoubleClick={(e) => {
                            if (!onTitleCommit) return;
                            e.stopPropagation();
                            beginTitleEdit();
                          }}
                          className={cn(
                            "text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate",
                            onTitleCommit && "cursor-text rounded px-1 -mx-1 hover:bg-[var(--bg-hover)] transition-colors",
                          )}
                        >
                          {segment.label}
                        </h1>
                      )
                    ) : (
                      <span className="text-xs text-[var(--ink-secondary)] truncate max-w-36">
                        {segment.label}
                      </span>
                    )}
                  </Fragment>
                );
              })}
              {showTrailingTitle ? (
                <>
                  <ChevronRight
                    className="h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0"
                    aria-hidden="true"
                  />
                  <h1
                    aria-current="page"
                    className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate"
                  >
                    {title}
                  </h1>
                </>
              ) : null}
            </nav>
          ) : editingTitle ? (
            <input
              value={titleDraft}
              disabled={savingTitle}
              autoFocus
              aria-label="修改标题"
              maxLength={240}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => void commitTitleEdit()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void commitTitleEdit();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setTitleDraft(title);
                  setEditingTitle(false);
                }
              }}
              onDoubleClick={(e) => e.stopPropagation()}
              className="h-7 px-2 rounded-md border border-[var(--accent)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--ink-primary)] focus:outline-none min-w-36 max-w-80"
            />
          ) : (
            <h1
              title={onTitleCommit ? "双击修改标题" : undefined}
              onDoubleClick={(e) => {
                if (!onTitleCommit) return;
                e.stopPropagation();
                beginTitleEdit();
              }}
              className={cn(
                "text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate",
                onTitleCommit && "cursor-text rounded px-1 -mx-1 hover:bg-[var(--bg-hover)] transition-colors",
              )}
            >
              {title}
            </h1>
          )}

          {subtitle ? (
            <span className="hidden sm:inline text-xs text-[var(--ink-muted)] truncate">
              {subtitle}
            </span>
          ) : null}
        </div>
      </div>

      {/* Optional Center Zone */}
      {center ? (
        <div className="flex items-center justify-center min-w-0 shrink-0">{center}</div>
      ) : null}

      {/* Right: Page Actions + Detached-Window Return Action */}
      <div className="flex items-center justify-end gap-1.5 shrink-0">
        {actions}
        {detached ? (
          <button
            type="button"
            onClick={handleFocusMainWindow}
            title="在主窗口中打开当前页面"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)] transition-colors v2-pressable shrink-0"
          >
            <PanelLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>回到主窗口</span>
          </button>
        ) : null}
      </div>
    </header>
  );
}
