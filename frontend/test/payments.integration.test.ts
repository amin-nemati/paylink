import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { mkdtemp, readFile, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emailCodeFile } from "../server/email-code.ts";
import { beginEmailEnrollment, verifyEmailEnrollment } from "../server/two-factor-email.ts";
import { fillDemoDashboardDays, fillDemoFinanceHistory, seedDemoData } from "../scripts/demo-data.ts";
import { seedDemoSupportTickets } from "../scripts/demo-support-tickets.ts";
import { configureTestDatabase } from "../scripts/environment.ts";
import { getAuth } from "../server/auth.ts";
import { getBusinessConfiguration, getBusinessProfile, saveBusinessConfiguration, saveBusinessProfile, updateBusinessSettings } from "../server/business-settings.ts";
import { addBankAccount, changeBankAccount, listBankAccounts, normalizeSheba } from "../server/bank-accounts.ts";
import { createCustomer, getCustomer, getCustomerProfile, listCustomerOptions, listCustomers, setCustomerArchived, updateCustomer } from "../server/customers.ts";
import { getDashboard } from "../server/dashboard.ts";
import { dashboardDay, dashboardRange, shiftDashboardDay } from "../server/dashboard-range.ts";
import { changeInvoice, createInvoice, getInvoice } from "../server/invoices.ts";
import { customerStatuses, invoiceStatuses, listDirectory, readDirectoryFilters, settlementStatuses } from "../server/financial-directory.ts";
import { database } from "../server/db.ts";
import { completePaymentAttempt, getPublicAttempt, getPublicReceipt, getSellerAttempt, listSellerAttempts, startPaymentAttempt } from "../server/payment-attempts.ts";
import { changePaymentLink, createPaymentLink, editPaymentLink, getLinkPaymentHistory, getPublicLink, getSellerLink, listPaymentLinks } from "../server/payment-links.ts";
import { createDemoRefund, listPaymentRefunds, refundedAmount } from "../server/payment-refunds.ts";
import { getSeller, type Seller } from "../server/seller.ts";
import { completeSettlement, demoDestination, getSettlement, getSettlementBalance, requestSettlement } from "../server/settlements.ts";
import { parsePersianDate } from "../server/transaction-date.ts";
import { listTransactionReport } from "../server/transaction-report.ts";
import { listReport, reportFilters } from "../server/reports.ts";
import { changeSandboxKey, changeSandboxLink, listSandbox, sandboxRequest } from "../server/sandbox.ts";
import { changeTicket, createTicket, getTicket, getTicketAttachment, getTicketReference, listTicketReferences, listTickets } from "../server/support.ts";
import { readTransactionFilters, transactionReturnUrl } from "../server/transaction-report-filters.ts";

configureTestDatabase();
const prefix = randomUUID();
const emails = [`${prefix}-a@example.test`, `${prefix}-b@example.test`, `${prefix}-invalid@example.test`, `${prefix}-seed@example.test`];
const password = randomUUID();
const baseURL = "http://127.0.0.1:3000";
let owner: Seller;
let other: Seller;

