import type { DirectoryFilters, DirectoryStatus } from "./directory-filters.ts";
export { directorySortLabels, directoryUrl, readDirectoryFilters } from "./directory-filters.ts";
export type { DirectoryFilters, DirectoryStatus } from "./directory-filters.ts";
import { customerMetricsSql } from "./customers.ts";
import { database } from "./db.ts";
import { paymentSearchKey } from "./payment-links.ts";
import { normalizeAmount, normalizeDigits } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";
import { demoDestination, demoDestinationName, settlementDestinationLabelSql } from "./settlements.ts";
import { parsePersianDate } from "./transaction-date.ts";

export const settlementStatuses = {
  pending: { label: "در انتظار", color: "warning" },
  success: { label: "موفق", color: "success" },
  failure: { label: "ناموفق", color: "destructive" },
} as const satisfies DirectoryStatus;
export const invoiceStatuses = {
  unpaid: { label: "پرداخت‌نشده", color: "warning" },
  paid: { label: "پرداخت‌شده", color: "success" },
  cancelled: { label: "لغوشده", color: "destructive" },
} as const satisfies DirectoryStatus;
export const customerStatuses = {
  paid: { label: "دارای پرداخت موفق", color: "success" },
  unpaid: { label: "بدون پرداخت موفق", color: "default" },
  archived: { label: "بایگانی‌شده", color: "warning" },
} as const satisfies DirectoryStatus;

const invoiceStatus = `CASE WHEN l.state = 'paid' THEN 'paid'
  WHEN i.cancelled_at IS NOT NULL OR l.state = 'cancelled' THEN 'cancelled' ELSE 'unpaid' END`;
