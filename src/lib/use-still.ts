import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};

/** True when the visitor asked for less motion. False on the server, so the first render always matches. */
export const useStill = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
