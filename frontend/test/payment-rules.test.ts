import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveRule, attemptOutcome, linkStatus, normalizeAmount } from "../server/payment-rules.ts";
import { parsePersianDate } from "../server/transaction-date.ts";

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
