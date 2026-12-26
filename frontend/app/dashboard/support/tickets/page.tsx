import Link from "next/link";
import { formatInteger, formatTime } from "@/app/ui/format";
import { ChevronLeftIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, EmptyStateTitle } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toFaDigits, toSearchKey } from "@/lib/persian";
import { normalizeDigits } from "@/server/payment-rules";
import { listTickets, supportCategories, ticketStatuses } from "@/server/support";
import { requireDashboardSeller } from "../../session";
import { SupportBreadcrumb } from "../support-breadcrumb";
import { TicketFilters, TicketPagination } from "./ticket-controls";

const statusLabels = { open: "باز", answered: "پاسخ داده شده", closed: "بسته شده" };
const statusColors = { open: "info", answered: "success", closed: "destructive" } as const;
const columns = [
  ["ردیف", "md:w-[5.5%]"],
  ["شماره تیکت", "md:w-[10.5%]"],
  ["موضوع", ""],
  ["دسته بندی", "md:w-[14%]"],
  ["تاریخ آخرین پیام", "md:w-[14.5%]"],
  ["وضعیت", "md:w-[14.5%]"],
  ["عملیات", "md:w-[5%]"],
] as const;

export default async function TicketsPage({ searchParams }: PageProps<"/dashboard/support/tickets">) {
  const [seller, search] = await Promise.all([requireDashboardSeller(), searchParams]);
  const tickets = await listTickets(seller);
  const read = (key: string) => typeof search[key] === "string" ? search[key].trim().slice(0, 120) : "";
  const q = read("q");
  const status = Object.hasOwn(ticketStatuses, read("category")) ? read("category") : "";
  const category = Object.hasOwn(supportCategories, read("filter")) ? read("filter") : "";
  const sort = ["oldest", "other"].includes(read("sort")) ? read("sort") : "";
  const normalizedQuery = toSearchKey(q);
  const found = tickets.filter(ticket => (
    (!status || ticket.state === status) && (!category || ticket.category === category)
    && toSearchKey(`${ticket.number} ${ticket.subject}`).includes(normalizedQuery)
  ));
  if (sort === "oldest") found.reverse();
  if (sort === "other") found.sort((a, b) => b.last_message.getTime() - a.last_message.getTime());
  const requested = Number(normalizeDigits(read("page")));
  function pagination(size: number) {
    const pages = Math.max(1, Math.ceil(found.length / size));
    const page = Number.isSafeInteger(requested) ? Math.min(pages, Math.max(1, requested)) : 1;
    const offset = (page - 1) * size;
    return { page, pages, offset, end: offset + size };
  }
  const desktop = pagination(10);
  const mobile = pagination(6);
  const visibleRows = found.map((ticket, index) => ({
    ticket, index,
    desktop: index >= desktop.offset && index < desktop.end,
    mobile: index >= mobile.offset && index < mobile.end,
  })).filter(row => row.desktop || row.mobile);
  const query = new URLSearchParams(Object.entries({ q, category: status, filter: category, sort })
    .filter(([, value]) => value)).toString();

  return (
    <div className="grid min-w-0 gap-4 sm:-mx-2 md:-mt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SupportBreadcrumb title="تیکت‌های من" />
        <Button asChild className="shadow-none max-md:size-9 max-md:p-0">
          <Link href="/dashboard/support/tickets/new">
            <PlusIcon aria-hidden /><span className="max-md:sr-only">ثبت تیکت جدید</span>
          </Link>
        </Button>
      </div>
      <section aria-labelledby="tickets-title" className="min-w-0 rounded-xl border border-input bg-card p-4">
        <TicketFilters query={query} categories={supportCategories} statuses={statusLabels}>
          <h1 id="tickets-title" className="font-semibold [&&]:text-lg">تیکت‌های من</h1>
        </TicketFilters>
        <div className="overflow-hidden rounded-xl border border-input">
          <Table aria-label="فهرست تیکت‌ها" className="ticket-list-table" layout="fixed" stackOnMobile>
            <TableHeader className="bg-subtle dark:bg-background"><TableRow>
              {columns.map(([label, sizing], index) => (
                <TableHead key={label} scope="col" align={index === 0 ? "center" : undefined} className={`h-14 whitespace-normal ${sizing}`}>
                  {index === columns.length - 1 ? <span className="sr-only">{label}</span> : label}
                </TableHead>
              ))}
            </TableRow></TableHeader>
            <TableBody>
              {visibleRows.map(({ ticket, index, desktop: onDesktop, mobile: onMobile }) => (
                <TableRow key={ticket.id} className={`border-input hover:bg-transparent ${onDesktop ? "" : "md:hidden"} ${onMobile ? "" : "max-md:hidden!"} ${index === Math.min(desktop.end, found.length) - 1 ? "md:border-b-0" : ""} ${index === Math.min(mobile.end, found.length) - 1 ? "max-md:border-b-0" : ""}`}>
                  <TableCell label="ردیف" className="max-md:hidden! md:h-16" align="center">{formatInteger(String(index + 1))}</TableCell>
                  <TableCell label="شماره تیکت" className="max-md:row-start-2 max-md:font-normal">{toFaDigits(ticket.number)}</TableCell>
                  <TableCell label="" className="wrap-anywhere whitespace-normal max-md:col-span-full max-md:row-start-1 max-md:font-semibold">{ticket.subject}</TableCell>
                  <TableCell label="دسته بندی" className="whitespace-normal max-md:row-start-2">{supportCategories[ticket.category]}</TableCell>
                  <TableCell label="تاریخ آخرین پیام" className="whitespace-normal">{formatTime(ticket.last_message)}</TableCell>
                  <TableCell label="وضعیت">
                    <Badge variant="soft" color={statusColors[ticket.state]}>{statusLabels[ticket.state]}</Badge>
                  </TableCell>
                  <TableCell label="" align="center" className="max-md:col-span-full max-md:justify-self-end">
                    <Link href={`/dashboard/support/tickets/${ticket.id}`} aria-label={`مشاهده تیکت ${toFaDigits(ticket.number)}`}
                      className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
                      <ChevronLeftIcon aria-hidden className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!found.length && <EmptyState className="min-h-44"><EmptyStateTitle>
            {tickets.length ? "تیکتی با این فیلتر پیدا نشد." : "هنوز تیکتی ثبت نشده است."}
          </EmptyStateTitle></EmptyState>}
        </div>
        <div className="md:hidden"><TicketPagination query={query} count={found.length} page={mobile.page} pages={mobile.pages} /></div>
        <div className="max-md:hidden"><TicketPagination query={query} count={found.length} page={desktop.page} pages={desktop.pages} /></div>
      </section>
    </div>
  );
}
