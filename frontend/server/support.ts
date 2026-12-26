import type { PoolClient } from "pg";
import { database, transaction } from "./db.ts";
import { demoFinanceEnabled } from "./demo-finance.ts";
import { isUuid } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";
import { ticketAttachmentLimit, ticketOptions, type TicketCategory } from "../lib/ticket-options.ts";

export const supportCategories = {
  links: "لینک پرداخت", transactions: "تراکنش", settlements: "تسویه", account: "حساب کاربری",
} as const;
export const supportedCategoryKeys = Object.keys(supportCategories);
export const ticketStatuses = { open: "باز", answered: "پاسخ‌داده‌شده", closed: "بسته" } as const;

export type Ticket = {
  id: string; number: string; subject: string; category: keyof typeof supportCategories; reference_id: string | null;
  state: keyof typeof ticketStatuses; created_at: Date;
};
type Message = { id: string; sender: "owner" | "demo"; body: string; created_at: Date; attachment_name: string | null };
type Attachment = { name: string; content: Buffer };

function validAttachment(attachment?: Attachment) {
  return !attachment || (attachment.name.length > 0 && attachment.name.length <= 180 &&
    attachment.content.length > 0 && attachment.content.length <= ticketAttachmentLimit);
}

const referenceSources = {
  links: "FROM payment_link l WHERE l.business_id = $1",
  transactions: "FROM payment_attempt_status a JOIN payment_attempt p ON p.id = a.id JOIN payment_link l ON l.id = a.link_id WHERE l.business_id = $1 AND a.status <> 'processing'",
  settlements: "FROM settlement s WHERE s.business_id = $1",
} as const;
const referenceColumns = {
  links: "l.id, l.title, l.amount_toman, l.created_at, l.display_id",
  transactions: "a.id, COALESCE(a.tracking_code, l.title), l.amount_toman, a.created_at, p.display_id",
  settlements: "s.id, COALESCE(s.destination_name, 'درخواست تسویه حساب'), s.amount_toman, s.created_at, s.display_id",
} as const;

export async function linkUnassignedTicketReferences(client: PoolClient, businessId: string, ticketIds?: string[]) {
  const records = (Object.keys(referenceSources) as TicketCategory[]).map(category =>
    `SELECT '${category}' AS category, id, created_at
     FROM (SELECT ${referenceColumns[category]} ${referenceSources[category]}) AS item(id, title, amount, created_at)`,
  ).join(" UNION ALL ");
  const { rows } = await client.query<{ category: TicketCategory; linked: number }>(
    `WITH records AS (${records}), candidates AS (
       SELECT id, category, created_at FROM support_ticket
       WHERE business_id = $1 AND reference_id IS NULL
         AND ($2::uuid[] IS NULL OR id = ANY($2))
     ), chosen AS (
       SELECT t.id AS ticket_id, record.id AS reference_id
       FROM candidates t CROSS JOIN LATERAL (
         SELECT r.id FROM records r WHERE r.category = t.category
         ORDER BY r.created_at > t.created_at,
           abs(extract(epoch FROM r.created_at - t.created_at)), r.id
         LIMIT 1
       ) record
     ), linked AS (
       UPDATE support_ticket t SET reference_id = chosen.reference_id
       FROM chosen WHERE t.id = chosen.ticket_id AND t.reference_id IS NULL
       RETURNING t.category
     )
     SELECT category, count(*)::int AS linked FROM linked GROUP BY category ORDER BY category`,
    [businessId, ticketIds ?? null],
  );
  return rows;
}

export async function getTicketReference(seller: Seller, category: Ticket["category"], id: string | null) {
  if (!id || !isUuid(id) || !Object.hasOwn(ticketOptions, category)) return null;
  const kind = category as TicketCategory;
  const { rows: [reference] } = await database().query<{ display_id: number }>(
    `SELECT display_id FROM (SELECT ${referenceColumns[kind]} ${referenceSources[kind]}) AS item(id)
     WHERE id = $2`, [seller.businessId, id]);
  return reference ?? null;
}

export async function listTicketReferences(seller: Seller, category: TicketCategory, page: number) {
  const { rows } = await database().query<{ id: string; title: string; amount: string; created_at: Date; total: number }>(
    `SELECT item.*, count(*) OVER ()::int AS total
     FROM (SELECT ${referenceColumns[category]} ${referenceSources[category]}) AS item(id, title, amount, created_at)
     ORDER BY created_at DESC, id DESC LIMIT 25 OFFSET $2`, [seller.businessId, (page - 1) * 25],
  );
  return { rows: rows.map(({ id, title, amount, created_at }) => ({ id, title, amount, created_at })), pages: Math.ceil((rows[0]?.total ?? 0) / 25) };
}

export async function listTickets(seller: Seller) {
  const { rows } = await database().query<Ticket & { last_message: Date }>(
    `SELECT t.*, COALESCE((SELECT max(m.created_at) FROM support_message m WHERE m.ticket_id = t.id), t.created_at) AS last_message
     FROM support_ticket t WHERE t.business_id = $1 AND t.category = ANY($2::text[])
     ORDER BY t.created_at DESC, t.number DESC LIMIT 200`, [seller.businessId, supportedCategoryKeys],
  );
  return rows;
}

