import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { listedAlbums } from "@/content/albums";
import { covers } from "@/server/covers";
import { databaseReady, db } from "@/server/db";
import { hashToken } from "@/server/secrets";
import type { Album, PhotoPage } from "./album";

const stored = unstable_cache(() => db<Album[]>("list_albums"), ["albums"], { revalidate: 60 });

/** Every published album, newest first. */
export const getAlbums = cache(async (): Promise<Album[]> => {
  const chosen = covers();
  const albums = databaseReady() ? await stored() : listedAlbums;
  return albums.map((album) => ({ ...album, cover: chosen.has(album.slug) || ("cover" in album && album.cover === true) }));
});

/** Sixty photos this visitor may see: from the previews, or from the whole album with a live session. */
export async function getPhotos(slug: string, token: string | undefined, from = 0): Promise<PhotoPage> {
  if (!databaseReady()) return { total: 0, photos: [] };
  return db<PhotoPage>("album_photos", { p_slug: slug, p_token_hash: token ? hashToken(token) : null, p_from: from });
}
