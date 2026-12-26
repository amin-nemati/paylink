import { formatTime } from "@/app/ui/format";
import { reportStatuses, type ReportKind, type ReportRow } from "@/server/reports";

const date = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit",
});

export function reportDate(day: string) {
  return date.format(new Date(day));
}

export function reportStatus(kind: ReportKind, status: string) {
  return (reportStatuses[kind] as Record<string, string>)[status] ?? status;
}

export const reportColumns = {
  revenue: ["دوره", "پرداخت موفق", "ناخالص (تومان)", "استرداد (تومان)", "کارمزد (تومان)", "خالص پیش از کارمزد (تومان)"],
  transactions: ["عنوان", "شناسه تلاش", "وضعیت", "مبلغ (تومان)", "زمان شروع"],
  settlements: ["حساب", "شناسه تسویه", "وضعیت", "مبلغ (تومان)", "زمان درخواست", "زمان نتیجه"],
  links: ["عنوان", "شناسه لینک", "وضعیت فعلی", "وصول‌شده (تومان)", "پرداخت موفق", "زمان ساخت", "آخرین فعالیت"],
};

export function reportCells(kind: ReportKind, row: ReportRow): (string | bigint)[] {
  const dateTime = (value: string | null) => value ? formatTime(new Date(value)) : "—";
  const amount = BigInt(row.amount);
  const payments = BigInt(row.payments);
  const status = reportStatus(kind, row.status);
  switch (kind) {
    case "revenue": return [reportDate(row.id), payments, amount + BigInt(row.refunds), BigInt(row.refunds), "—", amount];
    case "transactions": return [row.title, row.id, status, amount, dateTime(row.dated)];
    case "settlements": return [row.title, row.id, status, amount, dateTime(row.dated), dateTime(row.activity)];
    case "links": return [row.title, row.id, status, amount, payments, dateTime(row.dated), dateTime(row.activity)];
  }
}
