import { database } from "./db.ts";
import type { SellerAttemptSummary } from "./payment-attempts.ts";
import { paymentSearchKey } from "./payment-links.ts";
import { isUuid, type TransactionStatus } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";
import { transactionBounds, type TransactionFilters } from "./transaction-report-filters.ts";

export type TransactionReportRow = SellerAttemptSummary & { attempt_id: string; receipt_token: string | null; display_id: number | null };

const sortOrder = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  highest: "amount_toman DESC, id DESC",
  lowest: "amount_toman ASC, id ASC",
} as const;
export async function listTransactionReport(seller: Seller, filters: TransactionFilters, bounds = transactionBounds(filters), pageSize = 10) {
  const refunds = filters.view === "refunds";
  const order = !refunds && (filters.sort === "newest" || filters.sort === "oldest")
    ? (filters.sort === "newest" ? "created_at DESC, display_id DESC" : "created_at ASC, display_id ASC")
    : sortOrder[filters.sort];
  const columns = refunds
    ? "r.id, r.amount_toman, r.created_at, r.state AS status, r.created_at AS finished_at"
    : "a.id, l.amount_toman, a.created_at, a.status, CASE WHEN a.status = 'abandoned' THEN coalesce(a.finished_at, a.expires_at) ELSE a.finished_at END AS finished_at";
  const { rows } = await database().query<TransactionReportRow & {
    total: number; successful_total: string; has_data: boolean; matched_page: number;
    by_status: Partial<Record<TransactionStatus, { count: number; amount: string }>>;
  }>(
    `WITH scoped AS (
       SELECT ${columns}, a.id AS attempt_id, l.id AS link_id, l.title, l.token AS link_token,
         l.reference, a.tracking_code, a.receipt_token, ${refunds ? "NULL::integer" : "p.display_id"} AS display_id
       FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
       ${refunds ? "JOIN payment_refund r ON r.attempt_id = a.id" : "JOIN payment_attempt p ON p.id = a.id"}
       WHERE l.business_id = $1 AND a.status <> 'processing'
     ), matched AS (
       SELECT * FROM scoped
       WHERE NOT $9::boolean
         AND ($2 = '' OR strpos(${paymentSearchKey("concat_ws(chr(31), title, id::text, attempt_id::text, reference, tracking_code)")}, ${paymentSearchKey("$2")}) > 0
           OR display_id::text = ${paymentSearchKey("$2")})
         AND ($4::date IS NULL OR created_at >= ($4::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($5::date IS NULL OR created_at < (($5::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($6::bigint IS NULL OR amount_toman >= $6)
         AND ($7::bigint IS NULL OR amount_toman <= $7)
         AND ($8::uuid IS NULL OR link_id = $8)
     ), status_totals AS (
       SELECT status, count(*)::integer AS count, sum(amount_toman) AS amount FROM matched GROUP BY status
     ), summary AS (
       SELECT coalesce(sum(count) FILTER (WHERE $3 = '' OR status = $3), 0)::integer AS total,
         coalesce(sum(amount) FILTER (WHERE status = 'success' AND ($3 = '' OR status = $3)), 0) AS successful_total,
         coalesce(jsonb_object_agg(status, jsonb_build_object('count', count, 'amount', amount::text)), '{}'::jsonb) AS by_status
       FROM status_totals
     )
     SELECT p.*, total, successful_total, by_status, EXISTS (SELECT 1 FROM scoped) AS has_data,
       LEAST($10::integer, GREATEST(1, CEIL(total::numeric / $11::integer)::integer)) AS matched_page
     FROM summary LEFT JOIN LATERAL (
       SELECT id, attempt_id, title, amount_toman, created_at, status, link_id, link_token,
         tracking_code, finished_at, receipt_token, display_id FROM matched WHERE $3 = '' OR status = $3
       ORDER BY ${order}
       LIMIT $11 OFFSET (LEAST($10, GREATEST(1, CEIL(total::numeric / $11)::integer)) - 1)::bigint * $11
     ) p ON true
     ORDER BY ${order}`,
    [seller.businessId, filters.q, filters.status, bounds.from, bounds.to, bounds.min, bounds.max,
      isUuid(filters.link) ? filters.link : null,
      bounds.invalid, filters.page, pageSize],
  );
  const [{ total, successful_total, by_status, matched_page, has_data }] = rows;
  return {
    attempts: rows.filter(row => row.id).map(({
      id, attempt_id, title, amount_toman, created_at, status, link_id, link_token,
      tracking_code, finished_at, receipt_token, display_id,
    }) => ({
      id, attempt_id, title, amount_toman, created_at, status, link_id, link_token,
      tracking_code, finished_at, receipt_token, display_id,
    })),
    total,
    successfulTotal: successful_total,
    byStatus: by_status,
    currentPage: matched_page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    hasAttempts: has_data,
    invalid: bounds.invalid,
  };
}
