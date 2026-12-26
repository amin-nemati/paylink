import type { Metadata } from "next";
import Link from "next/link";
import { formatInteger } from "@/app/ui/format";
import { WalletIcon } from "@/components/icons";
import { Link as TextLink } from "@/components/ui/link";
import { StatTile, StatTileIcon, StatTileLabel, StatTileUnit, StatTileValue } from "@/components/ui/stat-tile";
import { dashboardPresets, dashboardRange, shiftDashboardDay } from "@/server/dashboard-range";
import { listTransactionReport } from "@/server/transaction-report";
import { readTransactionFilters, transactionBounds } from "@/server/transaction-report-filters";
import { requireDashboardSeller } from "../session";
import { RecentTransactions } from "../recent-transactions";
import { attemptLabels } from "../transaction-table";
import { TransactionDateFilter } from "./transaction-date-filter";

const cardTones = [
  ["success", "success"],
  ["failure", "destructive"],
  ["abandoned", "primary"],
] as const;

export async function generateMetadata({ searchParams }: PageProps<"/dashboard/transactions">): Promise<Metadata> {
  return { title: (await searchParams).view === "refunds" ? "استردادها | پی‌لینک" : "تراکنش‌ها | پی‌لینک" };
}

export default async function Transactions({ searchParams }: PageProps<"/dashboard/transactions">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const filters = readTransactionFilters(search);
  const today = dashboardRange();
  const bounds = transactionBounds(filters, today.today);
  const { attempts, ...report } = await listTransactionReport(seller, filters, bounds);
  const refunds = filters.view === "refunds";
  const { from, to } = bounds;
  const preset = to === today.today
    ? dashboardPresets.find(([, , days]) => from === shiftDashboardDay(today.today, 1 - days))
    : undefined;
  const range = {
    ...today,
    key: preset?.[0] ?? (from && to && from <= to ? "custom" : filters.from || filters.to ? "partial" : "all"),
    label: preset?.[1] ?? (filters.from || filters.to ? "بازهٔ انتخابی" : "از ابتدا"),
    from: from ?? today.from,
    to: to ?? today.to,
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <nav aria-label="مسیر صفحه" className="text-sm">
          <ol className="flex items-center gap-2">
            <li><TextLink asChild size="sm" className="[--link:var(--muted-foreground)]"><Link href="/dashboard">خانه</Link></TextLink></li>
            <li aria-hidden="true" className="text-muted-foreground">/</li>
            <li aria-current="page">{refunds ? "استردادها" : "تراکنش‌ها"}</li>
          </ol>
        </nav>
        <TransactionDateFilter filters={filters} range={range} />
      </header>
      {refunds ? (
        <section aria-label="خلاصه نتایج" className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <p>{formatInteger(String(report.total))} استرداد</p>
          <p>مبلغ استردادهای موفق آزمایشی: {formatInteger(report.successfulTotal)} تومان</p>
        </section>
      ) : (
        <section aria-label="مجموع مبالغ تراکنش‌ها" className="grid gap-2 sm:grid-cols-3">
          {cardTones.map(([status, tone]) => (
            <StatTile key={status} variant="bordered" className="min-w-0 gap-3 rounded-xl border-sidebar-border bg-card p-4">
              <div className="flex items-center gap-3">
                <StatTileIcon tone={tone} className={status === "abandoned" ? "size-9 bg-muted text-foreground" : "size-9"}>
                  <WalletIcon aria-hidden />
                </StatTileIcon>
                <StatTileLabel className="text-sm">مجموع تراکنش‌های {attemptLabels[status].label}</StatTileLabel>
              </div>
              <StatTileValue className="wrap-anywhere text-xl sm:text-2xl">
                <span>{formatInteger(report.byStatus[status]?.amount ?? "0")}</span>
                <StatTileUnit className="font-normal text-foreground">تومان</StatTileUnit>
              </StatTileValue>
              <span className="text-xs text-muted-foreground">{range.label}</span>
            </StatTile>
          ))}
        </section>
      )}
      <RecentTransactions key={filters.view} attempts={attempts} report={{ ...report, filters }} />
    </div>
  );
}
