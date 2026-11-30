import type { LinkStatus } from "@/server/payment-rules";
import { formatInteger, formatTime } from "./format";

export const linkStatuses: Record<LinkStatus, { label: string; badge: string }> = {
  pending: { label: "در انتظار پرداخت", badge: "badge-warning" },
  paid: { label: "پرداخت‌شده", badge: "badge-success" },
  expired: { label: "منقضی‌شده", badge: "badge-neutral" },
  cancelled: { label: "لغوشده", badge: "badge-error" },
};

export function LinkStatusBadge({ status }: { status: LinkStatus }) {
  const { label, badge } = linkStatuses[status];
  return <span className={`badge badge-sm h-auto min-h-6 py-1 font-medium ${badge}`}>{label}</span>;
}

export function PaymentSummary({ link }: {
  link: {
    display_name: string;
    title: string;
    description: string | null;
    amount_toman: string;
    expires_at: Date;
    status: LinkStatus;
  };
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="wrap-anywhere text-sm font-medium text-neutral">{link.display_name}</p>
        <p className="mt-1 wrap-anywhere text-xl leading-relaxed font-bold">{link.title}</p>
      </div>
      {link.description && <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-loose">{link.description}</p>}
      <div className="rounded-xl bg-base-200 p-4">
        <div className="text-sm text-neutral">مبلغ پرداخت</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <strong className="min-w-0 wrap-anywhere text-3xl tabular-nums">{formatInteger(link.amount_toman)}</strong>
          <span className="text-sm">تومان</span>
        </div>
      </div>
      <dl className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-neutral">مهلت پرداخت</dt>
          <dd><time dateTime={link.expires_at.toISOString()}>{formatTime(link.expires_at)}</time></dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-neutral">وضعیت</dt>
          <dd><LinkStatusBadge status={link.status} /></dd>
        </div>
      </dl>
    </div>
  );
}
