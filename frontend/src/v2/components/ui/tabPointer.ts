const SCRUB_THRESHOLD_PX = 6;

type TabPointer = Pick<PointerEvent, "pointerId" | "clientX" | "pointerType" | "buttons">;

/** A tap stays with the tab trigger. Only horizontal drags capture the list. */
export function beginTabPointer(
  list: HTMLElement,
  { pointerId, clientX: startX }: TabPointer,
  onEnd: (scrubbed: boolean) => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  let scrubbing = false;

  function resetPointerInteraction(dispose = false) {
    if (signal.aborted) return;
    controller.abort();
    try {
      if (list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId);
    } catch {
      // The browser may already have discarded the pointer on focus loss.
    }
    if (!dispose) onEnd(scrubbing);
  }

  const end = (event: Pick<PointerEvent, "pointerId">) => {
    if (event.pointerId === pointerId) resetPointerInteraction();
  };
  const cancel = () => resetPointerInteraction();
  const options = { capture: true, signal };
  window.addEventListener("pointerup", end, options);
  window.addEventListener("pointercancel", end, options);
  window.addEventListener("blur", cancel, { signal });
  document.addEventListener("visibilitychange", cancel, { signal });

  return {
    end,
    dispose: () => resetPointerInteraction(true),
    move(event: TabPointer) {
      if (signal.aborted || event.pointerId !== pointerId) return false;
      if (event.pointerType === "mouse" && event.buttons === 0) {
        resetPointerInteraction();
        return false;
      }
      if (!scrubbing) {
        if (Math.abs(event.clientX - startX) < SCRUB_THRESHOLD_PX) return false;
        try {
          list.setPointerCapture(pointerId);
        } catch {
          resetPointerInteraction();
          return false;
        }
        scrubbing = true;
      }
      return true;
    },
  };
}
