import Link from "next/link";
import type { ReactNode } from "react";
import { formatInteger, formatTime } from "@/app/ui/format";
import { ChevronEndIcon, SearchIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, EmptyStateIcon, EmptyStateTitle } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardNativeSelect } from "@/app/dashboard/dashboard-native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toFaDigits } from "@/lib/persian";
import { directorySortLabels, directoryUrl, type DirectoryFilters, type DirectoryStatus, type listDirectory } from "@/server/financial-directory";

type Results = Awaited<ReturnType<typeof listDirectory>>;
const selectClass = "h-9 min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

export function DirectoryTable({ title, path, detailPath = path, filters, results, statuses, subject, amountLabel = "مبلغ",
  createdLabel, eventLabel, context, sorts = ["newest", "oldest", "highest", "lowest"], dateOnly = false, showDisplayId = false, renderSubject, toolbar, pagination }: {
  title: string; path: string; detailPath?: string; filters: DirectoryFilters; results: Results; statuses: DirectoryStatus;
  subject: string; amountLabel?: string; createdLabel: string; eventLabel: string;
  context?: { label: string; options: { id: string; name: string }[] };
  sorts?: DirectoryFilters["sort"][];
  dateOnly?: boolean;
  showDisplayId?: boolean;
  renderSubject?: (title: string) => ReactNode;
  toolbar?: ReactNode;
  pagination?: ReactNode;
}) {
  const [action, query] = path.split("?");
  const fields = [
    ["from", `${createdLabel} از`], ["to", `${createdLabel} تا`], ["eventFrom", `${eventLabel} از`],
    ["eventTo", `${eventLabel} تا`], ["min", "حداقل مبلغ"], ["max", "حداکثر مبلغ"],
  ] as const;
  const advanced = fields.some(([key]) => filters[key]) || filters.context;
  const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <section aria-label={title} className={toolbar ? "min-w-0 rounded-xl border border-sidebar-border bg-card p-4" : "min-w-0 rounded-xl border border-border bg-card p-4 md:p-6"}>
      {toolbar ?? <>
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      <form action={action} className="mb-4 grid gap-2">
        {[...new URLSearchParams(query)].map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid min-w-36 flex-1 gap-1 sm:max-w-56">
            <Label htmlFor="directory-search">جست‌وجو</Label>
            <Input id="directory-search" type="search" name="q" defaultValue={filters.q} maxLength={160} size="sm" />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="directory-status">فیلتر وضعیت</Label>
            <DashboardNativeSelect id="directory-status" name="status" defaultValue={filters.status} className={selectClass}>
              <option value="">همه</option>
              {Object.entries(statuses).map(([key, status]) => <option key={key} value={key}>{status.label}</option>)}
            </DashboardNativeSelect>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="directory-sort">مرتب‌سازی</Label>
            <DashboardNativeSelect id="directory-sort" name="sort" defaultValue={filters.sort} className={selectClass}>
              {sorts.map(sort => <option key={sort} value={sort}>{directorySortLabels[sort]}</option>)}
            </DashboardNativeSelect>
          </div>
          <Button type="submit" size="sm">اعمال</Button>
          {(advanced || filters.q || filters.sort !== "newest") && <Button asChild size="sm" variant="ghost">
            <Link href={path}>پاک کردن فیلترها</Link>
          </Button>}
        </div>
        <details open={Boolean(advanced || results.invalid) || undefined}>
          <summary className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit cursor-pointer" })}>فیلترهای پیشرفته</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(([name, label]) => (
              <div key={name} className="grid gap-1">
                <Label htmlFor={`directory-${name}`}>{label}</Label>
                <Input id={`directory-${name}`} name={name} size="sm" defaultValue={filters[name]} maxLength={24}
                  placeholder={name === "min" || name === "max" ? "تومان" : "۱۴۰۵/۰۹/۱۲"} />
              </div>
            ))}
            {context && <div className="grid gap-1">
              <Label htmlFor="directory-context">{context.label}</Label>
              <DashboardNativeSelect id="directory-context" name="context" defaultValue={filters.context} className={selectClass}>
                <option value="">همه</option>
                {context.options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
              </DashboardNativeSelect>
            </div>}
          </div>
        </details>
        {results.invalid && <p role="alert" className="text-xs text-destructive">تاریخ‌ها را شمسی و بازه‌های تاریخ و مبلغ را به‌ترتیب وارد کنید.</p>}
      </form>
      </>}

      <div className="overflow-hidden rounded-xl border border-border">
        <Table aria-label={title} stackOnMobile layout="fixed">
          <TableHeader className="bg-subtle dark:bg-background">
            <TableRow>
              {showDisplayId && <TableHead scope="col" className="h-14 w-20 text-sm">شناسه</TableHead>}
              {[subject, amountLabel, createdLabel, eventLabel, "وضعیت"].map(label =>
                <TableHead key={label} scope="col" className="h-14 text-sm">{label}</TableHead>)}
              <TableHead className="w-14"><span className="sr-only">جزئیات</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.rows.map(row => {
              const status = statuses[row.status];
              const href = `${detailPath}/${row.id}`;
              return (
                <TableRow key={row.id} className="relative hover:bg-transparent last:border-b-0 max-md:gap-y-5!">
                  {showDisplayId && <TableCell label="شناسه" className="tabular-nums">
                    <span className="md:hidden">شناسه </span>
                    <bdi dir="ltr">{row.display_id === null ? "—" : toFaDigits(String(row.display_id))}</bdi>
                  </TableCell>}
                  <TableCell label="" className="whitespace-normal md:h-16">
                    <Link href={href} className="block wrap-anywhere font-semibold text-foreground">{renderSubject ? renderSubject(row.title) : row.title}</Link>
                    {row.contact_tail && <span className="mt-1 block text-xs text-muted-foreground"><bdi dir="ltr">•••• {toFaDigits(row.contact_tail)}</bdi></span>}
                  </TableCell>
                  <TableCell label={amountLabel} className="wrap-anywhere whitespace-normal tabular-nums">
                    <span>{formatInteger(row.amount_toman)} تومان</span>
                    {row.payment_count !== null && <span className="ms-2 text-xs text-muted-foreground">{formatInteger(row.payment_count)} پرداخت</span>}
                  </TableCell>
                  <TableCell label={createdLabel} className="whitespace-normal">
                    {row.created_at ? <time dateTime={row.created_at.toISOString()}>{formatTime(row.created_at)}</time> : "—"}
                  </TableCell>
                  <TableCell label={eventLabel} className="whitespace-normal">
                    {row.event_at ? <time dateTime={row.event_at.toISOString()}>
                      {dateOnly ? dateFormatter.format(row.event_at) : formatTime(row.event_at)}
                    </time> : "—"}
                  </TableCell>
                  <TableCell label="وضعیت"><Badge variant="soft" color={status.color}>{status.label}</Badge></TableCell>
                  <TableCell align="end" label="" className="max-md:absolute! max-md:end-0 max-md:top-2.5">
                    <Button asChild variant="ghost" size="icon-sm">
                      <Link href={href} aria-label={`جزئیات ${row.title}`}><ChevronEndIcon aria-hidden /></Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {results.rows.length === 0 && <EmptyState className="min-h-58 md:min-h-70">
          <EmptyStateIcon><SearchIcon /></EmptyStateIcon>
          <EmptyStateTitle>{results.hasData ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هنوز موردی ثبت نشده است."}</EmptyStateTitle>
        </EmptyState>}
      </div>
      {pagination ?? <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{formatInteger(String(results.total))} نتیجه · صفحه {formatInteger(String(results.page))} از {formatInteger(String(results.pageCount))}</span>
        <nav className="flex gap-2" aria-label="صفحه‌بندی">
          {results.page > 1 && <Button asChild size="sm" variant="outline"><Link href={directoryUrl(path, filters, results.page - 1)}>صفحهٔ قبلی</Link></Button>}
          {results.page < results.pageCount && <Button asChild size="sm" variant="outline"><Link href={directoryUrl(path, filters, results.page + 1)}>صفحهٔ بعدی</Link></Button>}
        </nav>
      </footer>}
    </section>
  );
}
