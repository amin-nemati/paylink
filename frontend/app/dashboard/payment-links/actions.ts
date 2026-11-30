"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getCustomer } from "@/server/customers";
import { changePaymentLink, createPaymentLink } from "@/server/payment-links";
import { isExpiryHours, normalizeAmount } from "@/server/payment-rules";
import { requireDashboardSeller } from "../session";

export type LinkFormState = {
  errors: Partial<Record<"title" | "amount" | "expiryHours" | "customerId" | "form", string>>;
};

export async function savePaymentLink(_: LinkFormState, form: FormData): Promise<LinkFormState> {
  const seller = await requireDashboardSeller();
  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const title = read("title");
  const amount = read("amount");
  const expiryHours = form.has("expiryHours") ? normalizeAmount(read("expiryHours")) : undefined;
  const customerId = read("customerId");
  const errors: LinkFormState["errors"] = {};

  if (!title) errors.title = "عنوان لینک را وارد کنید.";
  if (normalizeAmount(amount) === null) errors.amount = "مبلغ را به‌صورت عدد صحیح و مثبت وارد کنید.";
  if (expiryHours !== undefined && (expiryHours === null || !isExpiryHours(expiryHours))) {
    errors.expiryHours = "مهلت را به‌صورت تعداد صحیح ساعت وارد کنید.";
  }
  if (expiryHours === null || Object.keys(errors).length) return { errors };
  if (customerId && !await getCustomer(seller, customerId)) {
    return { errors: { customerId: "این مشتری در دسترس نیست." } };
  }

  let id: string;
  try {
    const link = await createPaymentLink(seller, {
      title, amount, expiryHours, customerId, description: read("description"),
    });
    id = link.id;
  } catch (error) {
    console.error("Payment link creation failed", error);
    return { errors: { form: "لینک ساخته نشد. دوباره تلاش کنید." } };
  }
  refreshLinks();
  redirect(`/dashboard/payment-links/${id}`);
}

export async function confirmPaymentLinkChange(id: string, action: "cancel" | "archive"): Promise<string> {
  const seller = await requireDashboardSeller();
  if (action !== "cancel" && action !== "archive") notFound();
  const result = await changePaymentLink(seller, id, action);
  if (result === "not-found") notFound();
  if (result === "not-pending") return "مهلت لینک گذشته یا قبلاً پرداخت شده است. برای دیدن وضعیت تازه، صفحه را تازه‌سازی کنید.";
  if (result === "cancel-first") return "تلاشی برای این لینک ثبت شده است. ابتدا آن را لغو کنید.";
  refreshLinks();
  revalidatePath(`/dashboard/payment-links/${id}`);
  redirect(`/dashboard/payment-links/${id}`);
}

function refreshLinks() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/payment-links");
}
