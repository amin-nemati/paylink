import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Search } from "lucide-react";
import { listSellerAttempts } from "@/server/payment-attempts";
import type { AttemptStatus } from "@/server/payment-rules";
import { parsePersianDate } from "@/server/transaction-date";
import { requireDashboardSeller } from "../session";
import { attemptLabels, TransactionTable } from "../transaction-table";

export const metadata: Metadata = { title: "تراکنش‌ها | پی‌لینک" };

function DateField({ name, label, value, error }: {
  name: "from" | "to"; label: string; value: string; error?: string;
}) {
  const id = `transaction-${name}`;
  return (
    <div className="grid min-w-0 content-start gap-2 text-sm">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <input id={id} name={name} type="text" dir="ltr" defaultValue={value} placeholder="۱۴۰۵/۰۹/۰۹"
        className={`input w-full text-right ${error ? "input-error border-error-content" : "border-neutral/65"}`}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error date-hint` : "date-hint"} />
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-error-content">{error}</p>}
    </div>
  );
}

export default async function Transactions({ searchParams }: PageProps<"/dashboard/transactions">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const fromValue = typeof search.from === "string" ? search.from : "";
  const toValue = typeof search.to === "string" ? search.to : "";
  const status = typeof search.status === "string" && Object.hasOwn(attemptLabels, search.status)
    ? search.status as AttemptStatus : undefined;
  const from = parsePersianDate(fromValue);
  const to = parsePersianDate(toValue);
  const dateError = "تاریخ شمسی معتبر وارد کنید.";
  const fromError = fromValue.trim() && !from ? dateError : undefined;
  const toError = toValue.trim() && !to ? dateError :
    from && to && from > to ? "تاریخ پایان باید هم‌زمان یا بعد از تاریخ شروع باشد." : undefined;
  const invalid = Boolean(fromError || toError);
  const attempts = invalid ? [] : await listSellerAttempts(seller, { status, from, to });
  const hasFilters = Boolean(status || from || to);
  const filteredEmpty = !invalid && !attempts.length && hasFilters
    && (await listSellerAttempts(seller, { limit: 1 })).length > 0;

  return (
    <>
      <h1 className="mb-6 text-2xl font-extrabold lg:mb-8 lg:text-3xl">تراکنش‌ها</h1>
      <section aria-label="فهرست تراکنش‌ها" className="card overflow-hidden border border-base-300 bg-base-100">
        <form method="get" action="/dashboard/transactions"
          className="grid gap-3 border-b border-base-300 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="grid gap-2 self-start text-sm font-semibold">
            <label htmlFor="transaction-status">وضعیت</label>
            <select id="transaction-status" name="status" defaultValue={status ?? ""}
              className="select w-full border-neutral/65 font-normal">
              <option value="">همهٔ وضعیت‌ها</option>
              {Object.entries(attemptLabels).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <DateField name="from" label="از تاریخ (شمسی)" value={fromValue} error={fromError} />
          <DateField name="to" label="تا تاریخ (شمسی)" value={toValue} error={toError} />
          <button type="submit" className="btn btn-secondary self-start xl:mt-7">
            <Search size={16} aria-hidden="true" /> اعمال فیلتر
          </button>
          <p id="date-hint" className="text-xs leading-relaxed text-neutral sm:col-span-2 xl:col-span-4">
            بازه بر اساس زمان شروع تراکنش به وقت تهران است و روز پایان را هم شامل می‌شود.
          </p>
        </form>
        {attempts.length > 0 && <TransactionTable attempts={attempts} />}
        {!invalid && attempts.length === 0 && (
          <div className="grid justify-items-center gap-3 px-4 py-12 text-center">
            <ListChecks size={24} className="text-neutral" aria-hidden="true" />
            <p className="text-sm text-neutral">
              {filteredEmpty ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هنوز تراکنشی ثبت نشده است."}
            </p>
            {hasFilters && <Link href="/dashboard/transactions" className="link link-secondary text-sm">پاک کردن فیلترها</Link>}
          </div>
        )}
      </section>
    </>
  );
}