function authRequest(path: string, body: unknown, cookie?: string) {
  const headers = new Headers({ origin: baseURL, "content-type": "application/json" });
  if (cookie) headers.set("cookie", cookie);
  // Legacy accounts can still be seeded directly by the server.
  if (path === "sign-up/email") return getAuth().api.signUpEmail({
    body: body as { name: string; businessName: string; email: string; password: string }, headers, asResponse: true,
  }).catch(() => new Response(null, { status: 400 }));
  if (path === "sign-in/email") return getAuth().api.signInEmail({
    body: body as { email: string; password: string }, headers, asResponse: true,
  });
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

test("demo seeding preserves transaction, notification, settlement and ticket fixtures after rerunning", async () => {
  const seller = await signup(emails[3], "فروشگاه آزمایشی");
  const { businessId } = seller;
  const firstTicket = await createTicket(seller, "تیکت قبلی", "links", "شرح تیکت", "");
  assert.equal(await seedDemoSupportTickets(businessId), 17);
  const demoTickets = await listTickets(seller);
  assert.equal(demoTickets.length, 18);
  assert.equal(demoTickets[0].id, firstTicket);
  assert.ok(demoTickets.slice(1).every((ticket, index) => Number(ticket.number) < Number(demoTickets[index].number)));
  assert.equal(await seedDemoSupportTickets(businessId), 0);
  assert.deepEqual(await listTickets(seller), demoTickets);
  await seedDemoData(businessId);
  assert.equal(await seedDemoSupportTickets(businessId), 0);
  const linkedTickets = await listTickets(seller);
  assert.equal(linkedTickets.find(ticket => ticket.id === firstTicket)?.reference_id, null);
  for (const ticket of linkedTickets) {
    if (ticket.id !== firstTicket && ticket.category !== "account") {
      assert.ok(await getTicketReference(seller, ticket.category, ticket.reference_id));
    }
  }
  assert.equal(await seedDemoSupportTickets(businessId), 0);
  assert.deepEqual(await listTickets(seller), linkedTickets);
  const db = database();
  const notifications = () => db.query<{ id: string; read: boolean }>(
    `SELECT a.id, a.notification_read_at IS NOT NULL AS read FROM payment_attempt a
     JOIN payment_link l ON l.id = a.link_id WHERE l.business_id = $1 AND a.notify_in_panel
     ORDER BY a.finished_at DESC, a.id DESC`, [businessId],
  );
  const { rows: before } = await notifications();
  assert.deepEqual(before.map(item => item.read), [false, true, false, true, false, true]);
  await db.query("UPDATE payment_attempt SET notification_read_at = now() WHERE id = $1", [before[0].id]);
  await db.query(
    `INSERT INTO payment_attempt (id, link_id, token, scenario, state, created_at, expires_at)
     SELECT md5($1::uuid::text || ':demo-attempt:1:processing')::uuid, l.id,
       gen_random_uuid()::text, 'success', 'processing', l.created_at, l.created_at + interval '15 minutes'
     FROM payment_link l WHERE l.id = md5($1::uuid::text || ':demo-link:1')::uuid`, [businessId],
  );
  await seedDemoData(businessId);
  const { rows: after } = await notifications();
  assert.deepEqual(after, [{ ...before[0], read: true }, ...before.slice(1)]);
  const { rows } = await db.query(
    `SELECT a.status, count(*)::int AS count FROM payment_attempt_status a
     JOIN payment_link l ON l.id = a.link_id WHERE l.business_id = $1
     GROUP BY a.status ORDER BY a.status`, [businessId],
  );
  assert.deepEqual(rows, [
    { status: "abandoned", count: 18 },
    { status: "failure", count: 30 },
    { status: "success", count: 72 },
  ]);
  const settlements = await listDirectory(seller, "settlements", readDirectoryFilters({}, settlementStatuses));
  assert.deepEqual(settlements.rows.map(item => item.status), ["pending", "success", "failure", "pending", "success", "failure"]);
  assert.deepEqual(settlements.rows.map(item => item.display_id), [1005, 1004, 1003, 1002, 1001, 1000]);
  assert.deepEqual(settlements.rows.map(item => item.title.split(" · ")[0]), [
    "بانک سامان", "بانک ملی ایران", "بانک ملی ایران",
    "بانک سامان", "بانک ملی ایران", "بانک ملی ایران",
  ]);
  assert.equal((await getSettlement(seller, settlements.rows[0].id))?.destination_name, settlements.rows[0].title);
  const saman = await listDirectory(seller, "settlements", readDirectoryFilters({ q: "بانک سامان" }, settlementStatuses));
  assert.deepEqual(saman.rows.map(item => item.display_id), [1005, 1002]);
  const [settlementReference] = (await listTicketReferences(seller, "settlements", 1)).rows;
  assert.ok(settlementReference);
  assert.equal((await getTicketReference(seller, "settlements", settlementReference.id))?.display_id, 1005);
  assert.equal(await createTicket(other, "تسویه کسب‌وکار دیگر", "settlements", "", settlementReference.id), null);
  const settlementTicket = await createTicket(seller, "پیگیری تسویه", "settlements", "", settlementReference.id);
  assert.ok(settlementTicket);
  assert.equal((await getTicket(seller, settlementTicket))?.reference_id, settlementReference.id);
  assert.equal(settlements.statusCounts.failure, 2);
  const balance = await getSettlementBalance(seller);
  assert.equal(balance.pending, "2000000");
  assert.equal(balance.settled, "6000000");
  assert.equal(balance.deficit, "0");

  const paymentDays = async () => (await db.query<{ day: string; count: number }>(
    `SELECT (a.finished_at AT TIME ZONE 'Asia/Tehran')::date::text AS day, count(*)::int AS count
     FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
     WHERE l.business_id = $1 AND a.finished_at >=
       (((now() AT TIME ZONE 'Asia/Tehran')::date - 30)::timestamp AT TIME ZONE 'Asia/Tehran')
     GROUP BY 1 ORDER BY 1`, [businessId],
  )).rows;
  const occupiedDays = await paymentDays();
  assert.ok(await fillDemoDashboardDays(businessId) > 0);
  const filledDays = await paymentDays();
  assert.equal(filledDays.length, 31);
  assert.deepEqual(filledDays.filter(item => occupiedDays.some(existing => existing.day === item.day)), occupiedDays);
  assert.equal(await fillDemoDashboardDays(businessId), 0);

  const history = await fillDemoFinanceHistory(businessId);
  assert.ok(history.payments > 0);
  assert.equal(history.invoices, 60);
  assert.ok(history.settlements > 0);
  assert.deepEqual(await fillDemoFinanceHistory(businessId), { payments: 0, adjustedPayments: 0, invoices: 0, settlements: 0 });
  const numberedSettlements = await listDirectory(seller, "settlements",
    readDirectoryFilters({ sort: "oldest" }, settlementStatuses), undefined, 100);
  assert.ok(numberedSettlements.rows.length > settlements.rows.length);
  assert.deepEqual(numberedSettlements.rows.map(row => row.display_id),
    numberedSettlements.rows.map((_, index) => 1000 + index));
  assert.ok(numberedSettlements.rows.every((row, index, list) =>
    index === 0 || list[index - 1].created_at! <= row.created_at!));
  const { rows: numberedLinks } = await listPaymentLinks(seller, { q: "", status: "", archive: "all", sort: "oldest" }, 1, 2000);
  assert.ok(numberedLinks.length > 1);
  assert.ok(numberedLinks.every((link, index) => link.display_id === 1000 + index));
  const lastNumber = numberedLinks.at(-1)!.display_id;
  const [firstNew, secondNew] = await Promise.all([
    createPaymentLink(seller, { title: "لینک شماره‌دار اول", amount: "۱۰۰" }),
    createPaymentLink(seller, { title: "لینک شماره‌دار دوم", amount: "۱۰۰" }),
  ]);
  const { rows: newestLinks } = await listPaymentLinks(seller, { q: "", status: "", archive: "all" }, 1, 2);
  assert.deepEqual(newestLinks.map(link => link.id).sort(), [firstNew.id, secondNew.id].sort());
  assert.deepEqual(newestLinks.map(link => link.display_id), [lastNumber + 2, lastNumber + 1]);
  assert.equal((await getSettlementBalance(seller)).deficit, "0");
  const { rows: dailySuccesses } = await db.query<{ count: number }>(
    `SELECT count(*)::int AS count FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
     WHERE l.business_id = $1 AND a.state = 'success'
       AND (a.finished_at AT TIME ZONE 'Asia/Tehran')::date >= (now() AT TIME ZONE 'Asia/Tehran')::date - 59
       AND a.finished_at <= now()
     GROUP BY (a.finished_at AT TIME ZONE 'Asia/Tehran')::date`, [businessId],
  );
  assert.equal(dailySuccesses.length, 60);
  assert.ok(dailySuccesses.every(day => day.count >= 9));
  const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit",
  });
  const today = dashboardDay(new Date());
  const historyPeriod = {
    period: "custom",
    from: dateFormat.format(new Date(shiftDashboardDay(today, -59))),
    to: dateFormat.format(new Date(today)),
  };
  assert.ok(BigInt((await getDashboard(seller, dashboardRange(historyPeriod))).totals.success_total) > BigInt(4_800_000_000));

  for (const kind of ["revenue", "transactions", "links", "settlements"] as const) {
    const report = await listReport(seller, kind, reportFilters(kind, historyPeriod), "export");
    assert.ok(report.total >= 60, kind);
    if (kind === "revenue") {
      assert.equal(report.points.length, 60);
      const amounts = report.points.map(point => Number(point.value));
      assert.ok(Math.max(...amounts) - Math.min(...amounts) <= 30_000_000);
      assert.ok(amounts.filter(amount => amount % 1_000_000 !== 0).length >= 55);
    }
    if (kind === "settlements") {
      assert.equal(new Set(report.rows.map(row => dashboardDay(new Date(row.dated!)))).size, 60);
    }
  }
});

after(async () => {
  const db = database();
  try {
    await db.query('DELETE FROM "user" WHERE email = ANY($1::text[])', [emails]);
  } finally {
    await db.end();
  }
});

