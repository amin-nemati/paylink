import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ReceiptText } from "lucide-react";
import { CopyValue } from "@/app/ui/copy-value";
import { formatTime } from "@/app/ui/format";
import { PaymentSummary } from "@/app/ui/payment-summary";
import { Button } from "@/components/ui/button";
import { formatRelativeTime, toFaDigits } from "@/lib/persian";
import { listSellerAttempts } from "@/server/payment-attempts";
import { getLinkPaymentHistory, getSellerLink } from "@/server/payment-links";
import { requireDashboardSeller } from "../../session";
import { RecentTransactions } from "../../recent-transactions";
import { ChangeLinkButton } from "./change-link-button";

export const metadata: Metadata = { title: "جزئیات لینک پرداخت | پی‌لینک" };

export default async function PaymentLinkDetails({ params }: PageProps<"/dashboard/payment-links/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const link = await getSellerLink(seller, id);
  if (!link) notFound();
  const [history, attempts] = await Promise.all([
    getLinkPaymentHistory(seller, id),
    listSellerAttempts(seller, { linkId: id }),
  ]);
  const successful = attempts.find(attempt => attempt.status === "success");

  const path = `/pay/${link.token}`;
  const url = new URL(path, process.env.BETTER_AUTH_URL).href;
  const pending = link.status === "pending";

  return (
    <div className="grid min-w-0 gap-4">
      <Button asChild variant="ghost" className="justify-self-start px-0 has-[>svg]:px-0">
        <Link href="/dashboard/payment-links"><ArrowRight size={19} aria-hidden="true" />بازگشت</Link>
      </Button>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <section aria-labelledby="link-details" className="card min-w-0 gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h1 id="link-details" className="text-lg! font-semibold">جزئیات لینک پرداخت</h1>
              {link.archived_at && <span className="badge badge-ghost">بایگانی‌شده</span>}
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">عنوان لینک</dt><dd className="min-w-0 wrap-anywhere">{link.title}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">شناسه لینک</dt>
                <dd className="tabular-nums">{toFaDigits(link.display_id)}</dd>
              </div>
              {link.reference && <div className="flex flex-wrap justify-between gap-2"><dt className="text-neutral">شناسه مرجع</dt><dd className="wrap-anywhere">{link.reference}</dd></div>}
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">زمان ساخت</dt>
                <dd><time dateTime={link.created_at.toISOString()}>{formatTime(link.created_at)}</time></dd>
              </div>
              {pending && <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">زمان باقی‌مانده</dt><dd>{formatRelativeTime(link.expires_at)}</dd>
              </div>}
              {successful?.finished_at && <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">زمان پرداخت</dt>
                <dd><time dateTime={successful.finished_at.toISOString()}>{formatTime(successful.finished_at)}</time></dd>
              </div>}
              {link.cancelled_at && <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-neutral">زمان لغو</dt>
                <dd><time dateTime={link.cancelled_at.toISOString()}>{formatTime(link.cancelled_at)}</time></dd>
              </div>}
              {link.archived_at && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-neutral">زمان بایگانی</dt>
                  <dd><time dateTime={link.archived_at.toISOString()}>{formatTime(link.archived_at)}</time></dd>
                </div>
              )}
            </dl>
            {link.status === "expired" && <p className="text-sm text-neutral">مهلت این لینک گذشته است و پرداخت تازه پذیرفته نمی‌شود.</p>}
            <CopyValue value={url} label="لینک پرداخت" button="کپی لینک" inline />
            <div className={`flex flex-wrap justify-end gap-2 ${history.receiptToken ? "max-md:grid max-md:grid-cols-2 max-md:[&>button]:col-span-2" : ""}`}>
              {link.archived_at && <ChangeLinkButton id={id} kind="restore" title="بازگردانی از بایگانی"
                description="لینک با همان وضعیت فعلی به فهرست اصلی برمی‌گردد." />}
              {pending && !link.archived_at && <ChangeLinkButton id={id} kind="cancel" title="لغو لینک"
                description="بعد از لغو، پرداخت با این لینک ممکن نیست." />}
              {history.receiptToken && <Button asChild variant="outline" className="h-10 shadow-none dark:bg-[#161B22]">
                <Link href={`/receipt/${history.receiptToken}`}><ReceiptText aria-hidden /> مشاهده رسید</Link>
              </Button>}
              <a href={url} target="_blank" rel="noreferrer" className="btn btn-secondary h-10 shadow-none">مشاهده لینک</a>
            </div>
          </section>

        <section aria-labelledby="link-preview" className="card min-w-0 gap-4 border border-base-300 bg-base-100 p-4 sm:p-6">
          <h2 id="link-preview" className="border-b border-base-300 pb-4 text-lg font-semibold">پیش‌نمایش صفحه پرداخت</h2>
          <PaymentSummary link={{ ...link, display_name: seller.displayName }} preview />
        </section>
      </div>
      <RecentTransactions attempts={attempts} related />
    </div>
  );
}
