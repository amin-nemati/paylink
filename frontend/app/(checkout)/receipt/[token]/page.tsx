import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { CopyValue } from "@/app/ui/copy-value";
import { formatInteger, formatTime } from "@/app/ui/format";
import { getPublicReceipt } from "@/server/payment-attempts";

export const metadata: Metadata = { title: "رسید پرداخت آزمایشی | پی‌لینک" };

export default async function ReceiptPage({ params }: PageProps<"/receipt/[token]">) {
  const { token } = await params;
  const receipt = await getPublicReceipt(token);
  if (!receipt) notFound();

  return (
    <section className="card gap-5 border border-base-300 bg-base-100 p-5 sm:p-6">
      <div className="flex items-center justify-center gap-3 text-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-success text-white dark:bg-green-700">
          <CircleCheck size={23} aria-hidden="true" />
        </span>
        <h1 className="text-xl font-extrabold">پرداخت آزمایشی موفق</h1>
      </div>
      <dl className="grid gap-3 rounded-xl bg-base-200 p-4 text-sm">
        <div><dt className="text-neutral">کسب‌وکار</dt><dd className="mt-1 wrap-anywhere font-semibold">{receipt.display_name}</dd></div>
        <div><dt className="text-neutral">عنوان پرداخت</dt><dd className="mt-1 wrap-anywhere font-semibold">{receipt.title}</dd></div>
        <div><dt className="text-neutral">مبلغ</dt><dd className="mt-1 wrap-anywhere font-semibold">{formatInteger(receipt.amount_toman)} تومان</dd></div>
        <div><dt className="text-neutral">زمان پرداخت</dt><dd className="mt-1"><time dateTime={receipt.finished_at.toISOString()}>{formatTime(receipt.finished_at)}</time></dd></div>
      </dl>
      <CopyValue value={receipt.tracking_code} label="کد رهگیری" button="کپی کد رهگیری"
        inputClassName="border border-base-300 px-3" />
    </section>
  );
}
