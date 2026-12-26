import { randomBytes } from "node:crypto";
import { getAuth } from "../server/auth.ts";
import { demoPhone, normalizePhone } from "../lib/phone-number.ts";
import { createCustomer } from "../server/customers.ts";
import { database, transaction } from "../server/db.ts";
import { completePaymentAttempt, startPaymentAttempt } from "../server/payment-attempts.ts";
import { createPaymentLink } from "../server/payment-links.ts";
import type { Scenario } from "../server/payment-rules.ts";
import { getSeller } from "../server/seller.ts";
import { fillDemoDashboardDays, fillDemoFinanceHistory, seedDemoData } from "./demo-data.ts";
import { seedDemoSupportTickets } from "./demo-support-tickets.ts";
import { loadLocalEnv } from "./environment.ts";
import { isUuid } from "../server/payment-rules.ts";
import { linkUnassignedTicketReferences } from "../server/support.ts";

async function seed() {
  loadLocalEnv();
  const url = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL);
  if (process.env.NODE_ENV === "production" || !url ||
      !["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/paylink") {
    throw new Error("Demo seed requires the local development paylink database");
  }

  const args = process.argv.slice(2);
  if (args[0] === "--link-ticket-records") {
    if (args.length !== 2 || !isUuid(args[1])) {
      throw new Error("Provide an existing ticket ID with --link-ticket-records <ticket-id>");
    }
    const db = database();
    try {
      await transaction(async client => {
        const { rows: [ticket] } = await client.query<{ business_id: string }>(
          "SELECT business_id FROM support_ticket WHERE id = $1", [args[1]],
        );
        if (!ticket) throw new Error("Development ticket not found");
        console.table(await linkUnassignedTicketReferences(client, ticket.business_id));
      });
    } finally { await db.end(); }
    return;
  }
  if (args[0] === "--session") {
    const phone = args.length === 3 && args[1] === "--phone" && normalizePhone(args[2]);
    if (!phone) throw new Error("Provide a local account with --session --phone <mobile>");
    const db = database();
    try {
      const { rowCount } = await db.query(
        `INSERT INTO session (id, token, "userId", "userAgent", "createdAt", "updatedAt", "expiresAt")
         SELECT md5(u.id || ':demo-session'), $2, u.id, 'Mozilla/5.0 (Android) Firefox/130 PaylinkDemoSession',
           now(), now(), now() + interval '7 days'
         FROM "user" u JOIN business b ON b.owner_id = u.id
         WHERE u."phoneNumber" = $1 AND u."phoneNumberVerified"
         ON CONFLICT (id) DO UPDATE SET token = EXCLUDED.token, "createdAt" = EXCLUDED."createdAt",
           "updatedAt" = EXCLUDED."updatedAt", "expiresAt" = EXCLUDED."expiresAt"
         WHERE session."expiresAt" <= now()`, [phone, randomBytes(32).toString("base64url")],
      );
      console.log(rowCount ? "Revocable demo session added." : "No new session added (existing session or no matching account).");
    } finally { await db.end(); }
    return;
  }
  if (args[0] === "--support-tickets") {
    if (args.length !== 2 || !isUuid(args[1])) {
      throw new Error("Provide the development business ID with --support-tickets <business-id>");
    }
    const db = database();
    try {
      console.log("Support sample tickets added:", await seedDemoSupportTickets(args[1]));
    } finally { await db.end(); }
    return;
  }
  const todayOnly = args[0] === "--today";
  if (todayOnly) args.shift();
  if (!todayOnly && args.length === 1 && ["--dashboard-days", "--finance-history"].includes(args[0])) {
    const db = database();
    try {
      const { rows } = await db.query<{ id: string }>(
        `SELECT b.id FROM business b JOIN payment_link l ON l.business_id = b.id
         AND l.id = md5(b.id::text || ':demo-link:1')::uuid`,
      );
      for (const { id } of rows) {
        console.log("Dashboard sample data added:", args[0] === "--finance-history"
          ? await fillDemoFinanceHistory(id) : await fillDemoDashboardDays(id));
      }
    } finally { await db.end(); }
    return;
  }
  if (todayOnly || args.length) {
    const phone = args.length === 2 && args[0] === "--phone" && normalizePhone(args[1]);
    if (!phone || phone === demoPhone) throw new Error("Provide an existing development account with --phone <mobile>");
    const db = database();
    try {
      const { rows: [business] } = await db.query<{ id: string }>(
        `SELECT b.id FROM business b JOIN "user" u ON u.id = b.owner_id
         WHERE u."phoneNumber" = $1 AND u."phoneNumberVerified"`, [phone],
      );
      if (!business) throw new Error("Verified development account not found");
      if (todayOnly) {
        console.log("Today's sample payments added:", await fillDemoDashboardDays(business.id, 1));
      } else {
        await seedDemoData(business.id);
        console.log("Sample data available in the selected development account.");
      }
    } finally { await db.end(); }
    return;
  }

  const password = process.env.PAYLINK_DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error("Set PAYLINK_DEMO_PASSWORD before seeding");
  const email = "demo@paylink.test";
  const db = database();
  const lock = await db.connect();
  try {
    await lock.query("SELECT pg_advisory_lock(721001)");
    const { rowCount } = await db.query('SELECT 1 FROM "user" WHERE email = $1', [email]);
    const response = rowCount
      ? await getAuth().api.signInEmail({ body: { email, password }, asResponse: true })
      : await getAuth().api.signUpEmail({
        body: { email, password, name: "صاحب حساب نمونه", businessName: "فروشگاه نمونه" },
        asResponse: true,
      });
    if (response.ok) await db.query(
      'UPDATE "user" SET "phoneNumber" = $1, "phoneNumberVerified" = true WHERE email = $2',
      [demoPhone, email],
    );
    const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
    const seller = cookie && await getSeller(new Headers({ cookie }));
    if (!seller) throw new Error("Could not sign in to the demo account");

    const { rows: [existing] } = await db.query<{ id: string }>(
      "SELECT id FROM customer WHERE business_id = $1 AND name = $2 LIMIT 1",
      [seller.businessId, "مشتری نمونه"],
    );
    const customer = existing ?? await createCustomer(seller, "مشتری نمونه");
    const fixtures: { title: string; amount: string; scenario?: Scenario }[] = [
      { title: "سفارش نمونه در انتظار", amount: "350000" },
      { title: "سفارش نمونه پرداخت‌شده", amount: "420000", scenario: "success" },
      { title: "سفارش نمونه با تلاش ناموفق", amount: "190000", scenario: "failure" },
    ];

    for (const { title, amount, scenario } of fixtures) {
      const { rows: [existingLink] } = await db.query<{ token: string }>(
        "SELECT token FROM payment_link WHERE business_id = $1 AND title = $2 LIMIT 1",
        [seller.businessId, title],
      );
      const link = existingLink ?? await createPaymentLink(seller, { title, amount, customerId: customer.id });
      if (!scenario) continue;
      const { rows: [existingAttempt] } = await db.query<{ token: string }>(
        `SELECT a.token FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
         WHERE l.token = $1 AND a.scenario = $2 LIMIT 1`,
        [link.token, scenario],
      );
      const attempt = existingAttempt ?? await startPaymentAttempt(link.token, scenario);
      if (attempt) await completePaymentAttempt(attempt.token);
    }
    await seedDemoData(seller.businessId, { hasStarterData: true });
    console.log("Demo account ready: 09000000000");
  } finally {
    // Closing the dedicated connection also releases its advisory lock.
    lock.release(true);
    await db.end();
  }
}

void seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
