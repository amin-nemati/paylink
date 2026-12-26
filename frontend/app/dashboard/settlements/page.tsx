import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Banknote, BanknoteArrowDown, Wallet } from "lucide-react";
import { formatInteger } from "@/app/ui/format";
import { PlusIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StatTile, StatTileIcon, StatTileLabel, StatTileUnit, StatTileValue } from "@/components/ui/stat-tile";
import { demoBankLabel, listBankAccounts } from "@/server/bank-accounts";
import { demoFinanceEnabled } from "@/server/demo-finance";
import { listDirectory } from "@/server/financial-directory";
import { readSettlementList, settlementPath, visibleSettlementStatuses } from "@/server/settlement-list-filters";
import { fallbackSettlementAccount, getSettlementBalance } from "@/server/settlements";
import { DirectoryTable } from "../directory-table";
import { requireDashboardSeller } from "../session";
import { SettlementDateFilter, SettlementPagination, SettlementToolbar } from "./settlement-controls";
import { SettlementDestination } from "./settlement-destination";
import { SettlementForm } from "./settlement-form";

export const metadata = { title: "تسویه‌حساب‌ها | پی‌لینک" };

export default async function SettlementsPage({ searchParams }: PageProps<"/dashboard/settlements">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const listing = readSettlementList(search);
  const { filters, dates } = listing;
  const [balance, results, accounts] = await Promise.all([
    getSettlementBalance(seller, undefined, listing.completedDates), listDirectory(seller, "settlements", filters, dates), listBankAccounts(seller),
  ]);
  const destinations = accounts.filter(account => account.state === "verified")
    .sort((a, b) => Number(b.is_default) - Number(a.is_default))
    .map(account => ({ id: account.id, name: demoBankLabel(account) }));
  const enabled = demoFinanceEnabled();
  const requestDisabled = balance.available === "0";
  const requestButton = (
    <Button type="button" color="primary" disabled={requestDisabled} aria-label="درخواست تسویه حساب"
      className="h-9 text-xs text-white disabled:bg-primary disabled:text-white max-md:w-9 max-md:px-0">
      <PlusIcon aria-hidden />
      <span className="hidden md:inline">درخواست تسویه حساب</span>
    </Button>
  );
  const metrics = [
    { label: "مجموع قابل تسویه حساب", amount: balance.available, icon: Wallet, tone: "primary" },
    { label: "مجموع در انتظار تسویه", amount: balance.pending, icon: BanknoteArrowDown, tone: "info" },
    { label: "مجموع تسویه شده", amount: balance.settledInRange, icon: Banknote, tone: "success" },
  ] as const;
  const rangeLabel = listing.range.key === "custom" ? "بازه دلخواه" : listing.range.label;
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="مسیر صفحه" className="text-sm">
          <ol className="flex items-center gap-2">
            <li><Link href="/dashboard" className="text-muted-foreground">خانه</Link></li>
            <li aria-hidden="true" className="text-muted-foreground">/</li>
            <li><h1 className="text-sm! font-medium">تسویه‌حساب‌ها</h1></li>
          </ol>
        </nav>
        <div className="flex items-center gap-2">
          <SettlementDateFilter {...listing} />
          {enabled && (requestDisabled
            ? requestButton
            : <SettlementForm requestId={randomUUID()} destinations={destinations.length ? destinations : [fallbackSettlementAccount]}
                available={balance.available} trigger={requestButton} />)}
        </div>
      </header>
      <section aria-label="آمار تسویه‌حساب‌ها" className="grid gap-2 sm:grid-cols-3">
        {metrics.map(({ label, amount, icon: Icon, tone }) => (
          <StatTile key={label} variant="bordered" className="min-w-0 gap-3 rounded-xl border-sidebar-border bg-card p-4">
            <div className="flex items-center gap-3">
              <StatTileIcon tone={tone} className={tone === "primary" ? "size-9 bg-muted text-foreground" : "size-9"}><Icon aria-hidden /></StatTileIcon>
              <StatTileLabel className="text-sm">{label}</StatTileLabel>
            </div>
            <StatTileValue className="wrap-anywhere text-xl sm:text-2xl">
              <span>{formatInteger(amount)}</span><StatTileUnit className="font-normal text-foreground">تومان</StatTileUnit>
            </StatTileValue>
            <span className="text-xs text-muted-foreground">{rangeLabel}</span>
          </StatTile>
        ))}
      </section>
      {results.invalid && <p role="alert" className="text-xs text-destructive">بازهٔ تاریخ نامعتبر است.</p>}
      <DirectoryTable title="فهرست تسویه‌ها" path={settlementPath} filters={filters} results={results}
        statuses={visibleSettlementStatuses} subject="حساب مقصد" createdLabel="زمان درخواست" eventLabel="زمان تکمیل" showDisplayId
        renderSubject={title => <SettlementDestination label={title} />}
        toolbar={<SettlementToolbar listing={listing} />}
        pagination={<SettlementPagination listing={listing} results={results} />} />
    </div>
  );
}
