"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDownIcon, DownloadIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { dashboardPresets } from "@/server/dashboard-range";
import type { reportFilters } from "@/server/reports";
import { DashboardRangePicker } from "../dashboard-range-picker";
import { DashboardTableToolbar } from "../dashboard-table-toolbar";

type Filters = ReturnType<typeof reportFilters>;
const path = "/dashboard/reports/revenue";

function reportUrl(query: string, patch: Record<string, string>) {
  const search = new URLSearchParams(query);
  for (const [key, value] of Object.entries(patch)) {
    if (value) search.set(key, value);
    else search.delete(key);
  }
  const serialized = search.toString();
  return serialized ? `${path}?${serialized}` : path;
}

export function RevenueDateFilter({ range, query }: { range: Filters["range"]; query: string }) {
  const router = useRouter();
  const dateUrl = (period: string, from = "", to = "") => reportUrl(query, { period, from, to });
  return <DashboardRangePicker key={`${range.key}:${range.inputFrom}:${range.inputTo}`}
    range={range} title="بازه گزارش درآمد"
    options={dashboardPresets.map(([key, label]) => [key, label, dateUrl(key)])}
    onCustomRange={(from, to) => router.push(dateUrl("custom", from, to), { scroll: false })} />;
}

function RevenueDownloads({ query, mobile = false }: { query: string; mobile?: boolean }) {
  return <details className="group relative">
    <summary className={buttonVariants({
      variant: "outline", className: `list-none shadow-none ${mobile ? "size-9 p-0" : "px-2.5 text-xs"}`,
    })} aria-label="دانلود گزارشات">
      {mobile ? <DownloadIcon aria-hidden /> : <>
        دانلود گزارشات <ChevronDownIcon aria-hidden className="group-open:rotate-180" />
      </>}
    </summary>
    <div className="absolute end-0 top-full z-20 mt-1 grid w-36 gap-1 rounded-xl border border-border bg-popover p-2 shadow-panel">
      {["csv", "xlsx"].map(format => {
        const params = new URLSearchParams(query);
        params.set("format", format);
        return <a key={format} href={`${path}/export?${params}`} download
          className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-start" })}>
          {format === "csv" ? "دانلود CSV" : "دانلود Excel"}
        </a>;
      })}
    </div>
  </details>;
}

export function RevenueToolbar({ filters, query, categories, sorts, canExport }: {
  filters: Pick<Filters, "q" | "sort" | "category">;
  query: string;
  categories: [string, string][];
  sorts: [string, string][];
  canExport: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(filters.q);
  const apply = (patch: Record<string, string>) => router.push(reportUrl(query, { q: draft.trim(), ...patch }), { scroll: false });

  return <DashboardTableToolbar
    heading={<h2 className="text-lg! font-semibold">داده‌های گزارش</h2>}
    search={{
      "aria-label": "جست‌وجو", placeholder: "جستجو", value: draft,
      onValueChange: value => {
        setDraft(value);
        if (!value && filters.q) apply({ q: "" });
      },
      onSearch: value => apply({ q: value.trim() }),
    }}
    openSearchLabel="باز کردن جست‌وجوی گزارش" closeSearchLabel="بستن جست‌وجوی گزارش"
    filterLabel="دسته‌بندی" status={filters.category} options={categories}
    onStatusChange={category => apply({ category })}
    sort={{ label: "مرتب‌سازی", value: filters.sort, options: sorts, onChange: sort => apply({ sort }) }}
    desktopActions={canExport && <RevenueDownloads query={query} />}
    mobileActions={canExport && <RevenueDownloads query={query} mobile />}
  />;
}
