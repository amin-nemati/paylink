import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { database, transaction } from "./db.ts";
import { demoFinanceEnabled, lockBusinessFinance } from "./demo-finance.ts";
import { isUuid, normalizeAmount } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export const sandboxPath = "/api/sandbox/links";
export const receiverPath = "/api/sandbox/webhook";
export const webhookEvents = ["link.created", "link.paid"] as const;
export const sandboxPaymentPath = (id: string) => `/sandbox/pay/${id}`;
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");

const selections = {
  keys: "id, name, prefix, created_at, last_used_at, revoked_at FROM sandbox_key",
  links: "id, title, amount_toman, created_at, paid_at FROM sandbox_link",
  logs: "id, method, status, duration_ms, created_at FROM sandbox_request",
  deliveries: "id, link_id, event, attempts, status, sent_at, received_at, created_at FROM sandbox_delivery",
} as const;
export type SandboxRow = {
  id: string; created_at: Date; title: string; name: string; prefix: string; amount_toman: string;
  last_used_at: Date | null; revoked_at: Date | null; paid_at: Date | null; method: string;
  duration_ms: number; status: number | null; link_id: string; event: string; attempts: number;
  sent_at: Date | null; received_at: Date | null;
};

export async function listSandbox(seller: Seller, kind: keyof typeof selections) {
  const age = kind === "logs" ? "AND created_at >= statement_timestamp() - interval '30 days'" : "";
  const { rows } = await database().query<SandboxRow>(
    `SELECT ${selections[kind]} WHERE business_id = $1 ${age} ORDER BY created_at DESC, id DESC LIMIT 500`, [seller.businessId],
  );
  return rows;
}

export async function changeSandboxKey(seller: Seller, operation: string, value: string) {
  if (!demoFinanceEnabled()) return null;
  if (operation === "create" ? !value || value.length > 80 : !isUuid(value)) return null;
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    let name = value;
    if (operation === "revoke" || operation === "rotate") {
      const { rows: [old] } = await client.query<{ name: string }>(
        "UPDATE sandbox_key SET revoked_at = clock_timestamp() WHERE business_id = $1 AND id = $2 AND revoked_at IS NULL RETURNING name",
        [seller.businessId, value],
      );
      if (!old || operation === "revoke") return old ? { secret: null } : null;
      name = old.name;
    } else if (operation === "create") {
      const { rows: [active] } = await client.query<{ total: number }>(
        "SELECT count(*)::integer AS total FROM sandbox_key WHERE business_id = $1 AND revoked_at IS NULL", [seller.businessId],
      );
      if (active.total >= 20) return null;
    } else return null;
    const secret = `pl_test_${randomBytes(32).toString("base64url")}`;
    await client.query("INSERT INTO sandbox_key (business_id, name, prefix, secret_hash) VALUES ($1, $2, $3, $4)",
      [seller.businessId, name, secret.slice(0, 16), hash(secret)]);
    return { secret };
  });
}

export function sandboxLinkInput(title: unknown, amount: unknown) {
  const name = typeof title === "string" ? title.trim() : "";
  const value = typeof amount === "string" ? normalizeAmount(amount) : null;
  return name && name.length <= 120 && value !== null ? { title: name, amount: value } : null;
}

type SandboxDb = Pick<ReturnType<typeof database>, "query">;
type SandboxPayment = Pick<SandboxRow, "id" | "title" | "amount_toman" | "created_at" | "paid_at">;

export async function getSandboxPayment(id: string) {
  if (!demoFinanceEnabled() || !isUuid(id)) return null;
  const { rows: [record] } = await database().query<SandboxPayment>(
    "SELECT id, title, amount_toman, created_at, paid_at FROM sandbox_link WHERE id = $1", [id],
  );
  return record ?? null;
}

export async function recordSandboxPayment(id: string, businessId: string | null) {
  if (!demoFinanceEnabled() || !isUuid(id)) return false;
  const { rowCount } = await database().query(
    `UPDATE sandbox_link SET paid_at = coalesce(paid_at, clock_timestamp())
     WHERE id = $1 AND ($2::uuid IS NULL OR business_id = $2)`, [id, businessId],
  );
  return rowCount === 1;
}

