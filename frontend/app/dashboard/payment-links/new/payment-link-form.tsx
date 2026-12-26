"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { savePaymentLink } from "../actions";

const fields = [
  { name: "title", label: "عنوان لینک", inputMode: "text" },
  { name: "amount", label: "مبلغ (تومان)", inputMode: "numeric" },
  { name: "expiryHours", label: "مهلت پرداخت (ساعت)", inputMode: "numeric" },
] as const;

type LinkDraft = { id: string; title: string; amount: string; reference: string; description: string; expiry: string };

export function PaymentLinkForm({ defaultHours, requestId, existing }: {
  defaultHours?: number;
  requestId?: string;
  existing?: LinkDraft;
}) {
  const [state, action, pending] = useActionState(savePaymentLink.bind(null, existing?.id ?? null), { errors: {} });
  const [customExpiry, setCustomExpiry] = useState(false);
  const [values, setValues] = useState({
    title: existing?.title ?? "", amount: existing?.amount ?? "", expiryHours: "",
    description: existing?.description ?? "", reference: existing?.reference ?? "",
  });
  const defaultExpiry = new Intl.NumberFormat("fa-IR", { useGrouping: false }).format(defaultHours ?? 72);
  const form = useRef<HTMLFormElement>(null);
  const update = (name: keyof typeof values, value: string) => {
    if (name === "expiryHours") setCustomExpiry(true);
    setValues(current => ({ ...current, [name]: value }));
  };

  useEffect(() => {
    if (Object.keys(state.errors).length) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  return (
    <form ref={form} action={action} noValidate>
      {requestId && <input type="hidden" name="requestId" value={requestId} />}
      <div className="grid gap-3">
        {fields.map(({ name, label, inputMode }) => {
          const error = state.errors[name];
          const required = name !== "expiryHours";
          const usesDefault = name === "expiryHours" && !customExpiry && !existing;
          const hint = name === "expiryHours" ? "expiry-hours-hint" : undefined;
          return (
            <div key={name} className="grid gap-1.5">
              <Label htmlFor={name}>{label}{required && <span aria-hidden="true" className="text-destructive">*</span>}</Label>
              <Input id={name} name={usesDefault ? undefined : name} size="lg" dir="rtl" faDigits={false} normalizeArabic={false}
                required={required || (customExpiry && !existing)} inputMode={inputMode} value={usesDefault ? defaultExpiry : values[name]}
                onValueChange={value => update(name, value)}
                aria-invalid={Boolean(error)} aria-describedby={error ? [`${name}-error`, hint].filter(Boolean).join(" ") : hint}
                inputClassName="text-right"
                className="border-input shadow-none dark:border-foreground/25" />
              {error && <p id={`${name}-error`} className="text-sm text-destructive">{error}</p>}
              {hint && <p id={hint} className="text-xs text-muted-foreground">{existing
                ? `مهلت فعلی ${existing.expiry} است. برای تغییر، تعداد ساعت از زمان ذخیره را وارد کنید.`
                : "اگر این مقدار را تغییر ندهید، مهلت پیش‌فرض فعلی کسب‌وکار اعمال می‌شود."}</p>}
            </div>
          );
        })}
        <div className="grid gap-1.5">
          <Label htmlFor="description">توضیحات (اختیاری)</Label>
          <Textarea id="description" name="description" dir="rtl" value={values.description} normalizeArabic={false}
            onValueChange={value => update("description", value)} className="min-h-22 resize-y text-right shadow-none" />
        </div>
        {existing && <details open={Boolean(existing.reference || state.errors.reference) || undefined}>
          <summary className={buttonVariants({ variant: "ghost", size: "sm", className: "w-fit cursor-pointer" })}>شناسه مرجع</summary>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="reference">شناسه مرجع (اختیاری)</Label>
            <Input id="reference" name="reference" maxLength={120} value={values.reference}
              onValueChange={value => update("reference", value)} className="shadow-none"
              aria-invalid={Boolean(state.errors.reference)} aria-describedby={state.errors.reference ? "reference-error" : undefined} />
            {state.errors.reference && <p id="reference-error" className="text-sm text-destructive">{state.errors.reference}</p>}
          </div>
        </details>}
      </div>
      {state.errors.form && <Alert color="destructive" className="mt-4">{state.errors.form}</Alert>}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button asChild variant="outline" className="h-11 shadow-none"><Link href={existing ? `/dashboard/payment-links/${existing.id}` : "/dashboard/payment-links"}>انصراف</Link></Button>
        <Button type="submit" loading={pending} className="h-11">{existing ? "ذخیره تغییرات" : "ساخت لینک پرداخت"}</Button>
      </div>
    </form>
  );
}
