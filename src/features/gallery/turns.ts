/** Each load of the site is a turn, and every album shows its next picture. A cookie holds the number for the next one. */
export const turnCookie = "turn";
export const turnsInAll = 60;

/** Pictures an album can show: its cover and five previews. */
export const picturesEach = 6;

/** The turn a cookie names. A first visit starts anywhere. */
export function readTurn(raw: string | undefined, start = Math.random): number {
  return raw && /^\d{1,2}$/.test(raw) && Number(raw) < turnsInAll ? Number(raw) : Math.floor(start() * turnsInAll);
}

/** The same things in the same order, starting further along. */
export const fromTurn = <T>(things: T[], turn: number): T[] => things.map((_, i) => things[(i + turn) % things.length]!);
