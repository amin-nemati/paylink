import { database } from "./db.ts";
import { dashboardRange, shiftDashboardDay } from "./dashboard-range.ts";
import { paymentSearchKey } from "./payment-links.ts";
import { demoDestination, demoDestinationName } from "./settlements.ts";
import { readTransactionFilters, transactionBounds, transactionSortLabels } from "./transaction-report-filters.ts";
import { parsePersianDate } from "./transaction-date.ts";
import type { Seller } from "./seller.ts";

export const reportLabels = {
  revenue: "گزارش درآمد", transactions: "گزارش تراکنش‌ها", settlements: "گزارش تسویه‌ها",
  links: "عملکرد لینک‌ها",
};
export type ReportKind = keyof typeof reportLabels;
export const reportStatuses = {
  revenue: { day: "روزانه", week: "هفتگی", month: "ماهانه میلادی" },
  transactions: { success: "موفق", failure: "ناموفق", abandoned: "رهاشده" },
  settlements: { success: "موفق", failure: "ناموفق", pending: "در انتظار" },
  links: { pending: "فعال", paid: "پرداخت‌شده", expired: "منقضی‌شده", cancelled: "لغوشده" },
} satisfies Record<ReportKind, Record<string, string>>;

const sources = {
  transactions: `SELECT a.id::text, l.title, a.status, l.amount_toman AS amount, a.created_at AS dated,
    a.finished_at AS activity, 0 AS payments, 0 AS refunds,
    concat_ws(' ', a.id, l.title, l.reference, a.tracking_code) AS search
    FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
    WHERE l.business_id = $1 AND a.status <> 'processing' AND a.created_at >= bounds.start_at AND a.created_at < bounds.end_at`,
  settlements: `SELECT s.id::text, coalesce(s.destination_name, CASE WHEN s.destination = $9 THEN $10 ELSE 'حساب ثبت‌شده' END) AS title,
    s.state AS status, s.amount_toman AS amount, s.created_at AS dated, s.finished_at AS activity,
    0 AS payments, 0 AS refunds, concat_ws(' ', s.id, coalesce(s.destination_name, CASE WHEN s.destination = $9 THEN $10 ELSE 'حساب ثبت‌شده' END)) AS search
    FROM settlement s WHERE s.business_id = $1 AND s.created_at >= bounds.start_at AND s.created_at < bounds.end_at`,
  links: `SELECT l.id::text, l.title, l.status, CASE WHEN l.status = 'paid' THEN l.amount_toman ELSE 0 END AS amount,
    l.created_at AS dated, greatest(l.created_at, l.cancelled_at, stats.last_attempt) AS activity,
    CASE WHEN l.status = 'paid' THEN 1 ELSE 0 END AS payments, 0 AS refunds,
    concat_ws(' ', l.id, l.title, l.reference) AS search
    FROM payment_link_status l CROSS JOIN LATERAL (
      SELECT max(coalesce(a.finished_at, a.created_at)) AS last_attempt FROM payment_attempt a WHERE a.link_id = l.id
    ) stats WHERE l.business_id = $1 AND l.created_at >= bounds.start_at AND l.created_at < bounds.end_at`,
  revenue: `SELECT bucket::date::text AS id, bucket::date::text AS title, '' AS status,
    sum(gross) - sum(refunds) AS amount, bucket AT TIME ZONE 'Asia/Tehran' AS dated, null::timestamptz AS activity,
    sum(payments) AS payments, sum(refunds) AS refunds, bucket::date::text AS search
    FROM (
      SELECT date_trunc($8, a.finished_at AT TIME ZONE 'Asia/Tehran') AS bucket, l.amount_toman AS gross, 0 AS refunds, 1 AS payments
      FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
      WHERE l.business_id = $1 AND a.state = 'success' AND a.finished_at >= bounds.start_at AND a.finished_at < least(bounds.end_at, statement_timestamp())
      UNION ALL
      SELECT date_trunc($8, r.created_at AT TIME ZONE 'Asia/Tehran'), 0, r.amount_toman, 0
      FROM payment_refund r JOIN payment_attempt a ON a.id = r.attempt_id JOIN payment_link l ON l.id = a.link_id
      WHERE l.business_id = $1 AND r.state = 'success' AND r.created_at >= bounds.start_at AND r.created_at < bounds.end_at
    ) events GROUP BY bucket`,
};
const orders = {
  newest: "dated DESC NULLS LAST, id DESC", oldest: "dated ASC NULLS LAST, id ASC",
  highest: "amount DESC, id ASC", lowest: "amount ASC, id ASC", count: "payments DESC, id ASC",
  last: "activity DESC NULLS LAST, id ASC",
} as const;
export const reportSorts = { ...transactionSortLabels, count: "تعداد پرداخت", last: "آخرین فعالیت" };

