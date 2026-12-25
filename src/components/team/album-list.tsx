"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createAlbum } from "@/app/team/albums/actions";
import type { TeamAlbumRow } from "@/server/team";
import { Said } from "./said";

const count = (n: number, one: string) => `${n.toLocaleString("en-IN")} ${one}${n === 1 ? "" : "s"}`;

export function AlbumList({ albums }: { albums: TeamAlbumRow[] }) {
  const [note, send, busy] = useActionState(createAlbum, null);
  return (
    <>
      <h1>Albums</h1>
      <form action={send} className="desk-new">
        <label>New album<input name="title" maxLength={120} placeholder="Name of the event" autoComplete="off" required /></label>
        <button className="button" disabled={busy}>{busy ? "Adding" : "Add"}</button>
      </form>
      <Said note={note} />
      <ul className="desk-list">
        {albums.map((a) => (
          <li key={a.slug}>
            <Link href={`/team/albums/${a.slug}`}>
              <strong>{a.title}</strong>
              <span>
                {a.published ? "On the site" : "Hidden"}, {a.photoCount ? count(a.photoCount, "photo") : a.folder ? "photos not read yet" : "no folder yet"}
                {a.photoCount > 0 && `, ${a.cover ? "has a cover" : "no cover"}, ${count(a.previewCount, "preview")}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
