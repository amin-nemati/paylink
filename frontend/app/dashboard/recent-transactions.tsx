"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CopyValue } from "@/app/ui/copy-value";
import { ChevronEndIcon, DownloadIcon, LinkIcon, SearchIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ControlSizeProvider } from "@/components/ui/control-size";
import { DescriptionList, DescriptionListDetails, DescriptionListItem, DescriptionListTerm } from "@/components/ui/description-list";
import { EmptyState, EmptyStateDescription, EmptyStateIcon, EmptyStateTitle } from "@/components/ui/empty-state";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type SortDescriptor } from "@/components/ui/table";
import { Timeline, TimelineContent, TimelineIndicator, TimelineItem, TimelineTime, TimelineTitle } from "@/components/ui/timeline";
import { formatInteger, formatTime } from "@/app/ui/format";
import { toFaDigits, toSearchKey } from "@/lib/persian";
import type { listSellerAttempts } from "@/server/payment-attempts";
import { transactionStatuses } from "@/server/payment-rules";
import type { listTransactionReport } from "@/server/transaction-report";
import { transactionReportUrl, transactionSortLabels, type TransactionFilters } from "@/server/transaction-report-filters";
import { DashboardTableToolbar } from "./dashboard-table-toolbar";
import { DashboardTablePagination } from "./dashboard-table-pagination";
import { TableExport } from "./table-export";
import { attemptLabels, AttemptStatusBadge } from "./transaction-table";

type Attempt = Awaited<ReturnType<typeof listSellerAttempts>>[number] & {
  attempt_id?: string; receipt_token?: string | null; display_id?: number | null;
};
const filters = [["all", "همه"], ["success", "موفق"], ["failure", "ناموفق"], ["abandoned", "رها شده"]] as const;
const reportFilters = [["all", "همه"], ...transactionStatuses
  .map(value => [value, attemptLabels[value].label] as const)] as const;
const refundFilters = reportFilters.slice(0, 3);
const dashboardSorts = {
  newest: { column: "date", direction: "descending" },
  oldest: { column: "date", direction: "ascending" },
  highest: { column: "amount", direction: "descending" },
  lowest: { column: "amount", direction: "ascending" },
} as const satisfies Record<keyof typeof transactionSortLabels, SortDescriptor>;
const dashboardSortOptions = Object.entries(transactionSortLabels);

