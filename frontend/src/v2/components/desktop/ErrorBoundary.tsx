import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Home, Minus, RefreshCw, X } from "lucide-react";
import { desktopBridge, isTauriDesktop } from "../../lib/desktopBridge";

type ErrorBoundaryProps = {
  children: ReactNode;
  variant?: "app" | "panel";
  title?: string;
  onReset?: () => void;
  onClosePanel?: () => void;
  resetKey?: string | number | null;
};

type ErrorBoundaryState = {
  hasError: boolean;
  error: Error | null;
};

/**
 * React ErrorBoundary protecting both the frameless desktop shell (`variant="app"`)
 * and heavy interactive panels like the Spatial Whiteboard (`variant="panel"`).
 * Guarantees frameless Tauri windows always remain draggable, closeable, and recoverable.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[KnowNexus ErrorBoundary]", error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  private handleGoHome = () => {
    try {
      window.location.hash = "#/";
    } catch {
      // Ignore hash navigation errors in non-browser contexts.
    }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { variant = "panel", title, onClosePanel } = this.props;
    const msg = this.state.error?.message || "发生未知界面渲染异常";

    if (variant === "panel") {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-[var(--bg-app)]">
          <div className="max-w-sm w-full rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3">
            <span className="mx-auto h-9 w-9 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] inline-flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                {title || "本区域渲染异常"}
              </p>
              <p className="text-xs text-[var(--ink-muted)] break-words leading-relaxed">
                {msg}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                重试加载
              </button>
              {onClosePanel ? (
                <button
                  type="button"
                  onClick={() => {
                    this.handleReset();
                    onClosePanel();
                  }}
                  className="h-8 px-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  关闭面板
                </button>
              ) : null}
            </div>
          </div>
        </div>
      );
    }

    const showDesktopChrome = isTauriDesktop();

    return (
      <div className="h-full w-full flex flex-col bg-[var(--bg-surface)] text-[var(--ink-primary)] select-none">
        {showDesktopChrome ? (
          <div
            data-tauri-drag-region=""
            className="h-10 px-3 border-b border-[var(--border-default)] bg-[var(--bg-app)] flex items-center justify-between shrink-0"
          >
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              脉络 KnowNexus · 界面恢复
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="最小化窗口"
                onClick={() => void desktopBridge.window.minimize()}
                className="h-7 w-7 rounded-md inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="关闭窗口"
                onClick={() => void desktopBridge.window.close()}
                className="h-7 w-7 rounded-md inline-flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--danger)] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[var(--border-default)] bg-[var(--bg-app)] p-6 text-center space-y-4 shadow-md">
            <span className="mx-auto h-12 w-12 rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)] inline-flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </span>
            <div className="space-y-1.5">
              <h1 className="text-base font-semibold text-[var(--ink-primary)]">
                {title || "界面渲染遇到意外异常"}
              </h1>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                你的资料与笔记数据安全保存在本地数据库中，你可以尝试恢复或返回探索首页。
              </p>
              <p className="mt-2 px-3 py-2 rounded-lg bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--ink-muted)] break-all select-text text-left">
                {msg}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="h-9 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                恢复界面
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="h-9 px-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--ink-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                回到探索首页
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
