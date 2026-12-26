"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuth } from "@/server/auth";
import { beginEmailEnrollment, verifyEmailEnrollment } from "@/server/two-factor-email";
import { toEnDigits } from "@/lib/persian";
import { requireDashboardSeller } from "../session";

export async function saveTwoFactor(action: "send" | "verify", intent: "enable" | "disable", form: FormData) {
  if ((action !== "send" && action !== "verify") || (intent !== "enable" && intent !== "disable")) {
    return { error: "درخواست معتبر نیست." };
  }
  const seller = await requireDashboardSeller();
  const request = await headers();
  const { api } = getAuth();
  const current = await api.getSession({ headers: request });
  if (!current || current.user.id !== seller.ownerId) return { error: "دوباره وارد حساب شوید." };
  const session = current.session;
  const disabling = intent === "disable";

  if (action === "verify") {
    const code = toEnDigits(String(form.get("code") ?? "")).trim();
    if (!await verifyEmailEnrollment(session, code, disabling)) {
      return { error: "کد درست نیست یا مهلت آن تمام شده است. در صورت نیاز کد تازه بگیرید." };
    }
    revalidatePath("/dashboard/settings");
    return { verified: true };
  }
  const email = disabling ? current.user.twoFactorEmail : String(form.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "آدرس ایمیل را وارد کنید." };
  const result = await beginEmailEnrollment(session, email, disabling);
  if (result === "sent") return { email };
  return { error: {
    invalid: "یک آدرس ایمیل معتبر وارد کنید.",
    delivery: "ارسال ایمیل انجام نشد. دوباره تلاش کنید.",
    unavailable: "امکان ارسال کد نیست. اگر به‌تازگی درخواست داده‌اید، یک دقیقه صبر کنید.",
  }[result] };
}
