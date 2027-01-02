"use client";

import type { InferenceSession } from "onnxruntime-web";
import { cut, describe, forFinder, onlyOnce, parts, portrait, readFaces, view, type Face } from "./face";

/**
 * Finds and describes faces on this device. The pictures go nowhere.
 * About 13 MB comes down the first time, so it is only loaded when someone asks for it.
 */
async function load() {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.numThreads = 1;
  const open = (name: string): Promise<InferenceSession> => ort.InferenceSession.create(`/faces/${name}.onnx`, { executionProviders: ["wasm"] });
  const [finder, comparer] = await Promise.all([open("yunet-2023mar"), open("sface-2021dec-int8")]);
  const ask = (model: InferenceSession, data: Float32Array, size: number) => model.run({ [model.inputNames[0]!]: new ort.Tensor("float32", data, [1, 3, size, size]) });

  const canvas = (width: number, height: number) => {
    const c = Object.assign(document.createElement("canvas"), { width, height });
    const pen = c.getContext("2d", { willReadFrequently: true });
    if (!pen) throw new Error("This browser can't read pictures");
    pen.imageSmoothingQuality = "high";
    return pen;
  };
  const square = canvas(view, view);

  return {
    /** Every face in a picture. "close" looks at the parts as well, for crowds. */
    async find(picture: CanvasImageSource, width: number, height: number, close: boolean): Promise<Face[]> {
      const faces: Face[] = [];
      for (const part of close ? parts(width, height) : [{ x: 0, y: 0, width, height }]) {
        const scale = Math.min(view / part.width, view / part.height);
        square.fillStyle = "#000";
        square.fillRect(0, 0, view, view);
        square.drawImage(picture, part.x, part.y, part.width, part.height, 0, 0, part.width * scale, part.height * scale);
        for (const f of readFaces(await ask(finder, forFinder(square.getImageData(0, 0, view, view)), view)))
          faces.push({ ...f, x: f.x / scale + part.x, y: f.y / scale + part.y, width: f.width / scale, height: f.height / scale, points: f.points.map(([x, y]) => [x / scale + part.x, y / scale + part.y]) });
      }
      return onlyOnce(faces);
    },
    async describe(picture: CanvasImageSource, width: number, height: number, faces: Face[]): Promise<number[][]> {
      if (!faces.length) return [];
      const pen = canvas(width, height);
      pen.drawImage(picture, 0, 0, width, height);
      const pixels = pen.getImageData(0, 0, width, height);
      const all: number[][] = [];
      for (const face of faces) all.push(describe((await ask(comparer, cut(pixels, face.points), portrait))[comparer.outputNames[0]!]!.data as Float32Array));
      return all;
    },
  };
}

export type Reader = Awaited<ReturnType<typeof load>>;
let held: Promise<Reader> | null = null;
/** Loaded once. A failed download is tried again next time. */
export const faceReader = () => (held ??= load().catch((error) => { held = null; throw error; }));
