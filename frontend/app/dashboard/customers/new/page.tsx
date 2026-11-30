import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireDashboardSeller } from "../../session";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "ثبت مشتری | پی‌لینک" };

export default async function NewCustomer() {
  await requireDashboardSeller();

  return (
    <div className="max-w-2xl">
      <Link href="/dashboard/customers" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> مشتریان
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold lg:text-3xl">ثبت مشتری</h1>
      <CustomerForm />
    </div>
  );
}
