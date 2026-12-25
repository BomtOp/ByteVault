import { covers } from "@/server/covers";
import { databaseReady, db } from "@/server/db";
import { fetchPicture, readWidth } from "@/server/drive";

// Shared copies last under an hour, so a cover the club takes down is soon gone.
export async function GET(request: Request, { params }: { params: Promise<{ album: string }> }) {
  const { album } = await params;
  const width = readWidth(request);
  // Without a turn it is always the chosen cover, which is what shared links show.
  const turn = Number(/^\d{1,2}$/.exec(new URL(request.url).searchParams.get("n") ?? "")?.[0] ?? 0);
  const id = width && (databaseReady() ? await db<string | null>("cover_turn", { p_slug: album, p_turn: turn }) : covers().get(album));
  if (!id) return new Response("Not found", { status: 404 });
  const picture = await fetchPicture(id, width).catch(() => null);
  if (!picture) return new Response("Cover unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(picture.body, {
    headers: { "Content-Type": picture.headers.get("content-type")!, "Cache-Control": "public, max-age=300, s-maxage=3300" },
  });
}
