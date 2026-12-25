/**
 * Home page content until the database arrives in step 2.
 *
 * Album names come from Byte Club's own album list. An album without a chosen
 * cover shows a drawn stand-in, not a photograph, and the page says so.
 * Never add Google Drive links here: this repository is public.
 */

export type Sample = `${"0" | "1"}${number}`;

/** id names the album's cover in DRIVE_COVERS (see src/server/covers.ts); frame is shown until it has one. */
export type Album = { id: string; title: string; note?: string; frame: Sample };

export const latestAlbums: Album[] = [
  { id: "directors-presentation", title: "Director's Presentation", note: "11 December", frame: "10" },
  { id: "aws-event", title: "AWS Event", note: "10 December", frame: "08" },
  { id: "bathukamma-sambaralu", title: "Bathukamma Sambaralu", note: "2026", frame: "09" },
  { id: "ignite-2026-day-2", title: "Ignite", note: "2026, day 2", frame: "02" },
  { id: "ignite-2026-day-1", title: "Ignite", note: "2026, day 1", frame: "07" },
  { id: "ieees-genesis", title: "IEEE's Genesis", note: "2026", frame: "06" },
  { id: "techno-hunt", title: "Techno Hunt", frame: "05" },
];

export type Shelf = { id: string; label: string; albums: [Album, Album, Album, Album] };

/** Undated holds albums whose academic year the club still has to confirm. */
export const shelves: [Shelf, Shelf, Shelf] = [
  {
    id: "2026-27",
    label: "2026\u201327",
    albums: [
      { id: "bathukamma-sambaralu", title: "Bathukamma Sambaralu", frame: "09" },
      { id: "ignite-2026-day-1", title: "Ignite", frame: "07" },
      { id: "independence-day", title: "Independence Day", frame: "04" },
      { id: "coho-inaugural", title: "CoHo Inaugural", frame: "06" },
    ],
  },
  {
    id: "2025-26",
    label: "2025\u201326",
    albums: [
      { id: "innovex", title: "Innovex", frame: "08" },
      { id: "byte-club-inaugural", title: "Byte Club Inaugural", frame: "01" },
      { id: "academic-excellence", title: "Academic Excellence", frame: "10" },
      { id: "techcrunch-3-0", title: "TechCrunch 3.0", frame: "05" },
    ],
  },
  {
    id: "undated",
    label: "Undated",
    albums: [
      { id: "celestia", title: "Celestia", frame: "02" },
      { id: "arambh-avishkar-day-2", title: "Arambh Avishkar, day 2", frame: "03" },
      { id: "arambh-avishkar-day-3", title: "Arambh Avishkar, day 3", frame: "09" },
      { id: "arambh-avishkar-final-day", title: "Arambh Avishkar, final day", frame: "07" },
    ],
  },
];

export const unlockSteps = [
  { title: "Follow Byte Club", body: "Open the club's Instagram and follow it. That's the only membership there is." },
  { title: "Send your code", body: "Byte Vault gives you a one-time code. Send it to the club as a message." },
  { title: "Watch it develop", body: "Once the follow is confirmed, the dark frames turn into photographs." },
] as const;
