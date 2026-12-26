"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { linkStatuses } from "@/app/ui/payment-summary";
import { dashboardPresets, shiftDashboardDay, type dashboardRange } from "@/server/dashboard-range";
import { getLinkBounds, linkSortLabels, paymentLinksUrl, type LinkFilters } from "@/server/payment-link-filters";
import { DashboardTableToolbar } from "../dashboard-table-toolbar";
import { DashboardTablePagination } from "../dashboard-table-pagination";
import { DashboardRangePicker, dateLabel } from "../dashboard-range-picker";
import { TableExport } from "../table-export";

const sortOptions = Object.entries(linkSortLabels);
const mobileControlBackground = "max-md:dark:bg-[#161B22]";
const statusCategories = [
  ["all", "همه"],
  ["pending", linkStatuses.pending.label],
  ["paid", linkStatuses.paid.label],
  ["inactive", linkStatuses.cancelled.label],
] as const;

export function PaymentLinkDateFilter({ filters, range }: { filters: LinkFilters; range: ReturnType<typeof dashboardRange> }) {
  const router = useRouter();
  const { createdFrom, createdTo } = getLinkBounds(filters);
  const withoutDates = { ...filters, allDates: false, createdOn: undefined, createdFrom: undefined, createdTo: undefined };
  const allDatesUrl = paymentLinksUrl({ ...withoutDates, allDates: true });
  const selectedPreset = createdTo === range.today
    ? dashboardPresets.find(([, , days]) => createdFrom === shiftDashboardDay(range.today, 1 - days))
    : undefined;
  const custom = Boolean(createdFrom && createdTo && createdFrom <= createdTo && !selectedPreset);
  const dateRange = {
    ...range,
    key: selectedPreset?.[0] ?? (custom ? "custom" : filters.createdFrom || filters.createdTo ? "partial" : "all"),
    label: selectedPreset?.[1] ?? (filters.createdFrom || filters.createdTo ? "بازهٔ تاریخ ساخت" : "از ابتدا"),
    from: createdFrom ?? range.from,
    to: createdTo ?? range.to,
  };
  const options = dashboardPresets.map(([key, label, days]) =>
    [key, label, key === "today" ? paymentLinksUrl(withoutDates) : paymentLinksUrl({
      ...withoutDates, createdFrom: dateLabel(shiftDashboardDay(range.today, 1 - days)), createdTo: dateLabel(range.today),
    })] as const,
  );
  return <DashboardRangePicker key={`${dateRange.key}:${createdFrom}:${createdTo}`} range={dateRange}
    title="بازه تاریخ ساخت لینک" options={options} trailingOption={["all", "از ابتدا", allDatesUrl]}
    onCustomRange={(from, to) => router.push(paymentLinksUrl({ ...withoutDates, createdFrom: from, createdTo: to }), { scroll: false })} />;
}

export function PaymentLinkFilters({ title, filters }: { title: string; filters: LinkFilters }) {
  const router = useRouter();
  const selectedStatus = filters.status || "all";
  const [draft, setDraft] = useState({ source: filters.q, value: filters.q });
  const query = draft.source === filters.q ? draft.value : filters.q;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(patch: Partial<LinkFilters>, replace = false) {
    clearTimeout(timer.current);
    const url = paymentLinksUrl({ ...filters, q: query, ...patch });
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }

  const sort = filters.sort ?? "newest";
  const exportQuery = paymentLinksUrl(filters).split("?")[1];
  function changeSort(value: string) {
    if (Object.hasOwn(linkSortLabels, value)) apply({ sort: value as LinkFilters["sort"] });
  }

  return (
    <DashboardTableToolbar
      heading={<h1 id="payment-links-title" className="text-lg! font-semibold">{title}</h1>}
      search={{
        "aria-label": "جست‌وجوی عنوان", placeholder: "عنوان یا شناسه", value: query,
        onValueChange: (q) => {
          setDraft({ source: filters.q, value: q });
          clearTimeout(timer.current);
          timer.current = setTimeout(() => apply({ q }, true), 250);
        },
        onSearch: q => apply({ q }, true),
      }}
      openSearchLabel="باز کردن جست‌وجوی عنوان" closeSearchLabel="بستن جست‌وجوی عنوان"
      filterLabel="فیلتر وضعیت" status={selectedStatus} options={statusCategories}
      onStatusChange={(value, q) => {
        const category = statusCategories.find(([key]) => key === value);
        if (category) apply({ q, status: category[0] === "all" ? "" : category[0] });
      }}
      sort={{ label: "مرتب‌سازی لینک‌ها", value: sort, options: sortOptions, onChange: changeSort }}
      mobileActions={<TableExport resource="payment-links" query={exportQuery} mobile />}
      mobileOutlineClassName={mobileControlBackground}
      desktopActions={<TableExport resource="payment-links" query={exportQuery} />}
    />
  );
}

export function PaymentLinkPagination({ filters, count, currentPage, pageCount }: {
  filters: LinkFilters;
  count: number;
  currentPage: number;
  pageCount: number;
}) {
  const router = useRouter();
  return (
    <DashboardTablePagination count={count} currentPage={currentPage} pageCount={pageCount} itemLabel="لینک پرداخت"
      currentPageClassName={mobileControlBackground}
      onPageChange={page => router.push(paymentLinksUrl(filters, page), { scroll: false })} />
  );
}
