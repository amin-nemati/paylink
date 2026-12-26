"use client";

import { useRouter } from "next/navigation";
import { dashboardPresets, shiftDashboardDay, type dashboardRange } from "@/server/dashboard-range";
import { transactionReportUrl, type TransactionFilters } from "@/server/transaction-report-filters";
import { DashboardRangePicker, dateLabel } from "../dashboard-range-picker";

export function TransactionDateFilter({ filters, range }: {
  filters: TransactionFilters;
  range: Omit<ReturnType<typeof dashboardRange>, "key"> & { key: string };
}) {
  const router = useRouter();
  const dateUrl = (from: string, to: string) => transactionReportUrl({ ...filters, period: "", from, to }, 1);
  const options = dashboardPresets.map(([key, label, days]) => [
    key, label, key === "today" && !filters.view ? dateUrl("", "")
      : dateUrl(dateLabel(shiftDashboardDay(range.today, 1 - days)), dateLabel(range.today)),
  ] as const);
  const allDatesUrl = transactionReportUrl({ ...filters, period: "all", from: "", to: "" }, 1);

  return <DashboardRangePicker key={`${range.key}:${range.from}:${range.to}`} range={range} title="بازه تاریخ تراکنش‌ها"
    options={options} trailingOption={["all", "از ابتدا", allDatesUrl]}
    onCustomRange={(from, to) => router.push(dateUrl(from, to), { scroll: false })} />;
}
