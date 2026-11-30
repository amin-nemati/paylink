"use server";

import { revalidatePath } from "next/cache";
import { updateBusinessSettings } from "@/server/business-settings";
import { isExpiryHours, normalizeAmount } from "@/server/payment-rules";
import { requireDashboardSeller } from "../session";

export type SettingsFormState = {
  nameError?: string;
  expiryError?: string;
  formError?: string;
  saved?: { name: string; hours: string };
};

export async function saveSettings(_: SettingsFormState, form: FormData): Promise<SettingsFormState> {
  const seller = await requireDashboardSeller();
  const name = form.get("displayName");
  const hours = form.get("expiryHours");
  const expiry = typeof hours === "string" ? normalizeAmount(hours) : null;

  const nameError = typeof name !== "string" || !name.trim() ? "نام نمایشی کسب‌وکار را وارد کنید." : undefined;
  const expiryError = expiry === null || !isExpiryHours(expiry) ? "مهلت را به‌صورت تعداد صحیح و مثبت ساعت وارد کنید." : undefined;
  if (nameError || expiryError || typeof name !== "string" || typeof hours !== "string" || expiry === null) {
    return { nameError, expiryError };
  }
  try {
    if (!await updateBusinessSettings(seller, name, expiry)) {
      return { formError: "تنظیمات ذخیره نشد. صفحه را تازه‌سازی کنید." };
    }
  } catch (error) {
    console.error("Business settings save failed", error);
    return { formError: "تنظیمات ذخیره نشد. دوباره تلاش کنید." };
  }

  revalidatePath("/dashboard", "layout");
  return { saved: { name, hours } };
}
