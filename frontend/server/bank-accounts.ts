import { createHash } from "node:crypto";
import { inspectBankNumber, normalizeSheba } from "../lib/bank-directory.ts";
import { database, transaction } from "./db.ts";
import { demoFinanceEnabled, lockBusinessFinance } from "./demo-finance.ts";
import { isUuid } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export const bankStatuses = { verified: "تأیید شده", pending: "در انتظار تأیید" } as const;
export type BankAccount = {
  id: string; name: string; iban_tail: string; demo_iban: string | null; state: keyof typeof bankStatuses | "rejected";
  is_default: boolean; is_simulated: boolean; created_at: Date;
};

export { normalizeSheba } from "../lib/bank-directory.ts";

export function resolveDemoBankAccount(method: string, value: string, request?: { id: string; businessId: string }) {
  if (method === "sheba") {
    const iban = normalizeSheba(value);
    const bank = iban ? inspectBankNumber(iban, "sheba").bank : undefined;
    return iban && bank ? { iban, name: bank.name, simulated: false } : null;
  }
  if (method !== "card" || !/^\d{6}$/.test(value) || !request || !isUuid(request.id)) return null;
  const { bank } = inspectBankNumber(value, "card");
  // A retry with the same random request ID must generate the same demo account.
  const digest = createHash("sha256").update(`${request.businessId}:${request.id}:${value}`).digest("hex");
  const account = (BigInt(`0x${digest}`) % BigInt("10000000000000000000")).toString().padStart(19, "0");
  const body = (bank?.shebaCodes[0] ?? "000") + account;
  const checksum = String(BigInt(98) - BigInt(`${body}182700`) % BigInt(97)).padStart(2, "0");
  return { iban: `IR${checksum}${body}`, name: bank?.name ?? "بانک ناشناخته", simulated: true };
}

export function demoBankLabel(account: Pick<BankAccount, "name" | "iban_tail">) {
  return `${account.name} · ${new Intl.NumberFormat("fa-IR", { useGrouping: false, minimumIntegerDigits: 4 }).format(Number(account.iban_tail))}`;
}

export async function listBankAccounts(seller: Seller) {
  const { rows } = await database().query<BankAccount>(
    "SELECT id, name, iban_tail, demo_iban, state, is_default, is_simulated, created_at FROM business_bank_account WHERE business_id = $1 ORDER BY created_at DESC, id DESC",
    [seller.businessId],
  );
  return rows;
}

export async function addBankAccount(seller: Seller, title: string, sheba: string, simulated = false) {
  if (!demoFinanceEnabled()) return "disabled";
  const name = title.trim();
  const iban = normalizeSheba(sheba);
  if (!name || name.length > 80 || !iban) return "invalid";
  const hash = createHash("sha256").update(iban).digest("hex");
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const { rows: [{ total, existing }] } = await client.query<{ total: number; existing: boolean }>(
      `SELECT count(*)::integer AS total, coalesce(bool_or(iban_hash = $2), false) AS existing
       FROM business_bank_account WHERE business_id = $1`, [seller.businessId, hash],
    );
    if (existing) return simulated ? "saved" : "duplicate";
    if (total >= 100) return "limit";
    const { rowCount } = await client.query(
      `INSERT INTO business_bank_account (business_id, name, iban_hash, iban_tail, is_simulated, demo_iban)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (business_id, iban_hash) DO NOTHING`,
      [seller.businessId, name, hash, iban.slice(-4), simulated, simulated ? iban : null],
    );
    return rowCount || simulated ? "saved" : "duplicate";
  });
}

export async function changeBankAccount(seller: Seller, id: string, operation: string) {
  if (!demoFinanceEnabled()) return "disabled";
  if (!isUuid(id) || !["approve", "default", "remove"].includes(operation)) return "invalid";
  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const scope = [seller.businessId, id];
    const { rows: [account] } = await client.query<BankAccount>(
      "SELECT state, is_default FROM business_bank_account WHERE business_id = $1 AND id = $2", scope,
    );
    if (!account) return "invalid";
    if (operation === "remove") {
      const { rowCount } = await client.query(
        `DELETE FROM business_bank_account WHERE business_id = $1 AND id = $2
         AND NOT EXISTS (SELECT 1 FROM settlement WHERE business_id = $1 AND destination = $2::uuid::text)`, scope,
      );
      return rowCount ? "saved" : "in-use";
    }
    if (operation === "default") {
      if (account.state !== "verified") return "invalid";
      await client.query("UPDATE business_bank_account SET is_default = false WHERE business_id = $1 AND is_default", [seller.businessId]);
      await client.query("UPDATE business_bank_account SET is_default = true WHERE business_id = $1 AND id = $2", scope);
      return "saved";
    }
    if (account.state === "verified") return "invalid";
    await client.query("UPDATE business_bank_account SET state = 'verified' WHERE business_id = $1 AND id = $2", scope);
    return "saved";
  });
}
