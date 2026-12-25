import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** Letters and digits that can't be mistaken for one another when read off a screen. */
const alphabet = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const length = 6;

export const newCode = () => `BV-${Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("")}`;
export const newToken = () => randomBytes(32).toString("base64url");

/** Finds a code in a message, however it was typed around. */
export function findCode(text: string): string | null {
  const found = new RegExp(`(?<![A-Z0-9])BV[\\s\\-\\u2010-\\u2015]*([${alphabet}]{${length}})(?![A-Z0-9])`).exec(text.slice(0, 1000).toUpperCase());
  return found ? `BV-${found[1]}` : null;
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Codes and addresses are short enough to guess from a plain hash, so these also need the server's own secret. */
export function hashShort(value: string, secret = process.env.UNLOCK_SECRET): string {
  if (!secret || secret.length < 32) throw new Error("UNLOCK_SECRET must be set to at least 32 characters");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function sameText(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => createHash("sha256").update(v).digest());
  return timingSafeEqual(x!, y!);
}

/** True when the body was signed with the Meta app's secret. */
export function signedByMeta(body: Buffer, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  return sameText(header.slice(7), createHmac("sha256", appSecret).update(body).digest("hex"));
}
