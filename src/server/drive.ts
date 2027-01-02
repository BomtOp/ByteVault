import { createSign } from "node:crypto";

/** Sizes the site offers, in pixels wide. */
export const widths = [640, 1600] as const;
export type Width = (typeof widths)[number];
export const readWidth = (request: Request) => widths.find((w) => w === Number(new URL(request.url).searchParams.get("w")));

type Get = typeof fetch;
export type Account = { email: string; key: string };

/** The service account the club shares its closed folders with, from the key file Google gives out. Null when it isn't set. */
export function readAccount(raw = process.env.GOOGLE_SERVICE_ACCOUNT): Account | null {
  if (!raw?.trim()) return null;
  try {
    const { client_email: email, private_key: key } = JSON.parse(raw) as Record<string, unknown>;
    if (typeof email === "string" && typeof key === "string" && email.includes("@") && key.includes("PRIVATE KEY")) return { email, key };
  } catch {
    // Said below, without repeating any of the value.
  }
  throw new Error("GOOGLE_SERVICE_ACCOUNT must be the whole JSON key file of a Google service account");
}

const patience = (ms = 8000) => ({ signal: AbortSignal.timeout(ms), cache: "no-store" as const });
const asBase64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Google's token for the account lasts an hour. It may only read. */
let held: { email: string; token: string; until: number } | null = null;
async function tokenFor({ email, key }: Account, get: Get): Promise<string> {
  if (held?.email === email && held.until > Date.now()) return held.token;
  const now = Math.floor(Date.now() / 1000);
  const claim = `${asBase64({ alg: "RS256", typ: "JWT" })}.${asBase64({ iss: email, scope: "https://www.googleapis.com/auth/drive.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const answer = await get("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${claim}.${createSign("RSA-SHA256").update(claim).sign(key, "base64url")}` }),
    ...patience(),
  });
  if (!answer.ok) throw new Error(`Google refused the service account with ${answer.status}`);
  const { access_token: token, expires_in: seconds } = (await answer.json()) as { access_token: string; expires_in: number };
  held = { email, token, until: Date.now() + (seconds - 300) * 1000 };
  return token;
}

/** Asks Drive as the account. Null when the account can't see the thing. */
async function ask<T>(account: Account, path: string, query: Record<string, string>, get: Get): Promise<T | null> {
  const url = new URL(`https://www.googleapis.com/drive/v3/files${path}`);
  url.search = new URLSearchParams({ supportsAllDrives: "true", ...query }).toString();
  const answer = await get(url, { headers: { Authorization: `Bearer ${await tokenFor(account, get)}` }, ...patience(20_000) });
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`Drive answered ${answer.status}`);
  return (await answer.json()) as T;
}

/** A closed file or a missing one answers with a sign-in page, not an error. */
const picture = (answer: Response) => (answer.ok && /^image\/(jpeg|png|webp)$/.test(answer.headers.get("content-type") ?? "") ? answer : null);

/** Drive drops the odd request when a page asks for many at once, so a busy answer or a lost one gets a second try. */
async function openPicture(id: string, width: Width, get: Get) {
  const ask = () => get(`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`, patience());
  const first = await ask().catch(() => null);
  if (first && first.status < 500 && first.status !== 429) return picture(first);
  await new Promise((done) => setTimeout(done, 400));
  return picture(await ask());
}

