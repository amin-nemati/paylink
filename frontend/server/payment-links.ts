import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { database, transaction } from "./db.ts";
import { getLinkBounds, type LinkFilters } from "./payment-link-filters.ts";
import { archiveRule, isExpiryHours, isUuid, linkStatus, normalizeAmount } from "./payment-rules.ts";
import type { LinkState, LinkStatus } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export type { LinkFilters } from "./payment-link-filters.ts";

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
  cancelled_at: Date | null;
  reference: string | null;
  invoice_id?: string | null;
  status: LinkStatus;
};

export type PaymentLinkRow = Pick<SellerLink, "id" | "title" | "amount_toman" | "expires_at" | "archived_at" | "status"> & {
  display_id: number;
};

type LinkInput = {
  title: string;
  amount: string;
  description?: string;
  customerId?: string;
  expiryHours?: number;
  reference?: string;
  requestId?: string;
  dueDate?: string;
};

export type LinkChange = "cancel" | "archive" | "restore";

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

export async function createPaymentLink(seller: Seller, input: LinkInput, client?: PoolClient) {
  const title = input.title.trim();
  const amount = normalizeAmount(input.amount);
  if (!title || amount === null) throw new Error("عنوان و مبلغ صحیح تومان الزامی است.");
  if (input.expiryHours !== undefined && !isExpiryHours(input.expiryHours)) {
    throw new Error("مهلت باید به تعداد صحیح ساعت وارد شود.");
  }
  const customerId = input.customerId || null;
  if (customerId && !isUuid(customerId)) throw new Error("مشتری در دسترس نیست.");
  if (input.requestId && !isUuid(input.requestId)) throw new Error("شناسه درخواست معتبر نیست.");

  const db = client ?? database();
  const { rows: [link] } = await db.query<Omit<SellerLink, "status">>(
    `WITH clock AS (SELECT date_trunc('milliseconds', clock_timestamp()) AS now)
     INSERT INTO payment_link
       (business_id, customer_id, token, title, description, amount_toman, created_at, expires_at, reference, creation_request_id)
     SELECT b.id, $2, $3, $4, $5, $6, clock.now,
       COALESCE((($10::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'),
         clock.now + COALESCE($7::integer, b.default_expiry_hours) * interval '1 hour'), $8, $9
     FROM business b CROSS JOIN clock
     WHERE b.id = $1 AND ($2::uuid IS NULL OR EXISTS (
       SELECT 1 FROM customer WHERE business_id = b.id AND id = $2 AND archived_at IS NULL FOR SHARE
     ))
       AND ($10::date IS NULL OR (($10::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran') > clock.now)
     ON CONFLICT (business_id, creation_request_id) DO NOTHING
     RETURNING id, token, title, description, customer_id, amount_toman, created_at, expires_at, archived_at, reference, cancelled_at`,
    [seller.businessId, customerId, randomBytes(32).toString("hex"), title,
      input.description?.trim() || null, amount, input.expiryHours ?? null, input.reference?.trim() || null, input.requestId || null, input.dueDate ?? null],
  );
  if (link) return { ...link, status: "pending" as const };
  if (input.requestId) {
    const { rows: [previous] } = await db.query<SellerLink>(
      `SELECT v.id, v.token, v.title, v.description, v.amount_toman, v.customer_id, v.created_at,
         v.expires_at, v.archived_at, v.status, v.reference, v.cancelled_at
       FROM payment_link p JOIN payment_link_status v ON v.id = p.id
       WHERE p.business_id = $1 AND p.creation_request_id = $2`,
      [seller.businessId, input.requestId],
    );
    if (previous) return previous;
  }
  throw new Error("مشتری یا کسب‌وکار در دسترس نیست.");
}

