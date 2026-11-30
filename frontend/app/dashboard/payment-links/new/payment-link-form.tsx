"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { SubmitButton } from "@/app/ui/submit-button";
import { savePaymentLink } from "../actions";

const fields = [
  { name: "title", label: "عنوان لینک", inputMode: "text" },
  { name: "amount", label: "مبلغ (تومان)", inputMode: "numeric" },
  { name: "expiryHours", label: "مهلت پرداخت (ساعت)", inputMode: "numeric" },
] as const;

export function PaymentLinkForm({ customers, defaultHours }: {
  customers: { id: string; name: string }[];
  defaultHours: number;
}) {
  const [state, action] = useActionState(savePaymentLink, { errors: {} });
  const [customExpiry, setCustomExpiry] = useState(false);
  const [values, setValues] = useState({ title: "", amount: "", expiryHours: "", description: "", customerId: "" });
  const defaultExpiry = new Intl.NumberFormat("fa-IR", { useGrouping: false }).format(defaultHours);
  const form = useRef<HTMLFormElement>(null);
  const update = (name: keyof typeof values, value: string) => {
    if (name === "expiryHours") setCustomExpiry(true);
    setValues(current => ({ ...current, [name]: value }));
  };

  useEffect(() => {
    if (Object.keys(state.errors).length) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  return (
    <form ref={form} action={action} noValidate className="card gap-5 border border-base-300 bg-base-100 p-4 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ name, label, inputMode }) => {
          const error = state.errors[name];
          const usesDefault = name === "expiryHours" && !customExpiry;
          const hint = name === "expiryHours" ? "expiry-hours-hint" : undefined;
          return (
            <div key={name} className={name === "title" ? "sm:col-span-2" : ""}>
              <label htmlFor={name} className="mb-2 block text-sm font-semibold">{label}</label>
              <input id={name} name={usesDefault ? undefined : name}
                required inputMode={inputMode} value={usesDefault ? defaultExpiry : values[name]}
                onChange={event => update(name, event.target.value)}
                aria-invalid={Boolean(error)} aria-describedby={error ? [`${name}-error`, hint].filter(Boolean).join(" ") : hint}
                className={`input w-full ${error ? "input-error border-error-content" : "border-neutral/65"}`} />
              {error && <p id={`${name}-error`} className="mt-2 text-sm text-error-content">{error}</p>}
              {hint && <p id={hint} className="mt-2 text-xs text-neutral">با دست‌نخورده گذاشتن این مقدار، پیش‌فرض فعلی کسب‌وکار هنگام ساخت اعمال می‌شود.</p>}
            </div>
          );
        })}
        <div className="sm:col-span-2">
          <label htmlFor="description" className="mb-2 block text-sm font-semibold">توضیح (اختیاری)</label>
          <textarea id="description" name="description" rows={3} value={values.description}
            onChange={event => update("description", event.target.value)} className="textarea w-full border-neutral/65" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="customerId" className="mb-2 block text-sm font-semibold">مشتری (اختیاری)</label>
          <select id="customerId" name="customerId" value={values.customerId}
            onChange={event => update("customerId", event.target.value)}
            aria-invalid={Boolean(state.errors.customerId)}
            aria-describedby={state.errors.customerId ? "customer-error" : undefined}
            className={`select w-full ${state.errors.customerId ? "select-error border-error-content" : "border-neutral/65"}`}>
            <option value="">بدون مشتری</option>
            {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </select>
          {state.errors.customerId && <p id="customer-error" className="mt-2 text-sm text-error-content">{state.errors.customerId}</p>}
        </div>
      </div>
      {state.errors.form && <p role="alert" className="alert alert-error">{state.errors.form}</p>}
      <div className="flex">
        <SubmitButton>ساخت لینک پرداخت</SubmitButton>
      </div>
    </form>
  );
}
