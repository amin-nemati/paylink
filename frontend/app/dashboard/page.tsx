import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircleIcon, ClockIcon, PlusIcon, ReceiptIcon, WalletIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, EmptyStateDescription, EmptyStateIcon } from "@/components/ui/empty-state";
import { StatStrip } from "@/components/ui/stat-strip";
import { getDashboard } from "@/server/dashboard";
import { formatInteger } from "@/app/ui/format";
import { requireDashboardSeller } from "./session";
import { TransactionTable } from "./transaction-table";

export const metadata: Metadata = { title: "خانه | پی‌لینک" };

export default async function Dashboard() {
  const seller = await requireDashboardSeller();
  const { totals, recent } = await getDashboard(seller);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 lg:mb-8">
        <h1 className="text-2xl font-extrabold lg:text-3xl">خانه</h1>
        <Button asChild size="lg">
          <Link href="/dashboard/payment-links/new">
            <PlusIcon />
            ساخت لینک پرداخت
          </Link>
        </Button>
      </div>

      <StatStrip aria-label="آمار پرداخت" className="mb-6 lg:mb-8" items={[
        { label: "لینک‌های در انتظار پرداخت", value: formatInteger(totals.pending_count), icon: <ClockIcon />, tone: "warning" },
        { label: "پرداخت‌های موفق", value: formatInteger(totals.success_count), icon: <CheckCircleIcon />, tone: "success", hint: "۷ روز اخیر" },
        {
          label: "مجموع پرداخت‌های موفق",
          value: <span className="wrap-anywhere">{formatInteger(totals.success_total)} <small className="text-sm font-medium">تومان</small></span>,
          icon: <WalletIcon />,
          tone: "primary",
          hint: "۷ روز اخیر",
        },
      ]} />

      <section aria-labelledby="recent-attempts">
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="items-center border-b border-border py-3">
            <CardTitle asChild>
              <h2 id="recent-attempts" className="flex items-center gap-2 text-lg font-bold">
                <ReceiptIcon className="size-5 text-brand-700" />
                آخرین تراکنش‌ها
              </h2>
            </CardTitle>
            <CardAction className="self-center">
              <Button asChild variant="link" className="px-0 text-brand-800">
                <Link href="/dashboard/transactions">همهٔ تراکنش‌ها</Link>
              </Button>
            </CardAction>
          </CardHeader>
          {recent.length === 0 ? (
            <EmptyState className="border-0">
              <EmptyStateIcon><ReceiptIcon /></EmptyStateIcon>
              <EmptyStateDescription>هنوز تراکنشی ثبت نشده است.</EmptyStateDescription>
            </EmptyState>
          ) : (
            <TransactionTable attempts={recent} />
          )}
        </Card>
      </section>
    </>
  );
}
