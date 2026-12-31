/**
 * The albums shown on the home page, named as in Byte Club's own album list.
 * Never add Google Drive links here: this repository is public.
 */

/** id is the album's address, and names its cover. */
export type Album = { id: string; title: string; note?: string };

export const latestAlbums: Album[] = [
  { id: "christmas-celebrations", title: "Christmas Celebrations", note: "24 December" },
  { id: "directors-presentation", title: "Director's Presentation", note: "11 December" },
  { id: "aws-event", title: "AWS Event", note: "10 December" },
  { id: "bathukamma-sambaralu", title: "Bathukamma Sambaralu", note: "2026" },
  { id: "ignite-2026-day-2", title: "Ignite", note: "2026, day 2" },
  { id: "ignite-2026-day-1", title: "Ignite", note: "2026, day 1" },
  { id: "ieees-genesis", title: "IEEE's Genesis", note: "2026" },
  { id: "zenova-2026", title: "Zenova 2K26", note: "11 September" },
  { id: "techno-hunt", title: "Techno Hunt" },
];

export type Shelf = { id: string; label: string; albums: [Album, Album, Album, Album] };

/** Undated holds albums whose academic year the club still has to confirm. */
export const shelves: [Shelf, Shelf, Shelf] = [
  {
    id: "2026-27",
    label: "2026\u201327",
    albums: [
      { id: "bathukamma-sambaralu", title: "Bathukamma Sambaralu" },
      { id: "ignite-2026-day-1", title: "Ignite" },
      { id: "independence-day", title: "Independence Day" },
      { id: "coho-inaugural", title: "CoHo Inaugural" },
    ],
  },
  {
    id: "2025-26",
    label: "2025\u201326",
    albums: [
      { id: "innovex", title: "Innovex" },
      { id: "byte-club-inaugural", title: "Byte Club Inaugural" },
      { id: "academic-excellence", title: "Academic Excellence" },
      { id: "techcrunch-3-0", title: "TechCrunch 3.0" },
    ],
  },
  {
    id: "undated",
    label: "Undated",
    albums: [
      { id: "celestia", title: "Celestia" },
      { id: "arambh-avishkar-day-2", title: "Arambh Avishkar, day 2" },
      { id: "arambh-avishkar-day-3", title: "Arambh Avishkar, day 3" },
      { id: "arambh-avishkar-final-day", title: "Arambh Avishkar, final day" },
    ],
  },
];

/** Zenova, then the two older groups in the club's own list, in its order. */
export const glimpses: Album[] = [
  { id: "zenova-2026", title: "Zenova 2K26" },
  { id: "techcrunch-3-0", title: "TechCrunch 3.0" },
  { id: "academic-excellence", title: "Academic Excellence" },
  { id: "innovex", title: "Innovex" },
  { id: "byte-club-inaugural", title: "Byte Club Inaugural" },
  { id: "iic-30-march", title: "IIC, 30 March" },
  { id: "iic-24", title: "IIC, the 24th" },
  { id: "iic-15-october-2025", title: "IIC, 15 October" },
  { id: "iic-12-march", title: "IIC, 12 March" },
  { id: "iic-7-march", title: "IIC, 7 March" },
  { id: "celestia-bottle-distribution", title: "Celestia, the bottles" },
  { id: "celestia-2025-dignitaries", title: "Celestia, the faculty" },
  { id: "celestia", title: "Celestia" },
  { id: "iic-16-march", title: "IIC, 16 March" },
  { id: "arambh-avishkar-day-3", title: "Arambh Avishkar, day 3" },
  { id: "arambh-avishkar-day-2", title: "Arambh Avishkar, day 2" },
  { id: "arambh-avishkar-final-day", title: "Arambh Avishkar, finale" },
];

export const unlockSteps = [
  { title: "Follow Byte Club", body: "Open the club's Instagram and follow it. That's the only membership there is." },
  { title: "Send your code", body: "Byte Vault gives you a one-time code. Send it to the club as a message." },
  { title: "Watch it develop", body: "Once the follow is confirmed, the dark frames turn into photographs." },
] as const;