function publicRecord(record: SandboxPayment) {
  return { ...record, payment_url: new URL(sandboxPaymentPath(record.id), process.env.BETTER_AUTH_URL).href };
}

async function saveLink(client: SandboxDb, businessId: string, input: NonNullable<ReturnType<typeof sandboxLinkInput>>) {
  const { rows: [policy] } = await client.query<{ available: boolean }>(
    "SELECT count(*) < 500 AS available FROM sandbox_link WHERE business_id = $1", [businessId],
  );
  if (!policy.available) return null;
  const { rows: [link] } = await client.query<SandboxPayment>(
    `INSERT INTO sandbox_link (business_id, title, amount_toman) VALUES ($1, $2, $3)
     RETURNING id, title, amount_toman, created_at, paid_at`, [businessId, input.title, input.amount],
  );
  return link;
}

export async function changeSandboxLink(seller: Seller, operation: string, value: string, amount: string) {
  if (!demoFinanceEnabled()) return false;
  if (operation === "paid") return recordSandboxPayment(value, seller.businessId);
  const input = sandboxLinkInput(value, amount);
  if (operation !== "create" || !input) return false;
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    return Boolean(await saveLink(client, seller.businessId, input));
  });
}

export async function sandboxRequest(method: "GET" | "POST", authorization: string | null, payload: unknown, offset: number, start: number) {
  if (!demoFinanceEnabled()) return { status: 404, data: { error: "sandbox_unavailable" } };
  const secret = /^Bearer (pl_test_[A-Za-z0-9_-]{43})$/.exec(authorization ?? "")?.[1];
  if (!secret) return { status: 401, data: { error: "invalid_key" } };
  return transaction(async client => {
    // Match before locking the business, then confirm the key under the same lock as rotation.
    const { rows: [key] } = await client.query<{ business_id: string }>(
      "SELECT business_id FROM sandbox_key WHERE secret_hash = $1 AND revoked_at IS NULL", [hash(secret)],
    );
    if (!key) return { status: 401, data: { error: "invalid_key" } };
    await lockBusinessFinance(client, key.business_id);
    const used = await client.query(
      "UPDATE sandbox_key SET last_used_at = clock_timestamp() WHERE secret_hash = $1 AND revoked_at IS NULL", [hash(secret)],
    );
    if (!used.rowCount) return { status: 401, data: { error: "invalid_key" } };
    let status: number;
    let data: unknown;
    if (method === "GET") {
      const { rows } = await client.query<SandboxPayment>(
        `SELECT id, title, amount_toman, created_at, paid_at FROM sandbox_link WHERE business_id = $1
         ORDER BY created_at DESC, id DESC LIMIT 21 OFFSET $2`, [key.business_id, offset],
      );
      status = 200;
      data = { records: rows.slice(0, 20).map(publicRecord), next_offset: rows.length > 20 ? offset + 20 : null };
    } else {
      const body = payload as { title?: unknown; amount?: unknown } | null;
      const input = sandboxLinkInput(body?.title, body?.amount);
      const record = input ? await saveLink(client, key.business_id, input) : null;
      status = record ? 201 : input ? 409 : 400;
      data = record ? publicRecord(record) : { error: input ? "quota_exceeded" : "invalid_input" };
    }
    await client.query(
      "INSERT INTO sandbox_request (business_id, method, status, duration_ms) VALUES ($1, $2, $3, $4)",
      [key.business_id, method, status, Math.round(performance.now() - start)],
    );
    await client.query(`DELETE FROM sandbox_request WHERE business_id = $1 AND
      (created_at < statement_timestamp() - interval '30 days' OR id IN (
       SELECT id FROM sandbox_request WHERE business_id = $1 ORDER BY created_at DESC, id DESC OFFSET 500
      ))`, [key.business_id]);
    return { status, data };
  });
}

