import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { listedAlbums } from "@/content/albums";
import { covers } from "@/server/covers";
import { databaseReady, db } from "@/server/db";
import { hashToken } from "@/server/secrets";
import type { Album, PhotoPage } from "./album";

const stored = unstable_cache(() => db<Album[]>("list_albums"), ["albums"], { revalidate: 60, tags: ["albums"] });

/** Every published album, newest first. */
export const getAlbums = cache(async (): Promise<Album[]> => {
  if (databaseReady()) return stored();
  const chosen = covers();
  return listedAlbums.map((album) => ({ ...album, cover: chosen.has(album.slug) }));
});

/** Sixty photos this visitor may see: from the previews, or from the whole album with a live session. */
export async function getPhotos(slug: string, token: string | undefined, from = 0): Promise<PhotoPage> {
  if (!databaseReady()) return { total: 0, photos: [] };
  return db<PhotoPage>("album_photos", { p_slug: slug, p_token_hash: token ? hashToken(token) : null, p_from: from });
}

/** The album's own Drive folder, only for a live session. The page still opens without it. */
export async function getFolderLink(slug: string, token: string | undefined): Promise<string | null> {
  if (!token || !databaseReady()) return null;
  const folder = await db<string | null>("album_folder", { p_slug: slug, p_token_hash: hashToken(token) }).catch(() => null);
  return folder && `https://drive.google.com/drive/folders/${folder}`;
}
