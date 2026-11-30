"use server";

import { notFound, redirect } from "next/navigation";
import { completePaymentAttempt, getPublicAttempt, startPaymentAttempt } from "@/server/payment-attempts";

export async function beginPayment(token: string, form: FormData) {
  if (!/^[a-f0-9]{64}$/.test(token)) notFound();
  const path = `/pay/${token}`;
  const scenario = form.get("scenario");
  if (scenario !== "success" && scenario !== "failure" && scenario !== "abandon") redirect(path);
  const attempt = await startPaymentAttempt(token, scenario);
  if (!attempt) redirect(path);
  redirect(`${path}/attempt/${attempt.token}`);
}

export async function finishPayment(token: string, attemptToken: string) {
  if (!await getPublicAttempt(token, attemptToken)) notFound();
  const result = await completePaymentAttempt(attemptToken);
  if (!result) notFound();
  if (result.receipt_token) redirect(`/receipt/${result.receipt_token}`);
  redirect(`/pay/${token}/attempt/${attemptToken}`);
}
