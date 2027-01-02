"use server";

import { isDescription } from "@/features/faces/face";
import { asTeam } from "@/server/team";

/** Photographs whose faces haven't been read. The database checks the team session. */
export async function unreadFaces(slug: string): Promise<{ left: number; ids: string[] } | null> {
  return typeof slug === "string" ? asTeam("unread_faces", { p_slug: slug }) : null;
}

export async function storeFaces(id: string, faces: number[][]): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/.test(id) || !Array.isArray(faces) || faces.length > 200 || !faces.every(isDescription)) return false;
  return (await asTeam<boolean>("store_faces", { p_id: id, p_faces: faces })) ?? false;
}
