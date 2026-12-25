import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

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

const sealKey = () => Buffer.from(hashShort("seal"), "hex");

/** Encrypts something the server has to read again later. */
export function seal(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealKey(), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Null when it was sealed with another secret, or changed since. */
export function unseal(sealed: string): string | null {
  try {
    const all = Buffer.from(sealed, "base64url");
    const plain = createDecipheriv("aes-256-gcm", sealKey(), all.subarray(0, 12), { authTagLength: 16 }).setAuthTag(all.subarray(12, 28));
    return Buffer.concat([plain.update(all.subarray(28)), plain.final()]).toString("utf8");
  } catch {
    return null;
  }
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
