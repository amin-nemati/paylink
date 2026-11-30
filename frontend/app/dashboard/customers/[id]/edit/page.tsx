import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getCustomer } from "@/server/customers";
import { requireDashboardSeller } from "../../../session";
import { CustomerForm } from "../../customer-form";

export const metadata: Metadata = { title: "ویرایش مشتری | پی‌لینک" };

export default async function EditCustomer({ params }: PageProps<"/dashboard/customers/[id]/edit">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const customer = await getCustomer(seller, id);
  if (!customer) notFound();

  return (
    <div className="max-w-2xl">
      <Link href={`/dashboard/customers/${id}`} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> بازگشت به مشتری
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold lg:text-3xl">ویرایش مشتری</h1>
      <CustomerForm customer={customer} />
    </div>
  );
}