export async function editPaymentLink(seller: Seller, id: string, input: LinkInput) {
  if (!isUuid(id)) return "not-found";
  const title = input.title.trim();
  const amount = normalizeAmount(input.amount);
  if (!title || amount === null || (input.expiryHours !== undefined && !isExpiryHours(input.expiryHours))) {
    return "invalid";
  }
  const customerId = input.customerId || null;
  if (customerId && !isUuid(customerId)) return "customer";

  return transaction(async client => {
    const link = await lockLink(client, "owner", id, seller.businessId);
    if (!link) return "not-found";
    if (link.status !== "pending" || link.archived_at) return "not-editable";
    if (await linkHasAttempts(client, id)) return "not-editable";
    if ((await client.query("SELECT 1 FROM invoice WHERE link_id = $1", [id])).rowCount) return "not-editable";
    if (customerId) {
      const { rowCount } = await client.query(
        `SELECT id FROM customer WHERE business_id = $1 AND id = $2
         AND (archived_at IS NULL OR id = (SELECT customer_id FROM payment_link WHERE id = $3))
         FOR SHARE`,
        [seller.businessId, customerId, id],
      );
      if (!rowCount) return "customer";
    }
    const { rowCount } = await client.query(
      `UPDATE payment_link SET title = $3, amount_toman = $4, description = $5,
         customer_id = CASE WHEN $9::boolean THEN $6 ELSE customer_id END,
         reference = $7, expires_at = COALESCE(clock_timestamp() + $8::integer * interval '1 hour', expires_at)
       WHERE id = $1 AND business_id = $2 AND expires_at > clock_timestamp()`,
      [id, seller.businessId, title, amount, input.description?.trim() || null, customerId,
        input.reference?.trim() || null, input.expiryHours ?? null, input.customerId !== undefined],
    );
    return rowCount ? "updated" : "not-editable";
  });
}

async function linkHasAttempts(client: PoolClient, id: string) {
  const { rows: [{ has_attempts }] } = await client.query<{ has_attempts: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM payment_attempt WHERE link_id = $1) AS has_attempts",
    [id],
  );
  return has_attempts;
}

export async function getSellerLink(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [link] } = await database().query<SellerLink & { display_id: number }>(
    `SELECT l.id, p.display_id, l.token, l.title, l.description, l.amount_toman, l.customer_id, l.created_at,
       l.expires_at, l.archived_at, l.status, l.reference, l.cancelled_at,
       (SELECT i.id FROM invoice i WHERE i.business_id = l.business_id AND i.link_id = l.id) AS invoice_id
     FROM payment_link_status l JOIN payment_link p USING (id) WHERE l.business_id = $1 AND l.id = $2`,
    [seller.businessId, id],
  );
  return link ?? null;
}

const linkOrder = {
  newest: "created_at DESC, display_id DESC",
  oldest: "created_at ASC, display_id ASC",
  highest: "amount_toman DESC, id DESC",
  lowest: "amount_toman ASC, id ASC",
  expiry: "expires_at ASC, id ASC",
} as const;

const searchCharacters = "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩يىكة";
const normalizedCharacters = "01234567890123456789ییکه";
export const paymentSearchKey = (expression: string) =>
  `regexp_replace(translate(lower(${expression}), '${searchCharacters}', '${normalizedCharacters}'), '[[:space:]‌ـ_-]+', '', 'g')`;

export const paymentLinkExportLimit = 10_000;

