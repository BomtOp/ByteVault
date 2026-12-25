import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "../scripts/local-db.mjs";

const { pg, call } = await openDatabase();
const [me, stranger] = ["me", "nobody"];
const file = (n: number) => `drive-file-number-${n}`.padEnd(33, "x");
const [folder, other] = ["f".repeat(33), "g".repeat(33)];
type Row = { slug: string; published: boolean; photoCount: number; cover: boolean };
type Full = Row & { photos: { id: string; preview: boolean; cover: boolean }[] };
const save = (extra: object = {}, who = me) => call("save_album", { p_token_hash: who, p_slug: "farewell", p_title: "Farewell", p_category: "fests", p_year: "2026-27", p_date: null, p_date_note: null, p_summary: null, p_folder: folder, ...extra });
const store = (files: string[], at = folder) => call("store_photos", { p_token_hash: me, p_slug: "farewell", p_folder: at, p_files: files });
const album = async () => (await call("team_album", { p_token_hash: me, p_slug: "farewell", p_from: 0 })) as Full;
const mark = (id: string, what: string, on: boolean, who = me) => call("mark_photo", { p_token_hash: who, p_id: id, p_mark: what, p_on: on });
const publish = (on: boolean) => call("publish_album", { p_token_hash: me, p_slug: "farewell", p_on: on });
const visitors = async () => (await call("list_albums")) as Row[];
const seen = async () => ((await call("album_photos", { p_slug: "farewell", p_token_hash: null, p_from: 0 })) as { total: number }).total;

beforeEach(async () => {
  await pg.exec("truncate archive.albums, archive.team, archive.audit cascade");
  const id = "00000000-0000-4000-8000-000000000002";
  await pg.query("insert into archive.team values ($1, 'Member', 'member')", [id]);
  await call("start_team_session", { p_user: id, p_token_hash: me });
  await call("create_album", { p_token_hash: me, p_slug: "farewell", p_title: "Farewell" });
});

describe("looking after albums", () => {
  it("starts hidden, needs photos to publish, and can be hidden again", async () => {
    expect(await call("create_album", { p_token_hash: me, p_slug: "farewell", p_title: "Again" })).toBe("taken");
    expect(await publish(true)).toBe("empty");
    await save();
    await store([file(1), file(2)]);
    expect(await visitors()).toEqual([]);
    expect(await publish(true)).toBe("saved");
    expect(await visitors()).toMatchObject([{ slug: "farewell", photoCount: 2, cover: false }]);
    await publish(false);
    expect(await visitors()).toEqual([]);
  });

  it("keeps choices when photos are read again, and lets go of what left the folder", async () => {
    await save();
    await store([file(1), file(2), file(3)]);
    const [a, b] = (await album()).photos;
    await mark(a!.id, "preview", true);
    await mark(b!.id, "cover", true);
    expect(await store([file(4), file(1), file(2)])).toEqual({ total: 3, added: 1, removed: 1 });
    const now = (await album()).photos;
    expect(now[1]).toMatchObject({ id: a!.id, preview: true });
    expect(now[2]).toMatchObject({ id: b!.id, cover: true });
    await store([file(1)]);
    expect((await album()).cover).toBe(false);
  });

  it("changes nothing for an empty list or a folder that has since changed", async () => {
    await save();
    await store([file(1)]);
    expect(await store([])).toBeNull();
    expect(await store([file(2)], other)).toBeNull();
    expect((await album()).photoCount).toBe(1);
  });

  it("clears photos and hides the album when it moves to another folder, and only then", async () => {
    await save();
    await store([file(1)]);
    await mark((await album()).photos[0]!.id, "cover", true);
    await publish(true);
    expect(await save({ p_title: "Farewell 2026", p_folder: null })).toBe("saved");
    expect(await album()).toMatchObject({ title: "Farewell 2026", photoCount: 1, published: true });
    expect(await save({ p_folder: other })).toBe("moved");
    expect(await album()).toMatchObject({ photoCount: 0, published: false, cover: false });
  });

  it("shows visitors only what was chosen, and takes it back", async () => {
    await save();
    await store([file(1), file(2)]);
    await publish(true);
    const { id } = (await album()).photos[0]!;
    expect(await seen()).toBe(0);
    await mark(id, "preview", true);
    expect(await seen()).toBe(1);
    await mark(id, "preview", false);
    expect(await call("photo_source", { p_id: id, p_token_hash: null })).toBeNull();
    await mark(id, "cover", true);
    expect(await call("cover_source", { p_slug: "farewell" })).toBe(file(1));
    await mark(id, "cover", false);
    expect(await call("cover_source", { p_slug: "farewell" })).toBeNull();
  });

  it("goes round the cover and the previews, and nothing else", async () => {
    const turns = () => Promise.all([0, 1, 2, 3].map((n) => call("cover_turn", { p_slug: "farewell", p_turn: n })));
    await save();
    await store([file(1), file(2), file(3), file(4)]);
    const [a, b, c] = (await album()).photos;
    await mark(a!.id, "preview", true);
    await mark(b!.id, "preview", true);
    await publish(true);
    expect(await turns()).toEqual([null, null, null, null]);
    await mark(b!.id, "cover", true);
    expect(await turns()).toEqual([file(2), file(1), file(2), file(1)]);
    await mark(c!.id, "preview", true);
    expect(await turns()).toEqual([file(2), file(1), file(3), file(2)]);
    await publish(false);
    expect(await turns()).toEqual([null, null, null, null]);
    await expect(call("cover_turn", { p_slug: "farewell", p_turn: 0 }, "anon")).rejects.toThrow();
  });

  it("does nothing for someone who isn't signed in to the team", async () => {
    await save();
    await store([file(1)]);
    const { id } = (await album()).photos[0]!;
    const no = { p_token_hash: stranger };
    expect(await call("team_albums", no)).toEqual([]);
    expect(await call("team_album", { ...no, p_slug: "farewell", p_from: 0 })).toBeNull();
    expect(await call("team_photo_source", { ...no, p_id: id })).toBeNull();
    expect(await call("team_folder", { ...no, p_slug: "farewell" })).toBeNull();
    expect(await call("create_album", { ...no, p_slug: "x", p_title: "X" })).toBe("forbidden");
    expect(await save({}, stranger)).toBe("forbidden");
    expect(await call("store_photos", { ...no, p_slug: "farewell", p_folder: folder, p_files: [file(9)] })).toBeNull();
    expect(await mark(id, "preview", true, stranger)).toBe(false);
    expect(await call("publish_album", { ...no, p_slug: "farewell", p_on: true })).toBe("forbidden");
    await pg.exec("update archive.team_sessions set expires_at = now()");
    expect(await call("team_albums", { p_token_hash: me })).toEqual([]);
  });

  it("can't be reached with the browser's own keys", async () => {
    for (const role of ["anon", "authenticated"]) await expect(call("team_albums", { p_token_hash: me }, role)).rejects.toThrow(/permission denied/);
  });

  it("writes down who changed what is public", async () => {
    await save();
    await store([file(1)]);
    await mark((await album()).photos[0]!.id, "cover", true);
    await publish(true);
    const { rows } = await pg.query("select action from archive.audit where actor is not null order by id");
    expect(rows.map((r) => (r as { action: string }).action)).toEqual(["album created", "album saved", "photos read", "cover chosen", "album published"]);
  });
});
