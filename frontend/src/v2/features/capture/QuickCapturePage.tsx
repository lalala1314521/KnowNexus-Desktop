import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ClipboardPaste, ExternalLink, Folder, Maximize2, Minimize2, Sparkles, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { CompactSelect } from "../../components/ui/Select";
import { SimpleTooltip, TooltipProvider } from "../../components/ui/Tooltip";
import { WatercolorHeroWash } from "../../components/ui/WatercolorArt";
import { desktopBridge } from "../../lib/desktopBridge";
import { createPrepareCloseHandler, flushAllPendingWrites, registerPendingFlush } from "../../lib/flushRegistry";
import { motionDuration } from "../../lib/motion";
import { extractNoteTags } from "../../lib/noteSyntax";
import {
  clearStoredCaptureDraft,
  createQuickCaptureSubmitCoordinator,
  readStoredCaptureDraft,
  writeStoredCaptureDraft,
  type CaptureDraft,
  type QuickCaptureSubmitCoordinator,
} from "../../lib/quickCaptureSession";
import type { HighlightColor } from "../../stores/annotationStore";
import { useNotesExtensionStore } from "../../stores/notesExtensionStore";
import { useUiStore } from "../../stores/uiStore";

const COLOR_DOTS: Array<{ id: HighlightColor; label: string; hex: string }> = [
  { id: "amber", label: "琥珀", hex: "#d97706" },
  { id: "emerald", label: "苔绿", hex: "#16794c" },
  { id: "sky", label: "晴蓝", hex: "#1e56a0" },
  { id: "rose", label: "莓红", hex: "#be185d" },
];

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default function QuickCapturePage() {
  const addStandaloneNoteAsync = useNotesExtensionStore((s) => s.addStandaloneNoteAsync);
  const collections = useUiStore((s) => s.collections);

  const initialDraft = useMemo(() => readStoredCaptureDraft(getStorage()), []);
  const [title, setTitle] = useState(initialDraft.title);
  const [body, setBody] = useState(initialDraft.body);
  const [color, setColor] = useState<HighlightColor>(initialDraft.color);
  const [spaceId, setSpaceId] = useState<string | null>(initialDraft.spaceId);
  const [spaceTrigger, setSpaceTrigger] = useState<{ start: number; query: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [capsuleMode, setCapsuleMode] = useState(true);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const addNoteRef = useRef(addStandaloneNoteAsync);
  addNoteRef.current = addStandaloneNoteAsync;
  const availableSpaceIdsRef = useRef<Set<string>>(new Set(collections.map((c) => c.id)));
  availableSpaceIdsRef.current = new Set(collections.map((c) => c.id));

  const coordinatorRef = useRef<QuickCaptureSubmitCoordinator | null>(null);
  if (!coordinatorRef.current) {
    coordinatorRef.current = createQuickCaptureSubmitCoordinator({
      initialDraft,
      extractTags: extractNoteTags,
      getAvailableSpaceIds: () => availableSpaceIdsRef.current,
      persistNote: (payload) => addNoteRef.current(payload),
      onSavingChange: setSaving,
      onErrorChange: setSaveError,
      onClearDraft: () => {
        setTitle("");
        setBody("");
        setSpaceId(null);
        setSpaceTrigger(null);
      },
      onPersistDraftNow: (draft) => {
        writeStoredCaptureDraft(getStorage(), draft);
      },
      onClearStoredDraft: () => {
        clearStoredCaptureDraft(getStorage());
      },
      onSaved: (noteId, decision) => {
        setLastSavedId(noteId);
        if (!decision.shouldHide) {
          bodyRef.current?.focus();
        }
      },
      onHide: () => desktopBridge.window.hideQuickCapture(),
      getHideDelayMs: () => motionDuration(260),
    });
  }

  const updateDraftFields = (patch: Partial<CaptureDraft>) => {
    const next = coordinatorRef.current!.updateDraft(patch);
    if (patch.title !== undefined) setTitle(next.title);
    if (patch.body !== undefined) setBody(next.body);
    if (patch.color !== undefined) setColor(next.color);
    if (patch.spaceId !== undefined) setSpaceId(next.spaceId);
  };

  const flushDraftToStorage = () => {
    const current = coordinatorRef.current?.getDraft();
    return !current || writeStoredCaptureDraft(getStorage(), current);
  };

  const hideCaptureNow = () => {
    coordinatorRef.current?.cancelPendingHide();
    flushDraftToStorage();
    void desktopBridge.window.hideQuickCapture();
  };

  const handlePasteClipboard = async () => {
    try {
      const clip = await navigator.clipboard?.readText?.();
      if (!clip?.trim()) return;
      const currentBody = coordinatorRef.current?.getDraft().body ?? body;
      const nextBody = currentBody.trim() ? `${currentBody}\n${clip.trim()}` : clip.trim();
      updateDraftFields({ body: nextBody });
      setSaveError("");
      bodyRef.current?.focus();
    } catch {
      setSaveError("无法读取剪贴板，请直接 Ctrl+V 粘贴。");
    }
  };

  useEffect(() => {
    coordinatorRef.current?.activate();
    bodyRef.current?.focus();
    const onWindowFocus = () => {
      const active = document.activeElement;
      if (!active || active === document.body) {
        bodyRef.current?.focus();
      }
    };
    const onPageHide = () => {
      flushDraftToStorage();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushDraftToStorage();
      }
    };
    const unregisterSubmit = registerPendingFlush("capture-submit", async () => {
      const saved = await coordinatorRef.current?.waitForInFlight();
      return saved !== false && flushDraftToStorage();
    });
    const unlistenClose = desktopBridge.window.onPrepareClose(
      createPrepareCloseHandler(async () => {
        const persisted = flushDraftToStorage();
        const result = await flushAllPendingWrites(1800);
        return persisted && result.ok && !coordinatorRef.current?.isInFlight();
      }, desktopBridge.window.confirmCloseReady),
    );
    window.addEventListener("focus", onWindowFocus);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      unlistenClose();
      unregisterSubmit();
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushDraftToStorage();
      coordinatorRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        if (spaceTrigger) {
          event.preventDefault();
          setSpaceTrigger(null);
          return;
        }
        event.preventDefault();
        hideCaptureNow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [spaceTrigger]);

  // Debounced draft persistence across hide and app restart.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeStoredCaptureDraft(getStorage(), { title, body, color, spaceId });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [title, body, color, spaceId]);

  const parsedTags = extractNoteTags(`${title}\n${body}`);
  const selectedSpace = collections.find((c) => c.id === spaceId) ?? null;

  const spaceSelectOptions = useMemo(
    () => [
      { value: "", label: "+ 归入空间（或输入 @）" },
      ...collections.map((c) => ({ value: c.id, label: c.name })),
    ],
    [collections],
  );

  const spaceCandidates = useMemo(() => {
    if (!spaceTrigger) return [];
    const q = spaceTrigger.query.trim().toLowerCase();
    return collections.filter((c) => !q || c.name.toLowerCase().includes(q)).slice(0, 6);
  }, [collections, spaceTrigger]);

  const handleTitleChange = (nextVal: string) => {
    updateDraftFields({ title: nextVal });
    setSaveError("");
  };

  const handleBodyChange = (nextVal: string, caret: number) => {
    updateDraftFields({ body: nextVal });
    setSaveError("");
    const before = nextVal.slice(0, caret);
    const match = before.match(/(?:^|\s)@([^\s@]{0,24})$/);
    if (match) {
      setSpaceTrigger({ start: caret - match[1].length - 1, query: match[1] });
    } else {
      setSpaceTrigger(null);
    }
  };

  const applySpaceCandidate = (targetSpaceId: string) => {
    if (spaceTrigger) {
      const currentBody = coordinatorRef.current?.getDraft().body ?? body;
      const el = bodyRef.current;
      const caret = el?.selectionStart ?? currentBody.length;
      const cleaned = (currentBody.slice(0, spaceTrigger.start) + currentBody.slice(caret)).replace(
        /  +/g,
        " ",
      );
      updateDraftFields({ spaceId: targetSpaceId, body: cleaned });
    } else {
      updateDraftFields({ spaceId: targetSpaceId });
    }
    setSaveError("");
    setSpaceTrigger(null);
    bodyRef.current?.focus();
  };

  const handleSave = (closeAfter: boolean) => coordinatorRef.current!.submit(closeAfter);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (spaceTrigger && spaceCandidates.length > 0 && (event.key === "Enter" || event.key === "Tab")) {
      event.preventDefault();
      applySpaceCandidate(spaceCandidates[0].id);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      void handleSave(!event.shiftKey);
      return;
    }
    // 极速单行胶囊模式下，按 Enter 直接归档并隐藏，Shift+Enter 换行展开
    if (capsuleMode && event.key === "Enter" && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      if (event.repeat) return;
      void handleSave(true);
    } else if (capsuleMode && event.key === "Enter" && event.shiftKey) {
      setCapsuleMode(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="relative flex flex-col h-dvh w-full bg-[var(--bg-surface)] text-[var(--ink-primary)] select-none overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-24 pointer-events-none">
          <WatercolorHeroWash tone="explore" />
        </div>
        <header
          data-tauri-drag-region=""
          className="relative z-10 h-10 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0"
        >
          <div data-tauri-drag-region="" className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span className="text-xs font-semibold text-[var(--ink-primary)] shrink-0">灵感胶囊</span>
            <span className="text-xs text-[var(--ink-muted)] truncate">
              {capsuleMode ? "回车秒存并隐身 · Shift+Enter 展开多行" : "支持 @空间、#标签# · Ctrl+Enter 存入"}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <SimpleTooltip label="粘贴剪贴板灵感" side="bottom">
              <button
                type="button"
                aria-label="粘贴剪贴板灵感"
                onClick={() => void handlePasteClipboard()}
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip label={capsuleMode ? "展开标题与详细模式" : "切换极速单行胶囊"} side="bottom">
              <button
                type="button"
                aria-label={capsuleMode ? "展开详细模式" : "极速胶囊模式"}
                onClick={() => {
                  coordinatorRef.current?.cancelPendingHide();
                  setCapsuleMode((v) => !v);
                }}
                className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                {capsuleMode ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
              </button>
            </SimpleTooltip>
            <button
              type="button"
              aria-label="关闭快速捕获窗口"
              onClick={hideCaptureNow}
              className="v2-pressable h-7 w-7 inline-flex items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

      <div className="relative z-10 flex-1 flex flex-col gap-2 p-4 min-h-0">
        {!capsuleMode ? (
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="标题（可选）"
            className="w-full select-text text-sm font-semibold bg-transparent text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
          />
        ) : null}
        <textarea
          ref={bodyRef}
          value={body}
          onChange={(e) => handleBodyChange(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={handleKeyDown}
          placeholder={
            capsuleMode
              ? "闪念即记：输入灵感、摘录或 @空间 #标签#，按 Enter 立即归档…"
              : "记录灵感、摘录或行动项… 输入 @ 选择专题空间，输入 #标签# 自动归类"
          }
          className="flex-1 w-full select-text resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none"
        />

        {spaceTrigger && spaceCandidates.length > 0 ? (
          <div
            role="listbox"
            aria-label="选择专题空间"
            className="v2-glass-island rounded-xl p-1.5 flex flex-wrap gap-1 border border-[var(--border-default)]"
          >
            {spaceCandidates.map((col) => (
              <button
                key={col.id}
                type="button"
                role="option"
                onClick={() => applySpaceCandidate(col.id)}
                className="v2-pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col.color }} />
                <span>@{col.name}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {selectedSpace ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-default)]">
              <Folder className="h-3 w-3" style={{ color: selectedSpace.color }} />
              {selectedSpace.name}
              <button
                type="button"
                aria-label="取消关联空间"
                onClick={() => updateDraftFields({ spaceId: null })}
                className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ) : collections.length > 0 ? (
            <div className="w-48">
              <CompactSelect
                ariaLabel="归入专题空间"
                value={spaceId ?? ""}
                onValueChange={(next) => updateDraftFields({ spaceId: next || null })}
                options={spaceSelectOptions}
                placeholder="+ 归入空间（或输入 @）"
              />
            </div>
          ) : null}

          {parsedTags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded-full text-xs bg-[var(--accent-soft)] text-[var(--accent)]"
            >
              #{tag}
            </span>
          ))}
        </div>

        {saveError ? (
          <p role="alert" className="text-xs text-[var(--danger)]">
            {saveError}
          </p>
        ) : null}
      </div>

      <footer className="px-4 py-2.5 border-t border-[var(--border-default)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="便签颜色">
          {COLOR_DOTS.map((dot) => {
            const active = color === dot.id;
            return (
              <SimpleTooltip key={dot.id} label={dot.label} side="top">
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={dot.label}
                  onClick={() => updateDraftFields({ color: dot.id })}
                  className="v2-pressable h-5 w-5 rounded-full flex items-center justify-center border border-[var(--border-strong)]"
                  style={{
                    backgroundColor: dot.hex,
                    opacity: active ? 1 : 0.45,
                  }}
                >
                  {active ? <Check className="h-3 w-3 text-white" /> : null}
                </button>
              </SimpleTooltip>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {lastSavedId ? (
            <button
              type="button"
              onClick={() => {
                coordinatorRef.current?.cancelPendingHide();
                void desktopBridge.window.openDetached(`/notes?id=${encodeURIComponent(lastSavedId)}`, "笔记工作室");
              }}
              className="v2-pressable inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[var(--accent)] hover:bg-[var(--bg-hover)]"
            >
              <ExternalLink className="h-3 w-3" />
              打开刚存笔记
            </button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            disabled={saving || (!title.trim() && !body.trim())}
            onClick={() => void handleSave(false)}
          >
            存入并继续
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={saving || (!title.trim() && !body.trim())}
            onClick={() => void handleSave(true)}
          >
            存入笔记库
          </Button>
        </div>
      </footer>
      </div>
    </TooltipProvider>
  );
}