export async function listPaymentLinks(seller: Seller, filters: LinkFilters, page = 1, limit = 10) {
  const bounds = getLinkBounds(filters);
  const order = filters.sort && Object.hasOwn(linkOrder, filters.sort) ? linkOrder[filters.sort] : linkOrder.newest;
  const pageSize = Math.max(1, Math.min(paymentLinkExportLimit, Math.trunc(limit) || 10));
  const requestedPage = Math.max(1, Math.min(2_147_483_647, Math.trunc(page) || 1));
  const { rows } = await database().query<PaymentLinkRow & {
    total: number;
    has_links: boolean;
    matched_page: number;
  }>(
    `WITH scoped AS (
       SELECT v.*, p.display_id FROM payment_link_status v JOIN payment_link p USING (id) WHERE v.business_id = $1
     ), filtered AS (
       SELECT * FROM scoped
       WHERE ($2 = '' OR strpos(${paymentSearchKey("concat_ws(chr(31), title, id::text, reference)")}, ${paymentSearchKey("$2")}) > 0
         OR display_id::text = ${paymentSearchKey("$2")})
         AND ($3 = '' OR status = $3 OR ($3 = 'inactive' AND status IN ('cancelled', 'expired')))
         AND ($4 = 'all' OR ($4 = 'archived') = (archived_at IS NOT NULL))
         AND NOT $11::boolean
         AND ($5::date IS NULL OR created_at >= ($5::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($6::date IS NULL OR created_at < (($6::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($7::date IS NULL OR expires_at >= ($7::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($8::date IS NULL OR expires_at < (($8::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($9::bigint IS NULL OR amount_toman >= $9)
         AND ($10::bigint IS NULL OR amount_toman <= $10)
     ), total AS (SELECT count(*)::integer AS total FROM filtered)
     SELECT p.*, total,
       EXISTS (SELECT 1 FROM scoped) AS has_links,
       LEAST($12::integer, GREATEST(1, CEIL(total::numeric / $13::integer)::integer)) AS matched_page
     FROM total LEFT JOIN LATERAL (
       SELECT id, display_id, title, amount_toman, expires_at, archived_at, status, created_at FROM filtered
       ORDER BY ${order}
       LIMIT $13 OFFSET (LEAST($12, GREATEST(1, CEIL(total::numeric / $13)::integer)) - 1)::bigint * $13
     ) p ON true
     ORDER BY ${order}`,
    [seller.businessId, filters.q, filters.status, filters.archive,
      bounds.createdFrom, bounds.createdTo, bounds.expiresFrom, bounds.expiresTo, bounds.min, bounds.max,
      bounds.invalid, requestedPage, pageSize],
  );
  const [{ total, has_links, matched_page }] = rows;
  return {
    rows: rows.filter(row => row.id).map(({ id, display_id, title, amount_toman, expires_at, archived_at, status }) =>
      ({ id, display_id, title, amount_toman, expires_at, archived_at, status })),
    hasLinks: has_links, total, currentPage: matched_page,
  };
}

export async function countCurrentPaymentLinks(seller: Seller, filters: LinkFilters) {
  const { createdFrom, createdTo, invalid } = getLinkBounds(filters);
  const { rows } = await database().query<{ status: LinkStatus; count: string }>(
    `SELECT status, count(*) FILTER (
       WHERE NOT $4::boolean
         AND ($2::date IS NULL OR created_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($3::date IS NULL OR created_at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
     ) AS count
     FROM payment_link_status WHERE business_id = $1 AND archived_at IS NULL GROUP BY status`,
    [seller.businessId, createdFrom, createdTo, invalid],
  );
  return rows;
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

export async function changePaymentLink(seller: Seller, id: string, action: LinkChange, existingClient?: PoolClient) {
  if (!isUuid(id)) return "not-found";

  const change = async (client: PoolClient) => {
    const link = await lockLink(client, "owner", id, seller.businessId);
    if (!link) return "not-found";
    if (action === "cancel" && link.status === "cancelled") return "cancelled";
    if (action === "cancel" && link.status !== "pending") return "not-pending";
    if (action === "archive" && link.archived_at) return "archived";
    if (action === "restore") {
      if (link.archived_at) {
        await client.query("UPDATE payment_link SET archived_at = NULL WHERE id = $1 AND business_id = $2", [id, seller.businessId]);
      }
      return "restored";
    }

    let cancel = action === "cancel";
    if (action === "archive" && link.status === "pending") {
      const rule = archiveRule(link.status, await linkHasAttempts(client, id));
      if (rule === "cancel-first") return rule;
      cancel = rule === "cancel-and-archive";
    }

    await client.query(
      `UPDATE payment_link SET
         state = CASE WHEN $3 THEN 'cancelled' ELSE state END,
         cancelled_at = CASE WHEN $3 THEN $5 ELSE cancelled_at END,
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
  };
  return existingClient ? change(existingClient) : transaction(change);
}

export async function getPublicLink(token: string) {
  const { rows: [link] } = await database().query<{
    display_name: string;
    checkout_message: string;
    title: string;
    description: string | null;
    amount_toman: string;
    expires_at: Date;
    status: LinkStatus;
  }>(
    `SELECT b.display_name, b.checkout_message, l.title, l.description, l.amount_toman, l.expires_at, l.status
     FROM payment_link_status l JOIN business b ON b.id = l.business_id WHERE l.token = $1`,
    [token],
  );
  return link ?? null;
}
