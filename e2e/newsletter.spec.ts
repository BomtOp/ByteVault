import { expect, test } from "@playwright/test";

test("the newsletter moves, can be searched and opens full screen", async ({ page }) => {
  await page.goto("/newsletter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sample");
  await expect(page.locator(".flyer")).toHaveCount(14);
  for (const move of ["fan", "deal", "run", "book", "wall"]) await expect(page.locator(`.track.is-${move} .leaf`).first()).toBeAttached();
  const row = page.locator(".run");
  const before = await row.evaluate((el) => el.getBoundingClientRect().left);
  await page.locator(".track.is-run").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + innerHeight, behavior: "instant" }));
  await expect.poll(() => row.evaluate((el) => el.getBoundingClientRect().left)).toBeLessThan(before - 200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  await page.getByRole("searchbox").fill("asha kiran");
  await expect(page.locator(".finder-pages li")).toHaveCount(1);
  await expect(page.locator(".finder-pages mark")).toHaveText("Asha Kiran");
  await page.getByRole("button", { name: "Open page 12" }).click();
  const reader = page.getByRole("dialog", { name: "Sample, page 12 of 40" });
  await expect(reader).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "page 13 of 40" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/newsletter");
});

test("with less motion the newsletter holds still and every page is there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/newsletter");
  await expect(page.locator(".still-row")).toHaveCount(5);
  await expect(page.locator(".flyer")).toHaveCount(0);
  await page.getByRole("button", { name: "Show all 40 pages" }).click();
  await expect(page.locator(".finder-pages li")).toHaveCount(40);
});

test("the home page leads to the newsletter", async ({ page }) => {
  await page.goto("/");
  await page.locator(".nav-bar").getByRole("link", { name: "Newsletter" }).click();
  await expect(page).toHaveURL("/newsletter");
  await page.goBack();
  await page.getByRole("link", { name: "Read the newsletter" }).click();
  await expect(page).toHaveURL("/newsletter");
});

test("an earlier issue is one tap from the newest", async ({ page }) => {
  await page.goto("/newsletter");
  await page.getByRole("navigation", { name: "Other issues" }).getByRole("link", { name: "June 2026" }).click();
  await expect(page).toHaveURL("/newsletter/sample-june-2026");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Early");
  await expect(page.getByRole("navigation", { name: "Other issues" }).getByRole("link", { name: "December 2026" })).toBeVisible();
});

/** A real, tiny PDF: one line of text a page. */
function pdf(lines: string[]) {
  const objects = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Count ${lines.length}/Kids[${lines.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}]>>`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  lines.forEach((line, i) => {
    const text = `BT /F1 24 Tf 20 200 Td (${line}) Tj ET`;
    objects.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 210 297]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${text.length}>>stream\n${text}\nendstream`);
  });
  let body = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const start = body.length; body += `${i + 1} 0 obj${o}endobj\n`; return start; });
  const table = body.length;
  body += `xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`;
  return { name: "issue.pdf", mimeType: "application/pdf", buffer: Buffer.from(body, "latin1") };
}

test("the team adds an issue from a PDF, replaces it and goes back", async ({ page }, info) => {
  await page.goto("/team");
  await page.getByLabel("Email").fill("member@example.com");
  await page.getByLabel("Password").fill("member-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Team pages").getByRole("link", { name: "Newsletter" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Draft");
  await page.getByLabel("Date", { exact: true }).fill(`For ${info.project.name}`);
  await page.getByRole("button", { name: "Add issue" }).click();
  const publish = page.getByRole("button", { name: "Publish" });
  await expect(publish).toBeDisabled();
  const file = page.getByLabel(/PDF/);
  await file.setInputFiles(pdf(["Hello one", "Hello two"]));
  await expect(page.getByText("These 2 pages are in place.")).toBeVisible();
  await file.setInputFiles(pdf(["Hello one", "Hello two", "Hello three"]));
  await expect(page.getByText("These 3 pages are in place.")).toBeVisible();
  await page.getByRole("button", { name: "Go back to the version before (2 pages)" }).click();
  await expect(page.getByText("These 2 pages are in place.")).toBeVisible();
  await file.setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await expect(page.getByText("didn\u2019t open as a PDF")).toBeVisible();
  // Left hidden, so the other tests keep their newest issue. A hidden issue has no page.
  const slug = new URL(page.url()).pathname.split("/").at(-1)!;
  expect((await page.request.get(`/newsletter/${slug}`)).status()).toBe(404);
});
