import { beforeAll, describe as group, expect, it } from "vitest";
import { cut, describe, forFinder, isDescription, onlyOnce, parts, readFaces, theFace, together, view, type Face } from "@/features/faces/face";
import { openDatabase } from "../scripts/local-db.mjs";

const face = (x: number, width: number, score = 0.9): Face => ({ x, y: 0, width, height: width, score, points: [] });
/** A made-up face: one strong number, and some of a second one. */
const made = (main: number, second = 0) => describe(Array.from({ length: 512 }, (_, i) => (i === main ? 1 : i === 511 ? second : 0)));

group("reading faces", () => {
  it("finds a face where the finder points", () => {
    const outputs = Object.fromEntries([8, 16, 32].flatMap((s) => {
      const n = (view / s) ** 2;
      return [["cls", 1], ["obj", 1], ["bbox", 4], ["kps", 10]].map(([name, size]) => [`${name}_${s}`, { data: new Float32Array(n * (size as number)) }]);
    }));
    const at = 2 * 20 + 3; // Third row, fourth column of the coarsest grid.
    (outputs.cls_32!.data)[at] = 1;
    (outputs.obj_32!.data)[at] = 1;
    expect(readFaces(outputs)).toMatchObject([{ x: 80, y: 48, width: 32, height: 32, score: 1 }]);
  });
  it("keeps one of two boxes on the same face", () => expect(onlyOnce([face(0, 100, 0.8), face(5, 100), face(300, 50)]).map((f) => f.x)).toEqual([5, 300]));
  it("covers the whole picture with its parts", () => {
    for (const [w, h] of [[1600, 1067], [1067, 1600]] as const) {
      const all = parts(w, h);
      expect(all).toHaveLength(7);
      expect(Math.max(...all.slice(1).map((p) => p.x + p.width))).toBe(w);
      expect(Math.max(...all.slice(1).map((p) => p.y + p.height))).toBe(h);
    }
  });
  it("cuts out an upright face as it is", () => {
    const data = new Uint8ClampedArray(200 * 200 * 4).map((_, i) => (i % 4 === 0 ? 200 : 10));
    const out = cut({ data, width: 200, height: 200 }, [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]]);
    expect(out[60 * 112 + 60]).toBeCloseTo(200, 1);
    expect(out[112 * 112 + 60 * 112 + 60]).toBeCloseTo(10, 1);
  });
  it("gives the finder blue first", () => expect([0, 1, 2].map((n) => forFinder({ data: new Uint8ClampedArray(view * view * 4).fill(0).map((_, i) => i % 4), width: view, height: view })[n * view * view])).toEqual([2, 1, 0]));
  it("says why a selfie won't do", () => {
    expect(theFace([], 640)).toBe("none");
    expect(theFace([face(0, 40)], 640)).toBe("small");
    expect(theFace([face(0, 200), face(300, 180)], 640)).toBe("several");
    expect(theFace([face(300, 50), face(0, 200)], 640)).toMatchObject({ width: 200 });
  });
  it("joins looks at one person and leaves out a stranger", () => {
    expect(together([made(0), made(0, 0.5), made(7)])[7]).toBe(0);
    expect(together([made(0), made(0, 0.5)])[0]).toBeGreaterThan(0.95);
    expect(together([made(4)])).toEqual(made(4));
  });
  it("only accepts a real description", () => {
    expect(isDescription(made(3))).toBe(true);
    for (const bad of [null, [], Array(512).fill(1), Array(512).fill(0), [...made(3).slice(1), NaN]]) expect(isDescription(bad)).toBe(false);
  });
});

