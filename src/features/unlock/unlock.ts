import type { Db } from "@/server/db";
import type { Instagram, Message } from "@/server/instagram";
import { findCode, hashShort, hashToken, newCode, newToken } from "@/server/secrets";

/** How codes are checked: by Instagram, by an admin, or not at all yet. */
export type Mode = "instagram" | "admin" | "off";
export const minutes: Record<Exclude<Mode, "off">, number> = { instagram: 10, admin: 24 * 60 };

export type State = "waiting" | "checking" | "not_following" | "approved" | "rejected" | "claimed" | "expired";

const say = {
  welcome: "You're in! Go back to Byte Vault, your photos are developing.",
  follow: "Almost there. Follow this account, then go back to Byte Vault. It will notice by itself, no need to send the code again.",
  busy: "Got your code. Instagram is slow to answer right now, so keep Byte Vault open and it will try again.",
  expired: "That code has run out. Get a fresh one on Byte Vault and send it here.",
  used: "That code has been used already. Get a fresh one on Byte Vault and send it here.",
  unknown: "That code doesn't match one of ours. Copy it from Byte Vault and send it again.",
};

export async function startUnlock(db: Db, ip: string, mode: Exclude<Mode, "off">) {
  const [code, ticket] = [newCode(), newToken()];
  const started = await db<boolean>("start_unlock", { p_code_hash: hashShort(code), p_ticket_hash: hashToken(ticket), p_ip_hash: hashShort(ip), p_minutes: minutes[mode] });
  return started ? { code, ticket } : null;
}

/** Asks Instagram about one sender and stores the answer. Null when it couldn't say. */
async function check(db: Db, ig: Instagram, unlock: string, sender: string): Promise<boolean | null> {
  const profile = await ig.profile(sender);
  if (!profile) return null;
  await db("settle_unlock", { p_unlock: unlock, p_username: profile.username, p_follows: profile.follows });
  return profile.follows;
}

/** One message to the club. Anything without a code is left for a person to read. */
export async function receive(db: Db, ig: Instagram, { sender, text }: Message) {
  const code = findCode(text);
  if (!code) return;
  const { result, unlock } = await db<{ result: "check" | "unknown" | "expired" | "used"; unlock?: string }>("receive_code", { p_code_hash: hashShort(code), p_sender_id: sender });
  if (result !== "check") return ig.reply(sender, say[result]);
  const follows = await check(db, ig, unlock!, sender);
  await ig.reply(sender, follows === null ? say.busy : follows ? say.welcome : say.follow);
}

/** What the waiting page should show. Asks Instagram again when it is time to. */
export async function unlockState(db: Db, ig: Instagram | null, ticket: string): Promise<State | null> {
  const read = () => db<{ state: State; recheck: { unlock: string; sender: string } | null } | null>("unlock_status", { p_ticket_hash: hashToken(ticket) });
  const status = await read();
  if (!status?.recheck || !ig) return status?.state ?? null;
  await check(db, ig, status.recheck.unlock, status.recheck.sender);
  return (await read())?.state ?? null;
}

export async function claim(db: Db, ticket: string): Promise<string | null> {
  const token = newToken();
  return (await db<boolean>("claim_unlock", { p_ticket_hash: hashToken(ticket), p_token_hash: hashToken(token) })) ? token : null;
}

type Session = { viewer: string; username: string; expiresAt: string; sender: string | null; due: boolean; overdue: boolean };

/**
 * Who is signed in, if anyone. Once a week the follow is checked again, and an
 * unfollow ends every session. If Instagram can't answer for three days after
 * that, access waits until it can.
 */
export async function readSession(db: Db, ig: Instagram | null, token: string | undefined): Promise<{ username: string; expiresAt: string } | null> {
  if (!token) return null;
  const session = await db<Session | null>("viewer_session", { p_token_hash: hashToken(token) });
  if (!session) return null;
  if (session.due && session.sender) {
    const profile = ig && (await ig.profile(session.sender));
    if (profile) await db("record_follow", { p_viewer: session.viewer, p_follows: profile.follows });
    if (profile ? !profile.follows : session.overdue) return null;
  }
  return { username: session.username, expiresAt: session.expiresAt };
}
