import type { LinkStatus } from "@/server/payment-rules";
import { formatInteger, formatTime } from "./format";

export const linkStatuses: Record<LinkStatus, { label: string; badge: string }> = {
  pending: { label: "در انتظار پرداخت", badge: "badge-warning" },
  paid: { label: "پرداخت‌شده", badge: "badge-success" },
  expired: { label: "منقضی‌شده", badge: "badge-neutral" },
  cancelled: { label: "لغوشده", badge: "badge-error" },
};

export function LinkStatusBadge({ status, preview = false }: { status: LinkStatus; preview?: boolean }) {
  const { label, badge } = linkStatuses[status];
  return <span className={`badge badge-sm h-auto min-h-6 px-2 py-1 font-medium ${badge} ${status === "paid" ? "not-dark:bg-[#CDEDD8]" : ""} ${status === "paid" && preview ? "dark:bg-[#1F2A23] dark:text-[#1C8546]" : ""}`}>{label}</span>;
}

export function PaymentSummary({ link, preview = false }: {
  preview?: boolean;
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
        <p className={`mt-1 wrap-anywhere leading-relaxed font-bold ${preview ? "text-lg" : "text-xl"}`}>{link.title}</p>
      </div>
      {link.description && link.description.trim() !== "داده آزمایشی پنل" &&
        <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-loose">{link.description}</p>}
      <div className="rounded-xl bg-base-200 p-4">
        <div className="text-sm text-neutral">{preview ? "مبلغ قابل پرداخت" : "مبلغ پرداخت"}</div>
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
          <dd><LinkStatusBadge status={link.status} preview={preview} /></dd>
        </div>
      </dl>
    </div>
  );
}
