"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";
import { CheckCircleIcon, PlusIcon, XIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SheetContent } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { inspectBankNumber, type BankNumberMethod } from "@/lib/bank-directory";
import { DashboardTablePagination } from "../dashboard-table-pagination";
import { DashboardTableToolbar } from "../dashboard-table-toolbar";
import { saveSettings, type SettingsFormState } from "./actions";

export function AddBankAccount() {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState(0);
  const compact = useIsMobile(1024);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(0), 5500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const panelClassName = "gap-9 border-0 bg-card [box-shadow:none]! [&_*]:[box-shadow:none]! [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-ring";
  const content = <>
    <DialogHeader className="text-start">
      <DialogTitle className="text-base leading-5">افزودن حساب بانکی</DialogTitle>
      <DialogDescription className="sr-only">برای ثبت حساب در پنل محلی از شماره آزمایشی استفاده کنید.</DialogDescription>
      <DialogClose asChild>
        <Button type="button" size="icon-sm" variant="ghost" aria-label="بستن"
          className="absolute top-3.5 end-[18px] text-muted-foreground"><XIcon aria-hidden /></Button>
      </DialogClose>
    </DialogHeader>
    {open && <BankAccountForm onSaved={() => {
      setOpen(false);
      setNotice(previous => previous + 1);
    }} />}
  </>;

  return <>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button type="button" size="sm" aria-label="افزودن حساب بانکی"
        className="max-md:size-9 max-md:p-0!">
        <PlusIcon aria-hidden className="size-4" /><span className="hidden md:inline">افزودن حساب بانکی</span>
      </Button></DialogTrigger>
      {compact ? (
        <SheetContent side="bottom" showCloseButton={false}
          className={`${panelClassName} max-h-[85dvh] overflow-y-auto rounded-t-2xl px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          {content}
        </SheetContent>
      ) : (
        <DialogContent showCloseButton={false} className={`${panelClassName} rounded-xl px-6 pt-5 pb-4`}>
          {content}
        </DialogContent>
      )}
    </Dialog>
    <div role="status" className={notice
      ? "fixed right-4 bottom-4 left-4 z-40 flex items-center gap-3 rounded-lg bg-success px-4 py-4 text-sm text-success-foreground sm:right-auto sm:left-6 sm:min-w-100"
      : "sr-only"}>
      {notice > 0 && <><CheckCircleIcon aria-hidden className="size-5 shrink-0" /> شماره حساب جدید با موفقیت اضافه شد.</>}
    </div>
  </>;
}

function BankAccountForm({ onSaved }: { onSaved: () => void }) {
  const [method, setMethod] = useState<BankNumberMethod>("card");
  const [number, setNumber] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const requestId = useRef<string | null>(null);
  const card = method === "card";
  const { bank, digits, hasPrefix, status } = inspectBankNumber(number, method);
  const canSave = status === "valid" && (card || Boolean(bank));
  const [state, action, pending] = useActionState(async (previous: SettingsFormState, data: FormData) => {
    if (card) {
      data.set("cardPrefix", digits.slice(0, 6));
      data.set("requestId", requestId.current ??= crypto.randomUUID());
    }
    const result = await saveSettings("bank-add", previous, data);
    if (result.saved) onSaved();
    return result;
  }, {});
  const error = status === "format" ? "فقط رقم، فاصله و خط تیره وارد کنید و طول شماره را بررسی کنید."
    : status === "checksum" ? `شماره ${card ? "کارت" : "شبا"} معتبر نیست.`
      : submitted ? state.error : undefined;
  const unknownSheba = !card && hasPrefix && !bank;

  return <form action={action} className="grid gap-4" onSubmit={event => {
    if (!canSave || pending) event.preventDefault();
    else setSubmitted(true);
  }}>
    <fieldset className="flex flex-wrap gap-x-6 gap-y-2 leading-5" disabled={pending}>
      <legend className="sr-only">روش افزودن حساب</legend>
      {([["card", "شماره کارت"], ["sheba", "شماره شبا"]] as const).map(([value, label]) => (
        <label key={value} className="flex items-center gap-2 text-sm">
          <input type="radio" name="method" value={value} checked={method === value}
            className="size-[18px] accent-primary focus-visible:outline-2 focus-visible:outline-ring"
            onChange={() => { setMethod(value); setNumber(""); setSubmitted(false); requestId.current = null; }} />{label}
        </label>
      ))}
    </fieldset>
    <div className="grid gap-2">
      <Label htmlFor="bank-number" className="leading-5">{card ? "شماره کارت بانکی" : "شماره شبای بانکی"}</Label>
      <Input id="bank-number" name={card ? undefined : "number"} dir="ltr" inputMode="numeric" autoComplete="off" maxLength={40}
        className="h-10 rounded-lg" inputClassName={card ? "text-right" : undefined}
        startContent={card ? undefined : <span aria-hidden className="text-sm text-foreground">IR</span>}
        endContent={bank ? <BankLogo key={bank.logo} path={bank.logo} label={bank.name} /> : undefined}
        value={number} onValueChange={value => {
          setNumber(card ? value : value.replace(/^[\s-]*I[\s-]*R[\s-]*/i, ""));
          setSubmitted(false);
          requestId.current = null;
        }} required readOnly={pending} aria-invalid={Boolean(error)}
        aria-describedby={error ? "bank-number-error" : unknownSheba ? "bank-number-help" : undefined} />
      {error && <p id="bank-number-error" role="alert" className="text-sm text-destructive">{error}</p>}
      {unknownSheba && <p id="bank-number-help" role="status" className="text-xs text-muted-foreground">بانک شناسایی نشد.</p>}
    </div>
    <DialogFooter className="mt-4 flex-row justify-end gap-3 max-lg:gap-[8px] max-lg:[&>button]:flex-1">
      <DialogClose asChild><Button type="button" variant="outline" className="h-11" disabled={pending}>انصراف</Button></DialogClose>
      <Button type="submit" className="h-11" disabled={!canSave} loading={pending}>ثبت حساب</Button>
    </DialogFooter>
  </form>;
}

export function BankLogo({ path, label }: { path?: string; label?: string }) {
  const [missing, setMissing] = useState(false);
  return !path || missing
    ? <Landmark aria-label={label} aria-hidden={!label} role={label ? "img" : undefined} className="size-5 shrink-0 text-muted-foreground" />
    : <Image src={`/${path}`} alt={label ?? ""} width={20} height={20} className="size-5 shrink-0" unoptimized onError={() => setMissing(true)} />;
}

export function BankFilters({ heading, query, statuses }: { heading: ReactNode; query: string; statuses: Record<string, string> }) {
  const router = useRouter();
  const params = new URLSearchParams(query);
  function change(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (value === "all" || value === "newest") next.delete(key);
    else next.set(key, value);
    next.delete("page");
    router.replace(`/dashboard/settings?${next}`, { scroll: false });
  }
  return <DashboardTableToolbar heading={heading} filterLabel="وضعیت" status={params.get("category") ?? "all"}
    options={[["all", "همه وضعیت‌ها"], ...Object.entries(statuses)]} onStatusChange={value => change("category", value)}
    sort={{ label: "مرتب‌سازی", value: params.get("sort") ?? "newest",
      options: [["newest", "جدیدترین"], ["oldest", "قدیمی‌ترین"]], onChange: value => change("sort", value) }} />;
}

export function BankPagination({ query, count, currentPage, pageCount }: {
  query: string; count: number; currentPage: number; pageCount: number;
}) {
  const router = useRouter();
  return <DashboardTablePagination count={count} currentPage={currentPage} pageCount={pageCount} itemLabel="شماره حساب"
    onPageChange={page => {
      const params = new URLSearchParams(query);
      if (page === 1) params.delete("page");
      else params.set("page", String(page));
      router.replace(`/dashboard/settings?${params}`, { scroll: false });
    }} />;
}
