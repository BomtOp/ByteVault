import { databaseReady, db } from "@/server/db";
import { missingInstagramSettings } from "@/server/instagram";
import { renewToken } from "@/server/instagram-token";

export const dynamic = "force-dynamic";

/** Vercel calls this once a day (vercel.json). Anyone else may too: it only does what is due, and says nothing. */
export async function GET() {
  if (!databaseReady()) return new Response("The database is not set up", { status: 503 });
  const jobs = [db("tidy_up")];
  if (!missingInstagramSettings().length && process.env.UNLOCK_SECRET) jobs.push(renewToken(db));
  const failed = (await Promise.allSettled(jobs)).filter((j) => j.status === "rejected");
  for (const job of failed) console.error("A daily job failed", job.reason);
  return new Response(failed.length ? "Not finished" : "OK", { status: failed.length ? 500 : 200 });
}
