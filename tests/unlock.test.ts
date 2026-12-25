import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { claim, readSession, receive, startUnlock, unlockState } from "@/features/unlock/unlock";
import type { Db } from "@/server/db";
import { instagram, instagramIsPublic, messagesIn, type Instagram, type Profile } from "@/server/instagram";
import { currentToken, renewToken } from "@/server/instagram-token";
import { findCode, hashShort, hashToken, newCode, seal, signedByMeta, unseal } from "@/server/secrets";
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
  connect: async () => ({ username: "club" }),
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

  it("give the Drive folder to a live session only", async () => {
    const folder = "drive-folder-number-1-0000";
    await pg.query("update archive.albums set drive_folder_id = $1", [folder]);
    const link = (slug: string, token = "") => call("album_folder", { p_slug: slug, p_token_hash: hashToken(token) });
    const token = await unlock();
    expect(await link("open-day", token)).toBe(folder);
    expect(await link("open-day")).toBeNull();
    expect(await link("draft", token)).toBeNull();
    await call("end_session", { p_token_hash: hashToken(token) });
    expect(await link("open-day", token)).toBeNull();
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
  const ask = (answer: Response | Error) => instagram(async () => "token", vi.fn(async () => { if (answer instanceof Error) throw answer; return answer; }) as typeof fetch).profile("5");
  it("takes only a clear yes or no", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ask(Response.json({ username: "asha", is_user_follow_business: true }))).toEqual(follower);
    expect(await ask(Response.json({ username: "asha", is_user_follow_business: false }))).toEqual({ username: "asha", follows: false });
    for (const odd of [Response.json({ username: "asha" }), Response.json({ username: "asha", is_user_follow_business: "true" }), Response.json({}, { status: 500 }), new Error("offline")]) expect(await ask(odd)).toBeNull();
  });
});

describe("Instagram's access token", () => {
  const answer = (token: string) => vi.fn(async () => Response.json({ access_token: token, expires_in: 5184000 })) as unknown as typeof fetch;
  beforeEach(() => pg.exec("truncate archive.instagram_token"));

  it("is renewed weekly and never stored as written", async () => {
    expect(await currentToken(db, "IG-first")).toBe("IG-first");
    expect(await renewToken(db, answer("IG-second"), "IG-first")).toBe("renewed");
    expect(await currentToken(db, "IG-first")).toBe("IG-second");
    const { rows } = await pg.query("select * from archive.instagram_token");
    expect(JSON.stringify(rows)).not.toMatch(/first|second/);
    const get = answer("IG-third");
    expect(await renewToken(db, get, "IG-first")).toBe("not due");
    expect(get).not.toHaveBeenCalled();
    await pg.exec("update archive.instagram_token set tried_at = now() - interval '8 days', renewed_at = now() - interval '8 days'");
    expect(await renewToken(db, get, "IG-first")).toBe("renewed");
    expect(String(vi.mocked(get).mock.calls[0]![0])).toContain("access_token=IG-second");
    expect(await currentToken(db, "IG-first")).toBe("IG-third");
  });

  it("keeps the old one when Instagram refuses, and tries again the next day only", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const no = vi.fn(async () => new Response("", { status: 400 })) as unknown as typeof fetch;
    expect(await renewToken(db, no, "IG-first")).toBe("failed");
    expect(await currentToken(db, "IG-first")).toBe("IG-first");
    expect(await renewToken(db, no, "IG-first")).toBe("not due");
    await pg.exec("update archive.instagram_token set tried_at = now() - interval '21 hours'");
    expect(await renewToken(db, answer("IG-second"), "IG-first")).toBe("renewed");
  });

  it("starts afresh when a new one is put in the settings", async () => {
    await renewToken(db, answer("IG-second"), "IG-first");
    expect(await currentToken(db, "IG-new")).toBe("IG-new");
    expect(await renewToken(db, answer("IG-newer"), "IG-new")).toBe("renewed");
    expect(await currentToken(db, "IG-new")).toBe("IG-newer");
  });

  it("falls back to the settings when the database can't say", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await currentToken(async () => { throw new Error("down"); }, "IG-first")).toBe("IG-first");
  });

  it("can't be read with a changed seal", () => {
    const sealed = seal("secret");
    expect(unseal(sealed)).toBe("secret");
    expect(unseal((sealed[0] === "A" ? "B" : "A") + sealed.slice(1))).toBeNull();
    expect(unseal("")).toBeNull();
  });

  it("is left alone when it comes from Unified login", async () => {
    const get = answer("x");
    expect(await renewToken(db, get, "EAA-token")).toBe("not due");
    expect(await currentToken(db, "EAA-token")).toBe("EAA-token");
    expect(get).not.toHaveBeenCalled();
  });
});