/** Drive's picture addresses last some hours, so one is kept for half an hour instead of being asked for with every photo. */
const addresses = new Map<string, { at: string; until: number }>();
async function closedPicture(account: Account, id: string, width: Width, get: Get): Promise<Response | null> {
  let known = addresses.get(id);
  if (!known || known.until < Date.now()) {
    const at = (await ask<{ thumbnailLink?: string }>(account, `/${encodeURIComponent(id)}`, { fields: "thumbnailLink" }, get))?.thumbnailLink;
    // The account's token goes along with the request, so only to Google.
    if (!at || !/^https:\/\/([\w-]+\.)*googleusercontent\.com\//.test(at)) return null;
    known = { at: at.replace(/=s\d+$/, ""), until: Date.now() + 30 * 60_000 };
    if (addresses.size > 5000) addresses.clear();
    addresses.set(id, known);
  }
  const answer = picture(await get(`${known.at}=w${width}`, { headers: { Authorization: `Bearer ${await tokenFor(account, get)}` }, ...patience() }));
  if (!answer) addresses.delete(id);
  return answer;
}

/** Fetches one picture: as the service account when there is one, otherwise the way anyone with the link could. */
export async function fetchPicture(id: string, width: Width, get: Get = fetch, account = readAccount()): Promise<Response | null> {
  // A folder that hasn't been shared with the account yet still works while it is open.
  return (account && (await closedPicture(account, id, width, get).catch(() => null))) || openPicture(id, width, get);
}

/**
 * The photograph as it came off the camera. An open file is fetched from Google by the visitor's own browser, because
 * originals are large; a closed one comes through here. Only for people who have unlocked.
 */
export async function fetchOriginal(id: string, get: Get = fetch, account = readAccount()): Promise<Response | string | null> {
  if (account) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`;
    const answer = await get(url, { headers: { Authorization: `Bearer ${await tokenFor(account, get)}` }, ...patience(50_000) }).catch(() => null);
    if (answer?.ok && answer.headers.get("content-type")?.startsWith("image/")) return answer;
  }
  return (await openPicture(id, 640, get)) ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}` : null;
}

const isPhoto = (name: string) => /\.(jpe?g|png|heic)$/i.test(name);
const byName = new Intl.Collator("en", { numeric: true });
type File = { id: string; name: string; isFolder?: boolean };
type Entry = { id: string; name: string; mimeType?: string };
const inOrder = (files: File[]) => files.filter((f) => !f.isFolder && isPhoto(f.name)).sort((a, b) => byName.compare(a.name, b.name) || (a.id < b.id ? -1 : 1)).map((f) => f.id);

/** An album spread over more folders than this is more likely the wrong folder. */
const mostFolders = 50;

/** What anyone with the folder's link would see. Null when the folder is closed. */
async function openFolder(folder: string, get: Get): Promise<File[] | null> {
  const answer = await get(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folder)}`, patience(25_000));
  if (answer.status >= 500 || answer.status === 429) throw new Error(`Drive answered ${answer.status}`);
  const page = answer.ok ? await answer.text() : "";
  if (!page.includes("flip-entries")) return null;
  return page.split('id="entry-').slice(1).map((piece) => ({ id: /^[\w-]+/.exec(piece)?.[0] ?? "", name: /flip-entry-title">([^<]*)</.exec(piece)?.[1] ?? "", isFolder: /href="([^"]*)"/.exec(piece)?.[1]?.includes("/folders/") ?? false }));
}

async function closedFolder(account: Account, folder: string, get: Get): Promise<File[] | null> {
  if (!(await ask(account, `/${encodeURIComponent(folder)}`, { fields: "id" }, get))) return null;
  const files: File[] = [];
  let page = "";
  do {
    const part = await ask<{ files: Entry[]; nextPageToken?: string; incompleteSearch?: boolean }>(
      account,
      "",
      { q: `'${folder}' in parents and trashed = false`, fields: "nextPageToken,incompleteSearch,files(id,name,mimeType)", pageSize: "1000", includeItemsFromAllDrives: "true", ...(page && { pageToken: page }) },
      get,
    );
    // Half a list would look like deleted photos.
    if (!part || part.incompleteSearch) throw new Error("Drive gave an incomplete list");
    files.push(...part.files.map(({ id, name, mimeType }) => ({ id, name, isFolder: mimeType === "application/vnd.google-apps.folder" })));
    page = part.nextPageToken ?? "";
  } while (page);
  return files;
}

/** Whether anyone with a link could see a folder, or a photo in it, without the site. */
export async function isOpen(folder: string, photo: string | undefined, get: Get = fetch) {
  return (await openFolder(folder, get)) !== null || (photo !== undefined && (await openPicture(photo, 640, get)) !== null);
}

/**
 * The photos in a folder and its sub-folders: the folder's own first, by name, then each sub-folder's.
 * Null when neither the account nor the public can see the folder. Raw files and videos are left out,
 * and so is a sub-folder nobody but its owner can open.
 */
export async function readFolder(folder: string, get: Get = fetch, account = readAccount()): Promise<string[] | null> {
  if (!/^[\w-]{20,80}$/.test(folder)) return null;
  const photos = new Set<string>();
  const folders = new Set([folder]);
  // A set hands out what is added while it is being walked, so sub-folders of sub-folders are read too.
  for (const one of folders) {
    const files = (account && (await closedFolder(account, one, get))) || (await openFolder(one, get));
    if (!files && one === folder) return null;
    for (const id of inOrder(files ?? [])) photos.add(id);
    for (const sub of (files ?? []).filter((f) => f.isFolder).sort((a, b) => byName.compare(a.name, b.name))) folders.add(sub.id);
    // Half a list would look like deleted photos.
    if (folders.size > mostFolders) throw new Error("That folder has too many sub-folders");
  }
  return [...photos];
}

/** Finds the folder's id in a pasted link. */
export const folderIn = (text: string) => /^(?:https:\/\/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?folders\/|open\?id=))?([\w-]{20,80})(?:[?&#/].*)?$/.exec(text.trim())?.[1] ?? null;
