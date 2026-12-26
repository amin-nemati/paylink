import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { requireDashboardSeller } from "../../session";
import { PaymentLinkForm } from "./payment-link-form";

export const metadata: Metadata = { title: "ساخت لینک پرداخت | پی‌لینک" };

export default async function NewPaymentLink() {
  const seller = await requireDashboardSeller();

  return (
    <div className="flex flex-col gap-3">
      <Button asChild variant="ghost" className="self-start px-0 has-[>svg]:px-0">
        <Link href="/dashboard/payment-links"><ArrowRightIcon className="size-6" aria-hidden /> بازگشت</Link>
      </Button>
      <Card className="mx-auto w-full max-w-[45rem] gap-4 border-0 px-4 py-4 shadow-none sm:px-6">
        <CardTitle asChild><h1 className="text-base!">ساخت لینک پرداخت</h1></CardTitle>
        <PaymentLinkForm defaultHours={seller.defaultExpiryHours} requestId={randomUUID()} />
      </Card>
    </div>
  );
}
