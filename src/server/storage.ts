import "server-only";

/** The private bucket with the newsletter's page pictures. Only the server can read it. */
const bucket = "newsletter";

async function ask(path: string, init: RequestInit = {}): Promise<Response> {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) throw new Error("The database is not set up: SUPABASE_URL and SUPABASE_SECRET_KEY are both needed");
  return fetch(new URL(`/storage/v1/object/${path}`, url), {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

/** An address the browser can send one picture to, straight into the bucket. It works for two hours, for that one picture. */
export async function uploadAddress(path: string): Promise<string> {
  const answer = await ask(`upload/sign/${bucket}/${path}`, { method: "POST", body: "{}" });
  if (!answer.ok) throw new Error(`Storage answered ${answer.status} when asked for an upload address`);
  return new URL(`/storage/v1${((await answer.json()) as { url: string }).url}`, process.env.SUPABASE_URL).href;
}

export async function namesIn(folder: string): Promise<string[]> {
  const answer = await ask(`list/${bucket}`, { method: "POST", body: JSON.stringify({ prefix: folder, limit: 1000 }) });
  if (!answer.ok) throw new Error(`Storage answered ${answer.status} when asked for a list`);
  return ((await answer.json()) as { name: string }[]).map((f) => f.name);
}

export async function openPicture(path: string): Promise<Response | null> {
  const answer = await ask(`authenticated/${bucket}/${path}`);
  return answer.ok && /^image\/(webp|jpeg)$/.test(answer.headers.get("content-type") ?? "") ? answer : null;
}

export async function deleteFolder(folder: string): Promise<void> {
  const names = await namesIn(folder);
  if (names.length) await ask(bucket, { method: "DELETE", body: JSON.stringify({ prefixes: names.map((n) => `${folder}/${n}`) }) });
}
