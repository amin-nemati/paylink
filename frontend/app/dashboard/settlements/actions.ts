"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { completeSettlement, requestSettlement } from "@/server/settlements";
import { requireDashboardSeller } from "../session";

export async function saveSettlement(_: string, form: FormData) {
  const seller = await requireDashboardSeller();
  if (form.get("confirmed") !== "yes") return "پیش از ثبت، درخواست را بازبینی و تأیید کنید.";
  const result = await requestSettlement(seller, {
    amount: String(form.get("amount") ?? ""), requestId: String(form.get("requestId") ?? ""),
    destination: String(form.get("destination") ?? ""),
  }).catch((error: unknown) => {
    console.error("Settlement request failed", error);
    return "error" as const;
  });
  if (typeof result === "string") {
    return {
      insufficient: "مبلغ درخواست از موجودی قابل تسویه بیشتر است.",
      invalid: "مبلغ صحیح و حساب مقصد آزمایشی را بررسی کنید.",
      disabled: "تسویه آزمایشی فقط در محیط محلی فعال است.",
      error: "درخواست ثبت نشد. دوباره تلاش کنید.",
    }[result];
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settlements");
  redirect(`/dashboard/settlements/${result.id}`);
}

export async function simulateSettlement(id: string, form: FormData) {
  if (form.get("outcome") !== "success") return;
  const outcome = await completeSettlement(await requireDashboardSeller(), id, "success");
  if (outcome === "not-found") notFound();
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settlements");
  revalidatePath(`/dashboard/settlements/${id}`);
}
