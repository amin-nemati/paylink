import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatTime } from "@/app/ui/format";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { getLinkPaymentHistory, getSellerLink } from "@/server/payment-links";
import { requireDashboardSeller } from "../../../session";
import { PaymentLinkForm } from "../../new/payment-link-form";

export const metadata: Metadata = { title: "ویرایش لینک پرداخت | پی‌لینک" };

export default async function EditPaymentLink({ params }: PageProps<"/dashboard/payment-links/[id]/edit">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const [link, history] = await Promise.all([
    getSellerLink(seller, id), getLinkPaymentHistory(seller, id),
  ]);
  if (!link) notFound();
  if (link.status !== "pending" || link.archived_at || link.invoice_id || history.hasAttempts) {
    redirect(`/dashboard/payment-links/${id}`);
  }

  return (
    <div className="flex flex-col gap-3">
      <Button asChild variant="ghost" className="self-start">
        <Link href={`/dashboard/payment-links/${id}`}>بازگشت به جزئیات</Link>
      </Button>
      <Card className="mx-auto w-full max-w-[45rem] gap-4 border-0 px-4 py-4 shadow-none sm:px-6">
        <CardTitle asChild><h1 className="text-base!">ویرایش لینک پرداخت</h1></CardTitle>
        <PaymentLinkForm existing={{
          id, title: link.title, description: link.description ?? "", reference: link.reference ?? "",
          amount: link.amount_toman, expiry: formatTime(link.expires_at),
        }} />
      </Card>
    </div>
  );
}
