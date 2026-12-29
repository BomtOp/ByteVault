import { devices, expect, test, type Browser, type Page } from "@playwright/test";

/** One picture for every photo, so nothing is fetched from Drive. Whether a photo is allowed is asked of the real server. */
async function fakePictures(page: Page) {
  await page.route(/(?<!api)\/photos\/[^?]+\?/, async (route) => {
    const answer = await page.request.get(route.request().url());
    return answer.status() === 404 ? route.fulfill({ status: 404 }) : route.fulfill({ path: "public/crew/bit.webp", contentType: "image/webp" });
  });
}
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function signIn(page: Page, who: "admin" | "member") {
  await page.goto("/team");
  await page.getByLabel("Email").fill(`${who}@example.com`);
  await page.getByLabel("Password").fill(`${who}-password`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Approve a code" })).toBeVisible();
}

async function decide(browser: Browser, code: string, button: "Approve" | "They don\u2019t follow", username: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, "admin");
  await page.getByLabel("Code from the message").fill(code);
  await page.getByLabel("Instagram username").fill(username);
  if (button === "Approve") await page.getByLabel("I found them").check();
  await page.getByRole("button", { name: button }).click();
  await expect(page.locator("form", { hasText: "Code from the message" }).getByRole("status")).toContainText(`@${username}`);
  await context.close();
}

test("albums can be searched, filtered and shared by address", async ({ page }) => {
  await page.goto("/archive");
  const cards = page.locator(".card h2");
  await expect(cards).toHaveCount(3);
  await page.getByRole("searchbox").fill("ignite");
  await expect(cards).toHaveText(["Ignite, day 1"]);
  await expect(page).toHaveURL("/archive?q=ignite");
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "2026\u201327" }).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "Workshops" }).click();
  await expect(cards).toHaveText(["AWS Event"]);
  await page.reload();
  await expect(cards).toHaveText(["AWS Event"]);
  await page.getByRole("searchbox").fill("zzz");
  await page.getByRole("button", { name: "Show every album" }).click();
  await expect(cards).toHaveCount(3);
  expect(await sideways(page)).toBe(0);
});

test("an album opens with its previews only, and they can be paged through", async ({ page }) => {
  await fakePictures(page);
  await page.goto("/archive");
  await page.getByRole("link", { name: "AWS Event" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "AWS Event" })).toBeVisible();
  await expect(page.locator(".roll button")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "9 more in the dark." })).toBeVisible();
  await expect(page.locator(".blanks")).toHaveCount(0);
  expect(await page.content()).not.toContain("drive.google.com");
  await page.getByRole("button", { name: "Open photo 1 of 3" }).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer).toHaveAccessibleName("AWS Event, photo 1 of 3");
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toHaveAccessibleName("AWS Event, photo 2 of 3");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  expect(await sideways(page)).toBe(0);
});

test("Back puts an open photo away and stays in the album, where it was", async ({ page }) => {
  await fakePictures(page);
  await page.goto("/archive");
  await page.getByRole("link", { name: "AWS Event" }).click();
  await page.getByRole("button", { name: "Open photo 1 of 3" }).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer).toBeVisible();
  const scroll = await page.evaluate(() => scrollY);
  await page.goBack();
  await expect(viewer).toHaveCount(0);
  await expect(page).toHaveURL(/\/events\//);
  expect(Math.abs((await page.evaluate(() => scrollY)) - scroll)).toBeLessThan(4);
  // Closed by its button, it leaves no spare step behind.
  await page.getByRole("button", { name: "Open photo 2 of 3" }).click();
  await viewer.getByRole("button", { name: "Close" }).click();
  await expect(viewer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open photo 2 of 3" })).toBeFocused();
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page).toHaveURL(/\/archive$/);
});

