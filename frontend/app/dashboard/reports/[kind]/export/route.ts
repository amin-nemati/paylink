import ExcelJS from "exceljs";
import { encodeCsv } from "@/server/csv";
import { getSeller } from "@/server/seller";
import { listReport, reportExportLimit, reportFilters, reportLabels, type ReportKind } from "@/server/reports";
import { reportCells, reportColumns } from "../../report-display";

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const seller = await getSeller(request.headers);
  if (!seller) return new Response("ابتدا وارد حساب شوید.", { status: 401 });
  const { kind: name } = await params;
  if (!Object.hasOwn(reportLabels, name)) return new Response(null, { status: 404 });
  const kind = name as ReportKind;
  const search = new URL(request.url).searchParams;
  const format = search.get("format");
  if (format !== "csv" && format !== "xlsx") return new Response("قالب خروجی معتبر نیست.", { status: 400 });
  const filters = reportFilters(kind, Object.fromEntries(search));
  if (filters.range.error || filters.bounds.invalid) return new Response("فیلترهای گزارش معتبر نیستند.", { status: 400 });
  const { rows, total } = await listReport(seller, kind, filters, "export");
  if (total > reportExportLimit) return new Response("تعداد نتایج بیش از ۱۰٬۰۰۰ است. بازه یا فیلتر را محدود کنید.", { status: 413 });

  const data = [reportColumns[kind], ...rows.map(row => reportCells(kind, row))];
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="paylink-${kind}.${format}"`,
  };
  if (format === "csv") {
    return new Response(encodeCsv(data), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  }
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(reportLabels[kind], { views: [{ rightToLeft: true }] });
  sheet.addRows(data.map(row => row.map(value => typeof value === "bigint"
    ? (value >= -BigInt(999_999_999_999_999) && value <= BigInt(999_999_999_999_999) ? Number(value) : String(value))
    : value)));
  sheet.getRow(1).font = { bold: true };
  const file = await workbook.xlsx.writeBuffer();
  return new Response(new Uint8Array(file), { headers: {
    ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  } });
}