describe("opening automatic checks to everyone", () => {
  it("takes all four settings and a clear yes", () => {
    const names = ["INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_ACCOUNT_ID", "INSTAGRAM_APP_SECRET", "INSTAGRAM_VERIFY_TOKEN"];
    try {
      vi.stubEnv("INSTAGRAM_PUBLIC", "yes");
      expect(instagramIsPublic()).toBe(false);
      for (const n of names) vi.stubEnv(n, "x");
      expect(instagramIsPublic()).toBe(true);
      vi.stubEnv("INSTAGRAM_PUBLIC", "");
      expect(instagramIsPublic()).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("deleting someone's details", () => {
  const left = async () => (await pg.query<{ all: string }>("select concat((select json_agg(v)::text from archive.viewers v), (select json_agg(a)::text from archive.audit a), (select count(*) from archive.sessions)) as all")).rows[0]!.all;
  beforeEach(async () => {
    await pg.exec("insert into archive.team values ('00000000-0000-4000-8000-000000000001','A','admin'), ('00000000-0000-4000-8000-000000000002','M','member')");
    for (const [n, name] of [[1, "admin"], [2, "member"]] as const) await call("start_team_session", { p_user: `00000000-0000-4000-8000-00000000000${n}`, p_token_hash: hashToken(name) });
    await pg.exec(`insert into archive.audit (action, detail) values ('unlock approved', '{"username":"Asha"}')`);
  });

  it("works from any unlocked device, and takes the name out of the log", async () => {
    const [one, two] = [await unlock(), await unlock()];
    expect(await call("forget_me", { p_token_hash: hashToken("stranger") })).toBe(false);
    expect(await call("forget_me", { p_token_hash: hashToken(one) })).toBe(true);
    expect(await readSession(db, ig, two)).toBeNull();
    expect(await left()).not.toMatch(/asha/i);
  });

  it("can be done by an admin, not by a member", async () => {
    const token = await unlock();
    const forget = (who: string, name = "asha") => call("forget_person", { p_token_hash: hashToken(who), p_username: name });
    expect(await forget("member")).toBe("forbidden");
    expect(await readSession(db, ig, token)).not.toBeNull();
    expect(await forget("admin", "nobody")).toBe("unknown");
    expect(await forget("admin")).toBe("deleted");
    expect(await readSession(db, ig, token)).toBeNull();
    expect(await left()).not.toMatch(/asha/i);
  });

  it("happens by itself when it is old, and spares people with access", async () => {
    await unlock();
    await pg.exec("update archive.viewers set checked_at = now() - interval '91 days'");
    await call("tidy_up");
    expect(await left()).toMatch(/"username":"asha"/);
    await pg.exec("update archive.sessions set expires_at = now(); update archive.unlocks set expires_at = now() - interval '3 days'; update archive.audit set at = now() - interval '2 years'");
    await call("tidy_up");
    expect(await left()).not.toMatch(/asha/i);
    expect((await pg.query("select 1 from archive.unlocks")).rows).toEqual([]);
  });
});

describe("connecting the club's account", () => {
  const connect = async (token: string, ...answers: Response[]) => {
    vi.stubEnv("INSTAGRAM_ACCOUNT_ID", "17");
    const get = vi.fn(async () => answers.shift()!);
    const result = await instagram(async () => token, get as unknown as typeof fetch).connect();
    vi.unstubAllEnvs();
    return { result, asked: (get.mock.calls as unknown as [string][]).map(([url]) => url) };
  };
  it("asks the host that the token belongs to", async () => {
    const yes = () => [Response.json({ username: "club" }), Response.json({ success: true })];
    expect(await connect("EAA-x", ...yes())).toEqual({ result: { username: "club" }, asked: ["https://graph.facebook.com/v26.0/17?fields=username", "https://graph.facebook.com/v26.0/17/subscribed_apps?subscribed_fields=messages"] });
    expect((await connect("IG-x", ...yes())).asked[0]).toContain("https://graph.instagram.com/");
  });
  it("says what Meta objected to, without the token", async () => {
    const { result } = await connect("EAA-x", Response.json({ error: { message: "Invalid token", code: 190 } }, { status: 400 }));
    expect(JSON.stringify(result)).toContain("Invalid token (code 190)");
    expect(JSON.stringify(result)).not.toContain("EAA-x");
  });
});
