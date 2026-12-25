import { site } from "@/content/site";

export type Phone = "android" | "iphone" | null;

/**
 * Which phone's own way of opening an app will work here. Null on a computer,
 * and in browsers built into other apps: many of those can't open app addresses,
 * so they get the ordinary link.
 */
export function phoneOf(agent: string, touches = 0): Phone {
  if (/; wv\)|Instagram|FBAN|FBAV|FB_IAB|WhatsApp|Snapchat|musical_ly|TikTok/.test(agent)) return null;
  if (/Android/.test(agent)) return "android";
  // An iPad says it is a Mac.
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1) ? "iphone" : null;
}

const { handle } = site.instagram;
const web = { chat: `https://ig.me/m/${handle}`, profile: `https://www.instagram.com/${handle}/` };
export type Place = keyof typeof web;

/** Where a link to Instagram should point. An app address must open in the same tab, or an empty one is left behind. */
export function instagramLink(place: Place, phone: Phone): { href: string; inApp: boolean } {
  const page = web[place];
  // Names the Instagram app, so Android doesn't choose the browser. Without the app, the page opens instead.
  if (phone === "android") return { href: `intent://${page.slice(8)}#Intent;scheme=https;package=com.instagram.android;S.browser_fallback_url=${encodeURIComponent(page)};end`, inApp: true };
  // An iPhone has no app address for a chat, and shows ig.me as a web page. The club's profile opens in the app, one tap from the chat.
  if (phone === "iphone" && place === "chat") return { href: `instagram://user?username=${handle}`, inApp: true };
  return { href: page, inApp: false };
}
