import { database } from "./db.ts";
import { listSellerAttempts } from "./payment-attempts.ts";
import type { Seller } from "./seller.ts";

type Totals = {
  pending_count: string;
  success_count: string;
  success_total: string;
};

export async function getDashboard(seller: Seller) {
  const db = database();
  const params = [seller.businessId];
  const [totals, recent] = await Promise.all([
    db.query<Totals>(
      `SELECT (
         SELECT count(*) FROM payment_link_status
         WHERE business_id = $1 AND status = 'pending' AND archived_at IS NULL
       ) AS pending_count,
       count(*) AS success_count,
       COALESCE(sum(l.amount_toman), 0) AS success_total
       FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.state = 'success'
         AND a.finished_at >= statement_timestamp() - interval '168 hours'
         AND a.finished_at <= statement_timestamp()`,
      params,
    ),
    listSellerAttempts(seller, { limit: 5 }),
  ]);
  return { totals: totals.rows[0], recent };
}