export function RecentTransactions({ attempts, report, overview = false, related = false }: {
  attempts: Attempt[];
  report?: Omit<Awaited<ReturnType<typeof listTransactionReport>>, "attempts"> & {
    filters: TransactionFilters;
  };
  overview?: boolean;
  related?: boolean;
}) {
  const router = useRouter();
  const reportQuery = report?.filters.q;
  const [draft, setDraft] = useState({ source: reportQuery, value: reportQuery ?? "" });
  const [localStatus, setStatus] = useState("all");
  const [localSort, setSort] = useState<SortDescriptor>({ column: "date", direction: "descending" });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Attempt>();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const query = draft.source === reportQuery ? draft.value : (reportQuery ?? "");
  const status = report ? report.filters.status || "all" : localStatus;
  const amountSort = report?.filters.sort === "highest" || report?.filters.sort === "lowest";
  const sort: SortDescriptor = report ? {
    column: amountSort ? "amount" : "date",
    direction: report.filters.sort === "oldest" || report.filters.sort === "lowest" ? "ascending" : "descending",
  } : localSort;
  const refunds = report?.filters.view === "refunds";
  const showIdentifier = Boolean(report && !refunds);
  const searchKey = toSearchKey(query);
  const filtered = report ? attempts : attempts.filter((attempt) =>
    (status === "all" || attempt.status === status) &&
    toSearchKey(`${attempt.title} ${attempt.id}`).includes(searchKey),
  ).sort((a, b) => {
    const difference = sort.column === "date"
      ? a.created_at.getTime() - b.created_at.getTime()
      : Number(BigInt(a.amount_toman) - BigInt(b.amount_toman));
    return sort.direction === "ascending" ? difference : -difference;
  });
  const pageSize = 6;
  const pageCount = report?.pageCount ?? Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = report?.currentPage ?? Math.min(page, pageCount);
  const offset = (currentPage - 1) * pageSize;
  const visibleAttempts = report ? attempts : filtered.slice(offset, offset + pageSize);
  const hasAttempts = report?.hasAttempts ?? attempts.length > 0;

  function navigateReport(patch: Partial<TransactionFilters>, replace = false) {
    if (!report) return;
    clearTimeout(timer.current);
    const url = transactionReportUrl({ ...report.filters, q: query, ...patch }, patch.page ?? 1);
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }

  function changeQuery(value: string) {
    setDraft({ source: reportQuery, value });
    if (report) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => navigateReport({ q: value }, true), 250);
    } else setPage(1);
  }

  function changeSort(value: SortDescriptor) {
    if (report) {
      navigateReport({ sort: value.direction === "ascending" ? "lowest" : "highest" });
      return;
    }
    setSort(value);
    setPage(1);
  }

  function changeStatus(value: string, search: string) {
    if (report) {
      navigateReport({ q: search, status: Object.hasOwn(attemptLabels, value) ? value as Attempt["status"] : "" });
      return;
    }
    setStatus(value);
    setPage(1);
  }

  function detailsUrl(attempt: Attempt) {
    const href = `/dashboard/transactions/${attempt.attempt_id ?? attempt.id}`;
    return report ? `${href}?${new URLSearchParams({ return: transactionReportUrl(report.filters) })}` : href;
  }

  const sortValue = report?.filters.sort ?? Object.entries(dashboardSorts).find(([, order]) =>
    order.column === sort.column && order.direction === sort.direction)?.[0];
  const compactControls = Boolean(overview || report);
  const options = refunds ? refundFilters : related || report ? reportFilters : filters;

  function changeDashboardSort(value: string) {
    if (!Object.hasOwn(dashboardSorts, value)) return;
    const key = value as keyof typeof dashboardSorts;
    if (report) navigateReport({ sort: key });
    else changeSort(dashboardSorts[key]);
  }

  const exportFilters = report && !refunds ? transactionReportUrl(report.filters, 1).split("?")[1] : undefined;
  const mobileControlBackground = related ? "max-md:dark:bg-[#161B22]" : undefined;

  return (
    <section aria-labelledby="recent-attempts" className={`min-w-0 rounded-xl border bg-card p-4 ${compactControls ? "border-sidebar-border" : "border-border md:p-6"}`}>
      <DashboardTableToolbar
        heading={report ? <h1 id="recent-attempts" className="text-lg! font-semibold">{refunds ? "استردادها" : "تراکنش‌ها"}</h1>
          : <h2 id="recent-attempts" className="text-base font-semibold">{related ? "تراکنش‌های مرتبط" : "آخرین تراکنش‌ها"}</h2>}
        search={{
          "aria-label": "جست‌وجوی تراکنش", placeholder: showIdentifier || related ? "جستجو" : report ? "عنوان، شناسه یا رهگیری" : "عنوان یا شناسه پرداخت",
          value: query, onValueChange: changeQuery, onSearch: report ? q => navigateReport({ q }, true) : undefined,
        }}
        openSearchLabel="باز کردن جست‌وجوی تراکنش" closeSearchLabel="بستن جست‌وجوی تراکنش"
        filterLabel="فیلتر وضعیت تراکنش" status={status}
        options={options}
        onStatusChange={changeStatus}
        sort={{ label: "مرتب‌سازی تراکنش‌ها", value: sortValue, options: dashboardSortOptions, onChange: changeDashboardSort }}
        mobileActions={report && !refunds && <TableExport resource="transactions" query={exportFilters} mobile />}
        desktopActions={report && !refunds && <TableExport resource="transactions" query={exportFilters} />}
        mobileOutlineClassName={mobileControlBackground}
      />

      {report?.invalid && (
        <p role="alert" className="mb-3 text-xs text-destructive">
          بازهٔ فیلتر نامعتبر است. <Link className="underline" href={transactionReportUrl({ ...report.filters, from: "", to: "", min: "", max: "", link: "" }, 1)}>پاک کردن فیلترها</Link>
        </p>
      )}
      <div className="overflow-hidden rounded-xl border border-border">
        <Table aria-labelledby="recent-attempts" className={showIdentifier ? "transaction-report-list" : undefined}
          stackOnMobile layout="fixed" sortDescriptor={sort} onSortChange={changeSort}>
          <TableHeader className="bg-subtle dark:bg-background">
            <TableRow>
              {showIdentifier && <TableHead scope="col" className="h-14 text-sm md:w-24">شناسه</TableHead>}
              <TableHead className="h-14 text-sm">عنوان</TableHead>
              <TableHead className="h-14 text-sm">لینک پرداخت</TableHead>
              <TableHead className="h-14 text-sm">{refunds ? "تاریخ استرداد" : "تاریخ پرداخت"}</TableHead>
              <TableHead sortKey="amount" className="h-14 text-sm [&_svg]:hidden">مبلغ</TableHead>
              <TableHead className="h-14 text-sm">وضعیت</TableHead>
              <TableHead className="w-14"><span className="sr-only">جزئیات</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleAttempts.map((attempt) => (
              <TableRow key={attempt.id} className="relative hover:bg-transparent last:border-b-0 max-md:gap-y-5!">
                {showIdentifier && <TableCell label="شناسه" className="tabular-nums">
                  {attempt.display_id == null ? "—" : toFaDigits(attempt.display_id)}
                </TableCell>}
                <TableCell label="" className={`whitespace-normal md:h-16 ${showIdentifier ? "max-md:col-span-full max-md:row-start-1 max-md:text-base" : ""}`}>
                  <Link href={detailsUrl(attempt)} className={`block wrap-anywhere max-md:pe-10 ${overview ? "font-medium" : "font-semibold"}`}>{attempt.title}</Link>
                </TableCell>
                <TableCell label="لینک پرداخت" className={showIdentifier ? "max-md:col-span-full max-md:row-start-4" : undefined}>
                  <Link href={`/pay/${attempt.link_token}`} prefetch={false} className="text-primary dark:text-brand-300">
                    مشاهده لینک
                  </Link>
                </TableCell>
                <TableCell label={refunds ? "تاریخ استرداد" : "تاریخ پرداخت"} className="whitespace-normal">
                  {refunds ? <time dateTime={attempt.created_at.toISOString()}>{formatTime(attempt.created_at)}</time> : <PaymentDate attempt={attempt} />}
                </TableCell>
                <TableCell label="مبلغ" className="wrap-anywhere whitespace-normal tabular-nums">{formatInteger(attempt.amount_toman)} تومان</TableCell>
                <TableCell label="وضعیت"><AttemptStatusBadge status={attempt.status} /></TableCell>
                <TableCell align="end" label="" className="max-md:absolute! max-md:end-0 max-md:top-2.5">
                  <Button asChild variant="ghost" size="icon-sm" className={refunds ? undefined : "md:hidden"}>
                    <Link href={detailsUrl(attempt)} aria-label={`جزئیات تراکنش ${attempt.title}`}>
                      <ChevronEndIcon aria-hidden />
                    </Link>
                  </Button>
                  {!refunds && <Button type="button" variant="ghost" size="icon-sm" className="hidden md:inline-flex" aria-label={`پیش‌نمایش تراکنش ${attempt.title}`} onClick={() => {
                    setSelected(attempt);
                    setOpen(true);
                  }}><ChevronEndIcon aria-hidden /></Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {filtered.length === 0 && (
          <EmptyState className="min-h-58 md:min-h-70">
            <EmptyStateIcon>{hasAttempts ? <SearchIcon /> : <LinkIcon />}</EmptyStateIcon>
            <EmptyStateTitle>{hasAttempts ? "نتیجه‌ای با این فیلتر پیدا نشد." : refunds ? "هنوز استردادی ثبت نشده است." : "هنوز تراکنشی ثبت نشده است."}</EmptyStateTitle>
            <EmptyStateDescription>{hasAttempts ? "عبارت جستجو یا فیلتر را تغییر دهید."
              : refunds ? "درخواست‌های استرداد آزمایشی اینجا نمایش داده می‌شوند." : "تلاش‌های پرداخت اینجا نمایش داده می‌شوند."}</EmptyStateDescription>
          </EmptyState>
        )}
      </div>
      <DashboardTablePagination count={report?.total ?? filtered.length} currentPage={currentPage} pageCount={pageCount}
        itemLabel={refunds ? "استرداد" : "تراکنش"} currentPageClassName={mobileControlBackground}
        onPageChange={page => report ? navigateReport({ page }) : setPage(page)} />

      <Sheet open={open} onOpenChange={setOpen}>
        <ControlSizeProvider size="lg" asChild>
          <SheetContent side="end" showCloseButton={false} aria-describedby={undefined} className="w-full gap-0 sm:max-w-lg">
            {selected && <AttemptPreview attempt={selected} href={report ? detailsUrl(selected) : undefined} />}
          </SheetContent>
        </ControlSizeProvider>
      </Sheet>
    </section>
  );
}

function PaymentDate({ attempt }: { attempt: Attempt }) {
  return attempt.status === "success" && attempt.finished_at
    ? <time dateTime={attempt.finished_at.toISOString()}>{formatTime(attempt.finished_at)}</time>
    : <span aria-label="پرداخت نشده">—</span>;
}

function AttemptPreview({ attempt, href }: { attempt: Attempt; href?: string }) {
  const amount = `${formatInteger(attempt.amount_toman)} تومان`;
  const started = formatTime(attempt.created_at);
  const status = attempt.status === "abandoned" ? "رها شده" : attemptLabels[attempt.status].label;
  const tracking = attempt.status === "success" ? attempt.tracking_code : null;
  const summary = [attempt.title, `مبلغ: ${amount}`, `زمان شروع: ${started}`, `شناسه تلاش: ${attempt.id}`, `وضعیت: ${status}`];
  if (tracking) summary.push(`کد رهگیری: ${tracking}`);
  const history = [
    { date: attempt.finished_at, label: status },
    { date: attempt.created_at, label: "تلاش پرداخت شروع شد" },
  ];

  return (
    <>
      <SheetHeader className="min-h-18 shrink-0 flex-row items-center justify-between gap-3 border-b border-border px-4 py-3">
        <SheetTitle className="min-w-0 wrap-anywhere text-lg">{attempt.title}</SheetTitle>
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild size="icon" variant="ghost">
            <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(summary.join("\n"))}`} download={`transaction-${attempt.id}.txt`} aria-label="دانلود اطلاعات تراکنش">
              <DownloadIcon aria-hidden />
            </a>
          </Button>
          <SheetClose asChild><Button type="button" size="icon" variant="ghost" aria-label="بستن"><XIcon aria-hidden /></Button></SheetClose>
        </div>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto text-sm">
        <section aria-labelledby="attempt-details" className="border-b border-border p-4">
          <h3 id="attempt-details" className="mb-4 font-semibold">جزئیات تراکنش</h3>
          <DescriptionList layout="inline" className="gap-2.5 [&>[data-slot=description-list-item]]:py-0 [&_dd]:text-[length:0.875rem] [&_dd]:font-medium [&_dt]:text-xs">
            <DescriptionListItem>
              <DescriptionListTerm>مبلغ</DescriptionListTerm>
              <DescriptionListDetails className="tabular-nums">{amount}</DescriptionListDetails>
            </DescriptionListItem>
            <DescriptionListItem>
              <DescriptionListTerm>تاریخ پرداخت</DescriptionListTerm>
              <DescriptionListDetails><PaymentDate attempt={attempt} /></DescriptionListDetails>
            </DescriptionListItem>
            <DescriptionListItem>
              <DescriptionListTerm>شناسه تلاش</DescriptionListTerm>
              <DescriptionListDetails><bdi dir="ltr" className="wrap-anywhere">{attempt.id}</bdi></DescriptionListDetails>
            </DescriptionListItem>
            <DescriptionListItem>
              <DescriptionListTerm>وضعیت</DescriptionListTerm>
              <DescriptionListDetails className="[&>[data-slot=badge]]:rounded-[100px] [&>[data-slot=badge]]:border-[1px] [&>[data-slot=badge]]:px-2.5 [&>[data-slot=badge]]:text-[length:0.8125rem]">
                <AttemptStatusBadge status={attempt.status} />
              </DescriptionListDetails>
            </DescriptionListItem>
            {tracking && <DescriptionListItem>
              <DescriptionListTerm>کد رهگیری</DescriptionListTerm>
              <DescriptionListDetails><bdi dir="ltr" className="wrap-anywhere">{tracking}</bdi></DescriptionListDetails>
            </DescriptionListItem>}
            <DescriptionListItem>
              <DescriptionListTerm>لینک پرداخت</DescriptionListTerm>
              <DescriptionListDetails><Link href={`/pay/${attempt.link_token}`} prefetch={false} className="text-primary dark:text-brand-300">مشاهده لینک</Link></DescriptionListDetails>
            </DescriptionListItem>
          </DescriptionList>
        </section>
        {href && (
          <div className="grid gap-3 border-b border-border p-4">
            {tracking && <CopyValue value={tracking} label="کد رهگیری پرداخت" button="کپی کد رهگیری" />}
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline"><Link href={href}>جزئیات کامل تراکنش</Link></Button>
              {attempt.receipt_token && <Button asChild size="sm" variant="outline"><Link href={`/receipt/${attempt.receipt_token}`}>مشاهده رسید</Link></Button>}
            </div>
          </div>
        )}
        <section aria-labelledby="attempt-history" className="flex flex-col gap-4 p-4">
          <h3 id="attempt-history" className="font-semibold">تاریخچه تراکنش</h3>
          <Timeline>
            {history.map(({ date, label }) => date && (
              <TimelineItem key={label}>
                <TimelineIndicator />
                <TimelineContent>
                  <TimelineTitle className="text-[length:0.875rem]">{label}</TimelineTitle>
                  <TimelineTime dateTime={date.toISOString()}>{formatTime(date)}</TimelineTime>
                </TimelineContent>
              </TimelineItem>
            ))}
          </Timeline>
        </section>
      </div>
    </>
  );
}
