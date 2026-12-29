"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { insideApp, insideInstagram, instagramLink, phoneOf, web as pages, type Phone, type Place } from "@/features/unlock/instagram-links";

const never = () => () => {};
/** The visitor's phone, known only once the page runs in their browser. */
export const usePhone = (): Phone => useSyncExternalStore(never, () => phoneOf(navigator.userAgent, navigator.maxTouchPoints), () => null);

const useInsideApp = () => useSyncExternalStore(never, () => insideApp(navigator.userAgent), () => false);

export const useInsideInstagram = () => useSyncExternalStore(never, () => insideInstagram(navigator.userAgent), () => false);

/** Goes to the page if the app hasn't taken over shortly after the tap, so the button is never dead. */
function orElse(page: string) {
  const stop = () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", stop);
    window.removeEventListener("pagehide", stop);
    window.removeEventListener("blur", stop);
  };
  const timer = setTimeout(() => {
    stop();
    window.location.assign(page);
  }, 1500);
  document.addEventListener("visibilitychange", stop);
  window.addEventListener("pagehide", stop);
  window.addEventListener("blur", stop);
}

/** Opens Instagram's app where the phone allows it, and its website everywhere else. */
export function InstagramLink({ to, web = false, onPress, className, children }: { to: Place; /** Always the website. */ web?: boolean; onPress?: () => void; className?: string; children: ReactNode }) {
  const phone = usePhone();
  // Instagram's own browser ignores app addresses. The plain page in a new tab is what opened the chat there at first.
  const inside = useInsideInstagram();
  const { href, inApp } = instagramLink(to, web || inside ? null : phone);
  const trapped = useInsideApp() && !inside;
  const press = () => {
    onPress?.();
    if (inApp && trapped) orElse(pages[to]);
  };
  return <a href={href} className={className} onClick={press} {...(!inApp && !trapped && { target: "_blank", rel: "noreferrer" })}>{children}</a>;
}
