"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createDemoRefund } from "@/server/payment-refunds";
import { requireDashboardSeller } from "../session";

export type RefundFormState = { error?: string; notice?: string; requestId?: string };

export async function submitDemoRefund(attemptId: string, previous: RefundFormState, data: FormData): Promise<RefundFormState> {
  const seller = await requireDashboardSeller();
  let result: Awaited<ReturnType<typeof createDemoRefund>>;
  try {
    result = await createDemoRefund(seller, attemptId, {
      requestId: String(data.get("requestId") ?? ""),
      amount: String(data.get("amount") ?? ""),
      scenario: String(data.get("scenario") ?? ""),
    });
  } catch (error) {
    console.error("Refund simulation failed", error);
    return { error: "استرداد ثبت نشد. دوباره تلاش کنید.", requestId: previous.requestId };
  }
  if (typeof result === "string") {
    const errors = {
      disabled: "استرداد آزمایشی در این محیط در دسترس نیست.",
      invalid: "مبلغ مثبت و سناریوی معتبر وارد کنید.",
      "not-found": "تراکنش در دسترس نیست.",
      "not-refundable": "استرداد فقط برای پرداخت موفق امکان دارد.",
      "exceeds-remaining": "مبلغ از مانده قابل استرداد بیشتر است.",
    };
    return { error: errors[result], requestId: previous.requestId };
  }
  revalidatePath(`/dashboard/transactions/${attemptId}`);
  revalidatePath("/dashboard/transactions");
  return {
    requestId: randomUUID(),
    notice: result.state === "success" ? "استرداد آزمایشی موفق ثبت شد." : "استرداد آزمایشی ناموفق ثبت شد.",
  };
}
