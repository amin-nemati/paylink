import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePhone } from "../lib/phone-number.ts";
import { dashboardRange } from "../server/dashboard-range.ts";
import { readSettlementList } from "../server/settlement-list-filters.ts";
import { archiveRule, attemptOutcome, linkStatus, normalizeAmount } from "../server/payment-rules.ts";
import { parsePersianDate } from "../server/transaction-date.ts";
import { readTransactionFilters, transactionBounds, transactionReturnUrl } from "../server/transaction-report-filters.ts";

test("normalizes Persian, Arabic and Latin digits into whole tomans", () => {
  for (const text of ["۱۲۳٬۴۵۶", "١٢٣,٤٥٦", " 123456 ", "۱٢3۴۵6"]) {
    assert.equal(normalizeAmount(text), 123456);
  }
  for (const text of ["", "0", "-۱", "۱٫۵", "۱,۲۳", "5e4", "9007199254740992"]) {
    assert.equal(normalizeAmount(text), null);
  }
  assert.equal(normalizeAmount("9007199254740991"), Number.MAX_SAFE_INTEGER);
});

test("the exact deadline blocks both a new attempt and success", () => {
  const deadline = new Date("2030-01-01T00:00:00Z");
  const before = new Date(deadline.getTime() - 1);
  assert.equal(linkStatus("pending", deadline, before), "pending");
  assert.equal(linkStatus("pending", deadline, deadline), "expired");
  assert.equal(linkStatus("paid", deadline, deadline), "paid");
  assert.equal(linkStatus("cancelled", deadline, deadline), "cancelled");
  assert.equal(attemptOutcome("success", "pending", deadline, before), "success");
  assert.equal(attemptOutcome("success", "pending", deadline, deadline), "abandoned");
  assert.equal(attemptOutcome("success", "cancelled", deadline, before), "abandoned");
  assert.equal(attemptOutcome("failure", "pending", deadline, before), "failure");
  assert.equal(attemptOutcome("abandon", "pending", deadline, before), "abandoned");
});

test("pending links with history require a separate cancellation", () => {
  assert.equal(archiveRule("pending", false), "cancel-and-archive");
  assert.equal(archiveRule("pending", true), "cancel-first");
  for (const status of ["cancelled", "expired", "paid"] as const) {
    assert.equal(archiveRule(status, true), "archive");
  }
});

test("transaction filter dates accept local digits and reject invalid Jalali days", () => {
  for (const input of ["۱۴۰۵/۹/۹", " 1405/09/09 ", "١٤٠٥-٠٩-٠٩"]) {
    assert.equal(parsePersianDate(input), "2026-11-30");
  }
  assert.equal(parsePersianDate("۱۳۹۹/۱۲/۳۰"), "2021-03-20");
  for (const input of ["", "۱۴۰۰/۱۲/۳۰", "۱۴۰۵/۱۳/۰۱", "۱۴۰۵/۹-۹", "۱۴۰۵/۰/۰", "9999/01/01"]) {
    assert.equal(parsePersianDate(input), null);
  }
});

test("dashboard ranges use the Tehran calendar and validate inclusive Persian dates", () => {
  const now = new Date("2024-03-20T21:00:00Z");
  assert.equal(dashboardRange({ period: "today" }, now).from, "2024-03-21");
  assert.equal(dashboardRange({}, now).from, "2024-03-21");
  assert.equal(dashboardRange({}, now).key, "today");
  assert.equal(dashboardRange({ period: "week" }, now).from, "2024-03-15");
  const selected = dashboardRange({ period: "custom", from: "۱۴۰۳/۰۱/۰۱", to: "۱۴۰۳/۰۱/۰۲" }, now);
  assert.equal(selected.from, "2024-03-20");
  assert.equal(selected.to, "2024-03-21");
  assert.equal(selected.days, 2);
  assert.ok(dashboardRange({ period: "custom", from: "۱۴۰۳/۰۱/۰۳", to: "۱۴۰۳/۰۱/۰۲" }, now).error);
  const future = dashboardRange({ period: "custom", from: "۱۴۰۳/۰۱/۰۱", to: "۱۴۰۳/۰۱/۰۳" }, now);
  assert.equal(future.key, "custom");
  assert.equal(future.to, "2024-03-22");
  assert.ok(dashboardRange({ period: "custom", from: "۱۴۰۳/۰۱/۰۱", to: "۱۴۰۵/۰۱/۰۱" }, now).error);
});

test("settlement totals use complete Tehran days and respect custom bounds", () => {
  const now = new Date("2024-03-20T21:00:00Z");
  assert.deepEqual(readSettlementList({ period: "week" }, now).completedDates, { from: "2024-03-14", to: "2024-03-20" });
  assert.deepEqual(readSettlementList({ period: "all" }, now).completedDates, { from: null, to: "2024-03-20" });
  assert.deepEqual(
    readSettlementList({ period: "custom", from: "۱۴۰۳/۰۱/۰۱", to: "۱۴۰۳/۰۱/۰۳" }, now).completedDates,
    { from: "2024-03-20", to: "2024-03-20" },
  );
});

test("the transaction page defaults to today and preserves an explicit all-time range", () => {
  const today = "2024-03-21";
  const defaultBounds = transactionBounds(readTransactionFilters({ status: "success" }), today);
  assert.deepEqual([defaultBounds.from, defaultBounds.to], [today, today]);

  const allUrl = "/dashboard/transactions?status=success&period=all&page=2";
  const allBounds = transactionBounds(readTransactionFilters({ period: "all" }), today);
  assert.deepEqual([allBounds.from, allBounds.to], [null, null]);
  assert.equal(transactionReturnUrl(allUrl), allUrl);

  const customBounds = transactionBounds(readTransactionFilters({ from: "۱۴۰۳/۰۱/۰۱" }), today);
  assert.deepEqual([customBounds.from, customBounds.to], ["2024-03-20", null]);
});

test("Iranian mobile numbers normalize to one identity across input formats", () => {
  assert.equal(normalizePhone("۰۹۱۲ ۱۲۳ ۴۵۶۷"), "+989121234567");
  assert.equal(normalizePhone("٠٠٩٨(٩١٢)١٢٣٤٥٦٧"), "+989121234567");
  assert.equal(normalizePhone("09121234567"), "+989121234567");
  assert.equal(normalizePhone("+447911123456"), null);
  assert.equal(normalizePhone("02112345678"), null);
});
