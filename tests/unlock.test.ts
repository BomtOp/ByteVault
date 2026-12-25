import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { claim, readSession, receive, startUnlock, unlockState } from "@/features/unlock/unlock";
import type { Db } from "@/server/db";
import { instagram, messagesIn, type Instagram, type Profile } from "@/server/instagram";
import { findCode, hashShort, hashToken, newCode, signedByMeta } from "@/server/secrets";
import { openDatabase } from "../scripts/local-db.mjs";

process.env.UNLOCK_SECRET = "a-secret-that-is-only-for-tests-0000";
const { pg, call } = await openDatabase();
const db = call as Db;

/** Instagram, played by the test. Null means it can't answer. */
let who: Record<string, Profile | null>;
let replies: string[];
const ig: Instagram = {
  profile: async (sender) => who[sender] ?? null,
  reply: async (_sender, text) => void replies.push(text),
};
const follower = { username: "asha", follows: true };
const later = (sql: string) => pg.exec(`update archive.unlocks set ${sql}`);
const start = async () => (await startUnlock(db, "10.0.0.1", "instagram"))!;

beforeEach(async () => {
  who = { "1": follower };
  replies = [];
  await pg.exec("truncate archive.albums, archive.viewers, archive.unlocks, archive.team, archive.audit cascade");
});

async function unlock(sender = "1") {
  const { code, ticket } = await start();
  await receive(db, ig, { sender, text: `hi! ${code}` });
  return (await claim(db, ticket))!;
}

describe("unlocking through Instagram", () => {
  it("lets a follower in, once", async () => {
    const { code, ticket } = await start();
    expect(await unlockState(db, ig, ticket)).toBe("waiting");
    expect(await claim(db, ticket)).toBeNull();
    await receive(db, ig, { sender: "1", text: code });
    expect(await unlockState(db, ig, ticket)).toBe("approved");
    const token = await claim(db, ticket);
    expect(await readSession(db, ig, token!)).toMatchObject({ username: "asha" });
    expect(await claim(db, ticket)).toBeNull();
    expect(replies[0]).toContain("You're in");
  });

  it("holds back someone who doesn't follow, and notices when they do", async () => {
    who["1"] = { username: "asha", follows: false };
    const { code, ticket } = await start();
    await receive(db, ig, { sender: "1", text: code });
    expect(await unlockState(db, ig, ticket)).toBe("not_following");
    expect(await claim(db, ticket)).toBeNull();
    expect(replies[0]).toContain("Follow this account");
    who["1"] = follower;
    expect(await unlockState(db, ig, ticket)).toBe("not_following"); // too soon to ask again
    await later("last_check_at = now() - interval '9 seconds'");
    expect(await unlockState(db, ig, ticket)).toBe("approved");
  });

  it("waits when Instagram is down, and never guesses", async () => {
    who["1"] = null;
    const { code, ticket } = await start();
    await receive(db, ig, { sender: "1", text: code });
    expect(await unlockState(db, ig, ticket)).toBe("checking");
    expect(await claim(db, ticket)).toBeNull();
    who["1"] = follower;
    await later("last_check_at = now() - interval '9 seconds'");
    expect(await unlockState(db, ig, ticket)).toBe("approved");
  });

  it("refuses expired, reused and invented codes", async () => {
    const old = await start();
    await later("expires_at = now() - interval '1 minute'");
    await receive(db, ig, { sender: "1", text: old.code });
    expect(await unlockState(db, ig, old.ticket)).toBe("expired");
    expect(replies.at(-1)).toContain("run out");

    const used = await start();
    await receive(db, ig, { sender: "1", text: used.code });
    await claim(db, used.ticket);
    await receive(db, ig, { sender: "1", text: used.code });
    expect(replies.at(-1)).toContain("used already");

    await receive(db, ig, { sender: "1", text: newCode() });
    expect(replies.at(-1)).toContain("doesn't match");
  });

  it("keeps a code with the first person who sent it", async () => {
    who["1"] = { username: "asha", follows: false };
    who["2"] = { username: "ravi", follows: true };
    const { code, ticket } = await start();
    await receive(db, ig, { sender: "1", text: code });
    await receive(db, ig, { sender: "2", text: code });
    expect(await unlockState(db, ig, ticket)).toBe("not_following");
  });

  it("gives nothing to someone who only knows the code", async () => {
    const { code } = await start();
    await receive(db, ig, { sender: "1", text: code });
    expect(await unlockState(db, ig, code)).toBeNull();
    expect(await claim(db, code)).toBeNull();
  });

  it("stops one address asking for codes without end", async () => {
    for (let i = 0; i < 60; i++) await start();
    expect(await startUnlock(db, "10.0.0.1", "instagram")).toBeNull();
    expect(await startUnlock(db, "10.0.0.2", "instagram")).not.toBeNull();
  });

  it("allows three devices and signs out the oldest", async () => {
    const tokens = [];
    for (let i = 0; i < 4; i++) {
      tokens.push(await unlock());
      await pg.exec("update archive.sessions set created_at = created_at - interval '1 minute'");
    }
    expect(await readSession(db, ig, tokens[0])).toBeNull();
    for (const t of tokens.slice(1)) expect(await readSession(db, ig, t)).not.toBeNull();
  });

  it("stores no code, ticket or session token as written", async () => {
    const { code, ticket } = await start();
    await receive(db, ig, { sender: "1", text: code });
    const token = (await claim(db, ticket))!;
    const { rows } = await pg.query<{ all: string }>("select (select json_agg(u)::text from archive.unlocks u) || (select json_agg(s)::text from archive.sessions s) as all");
    for (const secret of [code, ticket, token]) expect(rows[0]!.all).not.toContain(secret);
  });
});

