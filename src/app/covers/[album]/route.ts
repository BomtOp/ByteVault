import { covers } from "@/server/covers";
import { databaseReady, db } from "@/server/db";
import { fetchPicture, readWidth } from "@/server/drive";

export async function GET(request: Request, { params }: { params: Promise<{ album: string }> }) {
  const { album } = await params;
  const width = readWidth(request);
  const id = width && (covers().get(album) ?? (databaseReady() ? await db<string | null>("cover_source", { p_slug: album }) : null));
  if (!id) return new Response("Not found", { status: 404 });
  const picture = await fetchPicture(id, width).catch(() => null);
  if (!picture) return new Response("Cover unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(picture.body, {
    headers: { "Content-Type": picture.headers.get("content-type")!, "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
