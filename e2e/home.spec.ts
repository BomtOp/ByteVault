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
  for (const id of ["top", "latest", "years", "glimpses", "darkroom", "unlock", "campus", "wall"]) {
    for (const p of [0, 0.5, 1]) {
      await scrollScene(page, id, p);
      await page.waitForTimeout(80);
    }
  }
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.1);
  expect(problems).toEqual([]);
});

test("scrolling brings each of the crew to the front", async ({ page }) => {
  await page.goto("/");
  for (const [p, line] of [[0.05, "Every fest."], [0.35, "Every frame."], [0.6, "Every shout."], [0.95, "Every bright idea."]] as const) {
    await scrollScene(page, "top", p);
    await expect(page.locator(".hero-line")).toHaveText(line);
  }
});

test("the cord develops the prints and the sun brings the night", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, "darkroom", 0);
  const cord = page.locator(".cord");
  await cord.focus();
  await page.keyboard.press("Enter");
  await expect(cord).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".torch")).toHaveCSS("opacity", "0");
  const sky = page.getByRole("button", { name: "Night" });
  await sky.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#campus")).toHaveAttribute("data-night", "true");
});

test("Snap takes a photo and can be sent away", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, "years", 0);
  await page.getByRole("button", { name: "Ask Snap to take a photo" }).click();
  await expect(page.locator(".companion-shot")).toBeVisible();
  await page.getByRole("button", { name: "Hide Snap" }).click({ force: true });
  await expect(page.locator(".companion")).toHaveCount(0);
});

test("the wall takes ink and wipes clean", async ({ page, isMobile }) => {
  test.skip(isMobile, "Playwright's mouse stands in for a desktop pointer");
  await page.goto("/");
  const wall = page.getByRole("img", { name: "Wall to draw on" });
  await wall.scrollIntoViewIfNeeded();
  const inked = () => wall.evaluate((el: HTMLCanvasElement) => el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data.some((v, i) => i % 4 === 3 && v > 0));
  const box = (await wall.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 140, { steps: 5 });
  await page.mouse.up();
  expect(await inked()).toBe(true);
  await page.getByRole("button", { name: "Wipe" }).click();
  expect(await inked()).toBe(false);
});

test("without WebGL the crew still shows, as pictures", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : Reflect.apply(real, this, [kind, ...rest]);
    } as typeof real;
  });
  await page.goto("/");
  await expect(page.locator(".hero-flat img")).toHaveCount(4);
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

test("the glimpses can be mixed up, and all of them stay", async ({ page }) => {
  await page.goto("/");
  await scrollScene(page, "glimpses", 0);
  const links = page.locator("#glimpses li a");
  await expect(links).toHaveCount(16);
  const before = await links.allTextContents();
  await page.getByRole("button", { name: "Mix them up" }).click();
  await expect.poll(() => links.allTextContents()).not.toEqual(before);
  expect((await links.allTextContents()).sort()).toEqual([...before].sort());
  // The browser scrolls to where a print is at that moment, so let them land first.
  await expect.poll(() => page.locator("#glimpses li").evaluateAll((all) => all.every((li) => getComputedStyle(li).transform === "none"))).toBe(true);
  await links.last().focus();
  await expect(links.last()).toBeInViewport();
});

test("scrolling walks through the unlock steps", async ({ page }) => {
  await page.goto("/");
  for (const [p, title] of [[0, "Follow Byte Club"], [0.45, "Send your code"], [1, "Watch it develop"]] as const) {
    await scrollScene(page, "unlock", p);
    const step = page.locator(".unlock-list li[data-on]");
    await expect(step).toContainText(title);
    await expect(step).toHaveCSS("opacity", "1");
  }
  // The page is built without a database and learns of the sample one when it refreshes, so either can be true here.
  await expect(page.getByText("Unlocking isn\u2019t open yet").or(page.getByRole("link", { name: "Get my code" }))).toBeVisible();
});

for (const [width, height] of [[360, 640], [844, 390]] as const) {
  test(`every unlock step can be read at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await scrollScene(page, "unlock", 0);
    const { stage, screen } = await page.locator(".unlock-stage").evaluate((el) => ({
      stage: el.getBoundingClientRect().height,
      screen: getComputedStyle(el.parentElement!).position === "sticky" ? innerHeight : Infinity,
    }));
    expect(stage).toBeLessThanOrEqual(screen);
  });
}

test("the first Tab offers a way past the opening", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the albums" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Fresh out of the camera." })).toBeInViewport();
});

test.describe("less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nothing is held or animated, and everything can still be reached", async ({ page }) => {
    await page.goto("/");
    const held = await page.locator(".film-stage, .unlock-hold").evaluateAll((els) => els.map((e) => getComputedStyle(e).position));
    expect(held).toEqual(["relative", "relative"]);
    const hero = await page.locator("#top").evaluate((e) => e.getBoundingClientRect().height - innerHeight);
    expect(hero).toBeLessThanOrEqual(1);
    const playing = await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length);
    expect(playing).toBe(0);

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

test("an album without a cover has no public picture", async ({ request }) => {
  for (const path of ["/covers/innovex?w=640", "/covers/nothing?w=640", "/covers/innovex?w=99999", "/covers/innovex"])
    expect((await request.get(path)).status()).toBe(404);
});

test("albums are one tap away, drawings out of sight rest, and big text isn't cut off", async ({ page }) => {
  await page.goto("/");
  const nav = page.locator(".nav-bar");
  await expect(nav.getByRole("link", { name: "Albums" })).toBeVisible();
  await expect(page.locator("#years")).toHaveAttribute("data-away", "");
  await expect(page.locator("#top")).not.toHaveAttribute("data-away");
  await scrollScene(page, "years", 0);
  await expect(page.locator("#years")).not.toHaveAttribute("data-away");
  await expect(page.locator("#top")).toHaveAttribute("data-away", "");
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  const cut = await nav.evaluate((bar) => {
    const b = bar.getBoundingClientRect();
    return [...bar.querySelectorAll("a")].filter((a) => a.offsetParent).map((a) => a.getBoundingClientRect()).filter((r) => r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1).length;
  });
  expect(cut).toBe(0);
  await nav.getByRole("link", { name: "Albums" }).click();
  await expect(page).toHaveURL(/\/archive$/);
});
