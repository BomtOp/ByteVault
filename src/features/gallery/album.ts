import type { Sample } from "@/content/home";

export const categories = {
  fests: "Fests",
  talks: "Talks",
  workshops: "Workshops",
  competitions: "Competitions",
  campus: "Campus life",
} as const;

export type Category = keyof typeof categories;

export type Album = {
  slug: string;
  title: string;
  category: Category | null;
  /** "2026-27", or null until the club confirms it. */
  year: string | null;
  /** ISO date, when the full date is known. */
  date: string | null;
  /** What is known of the date otherwise, such as "12 March". */
  dateNote: string | null;
  summary: string | null;
  /** The drawn stand-in, shown until there is a cover. */
  frame: Sample;
  /** Whether /covers/<slug> has a photograph. */
  cover: boolean;
  /** Null when it is not known. */
  photoCount: number | null;
};

/** A photograph the visitor may see. Its picture is at /photos/<id>. */
export type Photo = { id: string; alt: string };
export type PhotoPage = { total: number; photos: Photo[] };

export const yearLabel = (year: string | null) => (year ? year.replace("-", "\u2013") : "Undated");

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function dateLabel({ date, dateNote, year }: Pick<Album, "date" | "dateNote" | "year">) {
  if (date) return day.format(new Date(`${date}T00:00:00Z`));
  return dateNote ?? (year ? yearLabel(year) : null);
}
