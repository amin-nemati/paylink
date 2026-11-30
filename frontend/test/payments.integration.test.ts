import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { configureTestDatabase } from "../scripts/environment.ts";
import { getAuth } from "../server/auth.ts";
import { updateBusinessSettings } from "../server/business-settings.ts";
import { createCustomer, getCustomer, listCustomerOptions, listCustomers, updateCustomer } from "../server/customers.ts";
import { getDashboard } from "../server/dashboard.ts";
import { database } from "../server/db.ts";
import { completePaymentAttempt, getPublicAttempt, getPublicReceipt, getSellerAttempt, listSellerAttempts, startPaymentAttempt } from "../server/payment-attempts.ts";
import { changePaymentLink, createPaymentLink, getLinkPaymentHistory, getPublicLink, getSellerLink, listPaymentLinks } from "../server/payment-links.ts";
import { getSeller, type Seller } from "../server/seller.ts";
import { parsePersianDate } from "../server/transaction-date.ts";

configureTestDatabase();
const prefix = randomUUID();
const emails = [`${prefix}-a@example.test`, `${prefix}-b@example.test`, `${prefix}-invalid@example.test`];
const password = randomUUID();
const baseURL = "http://127.0.0.1:3000";
let owner: Seller;
let other: Seller;

function authRequest(path: string, body: unknown, cookie?: string) {
  const headers = new Headers({ origin: baseURL, "content-type": "application/json" });
  if (cookie) headers.set("cookie", cookie);
  return getAuth().handler(new Request(`${baseURL}/api/auth/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  }));
}

function sessionHeaders(response: Response) {
  const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(cookie);
  return new Headers({ cookie });
}

async function signup(email: string, businessName: string) {
  const response = await authRequest("sign-up/email", {
    name: "فروشنده آزمون", businessName, email, password,
  });
  assert.equal(response.status, 200, await response.clone().text());
  const seller = await getSeller(sessionHeaders(response));
  assert.ok(seller);
  return seller;
}

async function createLink() {
  return createPaymentLink(owner, { title: "لینک آزمون", amount: "۱۲۳٬۰۰۰", expiryHours: 1 });
}

async function attemptId(token: string) {
  const { rows: [{ id }] } = await database().query<{ id: string }>(
    "SELECT id FROM payment_attempt WHERE token = $1", [token],
  );
  return id;
}

before(async () => {
  owner = await signup(emails[0], "فروشگاه اول");
  other = await signup(emails[1], "فروشگاه دوم");
});

after(async () => {
  const db = database();
  try {
    await db.query('DELETE FROM "user" WHERE email = ANY($1::text[])', [emails]);
  } finally {
    await db.end();
  }
});

test("signup creates separate empty businesses and logout revokes the session", async () => {
  assert.notEqual(owner.businessId, other.businessId);
  assert.equal(owner.displayName, "فروشگاه اول");
  assert.equal(owner.defaultExpiryHours, 72);
  const empty = await database().query("SELECT 1 FROM payment_link WHERE business_id = $1", [other.businessId]);
  assert.equal(empty.rowCount, 0);
  const bad = await authRequest("sign-up/email", {
    name: "آزمون", businessName: " ", email: emails[2], password,
  });
  assert.equal(bad.status, 400);
  const invalidUser = await database().query('SELECT 1 FROM "user" WHERE email = $1', [emails[2]]);
  assert.equal(invalidUser.rowCount, 0);

  const login = await authRequest("sign-in/email", { email: owner.email, password });
  assert.equal(login.status, 200);
  const headers = sessionHeaders(login);
  assert.equal((await getSeller(headers))?.businessId, owner.businessId);
  const logout = await authRequest("sign-out", {}, headers.get("cookie")!);
  assert.equal(logout.status, 200);
  assert.equal(await getSeller(headers), null);
  assert.equal(await getSeller(new Headers()), null);
});

test("customer, link and attempt IDs are scoped to the business", async () => {
  const customer = await createCustomer(owner, "مشتری", "تماس خصوصی");
  assert.equal(await getCustomer(other, customer.id), null);
  await assert.rejects(createPaymentLink(other, {
    title: "پرداخت", amount: "۱۲۳", customerId: customer.id,
  }), /در دسترس/);

  const link = await createPaymentLink(owner, {
    title: "پرداخت", amount: "۱۲۳", customerId: customer.id,
  });
  assert.equal(link.expires_at.getTime() - link.created_at.getTime(), 72 * 60 * 60 * 1000);
  assert.equal(await getSellerLink(other, link.id), null);
  assert.equal(await changePaymentLink(other, link.id, "cancel"), "not-found");
  const publicLink = await getPublicLink(link.token);
  assert.deepEqual(Object.keys(publicLink!).sort(), [
    "amount_toman", "description", "display_name", "expires_at", "status", "title",
  ]);
  assert.equal(await getPublicLink("unknown"), null);

  const attempt = await startPaymentAttempt(link.token, "failure");
  assert.ok(attempt);
  const id = await attemptId(attempt.token);
  assert.equal((await getSellerAttempt(owner, id))?.status, "processing");
  assert.equal(await getSellerAttempt(other, id), null);
});

test("failure and abandonment leave a valid link available for retry", async () => {
  const link = await createLink();
  for (const scenario of ["failure", "abandon"] as const) {
    const attempt = await startPaymentAttempt(link.token, scenario);
    assert.ok(attempt);
    const result = await completePaymentAttempt(attempt.token);
    assert.equal(result?.state, scenario === "abandon" ? "abandoned" : "failure");
    assert.equal(result?.receipt_token, null);
    assert.equal((await getPublicLink(link.token))?.status, "pending");
  }

  const timedOut = await startPaymentAttempt(link.token, "success");
  assert.ok(timedOut);
  await database().query(
    `UPDATE payment_attempt SET created_at = now() - interval '2 hours',
       expires_at = now() - interval '1 hour' WHERE token = $1`, [timedOut.token],
  );
  assert.equal((await getSellerAttempt(owner, await attemptId(timedOut.token)))?.status, "abandoned");
  assert.equal((await completePaymentAttempt(timedOut.token))?.state, "abandoned");
  assert.equal((await getPublicLink(link.token))?.status, "pending");
});

test("expired or cancelled links cannot start or settle a success", async () => {
  const expired = await createLink();
  const attempt = await startPaymentAttempt(expired.token, "success");
  assert.ok(attempt);
  await database().query(
    `UPDATE payment_link SET created_at = now() - interval '1 hour',
       expires_at = now() WHERE id = $1`, [expired.id],
  );
  assert.equal((await getPublicLink(expired.token))?.status, "expired");
  assert.equal(await startPaymentAttempt(expired.token, "success"), null);
  assert.equal((await completePaymentAttempt(attempt.token))?.state, "abandoned");
  assert.equal(await changePaymentLink(owner, expired.id, "archive"), "archived");

  const cancelled = await createLink();
  const unfinished = await startPaymentAttempt(cancelled.token, "success");
  assert.ok(unfinished);
  assert.equal(await changePaymentLink(owner, cancelled.id, "archive"), "cancel-first");
  assert.equal(await changePaymentLink(owner, cancelled.id, "cancel"), "cancelled");
  assert.equal(await changePaymentLink(owner, cancelled.id, "archive"), "archived");
  assert.equal((await completePaymentAttempt(unfinished.token))?.state, "abandoned");
  assert.equal(await startPaymentAttempt(cancelled.token, "success"), null);

  const withoutHistory = await createLink();
  assert.equal(await changePaymentLink(owner, withoutHistory.id, "archive"), "archived");
  const archived = await getSellerLink(owner, withoutHistory.id);
  assert.equal(archived?.status, "cancelled");
  assert.ok(archived?.archived_at);
});

test("parallel completions have one success and replay the same receipt after archival", async () => {
  const link = await createLink();
  const a = await startPaymentAttempt(link.token, "success");
  const b = await startPaymentAttempt(link.token, "success");
  assert.ok(a && b);
  const [first, replay, second] = await Promise.all([
    completePaymentAttempt(a.token), completePaymentAttempt(a.token), completePaymentAttempt(b.token),
  ]);
  assert.deepEqual(first, replay);
  const results = [first, second];
  assert.equal(results.filter(result => result?.state === "success").length, 1);
  assert.equal(results.filter(result => result?.state === "abandoned").length, 1);
  const winner = first?.state === "success" ? a : b;
  const receiptToken = results.find(result => result?.state === "success")?.receipt_token;
  assert.ok(receiptToken);
  assert.equal((await getPublicLink(link.token))?.status, "paid");
  assert.equal(await startPaymentAttempt(link.token, "success"), null);
  assert.equal(await changePaymentLink(owner, link.id, "archive"), "archived");

  const persisted = await getSellerLink(owner, link.id);
  const attempt = await getSellerAttempt(owner, await attemptId(winner.token));
  const receipt = await getPublicReceipt(receiptToken);
  assert.deepEqual(await getLinkPaymentHistory(owner, link.id), { hasAttempts: true, receiptToken });
  assert.deepEqual(await getLinkPaymentHistory(other, link.id), { hasAttempts: false, receiptToken: null });
  assert.equal(await getPublicAttempt("unknown", winner.token), null);
  assert.equal((await getPublicAttempt(link.token, winner.token))?.receipt_token, receiptToken);
  assert.ok(persisted?.archived_at);
  assert.equal(persisted.status, "paid");
  assert.equal(attempt?.status, "success");
  assert.equal(receipt?.tracking_code, attempt.tracking_code);
  assert.equal((await completePaymentAttempt(winner.token))?.receipt_token, receiptToken);
  assert.equal(await getPublicReceipt(winner.token), null);
  assert.equal((await database().query(
    "SELECT 1 FROM payment_attempt WHERE link_id = $1 AND state = 'success'", [link.id],
  )).rowCount, 1);
  const successes = await listSellerAttempts(owner, { status: "success" });
  assert.equal(successes.filter(row => row.id === attempt.id).length, 1);
});

test("seller link filters match literal titles and all four statuses without crossing businesses", async () => {
  const none = await listPaymentLinks(other, { q: "", status: "", archive: "all" });
  assert.deepEqual(none, { rows: [], hasLinks: false });
  const link = await createPaymentLink(owner, { title: "Phase3% invoice", amount: "۱۲۰" });
  const plain = await createPaymentLink(owner, { title: "Phase3 other invoice", amount: "۱۲۰" });
  const filters = { q: "phase3%", status: "pending", archive: "current" } as const;
  assert.deepEqual((await listPaymentLinks(owner, filters)).rows.map(row => row.id), [link.id]);
  assert.equal((await listPaymentLinks(owner, { ...filters, status: "paid" })).rows.length, 0);
  assert.equal((await listPaymentLinks(owner, { ...filters, status: "expired" })).rows.length, 0);
  assert.equal((await listPaymentLinks(other, filters)).rows.length, 0);
  assert.equal(await changePaymentLink(owner, link.id, "archive"), "archived");
  assert.deepEqual(await listPaymentLinks(owner, filters), { rows: [], hasLinks: true });
  assert.deepEqual((await listPaymentLinks(owner, {
    ...filters, status: "cancelled", archive: "archived",
  })).rows.map(row => row.id), [link.id]);
  assert.deepEqual((await listPaymentLinks(owner, {
    ...filters, q: "phase3", status: "", archive: "all",
  })).rows.map(row => row.id).sort(), [link.id, plain.id].sort());
  await database().query(
    "UPDATE payment_link SET expires_at = created_at + interval '1 microsecond' WHERE id = $1",
    [plain.id],
  );
  assert.deepEqual((await listPaymentLinks(owner, {
    ...filters, q: "phase3", status: "expired",
  })).rows.map(row => row.id), [plain.id]);
  const paid = await createPaymentLink(owner, { title: "Phase3 paid invoice", amount: "۱۲۰" });
  const attempt = await startPaymentAttempt(paid.token, "success");
  assert.ok(attempt);
  assert.equal((await completePaymentAttempt(attempt.token))?.state, "success");
  assert.deepEqual((await listPaymentLinks(owner, {
    ...filters, q: "phase3", status: "paid",
  })).rows.map(row => row.id), [paid.id]);
});

test("payment and cancellation cannot both win", async () => {
  const link = await createLink();
  const attempt = await startPaymentAttempt(link.token, "success");
  assert.ok(attempt);
  const [cancel, result] = await Promise.all([
    changePaymentLink(owner, link.id, "cancel"),
    completePaymentAttempt(attempt.token),
  ]);
  const saved = await getSellerLink(owner, link.id);
  if (cancel === "cancelled") {
    assert.equal(result?.state, "abandoned");
    assert.equal(saved?.status, "cancelled");
  } else {
    assert.equal(cancel, "not-pending");
    assert.equal(result?.state, "success");
    assert.equal(saved?.status, "paid");
  }
});

test("the dashboard is scoped, excludes expired links and totals only this week's successes", async () => {
  const email = `${prefix}-dashboard@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه داشبورد");
  assert.deepEqual(await getDashboard(seller), {
    totals: { pending_count: "0", success_count: "0", success_total: "0" },
    recent: [],
  });

  const pending = await createPaymentLink(seller, { title: "لینک منتظر", amount: "100" });
  const failed = await startPaymentAttempt(pending.token, "failure");
  assert.ok(failed);
  await completePaymentAttempt(failed.token);
  const expired = await createPaymentLink(seller, { title: "لینک قدیمی", amount: "100" });
  await database().query(
    "UPDATE payment_link SET expires_at = created_at + interval '1 microsecond' WHERE id = $1",
    [expired.id],
  );
  for (const [amount, status] of [["9007199254740991", "archived"], ["12", "visible"], ["500", "old"]]) {
    const link = await createPaymentLink(seller, { title: `پرداخت ${status}`, amount });
    const attempt = await startPaymentAttempt(link.token, "success");
    assert.ok(attempt);
    assert.equal((await completePaymentAttempt(attempt.token))?.state, "success");
    if (status === "archived") await changePaymentLink(seller, link.id, "archive");
    if (status === "old") {
      await database().query(
        `UPDATE payment_attempt SET created_at = now() - interval '8 days',
           expires_at = now() - interval '8 days' + interval '15 minutes',
           finished_at = now() - interval '8 days' WHERE link_id = $1`,
        [link.id],
      );
    }
  }

  const { totals, recent } = await getDashboard(seller);
  assert.deepEqual(totals, { pending_count: "1", success_count: "2", success_total: "9007199254741003" });
  assert.equal(recent.length, 4);
  assert.ok(recent.some(attempt => attempt.title === "پرداخت archived" && attempt.status === "success"));
  assert.ok(recent.some(attempt => attempt.title === "لینک منتظر" && attempt.status === "failure"));
  assert.equal(recent.at(-1)?.title, "پرداخت old");
});

test("transaction filters use inclusive Tehran dates and preserve archived attempts", async () => {
  const day = parsePersianDate("۱۴۰۳/۰۱/۰۲");
  assert.equal(day, "2024-03-21");
  const range = { from: day, to: day };
  assert.deepEqual(await listSellerAttempts(other), []);

  async function record(seller: Seller, title: string, scenario: "success" | "failure", started: string, settle = true) {
    const link = await createPaymentLink(seller, { title, amount: "4500" });
    const attempt = await startPaymentAttempt(link.token, scenario);
    assert.ok(attempt);
    if (settle) assert.equal((await completePaymentAttempt(attempt.token))?.state, scenario);
    await database().query(
      `UPDATE payment_attempt SET created_at = $2::timestamptz,
         expires_at = $2::timestamptz + interval '15 minutes',
         finished_at = CASE WHEN state = 'processing' THEN NULL ELSE $2::timestamptz + interval '1 minute' END
       WHERE token = $1`,
      [attempt.token, started],
    );
    return { id: await attemptId(attempt.token), link };
  }

  await record(other, "قبل از بازه", "success", "2024-03-20T20:29:59.999Z");
  const first = await record(other, "شروع بازه", "success", "2024-03-20T20:30:00Z");
  const timedOut = await record(other, "تلاش رهاشده", "success", "2024-03-21T02:00:00Z", false);
  const last = await record(other, "انتهای بازه", "failure", "2024-03-21T20:29:59.999Z");
  await record(other, "بعد از بازه", "success", "2024-03-21T20:30:00Z");
  await record(owner, "تراکنش کسب‌وکار دیگر", "success", "2024-03-21T12:00:00Z");
  const pending = await startPaymentAttempt(
    (await createPaymentLink(other, { title: "در حال پردازش", amount: "۱۲۰" })).token, "success",
  );
  assert.ok(pending);
  assert.equal(await changePaymentLink(other, first.link.id, "archive"), "archived");

  assert.deepEqual((await listSellerAttempts(other, range)).map(row => row.id), [last.id, timedOut.id, first.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "success" })).map(row => row.id), [first.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "failure" })).map(row => row.id), [last.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "abandoned" })).map(row => row.id), [timedOut.id]);
  assert.deepEqual((await listSellerAttempts(other, { status: "processing" })).map(row => row.id), [await attemptId(pending.token)]);

  const detail = await getSellerAttempt(other, first.id);
  assert.equal(detail?.title, first.link.title);
  assert.ok(detail?.link_archived_at);
  assert.ok(detail?.tracking_code);
  assert.equal(await getSellerAttempt(owner, first.id), null);
});

