type Point = readonly [number, number];
type Line = { points: readonly Point[]; closed?: boolean; straight?: boolean };

/** Shapes on a 100 by 100 board, as a hand would plot them. */
const circle = (cx: number, cy: number, rx: number, ry: number, from: number, turns: number, n = 14): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + (i / n) * turns * Math.PI * 2;
    const drift = 1 + (i / n) * 0.05;
    return [cx + Math.cos(a) * rx * drift, cy + Math.sin(a) * ry * drift] as const;
  });

export const shapes = {
  ring: [{ points: circle(50, 50, 45, 44, -2.2, 1.12) }],
  arrow: [{ points: [[8, 14], [16, 46], [40, 72], [86, 80]] }, { points: [[64, 62], [88, 80], [66, 96]], straight: true }],
  star: [{ points: [[50, 6], [61, 38], [94, 39], [68, 59], [78, 92], [50, 73], [22, 92], [32, 59], [6, 39], [39, 38], [51, 5]], straight: true }],
  spark: [{ points: [[50, 6], [55, 42], [94, 50], [56, 57], [50, 94], [44, 57], [6, 50], [45, 43], [51, 5]] }],
  cross: [{ points: [[12, 14], [50, 52], [88, 86]] }, { points: [[86, 12], [48, 50], [13, 88]] }],
  underline: [{ points: [[2, 40], [30, 32], [62, 34], [98, 28]] }, { points: [[96, 30], [60, 50], [22, 60], [44, 60], [84, 56]] }],
  crop: [
    { points: [[4, 30], [5, 5], [30, 4]], straight: true },
    { points: [[70, 4], [95, 5], [96, 30]], straight: true },
    { points: [[96, 70], [95, 95], [70, 96]], straight: true },
    { points: [[30, 96], [5, 95], [4, 70]], straight: true },
  ],
  camera: [
    { points: [[8, 32], [30, 31], [38, 19], [62, 19], [70, 31], [91, 32], [90, 81], [9, 81], [8, 31]], straight: true },
    { points: circle(50, 55, 17, 17, -1.6, 1.05) },
    { points: circle(50, 55, 7, 7, 0.4, 1.02, 8) },
  ],
} satisfies Record<string, readonly Line[]>;

export type DoodleName = keyof typeof shapes;

/** Small repeatable random numbers, so server and browser draw the same line. */
function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(1);

function trace(points: readonly Point[], straight?: boolean) {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += straight
      ? `L${f(p2[0])} ${f(p2[1])}`
      : `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Three takes of the same drawing. Flicking between them gives the wobble. */
export function takes(name: DoodleName, wobble = 1.5): string[][] {
  return [1, 2, 3].map((take) => {
    const random = seeded(take * 977 + name.length * 131);
    const nudge = () => (random() - 0.5) * 2 * wobble;
    return (shapes[name] as readonly Line[]).map((line) =>
      trace(line.points.map(([x, y]) => [x + nudge(), y + nudge()] as const), line.straight),
    );
  });
}