test("email enrollment needs confirmation and phone sign-in requires a fresh email code", async () => {
  const phoneNumber = `+989${String(randomInt(1_000_000_000)).padStart(9, "0")}`;
  const email = `${phoneNumber}@phone.paylink.invalid`;
  const db = database();
  const smsIdentifier = `phone-number-otp-${phoneNumber}`;
  const smsCode = String(randomInt(1_000_000)).padStart(6, "0");

  const address = "two-factor@example.test";
  const directory = await mkdtemp(join(tmpdir(), "paylink-email-"));
  const file = emailCodeFile(directory, address);
  const previousDirectory = process.env.PAYLINK_TEST_EMAIL_DIR;
  process.env.PAYLINK_TEST_EMAIL_DIR = directory;

  try {
    const account = await authRequest("sign-up/email", { name: "مالک آزمون", email, businessName: "آزمون ورود", password });
    assert.equal(account.status, 200);
    const cookie = sessionHeaders(account).get("cookie")!;
    const session = await getAuth().api.getSession({ headers: new Headers({ cookie }) });
    assert.ok(session);
    assert.equal(await beginEmailEnrollment(session.session, address), "sent");
    assert.equal(await beginEmailEnrollment(session.session, "other@example.test"), "unavailable");
    assert.equal((await getAuth().api.getSession({ headers: new Headers({ cookie }) }))?.user.twoFactorEnabled, false);
    const code = await readFile(file, "utf8");
    const wrongCode = code === "000000" ? "000001" : "000000";
    assert.equal(await verifyEmailEnrollment(session.session, wrongCode), false);
    assert.equal(await verifyEmailEnrollment({ ...session.session, id: randomUUID() }, code), false);
    assert.equal(await verifyEmailEnrollment(session.session, code), true);
    assert.equal(await verifyEmailEnrollment(session.session, code), false);
    await unlink(file);

    await db.query('INSERT INTO verification (id, identifier, value, "expiresAt") VALUES ($1, $2, $3, now() + interval \'5 minutes\')',
      [randomUUID(), smsIdentifier, `${smsCode}:0`]);
    const sms = await authRequest("phone-number/verify", { phoneNumber, code: smsCode });
    assert.equal(sms.status, 403);
    assert.equal((await sms.json()).code, "PASSWORD_SIGN_IN_REQUIRED");
    assert.equal(sms.headers.getSetCookie().length, 0);

    const challenge = await authRequest("sign-in/phone-number", { phoneNumber, password });
    assert.equal(challenge.status, 200);
    assert.equal((await challenge.json()).twoFactorRedirect, true);
    const challengeCookies = challenge.headers.getSetCookie().map(value => value.split(";")[0]);
    assert.equal(await getAuth().api.getSession({ headers: new Headers({ cookie: challengeCookies.join("; ") }) }), null);
    const secondFactorCookie = challengeCookies.find(value => /\.two_factor=.+/.test(value));
    assert.ok(secondFactorCookie);
    const delivered = await authRequest("two-factor/send-otp", {}, secondFactorCookie);
    assert.equal(delivered.status, 200);
    const { setTimeout } = await import("node:timers/promises");
    let signInCode = "";
    for (let attempt = 0; attempt < 20 && !signInCode; attempt++) {
      signInCode = await readFile(file, "utf8").catch(() => "");
      if (!signInCode) await setTimeout(50);
    }
    assert.match(signInCode, /^\d{6}$/);
    const signedIn = await authRequest("two-factor/verify-otp", { code: signInCode }, secondFactorCookie);
    assert.equal(signedIn.status, 200, await signedIn.clone().text());
    assert.ok(await getSeller(sessionHeaders(signedIn)));
    const verified = await getAuth().api.getSession({ headers: sessionHeaders(signedIn) });
    assert.ok(verified);
    assert.equal(verified.user.twoFactorEmail, address);
    assert.equal(await verifyEmailEnrollment(verified.session, signInCode, true), false);
    assert.equal(await beginEmailEnrollment(verified.session, "other@example.test", true), "unavailable");
    assert.equal(await beginEmailEnrollment(verified.session, address, true), "sent");
    const disableCode = await readFile(file, "utf8");
    assert.equal(await verifyEmailEnrollment(verified.session, disableCode, false), false);
    assert.equal(await verifyEmailEnrollment(verified.session, disableCode, true), true);
    assert.equal(await verifyEmailEnrollment(verified.session, disableCode, true), false);
    const passwordOnly = await authRequest("sign-in/phone-number", { phoneNumber, password });
    assert.equal(passwordOnly.status, 200);
    assert.ok(await getSeller(sessionHeaders(passwordOnly)));
  } finally {
    if (previousDirectory === undefined) delete process.env.PAYLINK_TEST_EMAIL_DIR;
    else process.env.PAYLINK_TEST_EMAIL_DIR = previousDirectory;
    await unlink(file).catch(() => undefined);
    await rmdir(directory);
    await db.query('DELETE FROM verification WHERE identifier = $1', [smsIdentifier]);
    await db.query('DELETE FROM "user" WHERE email = $1', [email]);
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

  const login = await authRequest("sign-in/email", { email: emails[0], password });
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
    "amount_toman", "checkout_message", "description", "display_name", "expires_at", "status", "title",
  ]);
  assert.equal(await getPublicLink("unknown"), null);

  const attempt = await startPaymentAttempt(link.token, "failure");
  assert.ok(attempt);
  const id = await attemptId(attempt.token);
  assert.equal(await getSellerAttempt(owner, id), null);
  assert.equal((await getPublicAttempt(link.token, attempt.token))?.status, "processing");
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
  assert.deepEqual(none, { rows: [], hasLinks: false, total: 0, currentPage: 1 });
  const link = await createPaymentLink(owner, { title: "Phase3% invoice", amount: "۱۲۰" });
  const plain = await createPaymentLink(owner, { title: "Phase3 other invoice", amount: "۱۲۰" });
  const filters = { q: "phase3%", status: "pending", archive: "current" } as const;
  assert.deepEqual((await listPaymentLinks(owner, filters)).rows.map(row => row.id), [link.id]);
  assert.equal((await listPaymentLinks(owner, { ...filters, status: "paid" })).rows.length, 0);
  assert.equal((await listPaymentLinks(owner, { ...filters, status: "expired" })).rows.length, 0);
  assert.equal((await listPaymentLinks(other, filters)).rows.length, 0);
  assert.equal(await changePaymentLink(owner, link.id, "archive"), "archived");
  assert.deepEqual(await listPaymentLinks(owner, filters), { rows: [], hasLinks: true, total: 0, currentPage: 1 });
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
  assert.deepEqual((await listPaymentLinks(owner, {
    ...filters, q: "phase3", status: "inactive", archive: "all",
  })).rows.map(row => row.id).sort(), [link.id, plain.id].sort());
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
  const empty = await getDashboard(seller);
  assert.deepEqual(empty.totals, { pending_count: "0", success_count: "0", success_total: "0", failure_count: "0" });
  assert.deepEqual(empty.recent, []);
  assert.equal(empty.revenue.length, 1);
  assert.ok(empty.revenue.every(point => point.amount === "0"));

  const customer = await createCustomer(seller, "مشتری داشبورد");
  const pending = await createPaymentLink(seller, { title: "لینک منتظر", amount: "100", customerId: customer.id });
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

  const { totals, linkTotals, revenue, previousTotal, recent } = await getDashboard(seller, dashboardRange({ period: "week" }));
  assert.deepEqual(totals, { pending_count: "1", success_count: "2", success_total: "9007199254741003", failure_count: "1" });
  assert.deepEqual(linkTotals, {
    current_count: "4", pending_count: "1", paid_count: "2", expired_count: "1",
    cancelled_count: "0", archived_count: "1",
  });
  assert.equal(String(revenue.reduce((amount, point) => amount + BigInt(point.amount), BigInt(0))), "9007199254741003");
  assert.equal(previousTotal, "500");
  assert.equal(recent.length, 4);
  assert.ok(recent.some(attempt => attempt.title === "پرداخت archived" && attempt.status === "success"));
  const failedPayment = recent.find(attempt => attempt.title === "لینک منتظر");
  assert.ok(failedPayment);
  assert.equal(failedPayment.status, "failure");
  assert.equal((await getSellerAttempt(seller, failedPayment.id))?.customer_name, "مشتری داشبورد");
  assert.equal(recent.at(-1)?.title, "پرداخت old");

  const allTime = await getDashboard(seller, dashboardRange(), true);
  assert.deepEqual(allTime.totals, { pending_count: "1", success_count: "3", success_total: "9007199254741503", failure_count: "1" });
  assert.equal(allTime.previousTotal, "0");
  assert.equal(String(allTime.revenue.reduce((amount, point) => amount + BigInt(point.amount), BigInt(0))), allTime.totals.success_total);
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
    (await createPaymentLink(other, { title: "تلاش ناتمام", amount: "۱۲۰" })).token, "success",
  );
  assert.ok(pending);
  assert.equal(await changePaymentLink(other, first.link.id, "archive"), "archived");

  assert.deepEqual((await listSellerAttempts(other, range)).map(row => row.id), [last.id, timedOut.id, first.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "success" })).map(row => row.id), [first.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "failure" })).map(row => row.id), [last.id]);
  assert.deepEqual((await listSellerAttempts(other, { ...range, status: "abandoned" })).map(row => row.id), [timedOut.id]);
  const pendingId = await attemptId(pending.token);
  assert.ok(!(await listSellerAttempts(other)).some(row => row.id === pendingId));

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

  const filters = { q: "مرتبط با دفترچه", status: "", archive: "all" } as const;
  const history = await listPaymentLinks(owner, filters);
  assert.equal(history.hasLinks, true);
  assert.deepEqual(history.rows.map(link => link.id), [owned.id]);
  assert.ok(history.rows[0].archived_at);
  assert.deepEqual((await listPaymentLinks(other, filters)).rows, []);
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

  const login = await authRequest("sign-in/email", { email: emails[0], password });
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
  const anotherBusiness = sessionHeaders(await authRequest("sign-in/email", { email: emails[1], password }));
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

