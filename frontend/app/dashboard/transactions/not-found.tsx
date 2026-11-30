import Link from "next/link";

export default function TransactionNotFound() {
  return (
    <section className="card gap-4 border border-base-300 bg-base-100 p-6">
      <h1 className="text-xl font-bold">تراکنش پیدا نشد.</h1>
      <Link href="/dashboard/transactions" className="link link-secondary w-fit">بازگشت به تراکنش‌ها</Link>
    </section>
  );
}
