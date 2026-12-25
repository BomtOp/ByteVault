import "server-only";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { readSession, type Mode } from "@/features/unlock/unlock";
import { databaseReady, db } from "./db";
import { instagram, instagramIsPublic, missingInstagramSettings } from "./instagram";
import { currentToken } from "./instagram-token";
import { hashToken } from "./secrets";

/** "vault" is a visitor's access, "ticket" an unlock in progress, "team" an admin or member. */
type Name = "vault" | "ticket" | "team";
const secure = process.env.NODE_ENV === "production" && !process.env.SUPABASE_URL?.startsWith("http://127.0.0.1:");
const full = (name: Name) => (secure ? `__Host-${name}` : name);

export const readCookie = async (name: Name) => (await cookies()).get(full(name))?.value;
export const setCookie = async (name: Name, value: string, seconds: number) =>
  (await cookies()).set(full(name), value, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: seconds });
export const dropCookie = async (name: Name) => (await cookies()).set(full(name), "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });

export const sessionToken = () => readCookie("vault");

/** Kept for a minute, so the home page can stay ready-made: an uncached question would break its refresh. */
const hasAdmin = unstable_cache(() => db<boolean>("has_admin"), ["has-admin"], { revalidate: 60 });

/** How codes get checked with the settings this server has. Nothing is ever approved without one of the two. */
export const unlockMode = cache(async (): Promise<Mode> => {
  if (!databaseReady() || (process.env.UNLOCK_SECRET?.length ?? 0) < 32) return "off";
  if (instagramIsPublic()) return "instagram";
  return (await hasAdmin()) ? "admin" : "off";
});

export const currentInstagram = () => (missingInstagramSettings().length ? null : instagram(() => currentToken(db)));

export const currentViewer = cache(async () => (databaseReady() ? readSession(db, currentInstagram(), await sessionToken()) : null));

export type TeamMember = { user: string; name: string; role: "admin" | "member" };
export const currentTeamMember = cache(async (): Promise<TeamMember | null> => {
  const token = databaseReady() && (await readCookie("team"));
  return token ? db<TeamMember | null>("team_session", { p_token_hash: hashToken(token) }) : null;
});
