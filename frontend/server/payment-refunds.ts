import { database, transaction } from "./db.ts";
import { demoFinanceEnabled, lockBusinessFinance } from "./demo-finance.ts";
import { isUuid, normalizeAmount } from "./payment-rules.ts";
import type { Seller } from "./seller.ts";

export type RefundState = "success" | "failure";
export type PaymentRefund = {
  id: string;
  amount_toman: string;
  state: RefundState;
  created_at: Date;
};

export { demoFinanceEnabled as demoRefundsEnabled };

export async function listPaymentRefunds(seller: Seller, attemptId: string) {
  if (!isUuid(attemptId)) return [];
  const { rows } = await database().query<PaymentRefund>(
    `SELECT r.id, r.amount_toman, r.state, r.created_at
     FROM payment_refund r JOIN payment_attempt a ON a.id = r.attempt_id
     JOIN payment_link l ON l.id = a.link_id
     WHERE l.business_id = $1 AND a.id = $2
     ORDER BY r.created_at DESC, r.id DESC`,
    [seller.businessId, attemptId],
  );
  return rows;
}

export function refundedAmount(refunds: PaymentRefund[]) {
  return refunds.reduce((amount, refund) =>
    refund.state === "success" ? amount + BigInt(refund.amount_toman) : amount, BigInt(0));
}

export async function createDemoRefund(seller: Seller, attemptId: string, input: {
  requestId: string;
  amount: string;
  scenario: string;
}) {
  if (!demoFinanceEnabled()) return "disabled";
  if (!isUuid(attemptId)) return "not-found";
  const amount = normalizeAmount(input.amount);
  if (!isUuid(input.requestId) || amount === null || (input.scenario !== "success" && input.scenario !== "failure")) {
    return "invalid";
  }

  return transaction(async client => {
    await lockBusinessFinance(client, seller.businessId);
    const { rows: [attempt] } = await client.query<{ state: string; amount_toman: string }>(
      `SELECT a.state, l.amount_toman FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.id = $2 FOR UPDATE OF a`,
      [seller.businessId, attemptId],
    );
    if (!attempt) return "not-found";
    if (attempt.state !== "success") return "not-refundable";

    const { rows: [previous] } = await client.query<PaymentRefund>(
      "SELECT id, amount_toman, state, created_at FROM payment_refund WHERE attempt_id = $1 AND request_id = $2",
      [attemptId, input.requestId],
    );
    if (previous) return previous;
    const { rows: [summary] } = await client.query<{ total: string }>(
      "SELECT coalesce(sum(amount_toman), 0) AS total FROM payment_refund WHERE attempt_id = $1 AND state = 'success'",
      [attemptId],
    );
    if (BigInt(amount) > BigInt(attempt.amount_toman) - BigInt(summary.total)) return "exceeds-remaining";

    const { rows: [result] } = await client.query<PaymentRefund>(
      `INSERT INTO payment_refund (attempt_id, request_id, amount_toman, state)
       VALUES ($1, $2, $3, $4) RETURNING id, amount_toman, state, created_at`,
      [attemptId, input.requestId, amount, input.scenario],
    );
    return result;
  });
}
