import { normalizeAmount, type LinkStatus } from "./payment-rules.ts";
import { parsePersianDate } from "./transaction-date.ts";

export const linkSortLabels = {
  newest: "جدیدترین",
  oldest: "قدیمی‌ترین",
  highest: "بیشترین مبلغ",
  lowest: "کمترین مبلغ",
  expiry: "نزدیک‌ترین انقضا",
} as const;

export const linkBounds = {
  createdFrom: "ساخت از تاریخ",
  createdTo: "ساخت تا تاریخ",
  expiresFrom: "انقضا از تاریخ",
  expiresTo: "انقضا تا تاریخ",
  min: "حداقل مبلغ",
  max: "حداکثر مبلغ",
} as const;

export type LinkBound = keyof typeof linkBounds;
export type LinkFilters = Partial<Record<LinkBound, string>> & {
  q: string;
  status: LinkStatus | "inactive" | "";
  archive: "current" | "archived" | "all";
  createdOn?: string;
  allDates?: boolean;
  sort?: keyof typeof linkSortLabels;
};

export function readPaymentLinkFilters(search: Record<string, string | string[] | undefined>, today: string): LinkFilters {
  const read = (key: string, limit = 120) => typeof search[key] === "string" ? search[key].trim().slice(0, limit) : "";
  const status = read("status");
  const sort = read("sort");
  const allDates = search.period === "all";
  const dateBounds = Object.fromEntries(Object.keys(linkBounds).map(key => [key, read(key, 24)]));
  return {
    ...dateBounds,
    q: read("q", 160),
    status: status === "pending" || status === "paid" ? status
      : status === "inactive" || status === "expired" || status === "cancelled" ? "inactive" : "",
    archive: "current",
    sort: Object.hasOwn(linkSortLabels, sort) ? sort as LinkFilters["sort"] : "newest",
    allDates,
    createdOn: !allDates && !dateBounds.createdFrom && !dateBounds.createdTo ? today : undefined,
  };
}

export function getLinkBounds(filters: LinkFilters) {
  const createdFrom = filters.createdOn ?? parsePersianDate(filters.createdFrom ?? "");
  const createdTo = filters.createdOn ?? parsePersianDate(filters.createdTo ?? "");
  const expiresFrom = parsePersianDate(filters.expiresFrom ?? "");
  const expiresTo = parsePersianDate(filters.expiresTo ?? "");
  const min = normalizeAmount(filters.min ?? "");
  const max = normalizeAmount(filters.max ?? "");
  const values = { createdFrom, createdTo, expiresFrom, expiresTo, min, max };
  const invalid = (Object.keys(values) as LinkBound[]).some(key => filters[key] && values[key] === null)
    || Boolean(createdFrom && createdTo && createdFrom > createdTo)
    || Boolean(expiresFrom && expiresTo && expiresFrom > expiresTo)
    || Boolean(min !== null && max !== null && min > max);
  return { ...values, invalid };
}

export function paymentLinksUrl(filters: LinkFilters, page = 1) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.sort && filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.allDates) params.set("period", "all");
  for (const key of Object.keys(linkBounds) as LinkBound[]) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  return params.size ? `/dashboard/payment-links?${params}` : "/dashboard/payment-links";
}
