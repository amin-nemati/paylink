import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon, DownloadIcon } from "@/components/icons";
import { PaylinkLogo } from "@/components/paylink-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { demoFinanceEnabled } from "@/server/demo-finance";
import { getSettlement } from "@/server/settlements";
import { requireDashboardSeller } from "../../session";
import { simulateSettlement } from "../actions";
import { PrintReceiptButton } from "../print-receipt-button";
import { settlementReceiptFields, settlementReceiptTitle } from "../receipt-fields";
import { SettlementDestination } from "../settlement-destination";

export const metadata = { title: "جزئیات تسویه آزمایشی | پی‌لینک" };

export default async function SettlementDetails({ params }: PageProps<"/dashboard/settlements/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const item = await getSettlement(seller, id);
  if (!item) notFound();
  return (
    <div className="grid gap-5">
      <Button asChild size="sm" variant="ghost" color="default" className="justify-self-start px-0 print:hidden">
        <Link href="/dashboard/settlements" aria-label="بازگشت به تسویه‌حساب‌ها"><ArrowRightIcon aria-hidden /> بازگشت</Link>
      </Button>
      <Card className="settlement-receipt mx-auto w-full max-w-lg gap-5 rounded-xl border-input p-4 shadow-none sm:p-6">
        <div className="hidden justify-center print:flex"><PaylinkLogo /></div>
        <h1 className="text-center text-base! font-semibold leading-6">{settlementReceiptTitle}</h1>
        <dl className="grid gap-4 sm:gap-6">
          {settlementReceiptFields(item).map(({ label, value, direction, status }) => (
            <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="min-w-0 text-end text-sm font-medium wrap-anywhere">
                {label === "حساب مقصد" ? <SettlementDestination label={value} /> :
                  status ? <Badge color={status.color} variant="soft">{value}</Badge> : <bdi dir={direction}>{value}</bdi>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="grid grid-cols-2 gap-2 print:hidden">
          <PrintReceiptButton />
          <Button asChild variant="outline" color="default" className="h-11 min-w-0 px-2 shadow-none dark:bg-[#161B22]">
            <a href={`/dashboard/settlements/${item.id}/receipt`} download><DownloadIcon aria-hidden /> ذخیره رسید</a>
          </Button>
        </div>
      </Card>
      {item.state === "failure" && <p className="mx-auto w-full max-w-lg text-sm print:hidden">تسویه آزمایشی تکمیل نشد و مبلغ رزروشده آزاد شد.</p>}
      {item.state === "pending" && demoFinanceEnabled() && (
        <form action={simulateSettlement.bind(null, id)} className="mx-auto flex w-full max-w-lg print:hidden">
          <Button type="submit" name="outcome" value="success" variant="link" size="sm" className="px-0 underline">شبیه‌سازی موفق</Button>
        </form>
      )}
    </div>
  );
}
