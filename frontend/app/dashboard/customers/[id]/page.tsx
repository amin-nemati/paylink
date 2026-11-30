import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Link2, Pencil } from "lucide-react";
import { getCustomer } from "@/server/customers";
import { listPaymentLinks } from "@/server/payment-links";
import { PaymentLinkTable } from "../../payment-link-table";
import { requireDashboardSeller } from "../../session";

export const metadata: Metadata = { title: "جزئیات مشتری | پی‌لینک" };

export default async function CustomerDetails({ params }: PageProps<"/dashboard/customers/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const customer = await getCustomer(seller, id);
  if (!customer) notFound();
  const { rows } = await listPaymentLinks(seller, { q: "", status: "", archive: "all", customerId: customer.id });

  return (
    <>
      <Link href="/dashboard/customers" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> مشتریان
      </Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 wrap-anywhere text-2xl font-extrabold lg:text-3xl">{customer.name}</h1>
        <Link href={`/dashboard/customers/${id}/edit`} className="btn btn-secondary">
          <Pencil size={17} aria-hidden="true" /> ویرایش مشتری
        </Link>
      </div>

      <section aria-label="اطلاعات مشتری" className="card mb-5 border border-base-300 bg-base-100 p-4 sm:p-6">
        <dl className="text-sm">
          <dt className="text-neutral">اطلاعات تماس</dt>
          <dd className="mt-1"><bdi className="wrap-anywhere font-medium">{customer.contact ?? "ثبت نشده"}</bdi></dd>
        </dl>
      </section>

      <section aria-labelledby="customer-history" className="card overflow-hidden border border-base-300 bg-base-100">
        <div className="flex items-center gap-2.5 px-4 py-4 sm:px-6">
          <Link2 size={21} className="text-secondary" aria-hidden="true" />
          <h2 id="customer-history" className="text-lg font-bold">سابقهٔ لینک‌های پرداخت</h2>
        </div>
        {rows.length ? <PaymentLinkTable links={rows} /> : (
          <p className="border-t border-base-300 px-4 py-10 text-center text-sm text-neutral">
            هنوز لینک پرداختی برای این مشتری ثبت نشده است.
          </p>
        )}
      </section>
    </>
  );
}
