import { formatInteger, formatTime } from "@/app/ui/format";
import { settlementStatuses } from "@/server/financial-directory";
import { demoSettlementFee, type getSettlement } from "@/server/settlements";

export const settlementReceiptTitle = "رسید درخواست تسویه";

export function settlementReceiptFields(item: NonNullable<Awaited<ReturnType<typeof getSettlement>>>) {
  return [
    { label: "شناسه درخواست", value: item.id, direction: "ltr" },
    { label: "مبلغ درخواست", value: `${formatInteger(item.amount_toman)} تومان` },
    { label: "کارمزد خدمات آزمایشی", value: `${formatInteger(demoSettlementFee)} تومان` },
    { label: "حساب مقصد", value: item.destination_name },
    { label: "زمان ثبت درخواست", value: formatTime(item.created_at) },
    ...(item.finished_at ? [{ label: "زمان نتیجه", value: formatTime(item.finished_at) }]
      : [{ label: "زمان انجام درخواست", value: "در انتظار شبیه‌سازی" }]),
    { label: "وضعیت", value: settlementStatuses[item.state].label, status: settlementStatuses[item.state] },
  ] satisfies { label: string; value: string; direction?: "ltr"; status?: (typeof settlementStatuses)[keyof typeof settlementStatuses] }[];
}
