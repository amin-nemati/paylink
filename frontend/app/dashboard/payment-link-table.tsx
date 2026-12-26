import Link from "next/link";
import { formatInteger, formatTime } from "@/app/ui/format";
import { linkStatuses } from "@/app/ui/payment-summary";
import { ChevronEndIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toFaDigits } from "@/lib/persian";
import type { PaymentLinkRow } from "@/server/payment-links";

const statusColors = { pending: "warning", paid: "success", cancelled: "destructive" } as const;

export function PaymentLinkTable({ links }: { links: PaymentLinkRow[] }) {
  return (
    <Table aria-label="فهرست لینک‌های پرداخت" className="payment-links-list" stackOnMobile layout="fixed">
      <TableHeader className="bg-subtle dark:bg-background">
        <TableRow>
          <TableHead scope="col" className="h-14 text-sm md:w-20">شناسه</TableHead>
          <TableHead scope="col" className="h-14 text-sm md:w-[32%]">عنوان</TableHead>
          <TableHead scope="col" className="h-14 text-sm md:w-[19%]">مبلغ</TableHead>
          <TableHead scope="col" className="h-14 text-sm md:w-[19%]">مهلت پرداخت</TableHead>
          <TableHead scope="col" className="h-14 text-sm">وضعیت</TableHead>
          <TableHead scope="col" className="w-14"><span className="sr-only">جزئیات</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {links.map(link => {
          const href = `/dashboard/payment-links/${link.id}`;
          const status = link.status === "expired" ? "cancelled" : link.status;
          return (
            <TableRow key={link.id} className="relative hover:bg-transparent last:border-b-0 max-md:gap-y-5!">
              <TableCell label="شناسه" className="tabular-nums">{toFaDigits(link.display_id)}</TableCell>
              <TableCell label="" className="whitespace-normal max-md:col-span-full max-md:row-start-1 max-md:text-base md:h-16">
                <Link href={href} className="block wrap-anywhere font-medium text-foreground max-md:pe-10">
                  {link.title}
                </Link>
              </TableCell>
              <TableCell label="مبلغ" className="wrap-anywhere whitespace-normal tabular-nums max-md:col-start-1 max-md:row-start-2">
                {formatInteger(link.amount_toman)} تومان
              </TableCell>
              <TableCell label="مهلت پرداخت" className="whitespace-normal max-md:col-start-2 max-md:row-start-2">
                <time dateTime={link.expires_at.toISOString()}>{formatTime(link.expires_at)}</time>
              </TableCell>
              <TableCell label="وضعیت" className="max-md:col-start-2 max-md:row-start-3">
                <Badge variant="soft" size="lg" color={statusColors[status]}>{linkStatuses[status].label}</Badge>
              </TableCell>
              <TableCell align="end" label="" className="max-md:absolute! max-md:end-0 max-md:top-2.5">
                <Button asChild size="icon-sm" variant="ghost">
                  <Link href={href} aria-label={`جزئیات ${link.title}`}><ChevronEndIcon aria-hidden /></Link>
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
