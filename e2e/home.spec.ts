import { expect, test, type Page } from "@playwright/test";

/** Scrolls a held scene to a point between its start (0) and its end (1). */
async function scrollScene(page: Page, id: string, progress: number) {
  await page.evaluate(
    ([id, progress]) => {
      const box = document.getElementById(id)!.getBoundingClientRect();
      window.scrollTo({ top: box.top + scrollY + progress * (box.height - innerHeight), behavior: "instant" });
    },
    [id, progress] as const,
  );
}

const sidewaysOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("loads without errors, sideways scroll or layout jumps", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await page.addInitScript(() => {
    const w = window as unknown as { shift: number };
    w.shift = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!e.hadRecentInput) w.shift += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const id of ["top", "latest", "years", "unlock"]) {
    for (const p of [0, 0.5, 1]) {
      await scrollScene(page, id, p);
      await page.waitForTimeout(80);
    }
  }
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.1);
  expect(problems).toEqual([]);
});

test("the chosen frame ends exactly full screen", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, "top", 0.7);
  await expect
    .poll(async () => {
      const box = await page.locator(".sheet-chosen").boundingBox();
      const stage = await page.locator(".sheet-stage").boundingBox();
      return box && stage && Math.max(Math.abs(box.x), Math.abs(box.y - stage.y), Math.abs(box.width - stage.width), Math.abs(box.height - stage.height));
    })
    .toBeLessThan(1.5);
});

test("the film ends with its last frame in view", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, "latest", 1);
  await expect(page.getByRole("heading", { name: "Techno Hunt" })).toBeInViewport({ ratio: 1 });
});

test("dragging the film moves it with the pointer", async ({ page, isMobile }) => {
  test.skip(isMobile, "Playwright's mouse stands in for a desktop pointer");
  await page.goto("/");
  await scrollScene(page, "latest", 0.1);
  const film = page.locator(".film-run");
  await page.waitForTimeout(150);
  const before = (await film.boundingBox())!.x;
  await page.mouse.move(900, 500);
  await page.mouse.down();
  await page.mouse.move(890, 500);
  await page.mouse.move(700, 500, { steps: 6 });
  await expect.poll(async () => before - (await film.boundingBox())!.x).toBeGreaterThan(180);
  await page.mouse.up();
});

test("a year spreads out and closes from the keyboard", async ({ page }) => {
  await page.goto("/");
  const year = page.getByRole("button", { name: "2025\u201326" });
  await year.focus();
  await page.keyboard.press("Enter");
  await expect(year).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#years [aria-live]")).toHaveText(/Innovex.*TechCrunch 3\.0/);
  await expect(page.locator('.print[data-place="spread"]')).toHaveCount(4);
  await page.keyboard.press("Enter");
  await expect(year).toHaveAttribute("aria-expanded", "false");
});

test("scrolling walks through the unlock steps", async ({ page }) => {
  await page.goto("/");
  for (const [p, title] of [[0, "Follow Byte Club"], [0.45, "Send your code"], [1, "Watch it develop"]] as const) {
    await scrollScene(page, "unlock", p);
    const step = page.locator(".unlock-list li[data-on]");
    await expect(step).toContainText(title);
    await expect(step).toHaveCSS("opacity", "1");
  }
  await expect(page.getByText("Unlocking isn\u2019t open yet")).toBeVisible();
});

for (const [width, height] of [[360, 640], [844, 390]] as const) {
  test(`every unlock step can be read at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await scrollScene(page, "unlock", 0);
    const { stage, screen } = await page.locator(".unlock-stage").evaluate((el) => ({
      stage: el.getBoundingClientRect().height,
      screen: getComputedStyle(el).position === "sticky" ? innerHeight : Infinity,
    }));
    expect(stage).toBeLessThanOrEqual(screen);
  });
}

test("the first Tab offers a way past the opening", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the albums" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Fresh out of the camera" })).toBeInViewport();
});

test.describe("less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nothing is held or animated, and everything can still be reached", async ({ page }) => {
    await page.goto("/");
    const held = await page.locator(".sheet-stage, .film-stage, .unlock-stage").evaluateAll((els) => els.map((e) => getComputedStyle(e).position));
    expect(held).toEqual(["relative", "relative", "relative"]);
    // Scroll-linked values still run, but the stylesheet overrides them.
    const playing = await page.evaluate(() => document.getAnimations().filter((a) => a.timeline === document.timeline).length);
    expect(playing).toBe(0);
    await expect(page.locator(".sheet-wall")).toHaveCSS("opacity", "1");

    await scrollScene(page, "latest", 0.5);
    await page.locator(".film-window").evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect(page.getByRole("heading", { name: "Techno Hunt" })).toBeInViewport({ ratio: 0.9 });
    for (const step of await page.locator(".unlock-list li").all()) await expect(step).toHaveCSS("opacity", "1");
    expect(await sidewaysOverflow(page)).toBe(0);
  });
});

test("a missing page says so and leads home", async ({ page }) => {
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Back to Byte Vault" }).click();
  await expect(page).toHaveURL("/");
});
