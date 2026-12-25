import { describe, expect, it } from "vitest";
import { takes, shapes, type DoodleName } from "@/lib/doodle";
import { between, pushIn } from "@/lib/motion";

describe("contact sheet zoom", () => {
  it("starts at rest and is full screen before the tagline is written", () => {
    expect(pushIn(0)).toBe(0);
    expect(pushIn(0.62)).toBe(1);
    expect(pushIn(1)).toBe(1);
  });
  it("never moves backwards while scrolling forwards", () => {
    const path = Array.from({ length: 101 }, (_, i) => pushIn(i / 100));
    expect(path).toEqual([...path].sort((a, b) => a - b));
  });
  it("holds at the ends of a range", () => {
    expect([between(0, 0.2, 0.4), between(0.3, 0.2, 0.4), between(9, 0.2, 0.4)]).toEqual([0, expect.closeTo(0.5), 1]);
  });
});

describe("doodles", () => {
  it.each(Object.keys(shapes) as DoodleName[])("%s has three different takes, the same on every render", (name) => {
    const drawn = takes(name);
    expect(new Set(drawn.map(String)).size).toBe(3);
    expect(takes(name)).toEqual(drawn);
    expect(drawn.flat().join("")).not.toContain("NaN");
  });
});
