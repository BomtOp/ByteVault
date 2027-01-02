/** A newsletter issue. Everything shown about it comes from the database, so the team can change it without a new build. */
export type Chapter = { page: number; title: string; note: string };
export type Issue = {
  slug: string;
  name: string;
  edition: string | null;
  label: string | null;
  summary: string | null;
  chapters: Chapter[];
  /** The upload its pages come from. It changes with every new PDF, so old pictures are never mixed with new ones. */
  version: string;
  width: number;
  height: number;
  /** The biggest words on each page, from the first page to the last. */
  titles: string[];
};
/** What the home page needs, without every page's title. */
export const coverOf = ({ name, label, summary, version, width, height, titles }: Issue) => ({ name, label, summary, version, width, height, count: titles.length });
export type IssueCover = ReturnType<typeof coverOf>;
export type TeamIssue = Pick<Issue, "slug" | "name" | "edition" | "label" | "summary" | "chapters"> & {
  published: boolean;
  files: { id: string; pages: number; at: string; live: boolean }[];
};

export const pageSrc = (version: string, page: number, width: 640 | 1600) => `/issue-pages/${version}/${page}?w=${width}`;
export const pictureName = (page: number, width: number) => `${page}-${width}`;

/** One chapter a line: "10 | Department highlights | Eureka!, CoHo, Ignite". The note may be left out. */
export function readChapters(text: string): Chapter[] | string {
  const chapters: Chapter[] = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const [page, title = "", ...note] = line.split("|").map((part) => part.trim());
    const n = Number(page);
    if (!Number.isInteger(n) || n < 1 || n > 400 || !title || title.length > 60) return `This line isn\u2019t page | title | note: ${line.slice(0, 60)}`;
    if (n <= (chapters.at(-1)?.page ?? 0)) return `Page ${n} comes after page ${chapters.at(-1)!.page} in the list. Put the chapters in page order.`;
    chapters.push({ page: n, title, note: note.join(" | ").slice(0, 200) });
  }
  return chapters.length > 30 ? "Keep it to 30 chapters." : chapters;
}
export const writeChapters = (chapters: Chapter[]) => chapters.map((c) => [c.page, c.title, c.note].filter(Boolean).join(" | ")).join("\n");

export type Part = Chapter & { last: number };
/** Chapters with where they end. An issue without any is one chapter, and one past the last page is left out. */
export function partsOf({ chapters, titles }: Pick<Issue, "chapters" | "titles">): Part[] {
  const real = chapters.filter((c) => c.page <= titles.length);
  const all = real.length ? real : [{ page: 1, title: "Inside", note: "" }];
  return all.map((c, i) => ({ ...c, last: (all[i + 1]?.page ?? titles.length + 1) - 1 }));
}

/** Up to this many pages, spread evenly from the first to the last. */
export function spread(first: number, last: number, most: number): number[] {
  const count = Math.min(most, last - first + 1);
  return Array.from({ length: count }, (_, i) => (count === 1 ? first : Math.round(first + (i * (last - first)) / (count - 1))));
}

/** How a chapter moves. Short ones fan out, middling ones are dealt, and long ones take turns. */
export type Move = "fan" | "deal" | "run" | "book" | "wall";
export function movesFor(parts: Part[]): Move[] {
  const long: Move[] = ["run", "book", "wall"];
  let turn = 0;
  return parts.map(({ page, last }) => {
    const count = last - page + 1;
    return count <= 3 ? "fan" : count <= 8 ? "deal" : long[turn++ % long.length]!;
  });
}

type Piece = { text: string; size: number };
/** PDFs can hold null characters and halves of emoji, and the database refuses both. */
export const storable = (text: string, most: number) => text.replace(/\p{Cc}+/gu, " ").slice(0, most).replace(/\p{Cs}/gu, "").trim();

/** The biggest words on a page, which are its heading. Bare numbers don't count, nor do the loose letters of curved lettering. */
export function headingIn(pieces: Piece[]): string {
  const words = pieces.filter((p) => /\p{L}.*\p{L}/u.test(p.text));
  const biggest = Math.max(0, ...words.map((p) => p.size));
  return words.filter((p) => p.size > biggest * 0.72).map((p) => p.text.trim()).join(" ").replace(/\s+/g, " ").slice(0, 80).trim();
}

const plain = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export type Hit = { page: number; before: string; match: string; after: string };
/** Pages that hold every word typed, with the words around the first. */
export function search(texts: string[], typed: string): Hit[] {
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return texts.flatMap((text, i) => {
    const flat = plain(text);
    if (!words.every((w) => flat.includes(w))) return [];
    const whole = words.join(" ");
    const [at, length] = flat.includes(whole) ? [flat.indexOf(whole), whole.length] : [flat.indexOf(words[0]!), words[0]!.length];
    const from = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 24)) + 1);
    return [{ page: i + 1, before: `${from ? "\u2026" : ""}${text.slice(from, at)}`, match: text.slice(at, at + length), after: text.slice(at + length, at + length + 44) }];
  });
}
