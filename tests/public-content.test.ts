import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listedAlbums } from "@/content/albums";
import { glimpses, latestAlbums, shelves } from "@/content/home";

describe("home page content", () => {
  it("only names albums that exist", () => {
    const known = new Set(listedAlbums.map((a) => a.slug));
    expect([...latestAlbums, ...glimpses, ...shelves.flatMap((s) => s.albums)].filter((a) => !known.has(a.id))).toEqual([]);
  });
});

describe("public repository", () => {
  it("contains no Google Drive folder or file links", () => {
    const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.(ts|tsx|js|mjs|json|md|css|py|yml|sql)$/.test(f) && f !== "package-lock.json" && existsSync(f));
    const link = /drive\.google\.com\/(drive|file|open|uc)[^\s"'`]*[\w-]{25,}/;
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter((f) => link.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
