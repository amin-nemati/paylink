import banks from "./banks.json" with { type: "json" };
import { toEnDigits } from "./persian.ts";

export type BankNumberMethod = "card" | "sheba";

export function findBankByName(name: string) {
  return banks.find(bank => bank.name === name);
}

export function normalizeBankNumber(input: string, method: BankNumberMethod) {
  const compact = toEnDigits(input).replace(/[\s-]/g, "");
  return method === "sheba" ? compact.replace(/^IR/i, "") : compact;
}

function validCard(digits: string) {
  const sum = Array.from(digits).reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 === 0 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return sum % 10 === 0 && !/^0+$/.test(digits);
}

export function normalizeSheba(input: string) {
  const digits = normalizeBankNumber(input, "sheba");
  if (!/^\d{24}$/.test(digits)) return null;
  const checksum = Number(digits.slice(0, 2));
  if (checksum < 2 || checksum > 98) return null;
  const rearranged = `${digits.slice(2)}1827${digits.slice(0, 2)}`;
  return BigInt(rearranged) % BigInt(97) === BigInt(1) ? `IR${digits}` : null;
}

export function inspectBankNumber(input: string, method: BankNumberMethod) {
  const digits = normalizeBankNumber(input, method);
  const card = method === "card";
  const limit = card ? 16 : 24;
  const hasPrefix = /^\d+$/.test(digits) && digits.length >= (card ? 6 : 5);
  const bank = hasPrefix ? banks.find(entry => card
    ? entry.cardPrefixes.includes(digits.slice(0, 6))
    : entry.shebaCodes.includes(digits.slice(2, 5))) : undefined;

  let status: "incomplete" | "format" | "checksum" | "valid" = "incomplete";
  if (!/^\d*$/.test(digits) || digits.length > limit) status = "format";
  else if (digits.length === limit) {
    status = (card ? validCard(digits) : normalizeSheba(digits)) ? "valid" : "checksum";
  }
  return { digits, bank, hasPrefix, status };
}

