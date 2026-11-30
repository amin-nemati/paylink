import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { database, transaction } from "./db.ts";
import { archiveRule, isExpiryHours, isUuid, linkStatus, normalizeAmount } from "./payment-rules.ts";
import type { LinkState, LinkStatus } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export type LinkFilters = {
  q: string;
  status: LinkStatus | "";
  archive: "current" | "archived" | "all";
  customerId?: string;
};

type SellerLink = {
  id: string;
  token: string;
  title: string;
  description: string | null;
  amount_toman: string;
  customer_id: string | null;
  created_at: Date;
  expires_at: Date;
  archived_at: Date | null;
  status: LinkStatus;
};

export type PaymentLinkRow = Pick<SellerLink, "id" | "title" | "amount_toman" | "expires_at" | "archived_at" | "status">;

type LinkInput = {
  title: string;
  amount: string;
  description?: string;
  customerId?: string;
  expiryHours?: number;
};

type LockedLink = {
  id: string;
  state: LinkState;
  expires_at: Date;
  archived_at: Date | null;
};

export async function lockLink(client: PoolClient, by: "owner" | "token" | "attempt", value: string, businessId?: string) {
  const condition = {
    owner: "id = $1 AND business_id = $2",
    token: "token = $1",
    attempt: "id = (SELECT link_id FROM payment_attempt WHERE token = $1)",
  }[by];
  const { rows: [link] } = await client.query<LockedLink>(
    `SELECT id, state, expires_at, archived_at FROM payment_link WHERE ${condition} FOR UPDATE`,
    by === "owner" ? [value, businessId] : [value],
  );
  if (!link) return null;

  // Sample database time after acquiring the lock so waiting cannot extend a deadline.
  const { rows: [{ now }] } = await client.query<{ now: Date }>(
    "SELECT date_trunc('milliseconds', clock_timestamp()) AS now",
  );
  return { ...link, now, status: linkStatus(link.state, link.expires_at, now) };
}

export async function createPaymentLink(seller: Seller, input: LinkInput) {
  const title = input.title.trim();
  const amount = normalizeAmount(input.amount);
  if (!title || amount === null) throw new Error("عنوان و مبلغ صحیح تومان الزامی است.");
  if (input.expiryHours !== undefined && !isExpiryHours(input.expiryHours)) {
    throw new Error("مهلت باید به تعداد صحیح ساعت وارد شود.");
  }
  const customerId = input.customerId || null;
  if (customerId && !isUuid(customerId)) throw new Error("مشتری در دسترس نیست.");

  const { rows: [link] } = await database().query<Omit<SellerLink, "status">>(
    `WITH clock AS (SELECT date_trunc('milliseconds', clock_timestamp()) AS now)
     INSERT INTO payment_link
       (business_id, customer_id, token, title, description, amount_toman, created_at, expires_at)
     SELECT b.id, $2, $3, $4, $5, $6, clock.now,
       clock.now + COALESCE($7::integer, b.default_expiry_hours) * interval '1 hour'
     FROM business b CROSS JOIN clock
     WHERE b.id = $1 AND ($2::uuid IS NULL OR EXISTS (
       SELECT 1 FROM customer WHERE business_id = b.id AND id = $2
     ))
     RETURNING id, token, title, description, customer_id, amount_toman, created_at, expires_at, archived_at`,
    [seller.businessId, customerId, randomBytes(32).toString("hex"), title,
      input.description?.trim() || null, amount, input.expiryHours ?? null],
  );
  if (!link) throw new Error("مشتری یا کسب‌وکار در دسترس نیست.");
  return { ...link, status: "pending" as const };
}

export async function getSellerLink(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [link] } = await database().query<SellerLink>(
    `SELECT id, token, title, description, amount_toman, customer_id, created_at,
       expires_at, archived_at, status
     FROM payment_link_status WHERE business_id = $1 AND id = $2`,
    [seller.businessId, id],
  );
  return link ?? null;
}

export async function listPaymentLinks(seller: Seller, filters: LinkFilters) {
  const db = database();
  const customerId = filters.customerId ?? null;
  const { rows } = await db.query<PaymentLinkRow>(
    `SELECT id, title, amount_toman, expires_at, archived_at, status FROM payment_link_status
     WHERE business_id = $1 AND ($2 = '' OR strpos(lower(title), lower($2)) > 0)
       AND ($3 = '' OR status = $3)
       AND ($4 = 'all' OR ($4 = 'archived') = (archived_at IS NOT NULL))
       AND ($5::uuid IS NULL OR customer_id = $5)
     ORDER BY created_at DESC, id DESC`,
    [seller.businessId, filters.q, filters.status, filters.archive, customerId],
  );
  if (rows.length) return { rows, hasLinks: true };
  const { rowCount } = await db.query(
    "SELECT 1 FROM payment_link WHERE business_id = $1 AND ($2::uuid IS NULL OR customer_id = $2) LIMIT 1",
    [seller.businessId, customerId],
  );
  return { rows, hasLinks: Boolean(rowCount) };
}

export async function getLinkPaymentHistory(seller: Seller, id: string) {
  if (!isUuid(id)) return { hasAttempts: false, receiptToken: null };
  const { rows } = await database().query<{ receipt_token: string | null }>(
    `SELECT a.receipt_token FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
     WHERE l.business_id = $1 AND l.id = $2
     ORDER BY a.receipt_token IS NULL LIMIT 1`,
    [seller.businessId, id],
  );
  return { hasAttempts: rows.length !== 0, receiptToken: rows[0]?.receipt_token ?? null };
}

export async function changePaymentLink(seller: Seller, id: string, action: "cancel" | "archive") {
  if (!isUuid(id)) return "not-found";

  return transaction(async (client) => {
    const link = await lockLink(client, "owner", id, seller.businessId);
    if (!link) return "not-found";
    if (action === "cancel" && link.status === "cancelled") return "cancelled";
    if (action === "cancel" && link.status !== "pending") return "not-pending";
    if (action === "archive" && link.archived_at) return "archived";

    let cancel = action === "cancel";
    if (action === "archive" && link.status === "pending") {
      const { rows: [{ has_attempts }] } = await client.query<{ has_attempts: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM payment_attempt WHERE link_id = $1) AS has_attempts",
        [id],
      );
      const rule = archiveRule(link.status, has_attempts);
      if (rule === "cancel-first") return rule;
      cancel = rule === "cancel-and-archive";
    }

    await client.query(
      `UPDATE payment_link SET
         state = CASE WHEN $3 THEN 'cancelled' ELSE state END,
         archived_at = CASE WHEN $4 THEN $5 ELSE archived_at END
       WHERE id = $1 AND business_id = $2`,
      [id, seller.businessId, cancel, action === "archive", link.now],
    );
    if (cancel) {
      await client.query(
        `UPDATE payment_attempt SET state = 'abandoned', finished_at = LEAST(expires_at, $2)
         WHERE link_id = $1 AND state = 'processing'`,
        [id, link.now],
      );
    }
    return action === "archive" ? "archived" : "cancelled";
  });
}

export async function getPublicLink(token: string) {
  const { rows: [link] } = await database().query<{
    display_name: string;
    title: string;
    description: string | null;
    amount_toman: string;
    expires_at: Date;
    status: LinkStatus;
  }>(
    `SELECT b.display_name, l.title, l.description, l.amount_toman, l.expires_at, l.status
     FROM payment_link_status l JOIN business b ON b.id = l.business_id WHERE l.token = $1`,
    [token],
  );
  return link ?? null;
}
