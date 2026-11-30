import Link from "next/link";

export default function CustomerNotFound() {
  return (
    <section className="card gap-4 border border-base-300 bg-base-100 p-6">
      <h1 className="text-xl font-bold">مشتری پیدا نشد.</h1>
      <Link href="/dashboard/customers" className="link link-secondary w-fit">بازگشت به مشتریان</Link>
    </section>
  );
}
