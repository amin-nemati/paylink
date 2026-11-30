import Link from "next/link";

export default function LinkNotFound() {
  return (
    <section className="card gap-4 border border-base-300 bg-base-100 p-6">
      <h1 className="text-xl font-bold">لینک پرداخت پیدا نشد.</h1>
      <Link href="/dashboard/payment-links" className="link link-secondary w-fit">بازگشت به لینک‌های پرداخت</Link>
    </section>
  );
}
