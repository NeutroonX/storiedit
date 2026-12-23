import { defineConfig, devices } from "@playwright/test";
import { hashCode } from "./src/lib/server/invite/code";

const PORT = 3210;
/** The same build behind the invite gate, which needs a secret to be on. */
export const LOCKED = { port: 3211, master: "TEST-TEST-TEST-TEST", guest: "GVEST-GVEST-GVEST-1" };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 40_000,
  use: { baseURL: `http://localhost:${PORT}`, serviceWorkers: "block" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true },
    {
      command: `npx next start -p ${LOCKED.port}`,
      port: LOCKED.port,
      reuseExistingServer: true,
      env: { INVITE_SECRET: "only-for-tests", MASTER_CODE_HASHES: [LOCKED.master, LOCKED.guest].map(hashCode).join(",") },
    },
  ],
});
