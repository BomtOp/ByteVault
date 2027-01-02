import { createHash, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

async function sql(sql: string, args: unknown[] = []) {
  const answer = await fetch("http://127.0.0.1:3211/test/sql", { method: "POST", headers: { apikey: "local-secret" }, body: JSON.stringify({ sql, args }) });
  expect(answer.status).toBe(200);
}

test.use({ permissions: ["camera"], launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] } });

test("finding photos by face is only for people who have unlocked", async ({ page, request }) => {
  await page.goto("/archive");
  await page.getByRole("link", { name: "Find my photos by face" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Every photo of you." })).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "Unlock with Instagram" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the camera" })).toHaveCount(0);
  const answer = await request.post("/api/faces", { data: { face: Array(128).fill(0), album: null } });
  expect(answer.status()).toBe(401);
});

test("a selfie is read on the device, and one without a face says so and sends nothing", async ({ page, context, baseURL }) => {
  const [viewer, token] = [randomUUID(), randomUUID()];
  await sql("insert into archive.viewers (id, username) values ($1, $2)", [viewer, viewer]);
  await sql("insert into archive.sessions values ($1, $2, now(), now() + interval '1 day')", [createHash("sha256").update(token).digest("hex"), viewer]);
  await context.addCookies([{ name: "vault", value: token, url: baseURL! }]);
  const sent: string[] = [];
  page.on("request", (r) => r.url().includes("/api/faces") && sent.push(r.url()));

  await page.goto("/events/celestia");
  await page.getByRole("link", { name: "Find my photos" }).click();
  await expect(page.getByText("look for you in Celestia")).toBeVisible();
  const camera = page.getByRole("button", { name: "Open the camera" });
  await expect(camera).toBeDisabled();
  await page.getByRole("checkbox").check();
  await camera.click();
  // The test browser's camera shows a moving pattern.
  await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Find me" }).click();
  await expect(page.locator(".find-problem")).toContainText("couldn\u2019t see a face", { timeout: 20_000 });
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
