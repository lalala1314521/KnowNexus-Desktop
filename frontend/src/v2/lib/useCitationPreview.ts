import { useCallback, useEffect, useRef, useState } from "react";

// Inline references and the source list share one preview per window.
let active: (() => void) | undefined;

export function useCitationPreview() {
  const [open, setVisible] = useState(false);
  const enter = useRef<number | undefined>(undefined);
  const leave = useRef<number | undefined>(undefined);

  const clear = useCallback(() => {
    window.clearTimeout(enter.current);
    window.clearTimeout(leave.current);
    enter.current = leave.current = undefined;
  }, []);

  const close = useCallback(() => {
    clear();
    if (active === close) active = undefined;
    setVisible(false);
  }, [clear]);

  function openNow() {
    clear();
    if (active !== close) active?.();
    active = close;
    setVisible(true);
  }

  function hover() {
    if (open) clear();
    else if (enter.current === undefined) enter.current = window.setTimeout(openNow, 150);
  }

  function scheduleClose() {
    clear();
    if (open) leave.current = window.setTimeout(close, 160);
  }

  useEffect(() => () => {
    clear();
    if (active === close) active = undefined;
  }, [clear, close]);

  return { open, close, hover, openNow, scheduleClose };
}
