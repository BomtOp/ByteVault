import { databaseReady, db } from "@/server/db";
import { fetchPicture, readWidth } from "@/server/drive";
import { hashToken } from "@/server/secrets";
import { sessionToken } from "@/server/session";

/** One photograph, checked on every request. A locked photo and a missing one give the same answer. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const width = readWidth(request);
  if (!width || !databaseReady() || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return new Response("Not found", { status: 404 });
  const token = await sessionToken();
  const source = await db<{ driveId: string; preview: boolean } | null>("photo_source", { p_id: id, p_token_hash: token ? hashToken(token) : null });
  if (!source) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const picture = await fetchPicture(source.driveId, width).catch(() => null);
  if (!picture) return new Response("Photo unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  const save = new URL(request.url).searchParams.has("save");
  return new Response(picture.body, {
    headers: {
      "Content-Type": picture.headers.get("content-type")!,
      // Locked photos are never kept by a shared cache, or shown from this browser's own after access ends.
      "Cache-Control": source.preview ? "public, max-age=3600, s-maxage=86400" : "private, no-store",
      ...(save && { "Content-Disposition": `attachment; filename="byte-vault-${id.slice(0, 8)}.jpg"` }),
    },
  });
}
