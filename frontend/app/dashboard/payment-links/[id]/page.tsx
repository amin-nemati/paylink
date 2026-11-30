import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, ReceiptText } from "lucide-react";
import { CopyValue } from "@/app/ui/copy-value";
import { formatTime } from "@/app/ui/format";
import { LinkStatusBadge, PaymentSummary } from "@/app/ui/payment-summary";
import { getCustomer } from "@/server/customers";
import { getLinkPaymentHistory, getSellerLink } from "@/server/payment-links";
import { requireDashboardSeller } from "../../session";
import { ChangeLinkButton } from "./change-link-button";

export const metadata: Metadata = { title: "جزئیات لینک پرداخت | پی‌لینک" };

export default async function PaymentLinkDetails({ params }: PageProps<"/dashboard/payment-links/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const link = await getSellerLink(seller, id);
  if (!link) notFound();
  const [history, customer] = await Promise.all([
    getLinkPaymentHistory(seller, id),
    link.customer_id ? getCustomer(seller, link.customer_id) : null,
  ]);

  const path = `/pay/${link.token}`;
  const url = new URL(path, process.env.BETTER_AUTH_URL).href;
  const pending = link.status === "pending";

  return (
    <>
      <Link href="/dashboard/payment-links" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> لینک‌های پرداخت
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="max-w-full wrap-anywhere text-2xl font-extrabold lg:text-3xl">{link.title}</h1>
        <LinkStatusBadge status={link.status} />
        {link.archived_at && <span className="badge badge-ghost">بایگانی‌شده</span>}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="grid min-w-0 gap-4">
          <section aria-labelledby="link-share" className="card gap-3 border border-base-300 bg-base-100 p-4 sm:p-6">
            <h2 id="link-share" className="text-lg font-bold">اشتراک‌گذاری</h2>
            <CopyValue value={url} label="آدرس عمومی" button="کپی لینک" />
            <div className="flex flex-wrap gap-2">
              <a href={url} target="_blank" rel="noreferrer" className="btn btn-outline">
                <ExternalLink size={16} aria-hidden="true" /> باز کردن صفحهٔ پرداخت
              </a>
              {history.receiptToken && (
                <Link className="btn btn-outline" href={`/receipt/${history.receiptToken}`}>
                  <ReceiptText size={16} aria-hidden="true" /> مشاهدهٔ رسید
                </Link>
              )}
            </div>
          </section>

          <section aria-label="اطلاعات لینک" className="card gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
            <dl className="space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">زمان ساخت</dt>
                <dd><time dateTime={link.created_at.toISOString()}>{formatTime(link.created_at)}</time></dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">مشتری مرتبط</dt>
                <dd className="wrap-anywhere">
                  {customer
                    ? <Link href={`/dashboard/customers/${customer.id}`} className="link link-secondary">{customer.name}</Link>
                    : "بدون مشتری"}
                </dd>
              </div>
              {link.archived_at && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-neutral">زمان بایگانی</dt>
                  <dd><time dateTime={link.archived_at.toISOString()}>{formatTime(link.archived_at)}</time></dd>
                </div>
              )}
            </dl>
            {!link.archived_at && (
              <div className="grid gap-3 border-t border-base-300 pt-4">
                <div className="flex flex-wrap gap-2">
                  {pending && <ChangeLinkButton id={id} kind="cancel" title="لغو لینک"
                    description="بعد از لغو، مشتری نمی‌تواند با این لینک پرداخت کند." />}
                  {pending && history.hasAttempts ? (
                    <button type="button" className="btn btn-outline disabled:text-neutral" disabled>بایگانی لینک</button>
                  ) : (
                    <ChangeLinkButton id={id} kind="archive" title="بایگانی لینک" description={pending
                      ? "لینک لغو می‌شود و از فهرست اصلی به بایگانی می‌رود."
                      : "لینک به بایگانی می‌رود و جزئیات و رسید آن در دسترس می‌مانند."} />
                  )}
                </div>
                {pending && history.hasAttempts && <p className="text-sm text-neutral">تلاشی ثبت شده است. برای بایگانی ابتدا لینک را لغو کنید.</p>}
              </div>
            )}
          </section>
        </div>

        <section aria-labelledby="link-preview" className="card min-w-0 gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-4">
            <h2 id="link-preview" className="text-lg font-bold">پیش‌نمایش مشتری</h2>
            <span className="badge badge-info">پرداخت آزمایشی</span>
          </div>
          <PaymentSummary link={{ ...link, display_name: seller.displayName }} />
        </section>
      </div>
    </>
  );
}
