import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState, EmptyStateDescription, EmptyStateIcon, EmptyStateTitle } from "@/components/ui/empty-state";
import { Link as TextLink } from "@/components/ui/link";
import { dashboardRange } from "@/server/dashboard-range";
import { getLinkBounds, paymentLinksUrl, readPaymentLinkFilters } from "@/server/payment-link-filters";
import { countCurrentPaymentLinks, listPaymentLinks } from "@/server/payment-links";
import { PaymentLinkTable } from "../payment-link-table";
import { requireDashboardSeller } from "../session";
import { PaymentLinkDateFilter, PaymentLinkFilters, PaymentLinkPagination } from "./link-filters";

const linksTitle = "لینک‌های پرداخت";
const pageSize = 10;

export const metadata: Metadata = { title: `${linksTitle} | پی‌لینک` };

export default async function PaymentLinks({ searchParams }: PageProps<"/dashboard/payment-links">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const range = dashboardRange();
  const filters = readPaymentLinkFilters(search, range.today);
  const requestedPage = typeof search.page === "string" && /^\d+$/.test(search.page) ? Number(search.page) : 1;
  if (search.archive !== undefined) redirect(paymentLinksUrl(filters, requestedPage));
  const [results, counts] = await Promise.all([
    listPaymentLinks(seller, filters, requestedPage, pageSize), countCurrentPaymentLinks(seller, filters),
  ]);
  const { rows, total, currentPage } = results;
  const hasLinksInView = counts.length > 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <nav aria-label="مسیر صفحه" className="text-sm">
          <ol className="flex items-center gap-2">
            <li><TextLink asChild size="sm" className="[--link:var(--muted-foreground)]"><Link href="/dashboard">خانه</Link></TextLink></li>
            <li aria-hidden="true" className="text-muted-foreground">/</li>
            <li aria-current="page">{linksTitle}</li>
          </ol>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <PaymentLinkDateFilter filters={filters} range={range} />
          <Button asChild className="h-9 text-xs max-md:w-9 max-md:px-0">
            <Link href="/dashboard/payment-links/new" aria-label="ساخت لینک پرداخت">
              <PlusIcon aria-hidden />
              <span className="hidden md:inline">ساخت لینک پرداخت</span>
            </Link>
          </Button>
        </div>
      </header>
      <section aria-labelledby="payment-links-title" className="min-w-0 rounded-xl border border-sidebar-border bg-card p-4">
        <PaymentLinkFilters title={linksTitle} filters={filters} />
        {getLinkBounds(filters).invalid && (
          <p role="alert" className="mb-3 text-xs text-destructive">بازهٔ فیلتر نامعتبر است. <Link className="underline" href="/dashboard/payment-links">پاک کردن فیلترها</Link></p>
        )}
        <div className="overflow-hidden rounded-xl border border-border">
          <PaymentLinkTable links={rows} />
          {rows.length === 0 && (
            <EmptyState className="min-h-58 md:min-h-70">
              <EmptyStateIcon>{hasLinksInView ? <SearchIcon /> : <LinkIcon />}</EmptyStateIcon>
              <EmptyStateTitle>{hasLinksInView ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هیچ لینک پرداختی وجود ندارد"}</EmptyStateTitle>
              <EmptyStateDescription className="max-w-none">
                {hasLinksInView ? "عبارت جستجو یا گزینهٔ فیلتر را تغییر دهید."
                  : "لینک‌های پرداختی که می‌سازید اینجا نمایش داده می‌شوند."}
              </EmptyStateDescription>
            </EmptyState>
          )}
        </div>
        <PaymentLinkPagination filters={filters} count={total} currentPage={currentPage} pageCount={pageCount} />
      </section>
    </div>
  );
}
