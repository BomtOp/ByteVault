import { beforeEach, describe, expect, it } from "vitest";
import { headingIn, movesFor, partsOf, readChapters, search, spread, storable, writeChapters } from "@/features/issues/issue";
import { openDatabase } from "../scripts/local-db.mjs";

describe("an issue", () => {
  it("reads chapters as typed, and writes them back the same", () => {
    const text = "4 | The college | Who we are\n10 | Highlights";
    const chapters = readChapters(`\n${text}\n`);
    expect(chapters).toEqual([{ page: 4, title: "The college", note: "Who we are" }, { page: 10, title: "Highlights", note: "" }]);
    expect(writeChapters(chapters as never)).toBe(text);
    expect(readChapters("x | Oops")).toMatch(/isn\u2019t page/);
    expect(readChapters("9 | B\n4 | A")).toMatch(/page order/);
  });
  it("works out where chapters end, and leaves out one past the last page", () => {
    const titles = Array<string>(20).fill("");
    const chapter = (page: number) => ({ page, title: `C${page}`, note: "" });
    expect(partsOf({ titles, chapters: [chapter(2), chapter(5), chapter(30)] }).map((p) => [p.page, p.last])).toEqual([[2, 4], [5, 20]]);
    expect(partsOf({ titles, chapters: [] })).toMatchObject([{ page: 1, last: 20 }]);
  });
  it("gives long chapters different moves", () => {
    const part = (page: number, last: number) => ({ page, last, title: "", note: "" });
    expect(movesFor([part(1, 2), part(3, 8), part(9, 30), part(31, 50), part(51, 70), part(71, 90)])).toEqual(["fan", "deal", "run", "book", "wall", "run"]);
  });
  it("spreads picks from the first page to the last", () => {
    expect(spread(10, 73, 4)).toEqual([10, 31, 52, 73]);
    expect(spread(5, 6, 9)).toEqual([5, 6]);
    expect(spread(7, 7, 3)).toEqual([7]);
  });
  it("takes the biggest words as a page's heading, not its numbers", () => {
    expect(headingIn([{ text: "30", size: 279 }, { text: "SIX MONTHS", size: 52 }, { text: "IN NUMBERS", size: 50 }, { text: "small print", size: 10 }])).toBe("SIX MONTHS IN NUMBERS");
    expect(headingIn([])).toBe("");
    expect(headingIn([..."MILESTONE"].map((text) => ({ text, size: 60 })).concat({ text: "About the event", size: 20 }))).toBe("About the event");
  });
  it("drops what the database can't store from a PDF's words", () => {
    expect(storable("Tech\u0000Crunch \ud83d", 80)).toBe("Tech Crunch");
    expect(storable("ab\u{1f600}", 3)).toBe("ab");
  });
  it("finds names in any case, in any order", () => {
    const texts = ["Nothing here", "On stage, Asha Kiran won the prize"];
    expect(search(texts, "asha kiran")).toEqual([{ page: 2, before: "On stage, ", match: "Asha Kiran", after: " won the prize" }]);
    expect(search(texts, "kiran asha")).toHaveLength(1);
    expect(search(texts, "asha rao")).toEqual([]);
    expect(search(texts, " ")).toEqual([]);
  });
});

describe("the newsletter's database", () => {
  type Call = (name: string, args?: Record<string, unknown>, role?: string) => Promise<unknown>;
  let call: Call, pg: { exec: (sql: string) => Promise<unknown>; query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }> };
  const me = "a".repeat(64);
  const as = { p_token_hash: me, p_slug: "june" };
  const upload = async (title: string) => (await call("start_issue_files", { ...as, p_width: 1600, p_height: 2263, p_pages: JSON.stringify([{ title, text: `${title} words` }]) })) as string;
  const use = (file: string) => call("use_issue_files", { ...as, p_file: file });
  const live = async () => (await call("list_issues")) as { version: string; titles: string[] }[];
  beforeEach(async () => {
    ({ pg, call } = await openDatabase());
    await pg.exec("insert into archive.team values ('00000000-0000-4000-8000-000000000001', 'A', 'member')");
    await call("start_team_session", { p_user: "00000000-0000-4000-8000-000000000001", p_token_hash: me });
    expect(await call("create_issue", { ...as, p_name: "News", p_label: "June" })).toBe("saved");
  });

  it("shows nothing until pages are in place and it is published", async () => {
    expect(await call("publish_issue", { ...as, p_on: true })).toBe("empty");
    const one = await upload("One");
    expect(await call("publish_issue", { ...as, p_on: true })).toBe("empty");
    expect(await use(one)).toEqual([]);
    expect(await live()).toEqual([]);
    expect(await call("issue_open", { p_version: one })).toBe(false);
    expect(await call("issue_text", { p_version: one })).toBeNull();
    expect(await call("publish_issue", { ...as, p_on: true })).toBe("saved");
    expect(await live()).toMatchObject([{ version: one, titles: ["One"] }]);
    expect(await call("issue_text", { p_version: one })).toEqual(["One words"]);
  });

  it("swaps a new upload in, keeps the one before, and can go back", async () => {
    const [one, two, three] = [await upload("One"), await upload("Two"), await upload("Three")];
    await use(one);
    await call("publish_issue", { ...as, p_on: true });
    expect(await use(two)).toEqual([]);
    expect(await call("issue_open", { p_version: one })).toBe(false);
    expect(await use(one)).toEqual([]);
    expect(await live()).toMatchObject([{ version: one }]);
    expect(await use(three)).toEqual([two]);
    expect(await live()).toMatchObject([{ version: three }]);
  });

  it("does nothing for strangers or the browser's own keys", async () => {
    const one = await upload("One");
    const no = { ...as, p_token_hash: "b".repeat(64) };
    expect(await call("team_issues", { p_token_hash: no.p_token_hash })).toEqual([]);
    expect(await call("use_issue_files", { ...no, p_file: one })).toBeNull();
    expect(await call("issue_files_pages", { ...no, p_file: one })).toBeNull();
    expect(await call("publish_issue", { ...no, p_on: true })).toBe("forbidden");
    expect(await call("start_issue_files", { ...no, p_width: 1, p_height: 1, p_pages: "[1]" })).toBeNull();
    for (const role of ["anon", "authenticated"]) await expect(call("list_issues", {}, role)).rejects.toThrow(/permission denied/);
  });
});
