"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { changePaymentLink, createPaymentLink, editPaymentLink, type LinkChange } from "@/server/payment-links";
import { isExpiryHours, isUuid, normalizeAmount } from "@/server/payment-rules";
import { requireDashboardSeller } from "../session";

export type LinkFormState = {
  errors: Partial<Record<"title" | "amount" | "expiryHours" | "reference" | "form", string>>;
};

export async function savePaymentLink(existingId: string | null, _: LinkFormState, form: FormData): Promise<LinkFormState> {
  const seller = await requireDashboardSeller();
  const read = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const title = read("title");
  const amount = read("amount");
  const expiry = read("expiryHours");
  const expiryHours = expiry ? normalizeAmount(expiry) : existingId || !form.has("expiryHours") ? undefined : null;
  const reference = read("reference");
  const requestId = read("requestId");
  const errors: LinkFormState["errors"] = {};

  if (!title) errors.title = "عنوان لینک را وارد کنید.";
  if (normalizeAmount(amount) === null) errors.amount = "مبلغ را به‌صورت عدد صحیح و مثبت وارد کنید.";
  if (expiryHours !== undefined && (expiryHours === null || !isExpiryHours(expiryHours))) {
    errors.expiryHours = "مهلت را به‌صورت تعداد صحیح ساعت وارد کنید.";
  }
  if (reference.length > 120) errors.reference = "شناسه مرجع باید حداکثر ۱۲۰ نویسه باشد.";
  if (!existingId && !isUuid(requestId)) errors.form = "صفحه ساخت لینک را دوباره باز کنید.";
  if (expiryHours === null || Object.keys(errors).length) return { errors };

  const input = { title, amount, expiryHours, description: read("description"), reference };
  let id = existingId;
  try {
    if (existingId) {
      const result = await editPaymentLink(seller, existingId, input);
      if (result !== "updated") {
        return { errors: { form: "ویرایش فقط پیش از اولین تلاش برای لینک فعال ممکن است." } };
      }
    } else {
      id = (await createPaymentLink(seller, { ...input, requestId })).id;
    }
  } catch (error) {
    console.error("Payment link save failed", error);
    return { errors: { form: "لینک ذخیره نشد. دوباره تلاش کنید." } };
  }
  if (!id) notFound();
  refreshLinks();
  revalidatePath(`/dashboard/payment-links/${id}`);
  redirect(`/dashboard/payment-links/${id}`);
}

export async function confirmPaymentLinkChange(id: string, action: LinkChange): Promise<string> {
  const seller = await requireDashboardSeller();
  if (action !== "cancel" && action !== "archive" && action !== "restore") notFound();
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
