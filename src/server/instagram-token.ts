import type { Db } from "./db";
import { isInstagramLogin } from "./instagram";
import { hashShort, seal, unseal } from "./secrets";

/**
 * An access token from Meta's "Instagram login" setup runs out after 60 days. The one in the settings is
 * renewed weekly, and the renewed one is kept in the database, encrypted.
 * https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login
 */
const seed = (first: string) => hashShort(`instagram-token:${first}`);

/** The newest token there is. Falls back to the one in the settings, which is what the first weeks run on. */
export async function currentToken(db: Db, first = process.env.INSTAGRAM_ACCESS_TOKEN!): Promise<string> {
  if (!isInstagramLogin(first)) return first;
  try {
    const sealed = await db<string | null>("instagram_token", { p_seed: seed(first) });
    return (sealed && unseal(sealed)) || first;
  } catch {
    console.error("Could not read the renewed Instagram token, using the one in the settings");
    return first;
  }
}

/** Safe to call at any time: the database decides whether it is due. */
export async function renewToken(db: Db, get: typeof fetch = fetch, first = process.env.INSTAGRAM_ACCESS_TOKEN!): Promise<"not due" | "renewed" | "failed"> {
  // Unified login tokens last as long as the app's configuration says, and can't be renewed this way.
  if (!isInstagramLogin(first)) return "not due";
  const token = await currentToken(db, first);
  if (!(await db<boolean>("claim_token_renewal", { p_seed: seed(first) }))) return "not due";
  try {
    const url = new URL("https://graph.instagram.com/refresh_access_token");
    url.search = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token }).toString();
    const answer = await get(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!answer.ok) throw new Error(`Instagram answered ${answer.status}`);
    const data = (await answer.json()) as { access_token?: unknown; expires_in?: unknown };
    if (typeof data.access_token !== "string" || !data.access_token || !Number.isInteger(data.expires_in)) throw new Error("Instagram sent no token");
    await db("store_instagram_token", { p_seed: seed(first), p_sealed: seal(data.access_token), p_seconds: data.expires_in });
    return "renewed";
  } catch (error) {
    // The address holds the token, so only the reason is written down.
    console.error(`Instagram token not renewed, trying again tomorrow: ${error instanceof Error ? error.message : "unknown"}`);
    return "failed";
  }
}
