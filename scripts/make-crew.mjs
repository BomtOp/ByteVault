// Renders the portraits in scripts/crew-portraits.ts to public/crew.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const only = process.argv.slice(2);
const { outputFiles } = await build({ entryPoints: ["scripts/crew-portraits.ts"], bundle: true, write: false, format: "iife" });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on("pageerror", (e) => console.error(e.message));
await page.setContent("<title></title><body></body>");
await page.addScriptTag({ content: outputFiles[0].text });
await page.waitForFunction(() => document.title === "ready");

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
