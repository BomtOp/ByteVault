import { covers } from "@/server/covers";
import { databaseReady, db } from "@/server/db";
import { fetchPicture, readWidth } from "@/server/drive";

// Shared copies last under an hour, so a cover the club takes down is soon gone.
export async function GET(request: Request, { params }: { params: Promise<{ album: string }> }) {
  const { album } = await params;
  const width = readWidth(request);
  const id = width && (databaseReady() ? await db<string | null>("cover_source", { p_slug: album }) : covers().get(album));
  if (!id) return new Response("Not found", { status: 404 });
  const picture = await fetchPicture(id, width).catch(() => null);
  if (!picture) return new Response("Cover unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(picture.body, {
    headers: { "Content-Type": picture.headers.get("content-type")!, "Cache-Control": "public, max-age=300, s-maxage=3300" },
  });
}
