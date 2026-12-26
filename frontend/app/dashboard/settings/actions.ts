"use server";

import { revalidatePath } from "next/cache";
import { addBankAccount, changeBankAccount, resolveDemoBankAccount } from "@/server/bank-accounts";
import { saveBusinessConfiguration, saveBusinessProfile, updateBusinessSettings } from "@/server/business-settings";
import { isExpiryHours, normalizeAmount } from "@/server/payment-rules";
import { requireDashboardSeller } from "../session";

export type SettingsFormState = { error?: string; saved?: boolean };

export async function saveSettings(section: string, _: SettingsFormState, form: FormData): Promise<SettingsFormState> {
  const seller = await requireDashboardSeller();
  const read = (key: string) => String(form.get(key) ?? "").trim();
  let success = false;
  try {
    switch (section) {
      case "business": {
        const result = await saveBusinessProfile(seller, {
          ownerName: read("ownerName"), displayName: read("displayName"),
          nationalId: read("nationalId"),
        });
        if (result !== "saved") return { error: {
          owner: "نام صاحب حساب باید بین ۱ تا ۱۰۰ نویسه باشد.",
          business: "نام کسب‌وکار باید بین ۱ تا ۱۰۰ نویسه باشد.",
          nationalId: "کد ملی باید ۱۰ رقم داشته باشد.",
          missing: "اطلاعات کسب‌وکار پیدا نشد.",
        }[result] };
        success = true;
        break;
      }
      case "links": {
        const expiry = normalizeAmount(read("expiryHours"));
        if (expiry === null || !isExpiryHours(expiry)) return { error: "مهلت را به‌صورت تعداد صحیح و مثبت ساعت وارد کنید." };
        success = await updateBusinessSettings(seller, null, expiry);
        break;
      }
      case "checkout": {
        const message = form.get("intent") === "reset" ? "" : read("message");
        if (message.length > 180) return { error: "پیام می‌تواند حداکثر ۱۸۰ نویسه باشد." };
        success = await saveBusinessConfiguration(seller, { message });
        break;
      }
      case "notifications":
        success = await saveBusinessConfiguration(seller, { success: form.has("success"), failure: form.has("failure") });
        break;
      case "bank-add":
      case "bank-change": {
        let result;
        if (section === "bank-add") {
          const method = read("method");
          const account = resolveDemoBankAccount(method, method === "card" ? read("cardPrefix") : read("number"), {
            id: read("requestId"), businessId: seller.businessId,
          });
          if (!account) return { error: method === "card"
            ? "ثبت آزمایشی کارت انجام نشد. دوباره تلاش کنید."
            : "شماره شبا یا شناسه بانک آن معتبر نیست." };
          result = await addBankAccount(seller, account.name, account.iban, account.simulated);
        } else {
          result = await changeBankAccount(seller, read("id"), read("operation"));
        }
        if (result !== "saved") return { error: {
          invalid: "این عملیات برای حساب انتخاب‌شده مجاز نیست.",
          duplicate: "این شبا برای همین کسب‌وکار ثبت شده است.",
          limit: "سقف ثبت ۱۰۰ حساب است.",
          "in-use": "این حساب به سابقه تسویه وابسته است و حذف نمی‌شود.",
          disabled: "عملیات بانکی آزمایشی فقط در محیط محلی در دسترس است.",
        }[result] };
        success = true;
        revalidatePath("/dashboard/settlements");
        break;
      }
    }
  } catch {
    return { error: "تنظیمات ذخیره نشد. دوباره تلاش کنید." };
  }
  if (!success) return { error: "تنظیمات ذخیره نشد. صفحه را تازه‌سازی کنید." };
  revalidatePath("/dashboard", "layout");
  return { saved: true };
}