group("searching by face", async () => {
  const { pg, call } = await openDatabase();
  const one = async (sql: string, args: unknown[] = []) => (await pg.query<{ out: string }>(sql, args)).rows[0]!.out;
  const find = (who: string | null, n: number[], album: string | null = null) => call("find_face", { p_token_hash: who, p_face: n, p_slug: album }) as Promise<{ state: string; unread: number; photos: { id: string; sure: boolean; album: string }[] }>;
  const ids: string[] = [];

  beforeAll(async () => {
    const team = "00000000-0000-4000-8000-000000000001";
    await pg.query("insert into archive.team values ($1, 'A', 'member')", [team]);
    await pg.query("insert into archive.team_sessions values ('team', $1, now() + interval '1 day')", [team]);
    for (const [slug, on] of [["one", true], ["two", true], ["hidden", false]] as const) {
      const album = await one("insert into archive.albums (slug, title, position, published) values ($1, $1, 1, $2) returning id as out", [slug, on]);
      for (let n = 0; n < 2; n++) ids.push(await one("insert into archive.photos (album_id, drive_id, position) values ($1, $2, $3) returning id as out", [album, `file-${slug}-${n}-0123456789012`, n]));
    }
    for (const name of ["asha", "left"]) {
      const viewer = await one("insert into archive.viewers (username, follows) values ($1, $2) returning id as out", [name, name === "asha"]);
      await pg.query("insert into archive.sessions values ($1, $2, now(), now() + interval '1 day')", [name, viewer]);
    }
  });

  it("is only filled in by the team", async () => {
    expect(await call("unread_faces", { p_token_hash: "asha", p_slug: "one" })).toMatchObject({ left: 0, ids: [] });
    expect(await call("store_faces", { p_token_hash: "asha", p_id: ids[0], p_faces: [] })).toBe(false);
    expect(await call("unread_faces", { p_token_hash: "team", p_slug: "one" })).toMatchObject({ left: 2, ids: ids.slice(0, 2) });
    // Two faces in the first, a lookalike in the second, the same person in another album and in a hidden one.
    const faces = [[made(0), made(1)], [made(0, 2.15)], [made(0, 0.2)], [], [made(0)], []];
    for (const [i, f] of faces.entries()) if (i !== 3) expect(await call("store_faces", { p_token_hash: "team", p_id: ids[i], p_faces: JSON.stringify(f) })).toBe(true);
    expect(await call("unread_faces", { p_token_hash: "team", p_slug: "one" })).toMatchObject({ left: 0 });
  });
  it("needs a live session of someone who follows", async () => {
    for (const who of [null, "nobody", "left"]) expect(await find(who, made(0))).toEqual({ state: "locked" });
  });
  it("finds the person in every published album, closest first", async () => {
    const all = await find("asha", made(0));
    expect(all.photos.map((p) => p.id)).toEqual([ids[0], ids[2], ids[1]]);
    expect(all.photos.map((p) => p.sure)).toEqual([true, true, false]);
    expect(all.unread).toBe(1);
  });
  it("can keep to one album", async () => expect((await find("asha", made(0), "two")).photos.map((p) => p.id)).toEqual([ids[2]]));
  it("finds nothing for a stranger", async () => expect((await find("asha", made(50))).photos).toEqual([]));
  it("keeps nothing about the face that was searched for", async () => {
    const { rows } = await pg.query<{ c: string }>("select column_name as c from information_schema.columns where table_name = 'face_searches'");
    expect(rows.map((r) => r.c).sort()).toEqual(["at", "viewer_id"]);
  });
  it("stops after forty searches in a day", async () => {
    await pg.exec("insert into archive.face_searches select viewer_id, now() from archive.sessions, generate_series(1, 40) where token_hash = 'asha'");
    expect(await find("asha", made(0))).toEqual({ state: "enough" });
    await pg.exec("update archive.face_searches set at = now() - interval '25 hours'");
    expect((await find("asha", made(0))).state).toBe("done");
  });
  it("can forget a person", async () => {
    await pg.query("select archive.forget_face(id) from archive.faces where photo_id = $1 order by id limit 1", [ids[0]]);
    expect((await find("asha", made(0))).photos.every((p) => !p.sure)).toBe(true);
    expect((await find("asha", made(1))).photos.map((p) => p.id)).toEqual([ids[0]]);
  });
  it("forgets a photograph's faces with the photograph", async () => {
    await pg.query("delete from archive.photos where id = $1", [ids[0]]);
    expect((await find("asha", made(1))).photos).toEqual([]);
  });
  it("is closed to browsers", async () => {
    for (const role of ["anon", "authenticated"]) await expect(call("find_face", { p_token_hash: "asha", p_face: made(0), p_slug: null }, role)).rejects.toThrow(/permission/);
  });
});
