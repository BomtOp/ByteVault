import { getPhotos } from "@/features/gallery/repository";
import { currentViewer, sessionToken } from "@/server/session";

/** The next page of an album, as far as this visitor may see it. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const from = Number(new URL(request.url).searchParams.get("from") ?? 0);
  if (!Number.isInteger(from) || from < 0 || from > 100_000) return Response.json({ total: 0, photos: [] }, { status: 400 });
  const page = await getPhotos((await params).slug, (await currentViewer()) ? await sessionToken() : undefined, from);
  return Response.json(page, { headers: { "Cache-Control": "no-store" } });
}
