export type DirectoryStatus = Record<string, { label: string; color: "default" | "warning" | "success" | "destructive" | "info"; }>;

export const directorySortLabels = {
  newest: "جدیدترین", oldest: "قدیمی‌ترین", highest: "بیشترین مبلغ", lowest: "کمترین مبلغ",
  event: "نزدیک‌ترین تاریخ", name: "نام", last: "آخرین فعالیت",
} as const;
type Sort = keyof typeof directorySortLabels;
const filterKeys = ["q", "status", "sort", "from", "to", "min", "max", "context", "eventFrom", "eventTo"] as const;
export type DirectoryFilters = Record<(typeof filterKeys)[number], string> & { page: number; sort: Sort };

export function readDirectoryFilters(search: Record<string, string | string[] | undefined>, statuses: DirectoryStatus): DirectoryFilters {
  const read = (key: string) => typeof search[key] === "string" ? search[key].trim().slice(0, 160) : "";
  const status = read("status");
  const sort = read("sort");
  const page = read("page");
  return {
    q: read("q"), status: Object.hasOwn(statuses, status) ? status : "",
    sort: Object.hasOwn(directorySortLabels, sort) ? sort as Sort : "newest",
    from: read("from"), to: read("to"), min: read("min"), max: read("max"), context: read("context"),
    eventFrom: read("eventFrom"), eventTo: read("eventTo"),
    page: /^\d{1,10}$/.test(page) ? Math.max(1, Math.min(Number(page), 2_147_483_647)) : 1,
  };
}

export function directoryUrl(path: string, filters: DirectoryFilters, page = filters.page) {
  const params = new URLSearchParams();
  for (const key of filterKeys) {
    if (filters[key] && (key !== "sort" || filters.sort !== "newest")) params.set(key, filters[key]);
  }
  if (page > 1) params.set("page", String(page));
  return params.size ? `${path}${path.includes("?") ? "&" : "?"}${params}` : path;
}
