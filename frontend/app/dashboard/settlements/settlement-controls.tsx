"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dashboardPresets } from "@/server/dashboard-range";
import { directorySortLabels, directoryUrl } from "@/server/directory-filters";
import type { listDirectory } from "@/server/financial-directory";
import { settlementPath, settlementSorts, visibleSettlementStatuses, type readSettlementList } from "@/server/settlement-list-filters";
import { DashboardRangePicker } from "../dashboard-range-picker";
import { DashboardTablePagination } from "../dashboard-table-pagination";
import { DashboardTableToolbar } from "../dashboard-table-toolbar";
import { TableExport } from "../table-export";

type Listing = ReturnType<typeof readSettlementList>;
const sortOptions = settlementSorts.map(key => [key, directorySortLabels[key]] as const);

function periodPath(period: string) {
  return period === "month" ? settlementPath : `${settlementPath}?period=${period}`;
}

export function SettlementDateFilter({ filters, range }: Listing) {
  const router = useRouter();
  const dateUrl = (period: string, from = "", to = "") => directoryUrl(periodPath(period), { ...filters, from, to }, 1);
  return <DashboardRangePicker key={`${range.key}:${range.inputFrom}:${range.inputTo}`} range={range} title="بازه تاریخ تسویه‌حساب‌ها"
    options={dashboardPresets.map(([key, label]) => [key, label, dateUrl(key)])}
    trailingOption={["all", "از ابتدا", dateUrl("all")]}
    onCustomRange={(from, to) => router.push(dateUrl("custom", from, to), { scroll: false })} />;
}

export function SettlementToolbar({ listing }: { listing: Listing }) {
  const { filters, period } = listing;
  const router = useRouter();
  const [draft, setDraft] = useState({ source: filters.q, value: filters.q });
  const query = draft.source === filters.q ? draft.value : filters.q;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const selected = filters.status || "all";
  const categories = [
    ["all", "همه"],
    ...Object.entries(visibleSettlementStatuses).map(([key, status]) => [key, status.label] as const),
  ] as const;
  const exportQuery = directoryUrl(periodPath(period), filters, 1).split("?")[1];

  function apply(patch: Partial<Listing["filters"]>, replace = false) {
    clearTimeout(timer.current);
    const url = directoryUrl(periodPath(period), { ...filters, q: query, ...patch }, 1);
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }

  function changeSort(value: string) {
    const sort = settlementSorts.find(key => key === value);
    if (sort) apply({ sort });
  }

  return <DashboardTableToolbar
    heading={<h2 className="text-lg! font-semibold">تسویه‌حساب‌ها</h2>}
    search={{
      "aria-label": "جستجو حساب بانکی", placeholder: "جستجو حساب بانکی", value: query,
      onValueChange: q => {
        setDraft({ source: filters.q, value: q });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => apply({ q }, true), 250);
      },
      onSearch: q => apply({ q }, true),
    }}
    openSearchLabel="باز کردن جست‌وجوی حساب بانکی" closeSearchLabel="بستن جست‌وجوی حساب بانکی"
    filterLabel="فیلتر وضعیت تسویه" status={selected}
    options={categories}
    onStatusChange={(status, q) => apply({ status: status === "all" ? "" : status, q })}
    sort={{ label: "مرتب‌سازی تسویه‌ها", value: filters.sort, options: sortOptions, onChange: changeSort }}
    mobileActions={<TableExport resource="settlements" query={exportQuery} mobile />}
    desktopActions={<TableExport resource="settlements" query={exportQuery} />}
  />;
}

export function SettlementPagination({ listing, results }: {
  listing: Listing; results: Pick<Awaited<ReturnType<typeof listDirectory>>, "total" | "page" | "pageCount">;
}) {
  const router = useRouter();
  return <DashboardTablePagination count={results.total} currentPage={results.page} pageCount={results.pageCount} itemLabel="تسویه‌حساب"
    onPageChange={page => router.push(directoryUrl(periodPath(listing.period), listing.filters, page), { scroll: false })} />;
}
