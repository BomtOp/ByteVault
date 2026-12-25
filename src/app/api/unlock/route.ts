import { unlockState } from "@/features/unlock/unlock";
import { databaseReady, db } from "@/server/db";
import { currentInstagram, readCookie } from "@/server/session";

/** The waiting page asks here every few seconds. */
export async function GET() {
  const ticket = databaseReady() && (await readCookie("ticket"));
  const state = ticket ? await unlockState(db, currentInstagram(), ticket) : null;
  return Response.json({ state }, { headers: { "Cache-Control": "no-store" } });
}
