import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Clock3, Coins, ListChecks, Plus } from "lucide-react";
import { getDashboard } from "@/server/dashboard";
import { formatInteger } from "@/app/ui/format";
import { requireDashboardSeller } from "./session";
import { TransactionTable } from "./transaction-table";

export const metadata: Metadata = { title: "خانه | پی‌لینک" };

export default async function Dashboard() {
  const seller = await requireDashboardSeller();
  const { totals, recent } = await getDashboard(seller);
  const stats = [
    { title: "لینک‌های در انتظار پرداخت", value: totals.pending_count, icon: Clock3, color: "bg-info text-info-content" },
    { title: "پرداخت‌های موفق", value: totals.success_count, icon: CircleCheck, color: "bg-success text-success-content", period: true },
    { title: "مجموع پرداخت‌های موفق", value: totals.success_total, icon: Coins, color: "bg-info text-info-content", period: true, toman: true },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 lg:mb-8">
        <h1 className="text-2xl font-extrabold lg:text-3xl">خانه</h1>
        <Link href="/dashboard/payment-links/new" className="btn btn-secondary">
          <Plus size={18} aria-hidden="true" />
          ساخت لینک پرداخت
        </Link>
      </div>

      <section aria-label="آمار پرداخت" className="mb-6 grid gap-3 sm:grid-cols-3 lg:mb-8 lg:gap-5">
        {stats.map(({ title, value, icon: Icon, color, period, toman }) => (
          <div key={title} className="stats block h-full rounded-xl border border-base-300 bg-base-100">
            <div className="stat flex h-full w-full min-w-0 items-start gap-3 px-4 py-4 sm:flex-col lg:px-5 lg:py-5">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="stat-title text-sm whitespace-normal text-neutral">{title}</div>
                <div className="stat-value flex flex-wrap items-baseline gap-x-2 text-2xl whitespace-normal lg:text-3xl">
                  <span className="min-w-0 wrap-anywhere tabular-nums">{formatInteger(value)}</span>
                  {toman && <span className="text-sm font-medium text-neutral">تومان</span>}
                </div>
                {period && <div className="stat-desc text-neutral">۷ روز اخیر</div>}
              </div>
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="recent-attempts" className="card overflow-hidden border border-base-300 bg-base-100">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2.5">
            <ListChecks size={21} className="text-secondary" aria-hidden="true" />
            <h2 id="recent-attempts" className="text-lg font-bold">آخرین تراکنش‌ها</h2>
          </div>
          <Link href="/dashboard/transactions" className="text-sm font-semibold text-secondary hover:underline">
            همهٔ تراکنش‌ها
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="border-t border-base-300 px-4 py-11 text-center text-sm text-neutral">
            هنوز تراکنشی ثبت نشده است.
          </p>
        ) : (
          <TransactionTable attempts={recent} />
        )}
      </section>
    </>
  );
}
