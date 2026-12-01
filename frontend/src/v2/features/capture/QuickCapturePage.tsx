import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { desktopBridge } from "../../lib/desktopBridge";
import { extractNoteTags } from "../../lib/noteSyntax";
import type { HighlightColor } from "../../stores/annotationStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";

const COLOR_DOTS: Array<{ id: HighlightColor; label: string; hex: string }> = [
  { id: "amber", label: "琥珀", hex: "#d97706" },
  { id: "emerald", label: "苔绿", hex: "#16794c" },
  { id: "sky", label: "晴蓝", hex: "#1e56a0" },
  { id: "rose", label: "莓红", hex: "#be185d" },
];

export default function QuickCapturePage() {
  const addStandaloneNoteAsync = useNotesExtensionStore((s) => s.addStandaloneNoteAsync);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [color, setColor] = useState<HighlightColor>("amber");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bodyRef.current?.focus();
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void desktopBridge.window.hideQuickCapture();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const parsedTags = extractNoteTags(`${title}\n${body}`);

  const handleSave = async () => {
    if (saving) return;
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle && !cleanBody) return;
    setSaving(true);
    try {
      await addStandaloneNoteAsync({
        title: cleanTitle || cleanBody.slice(0, 32),
        body: cleanBody || cleanTitle,
        color,
        tags: parsedTags,
      });
      setTitle("");
      setBody("");
      setSavedNotice(true);
      window.setTimeout(() => {
        setSavedNotice(false);
        void desktopBridge.window.hideQuickCapture();
      }, 280);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void handleSave();
    }
  };

  return (
    <div className="flex flex-col h-dvh w-full bg-[var(--bg-surface)] text-[var(--ink-primary)] select-none">
      <header
        data-tauri-drag-region=""
        className="h-10 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0"
      >
        <div data-tauri-drag-region="" className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-semibold text-[var(--ink-primary)]">快速捕笔记</span>
          <span className="text-xs text-[var(--ink-muted)]">支持 #嵌套标签# · Ctrl+Enter 存入</span>
        </div>
        <button
          type="button"
          aria-label="关闭快速捕获窗口"
          onClick={() => void desktopBridge.window.hideQuickCapture()}
          className="h-7 w-7 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="flex-1 flex flex-col gap-2 p-4 min-h-0">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="标题（可选）"
          className="w-full select-text text-sm font-semibold bg-transparent text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
        />
        <textarea
          ref={bodyRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="记录灵感、摘录或行动项… 输入 #领域/主题# 自动归类标签"
          className="flex-1 w-full select-text resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
        />

        {parsedTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {parsedTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full text-xs bg-[var(--accent-soft)] text-[var(--accent)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <footer className="px-4 py-2.5 border-t border-[var(--border-default)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="便签颜色">
          {COLOR_DOTS.map((dot) => {
            const active = color === dot.id;
            return (
              <button
                key={dot.id}
                type="button"
                role="radio"
                aria-checked={active}
                title={dot.label}
                onClick={() => setColor(dot.id)}
                className="h-5 w-5 rounded-full flex items-center justify-center border border-[var(--border-strong)]"
                style={{
                  backgroundColor: dot.hex,
                  opacity: active ? 1 : 0.45,
                }}
              >
                {active ? <Check className="h-3 w-3 text-white" /> : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {savedNotice ? (
            <span className="text-xs font-medium text-[var(--accent)]">已存入本地库</span>
          ) : null}
          <Button
            size="sm"
            variant="primary"
            disabled={saving || (!title.trim() && !body.trim())}
            onClick={() => void handleSave()}
          >
            存入笔记库
          </Button>
        </div>
      </footer>
    </div>
  );
}
