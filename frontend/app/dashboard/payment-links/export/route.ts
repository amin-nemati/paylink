import { formatInteger, formatTime } from "@/app/ui/format";
import { linkStatuses } from "@/app/ui/payment-summary";
import { encodeCsv } from "@/server/csv";
import { dashboardDay } from "@/server/dashboard-range";
import { getLinkBounds, readPaymentLinkFilters } from "@/server/payment-link-filters";
import { listPaymentLinks, paymentLinkExportLimit } from "@/server/payment-links";
import { getSeller } from "@/server/seller";

const columns = ["عنوان", "مبلغ (تومان)", "مهلت پرداخت", "وضعیت"];

export async function GET(request: Request) {
  const seller = await getSeller(request.headers);
  if (!seller) return new Response("ابتدا وارد حساب شوید.", { status: 401 });

  const search = new URL(request.url).searchParams;
  const format = search.get("format");
  if (format !== "csv" && format !== "pdf") return new Response("قالب خروجی معتبر نیست.", { status: 400 });
  const filters = readPaymentLinkFilters(Object.fromEntries(search), dashboardDay(new Date()));
  if (getLinkBounds(filters).invalid) return new Response("فیلترهای خروجی معتبر نیستند.", { status: 400 });
  const limit = format === "pdf" ? 1_000 : paymentLinkExportLimit;
  const { rows, total } = await listPaymentLinks(seller, filters, 1, limit);
  if (total > limit) return new Response("تعداد لینک‌ها زیاد است. بازه یا فیلترها را محدود کنید.", { status: 413 });

  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="paylink-payment-links.${format}"`,
  };
  const data = rows.map(row => [row.title, row.amount_toman, formatTime(row.expires_at), linkStatuses[row.status].label] as const);
  if (format === "csv") {
    return new Response(encodeCsv([columns, ...data.map(([title, amount, expires, status]) => [title, BigInt(amount), expires, status])]), {
      headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
    });
  }

  const { renderTablePdf } = await import("../../table-export-pdf");
  const pdf = await renderTablePdf("لینک‌های پرداخت", columns, data.map(([title, amount, expires, status]) => [title, formatInteger(amount), expires, status]));
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
