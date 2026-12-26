import type { PoolClient } from "pg";
import { transaction } from "../server/db.ts";
import { lockBusinessFinance } from "../server/demo-finance.ts";
import { fallbackSettlementAccount, getSettlementBalance } from "../server/settlements.ts";

export async function fillDemoDashboardDays(businessId: string, days = 31) {
  return transaction(async client => {
    await lockBusinessFinance(client, businessId);
    return insertDemoPayments(client, businessId, days, false);
  });
}

async function insertDemoPayments(client: PoolClient, businessId: string, days: number, financeHistory: boolean) {
  const batch = financeHistory ? `
       deficits AS (
         SELECT d.day, greatest(0, 9 + (d.day - DATE '2000-01-01') % 4 - count(p.id)) AS needed
         FROM calendar d
         LEFT JOIN LATERAL (
           SELECT a.id FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
           WHERE l.business_id = $1 AND a.state = 'success'
             AND a.finished_at >= (d.day::timestamp AT TIME ZONE 'Asia/Tehran')
             AND a.finished_at < ((d.day + 1)::timestamp AT TIME ZONE 'Asia/Tehran')
             AND a.finished_at <= transaction_timestamp()
         ) p ON true
         GROUP BY d.day
       ), running AS (
         SELECT *, (sum(needed) OVER (ORDER BY day))::bigint AS cumulative
         FROM deficits WHERE needed > 0
       ), batch AS (
         SELECT day, 100 + first_number + position AS n, state,
           start_of_day + (end_of_day - start_of_day)
             * ((15 + ((day - DATE '2000-01-01') * 71 + (first_number + position) * 317) % 970) / 1000.0) AS finished
         FROM running
         CROSS JOIN LATERAL (VALUES
           (1, needed, 'success'),
           (31, cumulative * 5 / 12 - (cumulative - needed) * 5 / 12, 'failure'),
           (61, cumulative / 4 - (cumulative - needed) / 4, 'abandoned')
         ) states(first_number, quantity, state)
         CROSS JOIN LATERAL generate_series(0, quantity - 1) position
         CROSS JOIN LATERAL (SELECT day::timestamp AT TIME ZONE 'Asia/Tehran' AS start_of_day,
           least(transaction_timestamp(), (day + time '23:59:59') AT TIME ZONE 'Asia/Tehran') AS end_of_day) times
       )` : `
       occupied AS (
         SELECT DISTINCT (coalesce(a.finished_at, a.expires_at) AT TIME ZONE 'Asia/Tehran')::date AS day
         FROM payment_attempt_status a JOIN payment_link l ON l.id = a.link_id
         WHERE l.business_id = $1 AND a.status <> 'processing'
           AND coalesce(a.finished_at, a.expires_at) <= transaction_timestamp()
       ), empty_days AS (
         SELECT day, row_number() OVER (ORDER BY day) AS position, count(*) OVER () AS days
         FROM calendar LEFT JOIN occupied USING (day) WHERE occupied.day IS NULL
       ), batch AS (
         SELECT day, n, CASE WHEN n <= 12 * groups THEN 'success'
           WHEN n <= 17 * groups THEN 'failure' ELSE 'abandoned' END AS state,
           least(transaction_timestamp(), (day + time '12:00') AT TIME ZONE 'Asia/Tehran') AS finished
         FROM empty_days
         CROSS JOIN LATERAL (SELECT (days + 11) / 12 AS groups) size
         CROSS JOIN LATERAL generate_series(position, 20 * groups, days) n
       )`;

  const { rowCount } = await client.query(
    `WITH calendar AS (
         SELECT (transaction_timestamp() AT TIME ZONE 'Asia/Tehran')::date - n AS day
         FROM generate_series(0, $2::integer - 1) n
       ), ${batch}, fixtures AS (
         SELECT *, md5($1::uuid::text || CASE WHEN $3::boolean THEN ':demo-history-payment:' ELSE ':demo-day:' END
           || day || ':' || n)::uuid AS id,
           greatest(finished - interval '2 minutes', day::timestamp AT TIME ZONE 'Asia/Tehran') AS started,
           85000 + (n * 137 % 630) * 10000 AS amount FROM batch
       ), links AS (
         INSERT INTO payment_link (id, business_id, customer_id, token, title, amount_toman, created_at, expires_at, state, reference)
         SELECT f.id, $1, c.id, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
           'پرداخت نمونه داشبورد ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
           amount, started, finished + interval '72 hours',
           CASE WHEN state = 'success' THEN 'paid' ELSE 'pending' END,
           CASE WHEN $3::boolean THEN 'DEMO-DAY-' || day || '-' || n END
         FROM fixtures f LEFT JOIN customer c ON $3::boolean AND c.business_id = $1
           AND c.id = md5($1::uuid::text || ':demo-customer:' || (2 + n % 15))::uuid
         ON CONFLICT (id) DO NOTHING RETURNING id, customer_id
       )
       INSERT INTO payment_attempt (id, link_id, token, scenario, state, created_at, expires_at, finished_at, receipt_token, tracking_code, customer_name_snapshot)
       SELECT md5(f.id::text || ':attempt')::uuid, f.id,
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         CASE f.state WHEN 'abandoned' THEN 'abandon' ELSE f.state END, f.state,
         f.started, f.finished + interval '13 minutes', f.finished,
         CASE WHEN f.state = 'success' THEN replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') END,
         CASE WHEN f.state = 'success' THEN upper(left(replace(gen_random_uuid()::text, '-', ''), 24)) END,
         c.name
       FROM fixtures f JOIN links l ON l.id = f.id
       LEFT JOIN customer c ON c.business_id = $1 AND c.id = l.customer_id`, [businessId, days, financeHistory],
  );
  return rowCount ?? 0;
}

