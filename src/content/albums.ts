import type { Album, Category } from "@/features/gallery/album";
import type { Sample } from "./home";

/**
 * The club's own album list, used until the database is connected.
 *
 * Categories and most academic years are inferred, and still need the club's
 * confirmation. Never add Google Drive links here: this repository is public.
 */
type Row = [slug: string, title: string, category: Category | null, year: string | null, date: string | null, frame: Sample];

/** Newest first. A date is either a full ISO date or as much as the club's list gives. */
const rows: Row[] = [
  ["directors-presentation", "Director's Presentation", "talks", "2026-27", "2026-12-11", "10"],
  ["aws-event", "AWS Event", "workshops", "2026-27", "2026-12-10", "08"],
  ["international-academic-collaboration", "Executive Talk on International Academic Collaboration", "talks", "2026-27", null, "06"],
  ["bathukamma-sambaralu", "Bathukamma Sambaralu", "campus", "2026-27", "2026", "09"],
  ["ignite-2026-day-2", "Ignite, day 2", "fests", "2026-27", "2026", "02"],
  ["ignite-2026-day-1", "Ignite, day 1", "fests", "2026-27", "2026", "07"],
  ["ieees-genesis", "IEEE's Genesis", "fests", "2026-27", "2026", "05"],
  ["atal-fdp", "ATAL FDP", "workshops", "2026-27", null, "08"],
  ["techno-hunt", "Techno Hunt", "competitions", "2026-27", null, "03"],
  ["coho-inaugural", "CoHo Inaugural", "campus", "2026-27", null, "01"],
  ["independence-day", "Independence Day", "campus", "2026-27", "2026-08-15", "04"],
  ["ieee-inauguration", "IEEE Inauguration", "campus", "2026-27", null, "10"],
  ["lateral-entry-inauguration-2026", "Inauguration for Lateral Entry Students", "campus", "2026-27", null, "06"],
  ["unlocking-your-potential", "Expert Talk: Unlocking Your Potential", "talks", "2026-27", null, "10"],
  ["titli-banerjee-talk", "Ms. Titli Banerjee's Talk", "talks", "2026-27", null, "01"],
  ["techcrunch-3-0", "CoHo's TechCrunch 3.0", "competitions", "2025-26", null, "05"],
  ["academic-excellence", "Academic Excellence", "campus", "2025-26", "2026", "10"],
  ["innovex", "Innovex", "competitions", "2025-26", "12 March", "08"],
  ["byte-club-inaugural", "Byte Club Inaugural and NVIDIA Workshop", "workshops", "2025-26", null, "01"],
  ["iic-30-march", "IIC Event, 30 March", null, null, "30 March", "06"],
  ["iic-24", "IIC Event, the 24th", null, null, null, "03"],
  ["iic-15-october-2025", "IIC Event, 15 October", null, "2025-26", "2025-10-15", "08"],
  ["iic-12-march", "IIC Event, 12 March", null, null, "12 March", "10"],
  ["iic-7-march", "IIC Event, 7 March", null, null, "7 March", "05"],
  ["celestia-bottle-distribution", "Celestia, faculty bottle distribution", "fests", null, null, "06"],
  ["celestia-2025-dignitaries", "Celestia, faculty and dignitaries", "fests", null, "2025", "01"],
  ["celestia", "Celestia", "fests", null, "2025", "02"],
  ["iic-16-march", "IIC, 16 March", null, null, "16 March", "08"],
  ["arambh-avishkar-day-3", "Arambh Avishkar, day 3", null, null, null, "09"],
  ["arambh-avishkar-day-2", "Arambh Avishkar, day 2", null, null, null, "03"],
  ["arambh-avishkar-final-day", "Arambh Avishkar, final day", null, null, null, "07"],
];

export const listedAlbums: Omit<Album, "cover">[] = rows.map(([slug, title, category, year, when, frame]) => {
  const full = when !== null && /^\d{4}-\d{2}-\d{2}$/.test(when);
  return { slug, title, category, year, date: full ? when : null, dateNote: full ? null : when, summary: null, frame, photoCount: null };
});