const settlementDestinationLabel = settlementDestinationLabelSql("$13::text");
const sources = {
  settlements: `SELECT s.id, ${settlementDestinationLabel} AS title, s.amount_toman, s.created_at, s.finished_at AS event_at,
    s.state AS status, s.destination AS context, concat_ws(chr(31), s.id, ${settlementDestinationLabel}) AS search_text,
    NULL::text AS contact_tail, NULL::bigint AS payment_count, s.display_id
    FROM settlement s WHERE s.business_id = $1 AND $14::text IS NOT NULL`,
  invoices: `SELECT i.id, l.title, l.amount_toman, i.created_at, (i.due_date::timestamp AT TIME ZONE 'Asia/Tehran') AS event_at,
    ${invoiceStatus} AS status, l.customer_id::text AS context, concat_ws(chr(31), i.id, l.title, i.customer_name) AS search_text,
    NULL::text AS contact_tail, NULL::bigint AS payment_count, NULL::integer AS display_id
    FROM invoice i JOIN payment_link l ON l.id = i.link_id WHERE i.business_id = $1
      AND $13::text IS NOT NULL AND $14::text IS NOT NULL`,
  customers: `SELECT c.id, c.name AS title, stats.paid_amount AS amount_toman, c.created_at, stats.last_paid_at AS event_at,
    CASE WHEN c.archived_at IS NOT NULL THEN 'archived' WHEN stats.paid_count > 0 THEN 'paid' ELSE 'unpaid' END AS status,
    NULL::text AS context, concat_ws(chr(31), c.id, c.name, c.email, c.reference, c.contact,
      CASE WHEN left(c.contact, 3) = '+98' THEN '0' || substr(c.contact, 4) END) AS search_text,
    nullif(right(regexp_replace(coalesce(c.contact, ''), '[^0-9۰-۹٠-٩]', '', 'g'), 4), '') AS contact_tail,
    stats.paid_count AS payment_count, NULL::integer AS display_id
    FROM customer c CROSS JOIN LATERAL (${customerMetricsSql}) stats WHERE c.business_id = $1
      AND $13::text IS NOT NULL AND $14::text IS NOT NULL`,
};
const orders = {
  newest: "created_at DESC NULLS LAST, id DESC",
  oldest: "created_at ASC NULLS LAST, id ASC",
  highest: "amount_toman DESC, id DESC",
  lowest: "amount_toman ASC, id ASC",
  event: "event_at ASC NULLS LAST, id ASC",
  name: "title ASC, id ASC",
  last: "event_at DESC NULLS LAST, id DESC",
} as const;
export async function listDirectory(seller: Seller, kind: keyof typeof sources, filters: DirectoryFilters,
  dates?: { from: string; to: string }, pageSize = 10) {
  const from = dates?.from ?? parsePersianDate(filters.from);
  const to = dates?.to ?? parsePersianDate(filters.to);
  const eventFrom = parsePersianDate(filters.eventFrom);
  const eventTo = parsePersianDate(filters.eventTo);
  const min = normalizeDigits(filters.min) === "0" ? 0 : normalizeAmount(filters.min);
  const max = normalizeDigits(filters.max) === "0" ? 0 : normalizeAmount(filters.max);
  const invalid = Boolean((filters.from && !from) || (filters.to && !to) || (from && to && from > to)
    || (filters.eventFrom && !eventFrom) || (filters.eventTo && !eventTo) || (eventFrom && eventTo && eventFrom > eventTo)
    || (filters.min && min === null) || (filters.max && max === null) || (min !== null && max !== null && min > max));
  const settlementDateOrder = { newest: "display_id DESC", oldest: "display_id ASC" } as const;
  const order = kind === "settlements" && (filters.sort === "newest" || filters.sort === "oldest")
    ? settlementDateOrder[filters.sort] : orders[filters.sort];
  const { rows } = await database().query<{
    id: string; title: string; amount_toman: string; created_at: Date | null; event_at: Date | null; status: string;
    contact_tail: string | null; payment_count: string | null; display_id: number | null;
    total: number; matched_page: number; has_data: boolean; status_counts: Record<string, number>;
  }>(
    `WITH scoped AS (${sources[kind]}),
     matched AS (
       SELECT * FROM scoped
       WHERE NOT $11::boolean AND ($2 = '' OR strpos(${paymentSearchKey("search_text")}, ${paymentSearchKey("$2")}) > 0)
         AND ($4 = '' OR context = $4)
         ${kind === "customers" ? "AND ($3 <> '' OR status <> 'archived')" : ""}
         AND ($5::date IS NULL OR created_at >= ($5::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($6::date IS NULL OR created_at < (($6::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($7::date IS NULL OR event_at >= ($7::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($8::date IS NULL OR event_at < (($8::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND ($9::numeric IS NULL OR amount_toman >= $9)
         AND ($10::numeric IS NULL OR amount_toman <= $10)
     ), filtered AS (
       SELECT * FROM matched WHERE $3 = '' OR status = $3
     ), count AS (
       SELECT count(*)::integer AS total FROM filtered
     ), pages AS (
       SELECT total, LEAST($12::integer, GREATEST(1, CEIL(total::numeric / $15::integer)::integer)) AS matched_page FROM count
     )
     SELECT p.*, total, matched_page, EXISTS (SELECT 1 FROM scoped) AS has_data,
       coalesce((SELECT jsonb_object_agg(status, quantity) FROM
         (SELECT status, count(*)::integer AS quantity FROM matched GROUP BY status) counts), '{}'::jsonb) AS status_counts
     FROM pages LEFT JOIN LATERAL (
       SELECT id, title, amount_toman, created_at, event_at, status, contact_tail, payment_count, display_id FROM filtered
       ORDER BY ${order} LIMIT $15 OFFSET (matched_page - 1)::bigint * $15
     ) p ON true ORDER BY ${order}`,
    [seller.businessId, filters.q, filters.status, filters.context, from, to, eventFrom, eventTo, min, max,
      invalid, filters.page, demoDestinationName, demoDestination, pageSize],
  );
  const [{ total, matched_page, has_data, status_counts }] = rows;
  return {
    rows: rows.filter(row => row.id), total, page: matched_page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)), hasData: has_data, invalid, statusCounts: status_counts,
  };
}
