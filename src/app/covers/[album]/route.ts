import { covers, fetchCover, widths } from "@/server/covers";

export async function GET(request: Request, { params }: { params: Promise<{ album: string }> }) {
  const id = covers().get((await params).album);
  const wanted = Number(new URL(request.url).searchParams.get("w"));
  const width = widths.find((w) => w === wanted);
  if (!id || !width) return new Response("Not found", { status: 404 });
  const photo = await fetchCover(id, width).catch(() => null);
  if (!photo) return new Response("Cover unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(photo.body, {
    headers: { "Content-Type": photo.headers.get("content-type")!, "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
