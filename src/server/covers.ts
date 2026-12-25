/**
 * Public album covers, streamed from the club's Google Drive.
 *
 * DRIVE_COVERS is a JSON object of album id to Drive file id, set on the server:
 *   {"ignite-2026-day-1":"<file id>"}
 * Only photographs the club has chosen as covers belong in it: anyone can see
 * them. The ids stay on the server, and visitors only ever see /covers/<album>.
 */
export const widths = [640, 1600] as const;
const fileId = /^[\w-]{20,80}$/;
const album = /^[a-z0-9-]{1,60}$/;

export function parseCovers(raw: string | undefined): Map<string, string> {
  if (!raw?.trim()) return new Map();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("DRIVE_COVERS is not valid JSON");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("DRIVE_COVERS must be an object of album to file id");
  return new Map(
    Object.entries(data).map(([name, id]) => {
      if (!album.test(name) || typeof id !== "string" || !fileId.test(id)) throw new Error(`DRIVE_COVERS has a bad entry for "${name}"`);
      return [name, id];
    }),
  );
}

export const covers = () => parseCovers(process.env.DRIVE_COVERS);

/**
 * Fetches one cover from Drive. This reads files that are open to anyone with
 * the link, as the club's are today. When the folders are closed for launch it
 * has to sign in with the service account instead.
 */
export async function fetchCover(id: string, width: (typeof widths)[number], get: typeof fetch = fetch): Promise<Response | null> {
  const answer = await get(`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  // A closed or missing file answers with a sign-in page, not an error.
  const type = answer.headers.get("content-type") ?? "";
  return answer.ok && /^image\/(jpeg|png|webp)$/.test(type) ? answer : null;
}