export async function getSandboxWebhook(seller: Seller) {
  const { rows: [config] } = await database().query<{ name: string; enabled: boolean; events: string[]; created_at: Date }>(
    "SELECT name, enabled, events, created_at FROM sandbox_webhook WHERE business_id = $1", [seller.businessId],
  );
  return config;
}

export async function saveSandboxWebhook(seller: Seller, name: string, enabled: boolean, events: string[]) {
  if (!demoFinanceEnabled() || !name || name.length > 80 || !events.length || events.some(event => !webhookEvents.some(item => item === event))) return false;
  await database().query(
    `INSERT INTO sandbox_webhook (business_id, name, enabled, events) VALUES ($1, $2, $3, $4)
     ON CONFLICT (business_id) DO UPDATE SET name = $2, enabled = $3, events = $4`, [seller.businessId, name, enabled, events],
  );
  return true;
}

function signature(body: string, id: string) {
  const key = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(`paylink-sandbox-webhook:${id}`).digest();
  return createHmac("sha256", key).update(body).digest("hex");
}

export async function receiveSandboxWebhook(id: string, body: string, signed: string) {
  if (!demoFinanceEnabled() || !isUuid(id) || !/^[a-f0-9]{64}$/.test(signed)
    || !timingSafeEqual(Buffer.from(signature(body, id)), Buffer.from(signed))) return false;
  const { rowCount } = await database().query(
    `UPDATE sandbox_delivery SET received_at = coalesce(received_at, clock_timestamp())
     WHERE id = $1 AND attempts > 0 AND event = ($2::jsonb ->> 'event') AND link_id::text = ($2::jsonb ->> 'link_id')`, [id, body],
  );
  return rowCount === 1;
}

export async function sendSandboxWebhook(seller: Seller, linkId: string, event: string) {
  if (!demoFinanceEnabled() || !isUuid(linkId) || !webhookEvents.some(item => item === event)) return null;
  const { rows: [delivery] } = await database().query<{ id: string; attempts: number }>(
    `INSERT INTO sandbox_delivery (business_id, link_id, event, attempts, sent_at)
     SELECT l.business_id, l.id, $3, 1, clock_timestamp()
     FROM sandbox_link l JOIN sandbox_webhook w ON w.business_id = l.business_id
     WHERE l.business_id = $1 AND l.id = $2 AND w.enabled AND $3 = ANY(w.events) AND ($3 = 'link.created' OR l.paid_at IS NOT NULL)
     ON CONFLICT (business_id, link_id, event) DO UPDATE SET attempts = sandbox_delivery.attempts + 1,
       sent_at = clock_timestamp(), status = NULL
     WHERE sandbox_delivery.received_at IS NULL AND sandbox_delivery.attempts < 2
       AND (sandbox_delivery.status IS NOT NULL OR sandbox_delivery.sent_at < clock_timestamp() - interval '10 seconds')
     RETURNING id, attempts`, [seller.businessId, linkId, event],
  );
  if (!delivery) return null;
  const body = JSON.stringify({ event, link_id: linkId });
  // This fixed loopback receiver is configured by the host. Seller input never determines the destination.
  const endpoint = new URL(receiverPath, process.env.BETTER_AUTH_URL);
  let status = 0;
  try {
    const response = await fetch(endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(3000),
      headers: { "content-type": "application/json", "x-paylink-delivery": delivery.id, "x-paylink-signature": signature(body, delivery.id) }, body });
    status = response.status;
  } catch {
    // A transport failure is visible in the history and can be retried once.
  }
  await database().query("UPDATE sandbox_delivery SET status = $2 WHERE id = $1 AND attempts = $3",
    [delivery.id, status, delivery.attempts]);
  return status;
}


export async function readSandboxBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks).toString("utf8");
      size += value.byteLength;
      if (size > 4096) {
        void reader.cancel().catch(() => undefined);
        return "";
      }
      chunks.push(value);
    }
  } catch {
    return "";
  } finally {
    reader.releaseLock();
  }
}
