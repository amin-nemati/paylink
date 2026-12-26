import { dashboardRange, shiftDashboardDay } from "./dashboard-range.ts";
import { readDirectoryFilters } from "./directory-filters.ts";

export const settlementPath = "/dashboard/settlements";
export const visibleSettlementStatuses = {
  pending: { label: "در انتظار", color: "info" },
  success: { label: "موفق", color: "success" },
  failure: { label: "ناموفق", color: "destructive" },
} as const;
export const settlementSorts = ["newest", "oldest", "highest", "lowest"] as const;

export function readSettlementList(search: Record<string, string | string[] | undefined>, now = new Date()) {
  const period = search.period === "all" ? "all" : search.period === "today" || search.period === "week" || search.period === "custom"
    ? search.period : "month";
  const range = dashboardRange({ ...search, period: period === "all" ? "month" : period }, now);
  const yesterday = shiftDashboardDay(range.today, -1);
  const completedFrom = period === "all" ? null
    : period === "week" || period === "month" ? shiftDashboardDay(range.today, -range.days) : range.from;
  const completedTo = range.to < yesterday ? range.to : yesterday;
  const filters = readDirectoryFilters({
    q: search.q, status: search.status, page: search.page,
    sort: settlementSorts.find(sort => sort === search.sort),
    from: period === "custom" ? search.from : undefined,
    to: period === "custom" ? search.to : undefined,
  }, visibleSettlementStatuses);
  return {
    filters, period,
    range: period === "all" ? { ...range, key: "all", label: "از ابتدا" } : range,
    dates: period === "all" ? undefined : { from: range.from, to: range.to },
    completedDates: { from: completedFrom, to: completedTo },
  };
}
