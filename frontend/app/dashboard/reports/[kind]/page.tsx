import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight, Banknote, ChartNoAxesColumn, Wallet } from "lucide-react";
import { formatInteger } from "@/app/ui/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, EmptyStateTitle } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatTile, StatTileHeader, StatTileIcon, StatTileLabel, StatTileUnit, StatTileValue } from "@/components/ui/stat-tile";
import { DashboardNativeSelect } from "@/app/dashboard/dashboard-native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dashboardPresets } from "@/server/dashboard-range";
import { listReport, reportExportLimit, reportFilters, reportLabels, reportPageCount, reportSorts, reportStatuses, type ReportKind } from "@/server/reports";
import { requireDashboardSeller } from "../../session";
import { reportCells, reportColumns, reportDate, reportStatus } from "../report-display";
import { RevenueDateFilter, RevenueToolbar } from "../revenue-controls";

const zero = BigInt(0);
const amount = (value: bigint) => `${formatInteger(String(value))} تومان`;
const count = (value: number | bigint) => formatInteger(String(value));
const percent = new Intl.NumberFormat("fa-IR", { style: "percent", maximumFractionDigits: 1 });
const ratio = (part: number | bigint, whole: number | bigint) => Number(whole) ? percent.format(Number(part) / Number(whole)) : "داده کافی نیست";
const abs = (value: bigint) => value < zero ? -value : value;
const selectClass = "h-9 min-w-0 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";
const details = {
  transactions: "بازه بر پایه زمان شروع تلاش است. نرخ موفقیت میان تلاش‌های نهایی شامل موفق، ناموفق و رهاشده محاسبه می‌شود.",
  settlements: "بازه بر پایه زمان درخواست است. جمع تسویه‌های آزمایشی به درآمد اضافه نمی‌شود.",
  links: "بازه بر پایه زمان ساخت لینک است. وضعیت و وصولی تا زمان مشاهده گزارش محاسبه می‌شوند.",
};
const detailPaths = { transactions: "/dashboard/transactions", settlements: "/dashboard/settlements",
  links: "/dashboard/payment-links" };

