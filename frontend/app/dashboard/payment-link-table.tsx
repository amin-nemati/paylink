import Link from "next/link";
import { formatInteger, formatTime } from "@/app/ui/format";
import { LinkStatusBadge } from "@/app/ui/payment-summary";
import type { PaymentLinkRow } from "@/server/payment-links";

export function PaymentLinkTable({ links }: { links: PaymentLinkRow[] }) {
  return (
    <table className="table table-fixed">
      <thead className="bg-base-200 text-neutral">
        <tr>
          <th scope="col" className="ps-4 sm:ps-6">عنوان</th>
          <th scope="col" className="w-[28%] px-1 sm:w-[22%] sm:px-3">مبلغ</th>
          <th scope="col" className="hidden w-1/4 sm:table-cell">مهلت پرداخت</th>
          <th scope="col" className="w-[31%] px-1 sm:w-1/5 sm:px-3">وضعیت</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-base-300">
        {links.map(link => (
          <tr key={link.id}>
            <th scope="row" className="py-3 pe-1 ps-4 sm:pe-3 sm:ps-6">
              <Link href={`/dashboard/payment-links/${link.id}`} className="wrap-anywhere font-semibold text-secondary hover:underline">
                {link.title}
              </Link>
              {link.archived_at && <span className="mt-1 block text-xs font-normal text-neutral">بایگانی‌شده</span>}
              <time className="mt-1 block text-xs font-normal text-neutral sm:hidden" dateTime={link.expires_at.toISOString()}>
                {formatTime(link.expires_at)}
              </time>
            </th>
            <td className="px-1 sm:px-3">
              <span className="wrap-anywhere font-medium tabular-nums">{formatInteger(link.amount_toman)}</span>{" "}
              <span className="text-xs text-neutral">تومان</span>
            </td>
            <td className="hidden text-sm sm:table-cell">
              <time dateTime={link.expires_at.toISOString()}>{formatTime(link.expires_at)}</time>
            </td>
            <td className="px-1 sm:px-3"><LinkStatusBadge status={link.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
