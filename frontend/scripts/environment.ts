import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

export function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== "/paylink_test") {
    throw new Error("TEST_DATABASE_URL must point to the separate paylink_test database");
  }
  return url;
}

export function loadLocalEnv() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
}

export function configureTestDatabase() {
  loadLocalEnv();
  process.env.DATABASE_URL = testDatabaseUrl();
  process.env.BETTER_AUTH_URL = "http://127.0.0.1:3000";
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
}
