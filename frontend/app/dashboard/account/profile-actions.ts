"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getAuth } from "@/server/auth";
import { database } from "@/server/db";
import type { PanelActionState } from "../panel-form";
import { requireDashboardSeller } from "../session";

export async function saveAccountName(_: PanelActionState, form: FormData): Promise<PanelActionState> {
  const seller = await requireDashboardSeller();
  const name = String(form.get("ownerName") ?? "").trim();
  if (!name || name.length > 100) return { error: "نام صاحب حساب باید بین ۱ تا ۱۰۰ نویسه باشد." };
  const result = await database().query(
    `UPDATE "user" SET name = $3, "updatedAt" = clock_timestamp() WHERE id = $1
     AND EXISTS (SELECT 1 FROM business WHERE id = $2 AND owner_id = $1)`,
    [seller.ownerId, seller.businessId, name],
  ).catch(() => null);
  if (!result?.rowCount) return { error: "نام صاحب حساب ذخیره نشد." };
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/account");
  return { success: "نام صاحب حساب ذخیره شد." };
}

export async function revokeAccountSession(id: string): Promise<PanelActionState> {
  const seller = await requireDashboardSeller();
  const request = await headers();
  try {
    const auth = getAuth();
    const [current, sessions] = await Promise.all([auth.api.getSession({ headers: request }), auth.api.listSessions({ headers: request })]);
    const target = sessions.find(session => session.id === id && session.userId === seller.ownerId);
    if (!current || !target || current.session.id === target.id) return { error: "نشست انتخاب‌شده قابل پایان دادن نیست." };
    const result = await auth.api.revokeSession({ headers: request, body: { token: target.token } });
    if (!result.status) return { error: "پایان نشست انجام نشد." };
  } catch {
    return { error: "پایان نشست انجام نشد. دوباره تلاش کنید." };
  }
  revalidatePath("/dashboard/account");
  revalidatePath("/dashboard/settings");
  return { success: "نشست پایان یافت." };
}
