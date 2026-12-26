import Link from "next/link";
import { formatTime } from "@/app/ui/format";
import { TrashIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState, EmptyStateTitle } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { findBankByName } from "@/lib/bank-directory";
import { bankStatuses, listBankAccounts } from "@/server/bank-accounts";
import { dashboardDay } from "@/server/dashboard-range";
import { demoFinanceEnabled } from "@/server/demo-finance";
import { normalizeDigits } from "@/server/payment-rules";
import type { Seller } from "@/server/seller";
import { parsePersianDate } from "@/server/transaction-date";
import { AddBankAccount, BankFilters, BankLogo, BankPagination } from "./bank-controls";
import { SettingsForm } from "./settings-form";

export async function BankSettings({ seller, search }: { seller: Seller; search: Record<string, string | string[] | undefined> }) {
  const accounts = (await listBankAccounts(seller)).map(account => ({
    ...account, state: account.state === "verified" ? "verified" as const : "pending" as const,
  }));
  const read = (key: string) => typeof search[key] === "string" ? search[key].trim().slice(0, 100) : "";
  const q = read("q");
  const category = Object.hasOwn(bankStatuses, read("category")) ? read("category") : "";
  const sort = read("sort") === "oldest" ? "oldest" : "";
  const from = parsePersianDate(read("from"));
  const to = parsePersianDate(read("to"));
  const invalid = (read("from") && !from) || (read("to") && !to) || (from && to && from > to);
  const normalize = (text: string) => normalizeDigits(text).replaceAll("ي", "ی").replaceAll("ك", "ک");
  const selected = invalid ? [] : accounts.filter(account => {
    const date = dashboardDay(account.created_at);
    return normalize(`${account.name} ${account.iban_tail}`).includes(normalize(q))
      && (!category || account.state === category) && (!from || date >= from) && (!to || date <= to);
  });
  if (sort === "oldest") selected.reverse();
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(selected.length / pageSize));
  const requestedPage = Number(normalizeDigits(read("page")));
  const currentPage = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const visible = selected.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const params = new URLSearchParams({ view: "bank" });
  for (const [key, value] of Object.entries({ q, category, sort, from: read("from"), to: read("to") })) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  const enabled = demoFinanceEnabled();
  const columns = ["نام بانک", "شماره شبا", "وضعیت", "تاریخ ثبت", "عملیات"];
  const columnWidths = ["md:w-1/4", "md:w-[31%]", "", "", "md:w-40"];

  return <div className="grid gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/dashboard" className="hover:underline">خانه</Link><span aria-hidden>/</span>
        <Link href="/dashboard/settings" className="hover:underline">تنظیمات</Link><span aria-hidden>/</span>
        <span aria-current="page" className="font-medium text-foreground">حساب‌های بانکی</span>
      </nav>
      {enabled && <AddBankAccount />}
    </div>
    <section aria-labelledby="bank-accounts-title" className="min-w-0 rounded-xl border border-border bg-card p-4">
      <BankFilters query={query} statuses={bankStatuses} heading={
        <h1 id="bank-accounts-title" className="font-semibold [&]:text-base sm:[&]:text-lg">حساب‌های بانکی</h1>
      } />
      {invalid && <p role="alert" className="mb-3 text-sm text-destructive">تاریخ شمسی آغاز و پایان را به‌ترتیب وارد کنید.</p>}
      <div className="overflow-hidden rounded-xl border border-border">
        <Table aria-label="حساب‌های بانکی" layout="fixed" stackOnMobile>
          <TableHeader className="bg-subtle dark:bg-background"><TableRow>
            {columns.map((label, index) => <TableHead key={label} scope="col"
              className={`h-14 whitespace-normal ${columnWidths[index]}`}>{index === 4 ? <span className="sr-only">{label}</span> : label}</TableHead>)}
          </TableRow></TableHeader>
          <TableBody>{visible.map(account => <TableRow key={account.id} className="hover:bg-transparent last:border-b-0">
            <TableCell label={columns[0]} className="wrap-anywhere whitespace-normal max-md:col-start-1! max-md:col-end-2! max-md:row-start-1 max-md:self-center md:h-16">
              <span className="inline-flex items-center gap-2 font-medium">
                <BankLogo path={findBankByName(account.name)?.logo} />
                {account.name}
              </span>
            </TableCell>
            <TableCell label={columns[1]} className="whitespace-normal max-md:col-span-full max-md:row-start-2">
              <bdi dir="ltr" className="max-w-full wrap-anywhere tabular-nums">{account.demo_iban ?? `IR••••${account.iban_tail}`}</bdi>
            </TableCell>
            <TableCell label={columns[2]} className="max-md:col-start-1 max-md:row-start-3"><Badge variant="soft" color={account.state === "verified" ? "success" : "warning"}>
              {bankStatuses[account.state]}
            </Badge></TableCell>
            <TableCell label={columns[3]} className="whitespace-normal max-md:col-start-2 max-md:row-start-3">{formatTime(account.created_at)}</TableCell>
            <TableCell label={columns[4]} className="whitespace-normal max-md:col-start-2! max-md:col-end-3! max-md:row-start-1 max-md:self-center">
              {enabled && <div className="flex flex-wrap items-center justify-end gap-1">
                {account.state === "pending" && <SettingsForm section="bank-change" submit="" inline>
                  <input type="hidden" name="id" value={account.id} />
                  <Button type="submit" size="sm" variant="ghost" name="operation" value="approve">تأیید حساب</Button>
                </SettingsForm>}
                <SettingsForm section="bank-change" id={`remove-${account.id}`} submit="" inline>
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="operation" value="remove" />
                  <Dialog>
                    <DialogTrigger asChild><Button type="button" size="icon-sm" variant="ghost" className="text-destructive"
                      aria-label={`حذف حساب ${account.name}`}><TrashIcon aria-hidden /></Button></DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>حذف حساب بانکی</DialogTitle>
                        <DialogDescription>حساب {account.name} پس از تأیید حذف می‌شود. حساب وابسته به تسویه قابل حذف نیست.</DialogDescription>
                      </DialogHeader>
                      <DialogFooter>
                        <DialogClose asChild><Button type="button" variant="outline">انصراف</Button></DialogClose>
                        <DialogClose asChild><Button type="submit" form={`remove-${account.id}`}>تأیید حذف</Button></DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </SettingsForm>
              </div>}
            </TableCell>
          </TableRow>)}</TableBody>
        </Table>
        {!selected.length && <EmptyState className="min-h-44"><EmptyStateTitle>
          {accounts.length ? "نتیجه‌ای با این فیلتر پیدا نشد." : "هنوز حسابی ثبت نشده است."}
        </EmptyStateTitle></EmptyState>}
      </div>
      <BankPagination query={query} count={selected.length} currentPage={currentPage} pageCount={pageCount} />
    </section>
  </div>;
}