describe("keeping access", () => {
  it("ends after 30 days", async () => {
    const token = await unlock();
    const { rows } = await pg.query<{ days: number }>("select round(extract(epoch from expires_at - now()) / 86400)::int as days from archive.sessions");
    expect(rows[0]!.days).toBe(30);
    await pg.exec("update archive.sessions set expires_at = now()");
    expect(await readSession(db, ig, token)).toBeNull();
  });

  it("checks weekly and ends every session after an unfollow", async () => {
    const [one, two] = [await unlock(), await unlock()];
    who["1"] = { username: "asha", follows: false };
    expect(await readSession(db, ig, one)).not.toBeNull(); // not due yet
    await pg.exec("update archive.viewers set checked_at = now() - interval '8 days'");
    expect(await readSession(db, ig, one)).toBeNull();
    expect(await readSession(db, ig, two)).toBeNull();
  });

  it("allows three days when Instagram can't answer, then waits for it", async () => {
    const token = await unlock();
    who["1"] = null;
    await pg.exec("update archive.viewers set checked_at = now() - interval '8 days'");
    expect(await readSession(db, ig, token)).not.toBeNull();
    await pg.exec("update archive.viewers set checked_at = now() - interval '11 days'");
    expect(await readSession(db, ig, token)).toBeNull();
    expect(await readSession(db, null, token)).toBeNull();
    who["1"] = follower;
    expect(await readSession(db, ig, token)).not.toBeNull();
  });
});

describe("approving by hand", () => {
  const admin = "admin-session";
  const decide = (code: string, approve = true, token = admin) => call("decide_unlock", { p_token_hash: hashToken(token), p_code_hash: hashShort(code), p_username: "asha", p_approve: approve });
  beforeEach(async () => {
    await pg.exec("insert into archive.team values ('00000000-0000-4000-8000-000000000001','A','admin'), ('00000000-0000-4000-8000-000000000002','M','member')");
    await call("start_team_session", { p_user: "00000000-0000-4000-8000-000000000001", p_token_hash: hashToken(admin) });
    await call("start_team_session", { p_user: "00000000-0000-4000-8000-000000000002", p_token_hash: hashToken("member-session") });
  });

  it("approves, rejects and records both", async () => {
    const [yes, no] = [await start(), await start()];
    expect(await decide(yes.code)).toBe("approved");
    expect(await decide(no.code, false)).toBe("rejected");
    expect(await decide(yes.code)).toBe("used");
    expect(await readSession(db, null, (await claim(db, yes.ticket))!)).toMatchObject({ username: "asha" });
    expect(await claim(db, no.ticket)).toBeNull();
    const { rows } = await pg.query("select action, actor from archive.audit order by id");
    expect(rows).toEqual([
      { action: "unlock approved", actor: "00000000-0000-4000-8000-000000000001" },
      { action: "unlock rejected", actor: "00000000-0000-4000-8000-000000000001" },
    ]);
  });

  it("is for admins only", async () => {
    const { code, ticket } = await start();
    expect(await decide(code, true, "member-session")).toBe("forbidden");
    expect(await decide(code, true, "made-up")).toBe("forbidden");
    expect(await unlockState(db, null, ticket)).toBe("waiting");
  });

  it("gives no session to someone outside the team", async () => {
    expect(await call("start_team_session", { p_user: "00000000-0000-4000-8000-000000000009", p_token_hash: "x" })).toBe(false);
  });
});

