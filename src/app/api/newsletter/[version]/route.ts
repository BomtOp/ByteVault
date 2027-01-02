import { databaseReady, db } from "@/server/db";

/** The words on every page of an issue, for searching it. */
export async function GET(_: Request, { params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  const texts = databaseReady() && /^[0-9a-f-]{36}$/.test(version) ? await db<string[] | null>("issue_text", { p_version: version }) : null;
  if (!texts) return Response.json([], { status: 404 });
  return Response.json(texts, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
