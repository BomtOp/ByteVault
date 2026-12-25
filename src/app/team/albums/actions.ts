"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { categories } from "@/features/gallery/album";
import { addressFor, validDate, validYear } from "@/features/gallery/details";
import { folderIn, isOpen, readAccount, readFolder } from "@/server/drive";
import { asTeam } from "@/server/team";
import type { Note } from "../actions";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const bad = (text: string): Note => ({ good: false, text });
const good = (text: string): Note => ({ good: true, text });
const signedOut = bad("Your sign-in has ended. Open the team page and sign in again.");

/** Shows the change to visitors and on the page it was made from. */
function refresh(slug: string) {
  updateTag("albums");
  for (const path of ["/", "/archive", `/events/${slug}`, "/team/albums", `/team/albums/${slug}`]) revalidatePath(path);
}

/** Runs one change. A failure is logged here and told in plain words there. */
async function trying(work: () => Promise<Note>): Promise<Note> {
  try {
    return await work();
  } catch (error) {
    console.error("An album change failed", error);
    return bad("That didn\u2019t go through. Try again in a moment.");
  }
}

export async function createAlbum(_: Note, form: FormData): Promise<Note> {
  const title = field(form, "title");
  const slug = addressFor(title);
  if (!title || title.length > 120 || !slug) return bad("Give the album a name of up to 120 letters.");
  let made = false;
  const note = await trying(async () => {
    const result = await asTeam<"saved" | "taken" | "forbidden">("create_album", { p_slug: slug, p_title: title });
    if (result === "taken") return bad("There\u2019s already an album with that address. Add a year or a day to the name.");
    made = result === "saved";
    return made ? null : signedOut;
  });
  if (made) redirect(`/team/albums/${slug}`);
  return note;
}

export async function saveAlbum(slug: string, _: Note, form: FormData): Promise<Note> {
  const [title, category, year, date, dateNote, summary, link] = ["title", "category", "year", "date", "dateNote", "summary", "folder"].map((n) => field(form, n)) as [string, string, string, string, string, string, string];
  if (!title || title.length > 120) return bad("Give the album a name of up to 120 letters.");
  if (category && !(category in categories)) return bad("Pick a kind of event from the list.");
  if (year && !validYear(year)) return bad("Write the academic year like 2026-27.");
  if (date && !validDate(date)) return bad("That date doesn\u2019t exist.");
  if (dateNote.length > 40) return bad("Keep the rough date under 40 letters.");
  if (summary.length > 600) return bad("Keep the description under 600 letters.");
  const folder = link ? folderIn(link) : null;
  if (link && !folder) return bad("That isn\u2019t a Drive folder link. In Drive, open the folder and copy the address.");
  const note = await trying(async () => {
    const result = await asTeam<"saved" | "moved" | "missing" | "forbidden">("save_album", {
      p_slug: slug, p_title: title, p_category: category || null, p_year: year || null, p_date: date || null, p_date_note: dateNote || null, p_summary: summary || null, p_folder: folder,
    });
    if (result === "moved") return good("Saved, with a new folder. Now read its photos.");
    if (result === "saved") return good("Saved.");
    return result === "missing" ? bad("This album is gone.") : signedOut;
  });
  if (note?.good) refresh(slug);
  return note;
}

export async function readPhotos(slug: string): Promise<Note> {
  const note = await trying(async () => {
    const folder = await asTeam<string>("team_folder", { p_slug: slug });
    if (!folder) return bad("Connect a Drive folder first, then save.");
    const account = readAccount();
    const files = await readFolder(folder, fetch, account);
    if (!files) return bad(account ? `The site can\u2019t open that folder. Share it with ${account.email} as a viewer.` : "The site can\u2019t open that folder. Private access isn\u2019t set up yet, so it only reads folders that are open to anyone with the link.");
    if (!files.length) return bad("There are no photos directly in that folder. Photos inside sub-folders aren\u2019t read. Nothing was changed.");
    const done = await asTeam<{ total: number; added: number; removed: number }>("store_photos", { p_slug: slug, p_folder: folder, p_files: files });
    if (!done) return bad("The folder changed while it was being read. Try again.");
    return good(`${done.total.toLocaleString("en-IN")} photos in the album: ${done.added} new, ${done.removed} removed.`);
  });
  if (note?.good) refresh(slug);
  return note;
}

/** With private access set up, an album whose folder is still open can't be published: the lock would mean nothing. */
export async function publish(slug: string, on: boolean): Promise<Note> {
  const note = await trying(async () => {
    let open = false;
    if (on) {
      const [folder, album] = await Promise.all([asTeam<string>("team_folder", { p_slug: slug }), asTeam<{ photos: { id: string }[] }>("team_album", { p_slug: slug, p_from: 0 })]);
      const photo = album?.photos[0] && (await asTeam<string>("team_photo_source", { p_id: album.photos[0].id }));
      open = folder !== null && (await isOpen(folder, photo ?? undefined));
      if (open && readAccount()) return bad("This folder is still open to anyone with its link. In Drive, set General access to Restricted, then publish.");
    }
    const result = await asTeam<"saved" | "missing" | "empty" | "forbidden">("publish_album", { p_slug: slug, p_on: on });
    if (result === "empty") return bad("Read some photos first.");
    if (result !== "saved") return result === "missing" ? bad("This album is gone.") : signedOut;
    if (!on) return good("Hidden. Visitors can\u2019t see it any more.");
    return good(open ? "Published. Anyone with the Drive link can still see the folder without unlocking." : "Published.");
  });
  if (note?.good) refresh(slug);
  return note;
}

export async function markPhoto(slug: string, id: string, mark: "cover" | "preview", on: boolean): Promise<Note> {
  const note = await trying(async () => {
    if (!/^[0-9a-f-]{36}$/.test(id) || !["cover", "preview"].includes(mark)) return bad("That photo is gone.");
    if (!(await asTeam<boolean>("mark_photo", { p_id: id, p_mark: mark, p_on: on === true }))) return signedOut;
    if (on) return good(mark === "cover" ? "That\u2019s the cover now. Everyone can see it." : "Everyone can see that photo now.");
    return good(mark === "cover" ? "Cover removed. Copies may linger for up to an hour." : "Locked again. Copies may linger for up to an hour.");
  });
  if (note?.good) refresh(slug);
  return note;
}