export async function getTicket(seller: Seller, id: string) {
  if (!isUuid(id)) return null;
  const { rows: [ticket] } = await database().query<Ticket & { attachment_name: string | null }>(
    `SELECT t.*, a.name AS attachment_name FROM support_ticket t
     LEFT JOIN support_ticket_attachment a ON a.ticket_id = t.id
     WHERE t.business_id = $1 AND t.id = $2 AND t.category = ANY($3::text[])`,
    [seller.businessId, id, supportedCategoryKeys]);
  if (!ticket) return null;
  const { rows: messages } = await database().query<Message>(
    `SELECT m.id, m.sender, m.body, m.created_at, a.name AS attachment_name FROM support_message m
     LEFT JOIN support_message_attachment a ON a.message_id = m.id
     WHERE m.ticket_id = $1 ORDER BY m.created_at, m.id`, [id],
  );
  return { ...ticket, messages };
}

export async function getTicketAttachment(seller: Seller, id: string, messageId?: string) {
  if (!isUuid(id) || (messageId !== undefined && !isUuid(messageId))) return null;
  const { rows: [attachment] } = await database().query<Attachment>(
    messageId === undefined
      ? `SELECT a.name, a.content FROM support_ticket_attachment a JOIN support_ticket t ON t.id = a.ticket_id
         WHERE t.business_id = $1 AND t.id = $2 AND t.category = ANY($3::text[])`
      : `SELECT a.name, a.content FROM support_message_attachment a JOIN support_message m ON m.id = a.message_id
         JOIN support_ticket t ON t.id = m.ticket_id
         WHERE t.business_id = $1 AND t.id = $2 AND t.category = ANY($3::text[]) AND m.id = $4`,
    messageId === undefined ? [seller.businessId, id, supportedCategoryKeys] : [seller.businessId, id, supportedCategoryKeys, messageId]);
  return attachment ?? null;
}

export async function createTicket(seller: Seller, subject: string, category: string, body: string, reference: string, attachment?: Attachment) {
  if (!subject.trim() || subject.length > 120 || !Object.hasOwn(ticketOptions, category) ||
    body.length > 2000 || (reference && !isUuid(reference)) ||
    !validAttachment(attachment)) return null;
  return transaction(async client => {
    await client.query("SELECT id FROM business WHERE id = $1 FOR NO KEY UPDATE", [seller.businessId]);
    const { rows: [{ available }] } = await client.query<{ available: boolean }>(
      "SELECT count(*) < 200 AS available FROM support_ticket WHERE business_id = $1 AND category = ANY($2::text[])",
      [seller.businessId, supportedCategoryKeys],
    );
    if (!available) return null;
    if (reference) {
      const kind = category as TicketCategory;
      const statement = `SELECT 1 FROM (SELECT ${referenceColumns[kind]} ${referenceSources[kind]}) AS item WHERE item.id = $2`;
      if (!(await client.query(statement, [seller.businessId, reference])).rowCount) return null;
    }
    const { rows: [{ id }] } = await client.query<{ id: string }>(
      "INSERT INTO support_ticket (business_id, subject, category, reference_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [seller.businessId, subject, category, reference || null],
    );
    if (body.trim()) await client.query("INSERT INTO support_message (ticket_id, sender, body) VALUES ($1, 'owner', $2)", [id, body]);
    if (attachment) await client.query("INSERT INTO support_ticket_attachment (ticket_id, name, content) VALUES ($1, $2, $3)",
      [id, attachment.name, attachment.content]);
    return id;
  });
}

export async function changeTicket(seller: Seller, id: string, operation: string, body: string, attachment?: Attachment) {
  if (!isUuid(id) || !["reply", "demo", "close", "reopen"].includes(operation) ||
    (operation === "demo" && !demoFinanceEnabled()) ||
    (attachment && (operation !== "reply" || !validAttachment(attachment))) ||
    (operation === "reply" && ((!body.trim() && !attachment) || body.length > 2000))) return false;
  return transaction(async client => {
    const { rows: [ticket] } = await client.query<Pick<Ticket, "state">>(
      "SELECT state FROM support_ticket WHERE id = $1 AND business_id = $2 AND category = ANY($3::text[]) FOR UPDATE",
      [id, seller.businessId, supportedCategoryKeys]);
    if (!ticket || (operation === "reopen" ? ticket.state !== "closed" : ticket.state === "closed")) return false;
    if (operation === "reply" || operation === "demo") {
      if (operation === "demo" && ticket.state !== "open") return false;
      const { rows: [{ available }] } = await client.query<{ available: boolean }>(
        "SELECT count(*) < 100 AS available FROM support_message WHERE ticket_id = $1", [id],
      );
      if (!available) return false;
      const { rows: [message] } = await client.query<{ id: string }>(
        "INSERT INTO support_message (ticket_id, sender, body) VALUES ($1, $2, $3) RETURNING id",
        [id, operation === "demo" ? "demo" : "owner", operation === "demo"
          ? "این پیام را شبیه‌ساز ثبت کرد. برای تمرین پیگیری می‌توانید پاسخ تازه اضافه کنید یا تیکت را ببندید." : body]);
      if (attachment) await client.query("INSERT INTO support_message_attachment (message_id, name, content) VALUES ($1, $2, $3)",
        [message.id, attachment.name, attachment.content]);
    }
    const state = operation === "close" ? "closed" : operation === "demo" ? "answered" : "open";
    await client.query("UPDATE support_ticket SET state = $2 WHERE id = $1", [id, state]);
    return true;
  });
}
