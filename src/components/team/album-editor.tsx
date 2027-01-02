"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import type { Note } from "@/app/team/actions";
import { markPhoto, publish, readPhotos, saveAlbum } from "@/app/team/albums/actions";
import { categories } from "@/features/gallery/album";
import type { TeamAlbum } from "@/server/team";
import { FaceDesk } from "./face-desk";
import { Said } from "./said";

const page = 60;

export function AlbumEditor({ album, from }: { album: TeamAlbum; from: number }) {
  const [saved, save, saving] = useActionState(saveAlbum.bind(null, album.slug), null);
  const [note, setNote] = useState<{ at: "site" | "photos"; note: Note }>({ at: "site", note: null });
  const [doing, setDoing] = useState("");
  const [busy, start] = useTransition();
  const run = (name: string, at: "site" | "photos", work: () => Promise<Note>) => {
    setDoing(name);
    setNote({ at, note: null });
    start(async () => setNote({ at, note: await work() }));
  };
  const last = Math.min(from + page, album.photoCount);

  return (
    <>
      <Link href="/team/albums" className="event-back">All albums</Link>
      <h1>{album.title}</h1>
      <p>
        {album.published ? "On the site for everyone to find." : "Hidden from visitors."}{" "}
        {album.published && <Link href={`/events/${album.slug}`}>See it</Link>}
      </p>
      <div className="gate-actions">
        <button className="button is-plain" disabled={busy || !album.folder} onClick={() => run("read", "site", () => readPhotos(album.slug))}>
          {busy && doing === "read" ? "Reading Drive" : "Read photos from Drive"}
        </button>
        <button className="button" disabled={busy || (!album.published && !album.photoCount)} onClick={() => run("publish", "site", () => publish(album.slug, !album.published))}>
          {album.published ? "Hide it" : "Publish"}
        </button>
      </div>
      <Said note={note.at === "site" ? note.note : null} />

      {/* Keyed so that the fields follow what was saved. */}
      <form
        action={save}
        // React empties a form after its action, which would lose the words when something needs fixing.
        onSubmit={(event) => {
          event.preventDefault();
          const typed = new FormData(event.currentTarget);
          startTransition(() => save(typed));
        }}
        key={JSON.stringify([album.title, album.category, album.year, album.date, album.dateNote, album.summary, album.folder])}
      >
        <h2>Details</h2>
        <label>Name<input name="title" defaultValue={album.title} maxLength={120} required /></label>
        <label>Kind of event
          <select name="category" defaultValue={album.category ?? ""}>
            <option value="">Not set</option>
            {Object.entries(categories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>Academic year<input name="year" defaultValue={album.year ?? ""} placeholder="2026-27" maxLength={7} /></label>
        <label>Date<input name="date" type="date" defaultValue={album.date ?? ""} /></label>
        <label>Rough date, if you don&rsquo;t know the day<input name="dateNote" defaultValue={album.dateNote ?? ""} placeholder="12 March" maxLength={40} /></label>
        <label>Description<textarea name="summary" defaultValue={album.summary ?? ""} rows={4} maxLength={600} /></label>
        <label>Drive folder link
          <input name="folder" placeholder={album.folder ? "Connected. Paste a link only to change it." : "https://drive.google.com/drive/folders/\u2026"} autoComplete="off" spellCheck={false} />
        </label>
        {album.folder && <p className="desk-small">A different folder clears the photos, cover and previews, and hides the album until you publish it again.</p>}
        <button className="button" disabled={saving}>{saving ? "Saving" : "Save details"}</button>
        <Said note={saved} />
      </form>

      {album.photoCount > 0 && <FaceDesk slug={album.slug} />}

      {album.photoCount > 0 && (
        <section aria-labelledby="public-photos">
          <h2 id="public-photos">What everyone can see</h2>
          <p>Pick one cover and a few previews. Everything else stays locked. Ask the people in a photo before you make it public.</p>
          <Said note={note.at === "photos" ? note.note : null} />
          <ul className="desk-photos">
            {album.photos.map((p, i) => {
              const name = `photo ${from + i + 1}`;
              const mark = (which: "cover" | "preview") => (
                <button type="button" aria-pressed={p[which]} aria-label={`${which === "cover" ? "Cover" : "Preview"}, ${name}`} disabled={busy} onClick={() => run(which, "photos", () => markPhoto(album.slug, p.id, which, !p[which]))}>
                  {which === "cover" ? "Cover" : "Preview"}
                </button>
              );
              return (
                <li key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/team/photos/${p.id}?w=640`} alt={`Photo ${from + i + 1}`} width={640} height={480} loading="lazy" decoding="async" />
                  <div>{mark("cover")}{mark("preview")}</div>
                </li>
              );
            })}
          </ul>
          <nav className="desk-pages" aria-label="Photos">
            {from > 0 ? <Link href={`?from=${Math.max(0, from - page)}`} scroll={false}>Earlier</Link> : <span />}
            <span>{from + 1} to {last} of {album.photoCount.toLocaleString("en-IN")}</span>
            {last < album.photoCount ? <Link href={`?from=${from + page}`} scroll={false}>Later</Link> : <span />}
          </nav>
        </section>
      )}
    </>
  );
}
