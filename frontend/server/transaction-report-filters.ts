import { isUuid, normalizeAmount, transactionStatuses, type TransactionStatus } from "./payment-rules.ts";
import { parsePersianDate } from "./transaction-date.ts";

export const transactionSortLabels = {
  newest: "جدیدترین",
  oldest: "قدیمی‌ترین",
  highest: "بیشترین مبلغ",
  lowest: "کمترین مبلغ",
} as const;

const statuses = new Set<string>(transactionStatuses);
const reportPath = "/dashboard/transactions";
const keys = ["q", "view", "status", "sort", "period", "from", "to", "min", "max", "link"] as const;

export function readTransactionFilters(params: Record<string, string | string[] | undefined>) {
  const read = (key: string, limit = 120) => typeof params[key] === "string" ? params[key].trim().slice(0, limit) : "";
  const status = read("status");
  const sort = read("sort");
  const refunds = read("view") === "refunds";
  return {
    q: read("q", 160),
    view: refunds ? "refunds" as const : "" as const,
    status: statuses.has(status) && (!refunds || status === "success" || status === "failure") ? status as TransactionStatus : "",
    sort: Object.hasOwn(transactionSortLabels, sort) ? sort as keyof typeof transactionSortLabels : "newest" as const,
    period: read("period") === "all" ? "all" : "",
    from: read("from", 24), to: read("to", 24), min: read("min", 24), max: read("max", 24),
    link: read("link", 36),
    page: /^\d+$/.test(read("page", 10)) ? Math.max(1, Math.min(2_147_483_647, Number(read("page", 10)))) : 1,
  } as const;
}

export type TransactionFilters = ReturnType<typeof readTransactionFilters>;

export function transactionBounds(filters: TransactionFilters, defaultDay: string | null = null) {
  const defaultDate = !filters.view && !filters.period && !filters.from && !filters.to ? defaultDay : null;
  const from = parsePersianDate(filters.from) ?? defaultDate;
  const to = parsePersianDate(filters.to) ?? defaultDate;
  const min = normalizeAmount(filters.min);
  const max = normalizeAmount(filters.max);
  const invalid = Boolean((filters.from && !from) || (filters.to && !to) || (from && to && from > to)
    || (filters.min && min === null) || (filters.max && max === null) || (min !== null && max !== null && min > max)
    || (filters.link && !isUuid(filters.link)));
  return { from, to, min, max, invalid };
}

export function transactionReportUrl(filters: TransactionFilters, page = filters.page) {
  const params = new URLSearchParams();
  for (const key of keys) {
    if (filters[key] && (key !== "sort" || filters.sort !== "newest")) params.set(key, filters[key]);
  }
  if (page > 1) params.set("page", String(page));
  return params.size ? `${reportPath}?${params}` : reportPath;
}

export function transactionReturnUrl(value: unknown) {
  return typeof value === "string" && value.startsWith(`${reportPath}?`) && value.length < 2000
    ? transactionReportUrl(readTransactionFilters(Object.fromEntries(new URLSearchParams(value.slice(reportPath.length + 1)))))
    : reportPath;
}
