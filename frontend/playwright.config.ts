import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";
import { loadLocalEnv, testDatabaseUrl } from "./scripts/environment.ts";

loadLocalEnv();
const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./test",
  testMatch: "**/*.spec.ts",
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL,
    channel: "chrome",
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: `${baseURL}/login`,
    env: {
      DATABASE_URL: testDatabaseUrl(),
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
    },
  },
});
