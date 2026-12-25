"use server";

import { headers } from "next/headers";
import { claim, minutes, startUnlock } from "@/features/unlock/unlock";
import { databaseReady, db } from "@/server/db";
import { hashToken } from "@/server/secrets";
import { dropCookie, readCookie, sessionToken, setCookie, unlockMode } from "@/server/session";

export type Started = { code: string; until: number } | { problem: string };

export async function getCode(): Promise<Started> {
  try {
    const mode = await unlockMode();
    if (mode === "off") return { problem: "Unlocking isn\u2019t open yet." };
    const from = await headers();
    const ip = from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const started = await startUnlock(db, ip, mode);
    if (!started) return { problem: "Too many codes were asked for from this network. Try again in ten minutes." };
    await setCookie("ticket", started.ticket, 2 * 24 * 60 * 60);
    return { code: started.code, until: Date.now() + minutes[mode] * 60_000 };
  } catch (error) {
    console.error("Could not start an unlock", error);
    return { problem: "That didn\u2019t work. Check your connection and try again." };
  }
}

/** Swaps an approved ticket for 30 days of access on this device. */
export async function collect(): Promise<boolean> {
  try {
    const ticket = databaseReady() && (await readCookie("ticket"));
    const token = ticket ? await claim(db, ticket) : null;
    if (!token) return false;
    await setCookie("vault", token, 30 * 24 * 60 * 60);
    await dropCookie("ticket");
    return true;
  } catch (error) {
    console.error("Could not collect an unlock", error);
    return false;
  }
}

export async function leave() {
  const token = databaseReady() && (await sessionToken());
  if (token) await db("end_session", { p_token_hash: hashToken(token) });
  await dropCookie("vault");
}

/** Deletes what the site knows about the person using this device, on every device. */
export async function forgetMe(): Promise<boolean> {
  try {
    const token = databaseReady() && (await sessionToken());
    if (!token || !(await db<boolean>("forget_me", { p_token_hash: hashToken(token) }))) return false;
    await dropCookie("vault");
    await dropCookie("ticket");
    return true;
  } catch (error) {
    console.error("Could not delete a visitor", error);
    return false;
  }
}
