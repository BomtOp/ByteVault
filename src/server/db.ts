/**
 * The site's only way into its database: named functions, called with the
 * server's secret key. See supabase/migrations for what each one does.
 */
export type Db = <T>(name: string, args?: Record<string, unknown>) => Promise<T>;

export const databaseReady = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

export const db: Db = async <T>(name: string, args: Record<string, unknown> = {}) => {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  if (!url || !key) throw new Error("The database is not set up: SUPABASE_URL and SUPABASE_SECRET_KEY are both needed");
  const answer = await fetch(new URL(`/rest/v1/rpc/${name}`, url), {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  // The reason stays in the server's log; arguments are left out because they hold hashes.
  if (!answer.ok) throw new Error(`Database function ${name} failed with ${answer.status}`);
  return (answer.status === 204 ? null : await answer.json()) as T;
};
