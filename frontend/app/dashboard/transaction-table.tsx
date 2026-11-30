import Link from "next/link";
import { formatInteger, formatTime } from "@/app/ui/format";
import type { SellerAttemptRow } from "@/server/payment-attempts";
import type { AttemptStatus } from "@/server/payment-rules";

export const attemptLabels: Record<AttemptStatus, { label: string; badge: string }> = {
  processing: { label: "در حال پردازش", badge: "badge-info" },
  success: { label: "موفق", badge: "badge-success" },
  failure: { label: "ناموفق", badge: "badge-error" },
  abandoned: { label: "رهاشده", badge: "badge-ghost" },
};

export function AttemptStatusBadge({ status }: { status: AttemptStatus }) {
  const { label, badge } = attemptLabels[status];
  return <span className={`badge badge-sm h-auto min-h-6 py-1 text-center font-medium whitespace-normal ${badge}`}>{label}</span>;
}

export function TransactionTable({ attempts }: { attempts: SellerAttemptRow[] }) {
  return (
    <table className="table table-fixed">
      <thead className="bg-base-200 text-neutral">
        <tr>
          <th scope="col" className="ps-4 sm:ps-6">لینک پرداخت</th>
          <th scope="col" className="w-[27%] px-1 sm:w-[22%] sm:px-3">مبلغ</th>
          <th scope="col" className="hidden w-[24%] sm:table-cell">زمان شروع</th>
          <th scope="col" className="w-[29%] pe-3 ps-1 sm:w-1/5 sm:pe-6 sm:ps-3">وضعیت</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-base-300">
        {attempts.map(attempt => (
          <tr key={attempt.id}>
            <th scope="row" className="py-3 pe-1 ps-4 font-semibold sm:pe-3 sm:ps-6">
              <Link href={`/dashboard/transactions/${attempt.id}`} className="wrap-anywhere text-secondary hover:underline">
                {attempt.title}
              </Link>
              <time dateTime={attempt.created_at.toISOString()} className="mt-1 block text-xs font-normal text-neutral sm:hidden">
                {formatTime(attempt.created_at)}
              </time>
            </th>
            <td className="px-1 sm:px-3">
              <span className="wrap-anywhere font-semibold tabular-nums">{formatInteger(attempt.amount_toman)}</span>{" "}
              <span className="text-xs text-neutral">تومان</span>
            </td>
            <td className="hidden text-sm text-neutral sm:table-cell">
              <time dateTime={attempt.created_at.toISOString()}>{formatTime(attempt.created_at)}</time>
            </td>
            <td className="pe-3 ps-1 sm:pe-6 sm:ps-3"><AttemptStatusBadge status={attempt.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
