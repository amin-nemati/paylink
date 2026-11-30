import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatInteger } from "@/app/ui/format";
import { SubmitButton } from "@/app/ui/submit-button";
import { getPublicAttempt } from "@/server/payment-attempts";
import { getPublicLink } from "@/server/payment-links";
import { finishPayment } from "../../../../actions";

export const metadata: Metadata = { title: "نتیجهٔ پرداخت آزمایشی | پی‌لینک" };

export default async function PaymentAttemptPage({ params }: PageProps<"/pay/[token]/attempt/[attemptToken]">) {
  const { token, attemptToken } = await params;
  const [attempt, link] = await Promise.all([getPublicAttempt(token, attemptToken), getPublicLink(token)]);
  if (!attempt || !link) notFound();
  if (attempt.receipt_token) redirect(`/receipt/${attempt.receipt_token}`);
  const canContinue = attempt.status === "processing" && link.status === "pending";

  return (
    <section className="card gap-4 border border-base-300 bg-base-100 p-5 sm:p-6">
      <h1 className="text-xl font-extrabold">{canContinue ? "درگاه پرداخت آزمایشی" : "نتیجهٔ پرداخت آزمایشی"}</h1>
      <div className="rounded-xl bg-base-200 p-4">
        <p className="wrap-anywhere text-sm text-neutral">{link.display_name}</p>
        <p className="mt-1 wrap-anywhere font-semibold">{link.title}</p>
        <p className="mt-2 wrap-anywhere text-lg font-extrabold">{formatInteger(link.amount_toman)} تومان</p>
      </div>
      {canContinue ? (
        <form action={finishPayment.bind(null, token, attemptToken)} className="grid gap-3">
          <SubmitButton className="btn btn-secondary w-full">
            {attempt.scenario === "abandon" ? "رها کردن پرداخت" : "ثبت نتیجهٔ آزمایشی"}
          </SubmitButton>
        </form>
      ) : (
        <p role="status" className={`alert text-sm ${attempt.status === "failure" ? "alert-error" : "alert-info"}`}>
          {attempt.status === "failure" ? "پرداخت آزمایشی ناموفق بود." :
            attempt.status === "abandoned" ? "این تلاش رها شده است." : "امکان ادامهٔ این تلاش وجود ندارد."}
        </p>
      )}
      <Link href={`/pay/${token}`} prefetch={false} className="link link-secondary w-fit text-sm">
        بازگشت به لینک پرداخت
      </Link>
    </section>
  );
}
