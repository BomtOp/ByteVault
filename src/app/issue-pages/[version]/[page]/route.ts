import { pictureName } from "@/features/issues/issue";
import { databaseReady, db } from "@/server/db";
import { readWidth } from "@/server/drive";
import { openPicture } from "@/server/storage";

// An upload's pictures never change, but one that has been replaced should be gone within a day.
export async function GET(request: Request, { params }: { params: Promise<{ version: string; page: string }> }) {
  const { version, page } = await params;
  const width = readWidth(request);
  const known = databaseReady() && width && /^[0-9a-f-]{36}$/.test(version) && /^[1-9]\d{0,2}$/.test(page) && (await db<boolean>("issue_open", { p_version: version }));
  if (!known) return new Response("Not found", { status: 404 });
  const picture = await openPicture(`${version}/${pictureName(Number(page), width)}`).catch(() => null);
  if (!picture) return new Response("Page unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  return new Response(picture.body, {
    headers: { "Content-Type": picture.headers.get("content-type")!, "Cache-Control": "public, max-age=86400, s-maxage=86400" },
  });
}
