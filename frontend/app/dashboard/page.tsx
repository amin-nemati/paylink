import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircleIcon, CircleXIcon, ClockIcon, PlusIcon, WalletIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ControlSizeProvider } from "@/components/ui/control-size";
import { PageActions, PageHeader, PageHeading, PageTitle } from "@/components/ui/page-composition";
import { StatTile, StatTileIcon, StatTileLabel, StatTileUnit, StatTileValue } from "@/components/ui/stat-tile";
import { getDashboard } from "@/server/dashboard";
import { dashboardRange } from "@/server/dashboard-range";
import { formatInteger } from "@/app/ui/format";
import { DashboardRevenue } from "./dashboard-performance";
import { DashboardRangePicker } from "./dashboard-range-picker";
import { RecentTransactions } from "./recent-transactions";
import { requireDashboardSeller } from "./session";

export const metadata: Metadata = { title: "نمای کلی | پی‌لینک" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const [seller, filters] = await Promise.all([requireDashboardSeller(), searchParams]);
  const allTime = filters.period === "all";
  const range = dashboardRange(allTime ? {} : filters);
  const displayRange = allTime ? { ...range, key: "all", label: "از ابتدا" } : range;
  const { totals, revenue, previousTotal, recent } = await getDashboard(seller, range, allTime);
  const metrics = [
    { label: "لینک‌های در انتظار پرداخت", value: totals.pending_count, icon: ClockIcon, tone: "warning", hint: "لینک‌های فعال" },
    { label: "پرداخت‌های موفق", value: totals.success_count, icon: CheckCircleIcon, tone: "success", hint: displayRange.label },
    { label: "پرداخت‌های ناموفق", value: totals.failure_count, icon: CircleXIcon, tone: "destructive", hint: displayRange.label },
    { label: "مجموع پرداخت‌های موفق", value: totals.success_total, icon: WalletIcon, tone: "primary", unit: "تومان", hint: displayRange.label },
  ] as const;

  return (
    <ControlSizeProvider size="default" className="mx-auto flex w-full max-w-6xl flex-col gap-4 [--control-text:var(--text-xs)]">
      <section aria-labelledby="dashboard-overview" className="flex flex-col gap-4">
        <PageHeader className="flex-row items-center justify-between gap-2 border-b-0 pb-0 sm:items-center lg:pb-0">
          <PageHeading>
            <PageTitle id="dashboard-overview" className="text-lg!">داشبورد</PageTitle>
          </PageHeading>
          <PageActions className="relative min-w-0 shrink justify-end gap-2">
            <DashboardRangePicker key={`${displayRange.key}:${range.inputFrom}:${range.inputTo}`} range={displayRange}
              trailingOption={["all", "از ابتدا", "/dashboard?period=all"]} />
            <Button asChild className="h-9 text-xs max-md:w-9 max-md:px-0">
              <Link href="/dashboard/payment-links/new" aria-label="ساخت لینک پرداخت">
                <PlusIcon aria-hidden />
                <span className="hidden md:inline">ساخت لینک پرداخت</span>
              </Link>
            </Button>
          </PageActions>
        </PageHeader>

        <section aria-label="آمار پرداخت" className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, tone, hint, ...metric }) => (
            <StatTile key={label} variant="bordered" className="min-w-0 gap-3 rounded-xl border-sidebar-border bg-card p-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <StatTileIcon tone={tone} className="size-9 shrink-0"><Icon aria-hidden /></StatTileIcon>
                <StatTileLabel className="text-xs">{label}</StatTileLabel>
              </div>
              <StatTileValue className="wrap-anywhere text-xl sm:text-2xl">
                <span className="min-w-0">{formatInteger(value)}</span>
                {"unit" in metric && <StatTileUnit className="text-xs text-foreground sm:text-sm">{metric.unit}</StatTileUnit>}
              </StatTileValue>
              <span className="text-xs text-muted-foreground">{hint}</span>
            </StatTile>
          ))}
        </section>
      </section>

      <RecentTransactions attempts={recent} overview />
      <DashboardRevenue totals={totals} revenue={revenue} previousTotal={previousTotal} />
    </ControlSizeProvider>
  );
}
