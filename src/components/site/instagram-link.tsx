"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { instagramLink, phoneOf, type Phone, type Place } from "@/features/unlock/instagram-links";

const never = () => () => {};
/** The visitor's phone, known only once the page runs in their browser. */
export const usePhone = (): Phone => useSyncExternalStore(never, () => phoneOf(navigator.userAgent, navigator.maxTouchPoints), () => null);

/** Opens Instagram's app where the phone allows it, and its website everywhere else. */
export function InstagramLink({ to, web = false, className, children }: { to: Place; /** Always the website. */ web?: boolean; className?: string; children: ReactNode }) {
  const phone = usePhone();
  const { href, inApp } = instagramLink(to, web ? null : phone);
  return <a href={href} className={className} {...(!inApp && { target: "_blank", rel: "noreferrer" })}>{children}</a>;
}
