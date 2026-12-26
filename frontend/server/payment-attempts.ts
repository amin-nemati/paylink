import { randomBytes } from "node:crypto";
import { database, transaction } from "./db.ts";
import { lockLink } from "./payment-links.ts";
import { attemptOutcome, isUuid, type AttemptStatus, type Scenario, type TransactionStatus } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

type Settlement = {
  state: AttemptStatus;
  receipt_token: string | null;
  tracking_code: string | null;
};

export type SellerAttemptRow = {
  id: string;
  title: string;
  amount_toman: string;
  created_at: Date;
  status: TransactionStatus;
};

export type SellerAttemptSummary = SellerAttemptRow & {
  link_id: string;
  link_token: string;
  finished_at: Date | null;
  tracking_code: string | null;
};

export async function listSellerAttempts(seller: Seller, filters: {
  status?: TransactionStatus;
  from?: string | null;
  to?: string | null;
  limit?: number;
  linkId?: string;
} = {}) {
  const { rows } = await database().query<SellerAttemptSummary>(
    `SELECT a.id, l.id AS link_id, l.token AS link_token, l.title, l.amount_toman, a.created_at, a.status, a.tracking_code,
       CASE WHEN a.status = 'abandoned' THEN COALESCE(a.finished_at, a.expires_at)
         ELSE a.finished_at END AS finished_at
     FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
     WHERE l.business_id = $1 AND a.status <> 'processing'
       AND ($2::text IS NULL OR a.status = $2)
       AND ($3::date IS NULL OR a.created_at >= ($3::date::timestamp AT TIME ZONE 'Asia/Tehran'))
       AND ($4::date IS NULL OR a.created_at < (($4::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
       AND ($6::uuid IS NULL OR l.id = $6)
     ORDER BY a.created_at DESC, a.id DESC LIMIT $5::integer`,
    [seller.businessId, filters.status ?? null, filters.from ?? null, filters.to ?? null, filters.limit ?? null, filters.linkId ?? null],
  );
  return rows;
}

export async function startPaymentAttempt(linkToken: string, scenario: Scenario) {
  if (scenario !== "success" && scenario !== "failure" && scenario !== "abandon") return null;

  return transaction(async (client) => {
    const link = await lockLink(client, "token", linkToken);
    if (!link || link.status !== "pending" || link.archived_at) return null;

    const { rows: [attempt] } = await client.query<{ token: string; expires_at: Date }>(
      `WITH clock AS (SELECT date_trunc('milliseconds', clock_timestamp()) AS now)
       INSERT INTO payment_attempt (link_id, token, scenario, created_at, expires_at, customer_name_snapshot)
       SELECT l.id, $2, $3, clock.now, LEAST(l.expires_at, clock.now + interval '15 minutes'), c.name
       FROM payment_link l CROSS JOIN clock
       LEFT JOIN customer c ON c.business_id = l.business_id AND c.id = l.customer_id
       WHERE l.id = $1 AND l.expires_at > clock.now
       RETURNING token, expires_at`,
      [link.id, randomBytes(32).toString("hex"), scenario],
    );
    return attempt ?? null;
  });
}

// The attempt token identifies a stored simulation. The caller never supplies its result.
export async function completePaymentAttempt(attemptToken: string) {
  return transaction(async (client) => {
    // Order successful payments and settlement cutoffs under the same business lock.
    await client.query(
      `SELECT b.id FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       JOIN business b ON b.id = l.business_id
       WHERE a.token = $1 AND a.state = 'processing' AND a.scenario = 'success'
       FOR NO KEY UPDATE OF b`, [attemptToken],
    );
    const link = await lockLink(client, "attempt", attemptToken);
    if (!link) return null;

    const { rows: [attempt] } = await client.query<Settlement & { scenario: Scenario; expires_at: Date }>(
      `SELECT state, receipt_token, tracking_code, scenario, expires_at
       FROM payment_attempt WHERE token = $1`,
      [attemptToken],
    );
    if (attempt.state !== "processing") {
      const { state, receipt_token, tracking_code } = attempt;
      return { state, receipt_token, tracking_code };
    }

    const outcome = attemptOutcome(attempt.scenario, link.status, attempt.expires_at, link.now);
    const { rows: [result] } = await client.query<Settlement>(
      `WITH clock AS (SELECT clock_timestamp() AS now),
       decision AS (
         SELECT CASE WHEN clock.now >= LEAST(a.expires_at, l.expires_at)
           THEN 'abandoned' ELSE $2 END AS state, clock.now, b.notify_success, b.notify_failure
         FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
         JOIN business b ON b.id = l.business_id CROSS JOIN clock
         WHERE a.token = $1
       )
       UPDATE payment_attempt a
       SET state = decision.state,
         finished_at = LEAST(decision.now, a.expires_at),
         receipt_token = CASE WHEN decision.state = 'success' THEN $3 END,
         tracking_code = CASE WHEN decision.state = 'success' THEN $4 END,
         notify_in_panel = CASE decision.state WHEN 'success' THEN decision.notify_success
           WHEN 'failure' THEN decision.notify_failure ELSE false END
       FROM decision WHERE a.token = $1
       RETURNING a.state, a.receipt_token, a.tracking_code`,
      [attemptToken, outcome, outcome === "success" ? randomBytes(32).toString("hex") : null,
        outcome === "success" ? randomBytes(12).toString("hex").toUpperCase() : null],
    );
    if (result.state === "success") {
      await client.query("UPDATE payment_link SET state = 'paid' WHERE id = $1", [link.id]);
    }
    return result;
  });
}

export async function getSellerAttempt(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [attempt] } = await database().query<SellerAttemptRow & {
    customer_name: string | null;
    link_id: string;
    link_archived_at: Date | null;
    finished_at: Date | null;
    receipt_token: string | null;
    tracking_code: string | null;
    reference: string | null;
    invoice_id: string | null;
  }>(
    `SELECT a.id, a.link_id, l.title, l.archived_at AS link_archived_at,
       l.amount_toman, a.status, a.created_at, l.reference, coalesce(a.customer_name_snapshot, c.name) AS customer_name,
       CASE WHEN a.status = 'abandoned' THEN COALESCE(a.finished_at, a.expires_at)
         ELSE a.finished_at END AS finished_at,
       a.receipt_token, a.tracking_code,
       (SELECT i.id FROM invoice i WHERE i.business_id = l.business_id AND i.link_id = l.id) AS invoice_id
     FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
     LEFT JOIN customer c ON c.business_id = l.business_id AND c.id = l.customer_id
     WHERE l.business_id = $1 AND a.id = $2 AND a.status <> 'processing'`,
    [seller.businessId, id],
  );
  return attempt ?? null;
}

export async function getPublicAttempt(linkToken: string, attemptToken: string) {
  const { rows: [attempt] } = await database().query<{
    status: AttemptStatus;
    scenario: Scenario;
    receipt_token: string | null;
  }>(
    `SELECT a.status, a.scenario, a.receipt_token
     FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
     WHERE l.token = $1 AND a.token = $2`,
    [linkToken, attemptToken],
  );
  return attempt ?? null;
}

export async function getPublicReceipt(receiptToken: string) {
  const { rows: [receipt] } = await database().query<{
    display_name: string;
    title: string;
    amount_toman: string;
    finished_at: Date;
    tracking_code: string;
  }>(
    `SELECT b.display_name, l.title, l.amount_toman, a.finished_at, a.tracking_code
     FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
     JOIN business b ON b.id = l.business_id
     WHERE a.receipt_token = $1 AND a.state = 'success'`,
    [receiptToken],
  );
  return receipt ?? null;
}
