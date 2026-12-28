"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Marks the parts of a page that are off screen, so their looping drawings can rest. */
export function Away() {
  const path = usePathname();
  useEffect(() => {
    const seen = new IntersectionObserver((parts) => parts.forEach((p) => p.target.toggleAttribute("data-away", !p.isIntersecting)), { rootMargin: "20% 0px" });
    document.querySelectorAll("main > *, footer").forEach((part) => seen.observe(part));
    return () => seen.disconnect();
  }, [path]);
  return null;
}
