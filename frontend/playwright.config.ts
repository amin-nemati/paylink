import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { loadLocalEnv, testDatabaseUrl } from "./scripts/environment.ts";

loadLocalEnv();
const desktopURL = "http://127.0.0.1:3100";
const mobileURL = "http://127.0.0.1:3101";

export default defineConfig({
  testDir: "./test",
  testMatch: "**/*.spec.ts",
  timeout: 90_000,
  workers: 1,
  use: {
    channel: "chrome",
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { baseURL: desktopURL, viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { baseURL: mobileURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  // Keep the IP-based OTP budget independent for the two browser projects.
  webServer: [desktopURL, mobileURL].map(baseURL => ({
    command: `npm run start -- --hostname 127.0.0.1 --port ${new URL(baseURL).port}`,
    url: `${baseURL}/login`,
    env: {
      DATABASE_URL: testDatabaseUrl(),
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
      PAYLINK_TEST_SMS_DIR: resolve(".paylink-sms", "test"),
    },
  })),
});
