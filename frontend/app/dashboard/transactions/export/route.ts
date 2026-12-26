import { formatInteger, formatTime } from "@/app/ui/format";
import { encodeCsv } from "@/server/csv";
import { dashboardDay } from "@/server/dashboard-range";
import { getSeller } from "@/server/seller";
import { listTransactionReport } from "@/server/transaction-report";
import { readTransactionFilters, transactionBounds } from "@/server/transaction-report-filters";
import { attemptLabels } from "../../transaction-table";

const columns = ["عنوان", "مبلغ (تومان)", "تاریخ پرداخت", "وضعیت"];

export async function GET(request: Request) {
  const seller = await getSeller(request.headers);
  if (!seller) return new Response("ابتدا وارد حساب شوید.", { status: 401 });

  const search = new URL(request.url).searchParams;
  const format = search.get("format");
  if (format !== "csv" && format !== "pdf") return new Response("قالب خروجی معتبر نیست.", { status: 400 });
  const filters = readTransactionFilters({ ...Object.fromEntries(search), page: "1", view: "" });
  const bounds = transactionBounds(filters, dashboardDay(new Date()));
  if (bounds.invalid) return new Response("فیلترهای خروجی معتبر نیستند.", { status: 400 });
  const limit = format === "pdf" ? 1_000 : 10_000;
  const { attempts, total } = await listTransactionReport(seller, filters, bounds, limit);
  if (total > limit) return new Response("تعداد تراکنش‌ها زیاد است. بازه یا فیلترها را محدود کنید.", { status: 413 });

  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="paylink-transactions.${format}"`,
  };
  const data = attempts.map(row => [
    row.title,
    row.amount_toman,
    row.status === "success" && row.finished_at ? formatTime(row.finished_at) : "",
    attemptLabels[row.status].label,
  ] as const);
  if (format === "csv") {
    return new Response(encodeCsv([columns, ...data.map(([title, amount, date, status]) => [title, BigInt(amount), date, status])]), {
      headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
    });
  }

  const { renderTablePdf } = await import("../../table-export-pdf");
  const pdf = await renderTablePdf("تراکنش‌ها", columns, data.map(([title, amount, date, status]) => [title, formatInteger(amount), date, status]));
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
