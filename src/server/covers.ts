/**
 * Public album covers for a site without a database. With one, the team picks covers at /team/albums.
 *
 * DRIVE_COVERS is a JSON object of album id to Drive file id, set on the server:
 *   {"ignite-2026-day-1":"<file id>"}
 * Only photographs the club has chosen as covers belong in it: anyone can see
 * them. The ids stay on the server, and visitors only ever see /covers/<album>.
 */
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
