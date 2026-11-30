import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { listCustomerOptions } from "@/server/customers";
import { requireDashboardSeller } from "../../session";
import { PaymentLinkForm } from "./payment-link-form";

export const metadata: Metadata = { title: "ساخت لینک پرداخت | پی‌لینک" };

export default async function NewPaymentLink() {
  const seller = await requireDashboardSeller();
  const customers = await listCustomerOptions(seller);

  return (
    <div className="max-w-2xl">
      <Link href="/dashboard/payment-links" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline">
        <ArrowRight size={17} aria-hidden="true" /> لینک‌های پرداخت
      </Link>
      <h1 className="mb-6 text-2xl font-extrabold lg:text-3xl">ساخت لینک پرداخت</h1>
      <PaymentLinkForm customers={customers} defaultHours={seller.defaultExpiryHours} />
    </div>
  );
}
