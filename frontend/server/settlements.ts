import { demoBankLabel, type BankAccount } from "./bank-accounts.ts";
import { database, transaction } from "./db.ts";
import { demoFinanceEnabled, lockBusinessFinance } from "./demo-finance.ts";
import { isUuid, normalizeAmount } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export const demoDestination = "demo-0001";
export const demoDestinationName = "حساب تأییدشده آزمایشی · ۰۰۰۱";
export const demoSettlementFee = "0";
export const fallbackSettlementAccount = { id: demoDestination, name: demoDestinationName };

export function settlementDestinationLabelSql(fallback: string) {
  // Distribute the demo destinations across the full history, independent of filters and pagination.
  return `CASE WHEN s.destination = 'demo-0001' THEN
    CASE WHEN (s.display_id - 1000) % 3 = 2 THEN 'بانک سامان · ۰۰۰۲'
      ELSE 'بانک ملی ایران · ۰۰۰۱' END
    ELSE coalesce(s.destination_name, ${fallback}) END`;
}

type Settlement = {
  id: string;
  amount_toman: string;
  destination: string;
  destination_name: string;
  state: "pending" | "success" | "failure";
  created_at: Date;
  finished_at: Date | null;
};

export async function getSettlementBalance(seller: Pick<Seller, "businessId">,
  client = database() as Pick<ReturnType<typeof database>, "query">, completed?: { from: string | null; to: string }) {
  const { rows: [totals] } = await client.query<{
    gross: string; pending: string; settled: string; settledInRange: string; asOf: string;
  }>(
    `WITH clock AS (
       SELECT statement_timestamp() AS now,
         (statement_timestamp() AT TIME ZONE 'Asia/Tehran')::date AS today
     ), bounds AS (
       SELECT now,
         $2::date::timestamp AT TIME ZONE 'Asia/Tehran' AS completed_from,
         ((coalesce($3::date, today - 1) + 1)::timestamp AT TIME ZONE 'Asia/Tehran') AS completed_end
       FROM clock
     ), totals AS (
       SELECT
         coalesce(sum(s.amount_toman) FILTER (WHERE s.state = 'pending'), 0) AS pending,
         coalesce(sum(s.amount_toman) FILTER (WHERE s.state = 'success'), 0) AS settled,
         coalesce(sum(s.amount_toman) FILTER (WHERE s.state = 'success' AND s.finished_at < bounds.completed_end
           AND (bounds.completed_from IS NULL OR s.finished_at >= bounds.completed_from)), 0) AS "settledInRange"
       FROM bounds LEFT JOIN settlement s ON s.business_id = $1
     ), payments AS (
       SELECT coalesce(sum(l.amount_toman), 0) AS gross
       FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id CROSS JOIN bounds
       WHERE l.business_id = $1 AND a.state = 'success' AND a.finished_at <= bounds.now
     )
     SELECT payments.*, totals.pending, totals.settled, totals."settledInRange", bounds.now::text AS "asOf"
     FROM bounds CROSS JOIN totals CROSS JOIN payments`,
    [seller.businessId, completed?.from ?? null, completed?.to ?? null],
  );
  const net = BigInt(totals.gross) - BigInt(totals.pending) - BigInt(totals.settled);
  return { ...totals, available: net > BigInt(0) ? String(net) : "0", deficit: net < BigInt(0) ? String(-net) : "0" };
}

export async function getSettlement(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [row] } = await database().query<Settlement>(
    `SELECT id, amount_toman, destination, ${settlementDestinationLabelSql("$3")} AS destination_name, state, created_at, finished_at
     FROM settlement s WHERE business_id = $1 AND id = $2`,
    [seller.businessId, id, demoDestinationName],
  );
  return row ?? null;
}

export async function requestSettlement(seller: Seller, input: { requestId: string; amount: string; destination: string }) {
  if (!demoFinanceEnabled()) return "disabled";
  const amount = normalizeAmount(input.amount);
  if (!isUuid(input.requestId) || (input.destination !== demoDestination && !isUuid(input.destination)) || amount === null) return "invalid";
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const params = [seller.businessId, input.requestId];
    const { rows: [existing] } = await client.query<{ id: string }>("SELECT id FROM settlement WHERE business_id = $1 AND request_id = $2", params);
    if (existing) return existing;
    const { rows: [account] } = await client.query<BankAccount>(
      `SELECT id, name, iban_tail FROM business_bank_account
       WHERE business_id = $1 AND state = 'verified' AND ($2::uuid IS NULL OR id = $2)
       LIMIT 1`,
      [seller.businessId, input.destination === demoDestination ? null : input.destination],
    );
    const destination = account ? { id: account.id, name: demoBankLabel(account) } : fallbackSettlementAccount;
    if (input.destination !== destination.id) return "invalid";
    const balance = await getSettlementBalance(seller, client);
    if (BigInt(amount) > BigInt(balance.available)) return "insufficient";
    const { rows: [created] } = await client.query<{ id: string }>(
      "INSERT INTO settlement (business_id, request_id, amount_toman, destination, destination_name, created_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [...params, amount, destination.id, destination.name, balance.asOf],
    );
    return created;
  });
}

export async function completeSettlement(seller: Seller, id: string, outcome: string) {
  if (!demoFinanceEnabled()) return "disabled";
  if (!isUuid(id) || (outcome !== "success" && outcome !== "failure")) return "invalid";
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const { rows: [item] } = await client.query<Pick<Settlement, "state">>(
      "SELECT state FROM settlement WHERE business_id = $1 AND id = $2", [seller.businessId, id],
    );
    if (!item) return "not-found";
    if (item.state !== "pending") return item.state;
    const balance = await getSettlementBalance(seller, client);
    const state = outcome === "success" && balance.deficit !== "0" ? "failure" : outcome;
    await client.query("UPDATE settlement SET state = $3, finished_at = clock_timestamp() WHERE business_id = $1 AND id = $2",
      [seller.businessId, id, state]);
    return state;
  });
}
