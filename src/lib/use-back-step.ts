import { useCallback, useEffect, useRef } from "react";

/** Gives something opened over the page its own step in the history, so the phone's Back button puts it away instead of leaving the page. */
export function useBackStep() {
  const stepped = useRef(false);
  const step = useCallback(() => {
    if (stepped.current) return;
    stepped.current = true;
    window.history.scrollRestoration = "manual";
    window.history.pushState(null, "");
  }, []);
  const back = useCallback(() => {
    if (stepped.current) window.history.back();
  }, []);
  useEffect(() => {
    const gone = () => {
      if (!stepped.current) return;
      stepped.current = false;
      setTimeout(() => (window.history.scrollRestoration = "auto"), 100);
    };
    window.addEventListener("popstate", gone);
    return () => {
      window.removeEventListener("popstate", gone);
      window.history.scrollRestoration = "auto";
    };
  }, []);
  return { step, back };
}
