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
  heart: [{ points: [[50, 88], [18, 56], [10, 28], [28, 12], [48, 28], [52, 30], [72, 12], [91, 28], [82, 56], [49, 89]] }],
  bolt: [{ points: [[58, 6], [20, 54], [48, 54], [40, 94], [80, 42], [52, 42], [59, 7]], straight: true }],
  crown: [{ points: [[12, 80], [6, 30], [30, 54], [47, 16], [62, 54], [92, 26], [86, 80], [12, 81]], straight: true }, { points: [[16, 66], [50, 62], [84, 66]] }],
  note: [{ points: [[34, 74], [34, 20], [82, 11], [82, 64]], straight: true }, { points: circle(23, 76, 11, 9, 0, 1.05, 8) }, { points: circle(71, 66, 11, 9, 0, 1.05, 8) }],
  spiral: [{ points: [[50, 52], [58, 48], [56, 60], [42, 60], [38, 44], [52, 32], [70, 42], [70, 64], [48, 76], [26, 64], [24, 38], [44, 20], [74, 22], [90, 46]] }],
  squiggle: [{ points: [[4, 54], [17, 30], [30, 54], [43, 76], [56, 52], [69, 30], [82, 54], [96, 72]] }],
  smile: [{ points: circle(50, 50, 42, 42, -1.5, 1.04) }, { points: [[36, 36], [36, 46]] }, { points: [[63, 36], [63, 46]] }, { points: [[27, 58], [38, 71], [50, 75], [62, 71], [74, 57]] }],
  bulb: [{ points: [[40, 72], [38, 60], [24, 44], [28, 20], [50, 9], [73, 20], [77, 43], [62, 60], [60, 72]] }, { points: [[39, 80], [61, 79]] }, { points: [[43, 89], [57, 88]] }, { points: [[43, 58], [40, 42], [50, 48], [60, 42], [57, 58]] }],
  mic: [{ points: circle(50, 32, 20, 24, -1.6, 1.03) }, { points: [[24, 40], [30, 64], [50, 72], [70, 64], [76, 40]] }, { points: [[50, 72], [50, 92]] }, { points: [[32, 93], [68, 92]] }, { points: [[34, 26], [66, 25]] }],
  sun: [{ points: circle(50, 50, 20, 20, 0, 1.05) }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ points: [[50 + Math.cos(i * 0.785) * 31, 50 + Math.sin(i * 0.785) * 31], [50 + Math.cos(i * 0.785) * 45, 50 + Math.sin(i * 0.785) * 45]] as Point[] }))],
  plane: [{ points: [[6, 48], [94, 8], [62, 90], [44, 58], [6, 48]], straight: true }, { points: [[44, 58], [94, 8]], straight: true }],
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
