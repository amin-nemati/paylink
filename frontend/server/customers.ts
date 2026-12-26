import { database } from "./db.ts";
import { isUuid } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

type Customer = { id: string; name: string; contact: string | null };
export type CustomerDetails = { email?: string; reference?: string; note?: string };

export const customerMetricsSql = `SELECT count(DISTINCT l.id) AS link_count,
  count(a.id) FILTER (WHERE a.state = 'success') AS paid_count,
  coalesce(sum(l.amount_toman) FILTER (WHERE a.state = 'success'), 0) AS paid_amount,
  max(a.finished_at) FILTER (WHERE a.state = 'success') AS last_paid_at
  FROM payment_link l LEFT JOIN payment_attempt a ON a.link_id = l.id
  WHERE l.business_id = c.business_id AND l.customer_id = c.id`;

export async function listCustomers(seller: Seller) {
  const { rows } = await database().query<Customer>(
    "SELECT id, name, contact FROM customer WHERE business_id = $1 ORDER BY name, id",
    [seller.businessId],
  );
  return rows;
}

export async function listCustomerOptions(seller: Seller, includeArchivedId?: string) {
  const { rows } = await database().query<Pick<Customer, "id" | "name">>(
    `SELECT id, name FROM customer WHERE business_id = $1 AND (archived_at IS NULL OR id = $2::uuid) ORDER BY name, id`,
    [seller.businessId, includeArchivedId && isUuid(includeArchivedId) ? includeArchivedId : null],
  );
  return rows;
}

export async function createCustomer(seller: Seller, name: string, contact?: string, details?: CustomerDetails) {
  if (!name.trim()) throw new Error("نام مشتری الزامی است.");
  const { rows: [customer] } = await database().query<Customer>(
    `INSERT INTO customer (business_id, name, contact, email, reference, note) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, contact`,
    [seller.businessId, name.trim(), contact?.trim() || null, details?.email?.trim() || null,
      details?.reference?.trim() || null, details?.note?.trim() || null],
  );
  return customer;
}

export async function getCustomer(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [customer] } = await database().query<Customer>(
    "SELECT id, name, contact FROM customer WHERE business_id = $1 AND id = $2",
    [seller.businessId, id],
  );
  return customer ?? null;
}

export async function updateCustomer(seller: Seller, id: string, name: string, contact?: string, details?: CustomerDetails) {
  if (!isUuid(id)) return null;
  if (!name.trim()) throw new Error("نام مشتری الزامی است.");
  const { rows: [customer] } = await database().query<Customer>(
    `UPDATE customer SET name = $3, contact = $4,
       email = CASE WHEN $5 THEN $6 ELSE email END, reference = CASE WHEN $5 THEN $7 ELSE reference END,
       note = CASE WHEN $5 THEN $8 ELSE note END
     WHERE business_id = $1 AND id = $2 AND archived_at IS NULL
     RETURNING id, name, contact`,
    [seller.businessId, id, name.trim(), contact?.trim() || null, Boolean(details), details?.email?.trim() || null,
      details?.reference?.trim() || null, details?.note?.trim() || null],
  );
  return customer ?? null;
}

export async function getCustomerProfile(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [customer] } = await database().query<Customer & {
    email: string | null; reference: string | null; note: string | null; created_at: Date | null; archived_at: Date | null;
    link_count: string; paid_count: string; paid_amount: string; last_paid_at: Date | null;
  }>(
    `SELECT c.id, c.name, c.contact, c.email, c.reference, c.note, c.created_at, c.archived_at, stats.*
     FROM customer c CROSS JOIN LATERAL (${customerMetricsSql}) stats WHERE c.business_id = $1 AND c.id = $2`,
    [seller.businessId, id],
  );
  return customer ?? null;
}

export async function setCustomerArchived(seller: Seller, id: string, archived: boolean) {
  if (!isUuid(id)) return false;
  const { rowCount } = await database().query(
    `UPDATE customer SET archived_at = CASE WHEN $3 THEN coalesce(archived_at, clock_timestamp()) ELSE NULL END
     WHERE business_id = $1 AND id = $2`,
    [seller.businessId, id, archived],
  );
  return Boolean(rowCount);
}
