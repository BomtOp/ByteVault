/** Sizes the site offers, in pixels wide. */
export const widths = [640, 1600] as const;
export type Width = (typeof widths)[number];
export const readWidth = (request: Request) => widths.find((w) => w === Number(new URL(request.url).searchParams.get("w")));

/**
 * Fetches one picture from Drive. This reads files that are open to anyone with
 * the link, as the club's are today. When the folders are closed for launch it
 * has to sign in with a service account instead.
 */
export async function fetchPicture(id: string, width: Width, get: typeof fetch = fetch): Promise<Response | null> {
  const answer = await get(`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  // A closed or missing file answers with a sign-in page, not an error.
  const type = answer.headers.get("content-type") ?? "";
  return answer.ok && /^image\/(jpeg|png|webp)$/.test(type) ? answer : null;
}
