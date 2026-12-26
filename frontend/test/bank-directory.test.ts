import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import banks from "../lib/banks.json" with { type: "json" };
import { inspectBankNumber, normalizeSheba } from "../lib/bank-directory.ts";
import { resolveDemoBankAccount } from "../server/bank-accounts.ts";

test("bank lookup uses available prefixes independently of the checksum", () => {
  for (const [card, name] of [["603799", "بانک ملی ایران"], ["610433", "بانک ملت"], ["۶۰۳۷۹۹", "بانک ملی ایران"], ["٦١٠٤٣٣", "بانک ملت"]]) {
    const result = inspectBankNumber(card, "card");
    assert.equal(result.bank?.name, name);
    assert.equal(result.status, "incomplete");
  }
  for (const sheba of ["IR12056", "۱۲-۰۵۶", "ir ١٢-٠٥٦"]) {
    assert.equal(inspectBankNumber(sheba, "sheba").bank?.name, "بانک سامان");
  }
  assert.equal(inspectBankNumber("IRxx056", "sheba").status, "format");
  assert.equal(inspectBankNumber("IR1205", "sheba").hasPrefix, false);
  assert.equal(inspectBankNumber("60379", "card").hasPrefix, false);
  assert.equal(inspectBankNumber("603799", "card").bank?.name, "بانک ملی ایران");
  assert.equal(inspectBankNumber("", "card").bank, undefined);
  assert.equal(inspectBankNumber("610433", "card").bank?.name, "بانک ملت");
  assert.equal(inspectBankNumber("123456", "card").hasPrefix, true);
  assert.equal(inspectBankNumber("123456", "card").bank, undefined);
  assert.equal(inspectBankNumber("IR12999", "sheba").hasPrefix, true);
  assert.equal(inspectBankNumber("IR12999", "sheba").bank, undefined);
  assert.equal(inspectBankNumber("62198618", "card").bank?.name, "بانک سامان");
  assert.equal(inspectBankNumber("62198619", "card").bank?.name, "بانک سامان");
  assert.equal(inspectBankNumber("502229", "card").bank?.name, "بانک پاسارگاد");
  assert.equal(inspectBankNumber("639599", "card").bank?.name, "بانک قوامین (سابق، سپه)");
});

test("Luhn and MOD97 accept valid formatting and reject invalid checksums", () => {
  assert.equal(inspectBankNumber("۶۲۱۹-۸۶۰۰ ۰۰۰۰ ۰۰۰۱", "card").status, "valid");
  assert.equal(inspectBankNumber("6219860000000002", "card").status, "checksum");
  assert.equal(inspectBankNumber("62198600000000012", "card").status, "format");
  assert.equal(inspectBankNumber("621986x", "card").status, "format");
  const iban = resolveDemoBankAccount("card", "621986", { businessId: randomUUID(), id: randomUUID() })!.iban;
  assert.equal(inspectBankNumber(iban, "sheba").status, "valid");
  assert.equal(inspectBankNumber(`${iban.slice(0, -1)}${iban.endsWith("9") ? "8" : "9"}`, "sheba").status, "checksum");
  assert.equal(normalizeSheba(`IRIR${iban.slice(2)}`), null);
});

test("simulated accounts depend on the bank and request without receiving the full card", () => {
  const request = { businessId: randomUUID(), id: randomUUID() };
  const account = resolveDemoBankAccount("card", "621986", request);
  assert.ok(account?.simulated);
  assert.equal(account.name, "بانک سامان");
  assert.equal(account.iban.slice(4, 7), "056");
  assert.equal(normalizeSheba(account.iban), account.iban);
  assert.deepEqual(resolveDemoBankAccount("card", "621986", request), account);
  assert.notEqual(resolveDemoBankAccount("card", "621986", { ...request, id: randomUUID() })?.iban, account.iban);
  assert.equal(resolveDemoBankAccount("card", "6219860000001116", request), null);
  assert.equal(resolveDemoBankAccount("card", "621986", { ...request, id: "" }), null);
  const unknown = resolveDemoBankAccount("card", "123456", request);
  assert.equal(unknown?.name, "بانک ناشناخته");
  assert.equal(unknown?.iban.slice(4, 7), "000");
});

test("all directory entries resolve to their own local SVG asset", () => {
  const prefixes = new Set<string>();
  const codes = new Set<string>();
  for (const bank of banks) {
    for (const prefix of bank.cardPrefixes) {
      assert.match(prefix, /^\d{6}$/);
      assert.equal(prefixes.has(prefix), false);
      assert.equal(inspectBankNumber(prefix, "card").bank?.name, bank.name);
      prefixes.add(prefix);
    }
    for (const code of bank.shebaCodes) {
      assert.match(code, /^\d{3}$/);
      assert.equal(codes.has(code), false);
      assert.equal(inspectBankNumber(`IR12${code}`, "sheba").bank?.name, bank.name);
      codes.add(code);
    }
    const asset = new URL(`../public/${bank.logo}`, import.meta.url);
    assert.ok(existsSync(asset), bank.name);
    assert.match(readFileSync(asset, "utf8"), /<svg\b/);
  }
});
