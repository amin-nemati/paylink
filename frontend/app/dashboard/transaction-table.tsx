import { Badge } from "@/components/ui/badge";
import type { TransactionStatus } from "@/server/payment-rules";

export const attemptLabels = {
  success: { label: "موفق", color: "success" },
  failure: { label: "ناموفق", color: "destructive" },
  abandoned: { label: "رهاشده", color: "default" },
} as const satisfies Record<TransactionStatus, { label: string; color: string }>;

export function AttemptStatusBadge({ status }: { status: TransactionStatus }) {
  const { label, color } = attemptLabels[status];
  return <Badge variant="soft" color={color}
    className="h-auto min-h-6 py-1 text-center whitespace-normal">{label}</Badge>;
}
