import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ReceiptText } from "lucide-react";
import { CopyValue } from "@/app/ui/copy-value";
import { formatInteger, formatTime } from "@/app/ui/format";
import { getSellerAttempt } from "@/server/payment-attempts";
import { requireDashboardSeller } from "../../session";
import { AttemptStatusBadge } from "../../transaction-table";

export const metadata: Metadata = { title: "جزئیات تراکنش | پی‌لینک" };

export default async function TransactionDetails({ params }: PageProps<"/dashboard/transactions/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const attempt = await getSellerAttempt(seller, id);
  if (!attempt) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/transactions" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> تراکنش‌ها
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold lg:text-3xl">جزئیات تراکنش</h1>
        <AttemptStatusBadge status={attempt.status} />
      </div>
      <section aria-label="اطلاعات تلاش پرداخت" className="card gap-5 border border-base-300 bg-base-100 p-4 sm:p-6">
        <div className="rounded-xl bg-base-200 p-4">
          <p className="text-sm text-neutral">مبلغ تراکنش</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-2">
            <strong className="min-w-0 wrap-anywhere text-3xl tabular-nums">{formatInteger(attempt.amount_toman)}</strong>
            <span className="text-sm">تومان</span>
          </p>
        </div>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-neutral">زمان شروع</dt>
            <dd className="mt-1"><time dateTime={attempt.created_at.toISOString()}>{formatTime(attempt.created_at)}</time></dd>
          </div>
          {attempt.finished_at && (
            <div>
              <dt className="text-neutral">زمان پایان</dt>
              <dd className="mt-1"><time dateTime={attempt.finished_at.toISOString()}>{formatTime(attempt.finished_at)}</time></dd>
            </div>
          )}
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-neutral">شناسهٔ تلاش</dt>
            <dd className="mt-1"><bdi dir="ltr" className="wrap-anywhere font-mono">{attempt.id}</bdi></dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-neutral">لینک پرداخت مرتبط</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              <Link href={`/dashboard/payment-links/${attempt.link_id}`} className="link link-secondary min-w-0 wrap-anywhere font-medium">
                {attempt.title}
              </Link>
              {attempt.link_archived_at && <span className="badge badge-ghost badge-sm">بایگانی‌شده</span>}
            </dd>
          </div>
        </dl>
      </section>
      {attempt.tracking_code && attempt.receipt_token && (
        <section aria-label="رسید پرداخت" className="card mt-4 gap-3 border border-base-300 bg-base-100 p-4 sm:p-6">
          <CopyValue value={attempt.tracking_code} label="کد رهگیری" button="کپی کد رهگیری" />
          <Link href={`/receipt/${attempt.receipt_token}`} className="btn btn-outline w-fit">
            <ReceiptText size={16} aria-hidden="true" /> مشاهدهٔ رسید
          </Link>
        </section>
      )}
    </div>
  );
}
