import type { HighlightColor } from "../stores/annotationStore";

export const QUICK_CAPTURE_DRAFT_KEY = "nexus-v2:quick-capture-draft";

export type CaptureDraft = {
  title: string;
  body: string;
  color: HighlightColor;
  spaceId: string | null;
};

export type CaptureSavePayload = {
  title: string;
  body: string;
  color: HighlightColor;
  tags: string[];
  spaceId: string | null;
};

export type PostSaveDecision =
  | { kind: "clear"; shouldHide: boolean }
  | { kind: "preserve"; shouldHide: false };

export type QuickCaptureSubmitResult =
  | { status: "ignored"; reason: "in-flight" | "empty" }
  | { status: "saved"; noteId: string; decision: PostSaveDecision }
  | { status: "failed"; errorMessage: string };

export function normalizeCaptureColor(raw: unknown): HighlightColor {
  return raw === "emerald" || raw === "sky" || raw === "rose" ? raw : "amber";
}

export function createEmptyCaptureDraft(color: HighlightColor = "amber"): CaptureDraft {
  return { title: "", body: "", color, spaceId: null };
}

export function hasMeaningfulCaptureContent(
  draft: Pick<CaptureDraft, "title" | "body">,
): boolean {
  return Boolean(draft.title.trim() || draft.body.trim());
}

export function hasPersistableCaptureDraft(
  draft: Pick<CaptureDraft, "title" | "body" | "spaceId">,
): boolean {
  return Boolean(draft.title.trim() || draft.body.trim() || draft.spaceId);
}

export function resolveEffectiveSpaceId(
  spaceId: string | null,
  availableSpaceIds?: ReadonlySet<string> | null,
): string | null {
  if (!spaceId) return null;
  if (!availableSpaceIds) return spaceId;
  return availableSpaceIds.has(spaceId) ? spaceId : null;
}

export function buildCaptureSavePayload(
  draft: CaptureDraft,
  extractTags: (text: string) => string[],
  availableSpaceIds?: ReadonlySet<string> | null,
): CaptureSavePayload | null {
  const cleanTitle = draft.title.trim();
  const cleanBody = draft.body.trim();
  if (!cleanTitle && !cleanBody) return null;
  return {
    title: cleanTitle || cleanBody.slice(0, 32),
    body: cleanBody || cleanTitle,
    color: draft.color,
    tags: extractTags(`${draft.title}\n${draft.body}`),
    spaceId: resolveEffectiveSpaceId(draft.spaceId, availableSpaceIds),
  };
}

export function isCaptureDraftModifiedSince(
  submitted: CaptureDraft,
  current: CaptureDraft,
  submittedRevision: number,
  currentRevision: number,
): boolean {
  if (currentRevision === submittedRevision) return false;
  return (
    current.title !== submitted.title ||
    current.body !== submitted.body ||
    current.spaceId !== submitted.spaceId
  );
}

export function decidePostSaveAction(params: {
  submitted: CaptureDraft;
  current: CaptureDraft;
  submittedRevision: number;
  currentRevision: number;
  closeAfter: boolean;
}): PostSaveDecision {
  const modified = isCaptureDraftModifiedSince(
    params.submitted,
    params.current,
    params.submittedRevision,
    params.currentRevision,
  );
  if (modified && hasPersistableCaptureDraft(params.current)) {
    return { kind: "preserve", shouldHide: false };
  }
  return { kind: "clear", shouldHide: params.closeAfter };
}

export function readStoredCaptureDraft(
  storage: Pick<Storage, "getItem"> | null | undefined,
): CaptureDraft {
  try {
    const raw = storage?.getItem(QUICK_CAPTURE_DRAFT_KEY);
    if (!raw) return createEmptyCaptureDraft();
    const parsed = JSON.parse(raw) as Partial<CaptureDraft>;
    return {
      title: typeof parsed.title === "string" ? parsed.title : "",
      body: typeof parsed.body === "string" ? parsed.body : "",
      color: normalizeCaptureColor(parsed.color),
      spaceId: typeof parsed.spaceId === "string" && parsed.spaceId ? parsed.spaceId : null,
    };
  } catch {
    return createEmptyCaptureDraft();
  }
}

