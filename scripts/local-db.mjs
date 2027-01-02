/**
 * A throwaway database for trying the site without Supabase. It runs the real
 * migrations in memory and answers the one kind of request the site makes.
 * Never used in production: it keeps nothing and trusts whoever has the key.
 *
 *   npm run db:local
 */
import { createServer } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

const migrations = new URL("../supabase/migrations/", import.meta.url);

export async function openDatabase() {
  const pg = new PGlite({ extensions: { vector } });
  await pg.exec("create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to service_role, anon, authenticated;");
  for (const file of (await readdir(migrations)).sort()) await pg.exec(await readFile(new URL(file, migrations), "utf8"));
  /** Calls a function the way the site does: by name, as service_role. */
  const call = (name, args = {}, role = "service_role") => {
    if (![name, ...Object.keys(args)].every((n) => /^[a-z_]+$/.test(n))) throw new Error("Bad name");
    const keys = Object.keys(args);
    return pg.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      const { rows } = await tx.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as out`, Object.values(args));
      const out = rows[0]?.out;
      return out === "" ? null : (out ?? null);
    });
  };
  return { pg, call };
}

export async function serveDatabase(port, key, setUp) {
  const { pg, call } = await openDatabase();
  /** Stands in for the private storage bucket: path to picture. */
  const files = new Map();
  await setUp?.(pg, files);
  const users = new Map([["admin@example.com", ["admin-password", "00000000-0000-4000-8000-000000000001"]], ["member@example.com", ["member-password", "00000000-0000-4000-8000-000000000002"]]]);
  const server = createServer(async (req, res) => {
    const send = (status, body) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    try {
      const parts = [];
      // The browser sends pictures here itself, with a signed address instead of the key.
      const sent = /^\/storage\/v1\/object\/upload\/sign\/newsletter\/([\w/-]+)\?token=local$/.exec(req.url ?? "")?.[1];
      if (sent && req.method !== "POST") {
        res.setHeader("Access-Control-Allow-Origin", "*").setHeader("Access-Control-Allow-Headers", "*").setHeader("Access-Control-Allow-Methods", "PUT");
        for await (const part of req) parts.push(part);
        if (req.method === "PUT") files.set(sent, { type: req.headers["content-type"], body: Buffer.concat(parts) });
        return send(200, {});
      }
      if (req.headers.apikey !== key) return send(401, {});
      for await (const part of req) parts.push(part);
      const raw = Buffer.concat(parts).toString();
      const [, does, path] = /^\/storage\/v1\/object\/(?:(upload\/sign|list|authenticated)\/)?newsletter\/?(.*)$/.exec(req.url ?? "") ?? [];
      if (does === "authenticated") {
        const file = files.get(path);
        return file ? res.writeHead(200, { "Content-Type": file.type }).end(file.body) : send(400, {});
      }
      const body = JSON.parse(raw || "{}");
      if (does === "upload/sign") return send(200, { url: `/object/upload/sign/newsletter/${path}?token=local` });
      if (does === "list") return send(200, [...files.keys()].filter((f) => f.startsWith(`${body.prefix}/`)).map((f) => ({ name: f.slice(body.prefix.length + 1) })));
      if (path === "" && req.method === "DELETE") return send(200, body.prefixes.filter((f) => files.delete(f)));
      if (req.url === "/auth/v1/token?grant_type=password") {
        const [password, id] = users.get(body.email) ?? [];
        return password && password === body.password ? send(200, { user: { id } }) : send(400, {});
      }
      // Tests only: moves time along or changes data.
      if (req.url === "/test/sql") return send(200, (await pg.query(body.sql, body.args)).rows);
      const name = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(req.url ?? "")?.[1];
      return name ? send(200, await call(name, body)) : send(404, {});
    } catch (error) {
      console.error(error.message);
      send(500, {});
    }
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return server;
}

/** Made-up rows. The Drive ids are not real, so photos fail to load and only their places show. */
export async function addSamples(pg, files) {
  const fake = (n) => `sample-file-that-does-not-exist-${String(n).padStart(2, "0")}`;
  await pg.exec(`insert into archive.team values ('00000000-0000-4000-8000-000000000001', 'Sample admin', 'admin'), ('00000000-0000-4000-8000-000000000002', 'Sample member', 'member')`);
  const albums = [["celestia", "Celestia", "fests", null, "02"], ["ignite-2026-day-1", "Ignite, day 1", "fests", "2026-27", "07"], ["aws-event", "AWS Event", "workshops", "2026-27", "08"]];
  for (const [i, [slug, title, category, year, frame]] of albums.entries()) {
    const { rows } = await pg.query("insert into archive.albums (slug, title, category, academic_year, frame, position, published) values ($1,$2,$3,$4,$5,$6,true) returning id", [slug, title, category, year, frame, i]);
    for (let n = 0; n < (i ? 12 : 130); n++) await pg.query("insert into archive.photos (album_id, drive_id, position, preview) values ($1,$2,$3,$4)", [rows[0].id, fake(n), n, n < 3]);
  }
  await pg.exec("update archive.albums set drive_folder_id = 'sample-folder-that-does-not-exist' where slug = 'aws-event'");
  await pg.exec(`insert into archive.albums (slug, title, frame, position) values ('farewell', 'Farewell', '03', 9);
    insert into archive.photos (album_id, drive_id, position) select id, 'sample-hidden-file-that-is-not-real-' || n, n from archive.albums, generate_series(1, 70) n where slug = 'farewell'`);
  const pages = Array.from({ length: 40 }, (_, i) => ({ title: `Sample page ${i + 1}`, text: `Sample page ${i + 1} ${i === 11 ? "Asha Kiran won the sample prize" : ""}` }));
  const chapters = [{ page: 2, title: "Messages", note: "A few words first" }, { page: 4, title: "Staff corner", note: "" }, { page: 10, title: "Highlights", note: "" }, { page: 20, title: "Students", note: "" }, { page: 30, title: "Celebrations", note: "" }];
  const version = "00000000-0000-4000-8000-0000000000aa";
  await pg.query("insert into archive.issues (slug, name, edition, label, chapters, position) values ('sample-december-2026', 'Sample', 'The sample edition', 'December 2026', $1, 2)", [JSON.stringify(chapters)]);
  await pg.query("insert into archive.issue_files (id, issue_id, width, height, pages, ready) select $1, id, 1600, 2263, $2, true from archive.issues", [version, JSON.stringify(pages)]);
  await pg.query("update archive.issues set live = $1, published = true", [version]);
  const early = "00000000-0000-4000-8000-0000000000bb";
  await pg.exec("insert into archive.issues (slug, name, label, position) values ('sample-june-2026', 'Early', 'June 2026', 1)");
  await pg.query("insert into archive.issue_files (id, issue_id, width, height, pages, ready) select $1, id, 1600, 2263, $2, true from archive.issues where slug = 'sample-june-2026'", [early, JSON.stringify(pages.slice(0, 9))]);
  await pg.query("update archive.issues set live = $1, published = true where slug = 'sample-june-2026'", [early]);
  const body = await readFile(new URL("../public/crew/bit.webp", import.meta.url));
  for (const [i] of pages.entries()) for (const w of [640, 1600]) files?.set(`${version}/${i + 1}-${w}`, { type: "image/webp", body });
  for (let n = 1; n <= 9; n++) for (const w of [640, 1600]) files?.set(`${early}/${n}-${w}`, { type: "image/webp", body });
}

if (import.meta.main ?? process.argv[1] === new URL(import.meta.url).pathname) {
  const port = Number(process.env.PORT ?? 54321);
  await serveDatabase(port, "local-secret", addSamples);
  console.log(`Sample database on http://127.0.0.1:${port}. Put these in .env.local:\n\nSUPABASE_URL=http://127.0.0.1:${port}\nSUPABASE_SECRET_KEY=local-secret\nUNLOCK_SECRET=only-for-trying-things-out-on-this-computer\n\nSign in at /team with admin@example.com and admin-password.`);
}
