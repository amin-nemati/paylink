import { notFound, redirect } from "next/navigation";
import { formatInteger } from "@/app/ui/format";
import { SubmitButton } from "@/app/ui/submit-button";
import { getSandboxPayment, recordSandboxPayment, sandboxPaymentPath } from "@/server/sandbox";

async function simulatePayment(id: string) {
  "use server";
  if (!await recordSandboxPayment(id, null)) notFound();
  redirect(sandboxPaymentPath(id));
}

export default async function SandboxPaymentPage({ params }: PageProps<"/sandbox/pay/[id]">) {
  const { id } = await params;
  const payment = await getSandboxPayment(id);
  if (!payment) notFound();
  return <section className="card gap-4 border border-base-300 bg-base-100 p-5 sm:p-6">
    <h1 className="text-lg font-extrabold">پرداخت در محیط آزمایشی توسعه‌دهندگان</h1>
    <p className="wrap-anywhere text-base font-semibold">{payment.title}</p>
    <p className="text-xl tabular-nums">{formatInteger(payment.amount_toman)} تومان</p>
    <p className="text-sm text-neutral">این پرداخت فقط برای آزمایش یکپارچه‌سازی است و وجهی جابه‌جا نمی‌شود.</p>
    {payment.paid_at ? <p role="status" className="alert alert-success text-sm">پرداخت آزمایشی ثبت شد.</p>
      : <form action={simulatePayment.bind(null, id)}><SubmitButton>ثبت پرداخت آزمایشی</SubmitButton></form>}
  </section>;
}