test("a photo follows the fingers: closer, along, and away", async ({ page, isMobile }) => {
  test.skip(!isMobile, "needs a touch screen");
  await fakePictures(page);
  await page.goto("/archive");
  await page.getByRole("link", { name: "AWS Event" }).click();
  const viewer = page.getByRole("dialog");
  const photo = page.locator(".viewer-slide[aria-hidden=false] .viewer-photo");
  const wide = async () => (await photo.boundingBox())!.width;
  const cdp = await page.context().newCDPSession(page);
  type Finger = { x: number; y: number };
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at: Finger[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map((p, id) => ({ ...p, id })) });
  const drag = async (from: Finger[], to: Finger[]) => {
    for (let n = 1; n <= from.length; n++) await touch("touchStart", from.slice(0, n));
    for (let i = 1; i <= 8; i++) await touch("touchMove", from.map((p, n) => ({ x: p.x + ((to[n]!.x - p.x) * i) / 8, y: p.y + ((to[n]!.y - p.y) * i) / 8 })));
  };
  await page.getByRole("button", { name: "Open photo 1 of 3" }).click();
  await page.waitForTimeout(700);
  const { x, y, width } = (await photo.boundingBox())!;
  const c = { x: x + width / 2, y: y + 60 };
  // Two fingers apart.
  await drag([{ x: c.x - 40, y: c.y }, { x: c.x + 40, y: c.y }], [{ x: c.x - 100, y: c.y }, { x: c.x + 100, y: c.y }]);
  await touch("touchEnd", []);
  await expect.poll(wide).toBeGreaterThan(width * 2);
  await expect(viewer.getByRole("button", { name: "Zoom" })).toHaveAttribute("aria-pressed", "true");
  // Two taps put it back.
  for (let i = 0; i < 2; i++) { await touch("touchStart", [c]); await touch("touchEnd", []); }
  await expect.poll(async () => Math.abs((await wide()) - width)).toBeLessThan(2);
  // The next photo shows while the finger is still down.
  await drag([{ x: 330, y: c.y }], [{ x: 130, y: c.y }]);
  const next = (await page.locator(".viewer-slide").last().locator(".viewer-photo").boundingBox())!;
  expect(next.x).toBeLessThan(page.viewportSize()!.width);
  await expect(viewer).toHaveAccessibleName("AWS Event, photo 1 of 3");
  await touch("touchEnd", []);
  await expect(viewer).toHaveAccessibleName("AWS Event, photo 2 of 3");
  await page.waitForTimeout(700);
  // The first and last photos give a little, then return.
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(700);
  await drag([{ x: 100, y: c.y }], [{ x: 350, y: c.y }]);
  expect((await photo.boundingBox())!.x - x).toBeLessThan(160);
  await touch("touchEnd", []);
  await expect.poll(async () => Math.abs((await photo.boundingBox())!.x - x)).toBeLessThan(2);
  await expect(viewer).toHaveAccessibleName("AWS Event, photo 1 of 3");
  await drag([c], [{ x: c.x + 20, y: c.y + 320 }]);
  await touch("touchEnd", []);
  await expect(viewer).toHaveCount(0);
  await expect(page).toHaveURL(/\/events\//);
});

for (const [name, start] of [["Pixel 7", "intent://ig.me/m/byteclubcse#Intent;"], ["iPhone 15", "instagram://user?username=byteclubcse"], ["Desktop Chrome", "https://ig.me/m/byteclubcse"]] as const)
  test(`the code page opens Instagram the right way on ${name}`, async ({ browser, baseURL }) => {
    const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } = devices[name]!;
    const page = await browser.newPage({ baseURL, userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });
    await page.goto("/unlock");
    await page.getByRole("button", { name: "Get my code" }).click();
    const button = page.locator(".ticket-actions a");
    expect((await button.getAttribute("href"))!.startsWith(start)).toBe(true);
    // An app address in a new tab would leave an empty one behind.
    expect(await button.getAttribute("target")).toBe(start.startsWith("https") ? "_blank" : null);
    await expect(page.getByRole("link", { name: "Open the chat in this browser" })).toHaveCount(name === "Desktop Chrome" ? 0 : 1);
    expect(await sideways(page)).toBe(0);
    if (process.env.SHOTS) await page.waitForTimeout(1200).then(() => page.locator(".ticket").screenshot({ path: `${process.env.SHOTS}/${name.split(" ")[0]}.png` }));
    await page.close();
  });

