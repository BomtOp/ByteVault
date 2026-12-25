import { describe, expect, it } from "vitest";
import { fromTurn, readTurn } from "@/features/gallery/turns";

describe("turns", () => {
  it("reads the cookie, and starts anywhere without a usable one", () => {
    expect(readTurn("7")).toBe(7);
    for (const raw of [undefined, "", "60", "-1", "7x", "999"]) expect(readTurn(raw, () => 0.5)).toBe(30);
  });
  it("starts further along without losing anything", () => {
    expect(fromTurn([1, 2, 3], 4)).toEqual([2, 3, 1]);
    expect(fromTurn([], 4)).toEqual([]);
  });
});