async function balanceDemoRevenue(client: PoolClient, businessId: string, days: number) {
  const { rows: [{ adjusted }] } = await client.query<{ adjusted: number }>(
    `WITH calendar AS (
       SELECT (transaction_timestamp() AT TIME ZONE 'Asia/Tehran')::date - n AS day
       FROM generate_series(0, $2::integer - 1) n
     ), receipts AS (
       SELECT d.day, l.id, a.id AS attempt_id, l.reference, l.amount_toman
       FROM calendar d JOIN payment_attempt a
         ON a.finished_at >= (d.day::timestamp AT TIME ZONE 'Asia/Tehran')
         AND a.finished_at < ((d.day + 1)::timestamp AT TIME ZONE 'Asia/Tehran')
       JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.state = 'success' AND a.finished_at <= transaction_timestamp()
     ), candidates AS (
       SELECT p.day, p.id, i.id AS invoice_id,
         18 + get_byte(uuid_send(p.id), 0)^2 / 256 AS weight
       FROM receipts p
       LEFT JOIN LATERAL regexp_matches(p.reference, '^DEMO-DAY-([0-9]{4}-[0-9]{2}-[0-9]{2})-([0-9]{1,3})$') ref(parts) ON true
       LEFT JOIN invoice i ON i.link_id = p.id
       WHERE NOT EXISTS (SELECT FROM payment_refund r WHERE r.attempt_id = p.attempt_id)
         AND (
           (p.attempt_id = md5(p.id::text || ':attempt')::uuid AND (
             p.id = md5($1::uuid::text || ':demo-history-payment:' || ref.parts[1] || ':' || ref.parts[2])::uuid
             OR (p.reference IS NULL AND EXISTS (
               SELECT FROM generate_series(1, 60) n
               WHERE p.id = md5($1::uuid::text || ':demo-day:' || p.day || ':' || n)::uuid
             ))
           ))
           OR (p.reference ~ '^DEMO-L-[0-9]{3}$'
             AND p.id = md5($1::uuid::text || ':demo-link:' || ltrim(right(p.reference, 3), '0'))::uuid
             AND p.attempt_id = md5($1::uuid::text || ':demo-attempt:' || ltrim(right(p.reference, 3), '0') || ':success')::uuid)
         )
         AND (i.id IS NULL OR (
           i.request_id = md5($1::uuid::text || ':demo-history-invoice:' || ref.parts[1])::uuid
           AND jsonb_array_length(i.items) = 1 AND i.items->0->'quantity' = '1'::jsonb
           AND i.items->0->'unit' = to_jsonb(p.amount_toman)
         ))
     ), totals AS (
       SELECT p.day,
         coalesce(sum(p.amount_toman) FILTER (WHERE c.id IS NULL), 0) AS fixed,
         82000000 + ((p.day - DATE '2000-01-01') * 1139 % 4001) * 5000 AS target
       FROM receipts p LEFT JOIN candidates c ON c.id = p.id GROUP BY p.day
     ), weights AS (
       SELECT c.*, t.target - t.fixed AS budget,
         sum(c.weight) OVER (PARTITION BY c.day) AS total_weight
       FROM candidates c JOIN totals t USING (day)
     ), amounts AS (
       SELECT id, invoice_id, greatest(1, round(budget * weight / total_weight / 5000))::bigint * 5000 AS amount
       FROM weights WHERE budget > 0
     ), updated AS (
       UPDATE payment_link l SET amount_toman = a.amount
       FROM amounts a WHERE l.id = a.id AND l.amount_toman <> a.amount
       RETURNING a.invoice_id, l.amount_toman
     ), updated_invoices AS (
       UPDATE invoice i SET items = jsonb_set(i.items, '{0,unit}', to_jsonb(u.amount_toman))
       FROM updated u WHERE i.id = u.invoice_id
     )
     SELECT count(*)::int AS adjusted FROM updated`, [businessId, days],
  );

  const { rows: [coverage] } = await client.query<{ days: number; minimum: number; spread: string; total: string }>(
    `WITH daily AS (
       SELECT (a.finished_at AT TIME ZONE 'Asia/Tehran')::date AS day, sum(l.amount_toman) AS amount, count(*) AS payments
       FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.state = 'success'
         AND a.finished_at >= (((transaction_timestamp() AT TIME ZONE 'Asia/Tehran')::date - ($2::integer - 1))::timestamp AT TIME ZONE 'Asia/Tehran')
         AND a.finished_at <= transaction_timestamp()
       GROUP BY 1
     )
     SELECT count(*)::int AS days, min(payments)::int AS minimum,
       max(amount) - min(amount) AS spread, sum(amount) AS total FROM daily`,
    [businessId, days],
  );
  if (coverage.days !== days || coverage.minimum < 9 ||
      BigInt(coverage.spread) > BigInt(30_000_000) || BigInt(coverage.total) <= BigInt(4_800_000_000)) {
    throw new Error("Could not balance sample revenue within the requested limits");
  }
  return adjusted;
}

