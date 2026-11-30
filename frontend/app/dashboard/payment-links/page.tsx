import type { Metadata } from "next";
import Link from "next/link";
import { Link2, Plus, Search } from "lucide-react";
import { linkStatuses } from "@/app/ui/payment-summary";
import { listPaymentLinks, type LinkFilters } from "@/server/payment-links";
import { PaymentLinkTable } from "../payment-link-table";
import { requireDashboardSeller } from "../session";

export const metadata: Metadata = { title: "لینک‌های پرداخت | پی‌لینک" };

export default async function PaymentLinks({ searchParams }: PageProps<"/dashboard/payment-links">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const status = typeof search.status === "string" ? search.status : "";
  const filters: LinkFilters = {
    q: typeof search.q === "string" ? search.q.trim() : "",
    status: Object.hasOwn(linkStatuses, status) ? status as LinkFilters["status"] : "",
    archive: search.archive === "all" || search.archive === "archived" ? search.archive : "current",
  };
  const { rows, hasLinks } = await listPaymentLinks(seller, filters);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 lg:mb-8">
        <h1 className="text-2xl font-extrabold lg:text-3xl">لینک‌های پرداخت</h1>
        <Link href="/dashboard/payment-links/new" className="btn btn-secondary">
          <Plus size={18} aria-hidden="true" /> ساخت لینک پرداخت
        </Link>
      </div>
      <section aria-label="فهرست لینک‌های پرداخت" className="card overflow-hidden border border-base-300 bg-base-100">
        <form action="/dashboard/payment-links" method="get"
          className="grid gap-3 border-b border-base-300 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
          <div className="grid min-w-0 gap-2 text-sm font-semibold">
            <label htmlFor="link-search">جست‌وجوی عنوان</label>
            <input id="link-search" type="search" name="q" defaultValue={filters.q} className="input w-full border-neutral/65 font-normal" />
          </div>
          <div className="grid gap-2 text-sm font-semibold">
            <label htmlFor="link-status">وضعیت</label>
            <select id="link-status" name="status" defaultValue={filters.status} className="select w-full border-neutral/65 font-normal">
              <option value="">همهٔ وضعیت‌ها</option>
              {Object.entries(linkStatuses).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="grid gap-2 text-sm font-semibold">
            <label htmlFor="link-archive">بایگانی</label>
            <select id="link-archive" name="archive" defaultValue={filters.archive} className="select w-full border-neutral/65 font-normal">
              <option value="current">در فهرست</option>
              <option value="archived">بایگانی‌شده</option>
              <option value="all">همهٔ لینک‌ها</option>
            </select>
          </div>
          <button type="submit" className="btn btn-secondary self-end">
            <Search size={16} aria-hidden="true" /> اعمال فیلتر
          </button>
        </form>
        {rows.length ? (
          <PaymentLinkTable links={rows} />
        ) : (
          <div className="grid justify-items-center gap-3 px-4 py-12 text-center">
            <Link2 size={24} className="text-neutral" aria-hidden="true" />
            <p className="text-sm text-neutral">
              {hasLinks ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هنوز لینک پرداختی وجود ندارد."}
            </p>
            {hasLinks && <Link className="link link-secondary text-sm" href="/dashboard/payment-links">پاک کردن فیلترها</Link>}
          </div>
        )}
      </section>
    </>
  );
}
