import Link from "next/link";
import type { ReactNode } from "react";
import { formatInteger } from "@/app/ui/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, EmptyStateTitle } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardNativeSelect } from "@/app/dashboard/dashboard-native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dashboardDay } from "@/server/dashboard-range";
import { normalizeDigits } from "@/server/payment-rules";
import { parsePersianDate } from "@/server/transaction-date";

export type ListQuery = Record<string, string | string[] | undefined>;
type ListRow = { id: string; date: Date; search: string; category: string; filter?: string; rank?: string | number; pinned?: boolean; cells: ReactNode[] };
const size = 10;
const selectClass = "h-9 min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function PanelList({ label, path, search, columns, rows, categories, filter, alternateSort, fixedQuery, hideFilters = false }: {
  label: string; path: string; search: ListQuery; columns: string[]; rows: ListRow[]; categories: Record<string, string>;
  filter?: { label: string; options: Record<string, string> }; alternateSort?: string; fixedQuery?: Record<string, string>; hideFilters?: boolean;
}) {
  const read = (key: string) => typeof search[key] === "string" ? search[key].trim().slice(0, 120) : "";
  const q = read("q"), category = read("category"), selected = read("filter"), sort = read("sort");
  const inputFrom = read("from"), inputTo = read("to");
  const from = parsePersianDate(inputFrom), to = parsePersianDate(inputTo);
  const invalid = (inputFrom && !from) || (inputTo && !to) || (from && to && from > to);
  const normalize = (value: string) => normalizeDigits(value).replaceAll("ي", "ی").replaceAll("ك", "ک").toLocaleLowerCase("fa");
  const found = invalid ? [] : rows.filter(row => {
    const day = dashboardDay(row.date);
    return normalize(row.search).includes(normalize(q)) && (!from || day >= from) && (!to || day <= to) &&
      (!Object.hasOwn(categories, category) || row.category === category) &&
      (!filter || !Object.hasOwn(filter.options, selected) || row.filter === selected);
  });
  const dir = sort === "oldest" ? 1 : -1;
  found.sort((a, b) => {
    const pinnedOrder = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinnedOrder) return pinnedOrder;
    if (sort === "other" && alternateSort) {
      if (typeof a.rank === "number" && typeof b.rank === "number") return b.rank - a.rank;
      return String(a.rank ?? "").localeCompare(String(b.rank ?? ""), "fa");
    }
    return dir * (a.date.getTime() - b.date.getTime());
  });
  const pages = Math.max(1, Math.ceil(found.length / size));
  const parsedPage = Number(read("page"));
  const page = Math.max(1, Math.min(pages, Number.isInteger(parsedPage) ? parsedPage : 1));
  const href = (next: number) => `${path}?${new URLSearchParams(Object.entries({ q, category, filter: selected, sort,
    from: inputFrom, to: inputTo, page: String(next), ...fixedQuery }).filter(([, value]) => value))}`;
  const selects = [
    { name: "category", label: "دسته‌بندی", value: category, options: categories },
    ...(filter ? [{ name: "filter", label: filter.label, value: selected, options: filter.options }] : []),
    { name: "sort", label: "مرتب‌سازی", value: sort,
      options: { newest: "جدیدترین", oldest: "قدیمی‌ترین", ...(alternateSort ? { other: alternateSort } : {}) } },
  ];

  return <section aria-label={label} className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-6">
    <h2 className="mb-3 font-semibold">{label}</h2>
    {!hideFilters && <form action={path} className="mb-4 grid gap-2">
      {fixedQuery && Object.entries(fixedQuery).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid min-w-32 flex-1 gap-1">
          <Label htmlFor="panel-list-q">جست‌وجو</Label>
          <Input id="panel-list-q" type="search" name="q" defaultValue={q} maxLength={120} size="sm" />
        </div>
        {selects.map(item => <div key={item.name} className="grid gap-1">
          <Label htmlFor={`panel-list-${item.name}`}>{item.label}</Label>
          <DashboardNativeSelect id={`panel-list-${item.name}`} name={item.name} defaultValue={item.value} className={selectClass}>
            {item.name !== "sort" && <option value="">همه</option>}
            {Object.entries(item.options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </DashboardNativeSelect>
        </div>)}
        <Button type="submit" size="sm">اعمال</Button>
      </div>
      <details open={Boolean(inputFrom || inputTo) || undefined}>
        <summary className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit cursor-pointer" })}>فیلتر تاریخ</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[["from", "از تاریخ شمسی", inputFrom], ["to", "تا تاریخ شمسی", inputTo]].map(([key, text, value]) => <div key={key} className="grid gap-1">
            <Label htmlFor={`panel-list-${key}`}>{text}</Label>
            <Input id={`panel-list-${key}`} name={key} defaultValue={value} maxLength={14} size="sm" />
          </div>)}
        </div>
      </details>
      {invalid && <p role="alert" className="text-sm text-destructive">تاریخ شمسی آغاز و پایان را به‌ترتیب وارد کنید.</p>}
    </form>}
    <div className="overflow-hidden rounded-xl border border-border">
      <Table aria-label={label} layout="fixed" stackOnMobile>
        <TableHeader className="bg-subtle dark:bg-background"><TableRow>
          {columns.map(column => <TableHead key={column} scope="col" className="h-14 whitespace-normal">{column}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{found.slice((page - 1) * size, page * size).map(row => <TableRow key={row.id} className="hover:bg-transparent last:border-b-0">
          {row.cells.map((cell, index) => <TableCell key={columns[index]} label={columns[index]}
            className="wrap-anywhere whitespace-normal md:h-16">{cell}</TableCell>)}
        </TableRow>)}</TableBody>
      </Table>
      {found.length === 0 && <EmptyState className="min-h-44"><EmptyStateTitle>
        {rows.length ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هنوز موردی ثبت نشده است."}
      </EmptyStateTitle></EmptyState>}
    </div>
    {pages > 1 && <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{formatInteger(String(found.length))} نتیجه · صفحه {formatInteger(String(page))} از {formatInteger(String(pages))}</span>
      <nav aria-label="صفحه‌بندی" className="flex gap-2">
        {page > 1 && <Button asChild size="sm" variant="outline"><Link href={href(page - 1)}>صفحهٔ قبلی</Link></Button>}
        {page < pages && <Button asChild size="sm" variant="outline"><Link href={href(page + 1)}>صفحهٔ بعدی</Link></Button>}
      </nav>
    </footer>}
  </section>;
}
