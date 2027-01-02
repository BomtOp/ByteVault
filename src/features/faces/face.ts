/** The sums behind finding and comparing faces. Nothing here touches the page or the network. */

/** The finder looks at a square this wide. */
export const view = 640;
/** The comparer wants an upright face this wide. */
export const portrait = 112;
/** How many numbers describe one face. */
export const length = 512;

export type Spot = [x: number, y: number];
/** Where a face is, how sure the finder is, and its eyes, nose and mouth corners. */
export type Face = { x: number; y: number; width: number; height: number; score: number; points: Spot[] };
export type Pixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
type Outputs = Record<string, { data: unknown }>;

/** Red, green, blue and see-through for each pixel, turned into the three layers a model reads. */
function layers(from: ArrayLike<number>, count: number, [a, b, c]: [number, number, number]) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i] = from[i * 4 + a]!;
    out[i + count] = from[i * 4 + b]!;
    out[i + count * 2] = from[i * 4 + c]!;
  }
  return out;
}

/** The finder was taught with blue first. */
export const forFinder = (square: Pixels) => layers(square.data, view * view, [2, 1, 0]);

/** Turns what the finder says into faces, in pixels of its square. */
export function readFaces(outputs: Outputs, least = 0.7): Face[] {
  const faces: Face[] = [];
  for (const step of [8, 16, 32]) {
    const [cls, obj, box, points] = ["cls", "obj", "bbox", "kps"].map((name) => outputs[`${name}_${step}`]!.data as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array];
    const across = view / step;
    for (let i = 0; i < across * across; i++) {
      const score = Math.sqrt(Math.min(1, Math.max(0, cls[i]!)) * Math.min(1, Math.max(0, obj[i]!)));
      if (score < least) continue;
      const [col, row] = [i % across, Math.floor(i / across)];
      const [width, height] = [Math.exp(box[i * 4 + 2]!) * step, Math.exp(box[i * 4 + 3]!) * step];
      faces.push({
        x: (box[i * 4]! + col) * step - width / 2,
        y: (box[i * 4 + 1]! + row) * step - height / 2,
        width, height, score,
        points: [0, 1, 2, 3, 4].map((n): Spot => [(points[i * 10 + n * 2]! + col) * step, (points[i * 10 + n * 2 + 1]! + row) * step]),
      });
    }
  }
  return faces;
}

/** The same face is often found more than once. Keeps the surest. */
export function onlyOnce(faces: Face[]): Face[] {
  const kept: Face[] = [];
  for (const f of [...faces].sort((a, b) => b.score - a.score)) {
    const again = kept.some((k) => {
      const w = Math.min(f.x + f.width, k.x + k.width) - Math.max(f.x, k.x);
      const h = Math.min(f.y + f.height, k.y + k.height) - Math.max(f.y, k.y);
      return w > 0 && h > 0 && (w * h) / Math.min(f.width * f.height, k.width * k.height) > 0.4;
    });
    if (!again) kept.push(f);
  }
  return kept;
}

/** The whole picture, and six closer parts that overlap a little, so small faces in a crowd are found too. */
export function parts(width: number, height: number) {
  const [across, down] = width > height ? [3, 2] : [2, 3];
  const [w, h] = [Math.ceil(width / (across - (across - 1) * 0.15)), Math.ceil(height / (down - (down - 1) * 0.15))];
  const all = [{ x: 0, y: 0, width, height }];
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) all.push({ x: Math.min(width - w, Math.round(i * w * 0.85)), y: Math.min(height - h, Math.round(j * h * 0.85)), width: w, height: h });
  return all;
}

/** Where the comparer expects the eyes, nose and mouth corners. */
const places: Spot[] = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
const mean = (points: Spot[], i: 0 | 1) => points.reduce((sum, p) => sum + p[i], 0) / points.length;

/** Cuts a face out, upright and at the comparer's size. */
export function cut({ data, width, height }: Pixels, points: Spot[]): Float32Array {
  const [fx, fy, tx, ty] = [mean(points, 0), mean(points, 1), mean(places, 0), mean(places, 1)];
  let [a, b, spread] = [0, 0, 0];
  points.forEach(([x, y], i) => {
    const [u, v, p, q] = [x - fx, y - fy, places[i]![0] - tx, places[i]![1] - ty];
    a += u * p + v * q;
    b += u * q - v * p;
    spread += u * u + v * v;
  });
  a /= spread;
  b /= spread;
  const size = a * a + b * b;
  // A large face is averaged down, not sampled, which would leave it jagged.
  const fine = Math.min(8, Math.max(1, Math.round(1 / Math.sqrt(size))));
  const upright = new Float32Array(portrait * portrait * 4);
  for (let v = 0; v < portrait; v++) for (let u = 0; u < portrait; u++) for (let n = 0; n < fine * fine; n++) {
    const [p, q] = [u + ((n % fine) + 0.5) / fine - 0.5 - tx, v + (Math.floor(n / fine) + 0.5) / fine - 0.5 - ty];
    const [x, y] = [(a * p + b * q) / size + fx, (a * q - b * p) / size + fy];
    const [left, top] = [Math.floor(x), Math.floor(y)];
    if (left < 0 || top < 0 || left >= width - 1 || top >= height - 1) continue;
    const [dx, dy, i] = [x - left, y - top, (top * width + left) * 4];
    for (let c = 0; c < 3; c++) {
      const row = (at: number) => data[at + c]! * (1 - dx) + data[at + 4 + c]! * dx;
      upright[(v * portrait + u) * 4 + c]! += (row(i) * (1 - dy) + row(i + width * 4) * dy) / (fine * fine);
    }
  }
  return layers(upright, portrait * portrait, [0, 1, 2]);
}

/** The comparer wants each colour between -1 and 1. */
export const forComparer = (upright: Float32Array) => upright.map((n) => (n - 127.5) / 127.5);

/** Several looks at one person make a steadier description. A look that isn’t like the first is someone else, or a blur, and is left out. */
export function together(looks: number[][]): number[] {
  const [first] = looks;
  const alike = looks.filter((l) => l.reduce((sum, n, i) => sum + n * first![i]!, 0) > 0.45);
  return describe(first!.map((_, i) => alike.reduce((sum, l) => sum + l[i]!, 0)));
}

/** Made length one, so that two faces compare by angle alone. Five decimals are plenty. */
export function describe(raw: ArrayLike<number>): number[] {
  const all = Array.from(raw);
  const size = Math.hypot(...all) || 1;
  return all.map((n) => Math.round((n / size) * 1e5) / 1e5);
}

export const isDescription = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === length && value.every((n) => typeof n === "number" && Math.abs(n) <= 1) && Math.abs(Math.hypot(...(value as number[])) - 1) < 0.01;

/** The one face a search can use, or why there isn't one. */
export function theFace(faces: Face[], width: number): Face | "none" | "small" | "several" {
  const [first, second] = [...faces].sort((a, b) => b.width - a.width);
  if (!first) return "none";
  // Someone far behind is fine. Two people side by side aren't.
  if (second && second.width > first.width * 0.6) return "several";
  return first.width < width * 0.12 || first.width < 60 ? "small" : first;
}