export function writeStoredCaptureDraft(
  storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined,
  draft: CaptureDraft,
): boolean {
  const hasDraft = hasPersistableCaptureDraft(draft);
  if (!storage) return !hasDraft;
  try {
    if (!hasDraft) {
      storage.removeItem(QUICK_CAPTURE_DRAFT_KEY);
    } else {
      storage.setItem(QUICK_CAPTURE_DRAFT_KEY, JSON.stringify(draft));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearStoredCaptureDraft(
  storage: Pick<Storage, "removeItem"> | null | undefined,
): void {
  try {
    storage?.removeItem(QUICK_CAPTURE_DRAFT_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export interface QuickCaptureSubmitCoordinatorOptions {
  initialDraft: CaptureDraft;
  extractTags: (text: string) => string[];
  getAvailableSpaceIds?: () => ReadonlySet<string> | null;
  persistNote: (payload: CaptureSavePayload) => Promise<{ id: string }>;
  onSavingChange?: (saving: boolean) => void;
  onErrorChange?: (message: string) => void;
  onClearDraft: (nextColor: HighlightColor) => void;
  onPersistDraftNow: (draft: CaptureDraft) => void;
  onClearStoredDraft: () => void;
  onSaved: (noteId: string, decision: PostSaveDecision) => void;
  onHide: () => void | Promise<void>;
  getHideDelayMs: () => number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

export interface QuickCaptureSubmitCoordinator {
  activate: () => void;
  getDraft: () => CaptureDraft;
  getRevision: () => number;
  isInFlight: () => boolean;
  waitForInFlight: () => Promise<boolean>;
  updateDraft: (patch: Partial<CaptureDraft>) => CaptureDraft;
  cancelPendingHide: () => void;
  submit: (closeAfter: boolean) => Promise<QuickCaptureSubmitResult>;
  dispose: () => void;
}

/**
 * Synchronous submit & draft coordinator for QuickCapture:
 * - Blocks duplicate submissions across rapid double-clicks / Enter bursts before React re-renders.
 * - Preserves user input & flushes durable draft when persistence fails.
 * - Preserves new input typed while a save is in flight and cancels auto-hide when new input arrives.
 */
export function createQuickCaptureSubmitCoordinator(
  options: QuickCaptureSubmitCoordinatorOptions,
): QuickCaptureSubmitCoordinator {
  const scheduleTimer =
    options.setTimer ??
    ((fn, ms) => (typeof window !== "undefined" ? window.setTimeout(fn, ms) : setTimeout(fn, ms)));
  const cancelTimer =
    options.clearTimer ??
    ((handle) => {
      if (typeof window !== "undefined") window.clearTimeout(handle as number);
      else clearTimeout(handle);
    });

  let draft: CaptureDraft = { ...options.initialDraft };
  let revision = 0;
  let inFlight = false;
  let disposed = false;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelPendingHide = () => {
    if (hideTimer !== null) {
      cancelTimer(hideTimer);
      hideTimer = null;
    }
  };

  const updateDraft = (patch: Partial<CaptureDraft>): CaptureDraft => {
    const next: CaptureDraft = {
      title: patch.title !== undefined ? patch.title : draft.title,
      body: patch.body !== undefined ? patch.body : draft.body,
      color: patch.color !== undefined ? patch.color : draft.color,
      spaceId: patch.spaceId !== undefined ? patch.spaceId : draft.spaceId,
    };
    const contentChanged =
      next.title !== draft.title ||
      next.body !== draft.body ||
      next.spaceId !== draft.spaceId;
    const anyChanged = contentChanged || next.color !== draft.color;
    draft = next;
    if (contentChanged) {
      revision += 1;
    }
    if (anyChanged) {
      cancelPendingHide();
    }
    return draft;
  };

  let pendingSave: Promise<boolean> | null = null;
  const submit = async (closeAfter: boolean): Promise<QuickCaptureSubmitResult> => {
    if (disposed || inFlight) {
      return { status: "ignored", reason: "in-flight" };
    }
    const availableSpaces = options.getAvailableSpaceIds?.() ?? null;
    const submitted: CaptureDraft = { ...draft };
    const payload = buildCaptureSavePayload(submitted, options.extractTags, availableSpaces);
    if (!payload) {
      return { status: "ignored", reason: "empty" };
    }

    const submittedRevision = revision;
    inFlight = true;
    let settle!: (saved: boolean) => void;
    pendingSave = new Promise<boolean>((resolve) => { settle = resolve; });
    let saved = false;
    cancelPendingHide();
    options.onSavingChange?.(true);
    options.onErrorChange?.("");

    try {
      const created = await options.persistNote(payload);
      const currentSnapshot: CaptureDraft = { ...draft };
      const decision = decidePostSaveAction({
        submitted,
        current: currentSnapshot,
        submittedRevision,
        currentRevision: revision,
        closeAfter,
      });

      if (decision.kind === "clear") {
        draft = createEmptyCaptureDraft(currentSnapshot.color);
        revision += 1;
        if (!disposed) {
          options.onClearDraft(draft.color);
        }
        options.onClearStoredDraft();
      } else {
        options.onPersistDraftNow(currentSnapshot);
      }

      if (!disposed) {
        options.onSaved(created.id, decision);
        if (decision.shouldHide) {
          const hideRevision = revision;
          const delay = Math.max(0, options.getHideDelayMs());
          cancelPendingHide();
          hideTimer = scheduleTimer(() => {
            hideTimer = null;
            if (disposed || inFlight || revision !== hideRevision) return;
            void options.onHide();
          }, delay);
        }
      }

      saved = true;
      return { status: "saved", noteId: created.id, decision };
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : "保存失败，请稍后重试。";
      // Persist the latest draft synchronously so hiding/closing after a failed save never loses input.
      options.onPersistDraftNow({ ...draft });
      if (!disposed) {
        options.onErrorChange?.(message);
      }
      return { status: "failed", errorMessage: message };
    } finally {
      settle(saved);
      pendingSave = null;
      inFlight = false;
      if (!disposed) {
        options.onSavingChange?.(false);
      }
    }
  };

  const activate = () => {
    disposed = false;
  };

  const dispose = () => {
    disposed = true;
    cancelPendingHide();
  };

  return {
    activate,
    getDraft: () => ({ ...draft }),
    getRevision: () => revision,
    isInFlight: () => inFlight,
    waitForInFlight: () => pendingSave ?? Promise.resolve(true),
    updateDraft,
    cancelPendingHide,
    submit,
    dispose,
  };
}
