import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../../api";

const REPORT_INTERVAL_MS = 60_000;
const MIN_REPORT_SECONDS = 5;

export function useLearningTime() {
  const { pathname } = useLocation();
  const routeRef = useRef(pathname);
  const startRef = useRef(Date.now());

  useEffect(() => {
    routeRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const flush = () => {
      const now = Date.now();
      const seconds = Math.floor((now - startRef.current) / 1000);
      startRef.current = now;
      if (seconds >= MIN_REPORT_SECONDS) {
        void api.recordLearningTime(seconds, routeRef.current).catch(() => undefined);
      }
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") flush();
    }, REPORT_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
      else startRef.current = Date.now();
    };

    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
}