describe("locked photos", () => {
  const drive = (n: number) => `drive-file-number-${n}-0000000`;
  beforeEach(async () => {
    await pg.exec(`
      insert into archive.albums (slug, title, position, published) values ('open-day', 'Open day', 1, true), ('draft', 'Draft', 2, false);
      insert into archive.photos (album_id, drive_id, position, preview)
        select a.id, 'drive-file-number-' || n || '-0000000', n, n = 0 from archive.albums a, generate_series(0, 2) n`);
  });
  const ids = async (slug: string) => (await pg.query<{ id: string }>("select p.id from archive.photos p join archive.albums a on a.id = album_id where slug = $1 order by p.position", [slug])).rows.map((r) => r.id);
  const source = (id: string, token = "") => call("photo_source", { p_id: id, p_token_hash: hashToken(token) });
  const listed = async (token = "") => ((await call("album_photos", { p_slug: "open-day", p_token_hash: hashToken(token), p_from: 0 })) as { total: number }).total;

  it("stay shut to strangers, even when asked for by id", async () => {
    const [preview, locked] = await ids("open-day");
    expect(await source(preview!)).toEqual({ driveId: drive(0), preview: true });
    expect(await source(locked!)).toBeNull();
    expect(await listed()).toBe(1);
  });

  it("open to a follower, and shut again when the session ends", async () => {
    const token = await unlock();
    const [, locked] = await ids("open-day");
    expect(await source(locked!, token)).toEqual({ driveId: drive(1), preview: false });
    expect(await listed(token)).toBe(3);
    await call("end_session", { p_token_hash: hashToken(token) });
    expect(await source(locked!, token)).toBeNull();
  });

  it("shut when the weekly check is long overdue, even without opening a page", async () => {
    const token = await unlock();
    const [, locked] = await ids("open-day");
    await pg.exec("update archive.viewers set checked_at = now() - interval '11 days'");
    expect(await source(locked!, token)).toBeNull();
    expect(await listed(token)).toBe(1);
  });

  it("never open from an unpublished album", async () => {
    const token = await unlock();
    for (const id of await ids("draft")) expect(await source(id, token)).toBeNull();
    expect(JSON.stringify(await call("list_albums"))).not.toContain("Draft");
  });

  it("never list a Drive id", async () => {
    const token = await unlock();
    const all = JSON.stringify([await call("list_albums"), await call("album_photos", { p_slug: "open-day", p_token_hash: hashToken(token), p_from: 0 })]);
    expect(all).not.toContain("drive-file");
  });

  it("can't be reached with the browser's roles", async () => {
    const [preview] = await ids("open-day");
    for (const role of ["anon", "authenticated"]) {
      await expect(call("list_albums", {}, role)).rejects.toThrow(/permission denied/);
      await expect(call("photo_source", { p_id: preview, p_token_hash: "" }, role)).rejects.toThrow(/permission denied/);
      await expect(pg.transaction(async (tx) => { await tx.exec(`set local role ${role}`); await tx.query("select * from archive.photos"); })).rejects.toThrow(/permission denied/);
    }
  });
  it("leaves no function open to browsers by accident", async () => {
    const { rows } = await pg.query("select p.proname from pg_proc p where pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')");
    expect(rows).toEqual([]);
  });
});

describe("messages from Meta", () => {
  const body = Buffer.from('{"object":"instagram"}');
  const sign = (secret: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  it("are only believed with the right signature", () => {
    expect(signedByMeta(body, sign("right"), "right")).toBe(true);
    expect(signedByMeta(body, sign("wrong"), "right")).toBe(false);
    expect(signedByMeta(Buffer.from("{}"), sign("right"), "right")).toBe(false);
    expect(signedByMeta(body, null, "right")).toBe(false);
  });
  it("are read without echoes, stickers or nonsense", () => {
    const item = (id: unknown, message: unknown) => ({ sender: { id }, message });
    expect(messagesIn({ object: "instagram", entry: [{ messaging: [item("5", { text: "hi" }), item("5", { text: "me", is_echo: true }), item("5", {}), item("../x", { text: "a" }), null] }, {}] })).toEqual([{ sender: "5", text: "hi" }]);
    for (const odd of [null, [], {}, { object: "page", entry: [] }, { object: "instagram", entry: "x" }]) expect(messagesIn(odd)).toEqual([]);
  });
  it("hold a code however it was typed", () => {
    for (const text of ["BV-7K4Q2M", "my code is bv 7k4q2m!", "BV\u20137K4Q2M", "bv7k4q2m"]) expect(findCode(text)).toBe("BV-7K4Q2M");
    for (const text of ["hello", "BV-7K4Q", "BV-7K4Q2MX", "ABV-7K4Q2M", "BV-7K4O1M"]) expect(findCode(text)).toBeNull();
    for (let i = 0; i < 200; i++) { const code = newCode(); expect(findCode(code)).toBe(code); }
  });
});

describe("asking Instagram", () => {
  const ask = (answer: Response | Error) => instagram(vi.fn(async () => { if (answer instanceof Error) throw answer; return answer; }) as typeof fetch).profile("5");
  it("takes only a clear yes or no", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ask(Response.json({ username: "asha", is_user_follow_business: true }))).toEqual(follower);
    expect(await ask(Response.json({ username: "asha", is_user_follow_business: false }))).toEqual({ username: "asha", follows: false });
    for (const odd of [Response.json({ username: "asha" }), Response.json({ username: "asha", is_user_follow_business: "true" }), Response.json({}, { status: 500 }), new Error("offline")]) expect(await ask(odd)).toBeNull();
  });
});
