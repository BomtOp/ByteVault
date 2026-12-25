/** The sample database the browser tests run against, on the port playwright.config.ts names. */
import { addSamples, serveDatabase } from "../scripts/local-db.mjs";

await serveDatabase(3211, "local-secret", addSamples);