test("customer records and complete link history stay with their business after editing", async () => {
  const customer = await createCustomer(owner, "  مشتری دفترچه  ");
  assert.equal(customer.name, "مشتری دفترچه");
  assert.equal(customer.contact, null);
  const unrelated = await createPaymentLink(owner, { title: "بدون مشتری دفترچه", amount: "۱۰۰" });
  const owned = await createPaymentLink(owner, { title: "مرتبط با دفترچه", amount: "۱۲۳", customerId: customer.id });
  await createCustomer(other, "مشتری کسب‌وکار دیگر");
  assert.equal(unrelated.customer_id, null);
  assert.equal(await changePaymentLink(owner, owned.id, "archive"), "archived");

  assert.equal(await updateCustomer(other, customer.id, "نام نامعتبر"), null);
  assert.equal((await getCustomer(owner, customer.id))?.name, customer.name);
  assert.ok(!(await listCustomers(other)).some(row => row.id === customer.id));
  assert.ok(!(await listCustomerOptions(other)).some(option => option.id === customer.id));
  await assert.rejects(createPaymentLink(other, {
    title: "اتصال نامعتبر", amount: "۱۰۰", customerId: customer.id,
  }), /در دسترس/);

  const changed = await updateCustomer(owner, customer.id, "  مشتری ویرایش‌شده  ", "  تماس اختیاری  ");
  assert.deepEqual(changed, { id: customer.id, name: "مشتری ویرایش‌شده", contact: "تماس اختیاری" });
  assert.deepEqual(await getCustomer(owner, customer.id), changed);
  assert.deepEqual((await listCustomerOptions(owner)).find(option => option.id === customer.id),
    { id: customer.id, name: "مشتری ویرایش‌شده" });

  const filters = { q: "", status: "", archive: "all", customerId: customer.id } as const;
  const history = await listPaymentLinks(owner, filters);
  assert.equal(history.hasLinks, true);
  assert.deepEqual(history.rows.map(link => link.id), [owned.id]);
  assert.ok(history.rows[0].archived_at);
  assert.deepEqual(await listPaymentLinks(other, filters), { rows: [], hasLinks: false });
  assert.equal((await updateCustomer(owner, customer.id, "مشتری ویرایش‌شده", "  "))?.contact, null);
});

