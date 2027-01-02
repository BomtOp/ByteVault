import { isDescription } from "@/features/faces/face";
import type { FaceAnswer } from "@/features/faces/answer";
import { db } from "@/server/db";
import { hashToken } from "@/server/secrets";
import { currentViewer, sessionToken } from "@/server/session";

const say = (answer: FaceAnswer, status = 200) => Response.json(answer, { status, headers: { "Cache-Control": "no-store" } });

/** Photographs with a face like the one described, for people who have unlocked. The description isn't kept or logged. */
export async function POST(request: Request) {
  const token = (await currentViewer()) ? await sessionToken() : undefined;
  if (!token) return say({ state: "locked" }, 401);
  const { face, album } = ((await request.json().catch(() => null)) ?? {}) as { face?: unknown; album?: unknown };
  if (!isDescription(face) || (album !== null && (typeof album !== "string" || !/^[a-z0-9-]{1,60}$/.test(album)))) return say({ state: "failed" }, 400);
  try {
    return say(await db<FaceAnswer>("find_face", { p_token_hash: hashToken(token), p_face: face, p_slug: album }));
  } catch (error) {
    console.error("A face search failed", error);
    return say({ state: "failed" }, 500);
  }
}
