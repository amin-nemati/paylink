import type { Metadata } from "next";
import { requireDashboardSeller } from "../session";
import { AccountSecurity } from "./account-security";

export const metadata: Metadata = { title: "حساب کاربری | پی‌لینک" };

export default async function AccountPage() {
  const seller = await requireDashboardSeller();

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-extrabold lg:mb-8 lg:text-3xl">حساب کاربری</h1>
      <section aria-label="مشخصات صاحب حساب" className="card mb-5 border border-base-300 bg-base-100 p-4 sm:p-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-neutral">نام صاحب حساب</dt>
            <dd className="mt-1 wrap-anywhere font-semibold">{seller.name}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-neutral">ایمیل ورود</dt>
            <dd className="mt-1"><bdi dir="ltr" className="wrap-anywhere font-semibold">{seller.email}</bdi></dd>
          </div>
        </dl>
      </section>
      <AccountSecurity />
    </div>
  );
}
