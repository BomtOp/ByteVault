import { defineConfig, devices } from "@playwright/test";

const port = 3210;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The build machine draws the 3D without a graphics chip, so two pages at once would only slow each other down.
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  // Tests the production build: run `npm run build` first.
  webServer: [
    { command: "node e2e/database.mjs", port: 3211, reuseExistingServer: false },
    {
      command: `npm start -- -p ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
      env: {
        SUPABASE_URL: "http://127.0.0.1:3211",
        SUPABASE_SECRET_KEY: "local-secret",
        UNLOCK_SECRET: "only-for-the-browser-tests-0000000000",
        DRIVE_COVERS: "",
      },
    },
  ],
});
