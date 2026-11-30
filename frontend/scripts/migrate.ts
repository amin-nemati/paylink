import { runner } from "node-pg-migrate";
import { loadLocalEnv, testDatabaseUrl } from "./environment.ts";

loadLocalEnv();
const databaseUrl = process.argv.includes("--test") ? testDatabaseUrl() : process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

void runner({
  databaseUrl,
  dir: "migrations",
  migrationsTable: "paylink_migrations",
  direction: "up",
}).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