export async function fillDemoFinanceHistory(businessId: string) {
  const days = 60;
  return transaction(async client => {
    await lockBusinessFinance(client, businessId);
    const payments = await insertDemoPayments(client, businessId, days, true);
    const adjustedPayments = await balanceDemoRevenue(client, businessId, days);
    const calendar = `SELECT n, day, least(transaction_timestamp(), (day + time '15:00') AT TIME ZONE 'Asia/Tehran') AS created
      FROM generate_series(0, $2::integer - 1) n
      CROSS JOIN LATERAL (SELECT (transaction_timestamp() AT TIME ZONE 'Asia/Tehran')::date - n AS day) d`;
    const { rowCount: invoices } = await client.query(
      `WITH calendar AS (${calendar}), missing AS (
         SELECT d.*, md5($1::uuid::text || ':demo-history-invoice:' || d.day)::uuid AS request_id,
           paid.id AS paid_link_id, paid.amount_toman AS paid_amount, paid.customer_id AS paid_customer_id,
           paid.created_at AS paid_created_at
         FROM calendar d
         LEFT JOIN LATERAL (
           SELECT l.id, l.amount_toman, l.customer_id, l.created_at
           FROM payment_link l JOIN payment_attempt a ON a.link_id = l.id AND a.state = 'success'
           WHERE l.business_id = $1 AND l.reference LIKE 'DEMO-DAY-' || d.day || '-%'
             AND (a.finished_at AT TIME ZONE 'Asia/Tehran')::date = d.day
             AND NOT EXISTS (SELECT FROM invoice i WHERE i.link_id = l.id)
           ORDER BY l.id LIMIT 1
         ) paid ON true
         WHERE NOT EXISTS (SELECT FROM invoice i WHERE i.business_id = $1
           AND (i.created_at AT TIME ZONE 'Asia/Tehran')::date = d.day)
       ), fixtures AS (
         SELECT m.*, md5(m.request_id::text || ':link')::uuid AS new_link_id,
           180000 + (m.n * 197 % 560) * 10000 AS new_amount,
           m.n % 5 = 3 AS cancelled, c.id AS new_customer_id
         FROM missing m LEFT JOIN customer c ON c.business_id = $1
           AND c.id = md5($1::uuid::text || ':demo-customer:' || (2 + m.n % 15))::uuid
       ), links AS (
         INSERT INTO payment_link (id, business_id, customer_id, token, title, amount_toman, created_at, expires_at, state, cancelled_at, reference)
         SELECT new_link_id, $1, new_customer_id,
           replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
           'فاکتور نمونه ' || translate((n + 1)::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
           new_amount, created, ((day + 8)::timestamp AT TIME ZONE 'Asia/Tehran'),
           CASE WHEN cancelled THEN 'cancelled' ELSE 'pending' END,
           CASE WHEN cancelled THEN created END, 'DEMO-INV-' || day
         FROM fixtures WHERE paid_link_id IS NULL ON CONFLICT (id) DO NOTHING RETURNING id
       )
       INSERT INTO invoice (business_id, link_id, request_id, issuer_name, customer_name, items, note, due_date, created_at, cancelled_at)
       SELECT $1, coalesce(f.paid_link_id, l.id), f.request_id, b.display_name, c.name,
         jsonb_build_array(jsonb_build_object('title', 'خدمات یا سفارش آزمایشی', 'quantity', 1, 'unit', coalesce(f.paid_amount, f.new_amount))),
         'داده نمونه برای گزارش‌های داشبورد',
         f.day + CASE WHEN f.paid_link_id IS NULL THEN 7 ELSE 2 END,
         coalesce(f.paid_created_at, f.created),
         CASE WHEN f.paid_link_id IS NULL AND f.cancelled THEN f.created END
       FROM fixtures f JOIN business b ON b.id = $1
       LEFT JOIN links l ON l.id = f.new_link_id
       LEFT JOIN customer c ON c.business_id = $1 AND c.id = coalesce(f.paid_customer_id, f.new_customer_id)
       WHERE f.paid_link_id IS NOT NULL OR l.id IS NOT NULL
       ON CONFLICT (business_id, request_id) DO NOTHING`, [businessId, days],
    );

    const balance = await getSettlementBalance({ businessId }, client);
    const ledgerFunds = BigInt(balance.gross) - BigInt(balance.pending) - BigInt(balance.settled);
    const { rowCount: settlements } = await client.query(
      `WITH calendar AS (${calendar}), missing AS (
         SELECT md5($1::uuid::text || ':demo-history-settlement:' || d.day)::uuid AS request_id, d.created,
           45000 + (d.n * 71 % 390) * 1000 AS amount,
           CASE WHEN d.n = 0 THEN 'pending' WHEN d.n % 7 = 3 THEN 'failure' ELSE 'success' END AS state
         FROM calendar d
         WHERE NOT EXISTS (SELECT FROM settlement s WHERE s.business_id = $1
           AND (s.created_at AT TIME ZONE 'Asia/Tehran')::date = d.day)
       )
       INSERT INTO settlement (business_id, request_id, amount_toman, destination, destination_name, state, created_at, finished_at)
       SELECT $1, request_id, amount, $3, $4, state, created, CASE WHEN state <> 'pending'
         THEN least(transaction_timestamp(), created + interval '30 minutes') END
       FROM missing
       WHERE $5::bigint >= (SELECT coalesce(sum(amount), 0) FROM missing WHERE state <> 'failure')
       ON CONFLICT (business_id, request_id) DO NOTHING`,
      [businessId, days, fallbackSettlementAccount.id, fallbackSettlementAccount.name, ledgerFunds],
    );
    return { payments, adjustedPayments, invoices: invoices ?? 0, settlements: settlements ?? 0 };
  });
}

