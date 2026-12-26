import type { PoolClient } from "pg";

export function demoFinanceEnabled() {
  try {
    return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(process.env.BETTER_AUTH_URL ?? "").hostname);
  } catch {
    return false;
  }
}

export async function lockBusinessFinance(client: PoolClient, businessId: string) {
  await client.query("SELECT id FROM business WHERE id = $1 FOR NO KEY UPDATE", [businessId]);
}
