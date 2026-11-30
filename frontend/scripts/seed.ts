import { getAuth } from "../server/auth.ts";
import { createCustomer } from "../server/customers.ts";
import { database } from "../server/db.ts";
import { completePaymentAttempt, startPaymentAttempt } from "../server/payment-attempts.ts";
import { createPaymentLink } from "../server/payment-links.ts";
import type { Scenario } from "../server/payment-rules.ts";
import { getSeller } from "../server/seller.ts";
import { loadLocalEnv } from "./environment.ts";

async function seed() {
  loadLocalEnv();
  const url = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL);
  if (process.env.NODE_ENV === "production" || !url ||
      !["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/paylink") {
    throw new Error("Demo seed requires the local development paylink database");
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
    console.log(`Demo account ready: ${email}`);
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
