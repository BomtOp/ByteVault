import { categories, dateLabel, yearLabel, type Album, type Category } from "./album";

export const sorts = { newest: "Newest first", oldest: "Oldest first", name: "By name" } as const;

const UNDATED = "undated";
type Raw = Record<string, string | string[] | undefined>;

export type ArchiveQuery = { q: string; year: string | null; category: Category | null; sort: keyof typeof sorts };

/** Anything unknown in the address falls back to showing everything. */
export function readQuery(raw: Raw): ArchiveQuery {
  const one = (name: string) => [raw[name]].flat()[0] ?? "";
  const [year, category, sort] = [one("year"), one("category"), one("sort")];
  return {
    q: one("q").slice(0, 80),
    year: year === UNDATED || /^20\d\d-\d\d$/.test(year) ? year : null,
    category: Object.hasOwn(categories, category) ? (category as Category) : null,
    sort: Object.hasOwn(sorts, sort) ? (sort as keyof typeof sorts) : "newest",
  };
}

export function toSearch(query: ArchiveQuery) {
  const params = new URLSearchParams();
  if (query.q.trim()) params.set("q", query.q.trim());
  if (query.year) params.set("year", query.year);
  if (query.category) params.set("category", query.category);
  if (query.sort !== "newest") params.set("sort", query.sort);
  return params.size ? `?${params}` : "";
}

/** Case, accents, apostrophes and dash styles make no difference to a search. */
const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'\u2019]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const searchable = (album: Album) =>
  plain([album.title, album.category && categories[album.category], yearLabel(album.year), dateLabel(album), album.summary].join(" "));

/** Expects albums newest first, which is how they are stored. */
export function filterAlbums(albums: Album[], { q, year, category, sort }: ArchiveQuery): Album[] {
  const words = plain(q).split(" ").filter(Boolean);
  const found = albums.filter(
    (album) =>
      (!year || (album.year ?? UNDATED) === year) &&
      (!category || album.category === category) &&
      words.every((word) => searchable(album).includes(word)),
  );
  if (sort === "oldest") return found.reverse();
  if (sort === "name") return found.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  return found;
}

/** Years newest first, with undated albums last. */
export function yearsOf(albums: Album[]) {
  const years = [...new Set(albums.map((a) => a.year))].filter((y) => y !== null).sort().reverse();
  const options = years.map((year) => ({ value: year, label: yearLabel(year) }));
  return albums.some((a) => a.year === null) ? [...options, { value: UNDATED, label: yearLabel(null) }] : options;
}
