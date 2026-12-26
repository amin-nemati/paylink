import type { Metadata } from "next";
import { headers } from "next/headers";
import { formatMobileNumber } from "@/app/ui/format";
import { CheckIcon } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { getAuth } from "@/server/auth";
import { requireDashboardSeller } from "../session";
import { AccountNameForm } from "./account-name-form";
import { AccountSecurity } from "./account-security";

export const metadata: Metadata = { title: "حساب کاربری | پی‌لینک" };

export default async function AccountPage() {
  const [seller, current] = await Promise.all([
    requireDashboardSeller(),
    headers().then(request => getAuth().api.getSession({ headers: request })),
  ]);

  return (
    <div className="grid gap-6">
      <section aria-labelledby="account-title">
        <Card className="gap-6 border-input px-4 pt-5 pb-4 shadow-none sm:gap-9 sm:px-6 sm:pt-6">
          <h1 id="account-title" className="text-base! font-semibold">اطلاعات حساب کاربری</h1>
          <div className="grid gap-4">
            <dl className="grid gap-2 text-sm">
              <dt>شماره موبایل</dt>
              <dd className="flex min-h-10 flex-wrap items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2 dark:bg-muted">
                {seller.phoneNumber ? <bdi dir="ltr">{formatMobileNumber(seller.phoneNumber)}</bdi> : "ثبت نشده"}
                {current?.user.phoneNumberVerified && <span className="inline-flex items-center gap-1 text-xs text-success">
                  <CheckIcon aria-hidden className="size-4" /> تأیید شده
                </span>}
              </dd>
            </dl>
            <AccountNameForm initialName={seller.name} />
          </div>
        </Card>
      </section>
      <AccountSecurity />
    </div>
  );
}
