import { fetchPicture, readWidth } from "@/server/drive";
import { asTeam } from "@/server/team";

/** Any photograph, published or not, for signed-in team members only. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const width = readWidth(request);
  const nothing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!width || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return nothing();
  const file = await asTeam<string>("team_photo_source", { p_id: id });
  if (!file) return nothing();
  const picture = await fetchPicture(file, width).catch(() => null);
  if (!picture) return new Response("Photo unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(picture.body, { headers: { "Content-Type": picture.headers.get("content-type")!, "Cache-Control": "private, no-store" } });
}