type Params = Record<string, string | string[] | undefined>;
export function reportFilters(kind: ReportKind, params: Params) {
  const { q, min, max } = readTransactionFilters(params);
  const bounds = transactionBounds({ ...readTransactionFilters({}), min, max });
  const sort = String(params.sort ?? "");
  const category = String(params.category ?? "");
  return {
    q, min, max, bounds, range: dashboardRange(params),
    sort: Object.hasOwn(orders, sort) ? sort as keyof typeof orders : "newest" as const,
    category: Object.hasOwn(reportStatuses[kind], category) ? category : kind === "revenue" ? "day" : "",
    page: readTransactionFilters(params).page,
  };
}

export const reportExportLimit = 10_000;
export type ReportRow = { id: string; title: string; status: string; amount: string; dated: string | null;
  activity: string | null; payments: string; refunds: string };
type Summary = { status: string; count: string; amount: string; payments: string; refunds: string };
type Point = { label: string; value: string };
type ReportResult = { rows: ReportRow[]; summary: Summary[]; points: Point[]; total: number; hasData: boolean };
const pageSize = 10;

export function reportPageCount(total: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}

export async function listReport(seller: Seller, kind: ReportKind, filters: ReturnType<typeof reportFilters>, mode?: "export" | "previous") {
  const { range, bounds, q, page, category } = filters;
  const previous = mode === "previous";
  const size = mode === "export" ? reportExportLimit + 1 : previous ? 0 : pageSize;
  const order = orders[filters.sort];
  const bucket = kind === "revenue" ? category : "day";
  const status = kind === "revenue" ? "" : category;
  const chart = kind === "transactions"
    ? "SELECT status AS label, count(*)::text AS value FROM filtered GROUP BY status ORDER BY status"
    : kind === "revenue" || kind === "settlements"
      ? `SELECT (dated AT TIME ZONE 'Asia/Tehran')::date::text AS label, sum(amount)::text AS value
         FROM filtered ${kind === "settlements" ? "WHERE status = 'success'" : ""} GROUP BY 1 ORDER BY 1`
      : "SELECT status AS label, count(*)::text AS value FROM filtered GROUP BY status ORDER BY status";
  const periodSearch = kind === "revenue" ? "OR id = $11" : "";
  const { rows: [result] } = await database().query<ReportResult>(
    `WITH bounds AS (
      SELECT $2::date::timestamp AT TIME ZONE 'Asia/Tehran' AS start_at,
        ($3::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran' AS end_at
      WHERE $8::text IS NOT NULL AND $9::text IS NOT NULL AND $10::text IS NOT NULL AND $11::text IS NOT NULL
    ), scoped AS (SELECT source.* FROM bounds CROSS JOIN LATERAL (${sources[kind]}) source),
    filtered AS (
      SELECT * FROM scoped WHERE NOT $12::boolean
        AND ($4 = '' OR strpos(${paymentSearchKey("search")}, ${paymentSearchKey("$4")}) > 0 ${periodSearch})
        AND ($5 = '' OR status = $5)
        AND ($6::numeric IS NULL OR amount >= $6) AND ($7::numeric IS NULL OR amount <= $7)
    ), totals AS (SELECT count(*)::integer AS total FROM filtered),
    summary AS (
      SELECT status, count(*)::text AS count, sum(amount)::text AS amount, sum(payments)::text AS payments,
        sum(refunds)::text AS refunds FROM filtered GROUP BY status
    ), points AS (${chart}), matched AS (
      SELECT id, title, status, amount::text, dated, activity, payments::text, refunds::text,
        row_number() OVER (ORDER BY ${order}) AS position FROM filtered ORDER BY position
      LIMIT $13 OFFSET CASE WHEN $13 = 10 THEN (LEAST($14, GREATEST(1, (SELECT CEIL(total::numeric / 10)::integer FROM totals))) - 1)::bigint * 10 ELSE 0 END
    )
    SELECT total, EXISTS(SELECT 1 FROM scoped) AS "hasData", coalesce((SELECT jsonb_agg(to_jsonb(matched) - 'position' ORDER BY position) FROM matched), '[]') AS rows,
      coalesce((SELECT jsonb_agg(summary) FROM summary), '[]') AS summary,
      coalesce((SELECT jsonb_agg(points ORDER BY label) FROM points), '[]') AS points FROM totals`,
    [seller.businessId, previous ? shiftDashboardDay(range.from, -range.days) : range.from,
      previous ? shiftDashboardDay(range.from, -1) : range.to, q, status, bounds.min, bounds.max,
      bucket, demoDestination, demoDestinationName, parsePersianDate(q) ?? "", Boolean(range.error || bounds.invalid), size, page],
  );
  return result;
}



