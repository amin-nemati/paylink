import { dashboardDay } from "./dashboard-range.ts";
import { database, transaction } from "./db.ts";
import { demoFinanceEnabled, lockBusinessFinance } from "./demo-finance.ts";
import { changePaymentLink, createPaymentLink, lockLink } from "./payment-links.ts";
import { isUuid, normalizeAmount } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";
import { parsePersianDate } from "./transaction-date.ts";

type InvoiceItemInput = { title: string; quantity: string; unit: string };
type InvoiceItem = { title: string; quantity: number; unit: number };
type Invoice = {
  id: string; link_id: string; token: string; title: string; amount_toman: string;
  items: InvoiceItem[]; issuer_name: string; customer_name: string | null; note: string | null;
  created_at: Date; due_date: string; cancelled_at: Date | null; expires_at: Date;
  status: "unpaid" | "paid" | "cancelled"; paid_at: Date | null; attempt_id: string | null;
};

export async function createInvoice(seller: Seller, input: {
  requestId: string; title: string; due: string; customerId: string; note: string; items: InvoiceItemInput[];
}) {
  if (!demoFinanceEnabled()) return "disabled";
  const title = input.title.trim();
  const note = input.note.trim();
  const due = parsePersianDate(input.due);
  if (!isUuid(input.requestId) || !title || title.length > 160 || note.length > 2000 ||
      !due || due < dashboardDay(new Date()) || !input.items.length || input.items.length > 20) return "invalid";
  const items: InvoiceItem[] = [];
  let total = BigInt(0);
  for (const item of input.items) {
    const itemTitle = item.title.trim();
    const quantity = normalizeAmount(item.quantity);
    const unit = normalizeAmount(item.unit);
    if (!itemTitle || itemTitle.length > 160 || quantity === null || unit === null) return "invalid-items";
    items.push({ title: itemTitle, quantity, unit });
    total += BigInt(quantity) * BigInt(unit);
  }
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) return "invalid-items";
  if (input.customerId && !isUuid(input.customerId)) return "customer";

  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const { rows: [previous] } = await client.query<{ id: string }>(
      "SELECT id FROM invoice WHERE business_id = $1 AND request_id = $2",
      [seller.businessId, input.requestId],
    );
    if (previous) return previous;
    const customer = input.customerId ? (await client.query<{ name: string }>(
      "SELECT name FROM customer WHERE business_id = $1 AND id = $2 AND archived_at IS NULL FOR SHARE",
      [seller.businessId, input.customerId],
    )).rows[0] : null;
    if (input.customerId && !customer) return "customer";
    const link = await createPaymentLink(seller, {
      title, amount: String(total), customerId: input.customerId,
      dueDate: due,
    }, client);
    const { rows: [invoice] } = await client.query<{ id: string }>(
      `INSERT INTO invoice (business_id, link_id, request_id, issuer_name, customer_name, items, note, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [seller.businessId, link.id, input.requestId, seller.displayName, customer?.name ?? null, JSON.stringify(items), note || null, due],
    );
    return invoice;
  });
}

export async function getInvoice(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [row] } = await database().query<Invoice>(
    `SELECT i.id, i.link_id, l.token, l.title, l.amount_toman, i.items, i.issuer_name, i.customer_name,
       i.note, i.created_at, i.due_date::text, coalesce(i.cancelled_at, l.cancelled_at) AS cancelled_at,
       l.expires_at, a.finished_at AS paid_at, a.id AS attempt_id,
       CASE WHEN l.state = 'paid' THEN 'paid'
         WHEN i.cancelled_at IS NOT NULL OR l.state = 'cancelled' THEN 'cancelled' ELSE 'unpaid' END AS status
     FROM invoice i JOIN payment_link l ON l.id = i.link_id
     LEFT JOIN payment_attempt a ON a.link_id = l.id AND a.state = 'success'
     WHERE i.business_id = $1 AND i.id = $2`,
    [seller.businessId, id],
  );
  return row ?? null;
}

export async function changeInvoice(seller: Seller, id: string, change: { note: string } | { cancel: true }) {
  if (!demoFinanceEnabled() || !isUuid(id) || ("note" in change && change.note.length > 2000)) return "invalid";
  return transaction(async client => {
    const { rows: [invoice] } = await client.query<{ link_id: string; cancelled_at: Date | null }>(
      "SELECT link_id, cancelled_at FROM invoice WHERE business_id = $1 AND id = $2 FOR UPDATE", [seller.businessId, id],
    );
    if (!invoice) return "not-found";
    const link = await lockLink(client, "owner", invoice.link_id, seller.businessId);
    if (!link || link.state === "paid" || link.state === "cancelled" || invoice.cancelled_at) return "locked";
    if ("cancel" in change) {
      if (link.status === "pending") {
        await changePaymentLink(seller, link.id, "cancel", client);
      }
      await client.query("UPDATE invoice SET cancelled_at = clock_timestamp() WHERE business_id = $1 AND id = $2", [seller.businessId, id]);
    } else {
      await client.query("UPDATE invoice SET note = $3 WHERE business_id = $1 AND id = $2", [seller.businessId, id, change.note.trim() || null]);
    }
    return { linkId: link.id };
  });
}
