import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PaymentSummary } from "@/app/ui/payment-summary";
import { SubmitButton } from "@/app/ui/submit-button";
import { getPublicLink } from "@/server/payment-links";
import { beginPayment } from "../../actions";

export const metadata: Metadata = { title: "پرداخت با پی‌لینک" };

const finalMessages = {
  paid: "این لینک قبلاً پرداخت شده است.",
  expired: "مهلت پرداخت این لینک به پایان رسیده است.",
  cancelled: "فروشنده این لینک را لغو کرده است.",
};

export default async function PublicPaymentPage({ params }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const link = await getPublicLink(token);
  if (!link) notFound();

  return (
    <section className="card gap-5 border border-base-300 bg-base-100 p-5 sm:p-6">
      <h1 className="border-b border-base-300 pb-4 text-lg font-extrabold">پرداخت با لینک</h1>
      <PaymentSummary link={link} />
      {link.status === "pending" && link.checkout_message && (
        <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed">{link.checkout_message}</p>
      )}
      {link.status === "pending" ? (
        <form action={beginPayment.bind(null, token)} className="grid gap-3 border-t border-base-300 pt-4">
          <div className="grid gap-2 text-sm font-semibold">
            <label htmlFor="payment-scenario">سناریوی آزمایشی</label>
            <select id="payment-scenario" className="select w-full border-neutral/65 font-normal" name="scenario" defaultValue="success">
              <option value="success">پرداخت موفق</option>
              <option value="failure">پرداخت ناموفق</option>
              <option value="abandon">پرداخت رهاشده</option>
            </select>
          </div>
          <p className="text-xs leading-relaxed text-neutral">در این پرداخت وجهی دریافت نمی‌شود.</p>
          <SubmitButton className="btn btn-secondary w-full">
            شروع پرداخت آزمایشی <ArrowLeft size={17} aria-hidden="true" />
          </SubmitButton>
        </form>
      ) : (
        <p className="alert alert-info text-sm">{finalMessages[link.status]}</p>
      )}
    </section>
  );
}
