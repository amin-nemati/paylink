export type LinkState = "pending" | "paid" | "cancelled";
export type LinkStatus = LinkState | "expired";
export const transactionStatuses = ["success", "failure", "abandoned"] as const;
export type TransactionStatus = (typeof transactionStatuses)[number];
export type AttemptStatus = TransactionStatus | "processing";
export type Scenario = "success" | "failure" | "abandon";

export function normalizeDigits(input: string) {
  return input.replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) & 0xf),
  );
}

export function normalizeAmount(input: string): number | null {
  const digits = normalizeDigits(input.trim());
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:٬\d{3})+)$/.test(digits)) return null;
  const amount = Number(digits.replace(/[,٬]/g, ""));
  return amount > 0 && Number.isSafeInteger(amount) ? amount : null;
}

export function linkStatus(state: LinkState, expiresAt: Date, now: Date): LinkStatus {
  return state === "pending" && now >= expiresAt ? "expired" : state;
}

export function attemptOutcome(
  scenario: Scenario,
  link: LinkStatus,
  expiresAt: Date,
  now: Date,
): TransactionStatus {
  if (now >= expiresAt || link !== "pending" || scenario === "abandon") return "abandoned";
  return scenario;
}

export function archiveRule(status: LinkStatus, hasAttempts: boolean) {
  if (status !== "pending") return "archive";
  return hasAttempts ? "cancel-first" : "cancel-and-archive";
}

export function isExpiryHours(hours: number) {
  return Number.isInteger(hours) && hours > 0 && hours <= 2_147_483_647;
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