test("business settings persist and the default changes only newly created links", async () => {
  const existing = await createPaymentLink(owner, { title: "لینک قبل از تنظیمات", amount: "۱۰۰" });
  const before = await getPublicLink(existing.token);
  assert.equal(before?.display_name, owner.displayName);
  assert.equal(await updateBusinessSettings({ ...owner, businessId: other.businessId }, "نام نامعتبر", 12), false);
  await assert.rejects(updateBusinessSettings(owner, " ", 12), /Invalid business settings/);
  await assert.rejects(updateBusinessSettings(owner, owner.displayName, 0), /Invalid business settings/);
  assert.equal(await updateBusinessSettings(owner, "  نام تازهٔ فروشگاه  ", 36), true);

  const fresh = await createPaymentLink(owner, { title: "لینک با پیش‌فرض جدید", amount: "۱۰۰" });
  const custom = await createPaymentLink(owner, { title: "لینک با مهلت دستی", amount: "۱۰۰", expiryHours: 12 });
  const foreign = await createPaymentLink(other, { title: "لینک فروشگاه دوم", amount: "۱۰۰" });
  assert.equal(fresh.expires_at.getTime() - fresh.created_at.getTime(), 36 * 60 * 60 * 1000);
  assert.equal(custom.expires_at.getTime() - custom.created_at.getTime(), 12 * 60 * 60 * 1000);
  assert.equal(foreign.expires_at.getTime() - foreign.created_at.getTime(), 72 * 60 * 60 * 1000);
  assert.equal((await getPublicLink(foreign.token))?.display_name, other.displayName);
  assert.deepEqual(await getPublicLink(existing.token), { ...before, display_name: "نام تازهٔ فروشگاه" });

  const login = await authRequest("sign-in/email", { email: owner.email, password });
  const saved = await getSeller(sessionHeaders(login));
  assert.equal(saved?.displayName, "نام تازهٔ فروشگاه");
  assert.equal(saved?.defaultExpiryHours, 36);
});

