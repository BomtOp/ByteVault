import { site } from "@/content/site";

export type Phone = "android" | "iphone" | null;

/**
 * Which phone's own way of opening an app to use. Null on a computer. Browsers built into other
 * apps count too: Instagram's own keeps an ordinary link inside itself, and only leaves for an app address.
 */
export function phoneOf(agent: string, touches = 0): Phone {
  if (/Android/.test(agent)) return "android";
  // An iPad says it is a Mac.
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1) ? "iphone" : null;
}

/** The browser inside Instagram itself, where links in a bio open. The web chat asks people there to sign in again. */
export const insideInstagram = (agent: string) => /Instagram/.test(agent);

/** A browser built into another app. These often ignore app addresses and new tabs without a word. */
export const insideApp = (agent: string) => /Instagram|FBAN|FBAV|FB_IAB|; wv\)/.test(agent) || (/iPhone|iPad|iPod/.test(agent) && !/Safari\//.test(agent));

const { handle } = site.instagram;
export const web = { chat: `https://ig.me/m/${handle}`, profile: `https://www.instagram.com/${handle}/` };
export type Place = keyof typeof web;
const intent = (address: string, scheme: string, page: string) => `intent://${address}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.instagram.android;S.browser_fallback_url=${encodeURIComponent(page)};end`;

/** The club's page in the app, for a phone whose app doesn't take the link to the chat. */
export const profileInApp = (phone: Exclude<Phone, null>) => (phone === "android" ? intent(`user?username=${handle}`, "instagram", web.profile) : `instagram://user?username=${handle}`);

/** Where a link to Instagram should point. An app address must open in the same tab, or an empty one is left behind. */
export function instagramLink(place: Place, phone: Phone): { href: string; inApp: boolean } {
  const page = web[place];
  // Names the Instagram app, so Android doesn't choose the browser. Without the app, the page opens instead.
  if (phone === "android") return { href: intent(page.slice(8), "https", page), inApp: true };
  // An iPhone has no app address for a chat, and shows ig.me as a web page. The club's profile opens in the app, one tap from the chat.
  if (phone === "iphone" && place === "chat") return { href: profileInApp(phone), inApp: true };
  return { href: page, inApp: false };
}

/**
 * Addresses said to open a chat, none of them documented by Instagram. The page at /try-chat lists them so a real phone
 * can show which one works. Delete both once one is chosen.
 */
export const chatTrials = [
  web.chat,
  `https://www.instagram.com/m/${handle}`,
  intent(web.chat.slice(8), "https", web.chat),
  `instagram://direct?username=${handle}`,
  `instagram://direct/new?username=${handle}`,
  `instagram://direct-thread?username=${handle}`,
  `instagram://extbrowser/?url=${encodeURIComponent(web.chat)}`,
];