export default async function ReportPage({ params, searchParams }: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ kind: name }, search, seller] = await Promise.all([params, searchParams, requireDashboardSeller()]);
  if (!Object.hasOwn(reportLabels, name)) notFound();
  const kind = name as ReportKind;
  const filters = reportFilters(kind, search);
  const { range } = filters;
  const [results, previous] = await Promise.all([
    listReport(seller, kind, filters), kind === "revenue" && !filters.q ? listReport(seller, kind, filters, "previous") : null,
  ]);
  const path = `/dashboard/reports/${kind}`;
  const query = new URLSearchParams(Object.entries(search).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  query.delete("page");
  const url = (page: number) => `${path}?${new URLSearchParams([...query, ["page", String(page)]])}`;
  const pageCount = reportPageCount(results.total);
  const page = Math.min(filters.page, pageCount);
  const statuses = Object.entries(reportStatuses[kind]);
  const sum = (field: "amount" | "refunds" | "payments" | "count", status?: string) =>
    results.summary.reduce((total, item) => !status || item.status === status ? total + BigInt(item[field]) : total, zero);
  const total = results.total;
  const revenue = kind === "revenue";
  const paid = sum("payments");
  const success = sum("count", "success");
  const net = sum("amount");
  const refunds = sum("refunds");
  const oldNet = BigInt(previous?.summary[0]?.amount ?? 0);
  const revenueMetrics = [
    { label: "دریافتی ناخالص", value: net + refunds, icon: Wallet, tone: "primary", color: "not-dark:bg-[#DEE9FB] not-dark:text-[#2454B8]" },
    { label: "خالص پیش از کارمزد", value: net, icon: Banknote, tone: "success", color: "not-dark:bg-[#DAF2E2] not-dark:text-[#147845]" },
    { label: "میانگین دریافتی به ازای هر پرداخت", value: paid ? (net + refunds) / paid : null, icon: ChartNoAxesColumn,
      tone: "primary", color: "bg-[#EBECF0] text-[#172438] dark:bg-muted dark:text-foreground" },
    { label: "تغییر خالص نسبت به دوره قبل", value: previous?.total ? net - oldNet : null, icon: ArrowLeftRight,
      tone: "warning", color: "not-dark:bg-[#FDF2D6] not-dark:text-[#A84B03]" },
  ] as const;
  const metrics = revenue ? [] : {
    transactions: [["کل تراکنش‌ها", count(total)], ...statuses.map(([id, label]) => [label, count(sum("count", id))]),
      ["نرخ موفقیت", ratio(success, total)]],
    settlements: [["تعداد درخواست‌ها", count(total)], ...statuses.map(([id, label]) => [label, amount(sum("amount", id))])],
    links: [["لینک‌های ایجادشده", count(total)], ...statuses.map(([id, label]) => [label, count(sum("count", id))]),
      ["نسبت لینک‌های دارای پرداخت موفق", ratio(paid, total)]],
  }[kind];
  const points = results.points.map(point => ({
    label: kind === "revenue" || kind === "settlements" ? reportDate(point.label) : reportStatus(kind, point.label),
    value: BigInt(point.value),
  }));
  const max = points.reduce((largest, { value }) => abs(value) > largest ? abs(value) : largest, zero);
  const ordered = kind === "links" ? reportSorts
    : { newest: reportSorts.newest, oldest: reportSorts.oldest, highest: reportSorts.highest, lowest: reportSorts.lowest };
  const invalid = Boolean(range.error || filters.bounds.invalid);
  const advanced = range.key === "custom" || invalid || filters.min || filters.max;
  const queryString = query.toString();
  const columns = reportColumns[kind].map((label, index) => ({ label, index }))
    .filter(({ index }) => !revenue || index !== 3);

  return (
    <div className="grid min-w-0 gap-4">
      {revenue ? <header className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="مسیر صفحه" className="text-sm">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link href="/dashboard" className="text-muted-foreground hover:underline">خانه</Link></li>
            <li aria-hidden="true" className="text-muted-foreground">/</li>
            <li className="text-muted-foreground">گزارش‌ها و تحلیل‌ها</li>
            <li aria-hidden="true" className="text-muted-foreground">/</li>
            <li><h1 aria-current="page" className="text-sm! font-medium">{reportLabels.revenue}</h1></li>
          </ol>
        </nav>
        <RevenueDateFilter range={range} query={queryString} />
      </header> : <header>
        <h1 className="text-xl font-semibold">{reportLabels[kind]}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {details[kind]} تاریخ شمسی تهران، مبلغ به تومان و داده مالی آزمایشی است.
        </p>
      </header>}
      {revenue ? <section aria-label="خلاصه گزارش" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {revenueMetrics.map(({ label, value, icon: Icon, tone, color }) =>
          <StatTile key={label} variant="bordered" className="min-w-0 justify-between gap-3 rounded-xl border-sidebar-border bg-card p-4">
            <StatTileHeader className="gap-2">
              <StatTileIcon tone={tone} className={`size-9 ${color}`}><Icon /></StatTileIcon>
              <StatTileLabel className="text-xs sm:text-sm">{label}</StatTileLabel>
            </StatTileHeader>
            <StatTileValue className="wrap-anywhere text-2xl 2xl:text-[1.875rem]">
              {value === null ? "—" : <span dir="rtl" className="inline-flex max-w-full flex-wrap items-baseline gap-x-1.5">
                <bdi dir="ltr">{count(value)}</bdi><StatTileUnit className="ms-0">تومان</StatTileUnit>
              </span>}
            </StatTileValue>
            <span className="text-xs text-muted-foreground">{range.key === "custom" ? "بازه دلخواه" : range.label}</span>
          </StatTile>)}
      </section> : <section aria-label="خلاصه گزارش" className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        {metrics.map(([label, value]) => <Card key={label} className="gap-1 p-3 shadow-none">
          <span className="text-xs text-muted-foreground">{label}</span><strong className="wrap-anywhere">{value}</strong>
        </Card>)}
      </section>}
      {max > zero && <Card className="min-w-0 gap-2 p-4 shadow-none">
        <h2 className="font-semibold">{kind === "revenue" ? "روند خالص پیش از کارمزد" : kind === "settlements" ? "روند تسویه‌های موفق" : "توزیع وضعیت‌ها"}</h2>
        <figure aria-label="نمودار گزارش" className="overflow-x-auto pb-2">
          <div dir={revenue ? "ltr" : undefined} className="grid grid-flow-col auto-cols-fr gap-1" style={{ minWidth: `${points.length * 52}px` }}>
            {points.map(({ label, value }) => {
              const caption = `${label}، ${kind === "revenue" || kind === "settlements" ? amount(value) : count(value)}`;
              return <Tooltip key={label}>
                <TooltipTrigger asChild anchorSelector="[data-chart-bar]">
                  <button type="button" aria-label={caption} className="grid h-28 min-w-0 grid-rows-[1fr_auto] rounded text-center focus-visible:outline-2 focus-visible:outline-ring">
                    <span className="flex items-end border-b border-border"><span data-chart-bar className={`mx-auto w-5 rounded-t ${value < zero ? "bg-destructive" : "bg-primary"}`}
                      style={{ height: `${value ? Math.max(2, Number(abs(value) * BigInt(100) / max)) : 0}%` }} /></span>
                    <span className="truncate text-xs text-muted-foreground" aria-hidden>{label}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent>{caption}</TooltipContent>
              </Tooltip>;
            })}
          </div>
        </figure>
      </Card>}
      <section aria-label="داده‌های گزارش" className={revenue
        ? "min-w-0 rounded-xl border border-sidebar-border bg-card p-4"
        : "min-w-0 rounded-xl border border-border bg-card p-4 md:p-6"}>
        {revenue ? <>
          <RevenueToolbar key={filters.q} filters={{ q: filters.q, category: filters.category, sort: filters.sort }}
            query={queryString} categories={statuses} sorts={Object.entries(ordered)} canExport={!invalid && total <= reportExportLimit} />
          {invalid && <p role="alert" className="mb-3 text-xs text-destructive">
            {range.error ?? "بازه مبلغ را به‌ترتیب و به تومان وارد کنید."} <Link href={path} className="underline">پاک کردن فیلترها</Link>
          </p>}
          {total > reportExportLimit && <p className="mb-3 text-xs text-muted-foreground">برای دانلود، نتایج را به ۱۰٬۰۰۰ ردیف محدود کنید.</p>}
        </> : <>
        <h2 className="mb-1 font-semibold">داده‌های گزارش</h2>
        <p className="mb-3 text-xs text-muted-foreground">{reportDate(range.from)} تا {reportDate(range.to)} · {count(total)} نتیجه</p>
        <form action={path} className="mb-4 grid gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid min-w-32 flex-1 gap-1 sm:max-w-56">
              <Label htmlFor="report-search">جست‌وجو</Label>
              <Input id="report-search" type="search" name="q" defaultValue={filters.q} maxLength={160} size="sm" />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="report-category">دسته‌بندی</Label>
              <DashboardNativeSelect id="report-category" name="category" defaultValue={filters.category} className={selectClass}>
                <option value="">همه</option>
                {statuses.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </DashboardNativeSelect>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="report-sort">مرتب‌سازی</Label>
              <DashboardNativeSelect id="report-sort" name="sort" defaultValue={filters.sort} className={selectClass}>
                {Object.entries(ordered).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </DashboardNativeSelect>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="report-period">بازه گزارش</Label>
              <DashboardNativeSelect id="report-period" name="period" defaultValue={range.error ? "custom" : range.key} className={selectClass}>
                {dashboardPresets.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                <option value="custom">بازه دلخواه</option>
              </DashboardNativeSelect>
            </div>
            <Button type="submit" size="sm">اعمال</Button>
          </div>
          <details open={Boolean(advanced) || undefined}>
            <summary className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit cursor-pointer" })}>فیلترهای پیشرفته</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {([["from", "از تاریخ شمسی", range.inputFrom], ["to", "تا تاریخ شمسی", range.inputTo],
                ["min", "حداقل مبلغ", filters.min], ["max", "حداکثر مبلغ", filters.max]]).map(([key, label, value]) =>
                <div key={key} className="grid gap-1"><Label htmlFor={`report-${key}`}>{label}</Label>
                  <Input id={`report-${key}`} name={key} defaultValue={value} maxLength={24} size="sm" /></div>)}
            </div>
          </details>
          {invalid && <p role="alert" className="text-xs text-destructive">{range.error ?? "بازه مبلغ را به‌ترتیب و به تومان وارد کنید."}</p>}
          <div className="flex flex-wrap gap-2">
            {!invalid && total <= reportExportLimit && ["csv", "xlsx"].map(format =>
              <Button key={format} asChild size="sm" variant="outline"><a href={`${path}/export?${new URLSearchParams([...query, ["format", format]])}`} download>
                {format === "csv" ? "دانلود CSV" : "دانلود Excel"}
              </a></Button>)}
            {total > reportExportLimit && <p className="text-xs text-muted-foreground">برای دانلود، نتایج را به ۱۰٬۰۰۰ ردیف محدود کنید.</p>}
            {query.size > 0 && <Button asChild size="sm" variant="ghost"><Link href={path}>پاک کردن فیلترها</Link></Button>}
          </div>
        </form>
        </>}
        <div className="overflow-hidden rounded-xl border border-border">
          <Table aria-label={reportLabels[kind]} stackOnMobile layout="fixed">
            <TableHeader className="bg-subtle dark:bg-background"><TableRow>
              {columns.map(({ label }) => <TableHead key={label} scope="col" className="h-14 whitespace-normal">{label}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>{results.rows.map(row => {
              const cells = reportCells(kind, row);
              return <TableRow key={row.id} className="hover:bg-transparent last:border-b-0 max-md:gap-y-5!">
                {columns.map(({ index, label }) => {
                  const value = cells[index];
                  return <TableCell key={label} label={label} className="wrap-anywhere whitespace-normal md:h-16">
                    {index === 0 && !revenue ? <Link className="font-semibold underline-offset-4 hover:underline" href={`${detailPaths[kind]}/${row.id}`}>{String(value)}</Link>
                      : typeof value === "bigint" ? count(value) : value}
                  </TableCell>;
                })}
              </TableRow>;
            })}</TableBody>
          </Table>
          {results.rows.length === 0 && <EmptyState className="min-h-44"><EmptyStateTitle>
            {results.hasData ? "نتیجه‌ای با این فیلتر پیدا نشد." : "در این بازه داده‌ای برای گزارش وجود ندارد."}
          </EmptyStateTitle></EmptyState>}
        </div>
        {pageCount > 1 && <nav aria-label="صفحه‌بندی" className="mt-3 flex gap-2">
          {page > 1 && <Button asChild size="sm" variant="outline"><Link href={url(page - 1)}>صفحهٔ قبلی</Link></Button>}
          {page < pageCount && <Button asChild size="sm" variant="outline"><Link href={url(page + 1)}>صفحهٔ بعدی</Link></Button>}
        </nav>}
      </section>
    </div>
  );
}