test("changing a password rotates the current session and revokes previous sessions", async () => {
  const email = `${prefix}-password@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه آزمون رمز");
  const first = sessionHeaders(await authRequest("sign-in/email", { email, password }));
  const second = sessionHeaders(await authRequest("sign-in/email", { email, password }));
  const anotherBusiness = sessionHeaders(await authRequest("sign-in/email", { email: other.email, password }));
  const newPassword = randomUUID();
  const change = { currentPassword: password, newPassword, revokeOtherSessions: true };
  assert.equal((await authRequest("change-password", change)).status, 401);
  const wrong = await authRequest("change-password", {
    ...change, currentPassword: randomUUID(),
  }, first.get("cookie")!);
  assert.equal(wrong.status, 400);
  assert.equal((await wrong.json()).code, "INVALID_PASSWORD");
  assert.equal((await getSeller(first))?.ownerId, seller.ownerId);

  const response = await authRequest("change-password", change, first.get("cookie")!);
  assert.equal(response.status, 200);
  const rotated = sessionHeaders(response);
  assert.notEqual(rotated.get("cookie"), first.get("cookie"));
  assert.equal(await getSeller(first), null);
  assert.equal(await getSeller(second), null);
  assert.equal((await getSeller(rotated))?.ownerId, seller.ownerId);
  assert.equal((await getSeller(anotherBusiness))?.ownerId, other.ownerId);
  assert.equal((await authRequest("sign-in/email", { email, password })).status, 401);
  const nextLogin = sessionHeaders(await authRequest("sign-in/email", { email, password: newPassword }));
  assert.equal((await getSeller(nextLogin))?.ownerId, seller.ownerId);

  assert.equal((await authRequest("sign-out", {}, rotated.get("cookie")!)).status, 200);
  assert.equal(await getSeller(rotated), null);
  assert.equal((await getSeller(nextLogin))?.ownerId, seller.ownerId);
});
