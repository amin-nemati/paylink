import Link from "next/link";
import { notFound } from "next/navigation";
import { formatTime } from "@/app/ui/format";
import { ArrowRightIcon, PaperclipIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toFaDigits } from "@/lib/persian";
import { getTicket, getTicketReference, supportCategories, ticketStatuses } from "@/server/support";
import { PanelForm } from "../../../panel-form";
import { requireDashboardSeller } from "../../../session";
import { updateTicket } from "../../actions";
import { TicketReply } from "./ticket-reply";

const referenceLinks = {
  links: { path: "/dashboard/payment-links", label: "شناسه پرداخت" },
  transactions: { path: "/dashboard/transactions", label: "شناسه تراکنش" },
  settlements: { path: "/dashboard/settlements", label: "شناسه درخواست تسویه حساب" },
  account: null,
} as const;
const statusColors = { open: "info", answered: "success", closed: "destructive" } as const;
const closeWarning = "بستن این تیکت به منزله‌ی پایان گفتگو و اعلام موفقیت پشتیبانی است.";

export default async function TicketPage({ params }: PageProps<"/dashboard/support/tickets/[id]">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const ticket = await getTicket(seller, id);
  if (!ticket) notFound();
  const referenceType = referenceLinks[ticket.category];
  const reference = await getTicketReference(seller, ticket.category, ticket.reference_id);
  const attachmentUrl = `/dashboard/support/tickets/${id}/attachment`;
  const closed = ticket.state === "closed";
  const lastReply = ticket.messages.findLast(message => message.sender === "demo")?.created_at;
  return <div className="grid min-w-0 gap-4">
    <Button asChild size="sm" variant="ghost" className="justify-self-start px-0 has-[>svg]:px-0">
      <Link href="/dashboard/support/tickets"><ArrowRightIcon aria-hidden />بازگشت به تیکت‌ها</Link>
    </Button>
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)]">
      <aside aria-label="جزئیات تیکت" className="grid min-w-0 gap-4 rounded-xl border border-input bg-card p-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1">
        <h1 className="wrap-anywhere font-semibold [&&]:text-lg">{ticket.subject}</h1>
        <dl className="grid gap-4 border-t border-border pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">شماره تیکت</dt><dd>{toFaDigits(ticket.number)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">وضعیت</dt>
            <dd><Badge variant="soft" color={statusColors[ticket.state]}>{ticketStatuses[ticket.state]}</Badge></dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">دسته‌بندی</dt><dd>{supportCategories[ticket.category]}</dd>
          </div>
          {referenceType && <div className="flex items-start justify-between gap-3">
            <dt className="text-muted-foreground">{referenceType.label}</dt>
            <dd className="min-w-0 wrap-anywhere text-end">
              {reference && ticket.reference_id
                ? <Link className="text-primary underline-offset-4 hover:underline"
                  href={`${referenceType.path}/${ticket.reference_id}`}>{toFaDigits(String(reference.display_id))}</Link>
                : ticket.reference_id ? "مورد مرتبط در دسترس نیست." : "موردی انتخاب نشده است."}
            </dd>
          </div>}
          {ticket.category === "account" && <div className="flex items-start justify-between gap-3">
            <dt className="text-muted-foreground">حساب مرتبط</dt>
            <dd><Link className="text-primary underline-offset-4 hover:underline" href="/dashboard/account">حساب کاربری</Link></dd>
          </div>}
          <div className="flex items-start justify-between gap-3">
            <dt className="text-muted-foreground">زمان ایجاد تیکت</dt>
            <dd className="text-end"><time dateTime={ticket.created_at.toISOString()}>{formatTime(ticket.created_at)}</time></dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-muted-foreground">زمان آخرین پاسخ</dt>
            <dd className="text-end">{lastReply
              ? <time dateTime={lastReply.toISOString()}>{formatTime(lastReply)}</time>
              : "هنوز پاسخی ثبت نشده است."}</dd>
          </div>
        </dl>
        <div className="grid gap-2 border-t border-border pt-4">
          {closed ? <Button type="button" size="sm" variant="outline" className="h-10" fullWidth disabled>این تیکت بسته شده است</Button> : <>
            <p className="text-sm text-[#0F172B] dark:text-foreground">{closeWarning}</p>
            <PanelForm compact mobileSheet destructive action={updateTicket.bind(null, id, "close")}
              submit="بستن تیکت" confirm={closeWarning}
              triggerClassName="h-10 w-full border-[#E70042] bg-white shadow-none hover:border-[#E70042] hover:bg-[#F1F5F9] dark:text-[#BE123C]" />
          </>}
        </div>
      </aside>
      <section aria-labelledby="ticket-conversation" className="grid min-w-0 gap-4 rounded-xl border border-input bg-card p-4 lg:col-start-1 lg:row-start-1 sm:p-5">
        <h2 id="ticket-conversation" className="font-semibold">گفت‌وگو با پشتیبانی</h2>
        <div className="grid min-w-0 gap-3">
          {ticket.attachment_name && <a className="flex w-fit max-w-full items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-primary hover:underline"
            href={attachmentUrl}><PaperclipIcon aria-hidden className="size-4 shrink-0" /><span className="wrap-anywhere">پیوست اولیه: {ticket.attachment_name}</span></a>}
          {ticket.messages.length === 0 && !ticket.attachment_name && <p className="py-4 text-sm text-muted-foreground">هنوز پیامی در این گفت‌وگو ثبت نشده است.</p>}
          {ticket.messages.map(message => (
            <Card key={message.id} className={`w-[min(100%,36rem)] gap-2 border-0 p-3 shadow-none sm:w-[86%] ${message.sender === "owner" ? "justify-self-start bg-[#2F62C7] text-white" : "justify-self-end bg-[#F1F5F9] text-[#0F172B]"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{message.sender === "demo" ? "پشتیبانی" : "کاربر"}</span>
                <time className={`text-xs ${message.sender === "demo" ? "text-[#475569]" : ""}`} dateTime={message.created_at.toISOString()}>{formatTime(message.created_at)}</time>
              </div>
              {message.body && <p className="wrap-anywhere whitespace-pre-wrap text-sm">{message.body}</p>}
              {message.attachment_name && <a className={`flex w-fit max-w-full items-center gap-1.5 text-sm underline-offset-4 hover:underline ${message.sender === "demo" ? "text-[#2F62C7]" : ""}`}
                href={`${attachmentUrl}?message=${message.id}`}><PaperclipIcon aria-hidden className="size-4 shrink-0" /><span className="wrap-anywhere">{message.attachment_name}</span></a>}
            </Card>
          ))}
        </div>
        {!closed && <TicketReply id={id} />}
      </section>
    </div>
  </div>;
}
