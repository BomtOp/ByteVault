"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { addressFor } from "@/features/gallery/details";
import { pictureName, readChapters, storable } from "@/features/issues/issue";
import { widths } from "@/server/drive";
import { deleteFolder, namesIn, uploadAddress } from "@/server/storage";
import { asTeam } from "@/server/team";
import type { Note } from "../actions";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const bad = (text: string): Note => ({ good: false, text });
const good = (text: string): Note => ({ good: true, text });
const signedOut = bad("Your sign-in has ended. Open the team page and sign in again.");
const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id);

function refresh() {
  updateTag("issues");
  for (const path of ["/", "/newsletter", "/team/newsletter"]) revalidatePath(path, path === "/" ? undefined : "layout");
}

async function trying(work: () => Promise<Note>): Promise<Note> {
  try {
    const note = await work();
    if (note?.good) refresh();
    return note;
  } catch (error) {
    console.error("A newsletter change failed", error);
    return bad("That didn\u2019t go through. Try again in a moment.");
  }
}

export async function createIssue(_: Note, form: FormData): Promise<Note> {
  const [name, label] = [field(form, "name"), field(form, "label")];
  const slug = addressFor(`${name} ${label}`);
  if (!name || name.length > 60 || !label || label.length > 60 || !slug) return bad("Give the issue a name and a date, each up to 60 letters.");
  let made = false;
  const note = await trying(async () => {
    const result = await asTeam<"saved" | "taken" | "forbidden">("create_issue", { p_slug: slug, p_name: name, p_label: label });
    if (result === "taken") return bad("There\u2019s already an issue with that name and date.");
    made = result === "saved";
    return made ? null : signedOut;
  });
  if (made) redirect(`/team/newsletter/${slug}`);
  return note;
}

export async function saveIssue(slug: string, _: Note, form: FormData): Promise<Note> {
  const [name, edition, label, summary] = ["name", "edition", "label", "summary"].map((n) => field(form, n)) as [string, string, string, string];
  if (!name || [name, edition, label].some((t) => t.length > 60)) return bad("Give the issue a name. Keep the name, edition and date under 60 letters each.");
  if (summary.length > 400) return bad("Keep the description under 400 letters.");
  const chapters = readChapters(String(form.get("chapters") ?? ""));
  if (typeof chapters === "string") return bad(chapters);
  return trying(async () => {
    const result = await asTeam<"saved" | "missing" | "forbidden">("save_issue", { p_slug: slug, p_name: name, p_edition: edition || null, p_label: label || null, p_summary: summary || null, p_chapters: chapters });
    return result === "saved" ? good("Saved.") : result === "missing" ? bad("This issue is gone.") : signedOut;
  });
}

/** Opens a new upload. Nothing on the site changes until finishUpload. */
export async function startUpload(slug: string, width: number, height: number, pages: { title: string; text: string }[]): Promise<string | null> {
  const size = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 10_000;
  if (!size(width) || !size(height) || !Array.isArray(pages) || !pages.length || pages.length > 400) return null;
  const clean = pages.map((p) => ({ title: storable(String(p.title), 80), text: storable(String(p.text), 8000) }));
  return asTeam<string>("start_issue_files", { p_slug: slug, p_width: width, p_height: height, p_pages: clean });
}

/** Where the browser may send each of these pages' pictures. */
export async function uploadAddresses(slug: string, file: string, pages: number[]): Promise<Record<string, string> | null> {
  if (!isId(file) || !Array.isArray(pages) || pages.length > 10) return null;
  const count = await asTeam<number>("issue_files_pages", { p_slug: slug, p_file: file });
  if (!count || !pages.every((p) => Number.isInteger(p) && p >= 1 && p <= count)) return null;
  const names = pages.flatMap((p) => widths.map((w) => pictureName(p, w)));
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await uploadAddress(`${file}/${name}`)])));
}

/** Puts an upload on the site in one step: a new one, or the one before it. Checks first that every picture is there. */
export async function usePages(slug: string, file: string): Promise<Note> {
  return trying(async () => {
    const count = isId(file) ? await asTeam<number>("issue_files_pages", { p_slug: slug, p_file: file }) : null;
    if (!count) return signedOut;
    const there = new Set(await namesIn(file));
    for (let p = 1; p <= count; p++) if (!widths.every((w) => there.has(pictureName(p, w)))) return bad(`Page ${p} didn\u2019t arrive, so nothing was changed. Upload the PDF again.`);
    const old = await asTeam<string[]>("use_issue_files", { p_slug: slug, p_file: file });
    if (!old) return signedOut;
    // Left-over pictures only take up room, so failing to delete them isn't a failed change.
    await Promise.all(old.map((id) => deleteFolder(id).catch((error) => console.error("Could not delete an old upload", error))));
    return good(`These ${count} pages are in place.`);
  });
}

export async function publishIssue(slug: string, on: boolean): Promise<Note> {
  return trying(async () => {
    const result = await asTeam<"saved" | "missing" | "empty" | "forbidden">("publish_issue", { p_slug: slug, p_on: on === true });
    if (result === "empty") return bad("Upload its PDF first.");
    if (result !== "saved") return result === "missing" ? bad("This issue is gone.") : signedOut;
    return good(on ? "Published. Everyone can read it." : "Hidden. Visitors can\u2019t see it any more.");
  });
}