export async function seedDemoData(businessId: string, { hasStarterData = false } = {}) {
  const firstCustomer = hasStarterData ? 2 : 1;
  const linkCount = hasStarterData ? 175 : 178;
  const firstExtraLink = hasStarterData ? 180 : 179;
  const failureCount = hasStarterData ? 29 : 30;
  await transaction(async client => {
    await lockBusinessFinance(client, businessId);
    await client.query(
      `WITH names AS (
         SELECT ARRAY['آیدا','سارا','مینا','نرگس','نازنین','الهام','کیانا','رویا','مهسا','نیما','آرمان','سینا','علی','کاوه','سامان'] AS given,
                ARRAY['رضایی','مرادی','نوری','کریمی','احمدی','صادقی','بهرامی','اکبری','کاظمی'] AS family
       )
       INSERT INTO customer (id, business_id, name, email, reference, note, created_at, archived_at)
       SELECT md5($1::uuid::text || ':demo-customer:' || n)::uuid, $1::uuid,
         given[1 + (n - $2) % cardinality(given)] || ' ' || family[1 + (n - $2) / cardinality(given)]
           || CASE WHEN $2 = 1 THEN ' (آزمایشی)' ELSE '' END,
         CASE WHEN n % 3 <> 0 THEN 'demo-' || n || '@example.test' END,
         'DEMO-C-' || lpad(n::text, 3, '0'), CASE WHEN n % 4 = 0 THEN 'مشتری آزمایشی برای بررسی سابقه' END,
         transaction_timestamp() - (n % 55 + 45) * interval '1 day',
         CASE WHEN n % 10 = 0 THEN transaction_timestamp() - interval '1 day' END
       FROM generate_series($2::integer, 87) n CROSS JOIN names
       ON CONFLICT (id) DO NOTHING`, [businessId, firstCustomer],
    );

    await client.query(
      `WITH fixtures AS (
         SELECT n, n % 5 AS kind,
           ARRAY['سفارش فروشگاه','خدمات طراحی','ثبت‌نام دوره','پیش‌پرداخت پروژه','سفارش کارگاه'] AS titles,
           CASE WHEN n % 5 = 1 THEN transaction_timestamp() - (24 + n % 24) * interval '1 hour'
             ELSE transaction_timestamp() - (n % 45) * interval '1 day' - interval '8 hours' END AS created
         FROM generate_series(1, $2::integer) n
         UNION ALL
         SELECT n, 4, ARRAY['سفارش فروشگاه'], transaction_timestamp() - interval '6 hours'
         FROM generate_series($4::integer, 180) n
       )
       INSERT INTO payment_link (id, business_id, customer_id, token, title, description, amount_toman,
         created_at, expires_at, state, cancelled_at, archived_at, reference)
       SELECT md5($1::uuid::text || ':demo-link:' || n)::uuid, $1::uuid,
         CASE WHEN n % 4 <> 0 AND (kind <> 1 OR c.archived_at IS NULL) THEN c.id END,
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         titles[1 + n % cardinality(titles)] || ' آزمایشی ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
         CASE WHEN $3 = 1 OR n % 3 = 0 THEN 'داده آزمایشی برای بررسی پرداخت و گزارش‌ها' END,
         90000 + (n * 137 % 630) * 10000,
         created, created + CASE WHEN kind = 2 THEN interval '5 hours' ELSE interval '72 hours' END,
         CASE WHEN kind IN (0, 4) THEN 'paid' WHEN kind = 3 THEN 'cancelled' ELSE 'pending' END,
         CASE WHEN kind = 3 THEN created + interval '5 hours' END,
         CASE WHEN kind <> 1 AND n % 7 = 0 THEN created + interval '6 hours' END,
         'DEMO-L-' || lpad(n::text, 3, '0')
       FROM fixtures LEFT JOIN customer c ON c.business_id = $1::uuid
         AND c.id = md5($1::uuid::text || ':demo-customer:' || ($3::integer + (n - 1) % (88 - $3)))::uuid
       ON CONFLICT (id) DO NOTHING`, [businessId, linkCount, firstCustomer, firstExtraLink],
    );

    await client.query(
      `WITH fixtures AS (
         SELECT n, 'failure' AS status FROM generate_series(2, $2::integer * 2, 2) n
         UNION ALL SELECT n, 'abandoned' FROM generate_series(1, 35, 2) n
         UNION ALL SELECT n, 'success' FROM generate_series(1, $3::integer) n WHERE n % 5 IN (0, 4)
         UNION ALL SELECT n, 'success' FROM generate_series($5::integer, 180) n
       ), retired AS (
         SELECT n, 'failure' AS status FROM generate_series($2::integer * 2 + 2, 156, 2) n
         UNION ALL SELECT n, 'abandoned' FROM generate_series(37, 155, 2) n
         UNION ALL SELECT n, 'processing' FROM generate_series(1, 146, 5) n
       ), removed AS (
         DELETE FROM payment_attempt a USING retired r, payment_link l
         WHERE a.link_id = l.id AND l.business_id = $1::uuid
           AND a.id = md5($1::uuid::text || ':demo-attempt:' || r.n || ':' || r.status)::uuid
           AND a.state <> 'success'
       ), attempts AS (
         SELECT n, status, l.id AS link_id, c.name,
           CASE status WHEN 'success' THEN l.created_at + interval '4 hours'
             ELSE l.created_at + interval '1 hour' END AS started,
           l.expires_at AS link_expires
         FROM fixtures JOIN payment_link l ON l.business_id = $1::uuid
           AND l.id = md5($1::uuid::text || ':demo-link:' || n)::uuid
         LEFT JOIN customer c ON c.business_id = l.business_id AND c.id = l.customer_id
       )
       INSERT INTO payment_attempt (id, link_id, token, scenario, state, created_at, expires_at, finished_at,
         receipt_token, tracking_code, customer_name_snapshot, notify_in_panel)
       SELECT md5($1::uuid::text || ':demo-attempt:' || n || ':' || status)::uuid, link_id,
         replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
         CASE status WHEN 'abandoned' THEN 'abandon' WHEN 'failure' THEN 'failure' ELSE 'success' END,
         status, started, least(link_expires, started + interval '15 minutes'),
         started + interval '2 minutes',
         CASE WHEN status = 'success' THEN replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') END,
         CASE WHEN status = 'success' THEN upper(left(replace(gen_random_uuid()::text, '-', ''), 24)) END,
         name, status = 'success' AND $4::boolean
       FROM attempts
       WHERE started < link_expires
       ON CONFLICT (id) DO NOTHING`, [businessId, failureCount, linkCount, hasStarterData, firstExtraLink],
    );

    await client.query(
      `WITH recent AS (
         SELECT a.id, a.finished_at, row_number() OVER (ORDER BY a.finished_at DESC, a.id DESC) AS position
         FROM generate_series(1, 180) n
         JOIN payment_attempt a ON a.id = md5($1::uuid::text || ':demo-attempt:' || n || ':success')::uuid
         JOIN payment_link l ON l.id = a.link_id
         WHERE l.business_id = $1 AND a.state = 'success'
         ORDER BY a.finished_at DESC, a.id DESC
         LIMIT 6
       )
       UPDATE payment_attempt a
       SET notify_in_panel = true,
         notification_read_at = COALESCE(a.notification_read_at,
           CASE WHEN recent.position % 2 = 0 THEN recent.finished_at END)
       FROM recent WHERE a.id = recent.id`, [businessId],
    );

    const balance = await getSettlementBalance({ businessId }, client);
    const ledgerFunds = BigInt(balance.gross) - BigInt(balance.pending) - BigInt(balance.settled);
    await client.query(
      `WITH fixtures(n, amount, state, age) AS (
         VALUES (1, 850000, 'pending', interval '2 hours'),
           (2, 2400000, 'success', interval '1 day'),
           (3, 420000, 'failure', interval '2 days'),
           (4, 1150000, 'pending', interval '3 days'),
           (5, 3600000, 'success', interval '5 days'),
           (6, 1600000, 'failure', interval '8 days')
       ), requests AS (
         SELECT md5($1::uuid::text || ':demo-settlement:' || n)::uuid AS request_id,
           amount, state, transaction_timestamp() - age AS created
         FROM fixtures
       ), missing AS (
         SELECT * FROM requests r WHERE NOT EXISTS (
           SELECT FROM settlement s WHERE s.business_id = $1 AND s.request_id = r.request_id
         )
       )
       INSERT INTO settlement (business_id, request_id, amount_toman, destination, destination_name, state, created_at, finished_at)
       SELECT $1, request_id, amount, $2, $3, state, created,
         CASE WHEN state <> 'pending' THEN created + interval '30 minutes' END
       FROM missing
       WHERE $4::bigint >= (SELECT coalesce(sum(amount), 0) FROM missing WHERE state <> 'failure')
       ON CONFLICT (business_id, request_id) DO NOTHING`,
      [businessId, fallbackSettlementAccount.id, fallbackSettlementAccount.name, ledgerFunds],
    );
  });
}

