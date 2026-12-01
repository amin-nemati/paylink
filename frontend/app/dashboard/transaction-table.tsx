import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInteger, formatTime } from "@/app/ui/format";
import type { SellerAttemptRow } from "@/server/payment-attempts";
import type { AttemptStatus } from "@/server/payment-rules";

export const attemptLabels = {
  processing: { label: "در حال پردازش", color: "info" },
  success: { label: "موفق", color: "success" },
  failure: { label: "ناموفق", color: "destructive" },
  abandoned: { label: "رهاشده", color: "default" },
} as const satisfies Record<AttemptStatus, { label: string; color: string }>;

export function AttemptStatusBadge({ status }: { status: AttemptStatus }) {
  const { label, color } = attemptLabels[status];
  return <Badge variant="soft" color={color} className="h-auto min-h-6 py-1 text-center whitespace-normal">{label}</Badge>;
}

export function TransactionTable({ attempts }: { attempts: SellerAttemptRow[] }) {
  return (
    <Table layout="fixed">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">لینک پرداخت</TableHead>
          <TableHead scope="col" className="w-[27%] px-1 sm:w-[22%] sm:px-3">مبلغ</TableHead>
          <TableHead scope="col" className="hidden w-1/4 sm:table-cell">زمان شروع</TableHead>
          <TableHead scope="col" className="w-[29%] ps-1 sm:w-1/5 sm:ps-3">وضعیت</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {attempts.map(attempt => (
          <TableRow key={attempt.id}>
            <th scope="row" className="py-3 pe-1 ps-4 text-start font-semibold sm:pe-3">
              <Link href={`/dashboard/transactions/${attempt.id}`} className="wrap-anywhere text-brand-700 hover:underline">
                {attempt.title}
              </Link>
              <time dateTime={attempt.created_at.toISOString()} className="mt-1 block text-xs font-normal text-muted-foreground sm:hidden">
                {formatTime(attempt.created_at)}
              </time>
            </th>
            <TableCell className="px-1 whitespace-normal sm:px-3">
              <span className="wrap-anywhere font-semibold tabular-nums">{formatInteger(attempt.amount_toman)}</span>{" "}
              <span className="text-xs text-muted-foreground">تومان</span>
            </TableCell>
            <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
              <time dateTime={attempt.created_at.toISOString()}>{formatTime(attempt.created_at)}</time>
            </TableCell>
            <TableCell className="ps-1 sm:ps-3"><AttemptStatusBadge status={attempt.status} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