test("where another app's browser ignores the app link, the chat page opens instead", async ({ browser, baseURL }) => {
  const { viewport, isMobile, hasTouch, userAgent } = devices["iPhone 15"]!;
  const context = await browser.newContext({ baseURL, viewport, isMobile, hasTouch, userAgent: `${userAgent} [FBAN/Messenger]`, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  await context.route("https://ig.me/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Chat</h1>" }));
  await page.goto("/unlock");
  await page.getByRole("button", { name: "Get my code" }).click();
  const code = await page.locator(".ticket strong").textContent();
  await page.getByRole("link", { name: "Open Instagram", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await expect(page).toHaveURL("https://ig.me/m/byteclubcse", { timeout: 5000 });
  await context.close();
});

test("inside Instagram's own browser, one button copies the code and heads for the chat, and the code survives closing the page", async ({ browser, baseURL }) => {
  const { viewport, isMobile, hasTouch, userAgent, deviceScaleFactor } = devices["iPhone 15"]!;
  const context = await browser.newContext({ baseURL, viewport, isMobile, hasTouch, deviceScaleFactor, userAgent: `${userAgent} Instagram 400.0.0`, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  await page.goto("/unlock");
  await page.getByRole("button", { name: "Get my code" }).click();
  const code = await page.locator(".ticket strong").textContent();
  await expect(page.locator(".ticket-steps li")).toHaveCount(3);
  expect(await sideways(page)).toBe(0);
  if (process.env.SHOTS) await page.waitForTimeout(1200).then(() => page.screenshot({ path: `${process.env.SHOTS}/inside.png`, fullPage: true }));
  const button = page.getByRole("link", { name: "Message Byte Club" });
  await expect(button).toHaveAttribute("href", "instagram://user?username=byteclubcse");
  await button.click();
  await expect(page.getByRole("button", { name: "Code copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  await page.waitForTimeout(2000);
  await expect(page).toHaveURL(/\/unlock$/);
  await page.close();
  const again = await context.newPage();
  await again.goto("/unlock");
  await expect(again.getByRole("heading", { name: "Waiting for your message" })).toBeVisible();
  await context.close();
});

test("inside Instagram's own browser on Android, the button names the chat itself", async ({ browser, baseURL }) => {
  const { viewport, isMobile, hasTouch, userAgent } = devices["Pixel 7"]!;
  const page = await browser.newPage({ baseURL, viewport, isMobile, hasTouch, userAgent: `${userAgent} Instagram 400.0.0` });
  await page.goto("/unlock");
  await page.getByRole("button", { name: "Get my code" }).click();
  await expect(page.getByRole("link", { name: "Open Byte Club chat" })).toHaveAttribute("href", /^intent:\/\/ig\.me\/m\/byteclubcse#Intent;/);
  expect(await sideways(page)).toBe(0);
  await page.goto("/try-chat");
  await expect(page.getByRole("link", { name: /^Try \d$/ })).toHaveCount(7);
  await page.close();
});

test("a long album arrives in pages", async ({ page, browser }) => {
  await fakePictures(page);
  await page.goto("/unlock?from=celestia");
  await page.getByRole("button", { name: "Get my code" }).click();
  await decide(browser, (await page.locator(".ticket strong").textContent())!, "Approve", "long.album");
  await page.getByRole("link", { name: "Open Celestia" }).click({ timeout: 15_000 });
  await expect(page.locator(".roll li")).toHaveCount(60);
  await page.locator(".roll-more").scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator(".roll li").count()).toBeGreaterThanOrEqual(120);
  expect(((await (await page.request.get("/api/photos/celestia?from=120")).json()) as { photos: unknown[] }).photos).toHaveLength(10);
});

test("a follower is let in by hand, sees everything, and can lock the device again", async ({ page, browser }, info) => {
  await fakePictures(page);
  await page.goto("/unlock?from=aws-event");
  await expect(page.getByText("Automatic checking is off right now")).toBeVisible();
  await page.getByRole("button", { name: "Get my code" }).click();
  const code = (await page.locator(".ticket strong").textContent())!;
  expect(code).toMatch(/^BV-[2-9A-Z]{6}$/);
  await expect(page.getByRole("heading", { name: "Waiting for your message" })).toBeVisible();

  // Closing the page and coming back later picks up where it left off.
  await page.goto("/archive");
  await page.goto("/unlock?from=aws-event");
  await expect(page.getByRole("heading", { name: "Waiting for your message" })).toBeVisible();

  await decide(browser, code, "Approve", `asha.${info.project.name}`);
  await expect(page.getByRole("heading", { name: "You\u2019re in!" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Open AWS Event" }).click();
  await expect(page.locator(".roll button")).toHaveCount(12);
  await expect(page.getByRole("link", { name: "Open in Google Drive" })).toHaveAttribute("href", /\/drive\/folders\/sample-folder-that-does-not-exist$/);
  await expect(page.getByText("in the dark.")).toHaveCount(0);

  const photo = await page.locator(".roll img").last().getAttribute("src");
  expect((await page.request.get(photo!)).status()).not.toBe(404);
  const stranger = await browser.newContext();
  const refused = await stranger.request.get(new URL(photo!, page.url()).href);
  expect(refused.status()).toBe(404);
  expect(refused.headers()["cache-control"]).toBe("no-store");
  await stranger.close();

  await page.goto("/unlock");
  await page.getByRole("button", { name: "Lock this device" }).click();
  await expect(page.getByRole("button", { name: "Get my code" })).toBeVisible();
  expect((await page.request.get(photo!)).status()).toBe(404);
});

test("someone who doesn't follow is turned down and can try again", async ({ page, browser }) => {
  await page.goto("/unlock");
  await page.getByRole("button", { name: "Get my code" }).click();
  await decide(browser, (await page.locator(".ticket strong").textContent())!, "They don\u2019t follow", "ravi");
  await expect(page.getByRole("heading", { name: "The club couldn\u2019t find your follow" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Get a fresh code" }).click();
  await expect(page.locator(".ticket strong")).toBeVisible();
});

test("the team page keeps out strangers and members can't approve", async ({ page }) => {
  await page.goto("/team");
  await page.getByLabel("Email").fill("admin@example.com");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("don\u2019t match a team account")).toBeVisible();
  await signIn(page, "member");
  await expect(page.getByText("Only admins can approve codes.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("the team looks after albums, and nobody else can", async ({ page, browser }, info) => {
  await fakePictures(page);
  await page.goto("/team/albums");
  await expect(page).toHaveURL("/team");
  await signIn(page, "member");
  await page.getByRole("link", { name: "Albums" }).last().click();
  await page.getByRole("link", { name: /^Farewell/ }).click();
  await expect(page.getByText("Hidden from visitors.")).toBeVisible();
  await expect(page.locator(".desk-photos li")).toHaveCount(60);
  const picture = (await page.locator(".desk-photos img").first().getAttribute("src"))!;

  const stranger = await browser.newContext();
  expect((await stranger.request.get(new URL(picture, page.url()).href)).status()).toBe(404);
  expect((await stranger.request.get(new URL("/events/farewell", page.url()).href)).status()).toBe(404);
  await stranger.close();

  // Each browser uses its own photo, because they share the database.
  const preview = page.getByRole("button", { name: info.project.name === "phone" ? "Preview, photo 1" : "Preview, photo 2", exact: true });
  await preview.click();
  await expect(page.getByText("Everyone can see that photo now.")).toBeVisible();
  await expect(preview).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Later" }).click();
  await expect(page.locator(".desk-photos li")).toHaveCount(10);
  expect(await sideways(page)).toBe(0);

  await page.goto("/team/albums");
  await page.getByLabel("New album").fill(`Sports day ${info.project.name}`);
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sports day" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled();
  await page.getByLabel("Description").fill("Races on the main ground.");
  await page.getByLabel("Academic year").fill("2026-28");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Write the academic year like 2026-27.")).toBeVisible();
  await page.getByLabel("Academic year").fill("2026-27");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Academic year")).toHaveValue("2026-27");
  await expect(page.getByLabel("Description")).toHaveValue("Races on the main ground.");
});

test("Meta's address says it isn't set up when its settings are missing", async ({ request }) => {
  expect((await request.get("/api/instagram?hub.mode=subscribe&hub.verify_token=&hub.challenge=1")).status()).toBe(503);
  expect((await request.post("/api/instagram", { data: { object: "instagram" } })).status()).toBe(503);
});

test("odd photo addresses find nothing", async ({ request }) => {
  for (const path of ["/photos/1?w=640", "/photos/00000000-0000-4000-8000-000000000000?w=640", "/photos/00000000-0000-4000-8000-000000000000", "/events/nothing"])
    expect((await request.get(path)).status()).toBe(404);
});

test("a follower can read what is kept and delete it", async ({ page, browser }, info) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.goto("/privacy/delete");
  await expect(page.getByText("This device isn\u2019t unlocked")).toBeVisible();

  const username = `leaver_${info.project.name}_${info.retry}`;
  await page.goto("/unlock");
  await page.getByRole("button", { name: "Get my code" }).click();
  await decide(browser, (await page.locator(".ticket strong").textContent())!, "Approve", username);
  await expect(page.getByRole("heading", { level: 1, name: /in!/ })).toBeVisible({ timeout: 20_000 });

  await page.goto("/privacy/delete");
  await page.getByRole("button", { name: "Delete my details" }).click();
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await expect(page.getByRole("status")).toContainText("Nothing about you is left here");
  await page.goto("/unlock");
  await expect(page.getByRole("button", { name: "Get my code" })).toBeVisible();
});

test("an admin can delete someone who asked", async ({ page }) => {
  await signIn(page, "admin");
  await page.getByLabel("Their username").fill("never_seen");
  await page.getByLabel("They asked for this").check();
  await page.getByRole("button", { name: "Delete their details" }).click();
  await expect(page.getByText("holds nothing about @never_seen")).toBeVisible();
});

test("the daily job is harmless to call", async ({ request }) => {
  const answer = await request.get("/api/daily");
  expect(answer.status()).toBe(200);
  expect(await answer.text()).toBe("OK");
});

test("the connection check names the settings that are missing", async ({ page }) => {
  await signIn(page, "admin");
  await page.getByRole("button", { name: "Check the connection" }).click();
  await expect(page.getByText("The server is missing INSTAGRAM_ACCESS_TOKEN")).toBeVisible();
});

test("each refresh brings another photo to the front, and moving around the site doesn't", async ({ page }) => {
  await fakePictures(page);
  const order = () => page.locator(".roll img").evaluateAll((all) => all.map((img) => new URL((img as HTMLImageElement).src).pathname));
  await page.goto("/events/celestia");
  const before = await order();
  expect(before).toHaveLength(3);
  await expect.poll(() => page.evaluate(() => document.cookie)).toContain("turn=");
  await page.reload();
  const after = await order();
  expect(after).toEqual([before[1], before[2], before[0]]);
  const cookie = () => page.evaluate(() => /turn=\d+/.exec(document.cookie)?.[0]);
  await expect.poll(cookie).toBeTruthy();
  const held = await cookie();
  await page.getByRole("link", { name: "All albums" }).first().click();
  await expect(page).toHaveURL("/archive");
  expect(await cookie()).toBe(held);
});