test("payment link updates and duplicate requests preserve ownership, token and payment history", async () => {
  const customer = await createCustomer(owner, "مشتری کارگاه");
  const input = {
    title: "کارگاه ۱۲", amount: "۹۹", reference: "سفارش ۱۲",
    customerId: customer.id, requestId: randomUUID(),
  };
  const [first, repeat] = await Promise.all([createPaymentLink(owner, input), createPaymentLink(owner, input)]);
  assert.equal(first.id, repeat.id);
  assert.equal(first.token, repeat.token);
  assert.equal(await editPaymentLink(other, first.id, input), "not-found");
  const outsideCustomer = await createCustomer(other, "مشتری خارج از فروشگاه");
  assert.equal(await editPaymentLink(owner, first.id, { ...input, customerId: outsideCustomer.id }), "customer");
  assert.equal(await editPaymentLink(owner, first.id, { ...input, amount: "۱۰۰۰", description: "شرح تازه", customerId: undefined }), "updated");
  assert.equal((await getSellerLink(owner, first.id))?.customer_id, customer.id);
  assert.equal((await getSellerLink(owner, first.id))?.expires_at.getTime(), first.expires_at.getTime());
  const publicLink = await getPublicLink(first.token);
  assert.equal(publicLink?.amount_toman, "1000");
  assert.equal(publicLink?.description, "شرح تازه");
  assert.ok(publicLink && !Object.hasOwn(publicLink, "reference") && !Object.hasOwn(publicLink, "customer_id"));

  const second = await createPaymentLink(owner, { ...input, amount: "۲۰۰", requestId: undefined });
  const filters = { q: "سفارش١٢", status: "pending", archive: "current", sort: "highest", min: "۱۵۰", max: "۱۰۰۰" } as const;
  assert.equal((await listPaymentLinks(owner, filters, 1, 1)).rows[0].id, first.id);
  const secondPage = await listPaymentLinks(owner, filters, 2, 1);
  assert.equal(secondPage.total, 2);
  assert.equal(secondPage.rows[0].id, second.id);
  assert.equal((await listPaymentLinks(owner, { ...filters, q: "مشتري كارگاه" })).total, 0);
  assert.equal((await listPaymentLinks(other, { ...filters, q: first.id })).total, 0);

  const attempt = await startPaymentAttempt(first.token, "success");
  assert.ok(attempt);
  assert.equal(await editPaymentLink(owner, first.id, { ...input, amount: "۲" }), "not-editable");
  assert.equal((await completePaymentAttempt(attempt.token))?.state, "success");
  assert.equal(await changePaymentLink(owner, first.id, "archive"), "archived");
  const archive = await getLinkPaymentHistory(owner, first.id);
  assert.ok(archive.receiptToken);
  assert.equal(await changePaymentLink(owner, first.id, "restore"), "restored");
  assert.equal((await getSellerLink(owner, first.id))?.status, "paid");
  assert.deepEqual(await getLinkPaymentHistory(owner, first.id), archive);
});

