import { formatInteger, formatTime } from "@/app/ui/format";
import { encodeCsv } from "@/server/csv";
import { listDirectory } from "@/server/financial-directory";
import { getSeller } from "@/server/seller";
import { readSettlementList, visibleSettlementStatuses } from "@/server/settlement-list-filters";

const columns = ["حساب مقصد", "مبلغ (تومان)", "زمان درخواست", "زمان تکمیل", "وضعیت"];

export async function GET(request: Request) {
  const seller = await getSeller(request.headers);
  if (!seller) return new Response("ابتدا وارد حساب شوید.", { status: 401 });
  const search = new URL(request.url).searchParams;
  const format = search.get("format");
  if (format !== "csv" && format !== "pdf") return new Response("قالب خروجی معتبر نیست.", { status: 400 });
  const { filters, dates, range } = readSettlementList(Object.fromEntries(search));
  if (range.error) return new Response("بازهٔ خروجی معتبر نیست.", { status: 400 });
  const limit = format === "pdf" ? 1_000 : 10_000;
  const { rows, total, invalid } = await listDirectory(seller, "settlements", { ...filters, page: 1 }, dates, limit);
  if (invalid) return new Response("بازهٔ خروجی معتبر نیست.", { status: 400 });
  if (total > limit) return new Response("تعداد تسویه‌ها زیاد است. بازه یا فیلترها را محدود کنید.", { status: 413 });
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="paylink-settlements.${format}"`,
  };
  const data = rows.map(row => [
    row.title, row.amount_toman, row.created_at ? formatTime(row.created_at) : "",
    row.event_at ? formatTime(row.event_at) : "",
    visibleSettlementStatuses[row.status as keyof typeof visibleSettlementStatuses].label,
  ] as const);
  if (format === "csv") {
    return new Response(encodeCsv([columns, ...data.map(([title, amount, ...values]) => [title, BigInt(amount), ...values])]), {
      headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
    });
  }
  const { renderTablePdf } = await import("../../table-export-pdf");
  const pdf = await renderTablePdf("تسویه‌حساب‌ها", columns, data.map(([title, amount, ...values]) => [title, formatInteger(amount), ...values]));
  return new Response(new Uint8Array(pdf), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
