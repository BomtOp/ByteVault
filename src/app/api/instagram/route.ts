import { receive } from "@/features/unlock/unlock";
import { databaseReady, db } from "@/server/db";
import { instagram, messagesIn, missingInstagramSettings } from "@/server/instagram";
import { currentToken } from "@/server/instagram-token";
import { sameText, signedByMeta } from "@/server/secrets";

const notReady = () => {
  const missing = missingInstagramSettings();
  if (!missing.length && databaseReady() && process.env.UNLOCK_SECRET) return null;
  console.error(`Instagram checking is off. Missing: ${[...missing, ...(databaseReady() ? [] : ["the database"]), ...(process.env.UNLOCK_SECRET ? [] : ["UNLOCK_SECRET"])].join(", ")}`);
  return new Response("Instagram checking is not set up", { status: 503 });
};

/** Meta calls this once, to check that the address belongs to us. */
export function GET(request: Request) {
  const off = notReady();
  if (off) return off;
  const query = new URL(request.url).searchParams;
  const known = query.get("hub.mode") === "subscribe" && sameText(query.get("hub.verify_token") ?? "", process.env.INSTAGRAM_VERIFY_TOKEN!);
  return known ? new Response(query.get("hub.challenge"), { headers: { "Content-Type": "text/plain" } }) : new Response("Forbidden", { status: 403 });
}

/** Messages people send to the club. An error makes Meta deliver the batch again, which is safe: codes work once. */
export async function POST(request: Request) {
  const off = notReady();
  if (off) return off;
  if (Number(request.headers.get("content-length") ?? 0) > 1_000_000) return new Response("Too large", { status: 413 });
  const body = Buffer.from(await request.arrayBuffer());
  if (!signedByMeta(body, request.headers.get("x-hub-signature-256"), process.env.INSTAGRAM_APP_SECRET!)) return new Response("Forbidden", { status: 403 });
  let data: unknown;
  try {
    data = JSON.parse(body.toString("utf8"));
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const club = instagram(() => currentToken(db));
  for (const message of messagesIn(data)) await receive(db, club, message);
  return new Response("OK");
}