test("the transaction report and simulated refunds are scoped, atomic and idempotent", async () => {
  const email = `${prefix}-refunds@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه استرداد");
  const customer = await createCustomer(seller, "مشتری کارگاه");
  const link = await createPaymentLink(seller, { title: "استرداد ۱۲", amount: "۱۰۰۰", customerId: customer.id });
  const pending = await startPaymentAttempt(link.token, "failure");
  assert.ok(pending);
  assert.equal(await createDemoRefund(seller, await attemptId(pending.token), {
    amount: "۱", scenario: "success", requestId: randomUUID(),
  }), "not-refundable");
  const legacyFilter = readTransactionFilters({ status: "processing", q: "مشتري كارگاه" });
  assert.equal(legacyFilter.status, "");
  const unfinished = await listTransactionReport(seller, legacyFilter);
  assert.equal(unfinished.total, 0);
  assert.deepEqual(unfinished.byStatus, {});
  assert.equal(unfinished.hasAttempts, false);
  assert.equal((await listReport(seller, "transactions", reportFilters("transactions", {}), "export")).total, 0);

  const payment = await startPaymentAttempt(link.token, "success");
  assert.ok(payment);
  const completed = await completePaymentAttempt(payment.token);
  assert.ok(completed?.receipt_token && completed.tracking_code);
  const id = await attemptId(payment.token);
  assert.equal(await createDemoRefund(other, id, { amount: "۱۰۰", scenario: "success", requestId: randomUUID() }), "not-found");
  const failure = await createDemoRefund(seller, id, { amount: "۱۰۰۰", scenario: "failure", requestId: randomUUID() });
  assert.equal(typeof failure === "object" && failure.state, "failure");

  const input = { amount: "۶۰۰", scenario: "success", requestId: randomUUID() };
  const [first, repeated] = await Promise.all([createDemoRefund(seller, id, input), createDemoRefund(seller, id, input)]);
  assert.equal(typeof first === "object" && first.state, "success");
  assert.deepEqual(repeated, first);
  const concurrent = await Promise.all([1, 2].map(() =>
    createDemoRefund(seller, id, { ...input, amount: "۴۰۰", requestId: randomUUID() }),
  ));
  assert.equal(concurrent.filter(result => typeof result === "object" && result.state === "success").length, 1);
  assert.equal(concurrent.filter(result => result === "exceeds-remaining").length, 1);
  assert.equal(refundedAmount(await listPaymentRefunds(seller, id)), BigInt(1000));
  assert.deepEqual(await listPaymentRefunds(other, id), []);

  const paid = await listTransactionReport(seller, readTransactionFilters({
    status: "success", min: "۹۹۹", max: "۱۰۰۰", link: link.id, q: completed.tracking_code,
  }));
  assert.equal(paid.total, 1);
  assert.equal(paid.successfulTotal, "1000");
  assert.equal(paid.attempts[0].display_id, 100001);
  const byDisplayId = readTransactionFilters({ q: "۱۰۰۰۰۱" });
  assert.deepEqual((await listTransactionReport(seller, byDisplayId)).attempts.map(row => row.id), [id]);

  const retryLink = await createPaymentLink(seller, { title: "پرداخت دوباره", amount: "۲۰۰۰" });
  const failed = await startPaymentAttempt(retryLink.token, "failure");
  const abandoned = await startPaymentAttempt(retryLink.token, "abandon");
  assert.ok(failed && abandoned);
  assert.equal((await completePaymentAttempt(failed.token))?.state, "failure");
  assert.equal((await completePaymentAttempt(abandoned.token))?.state, "abandoned");
  const filtered = await listTransactionReport(seller, readTransactionFilters({ status: "failure" }));
  assert.equal(filtered.total, 1);
  assert.deepEqual(filtered.byStatus, {
    success: { count: 1, amount: "1000" },
    failure: { count: 1, amount: "2000" },
    abandoned: { count: 1, amount: "2000" },
  });
  assert.deepEqual((await listTransactionReport(other, readTransactionFilters({ link: retryLink.id }))).byStatus, {});
  assert.deepEqual((await listTransactionReport(seller, readTransactionFilters({ to: "۱۴۰۰/۰۱/۰۱" }))).byStatus, {});
  assert.equal((await completePaymentAttempt(pending.token))?.state, "abandoned");
  const numbered = await listTransactionReport(seller, readTransactionFilters({ sort: "oldest" }));
  assert.deepEqual(numbered.attempts.map(row => row.display_id), [100000, 100001, 100002, 100003]);

  const refunds = await listTransactionReport(seller, readTransactionFilters({ view: "refunds", sort: "lowest" }));
  assert.deepEqual(refunds.attempts.map(row => [row.amount_toman, row.status]), [
    ["400", "success"], ["600", "success"], ["1000", "failure"],
  ]);
  assert.ok(refunds.attempts.every(row => row.attempt_id === id));
  assert.ok(refunds.attempts.every(row => row.display_id === null));
  assert.equal(refunds.successfulTotal, "1000");
  assert.equal((await getSellerAttempt(seller, id))?.status, "success");
  assert.equal((await getPublicReceipt(completed.receipt_token))?.amount_toman, "1000");
  assert.equal(transactionReturnUrl("/dashboard/transactions?view=refunds&status=failure&page=2"), "/dashboard/transactions?view=refunds&status=failure&page=2");
  assert.equal(transactionReturnUrl("//example.test"), "/dashboard/transactions");
});

test("invoices use the existing payment and settlements reserve only available demo funds", async () => {
  const email = `${prefix}-invoices@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه فاکتور");
  const customer = await createCustomer(seller, "مشتری فاکتور");
  const outside = await createCustomer(other, "مشتری نامجاز فاکتور");
  const due = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const input = {
    requestId: randomUUID(), title: "فاکتور نخست", due, customerId: customer.id, note: "",
    items: [{ title: "قلم نمونه", quantity: "۲", unit: "۶۰۰" }],
  };
  assert.equal(await createInvoice(seller, { ...input, customerId: outside.id }), "customer");
  const [created, replay] = await Promise.all([createInvoice(seller, input), createInvoice(seller, input)]);
  assert.ok(typeof created === "object");
  assert.deepEqual(replay, created);
  const invoice = await getInvoice(seller, created.id);
  assert.ok(invoice);
  assert.equal(await getInvoice(other, created.id), null);
  assert.equal(invoice.amount_toman, "1200");
  assert.equal(await editPaymentLink(seller, invoice.link_id, { title: "تغییر مبلغ", amount: "۱" }), "not-editable");
  const attempt = await startPaymentAttempt(invoice.token, "success");
  assert.ok(attempt);
  assert.equal((await completePaymentAttempt(attempt.token))?.state, "success");
  assert.equal((await getInvoice(seller, created.id))?.status, "paid");
  assert.equal(await changeInvoice(seller, created.id, { cancel: true }), "locked");
  const report = await listDirectory(seller, "invoices", readDirectoryFilters({ status: "paid", q: "مشتری فاکتور" }, invoiceStatuses));
  assert.deepEqual(report.rows.map(row => row.id), [created.id]);
  const unpaid = await createInvoice(seller, { ...input, requestId: randomUUID(), title: "فاکتور قابل لغو" });
  assert.ok(typeof unpaid === "object");
  const beforeCancel = await getInvoice(seller, unpaid.id);
  assert.ok(beforeCancel);
  assert.ok(typeof await changeInvoice(seller, unpaid.id, { cancel: true }) === "object");
  assert.equal(await startPaymentAttempt(beforeCancel.token, "success"), null);
  assert.equal((await getInvoice(seller, unpaid.id))?.status, "cancelled");

  const paymentId = await attemptId(attempt.token);
  const refund = await createDemoRefund(seller, paymentId, { requestId: randomUUID(), amount: "۲۰۰", scenario: "success" });
  assert.ok(typeof refund === "object");
  assert.equal((await getSettlementBalance(seller)).available, "1200");
  await database().query("UPDATE payment_attempt SET finished_at = now() - interval '48 hours' WHERE id = $1", [paymentId]);
  const settlementInput = { requestId: randomUUID(), amount: "۷۰۰", destination: demoDestination };
  assert.equal(await requestSettlement(seller, { ...settlementInput, amount: "۱۲۰۱" }), "insufficient");
  const [first, second] = await Promise.all([
    requestSettlement(seller, settlementInput), requestSettlement(seller, { ...settlementInput, requestId: randomUUID() }),
  ]);
  const reserved = typeof first === "object" ? first : second;
  assert.ok(typeof reserved === "object");
  assert.ok([first, second].includes("insufficient"));
  assert.equal((await getSettlementBalance(seller)).available, "500");
  assert.equal(await getSettlement(other, reserved.id), null);
  assert.equal(await completeSettlement(other, reserved.id, "success"), "not-found");
  assert.deepEqual(await requestSettlement(seller, {
    ...settlementInput, requestId: (await database().query("SELECT request_id FROM settlement WHERE id = $1", [reserved.id])).rows[0].request_id,
  }), reserved);
  const newLink = await createPaymentLink(seller, { title: "پرداخت بعد از درخواست تسویه", amount: "۵۰۰" });
  const newAttempt = await startPaymentAttempt(newLink.token, "success");
  assert.ok(newAttempt);
  assert.equal((await completePaymentAttempt(newAttempt.token))?.state, "success");
  assert.equal((await getSettlementBalance(seller)).available, "1000");
  const next = { ...settlementInput, requestId: randomUUID(), amount: "۱۰۰۰" };
  assert.ok(typeof await requestSettlement(seller, next) === "object");
  assert.equal((await getSettlementBalance(seller)).available, "0");
  assert.equal(await completeSettlement(seller, reserved.id, "success"), "success");
  assert.equal((await getSettlementBalance(seller)).settledInRange, "0");
  await database().query("UPDATE settlement SET created_at = now() - interval '24 hours', finished_at = now() - interval '24 hours' WHERE id = $1", [reserved.id]);
  const today = dashboardDay(new Date());
  const yesterday = shiftDashboardDay(today, -1);
  const twoDaysAgo = shiftDashboardDay(today, -2);
  assert.equal((await getSettlementBalance(seller, database(), { from: yesterday, to: yesterday })).settledInRange, "700");
  assert.equal((await getSettlementBalance(seller, database(), { from: twoDaysAgo, to: twoDaysAgo })).settledInRange, "0");
  assert.equal((await getSettlementBalance(seller)).available, "0");
});

