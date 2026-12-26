import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ReceiptText } from "lucide-react";
import { CopyValue } from "@/app/ui/copy-value";
import { formatInteger, formatTime } from "@/app/ui/format";
import { Card } from "@/components/ui/card";
import { Timeline, TimelineContent, TimelineIndicator, TimelineItem, TimelineTime, TimelineTitle } from "@/components/ui/timeline";
import { getSellerAttempt } from "@/server/payment-attempts";
import { demoRefundsEnabled, listPaymentRefunds, refundedAmount } from "@/server/payment-refunds";
import { transactionReturnUrl } from "@/server/transaction-report-filters";
import { requireDashboardSeller } from "../../session";
import { attemptLabels, AttemptStatusBadge } from "../../transaction-table";
import { RefundForm } from "../refund-form";

export const metadata: Metadata = { title: "جزئیات تراکنش | پی‌لینک" };

export default async function TransactionDetails({ params, searchParams }: PageProps<"/dashboard/transactions/[id]">) {
  const [seller, { id }, search] = await Promise.all([requireDashboardSeller(), params, searchParams]);
  const [attempt, refunds] = await Promise.all([getSellerAttempt(seller, id), listPaymentRefunds(seller, id)]);
  if (!attempt) notFound();
  const returnUrl = transactionReturnUrl(search.return);
  const refunded = refundedAmount(refunds);
  const remaining = BigInt(attempt.amount_toman) - refunded;
  const canRefund = demoRefundsEnabled();

  return (
    <div className="max-w-3xl">
      <Link href={returnUrl} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> {returnUrl.includes("view=refunds") ? "بازگشت به استردادها" : "بازگشت به تراکنش‌ها"}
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
          {attempt.reference && <div>
            <dt className="text-neutral">شناسه مرجع لینک</dt>
            <dd className="mt-1 wrap-anywhere">{attempt.reference}</dd>
          </div>}
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-neutral">شناسه تلاش</dt>
            <dd className="mt-1"><bdi dir="ltr" className="wrap-anywhere">{attempt.id}</bdi></dd>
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
        {attempt.status === "failure" && <p className="text-sm text-neutral">پرداخت آزمایشی ناموفق بود. وضعیت لینک مرتبط را بررسی کنید.</p>}
      </section>
      {attempt.tracking_code && attempt.receipt_token && (
        <section aria-label="رسید پرداخت" className="card mt-4 gap-3 border border-base-300 bg-base-100 p-4 sm:p-6">
          <CopyValue value={attempt.tracking_code} label="کد رهگیری" button="کپی کد رهگیری" />
          <Link href={`/receipt/${attempt.receipt_token}`} className="btn btn-outline w-fit">
            <ReceiptText size={16} aria-hidden="true" /> مشاهده رسید
          </Link>
        </section>
      )}
      <Card role="region" aria-labelledby="transaction-history-title" className="mt-4 gap-3 border-border p-4 shadow-none sm:p-6">
        <h2 id="transaction-history-title" className="font-semibold">تاریخچه تراکنش</h2>
        <Timeline>
          <TimelineItem>
            <TimelineIndicator />
            <TimelineContent>
              <TimelineTitle>آغاز تلاش پرداخت</TimelineTitle>
              <TimelineTime dateTime={attempt.created_at.toISOString()}>{formatTime(attempt.created_at)}</TimelineTime>
            </TimelineContent>
          </TimelineItem>
          {attempt.finished_at && <TimelineItem>
            <TimelineIndicator />
            <TimelineContent>
              <TimelineTitle>{attemptLabels[attempt.status].label}</TimelineTitle>
              <TimelineTime dateTime={attempt.finished_at.toISOString()}>{formatTime(attempt.finished_at)}</TimelineTime>
            </TimelineContent>
          </TimelineItem>}
        </Timeline>
      </Card>
      {attempt.status === "success" && (
        <Card role="region" aria-labelledby="transaction-refunds-title" className="mt-4 gap-3 border-border p-4 shadow-none sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="transaction-refunds-title" className="font-semibold">استرداد آزمایشی</h2>
            {canRefund && remaining > BigInt(0) && <RefundForm attemptId={id} requestId={randomUUID()} remaining={String(remaining)} />}
          </div>
          <p className="text-sm text-muted-foreground">استرداد موفق: {formatInteger(String(refunded))} تومان
            <span aria-hidden> · </span>
            مانده قابل استرداد: {formatInteger(String(remaining))} تومان</p>
          {!canRefund && <p className="text-sm text-muted-foreground">استرداد آزمایشی فقط در محیط محلی در دسترس است.</p>}
          {refunds.length === 0 ? <p className="text-sm text-muted-foreground">هنوز استردادی برای این تراکنش ثبت نشده است.</p> : (
            <Timeline>
              {refunds.map(refund => (
                <TimelineItem key={refund.id}>
                  <TimelineIndicator />
                  <TimelineContent>
                    <TimelineTitle>استرداد آزمایشی {attemptLabels[refund.state].label} · {formatInteger(refund.amount_toman)} تومان</TimelineTitle>
                    <TimelineTime dateTime={refund.created_at.toISOString()}>{formatTime(refund.created_at)}</TimelineTime>
                    <p className="text-xs text-muted-foreground">شناسه استرداد <bdi dir="ltr" className="wrap-anywhere">{refund.id}</bdi></p>
                  </TimelineContent>
                </TimelineItem>
              ))}
            </Timeline>
          )}
        </Card>
      )}
    </div>
  );
}
