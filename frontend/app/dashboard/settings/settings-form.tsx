"use client";

import { CircleCheck } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { SubmitButton } from "@/app/ui/submit-button";
import { saveSettings } from "./actions";

export function SettingsForm({ displayName, expiryHours }: { displayName: string; expiryHours: string }) {
  const [state, action] = useActionState(saveSettings, {});
  const [name, setName] = useState(displayName);
  const [hours, setHours] = useState(expiryHours);
  const form = useRef<HTMLFormElement>(null);
  const saved = state.saved?.name === name && state.saved.hours === hours;

  useEffect(() => {
    if (state.nameError || state.expiryError) {
      form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }
  }, [state]);

  return (
    <form ref={form} action={action} noValidate className="card gap-5 border border-base-300 bg-base-100 p-4 sm:p-6">
      <div>
        <label htmlFor="display-name" className="mb-2 block text-sm font-semibold">نام نمایشی کسب‌وکار</label>
        <input id="display-name" name="displayName" required value={name} onChange={event => setName(event.target.value)}
          aria-invalid={Boolean(state.nameError)} aria-describedby={state.nameError ? "display-name-error display-name-hint" : "display-name-hint"}
          className={`input w-full ${state.nameError ? "input-error border-error-content" : "border-neutral/65"}`} />
        {state.nameError && <p id="display-name-error" role="alert" className="mt-2 text-sm text-error-content">{state.nameError}</p>}
        <p id="display-name-hint" className="mt-2 text-sm text-neutral">مشتری این نام را در صفحهٔ پرداخت می‌بیند.</p>
      </div>
      <div>
        <label htmlFor="default-expiry" className="mb-2 block text-sm font-semibold">مهلت پیش‌فرض لینک (ساعت)</label>
        <input id="default-expiry" name="expiryHours" required inputMode="numeric" value={hours}
          onChange={event => setHours(event.target.value)}
          aria-invalid={Boolean(state.expiryError)} aria-describedby={state.expiryError ? "default-expiry-error default-expiry-hint" : "default-expiry-hint"}
          className={`input w-full ${state.expiryError ? "input-error border-error-content" : "border-neutral/65"}`} />
        {state.expiryError && <p id="default-expiry-error" role="alert" className="mt-2 text-sm text-error-content">{state.expiryError}</p>}
        <p id="default-expiry-hint" className="mt-2 text-sm text-neutral">این مهلت در فرم ساخت لینک‌های جدید پیشنهاد می‌شود.</p>
      </div>
      {state.formError && <p role="alert" className="alert alert-error text-sm">{state.formError}</p>}
      {saved && (
        <p role="status" className="alert alert-success text-sm">
          <CircleCheck size={18} aria-hidden="true" /> تنظیمات ذخیره شد.
        </p>
      )}
      <div className="flex">
        <SubmitButton>ذخیرهٔ تنظیمات</SubmitButton>
      </div>
    </form>
  );
}
