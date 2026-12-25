"use server";

import { revalidatePath } from "next/cache";
import { databaseReady, db } from "@/server/db";
import { missingInstagramSettings } from "@/server/instagram";
import { findCode, hashShort, hashToken, newToken } from "@/server/secrets";
import { currentInstagram, currentTeamMember, dropCookie, readCookie, setCookie } from "@/server/session";

export type Note = { good: boolean; text: string } | null;
const field = (form: FormData, name: string, most: number) => String(form.get(name) ?? "").trim().slice(0, most);

export async function signIn(_: Note, form: FormData): Promise<Note> {
  if (!databaseReady()) return { good: false, text: "The database isn\u2019t connected, so nobody can sign in yet." };
  const [email, password] = [field(form, "email", 200), String(form.get("password") ?? "").slice(0, 200)];
  const wrong = { good: false, text: "That email and password don\u2019t match a team account." };
  if (!email || !password) return wrong;
  try {
    const answer = await fetch(new URL("/auth/v1/token?grant_type=password", process.env.SUPABASE_URL), {
      method: "POST",
      headers: { apikey: process.env.SUPABASE_SECRET_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (answer.status === 429) return { good: false, text: "Too many tries. Wait a few minutes." };
    if (answer.status >= 500) throw new Error(`Sign-in service answered ${answer.status}`);
    const id = answer.ok ? ((await answer.json()) as { user?: { id?: string } }).user?.id : undefined;
    const token = newToken();
    if (!id || !(await db<boolean>("start_team_session", { p_user: id, p_token_hash: hashToken(token) }))) return wrong;
    await setCookie("team", token, 12 * 60 * 60);
  } catch (error) {
    console.error("Team sign-in failed", error);
    return { good: false, text: "Sign-in isn\u2019t answering. Try again in a moment." };
  }
  revalidatePath("/team");
  return null;
}

export async function signOut() {
  const token = databaseReady() && (await readCookie("team"));
  if (token) await db("end_team_session", { p_token_hash: hashToken(token) });
  await dropCookie("team");
  revalidatePath("/team");
}

/** The database checks that this is an admin, and writes the decision down. */
export async function decide(_: Note, form: FormData): Promise<Note> {
  const code = findCode(field(form, "code", 40));
  const username = field(form, "username", 40).replace(/^@/, "").toLowerCase();
  const approve = form.get("decision") === "approve";
  if (!code) return { good: false, text: "That isn\u2019t a whole code. It looks like BV-7K4Q2M." };
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return { good: false, text: "Type the Instagram username exactly as the message shows it." };
  if (approve && !form.get("checked")) return { good: false, text: "Check the follower list first, then tick the box." };
  const token = databaseReady() && (await readCookie("team"));
  if (!token) return { good: false, text: "Your sign-in has ended. Sign in again." };
  try {
    const result = await db<"approved" | "rejected" | "forbidden" | "unknown" | "used" | "expired">("decide_unlock", { p_token_hash: hashToken(token), p_code_hash: hashShort(code), p_username: username, p_approve: approve });
    const notes: Record<typeof result, Note> = {
      approved: { good: true, text: `@${username} is in. Their page unlocks by itself.` },
      rejected: { good: true, text: `@${username} was turned down. Their page asks them to follow and get a new code.` },
      forbidden: { good: false, text: "Only admins can approve codes." },
      unknown: { good: false, text: "No unlock is waiting with that code. Check it letter by letter." },
      used: { good: false, text: "That code has been dealt with already." },
      expired: { good: false, text: "That code has run out. Ask them to get a new one." },
    };
    return notes[result];
  } catch (error) {
    console.error("Could not decide an unlock", error);
    return { good: false, text: "That wasn\u2019t saved. Try again." };
  }
}

/** Deletes what the site knows about one person. The database checks that this is an admin. */
export async function forget(_: Note, form: FormData): Promise<Note> {
  const username = field(form, "username", 40).replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return { good: false, text: "Type the Instagram username exactly as the message shows it." };
  if (!form.get("sure")) return { good: false, text: "Make sure the request came from that account, then tick the box." };
  const token = databaseReady() && (await readCookie("team"));
  if (!token) return { good: false, text: "Your sign-in has ended. Sign in again." };
  try {
    const result = await db<"deleted" | "unknown" | "forbidden">("forget_person", { p_token_hash: hashToken(token), p_username: username });
    const notes: Record<typeof result, Note> = {
      deleted: { good: true, text: `Everything about @${username} is deleted.` },
      unknown: { good: true, text: `The site holds nothing about @${username}.` },
      forbidden: { good: false, text: "Only admins can do this." },
    };
    return notes[result];
  } catch (error) {
    console.error("Could not delete a person", error);
    return { good: false, text: "Nothing was deleted. Try again." };
  }
}

/** Tries the club's Instagram connection for real, and asks Meta to send its messages here. */
export async function checkInstagram(): Promise<Note> {
  if ((await currentTeamMember())?.role !== "admin") return { good: false, text: "Only admins can do this. Sign in again if you are one." };
  const missing = missingInstagramSettings();
  const club = currentInstagram();
  if (!club) return { good: false, text: `The server is missing ${missing.join(", ")}. After adding settings, the site has to be redeployed.` };
  const result = await club.connect();
  return "problem" in result ? { good: false, text: result.problem } : { good: true, text: `Connected to @${result.username}. Meta agreed to send its messages here. Now send a code from another account to see it work.` };
}
