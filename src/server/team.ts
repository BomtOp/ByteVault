import "server-only";
import type { Category } from "@/features/gallery/album";
import { databaseReady, db } from "./db";
import { hashToken } from "./secrets";
import { readCookie } from "./session";

export type TeamAlbumRow = { slug: string; title: string; published: boolean; folder: boolean; cover: boolean; photoCount: number; previewCount: number };
export type TeamPhoto = { id: string; preview: boolean; cover: boolean };
export type TeamAlbum = {
  slug: string;
  title: string;
  category: Category | null;
  year: string | null;
  date: string | null;
  dateNote: string | null;
  summary: string | null;
  published: boolean;
  /** Whether a Drive folder is connected. Its address stays on the server. */
  folder: boolean;
  cover: boolean;
  photoCount: number;
  photos: TeamPhoto[];
};

/** Calls a team function as whoever is signed in. The database checks the session again every time. */
export async function asTeam<T>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  const token = databaseReady() && (await readCookie("team"));
  return token ? db<T>(name, { p_token_hash: hashToken(token), ...args }) : null;
}
