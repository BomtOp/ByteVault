// Renders the stand-in pictures in scripts/sample-scenes.ts to public/samples.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const only = process.argv.slice(2);
const { outputFiles } = await build({ entryPoints: ["scripts/sample-scenes.ts"], bundle: true, write: false, format: "iife" });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on("pageerror", (e) => console.error(e.message));
await page.setContent("<title></title><body></body>");
await page.addScriptTag({ content: outputFiles[0].text });
await page.waitForFunction(() => document.title === "ready");

for (let i = 1; i <= 10; i++) {
  const id = String(i).padStart(2, "0");
  if (only.length && !only.includes(id)) continue;
  const full = await page.evaluate((id) => window.shoot(id), id);
  const shrink = (width, quality) =>
    page.evaluate(async ([src, width, quality]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = Object.assign(document.createElement("canvas"), { width, height: width / 1.6 });
      const pen = c.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", quality);
    }, [full, width, quality]);
  for (const [name, src] of [[id, await shrink(1600, 0.72)], [`${id}-s`, await shrink(640, 0.74)]])
    writeFileSync(`public/samples/${name}.webp`, Buffer.from(src.split(",")[1], "base64"));
}

mkdirSync("public/crew", { recursive: true });
for (const id of ["bit", "snap", "mike", "watt", "friend", "dancer"]) {
  if (only.length && !only.includes(id)) continue;
  const src = await page.evaluate(async (id) => {
    const img = new Image();
    img.src = window.cut(id);
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: 400, height: 500 });
    c.getContext("2d").drawImage(img, 400, 0, 800, 1000, 0, 0, 400, 500);
    return c.toDataURL("image/webp", 0.8);
  }, id);
  writeFileSync(`public/crew/${id}.webp`, Buffer.from(src.split(",")[1], "base64"));
}
await browser.close();