test("customer profiles keep their assigned financial history and are isolated by business", async () => {
  const email = `${prefix}-customer-profile@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه دفترچه");
  const customer = await createCustomer(seller, "مشتری اولیه", "+989123456789", { email: "customer@example.test", reference: "Case-19" });
  await assert.rejects(createCustomer(seller, "نام متفاوت", undefined, { reference: "case-19" }), { code: "23505" });
  assert.ok(await createCustomer(other, "مشتری دیگر", undefined, { reference: "case-19" }));
  assert.equal(await getCustomerProfile(other, customer.id), null);
  assert.equal(await setCustomerArchived(other, customer.id, true), false);
  const due = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const created = await createInvoice(seller, {
    requestId: randomUUID(), title: "فاکتور مشتری", due, customerId: customer.id, note: "",
    items: [{ title: "یک قلم", quantity: "۱", unit: "۵۰۰" }],
  });
  assert.ok(typeof created === "object");
  const invoice = await getInvoice(seller, created.id);
  assert.ok(invoice);
  const attempt = await startPaymentAttempt(invoice.token, "success");
  assert.ok(attempt);
  assert.equal((await completePaymentAttempt(attempt.token))?.state, "success");
  assert.ok(await updateCustomer(seller, customer.id, "مشتری ویرایش‌شده", "+989123456789"));
  const profile = await getCustomerProfile(seller, customer.id);
  assert.equal(profile?.paid_count, "1");
  assert.equal(profile?.paid_amount, "500");
  assert.equal(profile?.email, "customer@example.test");
  assert.equal((await getInvoice(seller, created.id))?.customer_name, "مشتری اولیه");
  assert.equal((await getSellerAttempt(seller, await attemptId(attempt.token)))?.customer_name, "مشتری اولیه");
  const directory = await listDirectory(seller, "customers", readDirectoryFilters({ q: "۰۹۱۲۳۴۵۶۷۸۹", status: "paid", min: "۵۰۰" }, customerStatuses));
  assert.deepEqual(directory.rows.map(row => [row.id, row.contact_tail]), [[customer.id, "6789"]]);
  assert.equal(await setCustomerArchived(seller, customer.id, true), true);
  assert.ok(!(await listCustomerOptions(seller)).some(row => row.id === customer.id));
  await assert.rejects(createPaymentLink(seller, { title: "پیوند تازه", amount: "۱۰۰", customerId: customer.id }), /مشتری/);
  assert.equal((await listDirectory(seller, "customers", readDirectoryFilters({}, customerStatuses))).total, 0);
  assert.equal((await listDirectory(seller, "customers", readDirectoryFilters({ status: "archived" }, customerStatuses))).total, 1);
  assert.equal((await listPaymentLinks(seller, { q: "فاکتور مشتری", status: "", archive: "all" })).total, 1);
  assert.equal((await listTransactionReport(seller, readTransactionFilters({ link: invoice.link_id }))).total, 1);
  assert.equal((await listDirectory(seller, "invoices", readDirectoryFilters({ context: customer.id }, invoiceStatuses))).total, 1);
  assert.equal(await setCustomerArchived(seller, customer.id, false), true);
  assert.ok((await listCustomerOptions(seller)).some(row => row.id === customer.id));
});

test("analytics filters the full dataset, calculates scoped financial totals and rejects foreign records", async () => {
  const title = "آزمون اختصاصی گزارش";
  for (let index = 0; index < 11; index++) {
    await createPaymentLink(owner, { title, amount: "۲۰۰۰", expiryHours: 1 });
  }
  await createPaymentLink(other, { title, amount: "۳۰۰۰", expiryHours: 1 });
  const links = reportFilters("links", { q: title, sort: "highest" });
  const list = await listReport(owner, "links", links);
  assert.equal(list.total, 11);
  assert.equal(list.rows.length, 10);
  assert.equal((await listReport(owner, "links", { ...links, page: 2 })).rows.length, 1);
  assert.equal((await listReport(owner, "links", links, "export")).rows.length, 11);
  assert.equal((await listReport(other, "links", links)).total, 1);
  assert.equal((await listReport(owner, "links", reportFilters("links", { q: title, category: "paid" }))).total, 0);
  assert.equal((await listReport(owner, "links", reportFilters("links", { period: "custom", from: "نامعتبر" }))).total, 0);

  const email = `${prefix}-reports@example.test`;
  emails.push(email);
  const reporter = await signup(email, "فروشگاه گزارش");
  const first = await createPaymentLink(reporter, { title: "پرداخت گزارش", amount: "۱۰۰۰", expiryHours: 1 });
  const started = await startPaymentAttempt(first.token, "success");
  assert.ok(started);
  assert.equal((await completePaymentAttempt(started.token))?.state, "success");
  await database().query(
    "INSERT INTO payment_refund (attempt_id, request_id, amount_toman, state) SELECT id, gen_random_uuid(), 250, 'success' FROM payment_attempt WHERE token = $1",
    [started.token],
  );
  const revenue = await listReport(reporter, "revenue", reportFilters("revenue", {}));
  assert.equal(revenue.summary[0]?.amount, "750");
  assert.equal(revenue.summary[0]?.refunds, "250");
  assert.equal(revenue.summary[0]?.payments, "1");
  const transactions = await listReport(reporter, "transactions", reportFilters("transactions", { q: "پرداخت گزارش" }));
  assert.equal(transactions.summary[0]?.status, "success");
  assert.equal((await listReport(owner, "transactions", reportFilters("transactions", { q: "پرداخت گزارش" }))).total, 0);
  assert.equal((await listReport(reporter, "settlements", reportFilters("settlements", {}))).total, 0);
});

test("business profile validates and persists only for its owner", async () => {
  const profile = { ownerName: "فروشنده ویرایش‌شده", displayName: "فروشگاه ویرایش‌شده", nationalId: "۰۰۰۰۰۰۰۰۴۲" };
  assert.equal(await saveBusinessProfile(owner, { ...profile, nationalId: "۱۲۳" }), "nationalId");
  assert.equal(await saveBusinessProfile({ ...other, businessId: owner.businessId }, profile), "missing");
  assert.equal(await saveBusinessProfile(owner, profile), "saved");
  assert.equal((await getBusinessProfile(owner)).national_id, "0000000042");
  assert.equal((await getBusinessProfile(other)).national_id, null);
  const response = await authRequest("sign-in/email", { email: emails[0], password });
  const updated = await getSeller(sessionHeaders(response));
  assert.equal(updated?.name, profile.ownerName);
  assert.equal(updated?.displayName, profile.displayName);
  assert.equal(await saveBusinessProfile(owner, { ownerName: owner.name, displayName: owner.displayName, nationalId: "" }), "saved");
  assert.equal((await getBusinessProfile(owner)).national_id, null);
});

test("configuration is scoped, selects a verified demo account and honors later notification preferences", async () => {
  const email = `${prefix}-configuration@example.test`;
  emails.push(email);
  const seller = await signup(email, "فروشگاه تنظیمات");
  const accountBody = "0000000000000000000042";
  const check = String(BigInt(98) - BigInt(`${accountBody}182700`) % BigInt(97)).padStart(2, "0");
  const shaba = `IR${check}${accountBody}`;
  assert.equal(normalizeSheba(shaba.replace("42", "۴۲")), shaba);
  assert.equal(normalizeSheba(`${shaba.slice(0, -1)}3`), null);
  assert.equal(await addBankAccount(seller, "حساب دمو", "IR12"), "invalid");
  assert.equal(await addBankAccount(seller, "حساب دمو", shaba), "saved");
  assert.equal(await addBankAccount(seller, "حساب تکراری", shaba), "duplicate");
  const [account] = await listBankAccounts(seller);
  assert.equal(account.iban_tail, "0042");
  assert.ok(!JSON.stringify(account).includes(shaba));
  assert.equal(await changeBankAccount(other, account.id, "approve"), "invalid");
  assert.equal(await changeBankAccount(seller, account.id, "default"), "invalid");
  assert.equal(await changeBankAccount(seller, account.id, "approve"), "saved");
  assert.equal(await changeBankAccount(seller, account.id, "default"), "saved");

  const link = await createPaymentLink(seller, { title: "پرداخت تنظیمات", amount: "۱۰۰۰" });
  assert.equal((await getPublicLink(link.token))?.checkout_message, "");
  assert.equal(await saveBusinessConfiguration(seller, { message: "پیام آزمایشی" }), true);
  assert.equal((await getPublicLink(link.token))?.checkout_message, "پیام آزمایشی");
  assert.equal((await getBusinessConfiguration(other)).checkout_message, "");
  assert.equal(await saveBusinessConfiguration(seller, { success: false, failure: true }), true);
  for (const scenario of ["failure", "success"] as const) {
    const attempt = await startPaymentAttempt(link.token, scenario);
    assert.ok(attempt);
    await completePaymentAttempt(attempt.token);
    const { rows: [result] } = await database().query("SELECT notify_in_panel FROM payment_attempt WHERE token = $1", [attempt.token]);
    assert.equal(result.notify_in_panel, scenario === "failure");
  }

  await database().query(`UPDATE payment_attempt a SET finished_at = now() - interval '24 hours' FROM payment_link l
    WHERE l.id = a.link_id AND l.business_id = $1 AND a.state = 'success'`, [seller.businessId]);
  const input = { requestId: randomUUID(), amount: (await getSettlementBalance(seller)).available, destination: account.id };
  assert.equal(await requestSettlement(other, input), "invalid");
  assert.equal(await requestSettlement(seller, { ...input, destination: demoDestination }), "invalid");
  const item = await requestSettlement(seller, input);
  assert.ok(typeof item === "object");
  assert.match((await getSettlement(seller, item.id))?.destination_name ?? "", /^حساب دمو/u);
  assert.equal(await changeBankAccount(seller, account.id, "remove"), "in-use");
});

test("sandbox keys are scoped and rotation takes effect without adding financial records", async () => {
  const title = "رکورد ایزوله فاز نهم";
  const created = await changeSandboxKey(owner, "create", "کلید آزمون");
  assert.ok(created?.secret);
  const [key] = await listSandbox(owner, "keys");
  assert.ok(!JSON.stringify(key).includes(created.secret));
  assert.equal(await changeSandboxKey(other, "revoke", key.id), null);
  const call = (method: "GET" | "POST", secret: string, payload: unknown = null) =>
    sandboxRequest(method, `Bearer ${secret}`, payload, 0, performance.now());
  assert.equal((await call("POST", created.secret, { title, amount: "صفر" })).status, 400);
  const request = await call("POST", created.secret, { title, amount: "۵۰۰۰" });
  assert.equal(request.status, 201);
  const [link] = await listSandbox(owner, "links");
  assert.equal(link.title, title);
  assert.equal(await changeSandboxLink(other, "paid", link.id, ""), false);
  assert.equal(await changeSandboxLink(owner, "paid", link.id, ""), true);
  assert.equal((await listReport(owner, "links", reportFilters("links", { q: title }))).total, 0);
  assert.equal((await listSandbox(other, "logs")).length, 0);
  const [log] = await listSandbox(owner, "logs");
  assert.equal(log.status, 201);
  assert.ok(!JSON.stringify(log).includes(created.secret));

  const rotated = await changeSandboxKey(owner, "rotate", key.id);
  assert.ok(rotated?.secret);
  assert.notEqual(rotated.secret, created.secret);
  assert.equal((await call("GET", created.secret)).status, 401);
  assert.equal((await call("GET", rotated.secret)).status, 200);
  const newKey = (await listSandbox(owner, "keys")).find(item => !item.revoked_at);
  assert.ok(newKey);
  assert.ok(await changeSandboxKey(owner, "revoke", newKey.id));
  assert.equal((await call("GET", rotated.secret)).status, 401);
});

test("support keeps messages and references scoped and checks the ticket state", async () => {
  const link = await createLink();
  const attempt = await startPaymentAttempt(link.token, "failure");
  assert.ok(attempt);
  const referenceId = await attemptId(attempt.token);
  assert.ok(!(await listTicketReferences(owner, "transactions", 1)).rows.some(row => row.id === referenceId));
  assert.equal(await getTicketReference(owner, "transactions", referenceId), null);
  await completePaymentAttempt(attempt.token);
  assert.ok((await listTicketReferences(owner, "transactions", 1)).rows.some(row => row.id === referenceId));
  assert.match(String((await getTicketReference(owner, "transactions", referenceId))?.display_id), /^\d{6}$/);
  assert.match(String((await getTicketReference(owner, "links", link.id))?.display_id), /^\d{4}$/);
  assert.equal(await getTicketReference(other, "links", link.id), null);
  assert.ok(!(await listTicketReferences(other, "links", 1)).rows.some(row => row.id === link.id));
  assert.equal(await createTicket(owner, "موضوع آزمون", "account", "متن آزمون", ""), null);
  for (const category of ["invoices", "developers"]) {
    assert.equal(await createTicket(owner, "موضوع آزمون", category, "متن آزمون", ""), null);
    const { rows: [legacy] } = await database().query<{ id: string }>(
      "INSERT INTO support_ticket (business_id, subject, category) VALUES ($1, 'Legacy ticket', $2) RETURNING id",
      [owner.businessId, category],
    );
    assert.equal(await getTicket(owner, legacy.id), null);
    assert.equal(await changeTicket(owner, legacy.id, "close", ""), false);
  }
  assert.equal(await createTicket(other, "موضوع آزمون", "links", "متن آزمون", link.id), null);
  const attachment = { name: "support.pdf", content: Buffer.from("%PDF-example") };
  const id = await createTicket(owner, "موضوع آزمون", "links", "شرح تیکت", link.id, attachment);
  assert.ok(id);
  assert.deepEqual(await getTicketAttachment(owner, id), attachment);
  assert.equal(await getTicketAttachment(other, id), null);
  assert.equal((await listTickets(other)).length, 0);
  assert.equal(await getTicket(other, id), null);
  assert.equal(await changeTicket(other, id, "close", ""), false);
  assert.equal(await changeTicket(owner, id, "demo", ""), true);
  assert.equal(await changeTicket(owner, id, "demo", ""), false);
  assert.equal(await changeTicket(owner, id, "reply", "پاسخ پذیرنده"), true);
  assert.equal(await changeTicket(owner, id, "close", ""), true);
  assert.equal(await changeTicket(owner, id, "reply", "بسته است"), false);
  assert.equal(await changeTicket(owner, id, "reply", "", attachment), false);
  const thread = await getTicket(owner, id);
  assert.equal(thread?.messages.length, 3);
  assert.deepEqual((await listTickets(owner)).find(ticket => ticket.id === id)?.last_message, thread?.messages.at(-1)?.created_at);
  assert.equal(await changeTicket(owner, id, "reopen", ""), true);
  assert.equal((await getTicket(owner, id))?.state, "open");
  assert.equal(await changeTicket(other, id, "reply", "", attachment), false);
  assert.equal(await changeTicket(owner, id, "reply", "", attachment), true);
  const attachedReply = (await getTicket(owner, id))?.messages.at(-1);
  assert.ok(attachedReply);
  assert.equal(attachedReply.body, "");
  assert.equal(attachedReply.attachment_name, attachment.name);
  assert.deepEqual(await getTicketAttachment(owner, id, attachedReply.id), attachment);
  assert.equal(await getTicketAttachment(other, id, attachedReply.id), null);
  assert.equal(await getTicketAttachment(owner, randomUUID(), attachedReply.id), null);

  await Promise.all(Array.from({ length: 5 }, () => createTicket(owner, "موضوع آزمون", "links", "", "")));
  const tickets = await listTickets(owner);
  assert.equal(tickets.length, 6);
  assert.ok(tickets.slice(1).every((ticket, index) => Number(ticket.number) < Number(tickets[index].number)));
  for (const { number } of tickets) {
    assert.match(number, /^[0-9]{4}$/);
    assert.ok(Number(number) >= 2123);
    assert.equal(new Set(number).size, 4);
    assert.ok([...number].slice(1).every((digit, index) => Math.abs(Number(digit) - Number(number[index])) > 1));
  }
});
