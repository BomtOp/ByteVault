import { headingIn, pictureName } from "./issue";

export type PageWords = { title: string; text: string };
type Pdf = Awaited<ReturnType<typeof openPdf>>;

/** Opens a PDF in the browser. The reader is large, so it is only fetched here. */
export async function openPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise;
}

/** The words on every page, and the shape of the first. */
export async function readWords(pdf: Pdf): Promise<{ width: number; height: number; pages: PageWords[] }> {
  const pages: PageWords[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const pieces = items.flatMap((i) => ("str" in i && i.str.trim() ? [{ text: i.str, size: Math.hypot(i.transform[2] as number, i.transform[3] as number) }] : []));
    pages.push({ title: headingIn(pieces), text: pieces.map((p) => p.text.trim()).join(" ").replace(/\s+/g, " ").slice(0, 8000) });
  }
  const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1600 / (await pdf.getPage(1)).getViewport({ scale: 1 }).width });
  return { width: Math.round(width), height: Math.round(height), pages };
}

const shrink = (from: HTMLCanvasElement, width: number) => {
  const to = document.createElement("canvas");
  [to.width, to.height] = [width, Math.round((from.height * width) / from.width)];
  const pen = to.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(from, 0, 0, to.width, to.height);
  return to;
};
/** Safari can't write WebP and quietly gives a PNG instead, which is many times larger. It gets JPEG. */
async function asPicture(canvas: HTMLCanvasElement): Promise<Blob> {
  const save = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.8));
  const webp = await save("image/webp");
  const picture = webp?.type === "image/webp" ? webp : await save("image/jpeg");
  if (!picture) throw new Error("This browser couldn\u2019t draw the page");
  return picture;
}

/** One page as the two pictures the site shows: a small one and one for reading. */
export async function drawPage(pdf: Pdf, n: number): Promise<{ name: string; picture: Blob }[]> {
  const page = await pdf.getPage(n);
  const canvas = document.createElement("canvas");
  const viewport = page.getViewport({ scale: 1600 / page.getViewport({ scale: 1 }).width });
  [canvas.width, canvas.height] = [1600, Math.round(viewport.height)];
  await page.render({ canvas, viewport, background: "#fff" }).promise;
  page.cleanup();
  const small = shrink(canvas, 640);
  const made = [{ name: pictureName(n, 640), picture: await asPicture(small) }, { name: pictureName(n, 1600), picture: await asPicture(canvas) }];
  // Browsers hold on to a canvas's memory for a while, and an issue has hundreds.
  canvas.width = small.width = 0;
  return made;
}
