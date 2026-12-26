import { database } from "./db.ts";
import { dashboardRange, shiftDashboardDay } from "./dashboard-range.ts";
import { listSellerAttempts } from "./payment-attempts.ts";
import type { Seller } from "./seller.ts";

type LinkTotals = {
  current_count: string;
  pending_count: string;
  paid_count: string;
  expired_count: string;
  cancelled_count: string;
  archived_count: string;
};

type PaymentDay = {
  day: string;
  success_count: string;
  success_total: string;
  failure_count: string;
};

const recentAttemptLimit = 36;
const zero = BigInt(0);

export async function getDashboard(seller: Seller, range = dashboardRange(), allTime = false) {
  const db = database();
  const [links, payments, recent] = await Promise.all([
    db.query<LinkTotals>(
      `SELECT count(*) FILTER (WHERE archived_at IS NULL) AS current_count,
         count(*) FILTER (WHERE archived_at IS NULL AND status = 'pending') AS pending_count,
         count(*) FILTER (WHERE archived_at IS NULL AND status = 'paid') AS paid_count,
         count(*) FILTER (WHERE archived_at IS NULL AND status = 'expired') AS expired_count,
         count(*) FILTER (WHERE archived_at IS NULL AND status = 'cancelled') AS cancelled_count,
         count(*) FILTER (WHERE archived_at IS NOT NULL) AS archived_count
       FROM payment_link_status WHERE business_id = $1`,
      [seller.businessId],
    ),
    db.query<PaymentDay>(
      `SELECT (a.finished_at AT TIME ZONE 'Asia/Tehran')::date::text AS day,
         count(*) FILTER (WHERE a.state = 'success') AS success_count,
         COALESCE(sum(l.amount_toman) FILTER (WHERE a.state = 'success'), 0) AS success_total,
         count(*) FILTER (WHERE a.state = 'failure') AS failure_count
       FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.state IN ('success', 'failure')
         AND ($2::date IS NULL OR a.finished_at >= ($2::date::timestamp AT TIME ZONE 'Asia/Tehran'))
         AND a.finished_at < (($3::date + 1)::timestamp AT TIME ZONE 'Asia/Tehran')
         AND a.finished_at <= statement_timestamp()
       GROUP BY 1 ORDER BY 1`,
      [seller.businessId, allTime ? null : shiftDashboardDay(range.from, -range.days), range.to],
    ),
    listSellerAttempts(seller, { limit: recentAttemptLimit }),
  ]);
  const linkTotals = links.rows[0];
  const from = allTime ? (payments.rows[0]?.day ?? range.to) : range.from;
  const days = allTime ? Math.round((Date.parse(range.to) - Date.parse(from)) / 86_400_000) + 1 : range.days;
  const amounts = new Map(payments.rows.map(row => [row.day, BigInt(row.success_total)]));
  let successCount = zero;
  let failureCount = zero;
  let successTotal = zero;
  let previousTotal = zero;
  for (const payment of payments.rows) {
    if (payment.day < from) {
      previousTotal += BigInt(payment.success_total);
      continue;
    }
    successCount += BigInt(payment.success_count);
    failureCount += BigInt(payment.failure_count);
    successTotal += BigInt(payment.success_total);
  }
  const bucketSize = days > 31 ? Math.max(7, allTime ? Math.ceil(days / 52) : 7) : 1;
  const revenue = Array.from({ length: Math.ceil(days / bucketSize) }, (_, index) => {
    const offset = index * bucketSize;
    const length = Math.min(bucketSize, days - offset);
    const start = shiftDashboardDay(from, offset);
    const to = shiftDashboardDay(start, length - 1);
    let amount = zero;
    for (let day = 0; day < length; day++) {
      amount += amounts.get(shiftDashboardDay(start, day)) ?? zero;
    }
    return { from: start, to, amount: String(amount) };
  });
  return {
    totals: {
      pending_count: linkTotals.pending_count,
      success_count: String(successCount),
      failure_count: String(failureCount),
      success_total: String(successTotal),
    },
    linkTotals, revenue, previousTotal: String(previousTotal), recent,
  };
}
