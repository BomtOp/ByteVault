import { describe, expect, it, vi } from "vitest";
import { fetchCover, parseCovers } from "@/server/covers";

const id = "a".repeat(33);

describe("DRIVE_COVERS", () => {
  it("is empty when unset", () => expect(parseCovers(undefined).size).toBe(0));
  it("maps albums to files", () => expect(parseCovers(`{"innovex":"${id}"}`).get("innovex")).toBe(id));
  it.each(["{", "[]", '{"innovex":"https://example.com/x"}', `{"../up":"${id}"}`, '{"innovex":7}'])("refuses %s", (raw) => expect(() => parseCovers(raw)).toThrow(/DRIVE_COVERS/));
});

describe("fetchCover", () => {
  const answer = (type: string, status = 200) => vi.fn(async () => new Response("x", { status, headers: { "content-type": type } })) as unknown as typeof fetch;
  it("passes a picture on", async () => expect(await fetchCover(id, 640, answer("image/jpeg"))).not.toBeNull());
  it("refuses a sign-in page", async () => expect(await fetchCover(id, 640, answer("text/html"))).toBeNull());
  it("refuses an error", async () => expect(await fetchCover(id, 640, answer("image/jpeg", 403))).toBeNull());
});
