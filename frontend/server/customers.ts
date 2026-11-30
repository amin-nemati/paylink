import { database } from "./db.ts";
import { isUuid } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

type Customer = { id: string; name: string; contact: string | null };

export async function listCustomers(seller: Seller) {
  const { rows } = await database().query<Customer>(
    "SELECT id, name, contact FROM customer WHERE business_id = $1 ORDER BY name, id",
    [seller.businessId],
  );
  return rows;
}

export async function listCustomerOptions(seller: Seller) {
  const { rows } = await database().query<Pick<Customer, "id" | "name">>(
    "SELECT id, name FROM customer WHERE business_id = $1 ORDER BY name, id",
    [seller.businessId],
  );
  return rows;
}

export async function createCustomer(seller: Seller, name: string, contact?: string) {
  if (!name.trim()) throw new Error("نام مشتری الزامی است.");
  const { rows: [customer] } = await database().query<Customer>(
    `INSERT INTO customer (business_id, name, contact) VALUES ($1, $2, $3)
     RETURNING id, name, contact`,
    [seller.businessId, name.trim(), contact?.trim() || null],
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

export async function updateCustomer(seller: Seller, id: string, name: string, contact?: string) {
  if (!isUuid(id)) return null;
  if (!name.trim()) throw new Error("نام مشتری الزامی است.");
  const { rows: [customer] } = await database().query<Customer>(
    `UPDATE customer SET name = $3, contact = $4 WHERE business_id = $1 AND id = $2
     RETURNING id, name, contact`,
    [seller.businessId, id, name.trim(), contact?.trim() || null],
  );
  return customer ?? null;
}
